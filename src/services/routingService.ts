export type RoutingMode = 'trail' | 'road' | 'straight';

export interface RouteLatLng {
  lat: number;
  lng: number;
}

export interface RouteSegmentResult {
  points: Array<RouteLatLng>;
  usedMode: RoutingMode;
  isFallback: boolean;
  fallbackReason?: string;
}

export const BROUTER_BASE_URL = 'https://brouter.de/brouter';
export const DEFAULT_BROUTER_TIMEOUT_MS = 6000;
export const MAX_SNAP_ENDPOINT_DISTANCE_METERS = 150;

export const OFFLINE_FALLBACK_REASON = 'Offline — menggunakan Garis Lurus';
export const SNAP_NOT_FOUND_FALLBACK_REASON =
  'Jalur tidak ditemukan (<150m) — otomatis Garis Lurus';

export const BROUTER_PROFILE_BY_MODE: Record<'trail' | 'road', string> = {
  trail: 'hiking-beta',
  road: 'car-fast',
};

export interface RoutingRequestOptions {
  timeoutMs?: number;
  maxSnapDistanceMeters?: number;
  isOnline?: boolean;
  fetchFn?: typeof fetch;
  trailProfile?: 'hiking-beta' | 'trekking';
}

interface RoutingServiceTestEnv {
  isOnline: boolean | null;
  fetchFn: typeof fetch | null;
  timeoutMs: number | null;
}

const routingTestEnv: RoutingServiceTestEnv = {
  isOnline: null,
  fetchFn: null,
  timeoutMs: null,
};

/**
 * Configures test environment overrides for deterministic unit testing of `routingService.ts`
 * without making live external HTTP requests.
 */
export function configureRoutingServiceTestEnvironment(overrides: {
  isOnline?: boolean | null;
  fetchFn?: typeof fetch | null;
  timeoutMs?: number | null;
}): void {
  if (overrides.isOnline !== undefined) {
    routingTestEnv.isOnline = overrides.isOnline;
  }
  if (overrides.fetchFn !== undefined) {
    routingTestEnv.fetchFn = overrides.fetchFn;
  }
  if (overrides.timeoutMs !== undefined) {
    routingTestEnv.timeoutMs = overrides.timeoutMs;
  }
}

/**
 * Resolves current online status, honoring explicit options, test environment overrides,
 * and `navigator.onLine`.
 */
export function isRoutingNetworkOnline(explicitIsOnline?: boolean): boolean {
  if (typeof explicitIsOnline === 'boolean') {
    return explicitIsOnline;
  }
  if (typeof routingTestEnv.isOnline === 'boolean') {
    return routingTestEnv.isOnline;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

/**
 * Calculates the 2D Haversine distance in meters between two `{ lat, lng }` coordinates.
 */
export function calculateHaversineDistanceMeters(
  a: RouteLatLng,
  b: RouteLatLng
): number {
  const R = 6371000; // Earth mean radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return R * c;
}

/**
 * Builds the BRouter public API URL for a start/end pair and routing mode (`trail` or `road`).
 * Format:
 * `https://brouter.de/brouter?lonlats=${start.lng},${start.lat}|${end.lng},${end.lat}&profile=${profile}&alternativeidx=0&format=geojson`
 */
export function buildBRouterUrl(
  start: RouteLatLng,
  end: RouteLatLng,
  mode: 'trail' | 'road',
  trailProfileOverride?: 'hiking-beta' | 'trekking'
): string {
  const profile =
    mode === 'trail'
      ? trailProfileOverride || BROUTER_PROFILE_BY_MODE.trail
      : BROUTER_PROFILE_BY_MODE.road;
  return `${BROUTER_BASE_URL}?lonlats=${start.lng},${start.lat}|${end.lng},${end.lat}&profile=${profile}&alternativeidx=0&format=geojson`;
}

/**
 * Extracts an array of `{ lat, lng }` points from a BRouter GeoJSON response
 * (supports FeatureCollection, Feature, or direct LineString geometry).
 */
export function extractGeoJsonLineStringPoints(
  geoJson: unknown
): Array<RouteLatLng> {
  if (!geoJson || typeof geoJson !== 'object') {
    return [];
  }

  const obj = geoJson as Record<string, unknown>;
  let rawCoordinates: unknown = null;

  if (obj.type === 'FeatureCollection' && Array.isArray(obj.features) && obj.features.length > 0) {
    const firstFeature = obj.features[0] as Record<string, unknown> | undefined;
    const geom = firstFeature?.geometry as Record<string, unknown> | undefined;
    if (geom && geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      rawCoordinates = geom.coordinates;
    }
  } else if (obj.type === 'Feature' && obj.geometry && typeof obj.geometry === 'object') {
    const geom = obj.geometry as Record<string, unknown>;
    if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      rawCoordinates = geom.coordinates;
    }
  } else if (obj.type === 'LineString' && Array.isArray(obj.coordinates)) {
    rawCoordinates = obj.coordinates;
  }

  if (!Array.isArray(rawCoordinates)) {
    return [];
  }

  const points: Array<RouteLatLng> = [];
  for (const tuple of rawCoordinates) {
    if (Array.isArray(tuple) && tuple.length >= 2) {
      const lng = Number(tuple[0]);
      const lat = Number(tuple[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        points.push({ lat, lng });
      }
    }
  }

  return points;
}

/**
 * Validates whether a snapped route's first and last coordinates are both within
 * `maxDistanceMeters` (default 150 meters) of the requested `start` and `end` points.
 */
export function validateSnappedRouteEndpointProximity(
  start: RouteLatLng,
  end: RouteLatLng,
  snappedPoints: ReadonlyArray<RouteLatLng>,
  maxDistanceMeters: number = MAX_SNAP_ENDPOINT_DISTANCE_METERS
): {
  isValid: boolean;
  startOffsetMeters: number;
  endOffsetMeters: number;
} {
  if (!snappedPoints || snappedPoints.length < 2) {
    return {
      isValid: false,
      startOffsetMeters: Infinity,
      endOffsetMeters: Infinity,
    };
  }

  const firstPt = snappedPoints[0];
  const lastPt = snappedPoints[snappedPoints.length - 1];
  const startOffsetMeters = calculateHaversineDistanceMeters(start, firstPt);
  const endOffsetMeters = calculateHaversineDistanceMeters(end, lastPt);

  return {
    isValid:
      startOffsetMeters <= maxDistanceMeters &&
      endOffsetMeters <= maxDistanceMeters,
    startOffsetMeters,
    endOffsetMeters,
  };
}

/**
 * Computes a route segment between `start` and `end` using the specified `RoutingMode`:
 * - `'straight'`: Instant straight line `[start, end]` without network calls.
 * - `'trail'`: Online BRouter `hiking-beta` snap-to-trail with 6s timeout and 150m endpoint guard.
 * - `'road'`: Online BRouter `car-fast` snap-to-road with 6s timeout and 150m endpoint guard.
 *
 * Automatically falls back to Straight Line if offline, timed out, API error, or if
 * either snapped endpoint is >150m away from the clicked point.
 */
export async function getRouteSegment(
  start: RouteLatLng,
  end: RouteLatLng,
  mode: RoutingMode,
  options: RoutingRequestOptions = {}
): Promise<RouteSegmentResult> {
  const cleanStart: RouteLatLng = { lat: Number(start.lat), lng: Number(start.lng) };
  const cleanEnd: RouteLatLng = { lat: Number(end.lat), lng: Number(end.lng) };
  const isOnline = isRoutingNetworkOnline(options.isOnline);

  // Specification 2: Instant Straight Line & Offline Guard
  if (mode === 'straight' || !isOnline) {
    return {
      points: [cleanStart, cleanEnd],
      usedMode: 'straight',
      isFallback: mode !== 'straight',
      fallbackReason: !isOnline ? OFFLINE_FALLBACK_REASON : undefined,
    };
  }

  // Specification 3: Online Snap to Trail & Road via BRouter Public API with 6-second timeout
  const url = buildBRouterUrl(cleanStart, cleanEnd, mode, options.trailProfile);
  const timeoutMs =
    options.timeoutMs ?? routingTestEnv.timeoutMs ?? DEFAULT_BROUTER_TIMEOUT_MS;
  const maxSnapDistanceMeters =
    options.maxSnapDistanceMeters ?? MAX_SNAP_ENDPOINT_DISTANCE_METERS;
  const fetchImpl =
    options.fetchFn ??
    routingTestEnv.fetchFn ??
    (typeof fetch !== 'undefined' ? fetch : null);

  if (!fetchImpl) {
    return {
      points: [cleanStart, cleanEnd],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        points: [cleanStart, cleanEnd],
        usedMode: 'straight',
        isFallback: true,
        fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
      };
    }

    const geoJson = await response.json();
    const snappedPoints = extractGeoJsonLineStringPoints(geoJson);

    // Specification 4: 150-Meter Smart Auto-Fallback
    const proximity = validateSnappedRouteEndpointProximity(
      cleanStart,
      cleanEnd,
      snappedPoints,
      maxSnapDistanceMeters
    );

    if (!proximity.isValid) {
      return {
        points: [cleanStart, cleanEnd],
        usedMode: 'straight',
        isFallback: true,
        fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
      };
    }

    return {
      points: snappedPoints,
      usedMode: mode,
      isFallback: false,
    };
  } catch {
    return {
      points: [cleanStart, cleanEnd],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface RoutingModeOptionMeta {
  id: RoutingMode;
  emoji: string;
  label: string;
  sublabel: string;
  fullLabel: string;
  indonesianFullLabel: string;
}

export const ROUTING_MODE_OPTIONS: ReadonlyArray<RoutingModeOptionMeta> = [
  {
    id: 'trail',
    emoji: '🥾',
    label: 'Snap to Trail',
    sublabel: 'Jalur Setapak',
    fullLabel: '🥾 Snap to Trail',
    indonesianFullLabel: '🥾 Snap to Trail (Jalur Setapak)',
  },
  {
    id: 'road',
    emoji: '🚗',
    label: 'Snap to Road',
    sublabel: 'Jalan Raya',
    fullLabel: '🚗 Snap to Road',
    indonesianFullLabel: '🚗 Snap to Road (Jalan Raya)',
  },
  {
    id: 'straight',
    emoji: '📏',
    label: 'Garis Lurus',
    sublabel: 'Straight Line',
    fullLabel: '📏 Garis Lurus',
    indonesianFullLabel: '📏 Garis Lurus (Straight Line)',
  },
];

export function getRoutingModeOptionMeta(mode: RoutingMode): RoutingModeOptionMeta {
  return (
    ROUTING_MODE_OPTIONS.find((opt) => opt.id === mode) ?? ROUTING_MODE_OPTIONS[0]
  );
}

export function cycleRoutingMode(current: RoutingMode): RoutingMode {
  if (current === 'trail') return 'road';
  if (current === 'road') return 'straight';
  return 'trail';
}

export interface RouteBuilderAnchorPoint {
  id: string;
  lat: number;
  lng: number;
  easting: number;
  northing: number;
}

export interface RouteBuilderSegmentVertexCoord {
  lat: number;
  lng: number;
  easting: number;
  northing: number;
}

export interface RouteBuilderDraftSegment {
  id: string;
  segmentIndex: number;
  startAnchor: RouteBuilderAnchorPoint;
  endAnchor: RouteBuilderAnchorPoint;
  requestedMode: RoutingMode;
  usedMode: RoutingMode;
  isFallback: boolean;
  fallbackReason?: string;
  points: RouteBuilderSegmentVertexCoord[];
}

export interface RouteBuilderSegmentState {
  originAnchor: RouteBuilderAnchorPoint | null;
  segments: RouteBuilderDraftSegment[];
}

export const MIN_ROUTE_ANCHOR_SPACING_METERS = 5;
export const MIN_SEGMENT_LABEL_DISTANCE_METERS = 10;

export function calculateRouteBuilderAnchorDistanceMeters(
  a: { lat?: number; lng?: number; easting: number; northing: number },
  b: { lat?: number; lng?: number; easting: number; northing: number }
): number {
  if (
    typeof a.lat === 'number' &&
    Number.isFinite(a.lat) &&
    typeof a.lng === 'number' &&
    Number.isFinite(a.lng) &&
    typeof b.lat === 'number' &&
    Number.isFinite(b.lat) &&
    typeof b.lng === 'number' &&
    Number.isFinite(b.lng)
  ) {
    return calculateHaversineDistanceMeters(
      { lat: a.lat, lng: a.lng },
      { lat: b.lat, lng: b.lng }
    );
  }
  return Math.hypot(b.easting - a.easting, b.northing - a.northing);
}

/**
 * Returns true if the newly tapped candidate anchor is < 5m away from the previous anchor
 * (prevents mobile double-tap ghost points and micro-segments).
 */
export function shouldIgnoreMicroAnchorTap(
  previousAnchor: RouteBuilderAnchorPoint | null | undefined,
  candidateAnchor: RouteBuilderAnchorPoint,
  minSpacingMeters: number = MIN_ROUTE_ANCHOR_SPACING_METERS
): boolean {
  if (!previousAnchor) return false;
  return (
    calculateRouteBuilderAnchorDistanceMeters(previousAnchor, candidateAnchor) <
    minSpacingMeters
  );
}

/**
 * Removes near-duplicate intermediate vertices (< 0.5m) inside a single segment while
 * preserving the start and end anchor coordinates.
 */
export function deduplicateSegmentVertices(
  points: ReadonlyArray<RouteBuilderSegmentVertexCoord>,
  minStepMeters: number = 0.5
): RouteBuilderSegmentVertexCoord[] {
  if (points.length <= 2) return [...points];
  const cleaned: RouteBuilderSegmentVertexCoord[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = cleaned[cleaned.length - 1];
    const curr = points[i];
    if (calculateRouteBuilderAnchorDistanceMeters(prev, curr) >= minStepMeters) {
      cleaned.push(curr);
    }
  }
  cleaned.push(points[points.length - 1]);
  return cleaned;
}

export function createInitialRouteBuilderSegmentState(): RouteBuilderSegmentState {
  return {
    originAnchor: null,
    segments: [],
  };
}

export function getLastRouteBuilderAnchor(
  state: RouteBuilderSegmentState
): RouteBuilderAnchorPoint | null {
  if (state.segments.length > 0) {
    return state.segments[state.segments.length - 1].endAnchor;
  }
  return state.originAnchor;
}

export function appendSegmentToRouteBuilderState(
  state: RouteBuilderSegmentState,
  segment: RouteBuilderDraftSegment
): RouteBuilderSegmentState {
  const prevAnchor = getLastRouteBuilderAnchor(state) ?? segment.startAnchor;
  if (
    calculateRouteBuilderAnchorDistanceMeters(prevAnchor, segment.endAnchor) <
    MIN_ROUTE_ANCHOR_SPACING_METERS
  ) {
    return state;
  }
  const cleanedPoints = deduplicateSegmentVertices(segment.points);
  const originAnchor = state.originAnchor ?? segment.startAnchor;
  return {
    originAnchor,
    segments: [
      ...state.segments,
      {
        ...segment,
        points: cleanedPoints,
      },
    ],
  };
}

/**
 * Removes the entire last segment (all snapped points back to the previous anchor point)
 * when segments exist, or removes the initial origin anchor if no segments exist.
 */
export function undoRouteBuilderLastSegment(
  state: RouteBuilderSegmentState
): RouteBuilderSegmentState {
  if (state.segments.length > 0) {
    return {
      originAnchor: state.originAnchor,
      segments: state.segments.slice(0, -1),
    };
  }
  return {
    originAnchor: null,
    segments: [],
  };
}

/**
 * Returns true if at least one segment in the route builder was actually generated
 * using Snap to Trail (`usedMode === 'trail'` and not an offline/off-trail straight fallback).
 */
export function hasTrailGeneratedSegmentInRouteBuilder(
  segments: ReadonlyArray<RouteBuilderDraftSegment>
): boolean {
  return segments.some((seg) => seg.usedMode === 'trail' && !seg.isFallback);
}

export interface FlattenedRouteBuilderVertex {
  id: string;
  easting: number;
  northing: number;
  lat: number;
  lon: number;
  label?: string;
  segmentIndex: number;
  isSegmentNode: boolean;
  isAnchorNode: boolean;
  routingMode?: RoutingMode;
  isFallback?: boolean;
  fallbackReason?: string;
}

/**
 * Flattens `{ originAnchor, segments }` into a continuous sequence of route vertices
 * suitable for `draftRoutePoints`, `analyzeRouteTopography()`, and `computeDrawnRouteSlopeAnalysis()`.
 */
export function flattenRouteBuilderStateToVertices(
  state: RouteBuilderSegmentState
): FlattenedRouteBuilderVertex[] {
  if (!state.originAnchor) {
    return [];
  }

  if (state.segments.length === 0) {
    return [
      {
        id: state.originAnchor.id,
        easting: Math.round(state.originAnchor.easting * 10) / 10,
        northing: Math.round(state.originAnchor.northing * 10) / 10,
        lat: state.originAnchor.lat,
        lon: state.originAnchor.lng,
        segmentIndex: 0,
        isSegmentNode: true,
        isAnchorNode: true,
      },
    ];
  }

  const firstSeg = state.segments[0];
  const firstPt = firstSeg.points[0] ?? firstSeg.startAnchor;
  const vertices: FlattenedRouteBuilderVertex[] = [
    {
      id: `${firstSeg.id}-pt-0`,
      easting: Math.round(firstPt.easting * 10) / 10,
      northing: Math.round(firstPt.northing * 10) / 10,
      lat: firstPt.lat,
      lon: firstPt.lng,
      segmentIndex: firstSeg.segmentIndex,
      isSegmentNode: true,
      isAnchorNode: true,
      routingMode: firstSeg.usedMode,
      isFallback: firstSeg.isFallback,
      fallbackReason: firstSeg.fallbackReason,
    },
  ];

  for (let sIdx = 0; sIdx < state.segments.length; sIdx++) {
    const seg = state.segments[sIdx];
    const pts =
      seg.points.length >= 2
        ? seg.points
        : [seg.startAnchor, seg.endAnchor];

    for (let k = 1; k < pts.length; k++) {
      const pt = pts[k];
      const isEndAnchor = k === pts.length - 1;
      vertices.push({
        id: `${seg.id}-pt-${k}`,
        easting: Math.round(pt.easting * 10) / 10,
        northing: Math.round(pt.northing * 10) / 10,
        lat: pt.lat,
        lon: pt.lng,
        segmentIndex: seg.segmentIndex,
        isSegmentNode: true,
        isAnchorNode: isEndAnchor,
        routingMode: seg.usedMode,
        isFallback: seg.isFallback,
        fallbackReason: seg.fallbackReason,
      });
    }
  }

  return vertices;
}

export interface LogicalRouteAnchorNode<TVertex> {
  vertex: TVertex;
  vertexIndex: number;
  anchorIndex: number;
  isEndpoint: boolean;
}

export interface LogicalRouteAnchorSegment<TVertex> {
  logicalIndex: number;
  startVertexIndex: number;
  endVertexIndex: number;
  distance2DMeters: number;
  distance3DMeters: number;
  midStartVertex: TVertex;
  midEndVertex: TVertex;
  isFallback: boolean;
  routingMode: RoutingMode;
  shouldRenderLabel: boolean;
}

/**
 * Groups a flat array of route vertices (which may contain multiple intermediate snapped
 * BRouter trail/road vertices per user tap) into logical user-anchor nodes and logical
 * user segments for rendering clean inline 3D segment distance labels and bullseye/dot nodes.
 * Automatically suppresses labels on any segment < 10 meters (`MIN_SEGMENT_LABEL_DISTANCE_METERS`).
 */
export function computeLogicalRouteAnchorSegments<
  TVertex extends {
    easting: number;
    northing: number;
    lat?: number;
    lon?: number;
    isAnchorNode?: boolean;
    isFallback?: boolean;
    routingMode?: RoutingMode;
  }
>(
  vertices: ReadonlyArray<TVertex>,
  ratio3D: number = 1,
  options: { minLabelDistanceMeters?: number } = {}
): {
  anchorNodes: Array<LogicalRouteAnchorNode<TVertex>>;
  logicalSegments: Array<LogicalRouteAnchorSegment<TVertex>>;
} {
  if (!vertices || vertices.length === 0) {
    return { anchorNodes: [], logicalSegments: [] };
  }

  const safeRatio3D = Number.isFinite(ratio3D) && ratio3D > 0 ? ratio3D : 1;
  const minLabelDist =
    options.minLabelDistanceMeters ?? MIN_SEGMENT_LABEL_DISTANCE_METERS;
  const anchorIndices: number[] = [];

  for (let i = 0; i < vertices.length; i++) {
    const isFirstOrLast = i === 0 || i === vertices.length - 1;
    if (isFirstOrLast || vertices[i].isAnchorNode !== false) {
      anchorIndices.push(i);
    }
  }

  const anchorNodes: Array<LogicalRouteAnchorNode<TVertex>> = anchorIndices.map(
    (vertexIndex, anchorIndex) => ({
      vertex: vertices[vertexIndex],
      vertexIndex,
      anchorIndex,
      isEndpoint: anchorIndex === 0 || anchorIndex === anchorIndices.length - 1,
    })
  );

  const logicalSegments: Array<LogicalRouteAnchorSegment<TVertex>> = [];

  for (let a = 0; a < anchorIndices.length - 1; a++) {
    const startIdx = anchorIndices[a];
    const endIdx = anchorIndices[a + 1];
    let segDist2D = 0;
    const edgeLengths: number[] = [];

    for (let k = startIdx; k < endIdx; k++) {
      const v1 = vertices[k];
      const v2 = vertices[k + 1];
      let d = Math.hypot(v2.easting - v1.easting, v2.northing - v1.northing);
      if (
        (!Number.isFinite(d) || d === 0) &&
        typeof v1.lat === 'number' &&
        typeof v1.lon === 'number' &&
        typeof v2.lat === 'number' &&
        typeof v2.lon === 'number'
      ) {
        d = calculateHaversineDistanceMeters(
          { lat: v1.lat, lng: v1.lon },
          { lat: v2.lat, lng: v2.lon }
        );
      }
      edgeLengths.push(d);
      segDist2D += d;
    }

    // Find the middle sub-edge along the polyline of this logical segment
    const halfDist = segDist2D / 2;
    let accum = 0;
    let midEdgeOffset = Math.floor((endIdx - startIdx - 1) / 2);
    for (let eIdx = 0; eIdx < edgeLengths.length; eIdx++) {
      const nextAccum = accum + edgeLengths[eIdx];
      if (nextAccum >= halfDist) {
        midEdgeOffset = eIdx;
        break;
      }
      accum = nextAccum;
    }

    const midK = Math.min(endIdx - 1, Math.max(startIdx, startIdx + midEdgeOffset));
    const endVertex = vertices[endIdx];
    const distance3DMeters = segDist2D * safeRatio3D;

    logicalSegments.push({
      logicalIndex: a,
      startVertexIndex: startIdx,
      endVertexIndex: endIdx,
      distance2DMeters: segDist2D,
      distance3DMeters,
      midStartVertex: vertices[midK],
      midEndVertex: vertices[midK + 1] ?? endVertex,
      isFallback: Boolean(endVertex.isFallback),
      routingMode: endVertex.routingMode ?? 'trail',
      shouldRenderLabel:
        segDist2D >= minLabelDist && distance3DMeters >= minLabelDist,
    });
  }

  return { anchorNodes, logicalSegments };
}

export type NavigateToRoutingMode = 'trail' | 'road' | 'straight' | 'safe_path';

export interface NavToModeOptionMeta {
  id: NavigateToRoutingMode;
  emoji: string;
  shortLabel: string;
  label: string;
  sublabel: string;
  fullLabel: string;
}

export const NAV_TO_MODE_OPTIONS: ReadonlyArray<NavToModeOptionMeta> = [
  {
    id: 'trail',
    emoji: '🥾',
    shortLabel: 'Trail',
    label: 'Snap to Trail',
    sublabel: 'Jalur Setapak',
    fullLabel: '🥾 Snap to Trail',
  },
  {
    id: 'road',
    emoji: '🚗',
    shortLabel: 'Road',
    label: 'Snap to Road',
    sublabel: 'Jalan Raya',
    fullLabel: '🚗 Snap to Road',
  },
  {
    id: 'straight',
    emoji: '📏',
    shortLabel: 'Garis Lurus',
    label: 'Garis Lurus',
    sublabel: 'Direct',
    fullLabel: '📏 Garis Lurus',
  },
  {
    id: 'safe_path',
    emoji: '🛡️',
    shortLabel: 'Safe Path',
    label: 'Safe Path',
    sublabel: 'A* Lereng Aman',
    fullLabel: '🛡️ Safe Path',
  },
];

export function getNavToModeOptionMeta(mode: NavigateToRoutingMode): NavToModeOptionMeta {
  return NAV_TO_MODE_OPTIONS.find((opt) => opt.id === mode) ?? NAV_TO_MODE_OPTIONS[2];
}

export type NavToOneShotTriggerReason =
  | 'target_selected'
  | 'mode_changed'
  | 'manual_recalculate';

export interface NavToOneShotRouteState {
  targetId: string | null;
  requestedMode: RoutingMode;
  result: RouteSegmentResult | null;
  lastOrigin: RouteLatLng | null;
  lastTriggerReason: NavToOneShotTriggerReason | null;
  apiRequestCount: number;
  gpsTickIgnoredCount: number;
}

/**
 * Pure one-shot Navigate To routing controller that enforces strict rate-limit protection:
 * `getRouteSegment` is ONLY invoked on:
 *   1. `selectTarget()` (initial navTarget selection),
 *   2. `changeMode()` (user switches routing mode), or
 *   3. `recalculate()` (user manually taps `↻ Hitung Ulang`).
 *
 * `onGpsPositionUpdate()` ONLY updates the cached latest GPS origin in memory and
 * NEVER calls `getRouteSegment` (zero API calls on watchPosition ticks).
 */
export function createNavToOneShotRouterController(
  options: {
    routeSegmentFn?: typeof getRouteSegment;
    requestOptions?: RoutingRequestOptions;
  } = {}
) {
  const routeSegmentImpl = options.routeSegmentFn ?? getRouteSegment;
  let currentOrigin: RouteLatLng | null = null;
  let currentTarget: (RouteLatLng & { id: string }) | null = null;
  let currentMode: RoutingMode = 'straight';
  let lastResult: RouteSegmentResult | null = null;
  let lastTriggerReason: NavToOneShotTriggerReason | null = null;
  let apiRequestCount = 0;
  let gpsTickIgnoredCount = 0;

  const runOneShot = async (
    reason: NavToOneShotTriggerReason
  ): Promise<RouteSegmentResult | null> => {
    if (!currentOrigin || !currentTarget) {
      lastResult = null;
      return null;
    }
    lastTriggerReason = reason;
    apiRequestCount += 1;
    const res = await routeSegmentImpl(
      { lat: currentOrigin.lat, lng: currentOrigin.lng },
      { lat: currentTarget.lat, lng: currentTarget.lng },
      currentMode,
      options.requestOptions
    );
    lastResult = res;
    return res;
  };

  return {
    /** Updates latest GPS position from watchPosition — NEVER triggers routing API */
    onGpsPositionUpdate(pos: RouteLatLng): void {
      currentOrigin = { lat: pos.lat, lng: pos.lng };
      gpsTickIgnoredCount += 1;
    },

    /** Trigger (a): User initially selects a navTarget -> calls getRouteSegment ONCE */
    async selectTarget(
      target: RouteLatLng & { id: string },
      origin: RouteLatLng,
      mode: RoutingMode
    ): Promise<RouteSegmentResult | null> {
      currentTarget = { id: target.id, lat: target.lat, lng: target.lng };
      currentOrigin = { lat: origin.lat, lng: origin.lng };
      currentMode = mode;
      return runOneShot('target_selected');
    },

    /** Trigger (b): User switches routing mode -> calls getRouteSegment ONCE */
    async changeMode(
      nextMode: RoutingMode,
      originOverride?: RouteLatLng
    ): Promise<RouteSegmentResult | null> {
      currentMode = nextMode;
      if (originOverride) {
        currentOrigin = { lat: originOverride.lat, lng: originOverride.lng };
      }
      return runOneShot('mode_changed');
    },

    /** Trigger (c): User manually taps "↻ Hitung Ulang" -> calls getRouteSegment ONCE with latest GPS pos */
    async recalculate(originOverride?: RouteLatLng): Promise<RouteSegmentResult | null> {
      if (originOverride) {
        currentOrigin = { lat: originOverride.lat, lng: originOverride.lng };
      }
      return runOneShot('manual_recalculate');
    },

    clearTarget(): void {
      currentTarget = null;
      lastResult = null;
    },

    getState(): NavToOneShotRouteState {
      return {
        targetId: currentTarget?.id ?? null,
        requestedMode: currentMode,
        result: lastResult,
        lastOrigin: currentOrigin ? { ...currentOrigin } : null,
        lastTriggerReason,
        apiRequestCount,
        gpsTickIgnoredCount,
      };
    },
  };
}

export interface SnappedNavGuideTurnPoint {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number | null;
  distanceFromStartMeters: number;
  turnAngleDeg: number;
  isFinalTarget: boolean;
}

/**
 * Extracts compact intermediate turn/guide waypoints along a snapped trail/road polyline
 * so the live Navigate To HUD directional arrow and distance readout smoothly guide the
 * user along bends and auto-advance toward the final target without re-querying BRouter.
 */
export function buildSnappedNavTurnPoints(
  points: ReadonlyArray<RouteLatLng>,
  options: { minSpacingMeters?: number; minTurnAngleDeg?: number } = {}
): SnappedNavGuideTurnPoint[] {
  if (!points || points.length < 2) {
    return [];
  }

  const minSpacingMeters = options.minSpacingMeters ?? 45;
  const minTurnAngleDeg = options.minTurnAngleDeg ?? 25;
  const result: SnappedNavGuideTurnPoint[] = [];

  let cumulativeDist = 0;
  let lastKeptDist = 0;
  let turnIdx = 0;

  const bearingDeg = (a: RouteLatLng, b: RouteLatLng): number => {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const dLng = toRad(b.lng - a.lng);
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x =
      Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  };

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    cumulativeDist += calculateHaversineDistanceMeters(prev, curr);

    const isFinal = i === points.length - 1;
    if (isFinal) {
      result.push({
        index: turnIdx++,
        lat: curr.lat,
        lng: curr.lng,
        elevationMeters: null,
        distanceFromStartMeters: Number(cumulativeDist.toFixed(1)),
        turnAngleDeg: 0,
        isFinalTarget: true,
      });
      break;
    }

    const next = points[i + 1];
    const b1 = bearingDeg(prev, curr);
    const b2 = bearingDeg(curr, next);
    let delta = Math.abs(b2 - b1);
    if (delta > 180) delta = 360 - delta;

    if (delta >= minTurnAngleDeg && cumulativeDist - lastKeptDist >= minSpacingMeters) {
      result.push({
        index: turnIdx++,
        lat: curr.lat,
        lng: curr.lng,
        elevationMeters: null,
        distanceFromStartMeters: Number(cumulativeDist.toFixed(1)),
        turnAngleDeg: Number(delta.toFixed(1)),
        isFinalTarget: false,
      });
      lastKeptDist = cumulativeDist;
    }
  }

  return result;
}


