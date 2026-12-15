import {
  MapWaypoint,
  TacticalRoute,
  RouteVertex,
  DrawnRouteSlopeSegment,
  DrawnRouteSlopeSeverity,
} from '../types/map';

export type TracklogRecordingState = 'IDLE' | 'RECORDING' | 'PAUSED';

export const TRACKLOG_MAX_ACCURACY_METERS = 15;
export const TRACKLOG_MIN_DISTANCE_METERS = 5;

export const QUICK_WAYPOINT_PRESET_CHIPS = [
  'Simpang',
  'Sumber Air',
  'Camp / Bivak',
  'Pos',
  'Puncak',
  'Bahaya',
] as const;

export type QuickWaypointPresetChip = (typeof QUICK_WAYPOINT_PRESET_CHIPS)[number];

export interface RecordedTrackPoint {
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  timestamp: number;
  isoTime: string;
  utmEasting: number;
  utmNorthing: number;
  distanceFromPrevMeters: number;
  cumulativeDistanceMeters: number;
}

export interface RecordedSessionWaypoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: number;
  isoTime: string;
  note: string;
  presetChip?: string;
  category: MapWaypoint['category'];
  utmEasting: number;
  utmNorthing: number;
}

export interface QuickWaypointSnapshot {
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: number;
  isoTime: string;
  utmEasting: number;
  utmNorthing: number;
}

export interface TracklogSessionSnapshot {
  sessionId: string;
  state: TracklogRecordingState;
  startedAt: number | null;
  accumulatedElapsedMs: number;
  lastResumedAt: number | null;
  points: RecordedTrackPoint[];
  waypoints: RecordedSessionWaypoint[];
  totalDistanceMeters: number;
  lastAccuracyMeters: number | null;
  currentElevationMeters: number | null;
}

export interface AntiSpiderwebEvaluation {
  accepted: boolean;
  reason:
    | 'accepted_first_point'
    | 'accepted_movement'
    | 'rejected_low_accuracy'
    | 'rejected_min_time'
    | 'rejected_min_distance'
    | 'rejected_invalid_coords';
  distanceFromLastMeters: number;
  elapsedTimeMs: number;
  accuracyMeters: number;
}

const TRACKLOG_IDB_NAME = 'landnav_tracklog_db_v1';
const TRACKLOG_IDB_STORE = 'active_session';
const TRACKLOG_IDB_KEY = 'current_tracklog_session';
export const TRACKLOG_LOCALSTORAGE_KEY = 'landnav_active_tracklog_session_v1';

/**
 * Pure Haversine distance in meters between two WGS84 coordinates.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth mean radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return R * c;
}

export interface TrackPointFilterOptions {
  maxAccuracyMeters?: number;
  minDistanceMeters?: number;
  minTimeMs?: number;
  /**
   * When true, the very first GPS fix is accepted even if `accuracy > maxAccuracyMeters`
   * so recording starts immediately while subsequent fixes enforce `accuracy <= maxAccuracyMeters`.
   */
  allowFirstFixAnyAccuracy?: boolean;
}

/**
 * Strict Anti-Spiderweb & Battery-Saving Interval point filter for field tracklog recording:
 * - Rejects invalid/non-finite coordinates.
 * - For subsequent points, enforces:
 *   1. `accuracy <= maxAccuracyMeters` (default 15m legacy, or 40m with smart recording profile)
 *   2. `elapsedTime >= minTimeMs` (when `minTimeMs > 0` and timestamps are provided)
 *   3. `haversineDistance(lastPoint, currentPoint) >= minDistanceMeters`
 * - First point is accepted to anchor the track start (with optional `allowFirstFixAnyAccuracy`).
 */
export function evaluateTrackPointFilter(
  candidate: {
    lat: number;
    lng: number;
    accuracy: number;
    timestamp?: number;
  },
  lastRecordedPoint: { lat: number; lng: number; timestamp?: number } | null | undefined,
  options: TrackPointFilterOptions = {}
): AntiSpiderwebEvaluation {
  const maxAccuracy = options.maxAccuracyMeters ?? TRACKLOG_MAX_ACCURACY_METERS;
  const minDistance = options.minDistanceMeters ?? TRACKLOG_MIN_DISTANCE_METERS;
  const minTimeMs = options.minTimeMs ?? 0;
  const allowFirstFixAnyAccuracy = Boolean(options.allowFirstFixAnyAccuracy);

  if (
    !Number.isFinite(candidate.lat) ||
    !Number.isFinite(candidate.lng) ||
    !Number.isFinite(candidate.accuracy) ||
    candidate.accuracy < 0
  ) {
    return {
      accepted: false,
      reason: 'rejected_invalid_coords',
      distanceFromLastMeters: 0,
      elapsedTimeMs: 0,
      accuracyMeters: candidate.accuracy,
    };
  }

  if (!lastRecordedPoint) {
    if (!allowFirstFixAnyAccuracy && candidate.accuracy > maxAccuracy) {
      return {
        accepted: false,
        reason: 'rejected_low_accuracy',
        distanceFromLastMeters: 0,
        elapsedTimeMs: 0,
        accuracyMeters: candidate.accuracy,
      };
    }
    return {
      accepted: true,
      reason: 'accepted_first_point',
      distanceFromLastMeters: 0,
      elapsedTimeMs: 0,
      accuracyMeters: candidate.accuracy,
    };
  }

  const elapsedTimeMs =
    typeof candidate.timestamp === 'number' &&
    Number.isFinite(candidate.timestamp) &&
    typeof lastRecordedPoint.timestamp === 'number' &&
    Number.isFinite(lastRecordedPoint.timestamp)
      ? Math.max(0, candidate.timestamp - lastRecordedPoint.timestamp)
      : Number.POSITIVE_INFINITY;

  const distanceFromLastMeters = calculateHaversineDistanceMeters(
    lastRecordedPoint.lat,
    lastRecordedPoint.lng,
    candidate.lat,
    candidate.lng
  );

  if (candidate.accuracy > maxAccuracy) {
    return {
      accepted: false,
      reason: 'rejected_low_accuracy',
      distanceFromLastMeters,
      elapsedTimeMs: Number.isFinite(elapsedTimeMs) ? elapsedTimeMs : 0,
      accuracyMeters: candidate.accuracy,
    };
  }

  if (minTimeMs > 0 && elapsedTimeMs < minTimeMs) {
    return {
      accepted: false,
      reason: 'rejected_min_time',
      distanceFromLastMeters,
      elapsedTimeMs,
      accuracyMeters: candidate.accuracy,
    };
  }

  if (distanceFromLastMeters < minDistance) {
    return {
      accepted: false,
      reason: 'rejected_min_distance',
      distanceFromLastMeters,
      elapsedTimeMs: Number.isFinite(elapsedTimeMs) ? elapsedTimeMs : 0,
      accuracyMeters: candidate.accuracy,
    };
  }

  return {
    accepted: true,
    reason: 'accepted_movement',
    distanceFromLastMeters,
    elapsedTimeMs: Number.isFinite(elapsedTimeMs) ? elapsedTimeMs : 0,
    accuracyMeters: candidate.accuracy,
  };
}

/**
 * Convenience boolean wrapper for `evaluateTrackPointFilter`.
 */
export function shouldRecordTrackPoint(
  candidate: { lat: number; lng: number; accuracy: number; timestamp?: number },
  lastRecordedPoint: { lat: number; lng: number; timestamp?: number } | null | undefined,
  options?: TrackPointFilterOptions
): boolean {
  return evaluateTrackPointFilter(candidate, lastRecordedPoint, options).accepted;
}

/**
 * Creates a clean initial IDLE tracklog session snapshot.
 */
export function createInitialTracklogSession(sessionId?: string): TracklogSessionSnapshot {
  return {
    sessionId: sessionId || `trk_${Date.now()}`,
    state: 'IDLE',
    startedAt: null,
    accumulatedElapsedMs: 0,
    lastResumedAt: null,
    points: [],
    waypoints: [],
    totalDistanceMeters: 0,
    lastAccuracyMeters: null,
    currentElevationMeters: null,
  };
}

/**
 * Computes live elapsed duration in milliseconds for the tracklog session.
 */
export function getTracklogElapsedMs(
  session: Pick<TracklogSessionSnapshot, 'state' | 'accumulatedElapsedMs' | 'lastResumedAt'>,
  nowMs: number = Date.now()
): number {
  if (session.state === 'RECORDING' && session.lastResumedAt !== null) {
    return Math.max(0, session.accumulatedElapsedMs + Math.max(0, nowMs - session.lastResumedAt));
  }
  return Math.max(0, session.accumulatedElapsedMs);
}

/**
 * Formats elapsed milliseconds into HH:MM:SS for the Compact Floating Recorder HUD.
 */
export function formatTracklogDurationHMS(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats default track name when user clicks "Selesai" (Stop & Save):
 * `Track_YYYY-MM-DD_HHmm`
 */
export function formatDefaultTracklogName(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `Track_${yyyy}-${mm}-${dd}_${hh}${min}`;
}

/**
 * Formats the auto-filled default Quick Waypoint name: `WP-01`, `WP-02`, ...
 */
export function formatNextQuickWaypointDefaultName(existingWaypointsCount: number): string {
  const nextIndex = Math.max(1, existingWaypointsCount + 1);
  return `WP-${String(nextIndex).padStart(2, '0')}`;
}

/**
 * Maps a Quick Waypoint Preset Chip to a tactical waypoint category and auto-incremented label
 * (e.g. clicking 'Sumber Air' sets 'Sumber Air 1', then 'Sumber Air 2' if 'Sumber Air 1' already exists).
 */
export function resolveQuickWaypointPresetName(
  chip: string,
  existingWaypoints: Array<{ name: string; presetChip?: string }> = []
): { name: string; category: MapWaypoint['category'] } {
  const normalizedChip = chip.trim();
  let category: MapWaypoint['category'] = 'post';

  switch (normalizedChip) {
    case 'Sumber Air':
      category = 'waterfall';
      break;
    case 'Camp / Bivak':
      category = 'camp';
      break;
    case 'Puncak':
      category = 'summit';
      break;
    case 'Bahaya':
      category = 'post';
      break;
    case 'Simpang':
    case 'Pos':
    default:
      category = 'post';
      break;
  }

  const escapedChip = normalizedChip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefixRegex = new RegExp(`^${escapedChip}(?:\\s+(\\d+))?$`, 'i');

  let maxIndex = 0;
  for (const wp of existingWaypoints) {
    if (wp.presetChip && wp.presetChip.toLowerCase() === normalizedChip.toLowerCase()) {
      maxIndex += 1;
    } else if (wp.name) {
      const match = wp.name.trim().match(prefixRegex);
      if (match) {
        const parsedNum = match[1] ? parseInt(match[1], 10) : 1;
        if (Number.isFinite(parsedNum) && parsedNum >= maxIndex) {
          maxIndex = parsedNum;
        }
      }
    }
  }

  const nextNum = maxIndex + 1;
  return {
    name: `${normalizedChip} ${nextNum}`,
    category,
  };
}

/**
 * Pure state transition helper for the Tracklog state machine (`IDLE` | `RECORDING` | `PAUSED`).
 */
export function transitionTracklogState(
  session: TracklogSessionSnapshot,
  action: 'START_OR_RESUME' | 'PAUSE' | 'STOP_AND_RESET',
  nowMs: number = Date.now()
): TracklogSessionSnapshot {
  if (action === 'START_OR_RESUME') {
    if (session.state === 'RECORDING') return session;
    const isFreshStart = session.state === 'IDLE';
    return {
      ...session,
      sessionId: isFreshStart ? `trk_${nowMs}` : session.sessionId,
      state: 'RECORDING',
      startedAt: isFreshStart ? nowMs : session.startedAt ?? nowMs,
      accumulatedElapsedMs: isFreshStart ? 0 : session.accumulatedElapsedMs,
      lastResumedAt: nowMs,
      points: isFreshStart ? [] : session.points,
      waypoints: isFreshStart ? [] : session.waypoints,
      totalDistanceMeters: isFreshStart ? 0 : session.totalDistanceMeters,
    };
  }

  if (action === 'PAUSE') {
    if (session.state !== 'RECORDING') return session;
    const additionalMs = session.lastResumedAt !== null ? Math.max(0, nowMs - session.lastResumedAt) : 0;
    return {
      ...session,
      state: 'PAUSED',
      accumulatedElapsedMs: session.accumulatedElapsedMs + additionalMs,
      lastResumedAt: null,
    };
  }

  // STOP_AND_RESET
  return createInitialTracklogSession(`trk_${nowMs}`);
}

/**
 * Appends a raw GNSS position fix to the active tracklog session if and only if
 * the session is `RECORDING` and the point passes the Anti-Spiderweb filter
 * (`accuracy <= 15m` AND `distance >= 5m` from last recorded point).
 * Always updates live telemetry (`lastAccuracyMeters`, `currentElevationMeters`).
 */
export function processIncomingTracklogFix(
  session: TracklogSessionSnapshot,
  fix: {
    lat: number;
    lng: number;
    altitude: number | null;
    accuracy: number;
    timestamp?: number;
    utmEasting?: number;
    utmNorthing?: number;
  },
  filterOptions?: TrackPointFilterOptions
): {
  session: TracklogSessionSnapshot;
  evaluation: AntiSpiderwebEvaluation;
  recordedPoint: RecordedTrackPoint | null;
} {
  const ts = fix.timestamp ?? Date.now();
  const lastPoint = session.points.length > 0 ? session.points[session.points.length - 1] : null;
  const evaluation = evaluateTrackPointFilter(
    { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, timestamp: ts },
    lastPoint,
    filterOptions
  );

  const updatedTelemetrySession: TracklogSessionSnapshot = {
    ...session,
    lastAccuracyMeters: Number.isFinite(fix.accuracy) ? fix.accuracy : session.lastAccuracyMeters,
    currentElevationMeters:
      fix.altitude !== null && Number.isFinite(fix.altitude)
        ? fix.altitude
        : session.currentElevationMeters,
  };

  if (session.state !== 'RECORDING' || !evaluation.accepted) {
    return {
      session: updatedTelemetrySession,
      evaluation,
      recordedPoint: null,
    };
  }

  const newTotalDistance = session.totalDistanceMeters + evaluation.distanceFromLastMeters;
  const recordedPoint: RecordedTrackPoint = {
    lat: fix.lat,
    lng: fix.lng,
    altitude: fix.altitude !== null && Number.isFinite(fix.altitude) ? fix.altitude : null,
    accuracy: fix.accuracy,
    timestamp: ts,
    isoTime: new Date(ts).toISOString(),
    utmEasting: fix.utmEasting ?? 0,
    utmNorthing: fix.utmNorthing ?? 0,
    distanceFromPrevMeters: evaluation.distanceFromLastMeters,
    cumulativeDistanceMeters: newTotalDistance,
  };

  return {
    session: {
      ...updatedTelemetrySession,
      points: [...session.points, recordedPoint],
      totalDistanceMeters: newTotalDistance,
    },
    evaluation,
    recordedPoint,
  };
}

/**
 * Escapes XML special characters for valid GPX 1.1 generation.
 */
export function escapeGpxXml(unsafe: string): string {
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a unified, standards-compliant GPX 1.1 XML string containing:
 * 1. All `<wpt>` tags recorded during the session (with `<ele>`, `<time>`, `<name>`, `<desc>`, `<type>`)
 * 2. The full `<trk><name>...</name><trkseg><trkpt ...>...</trkpt></trkseg></trk>`
 */
export function generateUnifiedTracklogGpx11Xml(params: {
  trackName: string;
  points: RecordedTrackPoint[];
  waypoints: RecordedSessionWaypoint[];
  exportedAt?: Date;
  creator?: string;
}): string {
  const exportedAt = params.exportedAt ?? new Date();
  const creator = params.creator ?? 'LANDNAV LAB Field Tracklog Recorder';
  const safeTrackName = escapeGpxXml(params.trackName.trim() || formatDefaultTracklogName(exportedAt));

  const wptXmlBlocks = params.waypoints
    .map((wp) => {
      const lat = wp.lat.toFixed(7);
      const lon = wp.lng.toFixed(7);
      const lines: string[] = [`  <wpt lat="${lat}" lon="${lon}">`];
      if (wp.altitude !== null && Number.isFinite(wp.altitude)) {
        lines.push(`    <ele>${wp.altitude.toFixed(1)}</ele>`);
      }
      if (wp.isoTime) {
        lines.push(`    <time>${escapeGpxXml(wp.isoTime)}</time>`);
      }
      lines.push(`    <name>${escapeGpxXml(wp.name || 'WP')}</name>`);
      if (wp.note && wp.note.trim().length > 0) {
        lines.push(`    <desc>${escapeGpxXml(wp.note.trim())}</desc>`);
      }
      if (wp.category) {
        lines.push(`    <type>${escapeGpxXml(wp.category)}</type>`);
      }
      lines.push(`  </wpt>`);
      return lines.join('\n');
    })
    .join('\n');

  const trkptXmlBlocks = params.points
    .map((pt) => {
      const lat = pt.lat.toFixed(7);
      const lon = pt.lng.toFixed(7);
      const lines: string[] = [`      <trkpt lat="${lat}" lon="${lon}">`];
      if (pt.altitude !== null && Number.isFinite(pt.altitude)) {
        lines.push(`        <ele>${pt.altitude.toFixed(1)}</ele>`);
      }
      if (pt.isoTime) {
        lines.push(`        <time>${escapeGpxXml(pt.isoTime)}</time>`);
      }
      lines.push(`      </trkpt>`);
      return lines.join('\n');
    })
    .join('\n');

  const xmlParts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<gpx version="1.1" creator="${escapeGpxXml(creator)}" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">`,
    `  <metadata>`,
    `    <name>${safeTrackName}</name>`,
    `    <time>${exportedAt.toISOString()}</time>`,
    `  </metadata>`,
  ];

  if (wptXmlBlocks.length > 0) {
    xmlParts.push(wptXmlBlocks);
  }

  xmlParts.push(
    `  <trk>`,
    `    <name>${safeTrackName}</name>`,
    `    <type>Tracklog</type>`,
    `    <trkseg>`
  );

  if (trkptXmlBlocks.length > 0) {
    xmlParts.push(trkptXmlBlocks);
  }

  xmlParts.push(`    </trkseg>`, `  </trk>`, `</gpx>`);

  return xmlParts.join('\n');
}

export const TRACKLOG_GAIA_SOLID_RED_HEX = '#EF4444';
export const TRACKLOG_POLYLINE_WEIGHT = 4;

/**
 * Identifies whether a TacticalRoute represents a recorded or imported GPS Tracklog
 * (rather than a manually tapped Route Builder route).
 * Tracklogs render as a crisp, continuous, smooth polyline (`weight: 4`, `lineCap: 'round'`, `lineJoin: 'round'`)
 * without intermediate vertex dots or inline segment distance labels.
 */
export function isTracklogRoute(
  route: Pick<TacticalRoute, 'lineType' | 'id' | 'name'> | null | undefined
): boolean {
  if (!route) return false;
  if (route.lineType === 'tracklog' || route.lineType === 'track') {
    return true;
  }
  const id = String(route.id || '').toLowerCase();
  if (
    id.startsWith('trk-') ||
    id.startsWith('gpx-trk-') ||
    id.startsWith('kml-trk-') ||
    id.startsWith('tracklog-')
  ) {
    return true;
  }
  return false;
}

/**
 * Identifies whether a TacticalRoute originates from an imported GPX file
 * (`<trk>` or `<rte>`) or a recorded GPS Tracklog, so it is governed cleanly by
 * Layer Manager's `Tracklog & Rute GPX` (`showGpxLayer`) toggle.
 */
export function isGpxTrackOrRoute(
  route: Pick<TacticalRoute, 'id' | 'lineType' | 'name' | 'description'> | null | undefined
): boolean {
  if (!route) return false;
  if (isTracklogRoute(route)) return true;
  const id = String(route.id || '').toLowerCase();
  if (
    id.startsWith('route-gpx-') ||
    id.startsWith('trk-gpx-') ||
    id.startsWith('gpx-') ||
    id.includes('-gpx-')
  ) {
    return true;
  }
  const desc = String(route.description || '');
  if (/\bgpx\b/i.test(desc)) {
    return true;
  }
  return false;
}

export function isGpxKmlFeature(
  feat: { id?: string; description?: string } | null | undefined
): boolean {
  if (!feat) return false;
  const id = String(feat.id || '').toLowerCase();
  return id.startsWith('gpx-') || id.includes('-gpx-');
}

export function shouldRenderRouteForLayers(
  route: Pick<TacticalRoute, 'id' | 'lineType' | 'name' | 'description' | 'visible' | 'points'>,
  layers: { showKmlVectors?: boolean; showGpxLayer?: boolean }
): boolean {
  if (!route || route.visible === false || !Array.isArray(route.points) || route.points.length < 2) {
    return false;
  }
  if (isGpxTrackOrRoute(route)) {
    return layers.showGpxLayer !== false;
  }
  return Boolean(layers.showKmlVectors);
}

export function shouldRenderAreaForLayers(
  area: { id?: string; visible?: boolean; points?: unknown[]; description?: string },
  layers: { showKmlVectors?: boolean; showGpxLayer?: boolean }
): boolean {
  if (!area || area.visible === false || !Array.isArray(area.points) || area.points.length < 3) {
    return false;
  }
  const id = String(area.id || '').toLowerCase();
  if (id.startsWith('area-gpx-') || id.includes('-gpx-')) {
    return layers.showGpxLayer !== false;
  }
  return Boolean(layers.showKmlVectors);
}

export function shouldRenderKmlFeatureForLayers(
  feat: { id?: string; type?: string; description?: string },
  layers: { showWaypoints?: boolean; showKmlVectors?: boolean; showGpxLayer?: boolean }
): boolean {
  if (!feat) return false;
  if (feat.type === 'Point') {
    return Boolean(layers.showWaypoints);
  }
  if (isGpxKmlFeature(feat)) {
    return layers.showGpxLayer !== false;
  }
  return Boolean(layers.showKmlVectors);
}

/**
 * Converts a finished tracklog session into an active `TacticalRoute` (with `lineType: 'tracklog'`)
 * so it remains visible in LANDNAV LAB's active layer & GPX manager after saving.
 */
export function convertTracklogSessionToTacticalRoute(params: {
  trackName: string;
  points: RecordedTrackPoint[];
  totalDistanceMeters?: number;
  sessionId?: string;
}): TacticalRoute {
  const totalPts = params.points.length;
  const points: RouteVertex[] = params.points.map((pt, idx) => ({
    id: `trk_v_${idx}_${pt.timestamp}`,
    easting: pt.utmEasting,
    northing: pt.utmNorthing,
    lat: pt.lat,
    lon: pt.lng,
    elevationMeters: pt.altitude,
    isAnchorNode: idx === 0 || idx === totalPts - 1,
  }));

  const latLonCoordinates: [number, number][] = params.points.map((pt) => [pt.lat, pt.lng]);
  const totalDist =
    params.totalDistanceMeters ??
    (params.points.length > 0
      ? params.points[params.points.length - 1].cumulativeDistanceMeters
      : 0);

  return {
    id: params.sessionId || `trk-gpx-${Date.now()}`,
    name: params.trackName.trim() || formatDefaultTracklogName(),
    lineType: 'tracklog',
    color: TRACKLOG_GAIA_SOLID_RED_HEX,
    weight: TRACKLOG_POLYLINE_WEIGHT,
    size: TRACKLOG_POLYLINE_WEIGHT,
    visible: true,
    points,
    latLonCoordinates,
    totalDistanceMeters: totalDist,
    createdAt: new Date().toISOString(),
    hideSegmentDotsAndLabels: true,
  };
}

/**
 * Crash-Safe Persistence: Saves the active tracklog session to BOTH `localStorage` (synchronous mirror)
 * and `IndexedDB` (`landnav_tracklog_db_v1`) so data is never lost on refresh or crash.
 */
export async function saveTracklogSessionToStorage(
  snapshot: TracklogSessionSnapshot
): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TRACKLOG_LOCALSTORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Ignore storage quota warnings on localStorage fallback
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return;
  }

  return new Promise<void>((resolve) => {
    try {
      const request = window.indexedDB.open(TRACKLOG_IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TRACKLOG_IDB_STORE)) {
          db.createObjectStore(TRACKLOG_IDB_STORE);
        }
      };
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction(TRACKLOG_IDB_STORE, 'readwrite');
          const store = tx.objectStore(TRACKLOG_IDB_STORE);
          store.put(snapshot, TRACKLOG_IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Loads any crash-recovered or active tracklog session from `IndexedDB` (or `localStorage` mirror).
 */
export async function loadTracklogSessionFromStorage(): Promise<TracklogSessionSnapshot | null> {
  let localMirror: TracklogSessionSnapshot | null = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(TRACKLOG_LOCALSTORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TracklogSessionSnapshot;
        if (parsed && Array.isArray(parsed.points) && Array.isArray(parsed.waypoints)) {
          localMirror = parsed;
        }
      }
    }
  } catch {
    // Ignore parse error
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return localMirror;
  }

  return new Promise<TracklogSessionSnapshot | null>((resolve) => {
    try {
      const request = window.indexedDB.open(TRACKLOG_IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TRACKLOG_IDB_STORE)) {
          db.createObjectStore(TRACKLOG_IDB_STORE);
        }
      };
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction(TRACKLOG_IDB_STORE, 'readonly');
          const store = tx.objectStore(TRACKLOG_IDB_STORE);
          const getReq = store.get(TRACKLOG_IDB_KEY);
          getReq.onsuccess = () => {
            db.close();
            const idbResult = getReq.result as TracklogSessionSnapshot | undefined;
            if (idbResult && Array.isArray(idbResult.points) && Array.isArray(idbResult.waypoints)) {
              resolve(idbResult);
            } else {
              resolve(localMirror);
            }
          };
          getReq.onerror = () => {
            db.close();
            resolve(localMirror);
          };
        } catch {
          resolve(localMirror);
        }
      };
      request.onerror = () => resolve(localMirror);
    } catch {
      resolve(localMirror);
    }
  });
}

/**
 * Clears the temporary auto-save buffer from both `IndexedDB` and `localStorage` after a session is saved or discarded.
 */
export async function clearTracklogSessionFromStorage(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(TRACKLOG_LOCALSTORAGE_KEY);
    }
  } catch {
    // Ignore
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return;
  }

  return new Promise<void>((resolve) => {
    try {
      const request = window.indexedDB.open(TRACKLOG_IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TRACKLOG_IDB_STORE)) {
          db.createObjectStore(TRACKLOG_IDB_STORE);
        }
      };
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction(TRACKLOG_IDB_STORE, 'readwrite');
          const store = tx.objectStore(TRACKLOG_IDB_STORE);
          store.delete(TRACKLOG_IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface TrackBottomSheetStats {
  distanceKmText: string;
  ascentMetersText: string;
  minMaxElevMdplText: string;
  hasElevation: boolean;
  distanceKm: number;
  ascentMeters: number;
}

export interface TrackBottomSheetTopographyInput {
  hasElevationData: boolean;
  totalDistance2D: number;
  totalDistance3D: number;
  elevationGain: number;
  minElev: number | null;
  maxElev: number | null;
}

/**
 * Computes Key Stats Row (Total Distance in km, Total Ascent in m, Min/Max Elevation in mdpl)
 * from DEM RouteTopographyAnalysis with fallback to GPX vertex <ele> tags (`elevationMeters`).
 */
export function computeTrackBottomSheetStats(
  track: TacticalRoute,
  topography: TrackBottomSheetTopographyInput | null
): TrackBottomSheetStats {
  const rawDistMeters =
    (topography?.hasElevationData
      ? topography.totalDistance3D
      : topography?.totalDistance2D) ||
    track.slopeSummary?.totalDistance3DMeters ||
    track.totalDistanceMeters ||
    0;

  const distKm = Math.max(0, rawDistMeters) / 1000;
  const distanceKmText = distKm >= 10 ? `${distKm.toFixed(1)} km` : `${distKm.toFixed(2)} km`;

  if (
    topography &&
    topography.hasElevationData &&
    topography.minElev !== null &&
    topography.maxElev !== null
  ) {
    const ascent = Math.max(0, Math.round(topography.elevationGain || 0));
    const minE = Math.round(topography.minElev);
    const maxE = Math.round(topography.maxElev);
    return {
      distanceKmText,
      ascentMetersText: `+${ascent.toLocaleString('id-ID')} m`,
      minMaxElevMdplText: `${minE.toLocaleString('id-ID')} – ${maxE.toLocaleString('id-ID')} mdpl`,
      hasElevation: true,
      distanceKm: distKm,
      ascentMeters: ascent,
    };
  }

  // Fallback to vertex elevationMeters (e.g. imported Garmin GPX <ele> tags when offline)
  const vertexElevs: number[] = [];
  for (const pt of track.points || []) {
    if (typeof pt.elevationMeters === 'number' && Number.isFinite(pt.elevationMeters)) {
      vertexElevs.push(pt.elevationMeters);
    }
  }

  if (vertexElevs.length >= 1) {
    let gain = 0;
    let minE = vertexElevs[0];
    let maxE = vertexElevs[0];
    for (let i = 0; i < vertexElevs.length; i++) {
      const e = vertexElevs[i];
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
      if (i > 0) {
        const diff = e - vertexElevs[i - 1];
        if (diff > 0) gain += diff;
      }
    }
    const roundedGain = Math.max(0, Math.round(gain));
    return {
      distanceKmText,
      ascentMetersText: `+${roundedGain.toLocaleString('id-ID')} m`,
      minMaxElevMdplText: `${Math.round(minE).toLocaleString('id-ID')} – ${Math.round(maxE).toLocaleString('id-ID')} mdpl`,
      hasElevation: true,
      distanceKm: distKm,
      ascentMeters: roundedGain,
    };
  }

  return {
    distanceKmText,
    ascentMetersText: '0 m',
    minMaxElevMdplText: '- mdpl',
    hasElevation: false,
    distanceKm: distKm,
    ascentMeters: 0,
  };
}

/**
 * Gaia-style smooth continuous track/route polyline visual constants.
 * Layer 1 (Base/Selection Casing) + Layer 2 (Merged Multicolor Slope Runs) + Layer 3 (Hit-Target).
 */
export const TRACK_BASE_CASING_COLOR = '#1e293b';
export const TRACK_BASE_CASING_WEIGHT = 6;
export const TRACK_BASE_CASING_OPACITY = 0.75;
export const TRACK_SELECTED_CASING_COLOR = '#38bdf8';
export const TRACK_SELECTED_CASING_INNER_COLOR = '#ffffff';
export const TRACK_SELECTED_CASING_WEIGHT = 10;
export const TRACK_SELECTED_CASING_OPACITY = 0.95;
export const TRACK_SLOPE_RUN_WEIGHT = 4;

export interface MergedSlopeColorRunPoint {
  lat: number;
  lng: number;
  easting: number;
  northing: number;
}

export interface MergedSlopeColorRun {
  /** Index of the first DrawnRouteSlopeSegment in this continuous run */
  firstSegmentIndex: number;
  /** Exact slope color hex (Green / Yellow / Red) preserved for this run */
  colorHex: string;
  severity: DrawnRouteSlopeSeverity;
  /** Continuous multi-point coordinate run sharing junction points with adjacent runs for zero gaps */
  points: MergedSlopeColorRunPoint[];
  /** Number of raw slope segments merged into this continuous run */
  segmentCount: number;
  /** Max slope angle across merged segments */
  maxSlopeAngleDeg: number | null;
}

/**
 * Merges consecutive slope-colored trackpoint pairs that share the same slope color
 * (Green, Yellow, or Red) into continuous multi-point runs.
 * Adjacent runs share the exact junction coordinate so color transitions have ZERO gaps
 * and render cleanly without beaded/capsule dividers.
 */
export function mergeConsecutiveSlopeColorRuns(
  segments: DrawnRouteSlopeSegment[] | undefined | null
): MergedSlopeColorRun[] {
  if (!segments || segments.length === 0) return [];

  const runs: MergedSlopeColorRun[] = [];

  for (const seg of segments) {
    if (
      !Number.isFinite(seg.startLat) ||
      !Number.isFinite(seg.startLng) ||
      !Number.isFinite(seg.endLat) ||
      !Number.isFinite(seg.endLng)
    ) {
      continue;
    }

    const colorHex = (seg.colorHex || '#22c55e').trim();
    const startPt: MergedSlopeColorRunPoint = {
      lat: seg.startLat,
      lng: seg.startLng,
      easting: seg.startEasting,
      northing: seg.startNorthing,
    };
    const endPt: MergedSlopeColorRunPoint = {
      lat: seg.endLat,
      lng: seg.endLng,
      easting: seg.endEasting,
      northing: seg.endNorthing,
    };

    const currentRun = runs.length > 0 ? runs[runs.length - 1] : null;
    if (currentRun && currentRun.colorHex.toLowerCase() === colorHex.toLowerCase()) {
      const lastPt = currentRun.points[currentRun.points.length - 1];
      const isContinuous =
        Math.abs(lastPt.lat - startPt.lat) < 1e-5 &&
        Math.abs(lastPt.lng - startPt.lng) < 1e-5;

      if (isContinuous) {
        currentRun.points.push(endPt);
        currentRun.segmentCount += 1;
        if (seg.slopeAngleDeg !== null && Number.isFinite(seg.slopeAngleDeg)) {
          currentRun.maxSlopeAngleDeg =
            currentRun.maxSlopeAngleDeg === null
              ? seg.slopeAngleDeg
              : Math.max(currentRun.maxSlopeAngleDeg, seg.slopeAngleDeg);
        }
        continue;
      }
    }

    runs.push({
      firstSegmentIndex: seg.index,
      colorHex,
      severity: seg.severity,
      points: [startPt, endPt],
      segmentCount: 1,
      maxSlopeAngleDeg:
        seg.slopeAngleDeg !== null && Number.isFinite(seg.slopeAngleDeg)
          ? seg.slopeAngleDeg
          : null,
    });
  }

  return runs;
}


