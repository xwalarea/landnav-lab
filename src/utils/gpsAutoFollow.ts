import { calculateHaversineDistanceMeters } from './tracklogEngine';

export interface GpsPanOptions {
  animate: boolean;
  duration: number;
}

export const GPS_AUTO_FOLLOW_PAN_OPTIONS: Readonly<GpsPanOptions> = {
  animate: true,
  duration: 0.5,
} as const;

export const DEFAULT_COURSE_MIN_MOVEMENT_METERS = 3;
export const DEFAULT_COMPASS_FRESHNESS_WINDOW_MS = 1500;

export type GpsCameraUpdateSource = 'lokasi_gps' | 'tracklog_rec';

export type LokasiButtonTransitionAction =
  | 'turn_on_and_follow'
  | 'resume_follow_and_recenter'
  | 'turn_off';

export interface GpsCameraFollowDecision {
  shouldPan: boolean;
  shouldFlyInitial: boolean;
  shouldRotateWithHeading: boolean;
  preserveZoom: boolean;
  panOptions: GpsPanOptions;
}

export interface LiveHeadingResolution {
  headingDeg: number | null;
  source: 'compass_sensor' | 'gps_heading' | 'gps_course' | 'none';
}

/**
 * Normalizes any angle in degrees into [0, 360).
 */
export function normalizeDegrees360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Computes true forward course bearing in degrees [0, 360) between two WGS84 fixes.
 * Returns null if coordinates are invalid or displacement is below `minMovementMeters`
 * (preventing noisy bearing flips while stationary).
 */
export function computeCourseBearingDegrees(
  from: { lat: number; lng: number } | null | undefined,
  to: { lat: number; lng: number } | null | undefined,
  minMovementMeters: number = DEFAULT_COURSE_MIN_MOVEMENT_METERS
): number | null {
  if (
    !from ||
    !to ||
    !Number.isFinite(from.lat) ||
    !Number.isFinite(from.lng) ||
    !Number.isFinite(to.lat) ||
    !Number.isFinite(to.lng)
  ) {
    return null;
  }

  const distMeters = calculateHaversineDistanceMeters(from.lat, from.lng, to.lat, to.lng);
  if (!Number.isFinite(distMeters) || distMeters < minMovementMeters) {
    return null;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLon = toRad(to.lng - from.lng);

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) {
    return null;
  }

  return normalizeDegrees360(toDeg(Math.atan2(y, x)));
}

/**
 * Resolves the best heading/course angle to smoothly rotate the map in Heading Up mode:
 * - If a hardware compass sensor updated recently (within `compassFreshnessWindowMs`),
 *   yields to the 60fps compass stream (`source: 'compass_sensor'`, `headingDeg: null`)
 *   so magnetometer & GPS course never fight each other.
 * - Otherwise, uses valid hardware GPS `coords.heading` if available (`0..360`).
 * - Otherwise, falls back to course-over-ground computed from consecutive GPS fixes (>= 3m movement).
 */
export function resolveLiveHeadingForHeadingUp(params: {
  gpsHeading?: number | null;
  prevFix?: { lat: number; lng: number } | null;
  currentFix: { lat: number; lng: number };
  lastCompassSensorTimestampMs?: number | null;
  nowMs?: number;
  compassFreshnessWindowMs?: number;
}): LiveHeadingResolution {
  const nowMs = params.nowMs ?? Date.now();
  const freshnessWindow = params.compassFreshnessWindowMs ?? DEFAULT_COMPASS_FRESHNESS_WINDOW_MS;

  if (
    typeof params.lastCompassSensorTimestampMs === 'number' &&
    Number.isFinite(params.lastCompassSensorTimestampMs) &&
    nowMs - params.lastCompassSensorTimestampMs <= freshnessWindow
  ) {
    return { headingDeg: null, source: 'compass_sensor' };
  }

  if (
    typeof params.gpsHeading === 'number' &&
    Number.isFinite(params.gpsHeading) &&
    params.gpsHeading >= 0 &&
    params.gpsHeading <= 360
  ) {
    return {
      headingDeg: normalizeDegrees360(params.gpsHeading),
      source: 'gps_heading',
    };
  }

  const courseDeg = computeCourseBearingDegrees(params.prevFix, params.currentFix);
  if (courseDeg !== null) {
    return {
      headingDeg: courseDeg,
      source: 'gps_course',
    };
  }

  return { headingDeg: null, source: 'none' };
}

/**
 * Pure decision function for battery-efficient GPS Auto-Follow camera behavior:
 * 1. Decouples REC (`source: 'tracklog_rec'`) — recording trackpoints NEVER auto-pans the map.
 * 2. When `Lokasi` is active AND `isFollowingGps` is true, keeps the live GPS marker centered
 *    via smooth `panTo([lat, lng], { animate: true, duration: 0.5 })` without overriding zoom.
 * 3. When BOTH `isFollowingGps` and `Heading Up` are active, also signals live heading/course sync.
 */
export function evaluateGpsCameraFollowAction(params: {
  source: GpsCameraUpdateSource;
  isGpsActive: boolean;
  isFollowingGps: boolean;
  isHeadingUp: boolean;
  hasCenteredFirstFix: boolean;
  lat: number;
  lng: number;
}): GpsCameraFollowDecision {
  const basePanOptions: GpsPanOptions = { ...GPS_AUTO_FOLLOW_PAN_OPTIONS };

  if (
    params.source === 'tracklog_rec' ||
    !Number.isFinite(params.lat) ||
    !Number.isFinite(params.lng)
  ) {
    return {
      shouldPan: false,
      shouldFlyInitial: false,
      shouldRotateWithHeading: false,
      preserveZoom: true,
      panOptions: basePanOptions,
    };
  }

  if (!params.isGpsActive || !params.isFollowingGps) {
    return {
      shouldPan: false,
      shouldFlyInitial: false,
      shouldRotateWithHeading: false,
      preserveZoom: true,
      panOptions: basePanOptions,
    };
  }

  if (!params.hasCenteredFirstFix) {
    return {
      shouldPan: false,
      shouldFlyInitial: true,
      shouldRotateWithHeading: params.isHeadingUp,
      preserveZoom: false,
      panOptions: basePanOptions,
    };
  }

  return {
    shouldPan: true,
    shouldFlyInitial: false,
    shouldRotateWithHeading: params.isHeadingUp,
    preserveZoom: true,
    panOptions: basePanOptions,
  };
}

/**
 * Determines what tapping the right-sidebar `Lokasi` button should do:
 * - If GPS is OFF -> turns GPS ON and enables auto-follow (`isFollowingGps = true`).
 * - If GPS is ON but auto-follow was paused by manual drag -> immediately resumes auto-follow
 *   (`isFollowingGps = true`) and re-centers on the live GPS position.
 * - If GPS is ON and already following -> turns GPS OFF (`stopLocate`) to save battery.
 */
export function resolveLokasiButtonTransition(params: {
  isGpsActive: boolean;
  isFollowingGps: boolean;
}): LokasiButtonTransitionAction {
  if (!params.isGpsActive) {
    return 'turn_on_and_follow';
  }
  if (!params.isFollowingGps) {
    return 'resume_follow_and_recenter';
  }
  return 'turn_off';
}
