import JSZip from 'jszip';
import { Capacitor } from '@capacitor/core';
import { exportFileNative } from '../services/fileExportService';
import {
  KmlFeature,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  RouteVertex,
  TacticalLineType,
} from '../types/map';
import type * as L from 'leaflet';
import {
  latLonToUtm,
  utmToLatLon,
  calculateRouteMetrics,
  calculatePolygonAreaAndPerimeter,
  DEFAULT_KMZ_MAX_TILE_LIMIT,
  BBoxTileGridCalculation,
  BBoxTileGridSpec,
  LeafletProjectorLike,
  KmzWebMercatorCropBounds,
  KmzDeMercatorAspectRatioSpec,
  GarminKmz1024SliceSpec,
  GarminKmz1024GridCalculation,
  GARMIN_KMZ_SLICE_MAX_PX,
  calculateGarmin1024GridSpec,
  createWebMercatorMapProjector,
  validateKmzExportTileSafety,
  latLonToTileXY,
  buildTileUrlAndFallbacks,
  onlineCameraScreenToLatLon,
  MapCalibration,
  KmzGeographicBounds,
  KmzActiveRasterLayerDescriptor,
  DeMercatorImageOverlayPlacement,
  computeCalibrationLatLonBounds,
  computeDeMercatorImageOverlayPlacement,
  buildOrderedActiveKmzRasterLayers,
  doesPointIntersectBBox,
  doesLineStringIntersectBBox,
  doesPolygonIntersectBBox,
  GarminChunkTilePlacement,
  computeTileLatLonBounds,
  computeTilePlacementOnGarminChunk,
  getIntersectingTilesForGarminChunk,
} from './geo';

export interface TacticalImportExportOptions {
  zone?: number;
  isSouthHemi?: boolean;
  datum?: 'WGS84' | 'DGN95';
  asLandmark?: boolean;
  documentTitle?: string;
}

export interface TacticalImportResult {
  waypoints: MapWaypoint[];
  routes: TacticalRoute[];
  areas: TacticalArea[];
  kmlFeatures: KmlFeature[];
  summaryText: string;
}

export interface TacticalExportPayload {
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function extractFirstTagText(xmlBlock: string, tagName: string): string {
  const re = new RegExp(`<(?:[a-zA-Z0-9_]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${tagName}>`, 'i');
  const m = xmlBlock.match(re);
  return m ? decodeXmlEntities(m[1]) : '';
}

function extractAllTagBlocks(xmlBlock: string, tagName: string): { attrs: string; inner: string }[] {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_]+:)?${tagName}(\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${tagName}>`,
    'gi'
  );
  const results: { attrs: string; inner: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(xmlBlock)) !== null) {
    results.push({
      attrs: match[1] || '',
      inner: match[2] || '',
    });
  }
  return results;
}

function extractSelfClosingOrBlockTags(
  xmlBlock: string,
  tagName: string
): { attrs: string; inner: string }[] {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_]+:)?${tagName}(\\s[^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${tagName}>)`,
    'gi'
  );
  const results: { attrs: string; inner: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(xmlBlock)) !== null) {
    results.push({
      attrs: match[1] || '',
      inner: match[2] || '',
    });
  }
  return results;
}

function getAttrValue(attrs: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*["']([^"']*)["']`, 'i');
  const m = attrs.match(re);
  return m ? decodeXmlEntities(m[1]) : '';
}

/**
 * Extracts real elevation/altitude (in meters) from GPX/KML XML blocks.
 * Checks <ele>, <Altitude>, <altitude>, <gx:altitude>, ExtendedData/SimpleData,
 * and optional KML coordinate tuple 3rd value.
 * Returns `null` if the point has no elevation data (never a hardcoded magic number).
 */
export function extractElevationFromXmlNode(
  nodeInner: string,
  parentInner: string = '',
  tupleEle?: number | null
): number | null {
  const tagCandidates = ['ele', 'Altitude', 'altitude'];
  for (const source of [nodeInner, parentInner]) {
    if (!source) continue;
    for (const tag of tagCandidates) {
      const raw = extractFirstTagText(source, tag);
      if (raw !== '') {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) {
          return Math.round(parsed);
        }
      }
    }
    // Check ExtendedData <Data name="elevation|altitude|ele"><value>...</value></Data>
    const dataBlocks = extractAllTagBlocks(source, 'Data');
    for (const d of dataBlocks) {
      const dName = getAttrValue(d.attrs, 'name').trim().toLowerCase();
      if (dName === 'ele' || dName === 'elevation' || dName === 'altitude' || dName === 'mdpl') {
        const valStr = extractFirstTagText(d.inner, 'value') || decodeXmlEntities(d.inner);
        const parsed = parseFloat(valStr);
        if (Number.isFinite(parsed)) {
          return Math.round(parsed);
        }
      }
    }
    // Check <SimpleData name="elevation|altitude|ele">...</SimpleData>
    const simpleBlocks = extractAllTagBlocks(source, 'SimpleData');
    for (const s of simpleBlocks) {
      const sName = getAttrValue(s.attrs, 'name').trim().toLowerCase();
      if (sName === 'ele' || sName === 'elevation' || sName === 'altitude' || sName === 'mdpl') {
        const parsed = parseFloat(decodeXmlEntities(s.inner));
        if (Number.isFinite(parsed)) {
          return Math.round(parsed);
        }
      }
    }
  }

  if (tupleEle !== undefined && tupleEle !== null && Number.isFinite(tupleEle)) {
    return Math.round(tupleEle);
  }

  return null;
}

function inferWaypointCategory(
  name: string,
  symOrType: string,
  desc: string
): MapWaypoint['category'] {
  const combined = `${name} ${symOrType} ${desc}`.toLowerCase();
  if (/puncak|summit|peak|gunung|mt\b|bukit|trianggulasi/.test(combined)) return 'summit';
  if (/air terjun|waterfall|coban|curug|mata air|sungai|spring|water/.test(combined))
    return 'waterfall';
  if (/camp|bivak|tenda|camping|helipad|shelter/.test(combined)) return 'camp';
  if (/basecamp|resort|desa|gedung|bangunan|warung|parkir/.test(combined)) return 'resort';
  return 'post';
}

function inferLineType(
  rawType: string,
  name: string,
  defaultType: TacticalLineType = 'route'
): TacticalLineType {
  const t = rawType.trim().toLowerCase();
  if (t === 'route' || t === 'rte') return 'route';
  if (t === 'track' || t === 'trk') return 'track';
  if (t === 'tracklog' || t === 'traclock' || t === 'log') return 'tracklog';
  if (t === 'line' || t === 'linestring' || t === 'garis') return 'line';

  const n = name.toLowerCase();
  if (/tracklog|traclock|rekaman|jejak/.test(n)) return 'tracklog';
  if (/\btrack\b|\btrk\b/.test(n)) return 'track';
  if (/\bline\b|\bgaris\b/.test(n)) return 'line';
  if (/\broute\b|\brute\b|\bjalur\b/.test(n)) return 'route';
  return defaultType;
}

function hexToKmlColor(hex: string = '#f59e0b', alphaHex: string = 'ff'): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = clean.slice(0, 2);
    const g = clean.slice(2, 4);
    const b = clean.slice(4, 6);
    return `${alphaHex}${b}${g}${r}`.toLowerCase();
  }
  return `${alphaHex}0b9ef5`;
}

function kmlColorToHex(kmlColor: string, fallback: string = '#f59e0b'): string {
  const clean = kmlColor.replace('#', '').trim();
  if (clean.length === 8) {
    const b = clean.slice(2, 4);
    const g = clean.slice(4, 6);
    const r = clean.slice(6, 8);
    return `#${r}${g}${b}`;
  }
  if (clean.length === 6) {
    return `#${clean}`;
  }
  return fallback;
}

const ROUTE_PALETTE = ['#f59e0b', '#06b6d4', '#10b981', '#3b82f6', '#ec4899', '#a855f7', '#ef4444'];
const AREA_PALETTE = ['#10b981', '#3b82f6', '#f59e0b', '#a855f7', '#ec4899', '#ef4444'];

const GARMIN_DISPLAY_COLOR_MAP: Record<string, string> = {
  black: '#1e293b',
  darkred: '#b91c1c',
  darkgreen: '#15803d',
  darkyellow: '#ca8a04',
  darkblue: '#1d4ed8',
  darkmagenta: '#a21caf',
  darkcyan: '#0e7490',
  lightgray: '#94a3b8',
  darkgray: '#475569',
  red: '#ef4444',
  green: '#22c55e',
  yellow: '#eab308',
  blue: '#3b82f6',
  magenta: '#ec4899',
  cyan: '#06b6d4',
  white: '#f8fafc',
  transparent: '#06b6d4',
};

/**
 * Extracts dynamic color from GPX extensions (e.g., <gpxx:DisplayColor>, <DisplayColor>, <color>)
 * and normalizes Garmin color names or hex strings.
 */
export function extractGpxDisplayColor(xmlOrText: string): string | undefined {
  const rawMatch =
    /<(?:[a-zA-Z0-9_]+:)?DisplayColor(?:\s[^>]*)?>([^<]+)<\/(?:[a-zA-Z0-9_]+:)?DisplayColor>/i.exec(
      xmlOrText
    ) ||
    /<(?:[a-zA-Z0-9_]+:)?Color(?:\s[^>]*)?>([^<]+)<\/(?:[a-zA-Z0-9_]+:)?Color>/i.exec(xmlOrText);

  const val = rawMatch ? rawMatch[1].trim() : '';
  if (!val) return undefined;
  const lower = val.toLowerCase().replace(/\s+/g, '');
  if (GARMIN_DISPLAY_COLOR_MAP[lower]) {
    return GARMIN_DISPLAY_COLOR_MAP[lower];
  }
  if (/^#?[0-9a-f]{6}$/i.test(val)) {
    return val.startsWith('#') ? val : `#${val}`;
  }
  return val;
}

/**
 * Normalizes any Polygon coordinate array (from GeoJSON, KML, GPX, or manual vertices)
 * into a flat 2D array of `[Lat, Lng]` coordinate pairs as strictly required by Leaflet's `<Polygon>`.
 * - Unwraps arbitrary nesting depth (e.g., GeoJSON 3D `[[[lng, lat], ...]]` or 4D MultiPolygon `[[[[lng, lat], ...]]]`)
 *   to prevent silent rendering failures.
 * - Converts standard GeoJSON/KML `[Lng, Lat]` order into Leaflet's `[Lat, Lng]` order.
 */
export function normalizePolygonLatLonCoordinates(
  rawCoords: unknown,
  sourceOrder: 'lnglat' | 'latlng' | 'auto' = 'auto'
): [number, number][] {
  if (!Array.isArray(rawCoords) || rawCoords.length === 0) return [];

  // Recursively unwrap nested ring arrays until we reach an array of coordinate tuples or vertex objects
  let current: any[] = rawCoords;
  let guard = 0;
  while (
    guard < 6 &&
    Array.isArray(current[0]) &&
    current[0].length > 0 &&
    (Array.isArray(current[0][0]) ||
      (typeof current[0][0] === 'object' && current[0][0] !== null))
  ) {
    current = current[0];
    guard++;
  }

  const result: [number, number][] = [];
  for (const item of current) {
    if (Array.isArray(item) && item.length >= 2) {
      const a = Number(item[0]);
      const b = Number(item[1]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;

      let isLngLat = sourceOrder === 'lnglat';
      if (sourceOrder === 'auto') {
        // Longitudes in Indonesia (95..141) or globally (> 90) vs Latitudes (-90..90)
        if (Math.abs(a) > 90 && Math.abs(b) <= 90) {
          isLngLat = true;
        }
      }

      const lat = isLngLat ? b : a;
      const lng = isLngLat ? a : b;
      result.push([lat, lng]);
    } else if (item && typeof item === 'object') {
      const lat = Number(item.lat ?? item.latitude);
      const lng = Number(item.lon ?? item.lng ?? item.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        result.push([lat, lng]);
      }
    }
  }

  if (
    result.length >= 4 &&
    Math.abs(result[0][0] - result[result.length - 1][0]) < 1e-7 &&
    Math.abs(result[0][1] - result[result.length - 1][1]) < 1e-7
  ) {
    result.pop();
  }

  return result;
}

/**
 * Style helper for <Polyline>, <Polygon>, and <GeoJSON> vector features.
 * Forces `weight: 1` (1px line thickness) while preserving the feature's dynamic color,
 * and sets explicit `fillColor` (default '#FFA500') and `fillOpacity: 0.35` (>= 0.3)
 * so Polygon area bodies are clearly visible over the basemap.
 */
export function getSpatialVectorStyle(feature?: {
  color?: string;
  fillColor?: string;
  fillOpacity?: number;
  properties?: {
    color?: string;
    stroke?: string;
    fill?: string;
    fillColor?: string;
    fillOpacity?: number;
    displayColor?: string;
  };
}): { weight: 1; color: string; fillColor: string; fillOpacity: number } {
  const dynamicColor =
    feature?.color ||
    feature?.properties?.color ||
    feature?.properties?.stroke ||
    feature?.properties?.displayColor ||
    '#FFA500';
  const fillColor =
    feature?.fillColor ||
    feature?.properties?.fillColor ||
    feature?.properties?.fill ||
    dynamicColor ||
    '#FFA500';
  const rawOpacity = feature?.fillOpacity ?? feature?.properties?.fillOpacity ?? 0.35;
  const fillOpacity = Math.max(0.3, Math.min(0.85, rawOpacity));
  return {
    weight: 1,
    color: dynamicColor,
    fillColor,
    fillOpacity,
  };
}

export interface ExtractedGpxTrack {
  name: string;
  description?: string;
  rawType?: string;
  displayColor?: string;
  /** Array of continuous [lat, lon] coordinate pairs (Leaflet/Polyline standard) */
  latLonCoordinates: [number, number][];
  segments: {
    segmentIndex: number;
    points: {
      lat: number;
      lon: number;
      ele?: number;
    }[];
  }[];
}

/**
 * Specifically parses and extracts <trk> elements from a GPX document.
 * Traverses down to each <trkseg> and maps over all <trkpt> (trackpoint) nodes
 * to extract their lat and lon attributes as continuous coordinate pairs.
 * NEVER converts or creates waypoints from trackpoints.
 */
export function extractGpxTracks(gpxString: string): ExtractedGpxTrack[] {
  const tracks: ExtractedGpxTrack[] = [];

  // 1. DOMParser traversal if available (browser environment)
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(gpxString, 'text/xml');
      const parserErrors = doc.getElementsByTagName('parsererror');
      if (parserErrors.length === 0) {
        let trkEls = Array.from(doc.getElementsByTagName('trk'));
        if (trkEls.length === 0) {
          trkEls = Array.from(doc.querySelectorAll('*|trk'));
        }

        trkEls.forEach((trkEl, idx) => {
          const nameEl = trkEl.querySelector('name');
          const descEl = trkEl.querySelector('desc') || trkEl.querySelector('cmt');
          const typeEl = trkEl.querySelector('type');
          const name = nameEl?.textContent?.trim() || `Tracklog GPX #${idx + 1}`;
          const description = descEl?.textContent?.trim() || undefined;
          const rawType = typeEl?.textContent?.trim() || undefined;

          // Check for <gpxx:DisplayColor> or <color> inside <trk>
          const displayColor = extractGpxDisplayColor(trkEl.innerHTML || '');

          // Traverse down to <trkseg>
          let segEls = Array.from(trkEl.getElementsByTagName('trkseg'));
          if (segEls.length === 0) {
            segEls = Array.from(trkEl.querySelectorAll('*|trkseg'));
          }
          if (segEls.length === 0) {
            segEls = [trkEl]; // fallback if trkpt are direct children
          }

          const segments: {
            segmentIndex: number;
            points: { lat: number; lon: number; ele?: number }[];
          }[] = [];
          const latLonCoordinates: [number, number][] = [];

          segEls.forEach((segEl, sIdx) => {
            let ptEls = Array.from(segEl.getElementsByTagName('trkpt'));
            if (ptEls.length === 0) {
              ptEls = Array.from(segEl.querySelectorAll('*|trkpt'));
            }

            const segPoints: { lat: number; lon: number; ele?: number }[] = [];
            ptEls.forEach((ptEl) => {
              const latAttr = ptEl.getAttribute('lat') || ptEl.getAttribute('LAT');
              const lonAttr = ptEl.getAttribute('lon') || ptEl.getAttribute('LON');
              if (!latAttr || !lonAttr) return;
              const lat = parseFloat(latAttr);
              const lon = parseFloat(lonAttr);
              if (isNaN(lat) || isNaN(lon)) return;

              const eleEl =
                ptEl.querySelector('ele') ||
                ptEl.querySelector('*|ele') ||
                ptEl.querySelector('Altitude') ||
                ptEl.querySelector('altitude') ||
                ptEl.querySelector('*|Altitude') ||
                ptEl.querySelector('*|altitude');
              const parsedEle = eleEl?.textContent ? parseFloat(eleEl.textContent) : NaN;
              const ele = Number.isFinite(parsedEle) ? parsedEle : undefined;

              segPoints.push({ lat, lon, ele });
              latLonCoordinates.push([lat, lon]);
            });

            if (segPoints.length > 0) {
              segments.push({
                segmentIndex: sIdx + 1,
                points: segPoints,
              });
            }
          });

          if (latLonCoordinates.length >= 2) {
            tracks.push({
              name,
              description,
              rawType,
              displayColor,
              latLonCoordinates,
              segments,
            });
          }
        });

        if (tracks.length > 0) {
          return tracks;
        }
      }
    } catch {
      // Fall through to regex traversal
    }
  }

  // 2. Robust Regex Traversal (fallback for Node.js test environment or non-DOM)
  const trkRegex = /<(?:[a-zA-Z0-9_]+:)?trk(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?trk>/gi;
  let trkMatch: RegExpExecArray | null;
  let trkIdx = 0;

  while ((trkMatch = trkRegex.exec(gpxString)) !== null) {
    trkIdx++;
    const trkInner = trkMatch[1] || '';
    const name = extractFirstTagText(trkInner, 'name') || `Tracklog GPX #${trkIdx}`;
    const description = extractFirstTagText(trkInner, 'desc') || extractFirstTagText(trkInner, 'cmt') || undefined;
    const rawType = extractFirstTagText(trkInner, 'type') || undefined;
    const displayColor = extractGpxDisplayColor(trkInner);

    // Traverse down to <trkseg>
    const segRegex = /<(?:[a-zA-Z0-9_]+:)?trkseg(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?trkseg>/gi;
    let segMatch: RegExpExecArray | null;
    const segInners: string[] = [];

    while ((segMatch = segRegex.exec(trkInner)) !== null) {
      segInners.push(segMatch[1] || '');
    }

    if (segInners.length === 0) {
      segInners.push(trkInner);
    }

    const segments: {
      segmentIndex: number;
      points: { lat: number; lon: number; ele?: number }[];
    }[] = [];
    const latLonCoordinates: [number, number][] = [];

    segInners.forEach((segInner, sIdx) => {
      // Traverse down to <trkpt>
      const ptRegex = /<(?:[a-zA-Z0-9_]+:)?trkpt\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?trkpt>)/gi;
      let ptMatch: RegExpExecArray | null;
      const segPoints: { lat: number; lon: number; ele?: number }[] = [];

      while ((ptMatch = ptRegex.exec(segInner)) !== null) {
        const attrs = ptMatch[1] || '';
        const inner = ptMatch[2] || '';

        const latMatch = /\blat\s*=\s*["']([^"']+)["']/i.exec(attrs);
        const lonMatch = /\blon\s*=\s*["']([^"']+)["']/i.exec(attrs);
        if (!latMatch || !lonMatch) continue;

        const lat = parseFloat(latMatch[1]);
        const lon = parseFloat(lonMatch[1]);
        if (isNaN(lat) || isNaN(lon)) continue;

        const parsedEle = extractElevationFromXmlNode(inner);
        const ele = parsedEle !== null ? parsedEle : undefined;

        segPoints.push({ lat, lon, ele });
        latLonCoordinates.push([lat, lon]);
      }

      if (segPoints.length > 0) {
        segments.push({
          segmentIndex: sIdx + 1,
          points: segPoints,
        });
      }
    });

    if (latLonCoordinates.length >= 2) {
      tracks.push({
        name,
        description,
        rawType,
        displayColor,
        latLonCoordinates,
        segments,
      });
    }
  }

  return tracks;
}

/**
 * Parses GPX 1.0 / 1.1 XML string into Waypoints, Routes, Tracks/Tracklogs, Lines, and Areas
 */
export function parseGpxXmlToTacticalData(
  gpxString: string,
  options: TacticalImportExportOptions = {}
): TacticalImportResult {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const asLandmark = Boolean(options.asLandmark);

  const waypoints: MapWaypoint[] = [];
  const routes: TacticalRoute[] = [];
  const areas: TacticalArea[] = [];
  const kmlFeatures: KmlFeature[] = [];

  const nowTs = Date.now();

  // 1. Parse <wpt lat="..." lon="...">
  const wptBlocks = extractSelfClosingOrBlockTags(gpxString, 'wpt');
  wptBlocks.forEach((wpt, idx) => {
    const lat = parseFloat(getAttrValue(wpt.attrs, 'lat'));
    const lon = parseFloat(getAttrValue(wpt.attrs, 'lon'));
    if (isNaN(lat) || isNaN(lon)) return;

    const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
    const name = extractFirstTagText(wpt.inner, 'name') || `WP-GPX-${idx + 1}`;
    const desc =
      extractFirstTagText(wpt.inner, 'desc') ||
      extractFirstTagText(wpt.inner, 'cmt') ||
      'Diimpor dari GPX';
    const ele = extractElevationFromXmlNode(wpt.inner);
    const sym =
      extractFirstTagText(wpt.inner, 'type') || extractFirstTagText(wpt.inner, 'sym');
    const category = inferWaypointCategory(name, sym, desc);

    const wptTime = extractFirstTagText(wpt.inner, 'time');
    waypoints.push({
      id: `wp-gpx-${nowTs}-${idx}`,
      name,
      category,
      utmEasting: Math.round(easting),
      utmNorthing: Math.round(northing),
      elevationMeters: ele,
      description: desc,
      color: asLandmark ? '#10b981' : '#f59e0b',
      isCustom: !asLandmark,
      visible: true,
      createdAt: wptTime && !isNaN(Date.parse(wptTime)) ? new Date(wptTime).toISOString() : new Date().toISOString(),
    });

    kmlFeatures.push({
      id: `gpx-pt-${nowTs}-${idx}`,
      name,
      type: 'Point',
      coordinates: [[lon, lat]],
      description: desc,
      color: '#f59e0b',
    });
  });

  // Helper to convert a list of GPX point tags (<rtept> or <trkpt>) into RouteVertex[]
  // Keeps segment nodes marked on the line (isSegmentNode: true, segmentIndex) without generating segment labels
  const parsePointNodes = (
    blockInner: string,
    ptTagName: string,
    prefix: string,
    segmentIdx: number = 0
  ): RouteVertex[] => {
    const ptBlocks = extractSelfClosingOrBlockTags(blockInner, ptTagName);
    const vertices: RouteVertex[] = [];
    ptBlocks.forEach((pt, i) => {
      const lat = parseFloat(getAttrValue(pt.attrs, 'lat'));
      const lon = parseFloat(getAttrValue(pt.attrs, 'lon'));
      if (isNaN(lat) || isNaN(lon)) return;
      const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
      const ele = extractElevationFromXmlNode(pt.inner);
      vertices.push({
        id: `${prefix}-s${segmentIdx}-${nowTs}-${i}`,
        easting: Number(easting.toFixed(2)),
        northing: Number(northing.toFixed(2)),
        lat,
        lon,
        label: undefined,
        segmentIndex: segmentIdx,
        isSegmentNode: true,
        elevationMeters: ele,
      });
    });
    return vertices;
  };

  // 2. Parse <rte> (Routes / Lines / Areas)
  const rteBlocks = extractAllTagBlocks(gpxString, 'rte');
  rteBlocks.forEach((rte, idx) => {
    const name = extractFirstTagText(rte.inner, 'name') || `Rute GPX #${idx + 1}`;
    const desc = extractFirstTagText(rte.inner, 'desc') || extractFirstTagText(rte.inner, 'cmt');
    const rawType = extractFirstTagText(rte.inner, 'type');
    const rteDisplayColor = extractGpxDisplayColor(rte.inner);
    const pts = parsePointNodes(rte.inner, 'rtept', `R${idx + 1}-T`, 1);

    if (pts.length < 2) return;

    const isClosedRing =
      pts.length >= 4 &&
      Math.hypot(
        pts[0].easting - pts[pts.length - 1].easting,
        pts[0].northing - pts[pts.length - 1].northing
      ) <= 2;
    const isAreaType =
      /area|polygon|zona|poligon|petak|blok|boundary|batas/i.test(rawType) ||
      /area|polygon|zona|poligon|petak|blok|boundary|batas/i.test(name) ||
      isClosedRing;
    if (isAreaType && pts.length >= 3) {
      // Remove duplicate closing vertex if first == last
      const cleanPts =
        pts.length > 3 &&
        Math.hypot(
          pts[0].easting - pts[pts.length - 1].easting,
          pts[0].northing - pts[pts.length - 1].northing
        ) <= 2
          ? pts.slice(0, -1)
          : pts;
      const calc = calculatePolygonAreaAndPerimeter(cleanPts);
      const areaColor = rteDisplayColor || AREA_PALETTE[areas.length % AREA_PALETTE.length] || '#FFA500';
      const latLonRing = normalizePolygonLatLonCoordinates(
        cleanPts.map((p) => [p.lon ?? 0, p.lat ?? 0]),
        'lnglat'
      );
      areas.push({
        id: `area-gpx-${nowTs}-${idx}`,
        name,
        color: areaColor,
        fillColor: areaColor,
        fillOpacity: 0.35,
        weight: 1,
        visible: true,
        points: cleanPts,
        latLonCoordinates: latLonRing,
        areaSqMeters: calc.areaSqMeters,
        areaHectares: calc.areaHectares,
        areaSqKm: calc.areaSqKm,
        perimeterMeters: calc.perimeterMeters,
        centroidUtm: [calc.centroid.easting, calc.centroid.northing],
        description: desc || 'Area diimpor dari GPX',
        createdAt: new Date().toISOString(),
      });
      kmlFeatures.push({
        id: `gpx-area-${nowTs}-${idx}`,
        name,
        type: 'Polygon',
        coordinates: cleanPts.map((p) => [p.lon ?? 0, p.lat ?? 0]),
        latLonCoordinates: latLonRing,
        description: desc,
        color: areaColor,
        fillColor: areaColor,
        fillOpacity: 0.35,
        weight: 1,
      });
    } else {
      const m = calculateRouteMetrics(pts);
      const lineType = inferLineType(rawType, name, 'route');
      const routeColor = rteDisplayColor || ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length];
      routes.push({
        id: `route-gpx-${nowTs}-${idx}`,
        name,
        lineType,
        color: routeColor,
        weight: 1,
        visible: true,
        points: pts,
        latLonCoordinates: pts.map((p) => [p.lat ?? 0, p.lon ?? 0]),
        totalDistanceMeters: m.totalDistanceMeters,
        description: desc || `Diimpor dari GPX (${lineType.toUpperCase()})`,
        createdAt: new Date().toISOString(),
        hideSegmentDotsAndLabels: true,
      });
      kmlFeatures.push({
        id: `gpx-rte-${nowTs}-${idx}`,
        name,
        type: 'LineString',
        coordinates: pts.map((p) => [p.lon ?? 0, p.lat ?? 0]),
        latLonCoordinates: pts.map((p) => [p.lat ?? 0, p.lon ?? 0]),
        description: desc,
        color: routeColor,
        weight: 1,
      });
    }
  });

  // 3. Parse <trk> (Tracks / Tracklogs / Lines / Areas)
  // Specifically extracts <trk> -> <trkseg> -> <trkpt> coordinates
  // CRITICAL: NEVER converts or renders trackpoints (<trkpt>) as Waypoints or Markers
  const extractedTracks = extractGpxTracks(gpxString);
  extractedTracks.forEach((trk, idx) => {
    const isAreaType =
      (trk.rawType ? /area|polygon|zona|poligon|petak|blok|boundary|batas/i.test(trk.rawType) : false) ||
      /area|polygon|zona|poligon|petak|blok|boundary|batas/i.test(trk.name);

    // Convert extracted track coordinates into RouteVertex[] for UTM calculation
    const pts: RouteVertex[] = [];
    trk.segments.forEach((seg) => {
      seg.points.forEach((pt, pIdx) => {
        const [easting, northing] = latLonToUtm(pt.lat, pt.lon, zone, isSouthHemi, datum);
        pts.push({
          id: `TRK${idx + 1}-T-s${seg.segmentIndex}-${nowTs}-${pIdx}`,
          easting: Number(easting.toFixed(2)),
          northing: Number(northing.toFixed(2)),
          lat: pt.lat,
          lon: pt.lon,
          label: undefined, // CRITICAL: NEVER give individual trackpoint labels/waypoint dots
          segmentIndex: seg.segmentIndex,
          isSegmentNode: true,
          elevationMeters: pt.ele !== undefined && !isNaN(pt.ele) ? Math.round(pt.ele) : null,
        });
      });
    });

    if (pts.length < 2) return;

    if (isAreaType && pts.length >= 3) {
      const cleanPts =
        pts.length > 3 &&
        Math.hypot(
          pts[0].easting - pts[pts.length - 1].easting,
          pts[0].northing - pts[pts.length - 1].northing
        ) < 1
          ? pts.slice(0, -1)
          : pts;
      const calc = calculatePolygonAreaAndPerimeter(cleanPts);
      const areaColor = trk.displayColor || AREA_PALETTE[areas.length % AREA_PALETTE.length] || '#FFA500';
      const latLonRing = normalizePolygonLatLonCoordinates(
        cleanPts.map((p) => [p.lon ?? 0, p.lat ?? 0]),
        'lnglat'
      );
      areas.push({
        id: `area-gpx-trk-${nowTs}-${idx}`,
        name: trk.name,
        color: areaColor,
        fillColor: areaColor,
        fillOpacity: 0.35,
        weight: 1,
        visible: true,
        points: cleanPts,
        latLonCoordinates: latLonRing,
        areaSqMeters: calc.areaSqMeters,
        areaHectares: calc.areaHectares,
        areaSqKm: calc.areaSqKm,
        perimeterMeters: calc.perimeterMeters,
        centroidUtm: [calc.centroid.easting, calc.centroid.northing],
        description: trk.description || 'Area diimpor dari GPX Track',
        createdAt: new Date().toISOString(),
      });
      kmlFeatures.push({
        id: `gpx-trk-area-${nowTs}-${idx}`,
        name: trk.name,
        type: 'Polygon',
        coordinates: cleanPts.map((p) => [p.lon ?? 0, p.lat ?? 0]),
        latLonCoordinates: latLonRing,
        description: trk.description,
        color: areaColor,
        fillColor: areaColor,
        fillOpacity: 0.35,
        weight: 1,
      });
    } else {
      const m = calculateRouteMetrics(pts);
      const lineType = inferLineType(trk.rawType || '', trk.name, 'tracklog');
      const trackColor = trk.displayColor || ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length];

      // RENDER AS POLYLINE ONLY:
      // Store continuous array of coordinate pairs: [[lat1, lon1], [lat2, lon2], ...]
      // Preserve dynamic color (<gpxx:DisplayColor> or ROUTE_PALETTE) and force 1px line weight (weight: 1)
      routes.push({
        id: `trk-gpx-${nowTs}-${idx}`,
        name: trk.name,
        lineType,
        color: trackColor,
        weight: 1,
        visible: true,
        points: pts,
        latLonCoordinates: trk.latLonCoordinates,
        totalDistanceMeters: m.totalDistanceMeters,
        description: trk.description || `Diimpor dari GPX (${lineType.toUpperCase()})`,
        createdAt: new Date().toISOString(),
        hideSegmentDotsAndLabels: true, // CRITICAL: NEVER render dots or markers for trackpoints
      });

      kmlFeatures.push({
        id: `gpx-trk-${nowTs}-${idx}`,
        name: trk.name,
        type: 'LineString',
        coordinates: pts.map((p) => [p.lon ?? 0, p.lat ?? 0]), // GeoJSON [lon, lat] format
        latLonCoordinates: trk.latLonCoordinates,              // Leaflet [lat, lon] format
        description: trk.description,
        color: trackColor,
        weight: 1,
      });
    }
  });

  // Ensure GPX track/route segment nodes are never duplicated as standalone Waypoint dots
  // if a GPX exporter dumped auto-named segment points (e.g. T1, TRK1, Segmen 1) into <wpt>
  const filteredWaypoints =
    routes.length > 0
      ? waypoints.filter((wp) => {
          const isGenericSegmentName =
            /^(t\d+|trk\d*[-_]?t?\d*|r\d+[-_]?t\d+|segmen\s*\d+|segment\s*\d+|tp\d+|pt\s*\d+|sta\s*\d+)$/i.test(
              wp.name.trim()
            );
          if (!isGenericSegmentName) return true;
          const matchesRouteVertex = routes.some((rt) =>
            rt.points.some(
              (pt) =>
                Math.hypot(pt.easting - wp.utmEasting, pt.northing - wp.utmNorthing) <= 2.5
            )
          );
          return !matchesRouteVertex;
        })
      : waypoints;

  const summaryText = `Berhasil mengimpor GPX: ${filteredWaypoints.length} Waypoint, ${routes.length} Route/Track/Line, ${areas.length} Area.`;
  return {
    waypoints: filteredWaypoints,
    routes,
    areas,
    kmlFeatures,
    summaryText,
  };
}

/**
 * Parses a KML coordinate tuple block ("lon,lat[,ele] lon,lat[,ele] ...")
 */
function parseKmlCoordinatesList(
  coordText: string
): { lon: number; lat: number; ele: number | null }[] {
  const results: { lon: number; lat: number; ele: number | null }[] = [];
  const tuples = coordText
    .trim()
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const tuple of tuples) {
    const parts = tuple.split(',');
    if (parts.length >= 2) {
      const lon = parseFloat(parts[0]);
      const lat = parseFloat(parts[1]);
      const rawEle = parts.length >= 3 && parts[2].trim() !== '' ? parseFloat(parts[2]) : NaN;
      if (!isNaN(lon) && !isNaN(lat)) {
        results.push({
          lon,
          lat,
          ele: Number.isFinite(rawEle) ? Math.round(rawEle) : null,
        });
      }
    }
  }
  return results;
}

/**
 * Parses KML 2.2 XML string into Waypoints, Routes/Tracks/Tracklogs/Lines, Areas, and KmlFeatures
 */
export function parseKmlXmlToTacticalData(
  kmlString: string,
  options: TacticalImportExportOptions = {}
): TacticalImportResult {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const asLandmark = Boolean(options.asLandmark);

  const waypoints: MapWaypoint[] = [];
  const routes: TacticalRoute[] = [];
  const areas: TacticalArea[] = [];
  const kmlFeatures: KmlFeature[] = [];
  const nowTs = Date.now();

  // Build document-level <Style id="..."> and <StyleMap id="..."> lookup tables
  const styleById = new Map<string, { lineColor?: string; polyColor?: string }>();
  const styleBlocks = extractAllTagBlocks(kmlString, 'Style');
  for (const sb of styleBlocks) {
    const sId = getAttrValue(sb.attrs, 'id');
    if (!sId) continue;
    const lsBlock = extractFirstTagText(sb.inner, 'LineStyle');
    const psBlock = extractFirstTagText(sb.inner, 'PolyStyle');
    const lsCol = lsBlock ? extractFirstTagText(lsBlock, 'color') : '';
    const psCol = psBlock ? extractFirstTagText(psBlock, 'color') : '';
    styleById.set(sId, {
      lineColor: lsCol || undefined,
      polyColor: psCol || undefined,
    });
  }
  const styleMapBlocks = extractAllTagBlocks(kmlString, 'StyleMap');
  for (const smb of styleMapBlocks) {
    const smId = getAttrValue(smb.attrs, 'id');
    if (!smId) continue;
    const refUrl = extractFirstTagText(smb.inner, 'styleUrl').replace(/^#/, '').trim();
    if (refUrl && styleById.has(refUrl)) {
      styleById.set(smId, styleById.get(refUrl)!);
    }
  }

  const rawPlacemarkBlocks = extractAllTagBlocks(kmlString, 'Placemark');
  // Fallback: if KML has geometry without a <Placemark> wrapper, treat entire Document/kml as 1 block
  const placemarkBlocks =
    rawPlacemarkBlocks.length > 0
      ? rawPlacemarkBlocks
      : /<(?:[a-zA-Z0-9_]+:)?(?:Polygon|LinearRing|LineString|Point)[\s>]/i.test(kmlString)
        ? [{ attrs: '', inner: kmlString }]
        : [];

  placemarkBlocks.forEach((pm, idx) => {
    const name = extractFirstTagText(pm.inner, 'name') || `Fitur KML #${idx + 1}`;
    const desc = extractFirstTagText(pm.inner, 'description') || '';
    const styleUrlRef = extractFirstTagText(pm.inner, 'styleUrl').replace(/^#/, '').trim();
    const resolvedDocStyle = styleUrlRef ? styleById.get(styleUrlRef) : undefined;
    const inlineLineStyle = extractFirstTagText(pm.inner, 'LineStyle');
    const inlinePolyStyle = extractFirstTagText(pm.inner, 'PolyStyle');
    const kmlLineCol =
      (inlineLineStyle ? extractFirstTagText(inlineLineStyle, 'color') : '') ||
      resolvedDocStyle?.lineColor ||
      extractFirstTagText(pm.inner, 'color');
    const kmlPolyCol =
      (inlinePolyStyle ? extractFirstTagText(inlinePolyStyle, 'color') : '') ||
      resolvedDocStyle?.polyColor ||
      '';
    const kmlCol = kmlLineCol || kmlPolyCol;

    // Check ExtendedData for lineType or category
    let extLineType = '';
    let extCategory = '';
    const dataBlocks = extractAllTagBlocks(pm.inner, 'Data');
    for (const d of dataBlocks) {
      const dName = getAttrValue(d.attrs, 'name').toLowerCase();
      const dVal = extractFirstTagText(d.inner, 'value');
      if (dName === 'linetype' || dName === 'type') extLineType = dVal;
      if (dName === 'category') extCategory = dVal;
    }

    const polygonBlocks = extractAllTagBlocks(pm.inner, 'Polygon');
    const lineBlocks = extractAllTagBlocks(pm.inner, 'LineString');
    const gxTrackBlocks = extractAllTagBlocks(pm.inner, 'Track');

    // 1. Check <Point> (Only import as Waypoint if this Placemark is not a LineString/Track/Polygon)
    const pointBlocks =
      polygonBlocks.length === 0 && lineBlocks.length === 0 && gxTrackBlocks.length === 0
        ? extractAllTagBlocks(pm.inner, 'Point')
        : [];
    pointBlocks.forEach((ptBlock, pIdx) => {
      const coordStr = extractFirstTagText(ptBlock.inner, 'coordinates');
      const coords = parseKmlCoordinatesList(coordStr);
      if (coords.length > 0) {
        const { lon, lat, ele: tupleEle } = coords[0];
        const resolvedEle = extractElevationFromXmlNode(ptBlock.inner, pm.inner, tupleEle);
        const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
        const category = inferWaypointCategory(name, extCategory, desc);
        const wpName = pointBlocks.length > 1 ? `${name} #${pIdx + 1}` : name;

        waypoints.push({
          id: `wp-kml-${nowTs}-${idx}-${pIdx}`,
          name: wpName,
          category,
          utmEasting: Math.round(easting),
          utmNorthing: Math.round(northing),
          elevationMeters: resolvedEle,
          description: desc || 'Diimpor dari KML/KMZ',
          color: kmlCol ? kmlColorToHex(kmlCol, '#f59e0b') : asLandmark ? '#10b981' : '#f59e0b',
          isCustom: !asLandmark,
          visible: true,
          createdAt: new Date().toISOString(),
        });

        kmlFeatures.push({
          id: `kml-pt-${nowTs}-${idx}-${pIdx}`,
          name: wpName,
          type: 'Point',
          coordinates: [[lon, lat]],
          description: desc,
          color: '#ef4444',
        });
      }
    });

    // 2. Check <Polygon> (or standalone <LinearRing>) first so Polygon coordinates aren't mistaken for standalone LineStrings
    const rawPolygonBlocks = extractAllTagBlocks(pm.inner, 'Polygon');
    const standaloneRingBlocks =
      rawPolygonBlocks.length === 0 ? extractAllTagBlocks(pm.inner, 'LinearRing') : [];
    const effectivePolygonBlocks =
      rawPolygonBlocks.length > 0 ? rawPolygonBlocks : standaloneRingBlocks;

    effectivePolygonBlocks.forEach((polyBlock, polyIdx) => {
      const outerBlock = extractFirstTagText(polyBlock.inner, 'outerBoundaryIs') || polyBlock.inner;
      const coordStr = extractFirstTagText(outerBlock, 'coordinates');
      const coords = parseKmlCoordinatesList(coordStr);
      if (coords.length >= 3) {
        const rawVertices: RouteVertex[] = coords.map((c, cIdx) => {
          const [easting, northing] = latLonToUtm(c.lat, c.lon, zone, isSouthHemi, datum);
          return {
            id: `av-kml-${nowTs}-${idx}-${polyIdx}-${cIdx}`,
            easting: Number(easting.toFixed(2)),
            northing: Number(northing.toFixed(2)),
            lat: c.lat,
            lon: c.lon,
            label: `P${cIdx + 1}`,
            elevationMeters: c.ele,
          };
        });
        // Remove closing duplicate point if identical to first point
        const cleanPts =
          rawVertices.length > 3 &&
          Math.hypot(
            rawVertices[0].easting - rawVertices[rawVertices.length - 1].easting,
            rawVertices[0].northing - rawVertices[rawVertices.length - 1].northing
          ) < 1
            ? rawVertices.slice(0, -1)
            : rawVertices;

        const calc = calculatePolygonAreaAndPerimeter(cleanPts);
        const areaName =
          effectivePolygonBlocks.length > 1 ? `${name} #${polyIdx + 1}` : name;
        const defaultAreaPaletteCol = AREA_PALETTE[areas.length % AREA_PALETTE.length] || '#FFA500';
        const parsedStrokeHex = kmlLineCol ? kmlColorToHex(kmlLineCol, defaultAreaPaletteCol) : '';
        const areaColor =
          parsedStrokeHex && parsedStrokeHex.toLowerCase() !== '#ffffff'
            ? parsedStrokeHex
            : defaultAreaPaletteCol;
        const parsedFillHex = kmlPolyCol ? kmlColorToHex(kmlPolyCol, areaColor) : '';
        const areaFillColor =
          parsedFillHex && parsedFillHex.toLowerCase() !== '#ffffff' ? parsedFillHex : areaColor;

        // Convert KML [Lng, Lat] into Leaflet's required flat [Lat, Lng] coordinate pairs
        const latLonRing = normalizePolygonLatLonCoordinates(
          cleanPts.map((c) => [c.lon ?? 0, c.lat ?? 0]),
          'lnglat'
        );

        areas.push({
          id: `area-kml-${nowTs}-${idx}-${polyIdx}`,
          name: areaName,
          color: areaColor,
          fillColor: areaFillColor,
          fillOpacity: 0.35,
          weight: 1,
          visible: true,
          points: cleanPts,
          latLonCoordinates: latLonRing,
          areaSqMeters: calc.areaSqMeters,
          areaHectares: calc.areaHectares,
          areaSqKm: calc.areaSqKm,
          perimeterMeters: calc.perimeterMeters,
          centroidUtm: [calc.centroid.easting, calc.centroid.northing],
          description: desc || 'Area Poligon dari KML/KMZ',
          createdAt: new Date().toISOString(),
        });

        kmlFeatures.push({
          id: `kml-pg-${nowTs}-${idx}-${polyIdx}`,
          name: areaName,
          type: 'Polygon',
          coordinates: coords.map((c) => [c.lon, c.lat]),
          latLonCoordinates: latLonRing,
          description: desc,
          color: areaColor,
          fillColor: areaFillColor,
          fillOpacity: 0.35,
          weight: 1,
        });
      }
    });

    // 3. Check <LineString>
    lineBlocks.forEach((lsBlock, lsIdx) => {
      const coordStr = extractFirstTagText(lsBlock.inner, 'coordinates');
      const coords = parseKmlCoordinatesList(coordStr);
      if (coords.length >= 2) {
        const vertices: RouteVertex[] = coords.map((c, cIdx) => {
          const [easting, northing] = latLonToUtm(c.lat, c.lon, zone, isSouthHemi, datum);
          return {
            id: `rv-kml-${nowTs}-${idx}-${lsIdx}-${cIdx}`,
            easting: Number(easting.toFixed(2)),
            northing: Number(northing.toFixed(2)),
            lat: c.lat,
            lon: c.lon,
            label: undefined,
            segmentIndex: lsIdx,
            isSegmentNode: true,
            elevationMeters: c.ele,
          };
        });
        const m = calculateRouteMetrics(vertices);
        const rtName = lineBlocks.length > 1 ? `${name} #${lsIdx + 1}` : name;
        const lineType = inferLineType(extLineType, rtName, 'route');
        const rtColor = kmlCol
          ? kmlColorToHex(kmlCol, ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length])
          : ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length];

        routes.push({
          id: `route-kml-${nowTs}-${idx}-${lsIdx}`,
          name: rtName,
          lineType,
          color: rtColor,
          weight: 1,
          visible: true,
          points: vertices,
          latLonCoordinates: coords.map((c) => [c.lat, c.lon]),
          totalDistanceMeters: m.totalDistanceMeters,
          description: desc || `Diimpor dari KML/KMZ (${lineType.toUpperCase()})`,
          createdAt: new Date().toISOString(),
          hideSegmentDotsAndLabels: true,
        });

        kmlFeatures.push({
          id: `kml-ls-${nowTs}-${idx}-${lsIdx}`,
          name: rtName,
          type: 'LineString',
          coordinates: coords.map((c) => [c.lon, c.lat]),
          latLonCoordinates: coords.map((c) => [c.lat, c.lon]),
          description: desc,
          color: rtColor,
          weight: 1,
        });
      }
    });

    // 4. Check <gx:Track> (Google Earth / Garmin Tracklog extension)
    gxTrackBlocks.forEach((trkBlock, tIdx) => {
      const coordNodes = extractAllTagBlocks(trkBlock.inner, 'coord');
      const vertices: RouteVertex[] = [];
      coordNodes.forEach((cn, cIdx) => {
        const parts = cn.inner.trim().split(/\s+/).map(Number);
        if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
          const lon = parts[0];
          const lat = parts[1];
          const ele = parts.length >= 3 && !isNaN(parts[2]) ? Math.round(parts[2]) : null;
          const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
          vertices.push({
            id: `gxtrk-${nowTs}-${idx}-${tIdx}-${cIdx}`,
            easting: Number(easting.toFixed(2)),
            northing: Number(northing.toFixed(2)),
            lat,
            lon,
            label: undefined,
            segmentIndex: tIdx,
            isSegmentNode: true,
            elevationMeters: ele,
          });
        }
      });
      if (vertices.length >= 2) {
        const m = calculateRouteMetrics(vertices);
        const rtName = gxTrackBlocks.length > 1 ? `${name} #${tIdx + 1}` : name;
        const trkColor = kmlCol
          ? kmlColorToHex(kmlCol, ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length])
          : ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length];
        routes.push({
          id: `gxtrack-kml-${nowTs}-${idx}-${tIdx}`,
          name: rtName,
          lineType: 'tracklog',
          color: trkColor,
          weight: 1,
          visible: true,
          points: vertices,
          latLonCoordinates: vertices.map((v) => [v.lat ?? 0, v.lon ?? 0]),
          totalDistanceMeters: m.totalDistanceMeters,
          description: desc || 'Tracklog gx:Track dari KML/KMZ',
          createdAt: new Date().toISOString(),
          hideSegmentDotsAndLabels: true,
        });
        kmlFeatures.push({
          id: `kml-gxtrk-${nowTs}-${idx}-${tIdx}`,
          name: rtName,
          type: 'LineString',
          coordinates: vertices.map((v) => [v.lon ?? 0, v.lat ?? 0]),
          latLonCoordinates: vertices.map((v) => [v.lat ?? 0, v.lon ?? 0]),
          description: desc,
          color: trkColor,
          weight: 1,
        });
      }
    });
  });

  const summaryText = `Berhasil mengimpor KML/KMZ: ${waypoints.length} Waypoint, ${routes.length} Route/Track/Line, ${areas.length} Area.`;
  return {
    waypoints,
    routes,
    areas,
    kmlFeatures,
    summaryText,
  };
}

/**
 * Legacy helper: Parses KML XML text into KmlFeature array
 */
export function parseKmlXml(kmlString: string): KmlFeature[] {
  return parseKmlXmlToTacticalData(kmlString).kmlFeatures;
}

/**
 * Legacy helper: Handles either .kml or .kmz File objects and returns KmlFeature array
 */
export async function loadKmlOrKmzFile(file: File): Promise<KmlFeature[]> {
  const res = await importGpxKmlKmzFile(file);
  return res.kmlFeatures;
}

/**
 * Parses a GeoJSON string or object (FeatureCollection, Feature, or Geometry)
 * into Waypoints, Routes/Tracks/Lines, Areas (Polygons), and KmlFeatures.
 * Unwraps 3D Polygon `[[[lng, lat], ...]]` and 4D MultiPolygon `[[[[lng, lat], ...]]]` rings
 * and converts `[Lng, Lat]` into Leaflet's `[Lat, Lng]` pair format with visible fill styling.
 */
export function parseGeoJsonToTacticalData(
  geoJsonInput: string | Record<string, any> | any[],
  options: TacticalImportExportOptions = {}
): TacticalImportResult {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const asLandmark = Boolean(options.asLandmark);

  let parsed: any;
  if (typeof geoJsonInput === 'string') {
    const cleanJson = geoJsonInput.replace(/^\uFEFF/, '').trim();
    try {
      parsed = JSON.parse(cleanJson);
    } catch {
      throw new Error('Format JSON/GeoJSON tidak valid atau rusak.');
    }
  } else {
    parsed = geoJsonInput;
  }

  const waypoints: MapWaypoint[] = [];
  const routes: TacticalRoute[] = [];
  const areas: TacticalArea[] = [];
  const kmlFeatures: KmlFeature[] = [];
  const nowTs = Date.now();

  const rawFeatures: any[] = Array.isArray(parsed)
    ? parsed
    : parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)
      ? parsed.features
      : parsed?.type === 'Feature'
        ? [parsed]
        : parsed?.type
          ? [{ type: 'Feature', properties: {}, geometry: parsed }]
          : [];

  rawFeatures.forEach((feat, idx) => {
    const geom = feat?.geometry || feat;
    const props = feat?.properties || {};
    if (!geom || !geom.type) return;

    const name =
      props.name ||
      props.title ||
      props.label ||
      props.NAMOBJ ||
      `Fitur GeoJSON #${idx + 1}`;
    const desc = props.description || props.desc || props.REMARK || '';
    const propColor =
      props.color || props.stroke || props.fillColor || props.fill || undefined;

    if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
      const lon = Number(geom.coordinates[0]);
      const lat = Number(geom.coordinates[1]);
      const rawEle =
        geom.coordinates.length >= 3 && geom.coordinates[2] !== null && geom.coordinates[2] !== undefined
          ? Number(geom.coordinates[2])
          : props.elevationMeters ?? props.ele ?? props.altitude ?? props.elevation;
      const ele = rawEle !== undefined && rawEle !== null && Number.isFinite(Number(rawEle))
        ? Math.round(Number(rawEle))
        : null;
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
        const category = inferWaypointCategory(name, props.category || '', desc);
        const rawCreatedAt = props.createdAt || props.time || props.timestamp;
        waypoints.push({
          id: `wp-geojson-${nowTs}-${idx}`,
          name,
          category,
          utmEasting: Math.round(easting),
          utmNorthing: Math.round(northing),
          elevationMeters: ele,
          description: desc || 'Diimpor dari GeoJSON',
          color: propColor || (asLandmark ? '#10b981' : '#f59e0b'),
          isCustom: !asLandmark,
          visible: true,
          createdAt:
            rawCreatedAt && !isNaN(Date.parse(String(rawCreatedAt)))
              ? new Date(String(rawCreatedAt)).toISOString()
              : new Date().toISOString(),
        });
        kmlFeatures.push({
          id: `geojson-pt-${nowTs}-${idx}`,
          name,
          type: 'Point',
          coordinates: [[lon, lat]],
          latLonCoordinates: [[lat, lon]],
          description: desc,
          color: propColor || '#f59e0b',
        });
      }
      return;
    }

    if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
      const polygonRings: any[] =
        geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)
          ? geom.coordinates
          : [geom.coordinates];

      polygonRings.forEach((polyCoords, pIdx) => {
        const latLonRing = normalizePolygonLatLonCoordinates(polyCoords, 'lnglat');
        if (latLonRing.length < 3) return;

        const cleanPts: RouteVertex[] = latLonRing.map(([lat, lon], cIdx) => {
          const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
          return {
            id: `av-geojson-${nowTs}-${idx}-${pIdx}-${cIdx}`,
            easting: Number(easting.toFixed(2)),
            northing: Number(northing.toFixed(2)),
            lat,
            lon,
            label: `P${cIdx + 1}`,
          };
        });

        const calc = calculatePolygonAreaAndPerimeter(cleanPts);
        const areaColor =
          propColor || '#FFA500';
        const areaFillColor =
          props.fillColor || props.fill || areaColor || '#FFA500';
        const areaFillOpacity =
          typeof props.fillOpacity === 'number'
            ? Math.max(0.35, Math.min(0.85, props.fillOpacity))
            : 0.35;
        const areaName = polygonRings.length > 1 ? `${name} #${pIdx + 1}` : name;

        areas.push({
          id: `area-geojson-${nowTs}-${idx}-${pIdx}`,
          name: areaName,
          color: areaColor,
          fillColor: areaFillColor,
          fillOpacity: areaFillOpacity,
          weight: 1,
          visible: true,
          points: cleanPts,
          latLonCoordinates: latLonRing,
          areaSqMeters: calc.areaSqMeters,
          areaHectares: calc.areaHectares,
          areaSqKm: calc.areaSqKm,
          perimeterMeters: calc.perimeterMeters,
          centroidUtm: [calc.centroid.easting, calc.centroid.northing],
          description: desc || 'Area Poligon dari GeoJSON',
          createdAt: new Date().toISOString(),
        });

        kmlFeatures.push({
          id: `geojson-pg-${nowTs}-${idx}-${pIdx}`,
          name: areaName,
          type: 'Polygon',
          coordinates: latLonRing.map(([lat, lon]) => [lon, lat]),
          latLonCoordinates: latLonRing,
          description: desc,
          color: areaColor,
          fillColor: areaFillColor,
          fillOpacity: areaFillOpacity,
          weight: 1,
        });
      });
      return;
    }

    if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
      const lineArrays: any[] =
        geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)
          ? geom.coordinates
          : [geom.coordinates];

      lineArrays.forEach((lineCoords, lIdx) => {
        if (!Array.isArray(lineCoords) || lineCoords.length < 2) return;
        const vertices: RouteVertex[] = [];
        lineCoords.forEach((c: any, cIdx: number) => {
          if (!Array.isArray(c) || c.length < 2) return;
          const lon = Number(c[0]);
          const lat = Number(c[1]);
          if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
          const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
          vertices.push({
            id: `rv-geojson-${nowTs}-${idx}-${lIdx}-${cIdx}`,
            easting: Number(easting.toFixed(2)),
            northing: Number(northing.toFixed(2)),
            lat,
            lon,
            label: undefined,
            segmentIndex: lIdx,
            isSegmentNode: true,
          });
        });
        if (vertices.length < 2) return;
        const m = calculateRouteMetrics(vertices);
        const rtName = lineArrays.length > 1 ? `${name} #${lIdx + 1}` : name;
        const rtColor = propColor || ROUTE_PALETTE[routes.length % ROUTE_PALETTE.length];
        const lineType = inferLineType(props.lineType || props.featureType || '', rtName, 'route');

        routes.push({
          id: `route-geojson-${nowTs}-${idx}-${lIdx}`,
          name: rtName,
          lineType,
          color: rtColor,
          weight: 1,
          visible: true,
          points: vertices,
          latLonCoordinates: vertices.map((v) => [v.lat ?? 0, v.lon ?? 0]),
          totalDistanceMeters: m.totalDistanceMeters,
          description: desc || 'Diimpor dari GeoJSON',
          createdAt: new Date().toISOString(),
          hideSegmentDotsAndLabels: true,
        });

        kmlFeatures.push({
          id: `geojson-ls-${nowTs}-${idx}-${lIdx}`,
          name: rtName,
          type: 'LineString',
          coordinates: vertices.map((v) => [v.lon ?? 0, v.lat ?? 0]),
          latLonCoordinates: vertices.map((v) => [v.lat ?? 0, v.lon ?? 0]),
          description: desc,
          color: rtColor,
          weight: 1,
        });
      });
    }
  });

  const summaryText = `Berhasil mengimpor GeoJSON: ${waypoints.length} Waypoint, ${routes.length} Route/Track/Line, ${areas.length} Area.`;
  return {
    waypoints,
    routes,
    areas,
    kmlFeatures,
    summaryText,
  };
}

export type DetectedVectorFileFormat = 'kmz' | 'geojson' | 'gpx' | 'kml' | 'unknown';

export interface VectorFileDetectionResult {
  format: DetectedVectorFileFormat;
  decodedText: string;
  isZipSignature: boolean;
}

/**
 * Content-based format detector for GPX / KML / KMZ / GeoJSON files.
 * Uses BOTH lowercase filename extension AND binary/text content sniffing so Android WebView
 * files whose extension or MIME type was stripped by the native content resolver still parse cleanly:
 * - KMZ: First 4 bytes are ZIP signature (0x50 0x4B 0x03 0x04) OR filename ends with .kmz
 * - GeoJSON: Decoded UTF-8 text (trimmed, stripping UTF-8 BOM \uFEFF) starts with `{` or `[` OR filename ends with .geojson/.json
 * - GPX: Decoded UTF-8 text contains `<gpx` (case-insensitive) OR filename ends with .gpx
 * - KML: Decoded UTF-8 text contains `<kml` (case-insensitive) OR filename ends with .kml
 */
export function detectVectorFileFormatFromBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string = ''
): VectorFileDetectionResult {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const lower = (fileName || '').trim().toLowerCase();

  const isZipSignature =
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (isZipSignature || lower.endsWith('.kmz')) {
    return {
      format: 'kmz',
      decodedText: '',
      isZipSignature,
    };
  }

  const rawText = new TextDecoder('utf-8').decode(bytes);
  const decodedText = rawText.replace(/^\uFEFF/, '').trim();

  if (
    decodedText.startsWith('{') ||
    decodedText.startsWith('[') ||
    lower.endsWith('.geojson') ||
    lower.endsWith('.json')
  ) {
    return {
      format: 'geojson',
      decodedText,
      isZipSignature: false,
    };
  }

  if (
    /<gpx[\s>]/i.test(decodedText) ||
    /<(?:[a-zA-Z0-9_]+:)?(?:wpt|trk|rte)[\s>]/i.test(decodedText) ||
    lower.endsWith('.gpx')
  ) {
    return {
      format: 'gpx',
      decodedText,
      isZipSignature: false,
    };
  }

  if (
    /<kml[\s>]/i.test(decodedText) ||
    /<(?:[a-zA-Z0-9_]+:)?(?:Placemark|Document|Folder|GroundOverlay|NetworkLink|Polygon|LinearRing|LineString|Point)[\s>]/i.test(
      decodedText
    ) ||
    lower.endsWith('.kml')
  ) {
    return {
      format: 'kml',
      decodedText,
      isZipSignature: false,
    };
  }

  return {
    format: 'unknown',
    decodedText,
    isZipSignature: false,
  };
}

/**
 * Reads a File/Blob into an ArrayBuffer reliably across Android WebView and desktop browsers.
 */
export async function readFileAsArrayBuffer(
  file: File | Blob | ArrayBuffer | Uint8Array
): Promise<ArrayBuffer> {
  if (file instanceof ArrayBuffer) {
    return file;
  }
  if (file instanceof Uint8Array) {
    return file.slice().buffer as ArrayBuffer;
  }
  if (typeof (file as Blob).arrayBuffer === 'function') {
    return await (file as Blob).arrayBuffer();
  }
  if (typeof (file as File).text === 'function') {
    const text = await (file as File).text();
    return new TextEncoder().encode(text).buffer as ArrayBuffer;
  }
  throw new Error('Objek file tidak dapat dibaca sebagai ArrayBuffer.');
}

/**
 * Unified importer for .gpx, .kml, .kmz, and .geojson/.json File objects.
 * Reads the file via `await file.arrayBuffer()` and detects the format using both
 * filename extension and content sniffing (ZIP magic bytes, JSON brackets, <gpx, <kml).
 * Returns structured Waypoints, Routes/Tracks/Tracklogs/Lines, Areas, and KmlFeatures.
 */
export async function importGpxKmlKmzFile(
  file: File,
  options: TacticalImportExportOptions = {}
): Promise<TacticalImportResult> {
  const fileName = file?.name || 'berkas_impor';
  const arrayBuffer = await readFileAsArrayBuffer(file);
  if (arrayBuffer.byteLength === 0) {
    throw new Error(`File "${fileName}" kosong (0 byte).`);
  }

  const detected = detectVectorFileFormatFromBuffer(arrayBuffer, fileName);

  if (detected.format === 'kmz') {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(arrayBuffer);
    } catch {
      throw new Error(`Arsip KMZ "${fileName}" rusak atau bukan file ZIP/KMZ yang valid.`);
    }

    let kmlContent = '';
    let gpxContent = '';
    let geoJsonContent = '';

    for (const entryName of Object.keys(zip.files)) {
      const entry = zip.files[entryName];
      if (!entry || entry.dir) continue;
      const fLower = entryName.toLowerCase();
      if (fLower.endsWith('.kml')) {
        kmlContent = (await entry.async('text')).replace(/^\uFEFF/, '').trim();
        break;
      } else if (fLower.endsWith('.gpx')) {
        gpxContent = (await entry.async('text')).replace(/^\uFEFF/, '').trim();
      } else if (fLower.endsWith('.geojson') || fLower.endsWith('.json')) {
        geoJsonContent = (await entry.async('text')).replace(/^\uFEFF/, '').trim();
      }
    }

    // Fallback content sniffing inside ZIP if inner file lacked a standard .kml/.gpx extension
    if (!kmlContent && !gpxContent && !geoJsonContent) {
      for (const entryName of Object.keys(zip.files)) {
        const entry = zip.files[entryName];
        if (!entry || entry.dir) continue;
        try {
          const candidateText = (await entry.async('text')).replace(/^\uFEFF/, '').trim();
          if (/<kml[\s>]/i.test(candidateText) || /<Placemark[\s>]/i.test(candidateText)) {
            kmlContent = candidateText;
            break;
          } else if (/<gpx[\s>]/i.test(candidateText)) {
            gpxContent = candidateText;
            break;
          } else if (candidateText.startsWith('{') || candidateText.startsWith('[')) {
            geoJsonContent = candidateText;
            break;
          }
        } catch {
          // ignore binary entry
        }
      }
    }

    if (kmlContent) {
      return parseKmlXmlToTacticalData(kmlContent, options);
    }
    if (gpxContent) {
      return parseGpxXmlToTacticalData(gpxContent, options);
    }
    if (geoJsonContent) {
      return parseGeoJsonToTacticalData(geoJsonContent, options);
    }
    throw new Error('Tidak ditemukan file .kml di dalam arsip KMZ ini.');
  }

  if (detected.format === 'geojson') {
    const trimmed = detected.decodedText;
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      throw new Error(`File GeoJSON "${fileName}" rusak atau tidak diawali objek JSON.`);
    }
    return parseGeoJsonToTacticalData(trimmed, options);
  }

  if (detected.format === 'gpx') {
    const text = detected.decodedText;
    if (!/<(?:[a-zA-Z0-9_]+:)?(?:gpx|wpt|trk|rte)[\s>]/i.test(text)) {
      throw new Error(`File GPX "${fileName}" tidak memiliki elemen <gpx> yang valid atau rusak.`);
    }
    return parseGpxXmlToTacticalData(text, options);
  }

  if (detected.format === 'kml') {
    const text = detected.decodedText;
    if (
      !/<(?:[a-zA-Z0-9_]+:)?(?:kml|Placemark|Document|Folder|GroundOverlay|NetworkLink|Polygon|LinearRing|LineString|Point)[\s>]/i.test(
        text
      )
    ) {
      throw new Error(`File KML "${fileName}" tidak memiliki elemen <kml> yang valid atau rusak.`);
    }
    return parseKmlXmlToTacticalData(text, options);
  }

  throw new Error(
    `Format file "${fileName}" tidak didukung atau rusak. Gunakan file GPX (.gpx), KML (.kml), KMZ (.kmz), atau GeoJSON (.geojson).`
  );
}

/**
 * Exports Waypoints, Routes, Tracks, Tracklogs, Lines, and Areas to GPX 1.1 XML string.
 * - Waypoints -> <wpt>
 * - Routes (lineType === 'route') -> <rte><rtept>
 * - Tracks / Tracklogs / Lines -> <trk><type>...</type><trkseg><trkpt>
 * - Areas (Polygons) -> closed <trk><type>area</type><trkseg><trkpt> so GPX preserves areas too.
 */
export function exportTacticalDataToGpx(
  payload: TacticalExportPayload,
  options: TacticalImportExportOptions = {}
): string {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const docTitle = options.documentTitle || 'LANDNAV LAB Tactical GIS Export';
  const nowIso = new Date().toISOString();

  const waypoints = payload.waypoints || [];
  const routes = payload.routes || [];
  const areas = payload.areas || [];

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="LANDNAV LAB Tactical GIS - https://landnav.id" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',
    '  <metadata>',
    `    <name>${escapeXml(docTitle)}</name>`,
    `    <desc>Ekspor Data Navigasi Taktis (Waypoint, Route, Track, Tracklog, Line, Area) - UTM Zona ${zone}${isSouthHemi ? 'S' : 'N'} (${datum})</desc>`,
    `    <time>${nowIso}</time>`,
    '  </metadata>',
  ];

  // 1. Waypoints (<wpt>)
  for (const wp of waypoints) {
    const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi, datum);
    lines.push(`  <wpt lat="${ll.lat.toFixed(7)}" lon="${ll.lon.toFixed(7)}">`);
    if (wp.elevationMeters !== undefined && wp.elevationMeters !== null && Number.isFinite(wp.elevationMeters)) {
      lines.push(`    <ele>${wp.elevationMeters}</ele>`);
    }
    lines.push(`    <name>${escapeXml(wp.name)}</name>`);
    const descParts = [
      wp.description || '',
      `UTM: ${Math.round(wp.utmEasting)}mE, ${Math.round(wp.utmNorthing)}mN`,
    ].filter(Boolean);
    lines.push(`    <desc>${escapeXml(descParts.join(' | '))}</desc>`);
    lines.push(`    <sym>${escapeXml(wp.category)}</sym>`);
    lines.push(`    <type>${escapeXml(wp.category)}</type>`);
    lines.push('  </wpt>');
  }

  // 2. Routes (<rte>) for lineType === 'route' (or default)
  for (const rt of routes) {
    const lType: TacticalLineType = rt.lineType || 'route';
    if (lType === 'route') {
      lines.push('  <rte>');
      lines.push(`    <name>${escapeXml(rt.name)}</name>`);
      lines.push(
        `    <desc>${escapeXml(
          rt.description || `Panjang Total: ${rt.totalDistanceMeters.toFixed(1)} m`
        )}</desc>`
      );
      lines.push('    <type>route</type>');
      for (let i = 0; i < rt.points.length; i++) {
        const pt = rt.points[i];
        const ll =
          pt.lat !== undefined && pt.lon !== undefined
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
        lines.push(`    <rtept lat="${ll.lat.toFixed(7)}" lon="${ll.lon.toFixed(7)}">`);
        if (pt.elevationMeters !== undefined && pt.elevationMeters !== null && Number.isFinite(pt.elevationMeters)) {
          lines.push(`      <ele>${pt.elevationMeters}</ele>`);
        }
        lines.push(`      <name>${escapeXml(pt.label || `T${i + 1}`)}</name>`);
        lines.push('    </rtept>');
      }
      lines.push('  </rte>');
    }
  }

  // 3. Tracks / Tracklogs / Lines (<trk>)
  for (const rt of routes) {
    const lType: TacticalLineType = rt.lineType || 'route';
    if (lType !== 'route') {
      lines.push('  <trk>');
      lines.push(`    <name>${escapeXml(rt.name)}</name>`);
      lines.push(
        `    <desc>${escapeXml(
          rt.description ||
            `${lType.toUpperCase()} - Panjang Total: ${rt.totalDistanceMeters.toFixed(1)} m`
        )}</desc>`
      );
      lines.push(`    <type>${escapeXml(lType)}</type>`);
      lines.push('    <trkseg>');
      for (let i = 0; i < rt.points.length; i++) {
        const pt = rt.points[i];
        const ll =
          pt.lat !== undefined && pt.lon !== undefined
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
        lines.push(`      <trkpt lat="${ll.lat.toFixed(7)}" lon="${ll.lon.toFixed(7)}">`);
        if (pt.elevationMeters !== undefined && pt.elevationMeters !== null && Number.isFinite(pt.elevationMeters)) {
          lines.push(`        <ele>${pt.elevationMeters}</ele>`);
        }
        lines.push('      </trkpt>');
      }
      lines.push('    </trkseg>');
      lines.push('  </trk>');
    }
  }

  // 4. Areas / Polygons (<trk> with <type>area</type> and closed ring)
  for (const ar of areas) {
    if (ar.points.length < 3) continue;
    lines.push('  <trk>');
    lines.push(`    <name>${escapeXml(ar.name)}</name>`);
    lines.push(
      `    <desc>${escapeXml(
        ar.description ||
          `Luas: ${ar.areaHectares.toFixed(3)} ha (${Math.round(ar.areaSqMeters)} m²) | Keliling: ${Math.round(ar.perimeterMeters)} m`
      )}</desc>`
    );
    lines.push('    <type>area</type>');
    lines.push('    <trkseg>');
    const closedPts = [...ar.points, ar.points[0]];
    for (let i = 0; i < closedPts.length; i++) {
      const pt = closedPts[i];
      const ll =
        pt.lat !== undefined && pt.lon !== undefined
          ? { lat: pt.lat, lon: pt.lon }
          : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
      lines.push(`      <trkpt lat="${ll.lat.toFixed(7)}" lon="${ll.lon.toFixed(7)}">`);
      if (pt.elevationMeters !== undefined && pt.elevationMeters !== null && Number.isFinite(pt.elevationMeters)) {
        lines.push(`        <ele>${pt.elevationMeters}</ele>`);
      }
      lines.push(`        <name>${escapeXml(pt.label || `P${i + 1}`)}</name>`);
      lines.push('      </trkpt>');
    }
    lines.push('    </trkseg>');
    lines.push('  </trk>');
  }

  lines.push('</gpx>');
  return lines.join('\n');
}

/**
 * Exports Waypoints, Routes, Tracks, Tracklogs, Lines, and Areas to OGC KML 2.2 XML string.
 */
export function exportTacticalDataToKml(
  payload: TacticalExportPayload,
  options: TacticalImportExportOptions = {}
): string {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const docTitle = options.documentTitle || 'LANDNAV LAB Tactical GIS Export';

  const waypoints = payload.waypoints || [];
  const routes = payload.routes || [];
  const areas = payload.areas || [];

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">',
    '  <Document>',
    `    <name>${escapeXml(docTitle)}</name>`,
    `    <description>Ekspor Data Taktis LANDNAV LAB (Waypoint, Route, Track, Tracklog, Line, Area) - UTM Zona ${zone}${isSouthHemi ? 'S' : 'N'} (${datum})</description>`,
  ];

  // 1. Folder: Waypoints
  if (waypoints.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Waypoints &amp; Landmarks</name>');
    for (const wp of waypoints) {
      const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi, datum);
      const hasValidEle = wp.elevationMeters !== undefined && wp.elevationMeters !== null && Number.isFinite(wp.elevationMeters);
      const kmlCoordStr = hasValidEle
        ? `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)},${wp.elevationMeters}`
        : `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)}`;
      const kmlColor = hexToKmlColor(wp.color || '#f59e0b', 'ff');
      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(wp.name)}</name>`);
      lines.push(
        `        <description>${escapeXml(
          `${wp.description || ''} (UTM: ${Math.round(wp.utmEasting)}mE, ${Math.round(wp.utmNorthing)}mN)`.trim()
        )}</description>`
      );
      lines.push('        <Style>');
      lines.push('          <IconStyle>');
      lines.push(`            <color>${kmlColor}</color>`);
      lines.push('          </IconStyle>');
      lines.push('        </Style>');
      lines.push('        <ExtendedData>');
      lines.push(`          <Data name="category"><value>${escapeXml(wp.category)}</value></Data>`);
      lines.push(`          <Data name="utmEasting"><value>${Math.round(wp.utmEasting)}</value></Data>`);
      lines.push(`          <Data name="utmNorthing"><value>${Math.round(wp.utmNorthing)}</value></Data>`);
      if (hasValidEle) {
        lines.push(`          <Data name="elevation"><value>${wp.elevationMeters}</value></Data>`);
      }
      lines.push('        </ExtendedData>');
      lines.push('        <Point>');
      if (hasValidEle) {
        lines.push(`          <Altitude>${wp.elevationMeters}</Altitude>`);
      }
      lines.push(`          <coordinates>${kmlCoordStr}</coordinates>`);
      lines.push('        </Point>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  // 2. Folder: Routes, Tracks, Tracklogs & Lines
  if (routes.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Routes, Tracks, Tracklogs &amp; Lines</name>');
    for (const rt of routes) {
      const lType: TacticalLineType = rt.lineType || 'route';
      const kmlColor = hexToKmlColor(rt.color || '#f59e0b', 'ff');
      const coordTuples = rt.points.map((pt) => {
        const ll =
          pt.lat !== undefined && pt.lon !== undefined
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
        const hasEle = pt.elevationMeters !== undefined && pt.elevationMeters !== null && Number.isFinite(pt.elevationMeters);
        return hasEle
          ? `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)},${pt.elevationMeters}`
          : `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)}`;
      });

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(rt.name)}</name>`);
      lines.push(
        `        <description>${escapeXml(
          rt.description ||
            `Tipe: ${lType.toUpperCase()} | Total Jarak: ${rt.totalDistanceMeters.toFixed(1)} m (${rt.points.length} titik)`
        )}</description>`
      );
      lines.push('        <Style>');
      lines.push('          <LineStyle>');
      lines.push(`            <color>${kmlColor}</color>`);
      lines.push('            <width>3.5</width>');
      lines.push('          </LineStyle>');
      lines.push('        </Style>');
      lines.push('        <ExtendedData>');
      lines.push(`          <Data name="lineType"><value>${escapeXml(lType)}</value></Data>`);
      lines.push(
        `          <Data name="totalDistanceMeters"><value>${rt.totalDistanceMeters.toFixed(1)}</value></Data>`
      );
      lines.push('        </ExtendedData>');
      lines.push('        <LineString>');
      lines.push('          <tessellate>1</tessellate>');
      lines.push(`          <coordinates>${coordTuples.join(' ')}</coordinates>`);
      lines.push('        </LineString>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  // 3. Folder: Areas & Polygons
  if (areas.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Areas &amp; Polygons</name>');
    for (const ar of areas) {
      if (ar.points.length < 3) continue;
      const strokeColor = hexToKmlColor(ar.color || '#10b981', 'ff');
      const fillColor = hexToKmlColor(ar.color || '#10b981', '55');
      const closedPts = [...ar.points, ar.points[0]];
      const coordTuples = closedPts.map((pt) => {
        const ll =
          pt.lat !== undefined && pt.lon !== undefined
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
        const hasEle = pt.elevationMeters !== undefined && pt.elevationMeters !== null && Number.isFinite(pt.elevationMeters);
        return hasEle
          ? `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)},${pt.elevationMeters}`
          : `${ll.lon.toFixed(7)},${ll.lat.toFixed(7)}`;
      });

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(ar.name)}</name>`);
      lines.push(
        `        <description>${escapeXml(
          ar.description ||
            `Luas: ${ar.areaHectares.toFixed(3)} ha (${Math.round(ar.areaSqMeters)} m²) | Keliling: ${Math.round(ar.perimeterMeters)} m`
        )}</description>`
      );
      lines.push('        <Style>');
      lines.push('          <LineStyle>');
      lines.push(`            <color>${strokeColor}</color>`);
      lines.push('            <width>2.5</width>');
      lines.push('          </LineStyle>');
      lines.push('          <PolyStyle>');
      lines.push(`            <color>${fillColor}</color>`);
      lines.push('          </PolyStyle>');
      lines.push('        </Style>');
      lines.push('        <ExtendedData>');
      lines.push(`          <Data name="areaSqMeters"><value>${Math.round(ar.areaSqMeters)}</value></Data>`);
      lines.push(`          <Data name="areaHectares"><value>${ar.areaHectares.toFixed(4)}</value></Data>`);
      lines.push(`          <Data name="perimeterMeters"><value>${Math.round(ar.perimeterMeters)}</value></Data>`);
      lines.push('        </ExtendedData>');
      lines.push('        <Polygon>');
      lines.push('          <tessellate>1</tessellate>');
      lines.push('          <outerBoundaryIs>');
      lines.push('            <LinearRing>');
      lines.push(`              <coordinates>${coordTuples.join(' ')}</coordinates>`);
      lines.push('            </LinearRing>');
      lines.push('          </outerBoundaryIs>');
      lines.push('        </Polygon>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  lines.push('  </Document>');
  lines.push('</kml>');
  return lines.join('\n');
}

/**
 * Generates a compressed KMZ archive (Uint8Array) containing `doc.kml`
 */
export async function exportTacticalDataToKmzUint8Array(
  payload: TacticalExportPayload,
  options: TacticalImportExportOptions = {}
): Promise<Uint8Array> {
  const kmlXml = exportTacticalDataToKml(payload, options);
  const zip = new JSZip();
  zip.file('doc.kml', kmlXml);
  return await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Generates a compressed KMZ Blob ready for browser download
 */
export async function exportTacticalDataToKmzBlob(
  payload: TacticalExportPayload,
  options: TacticalImportExportOptions = {}
): Promise<Blob> {
  const bytes = await exportTacticalDataToKmzUint8Array(payload, options);
  return new Blob([bytes.slice().buffer as ArrayBuffer], {
    type: 'application/vnd.google-earth.kmz',
  });
}

/**
 * Exports Waypoints, Routes/Tracks/Tracklogs/Lines, and Areas (Polygons) to RFC 7946 GeoJSON FeatureCollection string.
 */
export function exportTacticalDataToGeoJson(
  payload: TacticalExportPayload,
  options: TacticalImportExportOptions = {}
): string {
  const zone = options.zone || 49;
  const isSouthHemi = options.isSouthHemi !== undefined ? options.isSouthHemi : true;
  const datum = options.datum || 'WGS84';
  const docTitle = options.documentTitle || 'LANDNAV LAB Tactical GIS Export';

  const waypoints = payload.waypoints || [];
  const routes = payload.routes || [];
  const areas = payload.areas || [];

  const features: Array<Record<string, unknown>> = [];

  for (const wp of waypoints) {
    const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi, datum);
    const hasEle =
      wp.elevationMeters !== undefined &&
      wp.elevationMeters !== null &&
      Number.isFinite(wp.elevationMeters);
    features.push({
      type: 'Feature',
      id: wp.id,
      properties: {
        name: wp.name,
        featureType: 'waypoint',
        category: wp.category,
        description: wp.description || '',
        color: wp.color || '#ef4444',
        utmEasting: Math.round(wp.utmEasting),
        utmNorthing: Math.round(wp.utmNorthing),
        elevationMeters: hasEle ? wp.elevationMeters : null,
        createdAt: wp.createdAt || new Date().toISOString(),
      },
      geometry: {
        type: 'Point',
        coordinates: hasEle
          ? [Number(ll.lon.toFixed(7)), Number(ll.lat.toFixed(7)), wp.elevationMeters]
          : [Number(ll.lon.toFixed(7)), Number(ll.lat.toFixed(7))],
      },
    });
  }

  for (const rt of routes) {
    if (!rt.points || rt.points.length < 2) continue;
    const coords = rt.points.map((pt) => {
      const ll =
        pt.lat !== undefined && pt.lon !== undefined
          ? { lat: pt.lat, lon: pt.lon }
          : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
      const hasEle =
        pt.elevationMeters !== undefined &&
        pt.elevationMeters !== null &&
        Number.isFinite(pt.elevationMeters);
      return hasEle
        ? [Number(ll.lon.toFixed(7)), Number(ll.lat.toFixed(7)), pt.elevationMeters]
        : [Number(ll.lon.toFixed(7)), Number(ll.lat.toFixed(7))];
    });
    features.push({
      type: 'Feature',
      id: rt.id,
      properties: {
        name: rt.name,
        featureType: 'route',
        lineType: rt.lineType || 'route',
        description: rt.description || '',
        color: rt.color || '#10b981',
        totalDistanceMeters: Number(rt.totalDistanceMeters.toFixed(2)),
        elevationGainMeters: rt.slopeSummary?.elevationGainMeters ?? null,
        maxSlopeAngleDeg: rt.slopeSummary?.maxSlopeAngleDeg ?? null,
        createdAt: rt.createdAt || new Date().toISOString(),
      },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });
  }

  for (const ar of areas) {
    if (!ar.points || ar.points.length < 3) continue;
    const closedPts = [...ar.points, ar.points[0]];
    const ring = closedPts.map((pt) => {
      const ll =
        pt.lat !== undefined && pt.lon !== undefined
          ? { lat: pt.lat, lon: pt.lon }
          : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
      return [Number(ll.lon.toFixed(7)), Number(ll.lat.toFixed(7))];
    });
    features.push({
      type: 'Feature',
      id: ar.id,
      properties: {
        name: ar.name,
        featureType: 'area',
        description: ar.description || '',
        color: ar.color || '#f59e0b',
        fillColor: ar.fillColor || ar.color || '#f59e0b',
        fillOpacity: ar.fillOpacity ?? 0.35,
        areaSqMeters: Number(ar.areaSqMeters.toFixed(2)),
        areaHectares: Number(ar.areaHectares.toFixed(4)),
        areaSqKm: Number(ar.areaSqKm.toFixed(6)),
        perimeterMeters: Number(ar.perimeterMeters.toFixed(2)),
        createdAt: ar.createdAt || new Date().toISOString(),
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
    });
  }

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: docTitle,
      features,
    },
    null,
    2
  );
}

/**
 * Helper to trigger a file download in the browser (or centralized native export on Capacitor APK).
 */
export function triggerDownloadFile(
  contentOrBlob: string | Blob,
  filename: string,
  mimeType: string = 'application/octet-stream'
): void {
  if (typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
    void exportFileNative(contentOrBlob, filename, mimeType).catch((err) => {
      console.error('[LANDNAV] Native export via triggerDownloadFile failed:', err);
    });
    return;
  }
  const blob =
    typeof contentOrBlob === 'string'
      ? new Blob([contentOrBlob], { type: mimeType })
      : contentOrBlob;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Formats a geographic decimal degree for KML `<LatLonBox>` without truncation drift,
 * stripping only IEEE-754 floating-point noise at 1e-12.
 */
export function formatExactLatLonBoxDegree(deg: number): string {
  if (!Number.isFinite(deg)) return '0';
  return String(Number(deg.toFixed(12)));
}

export interface KmzExtractedPointFeature {
  id: string;
  name: string;
  description: string;
  category: string;
  color: string;
  /** Leaflet [lat, lng] coordinate tuple */
  latLng: [number, number];
  elevationMeters?: number | null;
}

export interface KmzExtractedLineFeature {
  id: string;
  name: string;
  description: string;
  lineType: string;
  color: string;
  weight: number;
  /** Leaflet [lat, lng][] coordinate array */
  latLngs: [number, number][];
  elevations?: (number | null | undefined)[];
}

export interface KmzExtractedPolygonFeature {
  id: string;
  name: string;
  description: string;
  color: string;
  fillColor: string;
  fillOpacity: number;
  weight: number;
  /** Leaflet [lat, lng][] coordinate array (outer ring) */
  latLngs: [number, number][];
  elevations?: (number | null | undefined)[];
}

export interface ExtractedKmzVectorFeaturesResult {
  points: KmzExtractedPointFeature[];
  lines: KmzExtractedLineFeature[];
  polygons: KmzExtractedPolygonFeature[];
  totalVectorCount: number;
}

export interface KmzVectorExportInput {
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  kmlFeatures?: KmlFeature[];
  showWaypoints?: boolean;
  showRoutes?: boolean;
  showAreas?: boolean;
  showKmlVectors?: boolean;
  zone?: number;
  isSouthHemi?: boolean;
  datum?: 'WGS84' | 'DGN95';
  /** Active Leaflet vector layers (L.Marker, L.Polyline, L.Polygon, L.GeoJSON) or a map with eachLayer */
  leafletLayers?: any[];
  leafletMap?: { eachLayer?: (cb: (layer: any) => void) => void } | null;
}

function extractLeafletLatLngTuple(pt: any): [number, number] | null {
  if (!pt) return null;
  if (Array.isArray(pt) && pt.length >= 2) {
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  } else if (typeof pt === 'object') {
    const lat = Number(pt.lat ?? pt.latitude);
    const lng = Number(pt.lng ?? pt.lon ?? pt.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  return null;
}

/**
 * Extracts all active Leaflet vector layers (`L.Marker`, `L.Polyline`, `L.Polygon`, `L.GeoJSON`)
 * and active tactical map vectors (Waypoints, GPX Routes/Tracks, Polygons) that intersect the
 * user's Export BBox, preserving their Leaflet `[lat, lng]` coordinate arrays without rasterizing them.
 */
export function extractIntersectingKmzVectorFeatures(
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds,
  input: KmzVectorExportInput = {}
): ExtractedKmzVectorFeaturesResult {
  const zone = input.zone || 49;
  const isSouthHemi = input.isSouthHemi !== undefined ? input.isSouthHemi : true;
  const datum = input.datum || 'WGS84';

  const points: KmzExtractedPointFeature[] = [];
  const lines: KmzExtractedLineFeature[] = [];
  const polygons: KmzExtractedPolygonFeature[] = [];
  const seenIds = new Set<string>();

  // 1. Extract from active Leaflet vector layers (L.Marker, L.Polyline, L.Polygon, L.GeoJSON)
  const rawLeafletLayers: any[] = [];
  if (Array.isArray(input.leafletLayers)) {
    rawLeafletLayers.push(...input.leafletLayers);
  }
  if (input.leafletMap && typeof input.leafletMap.eachLayer === 'function') {
    input.leafletMap.eachLayer((layer: any) => {
      rawLeafletLayers.push(layer);
    });
  }

  const processLeafletLayer = (layer: any, idx: number) => {
    if (!layer || typeof layer !== 'object') return;
    // Skip raster layers (L.TileLayer / L.ImageOverlay)
    if (typeof layer.getTileUrl === 'function' || layer._url || layer.kind === 'tile_layer' || layer.kind === 'image_overlay') {
      return;
    }

    // Check L.GeoJSON / LayerGroup container first
    if (typeof layer.getLayers === 'function' && typeof layer.getLatLng !== 'function' && typeof layer.getLatLngs !== 'function') {
      const subLayers = layer.getLayers();
      if (Array.isArray(subLayers)) {
        subLayers.forEach((sub, sIdx) => processLeafletLayer(sub, idx * 1000 + sIdx));
        return;
      }
    }

    // Check L.Marker (has getLatLng)
    if (typeof layer.getLatLng === 'function') {
      const tup = extractLeafletLatLngTuple(layer.getLatLng());
      if (tup && doesPointIntersectBBox(tup[0], tup[1], bbox)) {
        const id = String(layer.options?.id || layer.feature?.properties?.id || `leaflet-marker-${idx}`);
        if (!seenIds.has(id)) {
          seenIds.add(id);
          points.push({
            id,
            name: String(layer.options?.title || layer.feature?.properties?.name || `Marker #${points.length + 1}`),
            description: String(layer.options?.description || layer.feature?.properties?.description || ''),
            category: String(layer.options?.category || layer.feature?.properties?.category || 'post'),
            color: String(layer.options?.color || layer.feature?.properties?.color || '#f59e0b'),
            latLng: tup,
            elevationMeters: layer.options?.elevationMeters ?? layer.feature?.properties?.elevation ?? null,
          });
        }
      }
      return;
    }

    // Check L.Polygon / L.Polyline (has getLatLngs)
    if (typeof layer.getLatLngs === 'function') {
      const rawLatLngs = layer.getLatLngs();
      const isPolygonLayer =
        Boolean(layer.options?.fill) ||
        layer.feature?.geometry?.type === 'Polygon' ||
        (Array.isArray(rawLatLngs) && Array.isArray(rawLatLngs[0]) && !Number.isFinite(rawLatLngs[0][0]));

      const flatCoords = normalizePolygonLatLonCoordinates(rawLatLngs, 'latlng');
      if (isPolygonLayer && flatCoords.length >= 3) {
        if (doesPolygonIntersectBBox(flatCoords, bbox)) {
          const id = String(layer.options?.id || layer.feature?.properties?.id || `leaflet-polygon-${idx}`);
          if (!seenIds.has(id)) {
            seenIds.add(id);
            const color = String(layer.options?.color || layer.feature?.properties?.color || '#10b981');
            polygons.push({
              id,
              name: String(layer.options?.title || layer.feature?.properties?.name || `Polygon #${polygons.length + 1}`),
              description: String(layer.options?.description || layer.feature?.properties?.description || ''),
              color,
              fillColor: String(layer.options?.fillColor || color),
              fillOpacity: Number(layer.options?.fillOpacity ?? 0.35),
              weight: Number(layer.options?.weight ?? 2),
              latLngs: flatCoords,
            });
          }
        }
      } else if (flatCoords.length >= 2) {
        if (doesLineStringIntersectBBox(flatCoords, bbox)) {
          const id = String(layer.options?.id || layer.feature?.properties?.id || `leaflet-polyline-${idx}`);
          if (!seenIds.has(id)) {
            seenIds.add(id);
            lines.push({
              id,
              name: String(layer.options?.title || layer.feature?.properties?.name || `Track #${lines.length + 1}`),
              description: String(layer.options?.description || layer.feature?.properties?.description || ''),
              lineType: String(layer.options?.lineType || layer.feature?.properties?.lineType || 'track'),
              color: String(layer.options?.color || layer.feature?.properties?.color || '#f59e0b'),
              weight: Number(layer.options?.weight ?? 3),
              latLngs: flatCoords,
            });
          }
        }
      }
      return;
    }

    // Check L.GeoJSON with toGeoJSON()
    if (typeof layer.toGeoJSON === 'function') {
      const gj = layer.toGeoJSON();
      const features = gj?.type === 'FeatureCollection' ? gj.features : gj?.type === 'Feature' ? [gj] : [];
      if (Array.isArray(features)) {
        features.forEach((f: any, fIdx: number) => {
          const gType = f?.geometry?.type;
          const coords = f?.geometry?.coordinates;
          const props = f?.properties || {};
          const fId = String(props.id || `geojson-f-${idx}-${fIdx}`);
          if (seenIds.has(fId)) return;

          if (gType === 'Point' && Array.isArray(coords) && coords.length >= 2) {
            const lon = Number(coords[0]);
            const lat = Number(coords[1]);
            if (doesPointIntersectBBox(lat, lon, bbox)) {
              seenIds.add(fId);
              points.push({
                id: fId,
                name: String(props.name || `GeoJSON Point #${points.length + 1}`),
                description: String(props.description || ''),
                category: String(props.category || 'post'),
                color: String(props.color || '#f59e0b'),
                latLng: [lat, lon],
                elevationMeters: Number.isFinite(Number(coords[2])) ? Number(coords[2]) : null,
              });
            }
          } else if (gType === 'LineString' && Array.isArray(coords)) {
            const latLngs: [number, number][] = coords
              .map((c: any) => [Number(c[1]), Number(c[0])] as [number, number])
              .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
            if (latLngs.length >= 2 && doesLineStringIntersectBBox(latLngs, bbox)) {
              seenIds.add(fId);
              lines.push({
                id: fId,
                name: String(props.name || `GeoJSON Line #${lines.length + 1}`),
                description: String(props.description || ''),
                lineType: String(props.lineType || 'track'),
                color: String(props.color || '#38bdf8'),
                weight: Number(props.weight ?? 3),
                latLngs,
              });
            }
          } else if (gType === 'Polygon' && Array.isArray(coords)) {
            const latLngs = normalizePolygonLatLonCoordinates(coords, 'lnglat');
            if (latLngs.length >= 3 && doesPolygonIntersectBBox(latLngs, bbox)) {
              seenIds.add(fId);
              const col = String(props.color || '#10b981');
              polygons.push({
                id: fId,
                name: String(props.name || `GeoJSON Polygon #${polygons.length + 1}`),
                description: String(props.description || ''),
                color: col,
                fillColor: String(props.fillColor || col),
                fillOpacity: Number(props.fillOpacity ?? 0.35),
                weight: Number(props.weight ?? 2),
                latLngs,
              });
            }
          }
        });
      }
    }
  };

  rawLeafletLayers.forEach((layer, idx) => processLeafletLayer(layer, idx));

  // 2. Extract from active tactical Waypoints (when showWaypoints !== false)
  if (input.showWaypoints !== false && Array.isArray(input.waypoints)) {
    for (const wp of input.waypoints) {
      if (!wp || wp.visible === false || seenIds.has(wp.id)) continue;
      const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi, datum);
      if (doesPointIntersectBBox(ll.lat, ll.lon, bbox)) {
        seenIds.add(wp.id);
        points.push({
          id: wp.id,
          name: wp.name,
          description: wp.description || `UTM: ${Math.round(wp.utmEasting)}mE, ${Math.round(wp.utmNorthing)}mN`,
          category: wp.category || 'post',
          color: wp.color || '#f59e0b',
          latLng: [ll.lat, ll.lon],
          elevationMeters: wp.elevationMeters ?? null,
        });
      }
    }
  }

  // 3. Extract from active GPX Routes / Tracks / Tracklogs / Lines (when showRoutes !== false)
  if (input.showRoutes !== false && Array.isArray(input.routes)) {
    for (const rt of input.routes) {
      if (!rt || rt.visible === false || seenIds.has(rt.id)) continue;
      const latLngs: [number, number][] = [];
      const elevations: (number | null | undefined)[] = [];

      if (Array.isArray(rt.points) && rt.points.length >= 2) {
        for (const pt of rt.points) {
          const ll =
            pt.lat !== undefined && pt.lon !== undefined
              ? { lat: pt.lat, lon: pt.lon }
              : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
          latLngs.push([ll.lat, ll.lon]);
          elevations.push(pt.elevationMeters ?? null);
        }
      } else if (Array.isArray(rt.latLonCoordinates) && rt.latLonCoordinates.length >= 2) {
        for (const [lat, lon] of rt.latLonCoordinates) {
          latLngs.push([lat, lon]);
          elevations.push(null);
        }
      }

      if (latLngs.length >= 2 && doesLineStringIntersectBBox(latLngs, bbox)) {
        seenIds.add(rt.id);
        lines.push({
          id: rt.id,
          name: rt.name,
          description:
            rt.description ||
            `Tipe: ${(rt.lineType || 'route').toUpperCase()} | Total Jarak: ${(rt.totalDistanceMeters || 0).toFixed(1)} m`,
          lineType: rt.lineType || 'route',
          color: rt.color || '#f59e0b',
          weight: rt.weight || 3,
          latLngs,
          elevations,
        });
      }
    }
  }

  // 4. Extract from active Polygons / Areas (when showAreas !== false)
  if (input.showAreas !== false && Array.isArray(input.areas)) {
    for (const ar of input.areas) {
      if (!ar || ar.visible === false || seenIds.has(ar.id)) continue;
      let latLngs: [number, number][] = [];
      const elevations: (number | null | undefined)[] = [];

      if (Array.isArray(ar.points) && ar.points.length >= 3) {
        for (const pt of ar.points) {
          const ll =
            pt.lat !== undefined && pt.lon !== undefined
              ? { lat: pt.lat, lon: pt.lon }
              : utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
          latLngs.push([ll.lat, ll.lon]);
          elevations.push(pt.elevationMeters ?? null);
        }
      } else if (Array.isArray(ar.latLonCoordinates) && ar.latLonCoordinates.length >= 3) {
        latLngs = normalizePolygonLatLonCoordinates(ar.latLonCoordinates, 'latlng');
      }

      if (latLngs.length >= 3 && doesPolygonIntersectBBox(latLngs, bbox)) {
        seenIds.add(ar.id);
        polygons.push({
          id: ar.id,
          name: ar.name,
          description:
            ar.description ||
            `Luas: ${(ar.areaHectares || 0).toFixed(3)} ha (${Math.round(ar.areaSqMeters || 0)} m²) | Keliling: ${Math.round(ar.perimeterMeters || 0)} m`,
          color: ar.color || '#10b981',
          fillColor: ar.fillColor || ar.color || '#10b981',
          fillOpacity: ar.fillOpacity ?? 0.35,
          weight: ar.weight || 2,
          latLngs,
          elevations,
        });
      }
    }
  }

  // 5. Extract from active KML / GeoJSON features (when showKmlVectors !== false)
  if (input.showKmlVectors !== false && Array.isArray(input.kmlFeatures)) {
    for (const kf of input.kmlFeatures) {
      if (!kf || seenIds.has(kf.id)) continue;
      if (kf.type === 'Point' && Array.isArray(kf.coordinates) && kf.coordinates.length > 0) {
        const [lon, lat] = kf.coordinates[0];
        if (doesPointIntersectBBox(lat, lon, bbox)) {
          seenIds.add(kf.id);
          points.push({
            id: kf.id,
            name: kf.name,
            description: kf.description || '',
            category: 'post',
            color: kf.color || '#f59e0b',
            latLng: [lat, lon],
          });
        }
      } else if (kf.type === 'LineString') {
        const latLngs: [number, number][] =
          Array.isArray(kf.latLonCoordinates) && kf.latLonCoordinates.length >= 2
            ? kf.latLonCoordinates
            : (kf.coordinates || []).map(([lon, lat]) => [lat, lon]);
        if (latLngs.length >= 2 && doesLineStringIntersectBBox(latLngs, bbox)) {
          seenIds.add(kf.id);
          lines.push({
            id: kf.id,
            name: kf.name,
            description: kf.description || '',
            lineType: 'track',
            color: kf.color || '#38bdf8',
            weight: kf.weight || 3,
            latLngs,
          });
        }
      } else if (kf.type === 'Polygon') {
        const latLngs: [number, number][] =
          Array.isArray(kf.latLonCoordinates) && kf.latLonCoordinates.length >= 3
            ? kf.latLonCoordinates
            : normalizePolygonLatLonCoordinates(kf.coordinates || [], 'lnglat');
        if (latLngs.length >= 3 && doesPolygonIntersectBBox(latLngs, bbox)) {
          seenIds.add(kf.id);
          polygons.push({
            id: kf.id,
            name: kf.name,
            description: kf.description || '',
            color: kf.color || '#10b981',
            fillColor: kf.fillColor || kf.color || '#10b981',
            fillOpacity: kf.fillOpacity ?? 0.35,
            weight: kf.weight || 2,
            latLngs,
          });
        }
      }
    }
  }

  return {
    points,
    lines,
    polygons,
    totalVectorCount: points.length + lines.length + polygons.length,
  };
}

/**
 * Converts extracted Leaflet `[lat, lng]` vector layers into native KML 2.2 XML tags
 * (`<Placemark>`, `<Point>`, `<LineString>`, `<Polygon>`) for Garmin handheld routing & waypoint compatibility.
 */
export function buildNativeKmlVectorPlacemarksXml(
  vectors: ExtractedKmzVectorFeaturesResult
): string {
  const lines: string[] = [];

  // 1. Waypoints / Markers (<Placemark><Point>)
  if (vectors.points.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Waypoints &amp; Markers (Vector Point Layer)</name>');
    for (const pt of vectors.points) {
      const [lat, lng] = pt.latLng;
      const hasEle =
        pt.elevationMeters !== undefined &&
        pt.elevationMeters !== null &&
        Number.isFinite(pt.elevationMeters);
      const coordTuple = hasEle
        ? `${lng.toFixed(7)},${lat.toFixed(7)},${Math.round(Number(pt.elevationMeters))}`
        : `${lng.toFixed(7)},${lat.toFixed(7)}`;
      const kmlColor = hexToKmlColor(pt.color || '#f59e0b', 'ff');

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(pt.name)}</name>`);
      if (pt.description) {
        lines.push(`        <description>${escapeXml(pt.description)}</description>`);
      }
      lines.push('        <Style>');
      lines.push('          <IconStyle>');
      lines.push(`            <color>${kmlColor}</color>`);
      lines.push('          </IconStyle>');
      lines.push('        </Style>');
      lines.push('        <Point>');
      lines.push(`          <coordinates>${coordTuple}</coordinates>`);
      lines.push('        </Point>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  // 2. GPX Lines / Tracks / Routes (<Placemark><LineString>)
  if (vectors.lines.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>GPX Tracks &amp; Routes (Vector LineString Layer)</name>');
    for (const ln of vectors.lines) {
      const kmlColor = hexToKmlColor(ln.color || '#f59e0b', 'ff');
      const coordTuples = ln.latLngs.map(([lat, lng], idx) => {
        const ele = ln.elevations?.[idx];
        const hasEle = ele !== undefined && ele !== null && Number.isFinite(ele);
        return hasEle
          ? `${lng.toFixed(7)},${lat.toFixed(7)},${Math.round(Number(ele))}`
          : `${lng.toFixed(7)},${lat.toFixed(7)}`;
      });

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(ln.name)}</name>`);
      if (ln.description) {
        lines.push(`        <description>${escapeXml(ln.description)}</description>`);
      }
      lines.push('        <Style>');
      lines.push('          <LineStyle>');
      lines.push(`            <color>${kmlColor}</color>`);
      lines.push(`            <width>${Math.max(1, Number(ln.weight) || 3)}</width>`);
      lines.push('          </LineStyle>');
      lines.push('        </Style>');
      lines.push('        <LineString>');
      lines.push('          <tessellate>1</tessellate>');
      lines.push(`          <coordinates>${coordTuples.join(' ')}</coordinates>`);
      lines.push('        </LineString>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  // 3. Polygons / Tactical Areas (<Placemark><Polygon>)
  if (vectors.polygons.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Polygons &amp; Tactical Areas (Vector Polygon Layer)</name>');
    for (const pg of vectors.polygons) {
      if (pg.latLngs.length < 3) continue;
      const strokeColor = hexToKmlColor(pg.color || '#10b981', 'ff');
      const alphaNum = Math.round(Math.max(0.2, Math.min(0.9, pg.fillOpacity ?? 0.35)) * 255);
      const alphaHex = alphaNum.toString(16).padStart(2, '0');
      const fillColor = hexToKmlColor(pg.fillColor || pg.color || '#10b981', alphaHex);

      const ringLatLngs = [...pg.latLngs];
      const first = ringLatLngs[0];
      const last = ringLatLngs[ringLatLngs.length - 1];
      if (Math.abs(first[0] - last[0]) > 1e-7 || Math.abs(first[1] - last[1]) > 1e-7) {
        ringLatLngs.push([first[0], first[1]]);
      }

      const coordTuples = ringLatLngs.map(([lat, lng], idx) => {
        const ele = pg.elevations?.[idx];
        const hasEle = ele !== undefined && ele !== null && Number.isFinite(ele);
        return hasEle
          ? `${lng.toFixed(7)},${lat.toFixed(7)},${Math.round(Number(ele))}`
          : `${lng.toFixed(7)},${lat.toFixed(7)}`;
      });

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeXml(pg.name)}</name>`);
      if (pg.description) {
        lines.push(`        <description>${escapeXml(pg.description)}</description>`);
      }
      lines.push('        <Style>');
      lines.push('          <LineStyle>');
      lines.push(`            <color>${strokeColor}</color>`);
      lines.push(`            <width>${Math.max(1, Number(pg.weight) || 2)}</width>`);
      lines.push('          </LineStyle>');
      lines.push('          <PolyStyle>');
      lines.push(`            <color>${fillColor}</color>`);
      lines.push('          </PolyStyle>');
      lines.push('        </Style>');
      lines.push('        <Polygon>');
      lines.push('          <tessellate>1</tessellate>');
      lines.push('          <outerBoundaryIs>');
      lines.push('            <LinearRing>');
      lines.push(`              <coordinates>${coordTuples.join(' ')}</coordinates>`);
      lines.push('            </LinearRing>');
      lines.push('          </outerBoundaryIs>');
      lines.push('        </Polygon>');
      lines.push('      </Placemark>');
    }
    lines.push('    </Folder>');
  }

  return lines.join('\n');
}

/**
 * Generates an OGC KML 2.2 `doc.kml` defining:
 * 1. `<GroundOverlay>` tags for the De-Mercatorized (`EPSG:4326`) raster map chunks FIRST (`files/map_overlay.png` and
 *    the `1024×1024` Garmin JPEG grid chunks `files/tile_r{row}_c{col}.jpg`).
 * 2. Followed by native `<Placemark>` tags (`<Point>`, `<LineString>`, `<Polygon>`) for all active interactive vector layers
 *    intersecting the Export BBox, ensuring full routing and waypoint interaction compatibility on Garmin handhelds.
 */
export function buildGroundOverlayKmlXml(params: {
  name: string;
  north: number;
  south: number;
  east: number;
  west: number;
  imageHref?: string;
  provider?: string;
  zoom?: number;
  tileCount?: number;
  garminSlices?: GarminKmz1024SliceSpec[];
  mergedRasterLayers?: KmzActiveRasterLayerDescriptor[];
  vectorFeatures?: ExtractedKmzVectorFeaturesResult | null;
}): string {
  const imageHref = params.imageHref || 'files/map_overlay.png';
  const sliceSummary =
    params.garminSlices && params.garminSlices.length > 0
      ? ` • Garmin 1024x1024 Grid: ${params.garminSlices.length} JPEG Slice`
      : '';
  const rasterLayersSummary =
    params.mergedRasterLayers && params.mergedRasterLayers.length > 0
      ? ` • Raster Layers (${params.mergedRasterLayers.length}): ${params.mergedRasterLayers
          .map((l) => `${l.title} [z=${l.zIndex}]`)
          .join(' + ')}`
      : '';
  const vectorSummary =
    params.vectorFeatures && params.vectorFeatures.totalVectorCount > 0
      ? ` • Native Vectors: ${params.vectorFeatures.points.length} Point, ${params.vectorFeatures.lines.length} LineString, ${params.vectorFeatures.polygons.length} Polygon`
      : '';
  const desc = `Stitched & De-Mercatorized Map (${params.provider || 'OpenTopoMap'} • EPSG:4326 Plate Carrée) • Zoom ${params.zoom ?? 15} • ${params.tileCount ?? 1} Tile${sliceSummary}${rasterLayersSummary}${vectorSummary}`;

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXml(params.name)}</name>`,
    `    <description>${escapeXml(desc)}</description>`,
    '    <GroundOverlay>',
    `      <name>${escapeXml(params.name)}</name>`,
    '      <color>ffffffff</color>',
    '      <drawOrder>0</drawOrder>',
    '      <Icon>',
    `        <href>${escapeXml(imageHref)}</href>`,
    '      </Icon>',
    '      <LatLonBox>',
    `        <north>${formatExactLatLonBoxDegree(params.north)}</north>`,
    `        <south>${formatExactLatLonBoxDegree(params.south)}</south>`,
    `        <east>${formatExactLatLonBoxDegree(params.east)}</east>`,
    `        <west>${formatExactLatLonBoxDegree(params.west)}</west>`,
    '        <rotation>0</rotation>',
    '      </LatLonBox>',
    '    </GroundOverlay>',
  ];

  // PART 1: <GroundOverlay> tags for the 1024x1024 Garmin JPEG raster chunks FIRST
  if (params.garminSlices && params.garminSlices.length > 0) {
    lines.push('    <Folder>');
    lines.push('      <name>Garmin Custom Map 1024x1024 JPEG Grid</name>');
    for (const slice of params.garminSlices) {
      lines.push('      <GroundOverlay>');
      lines.push(`        <name>${escapeXml(slice.name)}</name>`);
      lines.push('        <color>ffffffff</color>');
      lines.push('        <drawOrder>1</drawOrder>');
      lines.push('        <Icon>');
      lines.push(`          <href>${escapeXml(slice.imageHref)}</href>`);
      lines.push('        </Icon>');
      lines.push('        <LatLonBox>');
      lines.push(`          <north>${formatExactLatLonBoxDegree(slice.north)}</north>`);
      lines.push(`          <south>${formatExactLatLonBoxDegree(slice.south)}</south>`);
      lines.push(`          <east>${formatExactLatLonBoxDegree(slice.east)}</east>`);
      lines.push(`          <west>${formatExactLatLonBoxDegree(slice.west)}</west>`);
      lines.push('          <rotation>0</rotation>');
      lines.push('        </LatLonBox>');
      lines.push('      </GroundOverlay>');
    }
    lines.push('    </Folder>');
  }

  // PART 2: Native <Placemark> tags (<Point>, <LineString>, <Polygon>) for interactive vector data SECOND
  if (params.vectorFeatures && params.vectorFeatures.totalVectorCount > 0) {
    const vectorXml = buildNativeKmlVectorPlacemarksXml(params.vectorFeatures);
    if (vectorXml) {
      lines.push(vectorXml);
    }
  }

  lines.push('  </Document>');
  lines.push('</kml>');
  return lines.join('\n');
}

export interface GarminKmzRenderedJpegSlice {
  spec: GarminKmz1024SliceSpec;
  jpegBytes: Uint8Array;
}

export interface KmzTileImageLike {
  crossOrigin?: string | null;
  onload?: (() => void) | null;
  onerror?: (() => void) | null;
  src: string;
  complete?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
}

/**
 * Loads a single XYZ map tile for KMZ export using `new Image()` with `img.crossOrigin = "Anonymous"`
 * wrapped in a `Promise` that resolves strictly on `img.onload` (with fallback URL retry on `img.onerror`).
 * If `resolveTileImage` returns an already-loaded cached tile (`status === 'loaded' && naturalWidth > 0`),
 * resolves immediately without re-downloading.
 */
export function loadKmzTileImageWithPromise(
  tile: BBoxTileGridSpec,
  options?: {
    resolveTileImage?: (
      tile: BBoxTileGridSpec
    ) => { status: string; img: HTMLImageElement } | null | undefined;
    imageFactory?: () => KmzTileImageLike;
    timeoutMs?: number;
  }
): Promise<HTMLImageElement | null> {
  if (options?.resolveTileImage) {
    const cached = options.resolveTileImage(tile);
    if (
      cached &&
      cached.status === 'loaded' &&
      cached.img &&
      cached.img.naturalWidth > 0 &&
      (cached.img.complete === undefined || cached.img.complete)
    ) {
      return Promise.resolve(cached.img);
    }
  }

  const createImg =
    options?.imageFactory ||
    (() => {
      if (typeof Image !== 'undefined') {
        return new Image() as unknown as KmzTileImageLike;
      }
      return null;
    });

  const img = createImg();
  if (!img) {
    return Promise.resolve(null);
  }

  const fallbackOsmUrl = `https://tile.openstreetmap.org/${tile.z}/${tile.x}/${tile.y}.png`;
  const candidateUrls = Array.from(
    new Set([tile.primaryUrl, tile.fallbackUrl, fallbackOsmUrl].filter(Boolean))
  );
  const timeoutMs = options?.timeoutMs ?? 8000;

  return new Promise<HTMLImageElement | null>((resolve) => {
    let urlIdx = 0;
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(result);
    };

    const timer =
      typeof setTimeout !== 'undefined'
        ? setTimeout(() => {
            finish(null);
          }, timeoutMs)
        : null;

    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      finish(img as unknown as HTMLImageElement);
    };
    img.onerror = () => {
      urlIdx++;
      if (urlIdx < candidateUrls.length) {
        img.crossOrigin = 'Anonymous';
        img.src = candidateUrls[urlIdx];
      } else {
        finish(null);
      }
    };
    img.src = candidateUrls[0] || tile.primaryUrl;
  });
}

async function loadRasterOverlayHtmlImage(
  layer: KmzActiveRasterLayerDescriptor
): Promise<HTMLImageElement | HTMLCanvasElement | null> {
  if (layer.imageElement) {
    return layer.imageElement;
  }
  if (!layer.imageSrc || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = layer.imageSrc!;
  });
}

/**
 * Performs the GIS-accurate, OOM-safe KMZ GroundOverlay rendering pipeline:
 * 1. DIRECT CHUNK RENDERING (Avoid Giant Canvas): Does NOT stitch all tiles into one massive master canvas.
 *    Instead, mathematically calculates the geographic bounds of the Garmin `1024×1024` pixel chunks first
 *    (`calculateGarmin1024GridSpec`), creates a single reusable `<canvas width="1024" height="1024">`, draws ONLY
 *    the tiles (and active `image_overlay` layers in ascending `zIndex` order) that intersect that specific chunk,
 *    extracts the JPEG Blob/bytes, and reuses that small canvas for the next chunk.
 * 2. STRICT `Promise.all` TILE LOADING: Every `new Image()` uses `img.crossOrigin = "Anonymous"` and is wrapped in
 *    a `Promise` that resolves strictly on `img.onload`. `Promise.all()` waits for all required tiles for each chunk
 *    to fully download before calling `canvas.toDataURL()`.
 * 3. MEMORY GARBAGE COLLECTION: After processing each `1024×1024` chunk and saving the JPEG bytes, explicitly clears
 *    the 2D context via `ctx.clearRect(0, 0, 1024, 1024)` to prevent RAM accumulation during large `Z16` exports.
 */
export async function renderDeMercatorCroppedKmzOverlayBytes(params: {
  grid: BBoxTileGridCalculation;
  provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  mapInstance?: LeafletProjectorLike | null;
  rasterLayers?: KmzActiveRasterLayerDescriptor[];
  resolveRasterOverlayImage?: (
    layer: KmzActiveRasterLayerDescriptor
  ) => Promise<HTMLImageElement | HTMLCanvasElement | null> | HTMLImageElement | HTMLCanvasElement | null;
  resolveTileImage?: (
    tile: BBoxTileGridSpec
  ) => { status: string; img: HTMLImageElement } | null | undefined;
  imageFactory?: () => KmzTileImageLike;
  onTileProgress?: (doneCount: number, totalCount: number) => Promise<void> | void;
}): Promise<{
  pngBytes: Uint8Array;
  garminJpegSlices: GarminKmzRenderedJpegSlice[];
  garminGrid: GarminKmz1024GridCalculation;
  cropBounds: KmzWebMercatorCropBounds;
  deMercatorSpec: KmzDeMercatorAspectRatioSpec;
  mergedRasterLayers: KmzActiveRasterLayerDescriptor[];
}> {
  const { grid, provider } = params;
  const map = createWebMercatorMapProjector(params.mapInstance);

  // Step 1: Calculate exact Web Mercator pixel bounds via map.project(nwLatLng, zoom) & map.project(seLatLng, zoom)
  const north = grid.exactBounds.north;
  const south = grid.exactBounds.south;
  const east = grid.exactBounds.east;
  const west = grid.exactBounds.west;

  const nwLatLng = { lat: north, lng: west };
  const seLatLng = { lat: south, lng: east };
  const nwPixel = map.project(nwLatLng, grid.zoom);
  const sePixel = map.project(seLatLng, grid.zoom);

  const originWorldX = grid.minTx * 256;
  const originWorldY = grid.minTy * 256;
  const cropX = Math.max(0, Math.min(nwPixel.x, sePixel.x) - originWorldX);
  const cropY = Math.max(0, Math.min(nwPixel.y, sePixel.y) - originWorldY);
  const cropWidthPx = Math.max(1, Math.abs(sePixel.x - nwPixel.x));
  const cropHeightPx = Math.max(1, Math.abs(sePixel.y - nwPixel.y));
  const croppedWidthPx = Math.max(1, Math.round(cropWidthPx));
  const croppedHeightPx = Math.max(1, Math.round(cropHeightPx));

  // Step 2: Calculate true geographic aspect ratio (De-Mercator -> EPSG:4326 / Plate Carrée)
  const geoWidth = Math.max(1e-9, Math.abs(east - west));
  const geoHeight = Math.max(1e-9, Math.abs(north - south));
  const geoAspectRatio = geoWidth / geoHeight;

  const finalWidthPx = croppedWidthPx;
  const finalHeightPx = Math.max(1, Math.round(finalWidthPx / geoAspectRatio));

  // Step 3: Mathematically calculate the geographic bounds of the Garmin 1024x1024 pixel chunks FIRST
  const garminGrid =
    grid.garminGrid ||
    calculateGarmin1024GridSpec(
      finalWidthPx,
      finalHeightPx,
      { north, south, east, west },
      GARMIN_KMZ_SLICE_MAX_PX
    );

  const orderedRasterLayers = (
    params.rasterLayers && params.rasterLayers.length > 0
      ? [...params.rasterLayers]
      : buildOrderedActiveKmzRasterLayers({ provider })
  ).sort((a, b) => a.zIndex - b.zIndex);

  // Pre-resolve any active Georeferenced GeoTIFF / GeoPDF ImageOverlay elements once
  const resolvedOverlayImages = new Map<string, HTMLImageElement | HTMLCanvasElement | null>();
  for (const rasterLayer of orderedRasterLayers) {
    if (rasterLayer.kind === 'image_overlay' && rasterLayer.bounds) {
      const overlayImg = params.resolveRasterOverlayImage
        ? await params.resolveRasterOverlayImage(rasterLayer)
        : await loadRasterOverlayHtmlImage(rasterLayer);
      resolvedOverlayImages.set(rasterLayer.id, overlayImg);
    }
  }

  // Create a single small reusable <canvas width="1024" height="1024"> (NEVER allocate a giant master canvas)
  const chunkCanvas = document.createElement('canvas');
  chunkCanvas.width = 1024;
  chunkCanvas.height = 1024;
  const chunkCtx = chunkCanvas.getContext('2d');
  if (!chunkCtx) {
    throw new Error('Gagal membuat konteks kanvas 2D untuk KMZ GroundOverlay.');
  }

  const visitedTileKeys = new Set<string>();
  const resolvedTileCache = new Map<string, HTMLImageElement | null>();
  let doneCount = 0;

  const garminJpegSlices: GarminKmzRenderedJpegSlice[] = [];
  let firstChunkPngBytes: Uint8Array | null = null;

  for (const sliceSpec of garminGrid.slices) {
    // 1. Identify ONLY the tiles that intersect this specific 1024x1024 chunk
    const chunkPlacements: GarminChunkTilePlacement[] = getIntersectingTilesForGarminChunk(
      sliceSpec,
      grid.tiles
    );

    // 2. STRICT Promise.all() TILE LOADING: Wait for all required tiles for this chunk to finish downloading
    const loadedTilesForChunk = await Promise.all(
      chunkPlacements.map(async (placement) => {
        let img: HTMLImageElement | null = null;
        if (resolvedTileCache.has(placement.tile.key)) {
          img = resolvedTileCache.get(placement.tile.key) ?? null;
        } else {
          img = await loadKmzTileImageWithPromise(placement.tile, {
            resolveTileImage: params.resolveTileImage,
            imageFactory: params.imageFactory,
          });
          resolvedTileCache.set(placement.tile.key, img);
        }

        if (!visitedTileKeys.has(placement.tile.key)) {
          visitedTileKeys.add(placement.tile.key);
          doneCount++;
          if (params.onTileProgress) {
            await params.onTileProgress(doneCount, grid.tiles.length);
          }
        }
        return { placement, img };
      })
    );

    // Resize active viewport of the small reusable canvas to the chunk's dimensions (<= 1024x1024)
    chunkCanvas.width = Math.min(1024, Math.max(1, sliceSpec.widthPx));
    chunkCanvas.height = Math.min(1024, Math.max(1, sliceSpec.heightPx));

    chunkCtx.fillStyle = provider === 'esri_world_imagery' ? '#0b192c' : '#e2e8f0';
    chunkCtx.fillRect(0, 0, chunkCanvas.width, chunkCanvas.height);

    // Draw active raster layers in ascending z-index order directly onto this 1024x1024 chunk
    for (const rasterLayer of orderedRasterLayers) {
      const layerAlpha = Math.max(0, Math.min(1, Number(rasterLayer.opacity ?? 1)));
      if (layerAlpha <= 0) continue;

      if (rasterLayer.kind === 'tile_layer') {
        chunkCtx.save();
        chunkCtx.globalAlpha = layerAlpha;
        for (const { placement, img } of loadedTilesForChunk) {
          if (img && (img.naturalWidth === undefined || img.naturalWidth > 0)) {
            try {
              chunkCtx.drawImage(
                img,
                placement.destX,
                placement.destY,
                placement.destWidth,
                placement.destHeight
              );
            } catch {
              chunkCtx.fillStyle = provider === 'esri_world_imagery' ? '#1e293b' : '#cbd5e1';
              chunkCtx.fillRect(
                placement.destX,
                placement.destY,
                placement.destWidth,
                placement.destHeight
              );
            }
          } else {
            chunkCtx.fillStyle = provider === 'esri_world_imagery' ? '#1e293b' : '#cbd5e1';
            chunkCtx.fillRect(
              placement.destX,
              placement.destY,
              placement.destWidth,
              placement.destHeight
            );
          }
        }
        chunkCtx.restore();
      } else if (rasterLayer.kind === 'image_overlay' && rasterLayer.bounds) {
        const overlayPlacement = computeDeMercatorImageOverlayPlacement(
          {
            north: sliceSpec.north,
            south: sliceSpec.south,
            east: sliceSpec.east,
            west: sliceSpec.west,
          },
          rasterLayer.bounds,
          chunkCanvas.width,
          chunkCanvas.height
        );
        if (
          overlayPlacement.intersects &&
          overlayPlacement.destWidth > 0 &&
          overlayPlacement.destHeight > 0
        ) {
          const overlayImg = resolvedOverlayImages.get(rasterLayer.id);
          if (overlayImg) {
            chunkCtx.save();
            chunkCtx.globalAlpha = layerAlpha;
            try {
              chunkCtx.drawImage(
                overlayImg as CanvasImageSource,
                overlayPlacement.destX,
                overlayPlacement.destY,
                overlayPlacement.destWidth,
                overlayPlacement.destHeight
              );
            } catch {
              // Ignore CORS tainted draw errors
            }
            chunkCtx.restore();
          }
        }
      }
    }

    // Extract the JPEG DataURL for this 1024x1024 chunk
    let sliceDataUrl = '';
    try {
      sliceDataUrl = chunkCanvas.toDataURL('image/jpeg', 0.92);
    } catch {
      const fbSlice = document.createElement('canvas');
      fbSlice.width = Math.min(256, chunkCanvas.width);
      fbSlice.height = Math.min(256, chunkCanvas.height);
      const fbCtx = fbSlice.getContext('2d');
      if (fbCtx) {
        fbCtx.fillStyle = '#0f172a';
        fbCtx.fillRect(0, 0, fbSlice.width, fbSlice.height);
      }
      sliceDataUrl = fbSlice.toDataURL('image/jpeg', 0.85);
      fbCtx?.clearRect(0, 0, 1024, 1024);
      fbSlice.width = 0;
      fbSlice.height = 0;
    }

    if (!firstChunkPngBytes) {
      let pngDataUrl = '';
      try {
        pngDataUrl = chunkCanvas.toDataURL('image/png');
      } catch {
        pngDataUrl = sliceDataUrl;
      }
      const pngB64 = pngDataUrl.split(',')[1] || '';
      const pngBin = atob(pngB64);
      firstChunkPngBytes = new Uint8Array(pngBin.length);
      for (let i = 0; i < pngBin.length; i++) {
        firstChunkPngBytes[i] = pngBin.charCodeAt(i);
      }
    }

    // 3. MEMORY GARBAGE COLLECTION: Explicitly clear the 1024x1024 context after saving each chunk
    chunkCtx.clearRect(0, 0, 1024, 1024);

    const sliceB64 = sliceDataUrl.split(',')[1] || '';
    const sliceBin = atob(sliceB64);
    const jpegBytes = new Uint8Array(sliceBin.length);
    for (let i = 0; i < sliceBin.length; i++) {
      jpegBytes[i] = sliceBin.charCodeAt(i);
    }
    garminJpegSlices.push({
      spec: sliceSpec,
      jpegBytes,
    });
  }

  // Ensure any non-intersecting margin tiles still report completion for 100% progress bar accuracy
  while (doneCount < grid.tiles.length) {
    doneCount++;
    if (params.onTileProgress) {
      await params.onTileProgress(doneCount, grid.tiles.length);
    }
  }

  // Release the reusable small canvas memory
  chunkCtx.clearRect(0, 0, 1024, 1024);
  chunkCanvas.width = 0;
  chunkCanvas.height = 0;
  resolvedTileCache.clear();
  resolvedOverlayImages.clear();

  const pngBytes = firstChunkPngBytes || new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  return {
    pngBytes,
    garminJpegSlices,
    garminGrid,
    mergedRasterLayers: orderedRasterLayers,
    cropBounds: {
      nwPixel,
      sePixel,
      originWorldX,
      originWorldY,
      cropX,
      cropY,
      cropWidthPx,
      cropHeightPx,
      croppedWidthPx,
      croppedHeightPx,
    },
    deMercatorSpec: {
      north,
      south,
      east,
      west,
      geoWidth,
      geoHeight,
      geoAspectRatio,
      croppedMercatorWidthPx: croppedWidthPx,
      croppedMercatorHeightPx: croppedHeightPx,
      mercatorAspectRatio: croppedWidthPx / croppedHeightPx,
      finalWidthPx,
      finalHeightPx,
      finalAspectRatio: finalWidthPx / finalHeightPx,
      mercatorStretchFactor: cropHeightPx / finalHeightPx,
    },
  };
}

export interface OnlineMapKmzExportResult {
  ok: boolean;
  blocked: boolean;
  warningMessage: string | null;
  totalTiles: number;
  maxTilesLimit: number;
  kmzBytes?: Uint8Array;
  stitchedBounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  cropBounds?: KmzWebMercatorCropBounds;
  deMercatorSpec?: KmzDeMercatorAspectRatioSpec;
  garminGrid?: GarminKmz1024GridCalculation;
  garminSliceFiles?: string[];
  mergedRasterLayers?: KmzActiveRasterLayerDescriptor[];
  extractedVectors?: ExtractedKmzVectorFeaturesResult;
}

// Minimal valid 1x1 JPEG header + EOI fallback for non-DOM unit test environments
const MINIMAL_TEST_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);

/**
 * Exports a drawn BBox of the active map into a unified `.kmz` archive combining:
 * 1. Multi-Layer Raster Merging (Online `TileLayer` + Georeferenced GeoTIFF/GeoPDF `ImageOverlay` in z-index order),
 *    De-Mercatorized (`EPSG:4326`) and sliced into `1024×1024` Garmin JPEG chunks (`files/tile_r{row}_c{col}.jpg`).
 * 2. Native KML Vector Export (`<Placemark>` with `<Point>`, `<LineString>`, `<Polygon>`) for all active vector layers
 *    intersecting the Export BBox (without rasterizing vectors into the JPEG chunks).
 * 3. Unified KMZ Packaging: Single `doc.kml` defining `<GroundOverlay>` tags first, followed by `<Placemark>` vector tags.
 */
export async function exportOnlineMapBBoxToKmzUint8Array(params: {
  name: string;
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number };
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  maxTilesLimit?: number;
  mapInstance?: LeafletProjectorLike | null;
  rasterLayers?: KmzActiveRasterLayerDescriptor[];
  activeRasterMap?: {
    id: string;
    title: string;
    imageSrc?: string;
    calibration?: MapCalibration;
    isOnlineTopo?: boolean;
  } | null;
  rasterOpacity?: number;
  vectorPayload?: KmzVectorExportInput;
  renderStitchedImageBytes?: (grid: BBoxTileGridCalculation) => Promise<Uint8Array>;
  renderDeMercatorAndGarminSlices?: (
    grid: BBoxTileGridCalculation,
    orderedRasterLayers: KmzActiveRasterLayerDescriptor[]
  ) => Promise<{
    pngBytes: Uint8Array;
    garminJpegSlices: GarminKmzRenderedJpegSlice[];
  }>;
}): Promise<OnlineMapKmzExportResult> {
  const maxTilesLimit = params.maxTilesLimit ?? DEFAULT_KMZ_MAX_TILE_LIMIT;
  const safety = validateKmzExportTileSafety({
    bbox: params.bbox,
    zoom: params.zoom,
    minZoom: params.minZoom,
    maxZoom: params.maxZoom,
    maxTilesLimit,
    provider: params.provider,
    mapInstance: params.mapInstance,
  });

  // Guardrail 1 & 2: Block execution immediately BEFORE any tile download or canvas rendering
  if (safety.blocked) {
    return {
      ok: false,
      blocked: true,
      warningMessage: safety.warningMessage,
      totalTiles: safety.totalTiles,
      maxTilesLimit: safety.maxTilesLimit,
    };
  }

  // Step 1: Resolve ordered active raster layers in ascending z-index order (Online TileLayer z=10, Georef ImageOverlay z=20)
  const orderedRasterLayers = (
    params.rasterLayers && params.rasterLayers.length > 0
      ? [...params.rasterLayers]
      : buildOrderedActiveKmzRasterLayers({
          provider: params.provider || 'opentopomap',
          activeRasterMap: params.activeRasterMap,
          rasterOpacity: params.rasterOpacity,
          datum: params.vectorPayload?.datum || 'WGS84',
        })
  ).sort((a, b) => a.zIndex - b.zIndex);

  let imageBytes: Uint8Array;
  let garminJpegSlices: GarminKmzRenderedJpegSlice[] = [];

  if (params.renderDeMercatorAndGarminSlices) {
    const rendered = await params.renderDeMercatorAndGarminSlices(safety.grid, orderedRasterLayers);
    imageBytes = rendered.pngBytes;
    garminJpegSlices = rendered.garminJpegSlices;
  } else if (params.renderStitchedImageBytes) {
    imageBytes = await params.renderStitchedImageBytes(safety.grid);
    garminJpegSlices = safety.grid.garminGrid.slices.map((spec) => ({
      spec,
      jpegBytes: MINIMAL_TEST_JPEG_BYTES,
    }));
  } else {
    // Minimal valid 1x1 PNG fallback when running in non-DOM test environment
    imageBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0,
      0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13,
      10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    garminJpegSlices = safety.grid.garminGrid.slices.map((spec) => ({
      spec,
      jpegBytes: MINIMAL_TEST_JPEG_BYTES,
    }));
  }

  // Step 2: Extract all active Leaflet & tactical vector layers intersecting the Export BBox
  const extractedVectors = extractIntersectingKmzVectorFeatures(
    params.bbox,
    params.vectorPayload || {}
  );

  // Step 3: Exact LatLonBox decimal degrees + Unified doc.kml (<GroundOverlay> chunks FIRST, <Placemark> vectors SECOND)
  const exactNorth = Math.max(params.bbox.northLat, params.bbox.southLat);
  const exactSouth = Math.min(params.bbox.northLat, params.bbox.southLat);
  const exactEast = Math.max(params.bbox.westLon, params.bbox.eastLon);
  const exactWest = Math.min(params.bbox.westLon, params.bbox.eastLon);

  const kmlXml = buildGroundOverlayKmlXml({
    name: params.name,
    north: exactNorth,
    south: exactSouth,
    east: exactEast,
    west: exactWest,
    imageHref: 'files/map_overlay.png',
    provider:
      params.provider === 'esri_world_imagery'
        ? 'Esri World Imagery'
        : params.provider === 'terrain_hillshade'
        ? 'Terrain Hillshade'
        : params.provider === 'rbi_big'
        ? 'RBI Indonesia (BIG)'
        : 'OpenTopoMap',
    zoom: safety.grid.zoom,
    tileCount: safety.totalTiles,
    garminSlices: garminJpegSlices.map((s) => s.spec),
    mergedRasterLayers: orderedRasterLayers,
    vectorFeatures: extractedVectors,
  });

  const zip = new JSZip();
  zip.file('doc.kml', kmlXml);
  zip.file('files/map_overlay.png', imageBytes);

  const garminSliceFiles: string[] = [];
  for (const slice of garminJpegSlices) {
    zip.file(slice.spec.imageHref, slice.jpegBytes);
    garminSliceFiles.push(slice.spec.imageHref);
  }

  const kmzBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    ok: true,
    blocked: false,
    warningMessage: null,
    totalTiles: safety.totalTiles,
    maxTilesLimit: safety.maxTilesLimit,
    kmzBytes,
    stitchedBounds: {
      north: exactNorth,
      south: exactSouth,
      east: exactEast,
      west: exactWest,
    },
    cropBounds: safety.grid.cropBounds,
    deMercatorSpec: safety.grid.deMercatorSpec,
    garminGrid: safety.grid.garminGrid,
    garminSliceFiles,
    mergedRasterLayers: orderedRasterLayers,
    extractedVectors,
  };
}

// ============================================================================
// DEVICE-SPECIFIC MAP CATALOG WORKFLOWS:
// 1. DESKTOP: Export Active Online Map Bounds (`map.getBounds()`) to KML/KMZ
// 2. MOBILE: Import `.kml` / `.kmz` (JSZip unzip) & Render as `L.geoJSON` Layer
// ============================================================================

export interface LeafletLatLngBoundsLike {
  getNorth: () => number;
  getSouth: () => number;
  getEast: () => number;
  getWest: () => number;
  getCenter?: () => { lat: number; lng: number };
}

export interface LeafletMapBoundsProvider {
  getBounds: () => LeafletLatLngBoundsLike;
  getZoom?: () => number;
}

/**
 * Builds a Leaflet-compatible `map` bounds adapter (`map.getBounds()`) from the active online camera
 * (`centerLat`, `centerLon`, `zoom`) or calibrated map bounds.
 */
export function createLeafletBoundsFromOnlineMapState(params: {
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  viewportWidth?: number;
  viewportHeight?: number;
  fallbackBounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  } | null;
}): LeafletMapBoundsProvider {
  const vw = Math.max(256, params.viewportWidth || 1280);
  const vh = Math.max(256, params.viewportHeight || 720);
  const cam = params.onlineCamera || {
    centerLat: params.fallbackBounds
      ? (params.fallbackBounds.north + params.fallbackBounds.south) / 2
      : -7.7055,
    centerLon: params.fallbackBounds
      ? (params.fallbackBounds.east + params.fallbackBounds.west) / 2
      : 112.5675,
    zoom: 14,
  };

  const nw = onlineCameraScreenToLatLon(0, 0, cam, vw, vh);
  const se = onlineCameraScreenToLatLon(vw, vh, cam, vw, vh);

  const north = Number(
    (params.onlineCamera ? Math.max(nw.lat, se.lat) : params.fallbackBounds?.north ?? Math.max(nw.lat, se.lat)).toFixed(6)
  );
  const south = Number(
    (params.onlineCamera ? Math.min(nw.lat, se.lat) : params.fallbackBounds?.south ?? Math.min(nw.lat, se.lat)).toFixed(6)
  );
  const east = Number(
    (params.onlineCamera ? Math.max(nw.lon, se.lon) : params.fallbackBounds?.east ?? Math.max(nw.lon, se.lon)).toFixed(6)
  );
  const west = Number(
    (params.onlineCamera ? Math.min(nw.lon, se.lon) : params.fallbackBounds?.west ?? Math.min(nw.lon, se.lon)).toFixed(6)
  );

  return {
    getBounds: () => ({
      getNorth: () => north,
      getSouth: () => south,
      getEast: () => east,
      getWest: () => west,
      getCenter: () => ({
        lat: Number(((north + south) / 2).toFixed(6)),
        lng: Number(((east + west) / 2).toFixed(6)),
      }),
    }),
    getZoom: () => Math.max(4, Math.min(18, Math.round(cam.zoom))),
  };
}

export interface OnlineMapBoundsKmlExportResult {
  kmlString: string;
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  zoom: number;
  tileUrl: string;
  provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  filename: string;
}

/**
 * Captures the current map bounds via `map.getBounds()` and generates a valid OGC KML 2.2 file
 * containing both a `<GroundOverlay>` of the current view and a `<NetworkLink>` to the active online tile server.
 */
export function exportOnlineMapFromBoundsToKml(
  map: LeafletMapBoundsProvider,
  options: {
    title?: string;
    provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
    zoom?: number;
    filename?: string;
  } = {}
): OnlineMapBoundsKmlExportResult {
  const boundsObj = map.getBounds();
  const rawNorth = Number(boundsObj.getNorth());
  const rawSouth = Number(boundsObj.getSouth());
  const rawEast = Number(boundsObj.getEast());
  const rawWest = Number(boundsObj.getWest());

  const north = Math.max(rawNorth, rawSouth);
  const south = Math.min(rawNorth, rawSouth);
  const east = Math.max(rawEast, rawWest);
  const west = Math.min(rawEast, rawWest);

  const centerLat = (north + south) / 2;
  const centerLon = (east + west) / 2;
  const provider = options.provider || 'opentopomap';
  const maxNativeZoom = provider === 'rbi_big' ? 16 : provider === 'opentopomap' ? 17 : 18;
  const zoom = Math.max(
    4,
    Math.min(maxNativeZoom, Math.round(options.zoom ?? (typeof map.getZoom === 'function' ? map.getZoom() : 14)))
  );

  const centerTile = latLonToTileXY(centerLat, centerLon, zoom);
  const tileSpec = buildTileUrlAndFallbacks(
    zoom,
    Math.floor(centerTile.x),
    Math.floor(centerTile.y),
    provider
  );
  const tileUrl = tileSpec.primaryUrl;

  const docTitle =
    options.title?.trim() ||
    (provider === 'esri_world_imagery'
      ? `Esri World Imagery Online View (Z${zoom})`
      : provider === 'terrain_hillshade'
      ? `Terrain Hillshade Online View (Z${zoom})`
      : provider === 'rbi_big'
      ? `RBI Indonesia (BIG) Online View (Z${zoom})`
      : `OpenTopoMap Online View (Z${zoom})`);
  const safeBase = docTitle.toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  const filename = options.filename
    ? options.filename.endsWith('.kml')
      ? options.filename
      : `${options.filename}.kml`
    : `${safeBase}.kml`;

  const kmlString = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXml(docTitle)}</name>`,
    `    <description>${escapeXml(
      `Ekspor Area Basemap Online (${
        provider === 'esri_world_imagery'
          ? 'Esri World Imagery'
          : provider === 'terrain_hillshade'
          ? 'Terrain Hillshade'
          : provider === 'rbi_big'
          ? 'RBI Indonesia (BIG)'
          : 'OpenTopoMap'
      }) • Bounds: ${north.toFixed(5)}, ${west.toFixed(5)} s/d ${south.toFixed(5)}, ${east.toFixed(5)} (Zoom ${zoom})`
    )}</description>`,
    '    <GroundOverlay>',
    `      <name>${escapeXml(`${docTitle} - GroundOverlay`)}</name>`,
    '      <color>ffffffff</color>',
    '      <drawOrder>0</drawOrder>',
    '      <Icon>',
    `        <href>${escapeXml(tileUrl)}</href>`,
    '      </Icon>',
    '      <LatLonBox>',
    `        <north>${north.toFixed(6)}</north>`,
    `        <south>${south.toFixed(6)}</south>`,
    `        <east>${east.toFixed(6)}</east>`,
    `        <west>${west.toFixed(6)}</west>`,
    '        <rotation>0</rotation>',
    '      </LatLonBox>',
    '    </GroundOverlay>',
    '    <NetworkLink>',
    `      <name>${escapeXml(`${docTitle} - Tile Server NetworkLink`)}</name>`,
    '      <Region>',
    '        <LatLonAltBox>',
    `          <north>${north.toFixed(6)}</north>`,
    `          <south>${south.toFixed(6)}</south>`,
    `          <east>${east.toFixed(6)}</east>`,
    `          <west>${west.toFixed(6)}</west>`,
    '        </LatLonAltBox>',
    '      </Region>',
    '      <Link>',
    `        <href>${escapeXml(tileUrl)}</href>`,
    '        <viewRefreshMode>onStop</viewRefreshMode>',
    '      </Link>',
    '    </NetworkLink>',
    '  </Document>',
    '</kml>',
  ].join('\n');

  return {
    kmlString,
    bounds: { north, south, east, west },
    zoom,
    tileUrl,
    provider,
    filename,
  };
}

/**
 * Desktop-Only Feature: Captures current map bounds (`map.getBounds()`), generates a KML file
 * with `<GroundOverlay>` and `<NetworkLink>`, and triggers a local `.kml` download using a `Blob` and an `<a>` tag.
 */
export function downloadActiveOnlineMapAsKml(
  map: LeafletMapBoundsProvider,
  options: {
    title?: string;
    provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
    zoom?: number;
    filename?: string;
  } = {}
): OnlineMapBoundsKmlExportResult {
  const exported = exportOnlineMapFromBoundsToKml(map, options);

  if (typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
    void exportFileNative(
      exported.kmlString,
      exported.filename,
      'application/vnd.google-earth.kml+xml;charset=utf-8'
    ).catch((err) => {
      console.error('[LANDNAV] Native export via downloadActiveOnlineMapAsKml failed:', err);
    });
    return exported;
  }

  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([exported.kmlString], {
      type: 'application/vnd.google-earth.kml+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exported.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return exported;
}

/**
 * Extracts raw KML XML text from an uploaded `.kml` or `.kmz` file.
 * If the uploaded file is a `.kmz` archive, uses `JSZip.loadAsync` to unzip the archive in the browser
 * and extract the inner `.kml` file before parsing.
 */
export async function extractKmlStringFromKmlOrKmzFile(
  input: File | Blob | ArrayBuffer | Uint8Array | string,
  fileName: string = 'uploaded.kml'
): Promise<string> {
  if (typeof input === 'string') {
    return input.replace(/^\uFEFF/, '');
  }

  const resolvedName =
    typeof (input as File).name === 'string' && (input as File).name.length > 0
      ? (input as File).name
      : fileName;
  const lower = resolvedName.toLowerCase();

  const arrayBuffer = await readFileAsArrayBuffer(input);
  const bytes = new Uint8Array(arrayBuffer);
  const isZipSignature =
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (isZipSignature || lower.endsWith('.kmz')) {
    const zip = await JSZip.loadAsync(arrayBuffer);
    for (const entryName of Object.keys(zip.files)) {
      if (entryName.toLowerCase().endsWith('.kml') && !zip.files[entryName].dir) {
        return (await zip.files[entryName].async('string')).replace(/^\uFEFF/, '');
      }
    }
    throw new Error('Tidak ditemukan file .kml di dalam arsip KMZ ini.');
  }

  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

export interface KmlGeoJsonFeatureProperties {
  id: string;
  name: string;
  description: string;
  color: string;
  featureType: 'Point' | 'LineString' | 'Polygon';
}

export interface KmlGeoJsonFeature {
  type: 'Feature';
  geometry:
    | { type: 'Point'; coordinates: number[] }
    | { type: 'LineString'; coordinates: number[][] }
    | { type: 'Polygon'; coordinates: number[][][] };
  properties: KmlGeoJsonFeatureProperties;
}

export interface KmlGeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: KmlGeoJsonFeature[];
}

/**
 * Converts a KML XML string into both a standard RFC 7946 GeoJSON `FeatureCollection`
 * (ready for `L.geoJSON(...)`) and structured `TacticalImportResult`.
 */
export function convertKmlXmlToGeoJson(
  kmlString: string,
  options: TacticalImportExportOptions = {}
): {
  geoJson: KmlGeoJsonFeatureCollection;
  tacticalData: TacticalImportResult;
} {
  const tacticalData = parseKmlXmlToTacticalData(kmlString, options);
  const features: KmlGeoJsonFeature[] = [];

  for (const kf of tacticalData.kmlFeatures) {
    const lonLatPoints = kf.coordinates.map(([lon, lat]) => ({
      lon: Number(lon),
      lat: Number(lat),
    }));
    if (kf.type === 'Point' && lonLatPoints.length > 0) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [
            Number(lonLatPoints[0].lon.toFixed(7)),
            Number(lonLatPoints[0].lat.toFixed(7)),
          ],
        },
        properties: {
          id: kf.id,
          name: kf.name,
          description: kf.description || '',
          color: kf.color || '#f59e0b',
          featureType: 'Point',
        },
      });
    } else if (kf.type === 'LineString' && lonLatPoints.length >= 2) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: lonLatPoints.map((pt) => [
            Number(pt.lon.toFixed(7)),
            Number(pt.lat.toFixed(7)),
          ]),
        },
        properties: {
          id: kf.id,
          name: kf.name,
          description: kf.description || '',
          color: kf.color || '#38bdf8',
          featureType: 'LineString',
        },
      });
    } else if (kf.type === 'Polygon' && lonLatPoints.length >= 3) {
      const ring = lonLatPoints.map((pt) => [
        Number(pt.lon.toFixed(7)),
        Number(pt.lat.toFixed(7)),
      ]);
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
      }
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
        properties: {
          id: kf.id,
          name: kf.name,
          description: kf.description || '',
          color: kf.color || '#10b981',
          featureType: 'Polygon',
        },
      });
    }
  }

  return {
    geoJson: {
      type: 'FeatureCollection',
      features,
    },
    tacticalData,
  };
}

export interface ParsedMobileKmlGeoJsonLayerResult {
  fileName: string;
  kmlString: string;
  geoJson: KmlGeoJsonFeatureCollection;
  geoJsonLayer: L.GeoJSON;
  tacticalData: TacticalImportResult;
}

/**
 * Mobile-Only Feature Parser:
 * Parses an uploaded `.kml` or `.kmz` file (unzipping `.kmz` archives in the browser with `JSZip`),
 * converts the inner KML into GeoJSON, and creates a Leaflet `L.geoJSON` layer (adding it to `map` if provided).
 */
export async function parseKmlOrKmzToLeafletGeoJsonLayer(
  input: File | Blob | ArrayBuffer | Uint8Array | string,
  options: TacticalImportExportOptions & {
    fileName?: string;
    map?: { addLayer?: (layer: any) => any } | null;
    leafletNamespace?: typeof L;
  } = {}
): Promise<ParsedMobileKmlGeoJsonLayerResult> {
  const resolvedName =
    options.fileName ||
    (typeof (input as File).name === 'string' && (input as File).name.length > 0
      ? (input as File).name
      : 'mobile_import.kml');

  const kmlString = await extractKmlStringFromKmlOrKmzFile(input, resolvedName);
  const { geoJson, tacticalData } = convertKmlXmlToGeoJson(kmlString, options);

  let leafletNs: any =
    options.leafletNamespace ||
    (typeof window !== 'undefined' ? (window as unknown as { L?: typeof L }).L : undefined);

  if (!leafletNs && typeof window !== 'undefined') {
    try {
      const mod = await import('leaflet');
      leafletNs = (mod as any).default || mod;
    } catch {
      leafletNs = undefined;
    }
  }

  const styleFn = (feature: any) => ({
    color: feature?.properties?.color || '#10b981',
    weight: 3,
    opacity: 0.95,
    fillColor: feature?.properties?.color || '#10b981',
    fillOpacity: 0.25,
  });

  const geoJsonLayer: L.GeoJSON =
    leafletNs && typeof leafletNs.geoJSON === 'function'
      ? leafletNs.geoJSON(geoJson as any, { style: styleFn })
      : ({
          toGeoJSON: () => geoJson,
          getLayers: () => geoJson.features,
          addTo(targetMap: any) {
            if (targetMap && typeof targetMap.addLayer === 'function') {
              targetMap.addLayer(this);
            }
            return this;
          },
        } as unknown as L.GeoJSON);

  if (options.map && typeof options.map.addLayer === 'function') {
    options.map.addLayer(geoJsonLayer);
  } else if (options.map && typeof (geoJsonLayer as any).addTo === 'function') {
    try {
      (geoJsonLayer as any).addTo(options.map as any);
    } catch {
      // Non-DOM mock map instance fallback
    }
  }

  return {
    fileName: resolvedName,
    kmlString,
    geoJson,
    geoJsonLayer,
    tacticalData,
  };
}

export type KmzMapSourceOption = 'active_map' | 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';

export interface ResolvedKmzExportMapSource {
  sourceOption: KmzMapSourceOption;
  provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  displayLabel: string;
}

/**
 * Resolves the Map Source dropdown selection (`"Active Map"`, `"OpenTopoMap"`, `"Esri Imagery"`, `"Terrain Hillshade"`, `"RBI Indonesia (BIG)"`)
 * into the target tile server provider and descriptive label for KMZ GroundOverlay packaging.
 */
export function resolveKmzExportMapSource(
  sourceOption: KmzMapSourceOption,
  activeOnlineMap?: {
    onlineTileProvider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
    title?: string;
  } | null
): ResolvedKmzExportMapSource {
  if (sourceOption === 'esri_world_imagery') {
    return {
      sourceOption: 'esri_world_imagery',
      provider: 'esri_world_imagery',
      displayLabel: 'Esri Imagery (World Imagery Satellite)',
    };
  }
  if (sourceOption === 'terrain_hillshade') {
    return {
      sourceOption: 'terrain_hillshade',
      provider: 'terrain_hillshade',
      displayLabel: 'Terrain Hillshade (Esri Relief + Topo)',
    };
  }
  if (sourceOption === 'rbi_big') {
    return {
      sourceOption: 'rbi_big',
      provider: 'rbi_big',
      displayLabel: 'RBI Indonesia (BIG) — Rupabumi Indonesia (Max Z16)',
    };
  }
  if (sourceOption === 'opentopomap') {
    return {
      sourceOption: 'opentopomap',
      provider: 'opentopomap',
      displayLabel: 'OpenTopoMap (Topographic 1:25.000)',
    };
  }

  const activeProvider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big' =
    activeOnlineMap?.onlineTileProvider === 'esri_world_imagery'
      ? 'esri_world_imagery'
      : activeOnlineMap?.onlineTileProvider === 'terrain_hillshade'
      ? 'terrain_hillshade'
      : activeOnlineMap?.onlineTileProvider === 'rbi_big'
      ? 'rbi_big'
      : 'opentopomap';
  const activeTitle =
    activeOnlineMap?.title ||
    (activeProvider === 'esri_world_imagery'
      ? 'Esri World Imagery'
      : activeProvider === 'terrain_hillshade'
      ? 'Terrain Hillshade (Clean Topo)'
      : activeProvider === 'rbi_big'
      ? 'RBI Indonesia (BIG)'
      : 'OpenTopoMap');

  return {
    sourceOption: 'active_map',
    provider: activeProvider,
    displayLabel: `Active Map (${activeTitle})`,
  };
}

/**
 * Formats the live tile download & canvas stitching progress status for the KMZ export overlay
 * (e.g., `"Downloading Tiles: 45/100"`) along with a 0–100 percentage value.
 */
export function formatKmzTileDownloadProgress(
  done: number,
  total: number
): {
  progressString: string;
  percent: number;
} {
  const safeTotal = Math.max(1, Math.round(Number(total) || 1));
  const safeDone = Math.max(0, Math.min(safeTotal, Math.round(Number(done) || 0)));
  const percent = Math.min(100, Math.max(0, Math.round((safeDone / safeTotal) * 100)));
  return {
    progressString: `Downloading Tiles: ${safeDone}/${safeTotal}`,
    percent,
  };
}
