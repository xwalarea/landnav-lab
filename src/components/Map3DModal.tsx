import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Layers, Mountain, WifiOff, X } from 'lucide-react';
import type {
  GeodeticDatum,
  MapWaypoint,
  TacticalArea,
  TacticalRoute,
} from '../types/map';
import { OnlineTileProvider, utmToLatLon } from '../utils/geo';

export const TERRARIUM_3D_DEM_TILE_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const ESRI_WORLD_IMAGERY_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const OPENTOPOMAP_TILE_URLS = [
  'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
  'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
  'https://c.tile.opentopomap.org/{z}/{x}/{y}.png',
] as const;

export const ESRI_WORLD_TOPO_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

export const ESRI_WORLD_HILLSHADE_TILE_URL =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}';

export const MAPLIBRE_GLYPHS_URL =
  'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf';

export const MAP3D_DEFAULT_PITCH = 55;
export const MAP3D_INITIAL_PITCH = 60;
export const MAP3D_MAX_PITCH = 80;
export const MAP3D_DEFAULT_EXAGGERATION = 1.5;
export const MAP3D_INITIAL_EXAGGERATION = 1.4;
export const MAP3D_EXAGGERATION_OPTIONS = [1.0, 1.5, 2.0] as const;

export const MAP3D_OFFLINE_OR_NOWEBGL_NOTICE =
  'Mode 3D membutuhkan koneksi internet & dukungan WebGL';

export type Map3DBasemapId = 'satelit' | 'opentopo' | 'esritopo';

export function resolveMap3DBasemapFromOnlineProvider(
  provider?: OnlineTileProvider | null
): Map3DBasemapId {
  if (provider === 'opentopomap') return 'opentopo';
  if (provider === 'terrain_hillshade') return 'esritopo';
  return 'satelit';
}

export interface Map3DSelectedFeatureTooltip {
  id: string;
  featureType: 'track' | 'waypoint' | 'area';
  name: string;
  summaryText: string;
  color: string;
  lng: number;
  lat: number;
}

export interface Map3DModalProps {
  isOpen: boolean;
  onClose: () => void;
  center: { lat: number; lon: number };
  zoom: number;
  tracks: TacticalRoute[];
  waypoints: MapWaypoint[];
  areas: TacticalArea[];
  utmZone?: number;
  hemisphere?: 'N' | 'S';
  datum?: GeodeticDatum;
  isOnline?: boolean;
  activeOnlineProvider?: OnlineTileProvider | null;
}

/**
 * Checks whether the current browser/WebView environment supports WebGL (WebGL2 or WebGL1).
 */
export function isWebGLSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Clamps initial 2D zoom into the optimal 3D terrain relief range [11, 14.5].
 */
export function clampInitial3DZoom(initialZoom: number): number {
  const safe = Number.isFinite(initialZoom) ? initialZoom : 13;
  return Math.min(Math.max(safe, 11), 14.5);
}

/**
 * Formats live terrain elevation in meters using Indonesian thousand separator (e.g. `Elev: 1.245 m`).
 */
export function formatLive3DElevationLabel(
  elevMeters: number | null | undefined,
  hasDemError: boolean
): string {
  if (hasDemError) {
    return 'Elev: DEM Error';
  }
  if (typeof elevMeters !== 'number' || !Number.isFinite(elevMeters)) {
    return 'Elev: Memuat DEM...';
  }
  const rounded = Math.round(elevMeters);
  const formatted = rounded.toLocaleString('id-ID');
  return `Elev: ${formatted} m`;
}

/**
 * Converts active 2D Tracks, Waypoints, and Areas/Polygons into GeoJSON FeatureCollections
 * ready to be draped onto the 3D MapLibre terrain surface.
 */
export function convert2DVectorsTo3DGeoJson(params: {
  tracks: TacticalRoute[];
  waypoints: MapWaypoint[];
  areas: TacticalArea[];
  utmZone?: number;
  hemisphere?: 'N' | 'S';
  datum?: GeodeticDatum;
}): {
  tracksGeoJson: GeoJSON.FeatureCollection<GeoJSON.LineString>;
  waypointsGeoJson: GeoJSON.FeatureCollection<GeoJSON.Point>;
  areasGeoJson: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
} {
  const zone = params.utmZone || 49;
  const isSouth = (params.hemisphere || 'S') !== 'N';
  const datum: GeodeticDatum = params.datum || 'WGS84';

  const toLngLat = (pt: {
    easting: number;
    northing: number;
    lat?: number;
    lon?: number;
  }): [number, number] | null => {
    if (
      typeof pt.lat === 'number' &&
      Number.isFinite(pt.lat) &&
      typeof pt.lon === 'number' &&
      Number.isFinite(pt.lon)
    ) {
      return [Number(pt.lon.toFixed(6)), Number(pt.lat.toFixed(6))];
    }
    if (typeof pt.easting === 'number' && typeof pt.northing === 'number') {
      const ll = utmToLatLon(pt.easting, pt.northing, zone, isSouth, datum);
      if (Number.isFinite(ll.lat) && Number.isFinite(ll.lon)) {
        return [Number(ll.lon.toFixed(6)), Number(ll.lat.toFixed(6))];
      }
    }
    return null;
  };

  // 1. Areas / Polygons
  const areaFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  for (const area of params.areas || []) {
    if (area.visible === false) continue;
    const ring: [number, number][] = [];
    if (Array.isArray(area.latLonCoordinates) && area.latLonCoordinates.length >= 3) {
      for (const [lat, lon] of area.latLonCoordinates) {
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          ring.push([Number(lon.toFixed(6)), Number(lat.toFixed(6))]);
        }
      }
    } else if (Array.isArray(area.points) && area.points.length >= 3) {
      for (const pt of area.points) {
        const coord = toLngLat(pt);
        if (coord) ring.push(coord);
      }
    }
    if (ring.length < 3) continue;
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }

    const haText =
      typeof area.areaHectares === 'number' && Number.isFinite(area.areaHectares)
        ? `${area.areaHectares.toFixed(2)} ha`
        : '';
    const perimText =
      typeof area.perimeterMeters === 'number' && Number.isFinite(area.perimeterMeters)
        ? area.perimeterMeters >= 1000
          ? `${(area.perimeterMeters / 1000).toFixed(2)} km`
          : `${Math.round(area.perimeterMeters)} m`
        : '';
    const summaryParts = [
      haText ? `Luas: ${haText}` : '',
      perimText ? `Keliling: ${perimText}` : '',
    ].filter(Boolean);

    areaFeatures.push({
      type: 'Feature',
      id: area.id,
      properties: {
        id: area.id,
        featureType: 'area',
        name: area.name || 'Area Poligon',
        color: area.color || '#10b981',
        fillColor: area.fillColor || area.color || '#10b981',
        fillOpacity:
          typeof area.fillOpacity === 'number' && Number.isFinite(area.fillOpacity)
            ? Math.max(0.1, Math.min(0.75, area.fillOpacity))
            : 0.28,
        summaryText: summaryParts.join(' • ') || 'Area Poligon',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
    });
  }

  // 2. Tracks / Routes (preserving per-segment slope coloring when available, or route color)
  const trackFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  for (const track of params.tracks || []) {
    if (track.visible === false) continue;

    const distMeters =
      track.slopeSummary?.totalDistance3DMeters ??
      track.totalDistanceMeters ??
      0;
    const distText =
      distMeters >= 1000
        ? `${(distMeters / 1000).toFixed(2)} km`
        : `${Math.round(distMeters)} m`;
    const gain = track.slopeSummary?.elevationGainMeters;
    const loss = track.slopeSummary?.elevationLossMeters;
    const maxSlope = track.slopeSummary?.maxSlopeAngleDeg;

    const summaryParts = [`Jarak: ${distText}`];
    if (typeof gain === 'number' && Number.isFinite(gain)) {
      const lossVal = typeof loss === 'number' && Number.isFinite(loss) ? Math.round(loss) : 0;
      summaryParts.push(`+${Math.round(gain)} m / -${lossVal} m`);
    }
    if (typeof maxSlope === 'number' && Number.isFinite(maxSlope)) {
      summaryParts.push(`Lereng Maks: ${maxSlope.toFixed(1)}°`);
    }
    const trackSummaryText = summaryParts.join(' • ');

    if (Array.isArray(track.slopeSegments) && track.slopeSegments.length > 0) {
      for (const seg of track.slopeSegments) {
        if (
          Number.isFinite(seg.startLat) &&
          Number.isFinite(seg.startLng) &&
          Number.isFinite(seg.endLat) &&
          Number.isFinite(seg.endLng)
        ) {
          trackFeatures.push({
            type: 'Feature',
            properties: {
              id: track.id,
              featureType: 'track',
              name: track.name || 'Track / Rute',
              color: seg.colorHex || track.color || '#22c55e',
              summaryText: trackSummaryText,
            },
            geometry: {
              type: 'LineString',
              coordinates: [
                [Number(seg.startLng.toFixed(6)), Number(seg.startLat.toFixed(6))],
                [Number(seg.endLng.toFixed(6)), Number(seg.endLat.toFixed(6))],
              ],
            },
          });
        }
      }
      continue;
    }

    const lineCoords: [number, number][] = [];
    if (Array.isArray(track.latLonCoordinates) && track.latLonCoordinates.length >= 2) {
      for (const [lat, lon] of track.latLonCoordinates) {
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          lineCoords.push([Number(lon.toFixed(6)), Number(lat.toFixed(6))]);
        }
      }
    } else if (Array.isArray(track.points) && track.points.length >= 2) {
      for (const pt of track.points) {
        const coord = toLngLat(pt);
        if (coord) lineCoords.push(coord);
      }
    }
    if (lineCoords.length < 2) continue;

    trackFeatures.push({
      type: 'Feature',
      id: track.id,
      properties: {
        id: track.id,
        featureType: 'track',
        name: track.name || 'Track / Rute',
        color: track.color || '#38bdf8',
        summaryText: trackSummaryText,
      },
      geometry: {
        type: 'LineString',
        coordinates: lineCoords,
      },
    });
  }

  // 3. Waypoints
  const waypointFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (const wp of params.waypoints || []) {
    if (wp.visible === false) continue;
    const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouth, datum);
    if (!Number.isFinite(ll.lat) || !Number.isFinite(ll.lon)) continue;

    const elevText =
      typeof wp.elevationMeters === 'number' && Number.isFinite(wp.elevationMeters)
        ? `Elevasi: ${Math.round(wp.elevationMeters)} m mdpl`
        : '';
    const coordText = `${ll.lat.toFixed(5)}°, ${ll.lon.toFixed(5)}°`;
    const summaryText = [elevText, coordText].filter(Boolean).join(' • ');

    waypointFeatures.push({
      type: 'Feature',
      id: wp.id,
      properties: {
        id: wp.id,
        featureType: 'waypoint',
        name: wp.name || 'Waypoint',
        category: wp.category || 'post',
        color: wp.color || '#f59e0b',
        summaryText,
      },
      geometry: {
        type: 'Point',
        coordinates: [Number(ll.lon.toFixed(6)), Number(ll.lat.toFixed(6))],
      },
    });
  }

  return {
    tracksGeoJson: {
      type: 'FeatureCollection',
      features: trackFeatures,
    },
    waypointsGeoJson: {
      type: 'FeatureCollection',
      features: waypointFeatures,
    },
    areasGeoJson: {
      type: 'FeatureCollection',
      features: areaFeatures,
    },
  };
}

/**
 * Builds the single unified MapLibre StyleSpecification containing:
 * - `'terrain-dem'` (`raster-dem`, Terrarium encoding, tileSize: 256, maxzoom: 14 for clean overzooming)
 * - `'hillshade-dem'` (separate `raster-dem` source for subtle 0.25 hillshade relief; hidden on OpenTopo)
 * - `'satelit-src'` (Esri World Imagery), `'opentopo-src'` (OpenTopoMap), & `'esritopo-src'` (Esri World Topo)
 * - Enhanced raster clarity (`raster-contrast: 0.18`, `raster-saturation: 0.22`, `raster-brightness-max: 0.96`) on topo layers
 * - Upright Waypoint `symbol` text labels with bold white text and dark `#0f172a` halo (`text-halo-width: 2`)
 */
export function buildMap3DStyleSpec(params: {
  basemap: Map3DBasemapId;
  exaggeration: number;
  tracksGeoJson: GeoJSON.FeatureCollection<GeoJSON.LineString>;
  waypointsGeoJson: GeoJSON.FeatureCollection<GeoJSON.Point>;
  areasGeoJson: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
}): maplibregl.StyleSpecification {
  const { basemap, exaggeration, tracksGeoJson, waypointsGeoJson, areasGeoJson } = params;

  return {
    version: 8,
    glyphs: MAPLIBRE_GLYPHS_URL,
    sky: {
      'sky-color': '#1e3a8a',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#93c5fd',
      'horizon-fog-blend': 0.5,
      'fog-color': '#1e293b',
      'fog-ground-blend': 0.65,
    },
    sources: {
      'terrain-dem': {
        type: 'raster-dem',
        tiles: [TERRARIUM_3D_DEM_TILE_URL],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 14,
      },
      'hillshade-dem': {
        type: 'raster-dem',
        tiles: [TERRARIUM_3D_DEM_TILE_URL],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 14,
      },
      'satelit-src': {
        type: 'raster',
        tiles: [ESRI_WORLD_IMAGERY_TILE_URL],
        tileSize: 256,
        maxzoom: 18,
        attribution: '© Esri World Imagery',
      },
      'opentopo-src': {
        type: 'raster',
        tiles: [...OPENTOPOMAP_TILE_URLS],
        tileSize: 256,
        maxzoom: 17,
        attribution: '© OpenTopoMap (CC-BY-SA)',
      },
      'esritopo-src': {
        type: 'raster',
        tiles: [ESRI_WORLD_TOPO_TILE_URL],
        tileSize: 256,
        maxzoom: 18,
        attribution: '© Esri World Topo Map',
      },
      'esri-hillshade-src': {
        type: 'raster',
        tiles: [ESRI_WORLD_HILLSHADE_TILE_URL],
        tileSize: 256,
        maxzoom: 16,
        attribution: '© Esri World Hillshade',
      },
      'draped-areas': {
        type: 'geojson',
        data: areasGeoJson,
      },
      'draped-tracks': {
        type: 'geojson',
        data: tracksGeoJson,
      },
      'draped-waypoints': {
        type: 'geojson',
        data: waypointsGeoJson,
      },
    },
    terrain: {
      source: 'terrain-dem',
      exaggeration,
    },
    layers: [
      {
        id: 'satelit-layer',
        type: 'raster',
        source: 'satelit-src',
        layout: {
          visibility: basemap === 'satelit' ? 'visible' : 'none',
        },
      },
      {
        id: 'opentopo-layer',
        type: 'raster',
        source: 'opentopo-src',
        layout: {
          visibility: basemap === 'opentopo' ? 'visible' : 'none',
        },
        paint: {
          'raster-contrast': 0.18,
          'raster-saturation': 0.22,
          'raster-brightness-max': 0.96,
        },
      },
      {
        id: 'esri-hillshade-layer',
        type: 'raster',
        source: 'esri-hillshade-src',
        layout: {
          visibility: basemap === 'esritopo' ? 'visible' : 'none',
        },
      },
      {
        id: 'esritopo-layer',
        type: 'raster',
        source: 'esritopo-src',
        layout: {
          visibility: basemap === 'esritopo' ? 'visible' : 'none',
        },
        paint: {
          'raster-opacity': 0.84,
          'raster-contrast': 0.15,
          'raster-saturation': 0.18,
          'raster-brightness-max': 0.97,
        },
      },
      {
        id: 'terrain-hillshade-layer',
        type: 'hillshade',
        source: 'hillshade-dem',
        layout: {
          // OpenTopoMap already has baked-in shading & contours; hide hillshade on OpenTopo to prevent white washout
          visibility: basemap === 'opentopo' ? 'none' : 'visible',
        },
        paint: {
          'hillshade-exaggeration': 0.25,
          'hillshade-highlight-color': 'rgba(255, 255, 255, 0.08)',
          'hillshade-shadow-color': 'rgba(15, 23, 42, 0.35)',
          'hillshade-accent-color': 'rgba(15, 23, 42, 0.2)',
        },
      },
      {
        id: 'areas-fill-layer',
        type: 'fill',
        source: 'draped-areas',
        paint: {
          'fill-color': ['coalesce', ['get', 'fillColor'], '#10b981'],
          'fill-opacity': ['coalesce', ['get', 'fillOpacity'], 0.28],
        },
      },
      {
        id: 'areas-outline-casing-layer',
        type: 'line',
        source: 'draped-areas',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#020617',
          'line-width': 4.5,
          'line-opacity': 0.85,
        },
      },
      {
        id: 'areas-outline-layer',
        type: 'line',
        source: 'draped-areas',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#10b981'],
          'line-width': 2.5,
        },
      },
      {
        id: 'tracks-casing-layer',
        type: 'line',
        source: 'draped-tracks',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#020617',
          'line-width': 6.5,
          'line-opacity': 0.9,
        },
      },
      {
        id: 'tracks-line-layer',
        type: 'line',
        source: 'draped-tracks',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#22c55e'],
          'line-width': 4,
        },
      },
      {
        id: 'waypoints-halo-layer',
        type: 'circle',
        source: 'draped-waypoints',
        paint: {
          'circle-radius': 9,
          'circle-color': '#020617',
          'circle-opacity': 0.9,
        },
      },
      {
        id: 'waypoints-circle-layer',
        type: 'circle',
        source: 'draped-waypoints',
        paint: {
          'circle-radius': 6.5,
          'circle-color': ['coalesce', ['get', 'color'], '#f59e0b'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      },
      {
        id: 'waypoints-label-layer',
        type: 'symbol',
        source: 'draped-waypoints',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Open Sans Bold'],
          'text-size': 12,
          'text-offset': [0, -1.1],
          'text-anchor': 'bottom',
          'text-pitch-alignment': 'viewport',
          'text-rotation-alignment': 'viewport',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#ffffff',
          'text-halo-color': '#0f172a',
          'text-halo-width': 2,
        },
      },
    ],
  };
}

export const Map3DModal: React.FC<Map3DModalProps> = ({
  isOpen,
  onClose,
  center,
  zoom,
  tracks,
  waypoints,
  areas,
  utmZone = 49,
  hemisphere = 'S',
  datum = 'WGS84',
  isOnline = true,
  activeOnlineProvider = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const [basemap, setBasemap] = useState<Map3DBasemapId>(() =>
    resolveMap3DBasemapFromOnlineProvider(activeOnlineProvider)
  );
  const [exaggeration, setExaggeration] = useState<number>(MAP3D_DEFAULT_EXAGGERATION);
  const [selectedTooltip, setSelectedTooltip] = useState<Map3DSelectedFeatureTooltip | null>(null);
  const [runtimeWebGlError, setRuntimeWebGlError] = useState<boolean>(false);

  // Live diagnostic telemetry state (bottom-left badge)
  const [liveCenterElevMeters, setLiveCenterElevMeters] = useState<number | null>(null);
  const [hasDemError, setHasDemError] = useState<boolean>(false);
  const [livePitchDeg, setLivePitchDeg] = useState<number>(MAP3D_DEFAULT_PITCH);
  const [liveZoomLevel, setLiveZoomLevel] = useState<number>(() => clampInitial3DZoom(zoom));

  const basemapRef = useRef<Map3DBasemapId>(basemap);
  basemapRef.current = basemap;
  const exaggerationRef = useRef<number>(exaggeration);
  exaggerationRef.current = exaggeration;

  const webGlAvailable = useMemo(() => (isOpen ? isWebGLSupported() : true), [isOpen]);
  const deviceOnline =
    isOnline && (typeof navigator === 'undefined' || navigator.onLine !== false);

  const vectorGeoJson = useMemo(
    () =>
      convert2DVectorsTo3DGeoJson({
        tracks,
        waypoints,
        areas,
        utmZone,
        hemisphere,
        datum,
      }),
    [tracks, waypoints, areas, utmZone, hemisphere, datum]
  );

  const initialViewRef = useRef({
    center,
    zoom,
    basemap,
    exaggeration,
    vectorGeoJson,
  });
  initialViewRef.current = {
    center,
    zoom,
    basemap,
    exaggeration,
    vectorGeoJson,
  };

  const syncLiveTelemetry = useCallback((map: maplibregl.Map | null) => {
    if (!map) return;
    try {
      setLivePitchDeg(Math.round(map.getPitch()));
      setLiveZoomLevel(Number(map.getZoom().toFixed(1)));
      if (typeof map.queryTerrainElevation === 'function') {
        const rawElev = map.queryTerrainElevation(map.getCenter());
        if (typeof rawElev === 'number' && Number.isFinite(rawElev)) {
          const activeTerrain = map.getTerrain();
          const exFactor =
            activeTerrain && typeof activeTerrain.exaggeration === 'number' && activeTerrain.exaggeration > 0
              ? activeTerrain.exaggeration
              : 1;
          setLiveCenterElevMeters(rawElev / exFactor);
          setHasDemError(false);
        }
      }
    } catch {
      // Ignore transient query errors while tiles are decoding
    }
  }, []);

  // Switch between Satelit, OpenTopo, and Esri Topo strictly using setLayoutProperty (NEVER map.setStyle())
  const applyBasemapVisibilityImmediate = useCallback((nextBasemap: Map3DBasemapId) => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (map.getLayer('satelit-layer')) {
        map.setLayoutProperty(
          'satelit-layer',
          'visibility',
          nextBasemap === 'satelit' ? 'visible' : 'none'
        );
      }
      if (map.getLayer('opentopo-layer')) {
        map.setLayoutProperty(
          'opentopo-layer',
          'visibility',
          nextBasemap === 'opentopo' ? 'visible' : 'none'
        );
      }
      if (map.getLayer('esri-hillshade-layer')) {
        map.setLayoutProperty(
          'esri-hillshade-layer',
          'visibility',
          nextBasemap === 'esritopo' ? 'visible' : 'none'
        );
      }
      if (map.getLayer('esritopo-layer')) {
        map.setLayoutProperty(
          'esritopo-layer',
          'visibility',
          nextBasemap === 'esritopo' ? 'visible' : 'none'
        );
      }
      if (map.getLayer('terrain-hillshade-layer')) {
        map.setLayoutProperty(
          'terrain-hillshade-layer',
          'visibility',
          nextBasemap === 'opentopo' ? 'none' : 'visible'
        );
      }
    } catch {
      // Ignore if layers are not yet registered; 'load' listener will apply basemapRef.current
    }
  }, []);

  // Sync initial 3D basemap from the active 2D online basemap whenever 3D modal opens
  useEffect(() => {
    if (!isOpen) return;
    const synced = resolveMap3DBasemapFromOnlineProvider(activeOnlineProvider);
    setBasemap(synced);
    applyBasemapVisibilityImmediate(synced);
  }, [isOpen, activeOnlineProvider, applyBasemapVisibilityImmediate]);

  // Initialize MapLibre GL 3D instance and strictly clean up WebGL context on unmount/close
  useEffect(() => {
    if (!isOpen || !deviceOnline || !webGlAvailable || !containerRef.current) {
      return;
    }

    setRuntimeWebGlError(false);
    setHasDemError(false);
    setLiveCenterElevMeters(null);
    let mapInstance: maplibregl.Map | null = null;

    try {
      const {
        center: initCenter,
        zoom: initZoom,
        basemap: initBasemap,
        exaggeration: initExagg,
        vectorGeoJson: initVectors,
      } = initialViewRef.current;

      const safeLat = Number.isFinite(initCenter.lat) ? initCenter.lat : -7.65;
      const safeLon = Number.isFinite(initCenter.lon) ? initCenter.lon : 112.53;
      const clampedZoom = clampInitial3DZoom(initZoom);

      setLivePitchDeg(MAP3D_DEFAULT_PITCH);
      setLiveZoomLevel(Number(clampedZoom.toFixed(1)));

      if (typeof maplibregl.setWorkerUrl === 'function') {
        maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
      }

      mapInstance = new maplibregl.Map({
        container: containerRef.current,
        style: buildMap3DStyleSpec({
          basemap: initBasemap,
          exaggeration: initExagg,
          tracksGeoJson: initVectors.tracksGeoJson,
          waypointsGeoJson: initVectors.waypointsGeoJson,
          areasGeoJson: initVectors.areasGeoJson,
        }),
        center: [safeLon, safeLat],
        zoom: clampedZoom,
        pitch: MAP3D_DEFAULT_PITCH,
        bearing: 0,
        maxPitch: MAP3D_MAX_PITCH,
        dragRotate: true,
        touchPitch: true,
        touchZoomRotate: true,
        attributionControl: false,
      });

      mapRef.current = mapInstance;

      // Add bottom-right NavigationControl with pitch visualization
      mapInstance.addControl(
        new maplibregl.NavigationControl({
          visualizePitch: true,
          showCompass: true,
          showZoom: true,
        }),
        'bottom-right'
      );

      const enforceTerrainAndBasemap = () => {
        if (!mapRef.current) return;
        try {
          if (mapRef.current.getSource('terrain-dem')) {
            mapRef.current.setTerrain({
              source: 'terrain-dem',
              exaggeration: exaggerationRef.current,
            });
          }
          applyBasemapVisibilityImmediate(basemapRef.current);
          syncLiveTelemetry(mapRef.current);
        } catch {
          // Ignore if style is still initializing
        }
      };

      mapInstance.on('style.load', enforceTerrainAndBasemap);
      mapInstance.on('load', enforceTerrainAndBasemap);
      mapInstance.on('move', () => syncLiveTelemetry(mapRef.current));
      mapInstance.on('moveend', () => syncLiveTelemetry(mapRef.current));
      mapInstance.on('terrain', () => syncLiveTelemetry(mapRef.current));
      mapInstance.on('sourcedata', (evt) => {
        if (evt.sourceId === 'terrain-dem' && evt.isSourceLoaded) {
          syncLiveTelemetry(mapRef.current);
        }
      });

      const interactiveLayerIds = [
        'waypoints-label-layer',
        'waypoints-circle-layer',
        'waypoints-halo-layer',
        'tracks-line-layer',
        'tracks-casing-layer',
        'areas-fill-layer',
        'areas-outline-layer',
      ];

      mapInstance.on('click', (e: maplibregl.MapMouseEvent) => {
        if (!mapRef.current) return;
        const availableLayers = interactiveLayerIds.filter((layerId) =>
          Boolean(mapRef.current?.getLayer(layerId))
        );
        if (availableLayers.length === 0) return;

        const features = mapRef.current.queryRenderedFeatures(e.point, {
          layers: availableLayers,
        });
        if (!features || features.length === 0) {
          setSelectedTooltip(null);
          return;
        }

        const topFeature = features[0];
        const props = (topFeature.properties || {}) as Record<string, unknown>;
        const featureType =
          props.featureType === 'waypoint' || props.featureType === 'area'
            ? props.featureType
            : 'track';
        setSelectedTooltip({
          id: String(props.id || 'feature-3d'),
          featureType,
          name: String(props.name || 'Fitur Peta'),
          summaryText: String(props.summaryText || ''),
          color: String(props.color || '#10b981'),
          lng: Number(e.lngLat.lng.toFixed(5)),
          lat: Number(e.lngLat.lat.toFixed(5)),
        });
      });

      mapInstance.on('error', (evt: maplibregl.ErrorEvent) => {
        const msg = String(evt?.error?.message || '').toLowerCase();
        const sourceId = (evt as unknown as { sourceId?: string })?.sourceId;
        if (msg.includes('webgl') || msg.includes('context')) {
          setRuntimeWebGlError(true);
          return;
        }
        if (sourceId === 'terrain-dem' || msg.includes('terrarium')) {
          setHasDemError(true);
        }
      });
    } catch {
      setRuntimeWebGlError(true);
    }

    return () => {
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // Ensure unmount never throws if WebGL context was already lost
        }
      }
      mapRef.current = null;
    };
  }, [isOpen, deviceOnline, webGlAvailable, applyBasemapVisibilityImmediate, syncLiveTelemetry]);

  useEffect(() => {
    applyBasemapVisibilityImmediate(basemap);
  }, [basemap, applyBasemapVisibilityImmediate]);

  // Update vertical terrain exaggeration live with map.setTerrain({ source: 'terrain-dem', exaggeration })
  const applyTerrainExaggerationImmediate = useCallback(
    (nextExagg: number) => {
      const map = mapRef.current;
      if (!map) return;
      try {
        if (map.getSource('terrain-dem')) {
          map.setTerrain({
            source: 'terrain-dem',
            exaggeration: nextExagg,
          });
          syncLiveTelemetry(map);
        }
      } catch {
        // Ignore if terrain-dem source is still initializing; 'load' listener will apply exaggerationRef.current
      }
    },
    [syncLiveTelemetry]
  );

  useEffect(() => {
    applyTerrainExaggerationImmediate(exaggeration);
  }, [exaggeration, applyTerrainExaggerationImmediate]);

  // Dynamically sync GeoJSON sources if tracks/waypoints/areas update while open
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      const tracksSrc = map.getSource('draped-tracks') as maplibregl.GeoJSONSource | undefined;
      if (tracksSrc && typeof tracksSrc.setData === 'function') {
        tracksSrc.setData(vectorGeoJson.tracksGeoJson);
      }
      const waypointsSrc = map.getSource('draped-waypoints') as
        | maplibregl.GeoJSONSource
        | undefined;
      if (waypointsSrc && typeof waypointsSrc.setData === 'function') {
        waypointsSrc.setData(vectorGeoJson.waypointsGeoJson);
      }
      const areasSrc = map.getSource('draped-areas') as maplibregl.GeoJSONSource | undefined;
      if (areasSrc && typeof areasSrc.setData === 'function') {
        areasSrc.setData(vectorGeoJson.areasGeoJson);
      }
    } catch {
      // Ignore if sources are not yet ready
    }
  }, [vectorGeoJson]);

  const handleResetNorthAndCamera = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      const safeLat = Number.isFinite(center.lat) ? center.lat : -7.65;
      const safeLon = Number.isFinite(center.lon) ? center.lon : 112.53;
      const clampedZoom = clampInitial3DZoom(zoom);
      map.easeTo({
        center: [safeLon, safeLat],
        zoom: clampedZoom,
        pitch: MAP3D_DEFAULT_PITCH,
        bearing: 0,
        duration: 650,
      });
    } catch {
      // Ignore camera ease errors
    }
  }, [center.lat, center.lon, zoom]);

  if (!isOpen) {
    return null;
  }

  const showGuardNotice = !deviceOnline || !webGlAvailable || runtimeWebGlError;
  const diagnosticElevText = formatLive3DElevationLabel(liveCenterElevMeters, hasDemError);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Penampil Medan 3D (Terrain Viewer)"
      data-testid="map3d-modal-overlay"
      className="fixed inset-0 z-[1150] bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden"
    >
      {/* Top Floating Control Bar (Solid High-Contrast Surfaces) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-950 border-b border-slate-800 shadow-xl">
        {/* Top-Left: Clear "← Kembali ke 2D" Close Button */}
        <button
          type="button"
          data-testid="map3d-back-to-2d-btn"
          onClick={onClose}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-700 text-white border border-slate-700 shadow-lg flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
        >
          <span>← Kembali ke 2D</span>
        </button>

        {/* Center Badge: 3D Terrain Mode Indicator */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-400">
          <Mountain className="w-3.5 h-3.5 shrink-0" />
          <span>3D TERRAIN • DEM TERRARIUM (~30m)</span>
        </div>

        {/* Top-Right: 3-Option Basemap Switcher (Satelit | OpenTopo | Esri Topo) + Exaggeration Pills (1.0x, 1.5x, 2.0x) + Reset Utara */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* 3-Option Basemap Switcher: Satelit | OpenTopo | Esri Topo */}
          <div
            role="group"
            aria-label="Pilih Basemap 3D"
            className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 p-0.5"
          >
            <Layers className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 hidden sm:inline shrink-0" />
            <button
              type="button"
              data-testid="map3d-basemap-satelit-btn"
              aria-pressed={basemap === 'satelit'}
              onClick={() => {
                setBasemap('satelit');
                applyBasemapVisibilityImmediate('satelit');
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                basemap === 'satelit'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Satelit
            </button>
            <button
              type="button"
              data-testid="map3d-basemap-opentopo-btn"
              aria-pressed={basemap === 'opentopo'}
              onClick={() => {
                setBasemap('opentopo');
                applyBasemapVisibilityImmediate('opentopo');
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                basemap === 'opentopo'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              OpenTopo
            </button>
            <button
              type="button"
              data-testid="map3d-basemap-esritopo-btn"
              aria-pressed={basemap === 'esritopo'}
              onClick={() => {
                setBasemap('esritopo');
                applyBasemapVisibilityImmediate('esritopo');
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                basemap === 'esritopo'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Terrain Relief
            </button>
          </div>

          {/* Vertical Exaggeration Pill Toggle (1.0x, 1.5x, 2.0x — 1.5x active by default) */}
          <div
            role="group"
            aria-label="Eksagerasi Vertikal Terrain 3D"
            className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 p-0.5"
          >
            {MAP3D_EXAGGERATION_OPTIONS.map((exVal) => {
              const isSelected = Math.abs(exaggeration - exVal) < 0.05;
              const label = `${exVal.toFixed(1)}x`;
              return (
                <button
                  key={label}
                  type="button"
                  data-testid={`map3d-exaggeration-${label}-btn`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setExaggeration(exVal);
                    applyTerrainExaggerationImmediate(exVal);
                  }}
                  title={`Eksagerasi Vertikal Relief ${label}`}
                  className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Reset Utara / Kamera Button */}
          <button
            type="button"
            data-testid="map3d-reset-camera-btn"
            onClick={handleResetNorthAndCamera}
            title="Reset Arah Utara & Sudut Kamera 3D (Pitch 55°)"
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-700 text-slate-100 border border-slate-700 flex items-center gap-1.5 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Reset Utara</span>
          </button>
        </div>
      </div>

      {/* Main 3D Viewport or Offline / WebGL Guard Notice */}
      <div className="relative flex-1 w-full h-full bg-slate-950 overflow-hidden">
        {showGuardNotice ? (
          <div
            data-testid="map3d-offline-webgl-guard"
            className="w-full h-full flex items-center justify-center p-6 bg-slate-950"
          >
            <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-950 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto">
                <WifiOff className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-white">
                  {MAP3D_OFFLINE_OR_NOWEBGL_NOTICE}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Pastikan perangkat terhubung ke internet untuk memuat tile DEM 3D dan WebGL aktif pada browser atau Android WebView Anda.
                </p>
              </div>
              <button
                type="button"
                data-testid="map3d-guard-return-btn"
                onClick={onClose}
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                ← Kembali ke 2D
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            data-testid="map3d-canvas-container"
            className="w-full h-full"
          />
        )}

        {/* Lightweight Selected Feature Tooltip / Popup (Waypoints, Tracks, Areas) */}
        {selectedTooltip && !showGuardNotice && (
          <div
            data-testid="map3d-feature-tooltip"
            className="absolute bottom-12 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-sm z-20 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-3 text-slate-100 flex items-start justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedTooltip.color }}
                />
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  {selectedTooltip.featureType === 'waypoint'
                    ? 'WAYPOINT 3D'
                    : selectedTooltip.featureType === 'area'
                    ? 'AREA POLIGON 3D'
                    : 'TRACK / RUTE 3D'}
                </span>
              </div>
              <div className="text-xs font-bold text-white truncate">
                {selectedTooltip.name}
              </div>
              {selectedTooltip.summaryText && (
                <div className="text-[11px] font-mono text-emerald-300 leading-snug">
                  {selectedTooltip.summaryText}
                </div>
              )}
            </div>
            <button
              type="button"
              data-testid="map3d-feature-tooltip-close-btn"
              aria-label="Tutup info fitur 3D"
              onClick={() => setSelectedTooltip(null)}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Live Diagnostic Badge (Bottom-Left, Solid High-Contrast Surface) */}
        {!showGuardNotice && (
          <div
            data-testid="map3d-diagnostic-badge"
            className="absolute bottom-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 shadow-lg flex items-center gap-2 text-[10.5px] font-mono text-slate-200 pointer-events-none"
          >
            <span
              className={
                hasDemError
                  ? 'text-rose-400 font-bold'
                  : liveCenterElevMeters !== null
                  ? 'text-emerald-400 font-bold'
                  : 'text-amber-300'
              }
            >
              {diagnosticElevText}
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300">
              Pitch {livePitchDeg}° · Z{liveZoomLevel.toFixed(1)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default Map3DModal;
