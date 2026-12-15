import {
  MapWaypoint,
  KmlFeature,
  GeodeticDatum,
  RouteVertex,
  DrawnRouteSlopeSegment,
  DrawnRouteSlopeSummary,
} from '../types/map';
import { utmToLatLon, latLonToUtm, calculateUtmDistance } from './geo';
import { RecordedSessionWaypoint, calculateHaversineDistanceMeters } from './tracklogEngine';
import {
  getElevationAt,
  getElevationProfile,
  getTerrainSlopeAt,
  getTerrainSlopesForPoints,
  computeTrueTerrainSlopeFromCardinalElevations,
  applyThreePointMovingAverageElevations,
  computeNoiseFilteredElevationGainLoss,
  sampleDecodedTileElevationBilinear,
  latLngToTerrariumTileCoord,
  ElevationProfileSample,
  TerrainSlopeSampleResult,
  DEFAULT_TERRAIN_SLOPE_STEP_METERS,
  DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
  DEM_SOURCE_BADGE_TEXT,
  DEM_SOURCE_BADGE_DEMNAS,
  DEM_SOURCE_BADGE_TERRARIUM,
  DEM_SOURCE_BADGE_GPX,
  DEM_SOURCE_PREF_STORAGE_KEY,
  DEM_SOURCE_PREF_CHANGED_EVENT,
  DEM_SOURCE_PREF_OPTIONS,
  DEMNAS_FORCED_FALLBACK_TOAST,
  GPX_FORCED_FALLBACK_TOAST,
  isValidDemSourcePref,
  getStoredDemSourcePref,
  setStoredDemSourcePref,
  DemSourcePref,
  DemSourcePrefOptionMeta,
  STEEP_CROSS_SLOPE_WARNING_TEXT,
} from '../services/elevationService';
import {
  SAFE_PATH_MAX_DISTANCE_METERS,
  SAFE_PATH_TURN_ADVANCE_RADIUS_METERS,
  SAFE_PATH_DISTANCE_GUARD_TOAST,
  SAFE_PATH_SAFETY_DISCLAIMER,
  NavigateToPathMode,
  SafePathTurnPoint,
  SafePathLegSegment,
  SafePathWorkerGridRequest,
  SafePathComputationResult,
  computeSlopeMovementCostMultiplier,
  simplifyPathDouglasPeucker,
  runAStarSafePathOnElevationGrid,
} from '../workers/safePathWorker';

export {
  SAFE_PATH_MAX_DISTANCE_METERS,
  SAFE_PATH_TURN_ADVANCE_RADIUS_METERS,
  SAFE_PATH_DISTANCE_GUARD_TOAST,
  SAFE_PATH_SAFETY_DISCLAIMER,
  DEFAULT_TERRAIN_SLOPE_STEP_METERS,
  DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
  DEM_SOURCE_BADGE_TEXT,
  DEM_SOURCE_BADGE_DEMNAS,
  DEM_SOURCE_BADGE_TERRARIUM,
  DEM_SOURCE_BADGE_GPX,
  DEM_SOURCE_PREF_STORAGE_KEY,
  DEM_SOURCE_PREF_CHANGED_EVENT,
  DEM_SOURCE_PREF_OPTIONS,
  DEMNAS_FORCED_FALLBACK_TOAST,
  GPX_FORCED_FALLBACK_TOAST,
  isValidDemSourcePref,
  getStoredDemSourcePref,
  setStoredDemSourcePref,
  STEEP_CROSS_SLOPE_WARNING_TEXT,
  getTerrainSlopeAt,
  getTerrainSlopesForPoints,
  computeTrueTerrainSlopeFromCardinalElevations,
  applyThreePointMovingAverageElevations,
  computeNoiseFilteredElevationGainLoss,
  sampleDecodedTileElevationBilinear,
  computeSlopeMovementCostMultiplier,
  simplifyPathDouglasPeucker,
  runAStarSafePathOnElevationGrid,
};
export type { DemSourcePref, DemSourcePrefOptionMeta };
export type {
  NavigateToPathMode,
  SafePathTurnPoint,
  SafePathLegSegment,
  SafePathWorkerGridRequest,
  SafePathComputationResult,
  TerrainSlopeSampleResult,
};

export interface NavigationTarget {
  id: string;
  name: string;
  lat: number;
  lng: number;
  utmEasting: number;
  utmNorthing: number;
  elevationMeters?: number | null;
  source: 'waypoint' | 'kml' | 'quick_wp' | 'long_press';
  category?: MapWaypoint['category'];
  description?: string;
}

export interface NavigationTargetWithTelemetry extends NavigationTarget {
  distanceMeters: number | null;
  distanceFormatted: string;
  trueAzimuthDeg: number | null;
  backAzimuthDeg: number | null;
}

export interface LiveNavigationHudTelemetry {
  target: NavigationTarget;
  originLat: number;
  originLng: number;
  originSource: 'gps' | 'map_center';
  distanceMeters: number;
  distanceFormatted: string;
  trueAzimuthDeg: number;
  backAzimuthDeg: number;
  relativeBearingDeg: number;
  compassHeadingDeg: number | null;
}

export const LONG_PRESS_DURATION_MS = 600;
export const LONG_PRESS_MOVE_THRESHOLD_PX = 10;

/**
 * Computes initial geodetic forward azimuth (True North 0°–360°) between two WGS84 coordinates.
 */
export function calculateTrueAzimuthDegrees(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaLambda = toRad(lng2 - lng1);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const theta = Math.atan2(y, x);
  return ((toDeg(theta) % 360) + 360) % 360;
}

/**
 * Computes back azimuth ((azimuth + 180) % 360).
 */
export function calculateBackAzimuthDegrees(trueAzimuthDeg: number): number {
  return ((trueAzimuthDeg + 180) % 360 + 360) % 360;
}

/**
 * Computes the relative directional arrow rotation angle in degrees (-180° to +180° or 0° to 360°)
 * given the True Azimuth to target and the user's current Compass Heading.
 * If compassHeading is null/unavailable, relative bearing defaults to trueAzimuthDeg (North-Up reference).
 */
export function calculateRelativeBearingDegrees(
  trueAzimuthDeg: number,
  compassHeadingDeg: number | null | undefined
): number {
  if (compassHeadingDeg === null || compassHeadingDeg === undefined || !Number.isFinite(compassHeadingDeg)) {
    return ((trueAzimuthDeg % 360) + 360) % 360;
  }
  return (((trueAzimuthDeg - compassHeadingDeg) % 360) + 360) % 360;
}

/**
 * Formats distance in meters into a concise field string (`450 m` / `1.85 km` or `1476 ft` / `1.15 mi`).
 */
export function formatNavigationDistance(
  distanceMeters: number | null | undefined,
  units: 'metric' | 'imperial' = 'metric'
): string {
  if (distanceMeters === null || distanceMeters === undefined || !Number.isFinite(distanceMeters)) {
    return '-';
  }
  if (units === 'imperial') {
    const miles = distanceMeters / 1609.344;
    if (miles >= 0.1) {
      return `${miles >= 100 ? miles.toFixed(1) : miles.toFixed(2)} mi`;
    }
    return `${Math.round(distanceMeters * 3.280839895013123)} ft`;
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(2)} km`;
}

/**
 * Aggregates all currently loaded waypoints (from GPX/custom/landmarks `MapWaypoint[]`,
 * KML/KMZ `Point` features, and active Tracklog session `Quick Waypoints`), deduplicating by ID,
 * and computes Distance + True Azimuth (°) from the active GPS position (if available),
 * sorted by nearest distance first.
 */
export function buildSortedNavigationTargetsList(params: {
  waypoints: MapWaypoint[];
  kmlFeatures?: KmlFeature[];
  sessionWaypoints?: RecordedSessionWaypoint[];
  gpsOrigin?: { lat: number; lng: number } | null;
  zone?: number;
  isSouthHemi?: boolean;
  datum?: GeodeticDatum;
  units?: 'metric' | 'imperial';
}): NavigationTargetWithTelemetry[] {
  const zone = params.zone || 49;
  const isSouthHemi = params.isSouthHemi ?? true;
  const datum = params.datum || 'WGS84';
  const seenIds = new Set<string>();
  const rawTargets: NavigationTarget[] = [];

  // 1. Session Quick Waypoints first
  if (params.sessionWaypoints && params.sessionWaypoints.length > 0) {
    for (const swp of params.sessionWaypoints) {
      if (!swp || seenIds.has(swp.id)) continue;
      seenIds.add(swp.id);
      rawTargets.push({
        id: swp.id,
        name: swp.name || 'Quick WP',
        lat: swp.lat,
        lng: swp.lng,
        utmEasting: swp.utmEasting,
        utmNorthing: swp.utmNorthing,
        elevationMeters: swp.altitude,
        source: 'quick_wp',
        category: swp.category,
        description: swp.note,
      });
    }
  }

  // 2. Loaded MapWaypoints (GPX / Custom / Built-in Landmarks)
  if (params.waypoints && params.waypoints.length > 0) {
    for (const wp of params.waypoints) {
      if (!wp || wp.visible === false || seenIds.has(wp.id)) continue;
      seenIds.add(wp.id);
      const { lat, lon } = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi, datum);
      rawTargets.push({
        id: wp.id,
        name: wp.name,
        lat,
        lng: lon,
        utmEasting: Math.round(wp.utmEasting),
        utmNorthing: Math.round(wp.utmNorthing),
        elevationMeters: wp.elevationMeters ?? null,
        source: wp.id.startsWith('qwp-') ? 'quick_wp' : 'waypoint',
        category: wp.category,
        description: wp.description,
      });
    }
  }

  // 3. KML/KMZ Point features
  if (params.kmlFeatures && params.kmlFeatures.length > 0) {
    for (const kf of params.kmlFeatures) {
      if (!kf || kf.type !== 'Point' || seenIds.has(kf.id)) continue;
      const coord = kf.coordinates && kf.coordinates[0];
      if (!coord || coord.length < 2) continue;
      const [lon, lat] = coord;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      seenIds.add(kf.id);
      const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
      rawTargets.push({
        id: kf.id,
        name: kf.name || 'Titik KML/KMZ',
        lat,
        lng: lon,
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        elevationMeters: null,
        source: 'kml',
        description: kf.description,
      });
    }
  }

  const hasValidGps =
    Boolean(params.gpsOrigin) &&
    Number.isFinite(params.gpsOrigin!.lat) &&
    Number.isFinite(params.gpsOrigin!.lng);

  const enriched: NavigationTargetWithTelemetry[] = rawTargets.map((t) => {
    if (hasValidGps && params.gpsOrigin) {
      const dist = calculateHaversineDistanceMeters(
        params.gpsOrigin.lat,
        params.gpsOrigin.lng,
        t.lat,
        t.lng
      );
      const az = calculateTrueAzimuthDegrees(
        params.gpsOrigin.lat,
        params.gpsOrigin.lng,
        t.lat,
        t.lng
      );
      return {
        ...t,
        distanceMeters: dist,
        distanceFormatted: formatNavigationDistance(dist, params.units || 'metric'),
        trueAzimuthDeg: az,
        backAzimuthDeg: calculateBackAzimuthDegrees(az),
      };
    }
    return {
      ...t,
      distanceMeters: null,
      distanceFormatted: '-',
      trueAzimuthDeg: null,
      backAzimuthDeg: null,
    };
  });

  // Sort by nearest distance first when GPS is active
  if (hasValidGps) {
    enriched.sort((a, b) => {
      const da = a.distanceMeters ?? Number.POSITIVE_INFINITY;
      const db = b.distanceMeters ?? Number.POSITIVE_INFINITY;
      return da - db;
    });
  }

  return enriched;
}

/**
 * Computes live HUD telemetry (Distance, True Azimuth, Back Azimuth, Relative Directional Arrow Bearing)
 * from the active GPS position (or map center fallback) to the active `navTarget`.
 */
export function computeLiveNavigationTelemetry(params: {
  navTarget: NavigationTarget | null;
  gpsOrigin?: { lat: number; lng: number } | null;
  fallbackOrigin: { lat: number; lng: number };
  compassHeadingDeg?: number | null;
  units?: 'metric' | 'imperial';
}): LiveNavigationHudTelemetry | null {
  if (!params.navTarget) return null;

  const hasGps =
    Boolean(params.gpsOrigin) &&
    Number.isFinite(params.gpsOrigin!.lat) &&
    Number.isFinite(params.gpsOrigin!.lng);

  const originLat = hasGps ? params.gpsOrigin!.lat : params.fallbackOrigin.lat;
  const originLng = hasGps ? params.gpsOrigin!.lng : params.fallbackOrigin.lng;
  const originSource: 'gps' | 'map_center' = hasGps ? 'gps' : 'map_center';

  const distanceMeters = calculateHaversineDistanceMeters(
    originLat,
    originLng,
    params.navTarget.lat,
    params.navTarget.lng
  );
  const trueAzimuthDeg = calculateTrueAzimuthDegrees(
    originLat,
    originLng,
    params.navTarget.lat,
    params.navTarget.lng
  );
  const backAzimuthDeg = calculateBackAzimuthDegrees(trueAzimuthDeg);
  const relativeBearingDeg = calculateRelativeBearingDegrees(
    trueAzimuthDeg,
    params.compassHeadingDeg ?? null
  );

  return {
    target: params.navTarget,
    originLat,
    originLng,
    originSource,
    distanceMeters,
    distanceFormatted: formatNavigationDistance(distanceMeters, params.units || 'metric'),
    trueAzimuthDeg,
    backAzimuthDeg,
    relativeBearingDeg,
    compassHeadingDeg: params.compassHeadingDeg ?? null,
  };
}

/**
 * Pure helper to evaluate whether a touch gesture movement exceeds the 10px cancellation threshold
 * for the 600ms mobile long-press timer.
 */
export function shouldCancelLongPressOnMove(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  thresholdPx: number = LONG_PRESS_MOVE_THRESHOLD_PX
): boolean {
  const dist = calculateUtmDistance(startX, startY, currentX, currentY);
  return dist > thresholdPx;
}

export type SlopeSeverityLevel = 'safe' | 'medium' | 'danger' | 'unknown';

export const SLOPE_COLOR_SAFE_GREEN = '#22c55e';
export const SLOPE_COLOR_MEDIUM_YELLOW = '#eab308';
export const SLOPE_COLOR_DANGER_RED = '#ef4444';
export const SLOPE_COLOR_FALLBACK_CYAN = '#06b6d4';

export const DEFAULT_DIRECT_SLOPE_STEP_METERS = 28;
export const MAX_DIRECT_SLOPE_SEGMENTS = 180;

export interface DirectNavSlopeSegment {
  index: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  startElevationMeters: number | null;
  endElevationMeters: number | null;
  segmentDistanceMeters: number;
  slopeAngleDeg: number | null;
  pathSlopeDeg?: number | null;
  terrainSlopeDeg?: number | null;
  effectiveHazardSlope?: number | null;
  isSteepCrossSlope?: boolean;
  severity: SlopeSeverityLevel;
  colorHex: string;
  labelId: string;
}

export interface DirectNavigationSlopeAnalysis {
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  totalDistanceMeters: number;
  stepIntervalMeters: number;
  segments: DirectNavSlopeSegment[];
  hasElevationData: boolean;
  isOfflineElevationUnavailable: boolean;
  offlineNote: string | null;
  maxSlopeAngleDeg: number | null;
  maxPathSlopeDeg?: number | null;
  maxTerrainSlopeDeg?: number | null;
  hasDangerSlope: boolean;
  hasMediumSlope: boolean;
  hasSteepCrossSlope?: boolean;
  safeSegmentCount: number;
  mediumSegmentCount: number;
  dangerSegmentCount: number;
  unknownSegmentCount: number;
  warningBadgeText: string | null;
}

/**
 * Evaluates effective hazard slope and cross-slope hazard flag for a route segment:
 * - `effectiveHazardSlope = Math.max(pathSlopeDeg, terrainSlopeDeg)`
 * - `isSteepCrossSlope = pathSlopeDeg !== null && terrainSlopeDeg !== null && pathSlopeDeg <= 20 && terrainSlopeDeg > 35`
 */
export function evaluateSegmentHazardAndCrossSlope(
  pathSlopeDeg: number | null | undefined,
  terrainSlopeDeg: number | null | undefined
): {
  pathSlopeDeg: number | null;
  terrainSlopeDeg: number | null;
  effectiveHazardSlope: number | null;
  isSteepCrossSlope: boolean;
} {
  const pSlope =
    pathSlopeDeg !== null && pathSlopeDeg !== undefined && Number.isFinite(pathSlopeDeg)
      ? Number(Math.abs(pathSlopeDeg).toFixed(2))
      : null;
  const tSlope =
    terrainSlopeDeg !== null && terrainSlopeDeg !== undefined && Number.isFinite(terrainSlopeDeg)
      ? Number(Math.abs(terrainSlopeDeg).toFixed(2))
      : null;

  let effectiveHazardSlope: number | null = null;
  if (pSlope !== null && tSlope !== null) {
    effectiveHazardSlope = Math.max(pSlope, tSlope);
  } else if (pSlope !== null) {
    effectiveHazardSlope = pSlope;
  } else if (tSlope !== null) {
    effectiveHazardSlope = tSlope;
  }

  const isSteepCrossSlope = Boolean(
    pSlope !== null && tSlope !== null && pSlope <= 20 && tSlope > 35
  );

  return {
    pathSlopeDeg: pSlope,
    terrainSlopeDeg: tSlope,
    effectiveHazardSlope,
    isSteepCrossSlope,
  };
}

/**
 * Classifies a terrain slope angle in degrees into:
 * - Green (`#22c55e`): 0° – 20° (Aman / Landai)
 * - Yellow (`#eab308`): 21° – 35° (Medium / Waspada)
 * - Red (`#ef4444`): > 35° (Bahaya / Terjal)
 */
export function classifySlopeSeverity(slopeAngleDeg: number | null | undefined): {
  severity: SlopeSeverityLevel;
  colorHex: string;
  labelId: string;
} {
  if (slopeAngleDeg === null || slopeAngleDeg === undefined || !Number.isFinite(slopeAngleDeg)) {
    return {
      severity: 'unknown',
      colorHex: SLOPE_COLOR_FALLBACK_CYAN,
      labelId: 'Elevasi belum tersedia',
    };
  }
  const angle = Math.abs(slopeAngleDeg);
  if (angle > 35) {
    return {
      severity: 'danger',
      colorHex: SLOPE_COLOR_DANGER_RED,
      labelId: 'Bahaya / Terjal (>35°)',
    };
  }
  if (angle > 20) {
    return {
      severity: 'medium',
      colorHex: SLOPE_COLOR_MEDIUM_YELLOW,
      labelId: 'Medium / Waspada (21°–35°)',
    };
  }
  return {
    severity: 'safe',
    colorHex: SLOPE_COLOR_SAFE_GREEN,
    labelId: 'Aman / Landai (0°–20°)',
  };
}

/**
 * Computes the terrain slope angle in degrees for a segment using the exact formula:
 * `angle = Math.atan(Math.abs(elev2 - elev1) / segmentDistance) * (180 / Math.PI)`
 */
export function calculateSegmentSlopeAngleDegrees(
  elev1: number | null | undefined,
  elev2: number | null | undefined,
  segmentDistanceMeters: number
): number | null {
  if (
    elev1 === null ||
    elev1 === undefined ||
    elev2 === null ||
    elev2 === undefined ||
    !Number.isFinite(elev1) ||
    !Number.isFinite(elev2) ||
    !Number.isFinite(segmentDistanceMeters) ||
    segmentDistanceMeters <= 0.01
  ) {
    return null;
  }
  const angle = Math.atan(Math.abs(elev2 - elev1) / segmentDistanceMeters) * (180 / Math.PI);
  return Number(angle.toFixed(2));
}

/**
 * Divides the straight line from `(startLat, startLng)` to `(endLat, endLng)` into evenly spaced
 * sample points every `~25–30 meters` (default 28m, capped to prevent excessive sampling on very long routes).
 */
export function generateDirectLineSamplePoints(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  targetStepMeters: number = DEFAULT_DIRECT_SLOPE_STEP_METERS,
  maxSegments: number = MAX_DIRECT_SLOPE_SEGMENTS
): {
  points: Array<{ lat: number; lng: number }>;
  totalDistanceMeters: number;
  segmentCount: number;
  actualStepMeters: number;
} {
  if (
    !Number.isFinite(startLat) ||
    !Number.isFinite(startLng) ||
    !Number.isFinite(endLat) ||
    !Number.isFinite(endLng)
  ) {
    return {
      points: [],
      totalDistanceMeters: 0,
      segmentCount: 0,
      actualStepMeters: 0,
    };
  }

  const totalDistanceMeters = calculateHaversineDistanceMeters(startLat, startLng, endLat, endLng);
  if (totalDistanceMeters <= 1) {
    return {
      points: [
        { lat: startLat, lng: startLng },
        { lat: endLat, lng: endLng },
      ],
      totalDistanceMeters,
      segmentCount: 1,
      actualStepMeters: totalDistanceMeters,
    };
  }

  const safeStep = Math.max(10, targetStepMeters || DEFAULT_DIRECT_SLOPE_STEP_METERS);
  const rawSegments = Math.max(1, Math.round(totalDistanceMeters / safeStep));
  const segmentCount = Math.min(Math.max(1, maxSegments), rawSegments);
  const actualStepMeters = totalDistanceMeters / segmentCount;

  const points: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i <= segmentCount; i++) {
    const t = i / segmentCount;
    points.push({
      lat: startLat + (endLat - startLat) * t,
      lng: startLng + (endLng - startLng) * t,
    });
  }

  return {
    points,
    totalDistanceMeters,
    segmentCount,
    actualStepMeters,
  };
}

/**
 * Builds the `DirectNavigationSlopeAnalysis` from an ordered array of `ElevationProfileSample` points.
 */
export function buildDirectNavigationSlopeAnalysisFromSamples(params: {
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  totalDistanceMeters: number;
  stepIntervalMeters: number;
  samples: ElevationProfileSample[];
  terrainSlopesDeg?: Array<number | null>;
}): DirectNavigationSlopeAnalysis {
  const {
    originLat,
    originLng,
    targetLat,
    targetLng,
    totalDistanceMeters,
    stepIntervalMeters,
    samples,
    terrainSlopesDeg,
  } = params;

  const segments: DirectNavSlopeSegment[] = [];
  let safeSegmentCount = 0;
  let mediumSegmentCount = 0;
  let dangerSegmentCount = 0;
  let unknownSegmentCount = 0;
  let maxSlopeAngleDeg: number | null = null;
  let maxPathSlopeDeg: number | null = null;
  let maxTerrainSlopeDeg: number | null = null;
  let hasSteepCrossSlope = false;

  for (let i = 0; i < samples.length - 1; i++) {
    const s1 = samples[i];
    const s2 = samples[i + 1];
    const segDist =
      s2.segmentDistanceMeters > 0
        ? s2.segmentDistanceMeters
        : calculateHaversineDistanceMeters(s1.lat, s1.lng, s2.lat, s2.lng);

    const pathSlopeDeg = calculateSegmentSlopeAngleDegrees(
      s1.elevationMeters,
      s2.elevationMeters,
      segDist
    );
    const terrainSlopeDeg = terrainSlopesDeg ? (terrainSlopesDeg[i] ?? null) : null;
    const hazard = evaluateSegmentHazardAndCrossSlope(pathSlopeDeg, terrainSlopeDeg);
    const effectiveHazardSlope = hazard.effectiveHazardSlope;
    const classified = classifySlopeSeverity(effectiveHazardSlope);

    if (hazard.isSteepCrossSlope) {
      hasSteepCrossSlope = true;
    }

    if (classified.severity === 'safe') safeSegmentCount++;
    else if (classified.severity === 'medium') mediumSegmentCount++;
    else if (classified.severity === 'danger') dangerSegmentCount++;
    else unknownSegmentCount++;

    if (
      effectiveHazardSlope !== null &&
      (maxSlopeAngleDeg === null || effectiveHazardSlope > maxSlopeAngleDeg)
    ) {
      maxSlopeAngleDeg = effectiveHazardSlope;
    }
    if (
      hazard.pathSlopeDeg !== null &&
      (maxPathSlopeDeg === null || hazard.pathSlopeDeg > maxPathSlopeDeg)
    ) {
      maxPathSlopeDeg = hazard.pathSlopeDeg;
    }
    if (
      hazard.terrainSlopeDeg !== null &&
      (maxTerrainSlopeDeg === null || hazard.terrainSlopeDeg > maxTerrainSlopeDeg)
    ) {
      maxTerrainSlopeDeg = hazard.terrainSlopeDeg;
    }

    segments.push({
      index: i,
      startLat: s1.lat,
      startLng: s1.lng,
      endLat: s2.lat,
      endLng: s2.lng,
      startElevationMeters: s1.elevationMeters,
      endElevationMeters: s2.elevationMeters,
      segmentDistanceMeters: Number(segDist.toFixed(2)),
      slopeAngleDeg: effectiveHazardSlope,
      pathSlopeDeg: hazard.pathSlopeDeg,
      terrainSlopeDeg: hazard.terrainSlopeDeg,
      effectiveHazardSlope,
      isSteepCrossSlope: hazard.isSteepCrossSlope,
      severity: classified.severity,
      colorHex: classified.colorHex,
      labelId: classified.labelId,
    });
  }

  const validSegmentCount = safeSegmentCount + mediumSegmentCount + dangerSegmentCount;
  const hasElevationData = validSegmentCount > 0;
  const isOfflineElevationUnavailable = !hasElevationData;
  const hasDangerSlope = dangerSegmentCount > 0;
  const hasMediumSlope = mediumSegmentCount > 0;

  return {
    originLat,
    originLng,
    targetLat,
    targetLng,
    totalDistanceMeters: Number(totalDistanceMeters.toFixed(2)),
    stepIntervalMeters: Number(stepIntervalMeters.toFixed(2)),
    segments,
    hasElevationData,
    isOfflineElevationUnavailable,
    offlineNote: isOfflineElevationUnavailable ? 'Elevasi offline belum tersedia' : null,
    maxSlopeAngleDeg,
    maxPathSlopeDeg,
    maxTerrainSlopeDeg,
    hasDangerSlope,
    hasMediumSlope,
    hasSteepCrossSlope,
    safeSegmentCount,
    mediumSegmentCount,
    dangerSegmentCount,
    unknownSegmentCount,
    warningBadgeText: hasDangerSlope ? '⚠️ Melewati lereng >35°' : null,
  };
}

/**
 * 1. SEGMENTED SLOPE CALCULATION FOR "NAVIGATE TO" (DIRECT MODE)
 * Divides the straight line from `(originLat, originLng)` to `(targetLat, targetLng)` into evenly spaced
 * sample segments (every ~25–30 meters), fetches elevations via `getElevationProfile()`, and computes
 * each segment's pathSlopeDeg, terrainSlopeDeg (`getTerrainSlopeAt`), and `effectiveHazardSlope = Math.max(pathSlopeDeg, terrainSlopeDeg)`.
 */
export async function computeDirectNavigationSlopeAnalysis(params: {
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  stepMeters?: number;
  maxSegments?: number;
  zoom?: number;
}): Promise<DirectNavigationSlopeAnalysis> {
  const { points, totalDistanceMeters, actualStepMeters } = generateDirectLineSamplePoints(
    params.originLat,
    params.originLng,
    params.targetLat,
    params.targetLng,
    params.stepMeters ?? DEFAULT_DIRECT_SLOPE_STEP_METERS,
    params.maxSegments ?? MAX_DIRECT_SLOPE_SEGMENTS
  );

  if (points.length < 2) {
    return {
      originLat: params.originLat,
      originLng: params.originLng,
      targetLat: params.targetLat,
      targetLng: params.targetLng,
      totalDistanceMeters: 0,
      stepIntervalMeters: 0,
      segments: [],
      hasElevationData: false,
      isOfflineElevationUnavailable: true,
      offlineNote: 'Elevasi offline belum tersedia',
      maxSlopeAngleDeg: null,
      maxPathSlopeDeg: null,
      maxTerrainSlopeDeg: null,
      hasDangerSlope: false,
      hasMediumSlope: false,
      hasSteepCrossSlope: false,
      safeSegmentCount: 0,
      mediumSegmentCount: 0,
      dangerSegmentCount: 0,
      unknownSegmentCount: 0,
      warningBadgeText: null,
    };
  }

  const effectiveZoom =
    params.zoom ??
    (totalDistanceMeters > 300_000
      ? 7
      : totalDistanceMeters > 100_000
      ? 9
      : totalDistanceMeters > 25_000
      ? 11
      : 14);

  const uniqueTilePoints: Array<{ lat: number; lng: number }> = [];
  const seenTileKeys = new Set<string>();
  for (const p of points) {
    const tc = latLngToTerrariumTileCoord(p.lat, p.lng, effectiveZoom);
    const tKey = `${tc.z}/${tc.x}/${tc.y}`;
    if (!seenTileKeys.has(tKey)) {
      seenTileKeys.add(tKey);
      uniqueTilePoints.push(p);
    }
  }
  await Promise.all(
    uniqueTilePoints.map((p) =>
      getElevationAt(p.lat, p.lng, { zoom: effectiveZoom, timeoutMs: 1500 }).catch(() => null)
    )
  );

  const profile = await getElevationProfile(points, { zoom: effectiveZoom, timeoutMs: 1200 });
  const hasAnyElevation = profile.samples.some(
    (s) => s.elevationMeters !== null && Number.isFinite(s.elevationMeters)
  );

  let terrainSlopesDeg: Array<number | null> | undefined;
  if (hasAnyElevation) {
    terrainSlopesDeg = await Promise.all(
      points.slice(0, -1).map(async (p1, idx) => {
        const p2 = points[idx + 1];
        const midLat = (p1.lat + p2.lat) / 2;
        const midLng = (p1.lng + p2.lng) / 2;
        const ts = await getTerrainSlopeAt(midLat, midLng, {
          stepMeters: DEFAULT_TERRAIN_SLOPE_STEP_METERS,
          zoom: effectiveZoom,
          timeoutMs: 900,
        });
        return ts.trueTerrainSlopeDeg;
      })
    );
  }

  return buildDirectNavigationSlopeAnalysisFromSamples({
    originLat: params.originLat,
    originLng: params.originLng,
    targetLat: params.targetLat,
    targetLng: params.targetLng,
    totalDistanceMeters,
    stepIntervalMeters: actualStepMeters,
    samples: profile.samples,
    terrainSlopesDeg,
  });
}

/**
 * Evaluates whether a target distance is within the 3.5 km tactical limit for mobile A* Safe Path.
 */
export function checkSafePathDistanceGuard(
  originLat: number,
  originLng: number,
  targetLat: number,
  targetLng: number,
  maxDistanceMeters: number = SAFE_PATH_MAX_DISTANCE_METERS
): {
  allowed: boolean;
  distanceMeters: number;
  toastMessage: string | null;
} {
  const distanceMeters = calculateHaversineDistanceMeters(originLat, originLng, targetLat, targetLng);
  if (distanceMeters > maxDistanceMeters) {
    return {
      allowed: false,
      distanceMeters: Number(distanceMeters.toFixed(2)),
      toastMessage: SAFE_PATH_DISTANCE_GUARD_TOAST,
    };
  }
  return {
    allowed: true,
    distanceMeters: Number(distanceMeters.toFixed(2)),
    toastMessage: null,
  };
}

/**
 * Builds a local elevation grid from the cached/fetched Terrarium DEM tiles covering the padded
 * bounding box between Start and Target.
 */
export async function buildSafePathElevationGrid(params: {
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  targetCellSizeMeters?: number;
  maxGridDimension?: number;
  zoom?: number;
}): Promise<SafePathWorkerGridRequest> {
  const { originLat, originLng, targetLat, targetLng } = params;
  const directDist = calculateHaversineDistanceMeters(originLat, originLng, targetLat, targetLng);

  // Pad bounding box by ~25% of direct distance (min 150m, max 650m) so A* has lateral corridor room to bypass steep hills
  const padMeters = Math.max(150, Math.min(650, directDist * 0.28));
  const meanLatRad = (((originLat + targetLat) / 2) * Math.PI) / 180;
  const metersPerDegLat = 111132.92;
  const metersPerDegLng = Math.max(10000, 111412.84 * Math.cos(meanLatRad));

  const padLat = padMeters / metersPerDegLat;
  const padLng = padMeters / metersPerDegLng;

  const northLat = Math.max(originLat, targetLat) + padLat;
  const southLat = Math.min(originLat, targetLat) - padLat;
  const eastLng = Math.max(originLng, targetLng) + padLng;
  const westLng = Math.min(originLng, targetLng) - padLng;

  const boxHeightMeters = Math.max(60, (northLat - southLat) * metersPerDegLat);
  const boxWidthMeters = Math.max(60, (eastLng - westLng) * metersPerDegLng);

  const desiredCellSize = Math.max(18, params.targetCellSizeMeters ?? 28);
  const maxDim = Math.max(16, Math.min(96, params.maxGridDimension ?? 64));

  const rawRows = Math.max(12, Math.round(boxHeightMeters / desiredCellSize));
  const rawCols = Math.max(12, Math.round(boxWidthMeters / desiredCellSize));

  const scaleDown = Math.max(1, rawRows / maxDim, rawCols / maxDim);
  const rows = Math.max(12, Math.min(maxDim, Math.round(rawRows / scaleDown)));
  const cols = Math.max(12, Math.min(maxDim, Math.round(rawCols / scaleDown)));

  const cellSizeMeters = Number(
    (((boxHeightMeters / Math.max(1, rows - 1)) + (boxWidthMeters / Math.max(1, cols - 1))) / 2).toFixed(2)
  );

  // First warm the Terrarium tile cache for the corners + center so grid sampling hits decoded RAM tiles immediately
  await Promise.all([
    getElevationAt(originLat, originLng, { zoom: params.zoom }),
    getElevationAt(targetLat, targetLng, { zoom: params.zoom }),
    getElevationAt(northLat, westLng, { zoom: params.zoom }),
    getElevationAt(northLat, eastLng, { zoom: params.zoom }),
    getElevationAt(southLat, westLng, { zoom: params.zoom }),
    getElevationAt(southLat, eastLng, { zoom: params.zoom }),
  ]);

  const totalCells = rows * cols;
  const elevations = new Float32Array(totalCells);
  const latSpan = northLat - southLat;
  const lngSpan = eastLng - westLng;

  for (let r = 0; r < rows; r++) {
    const lat = northLat - (r / Math.max(1, rows - 1)) * latSpan;
    const rowPromises: Array<Promise<number | null>> = [];
    for (let c = 0; c < cols; c++) {
      const lng = westLng + (c / Math.max(1, cols - 1)) * lngSpan;
      rowPromises.push(getElevationAt(lat, lng, { zoom: params.zoom }));
    }
    const rowElevs = await Promise.all(rowPromises);
    for (let c = 0; c < cols; c++) {
      const val = rowElevs[c];
      elevations[r * cols + c] =
        val !== null && val !== undefined && Number.isFinite(val) ? val : Number.NaN;
    }
  }

  return {
    requestId: `safepath-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    originLat,
    originLng,
    targetLat,
    targetLng,
    northLat,
    southLat,
    westLng,
    eastLng,
    rows,
    cols,
    cellSizeMeters,
    elevations,
  };
}

/**
 * Builds the DEM elevation grid and executes the A* Least-Cost Pathfinding inside `safePathWorker.ts`
 * (Web Worker) when running in a browser, or falls back cleanly to in-thread execution in Node unit tests.
 */
export async function computeSafePathAsync(params: {
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  targetCellSizeMeters?: number;
  maxGridDimension?: number;
  zoom?: number;
  useWorker?: boolean;
}): Promise<SafePathComputationResult> {
  const guard = checkSafePathDistanceGuard(
    params.originLat,
    params.originLng,
    params.targetLat,
    params.targetLng
  );
  if (!guard.allowed) {
    return {
      requestId: `safepath-blocked-${Date.now()}`,
      success: false,
      errorReason: guard.toastMessage || SAFE_PATH_DISTANCE_GUARD_TOAST,
      originLat: params.originLat,
      originLng: params.originLng,
      targetLat: params.targetLat,
      targetLng: params.targetLng,
      directDistanceMeters: guard.distanceMeters,
      totalPathDistanceMeters: 0,
      waypoints: [],
      turnPoints: [],
      segments: [],
      maxSlopeAngleDeg: null,
      hasDangerSlope: false,
      hasMediumSlope: false,
      safeSegmentCount: 0,
      mediumSegmentCount: 0,
      dangerSegmentCount: 0,
      hasElevationData: false,
      disclaimerText: SAFE_PATH_SAFETY_DISCLAIMER,
    };
  }

  const gridReq = await buildSafePathElevationGrid({
    originLat: params.originLat,
    originLng: params.originLng,
    targetLat: params.targetLat,
    targetLng: params.targetLng,
    targetCellSizeMeters: params.targetCellSizeMeters,
    maxGridDimension: params.maxGridDimension,
    zoom: params.zoom,
  });

  const canUseWebWorker =
    params.useWorker !== false &&
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined';

  if (canUseWebWorker) {
    try {
      return await new Promise<SafePathComputationResult>((resolve) => {
        const worker = new Worker(new URL('../workers/safePathWorker.ts', import.meta.url), {
          type: 'module',
        });
        const timeoutId = window.setTimeout(() => {
          worker.terminate();
          resolve(runAStarSafePathOnElevationGrid(gridReq));
        }, 6000);

        worker.onmessage = (event: MessageEvent<SafePathComputationResult>) => {
          window.clearTimeout(timeoutId);
          worker.terminate();
          resolve(event.data);
        };

        worker.onerror = () => {
          window.clearTimeout(timeoutId);
          worker.terminate();
          resolve(runAStarSafePathOnElevationGrid(gridReq));
        };

        worker.postMessage(gridReq);
      });
    } catch {
      return runAStarSafePathOnElevationGrid(gridReq);
    }
  }

  return runAStarSafePathOnElevationGrid(gridReq);
}

export interface TacticalTurnGuidanceState {
  activeTurnIndex: number;
  totalTurns: number;
  currentTurnPoint: SafePathTurnPoint;
  distanceToTurnMeters: number;
  distanceToTurnFormatted: string;
  trueAzimuthToTurnDeg: number;
  backAzimuthToTurnDeg: number;
  relativeBearingToTurnDeg: number;
  legLabel: string;
  advancedFromIndex: number;
}

/**
 * 4. TACTICAL TURN GUIDANCE
 * While `Safe Path` is active, guides the user toward the next upcoming turn waypoint along the safe path,
 * automatically advancing to the next leg when within `20 meters` (`SAFE_PATH_TURN_ADVANCE_RADIUS_METERS`) of a turn point.
 */
export function computeTacticalTurnGuidance(params: {
  currentLat: number;
  currentLng: number;
  turnPoints: SafePathTurnPoint[];
  activeTurnIndex: number;
  compassHeadingDeg?: number | null;
  advanceRadiusMeters?: number;
  units?: 'metric' | 'imperial';
}): TacticalTurnGuidanceState | null {
  const { currentLat, currentLng, turnPoints, compassHeadingDeg } = params;
  if (!Array.isArray(turnPoints) || turnPoints.length === 0) {
    return null;
  }

  const radius = params.advanceRadiusMeters ?? SAFE_PATH_TURN_ADVANCE_RADIUS_METERS;
  let idx = Math.max(0, Math.min(turnPoints.length - 1, params.activeTurnIndex || 0));
  const initialIdx = idx;

  // Automatically advance through intermediate turn points if user is within 20 meters
  while (idx < turnPoints.length - 1) {
    const tp = turnPoints[idx];
    const dist = calculateHaversineDistanceMeters(currentLat, currentLng, tp.lat, tp.lng);
    if (dist <= radius) {
      idx++;
    } else {
      break;
    }
  }

  const activeTurn = turnPoints[idx];
  const distToTurn = calculateHaversineDistanceMeters(
    currentLat,
    currentLng,
    activeTurn.lat,
    activeTurn.lng
  );
  const trueAz = calculateTrueAzimuthDegrees(
    currentLat,
    currentLng,
    activeTurn.lat,
    activeTurn.lng
  );
  const backAz = calculateBackAzimuthDegrees(trueAz);
  const relBearing = calculateRelativeBearingDegrees(trueAz, compassHeadingDeg ?? null);

  const legLabel = activeTurn.isFinalTarget
    ? `Leg Akhir (${idx + 1}/${turnPoints.length}) → Target`
    : `Belokan WP-${idx + 1} (${idx + 1}/${turnPoints.length})`;

  return {
    activeTurnIndex: idx,
    totalTurns: turnPoints.length,
    currentTurnPoint: activeTurn,
    distanceToTurnMeters: Number(distToTurn.toFixed(2)),
    distanceToTurnFormatted: formatNavigationDistance(distToTurn, params.units || 'metric'),
    trueAzimuthToTurnDeg: trueAz,
    backAzimuthToTurnDeg: backAz,
    relativeBearingToTurnDeg: relBearing,
    legLabel,
    advancedFromIndex: initialIdx,
  };
}

/**
 * Computes slope color-coded segments (Green `#22c55e` 0°–20°, Yellow `#eab308` 21°–35°, Red `#ef4444` >35°)
 * and a compact slope summary (Total Distance, Max Slope °, and Red >35° danger warning) for a manually
 * drawn route (`draftRoutePoints` or saved `TacticalRoute.points`) using `getElevationProfile()`.
 */
export async function computeDrawnRouteSlopeAnalysis(params: {
  points: RouteVertex[];
  zone?: number;
  isSouthHemi?: boolean;
  datum?: GeodeticDatum;
  stepMeters?: number;
  maxSubSegmentsPerLeg?: number;
  zoom?: number;
}): Promise<{
  segments: DrawnRouteSlopeSegment[];
  summary: DrawnRouteSlopeSummary;
}> {
  const { points } = params;
  const zone = params.zone || 49;
  const isSouthHemi = params.isSouthHemi ?? true;
  const datum = params.datum || 'WGS84';
  const stepMeters = Math.max(12, params.stepMeters ?? 28);
  const maxSubPerLeg = Math.max(1, params.maxSubSegmentsPerLeg ?? 40);

  if (!Array.isArray(points) || points.length < 2) {
    return {
      segments: [],
      summary: {
        totalDistanceMeters: 0,
        maxSlopeAngleDeg: null,
        hasDangerSlope: false,
        hasMediumSlope: false,
        hasElevationData: false,
        safeSegmentCount: 0,
        mediumSegmentCount: 0,
        dangerSegmentCount: 0,
        warningText: null,
      },
    };
  }

  // Resolve both (lat, lng) and (easting, northing) for every vertex
  const resolvedVertices = points.map((pt) => {
    let lat = pt.lat;
    let lon = pt.lon;
    let easting = pt.easting;
    let northing = pt.northing;

    if (
      (lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon)) &&
      Number.isFinite(easting) &&
      Number.isFinite(northing)
    ) {
      const geo = utmToLatLon(easting, northing, zone, isSouthHemi, datum);
      lat = geo.lat;
      lon = geo.lon;
    } else if (
      (!Number.isFinite(easting) || !Number.isFinite(northing)) &&
      lat !== undefined &&
      lon !== undefined &&
      Number.isFinite(lat) &&
      Number.isFinite(lon)
    ) {
      const [e, n] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
      easting = e;
      northing = n;
    }

    return {
      lat: lat ?? 0,
      lng: lon ?? 0,
      easting: easting ?? 0,
      northing: northing ?? 0,
      segmentIndex: pt.segmentIndex,
      routingMode: pt.routingMode,
      isFallback: Boolean(pt.isFallback),
    };
  });

  // Subdivide each route leg into ~28m sample points
  const sampleNodes: Array<{
    lat: number;
    lng: number;
    easting: number;
    northing: number;
    parentSegmentIndex?: number;
    routingMode?: 'trail' | 'road' | 'straight';
    isFallback?: boolean;
  }> = [];

  for (let i = 0; i < resolvedVertices.length - 1; i++) {
    const v1 = resolvedVertices[i];
    const v2 = resolvedVertices[i + 1];
    const legDist = calculateUtmDistance(v1.easting, v1.northing, v2.easting, v2.northing);
    const subCount = Math.max(1, Math.min(maxSubPerLeg, Math.round(legDist / stepMeters)));

    for (let s = 0; s < subCount; s++) {
      const t = s / subCount;
      sampleNodes.push({
        lat: v1.lat + (v2.lat - v1.lat) * t,
        lng: v1.lng + (v2.lng - v1.lng) * t,
        easting: v1.easting + (v2.easting - v1.easting) * t,
        northing: v1.northing + (v2.northing - v1.northing) * t,
        parentSegmentIndex: v2.segmentIndex,
        routingMode: v2.routingMode,
        isFallback: v2.isFallback,
      });
    }
  }
  const lastV = resolvedVertices[resolvedVertices.length - 1];
  sampleNodes.push({
    lat: lastV.lat,
    lng: lastV.lng,
    easting: lastV.easting,
    northing: lastV.northing,
    parentSegmentIndex: lastV.segmentIndex,
    routingMode: lastV.routingMode,
    isFallback: lastV.isFallback,
  });

  const profile = await getElevationProfile(
    sampleNodes.map((n) => ({ lat: n.lat, lng: n.lng })),
    { zoom: params.zoom }
  );

  const hasAnySampleElev = profile.samples.some(
    (s) => s.elevationMeters !== null && Number.isFinite(s.elevationMeters)
  );

  let segmentTerrainSlopes: Array<number | null> = [];
  if (hasAnySampleElev) {
    segmentTerrainSlopes = await Promise.all(
      sampleNodes.slice(0, -1).map(async (n1, idx) => {
        const n2 = sampleNodes[idx + 1];
        const midLat = (n1.lat + n2.lat) / 2;
        const midLng = (n1.lng + n2.lng) / 2;
        const ts = await getTerrainSlopeAt(midLat, midLng, {
          stepMeters: DEFAULT_TERRAIN_SLOPE_STEP_METERS,
          zoom: params.zoom,
          timeoutMs: 900,
        });
        return ts.trueTerrainSlopeDeg;
      })
    );
  }

  const segments: DrawnRouteSlopeSegment[] = [];
  let totalDistance2D = 0;
  let totalDistance3D = 0;
  let minElev: number | null = null;
  let maxElev: number | null = null;
  let maxSlopeAngleDeg: number | null = null;
  let maxPathSlopeDeg: number | null = null;
  let maxTerrainSlopeDeg: number | null = null;
  let hasSteepCrossSlope = false;
  let safeSegmentCount = 0;
  let mediumSegmentCount = 0;
  let dangerSegmentCount = 0;

  for (let i = 0; i < sampleNodes.length - 1; i++) {
    const n1 = sampleNodes[i];
    const n2 = sampleNodes[i + 1];
    const s1 = profile.samples[i];
    const s2 = profile.samples[i + 1];

    const segDist2D = calculateHaversineDistanceMeters(n1.lat, n1.lng, n2.lat, n2.lng);
    totalDistance2D += segDist2D;

    const e1 = s1 ? s1.elevationMeters : null;
    const e2 = s2 ? s2.elevationMeters : null;

    if (e1 !== null && Number.isFinite(e1)) {
      if (minElev === null || e1 < minElev) minElev = e1;
      if (maxElev === null || e1 > maxElev) maxElev = e1;
    }
    if (e2 !== null && Number.isFinite(e2)) {
      if (minElev === null || e2 < minElev) minElev = e2;
      if (maxElev === null || e2 > maxElev) maxElev = e2;
    }

    let segDist3D = segDist2D;
    if (e1 !== null && e2 !== null && Number.isFinite(e1) && Number.isFinite(e2)) {
      const dH = e2 - e1;
      segDist3D = Math.sqrt(segDist2D * segDist2D + dH * dH);
    }
    totalDistance3D += segDist3D;

    const pathSlopeDeg = calculateSegmentSlopeAngleDegrees(e1, e2, segDist2D);
    const terrainSlopeDeg = segmentTerrainSlopes[i] ?? null;
    const hazard = evaluateSegmentHazardAndCrossSlope(pathSlopeDeg, terrainSlopeDeg);
    const effectiveHazardSlope = hazard.effectiveHazardSlope;
    const classified = classifySlopeSeverity(effectiveHazardSlope);

    if (hazard.isSteepCrossSlope) {
      hasSteepCrossSlope = true;
    }

    if (classified.severity === 'safe') safeSegmentCount++;
    else if (classified.severity === 'medium') mediumSegmentCount++;
    else if (classified.severity === 'danger') dangerSegmentCount++;

    if (
      effectiveHazardSlope !== null &&
      (maxSlopeAngleDeg === null || effectiveHazardSlope > maxSlopeAngleDeg)
    ) {
      maxSlopeAngleDeg = effectiveHazardSlope;
    }
    if (
      hazard.pathSlopeDeg !== null &&
      (maxPathSlopeDeg === null || hazard.pathSlopeDeg > maxPathSlopeDeg)
    ) {
      maxPathSlopeDeg = hazard.pathSlopeDeg;
    }
    if (
      hazard.terrainSlopeDeg !== null &&
      (maxTerrainSlopeDeg === null || hazard.terrainSlopeDeg > maxTerrainSlopeDeg)
    ) {
      maxTerrainSlopeDeg = hazard.terrainSlopeDeg;
    }

    segments.push({
      index: i,
      startLat: n1.lat,
      startLng: n1.lng,
      endLat: n2.lat,
      endLng: n2.lng,
      startEasting: Number(n1.easting.toFixed(1)),
      startNorthing: Number(n1.northing.toFixed(1)),
      endEasting: Number(n2.easting.toFixed(1)),
      endNorthing: Number(n2.northing.toFixed(1)),
      startElevationMeters: e1,
      endElevationMeters: e2,
      segmentDistanceMeters: Number(segDist2D.toFixed(2)),
      slopeAngleDeg: effectiveHazardSlope,
      pathSlopeDeg: hazard.pathSlopeDeg,
      terrainSlopeDeg: hazard.terrainSlopeDeg,
      effectiveHazardSlope,
      isSteepCrossSlope: hazard.isSteepCrossSlope,
      severity: classified.severity,
      colorHex: classified.colorHex,
      parentSegmentIndex: n1.parentSegmentIndex,
      routingMode: n1.routingMode,
      isFallback: Boolean(n1.isFallback),
    });
  }

  const filteredGainLoss = computeNoiseFilteredElevationGainLoss(
    profile.samples.map((s) => s.elevationMeters),
    {
      hysteresisMeters: DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
      useThreePointMovingAverage: true,
    }
  );
  const elevationGain = filteredGainLoss.elevationGain;
  const elevationLoss = filteredGainLoss.elevationLoss;

  const hasElevationData = safeSegmentCount + mediumSegmentCount + dangerSegmentCount > 0;
  const hasDangerSlope = dangerSegmentCount > 0;
  const hasMediumSlope = mediumSegmentCount > 0;

  return {
    segments,
    summary: {
      totalDistanceMeters: Number((hasElevationData ? totalDistance3D : totalDistance2D).toFixed(1)),
      totalDistance3DMeters: Number((hasElevationData ? totalDistance3D : totalDistance2D).toFixed(1)),
      totalDistance2DMeters: Number(totalDistance2D.toFixed(1)),
      elevationGainMeters: Number(elevationGain.toFixed(1)),
      elevationLossMeters: Number(elevationLoss.toFixed(1)),
      minElevationMeters: minElev !== null ? Number(minElev.toFixed(1)) : null,
      maxElevationMeters: maxElev !== null ? Number(maxElev.toFixed(1)) : null,
      maxSlopeAngleDeg,
      maxPathSlopeDeg,
      maxTerrainSlopeDeg,
      hasDangerSlope,
      hasMediumSlope,
      hasSteepCrossSlope,
      hasElevationData,
      safeSegmentCount,
      mediumSegmentCount,
      dangerSegmentCount,
      warningText: hasDangerSlope ? '⚠️ Melewati lereng >35°' : null,
    },
  };
}

// ============================================================================
// 3D TOPOGRAPHIC SURFACE DISTANCE ENGINE & ELEVATION PROFILE ANALYZER
// ============================================================================

export const OFFLINE_ELEVATION_FALLBACK_NOTICE =
  'Data elevasi offline tidak tersedia — menampilkan jarak datar (2D).';

export type RouteTopographyLatLngInput =
  | { lat: number; lng?: number; lon?: number; ele?: number | null; elevationMeters?: number | null }
  | [number, number];

export interface RouteTopographyProfilePoint {
  index: number;
  dist3D: number;
  dist2D: number;
  elev: number | null;
  slopeDeg: number | null;
  pathSlopeDeg?: number | null;
  terrainSlopeDeg?: number | null;
  effectiveHazardSlope?: number | null;
  isSteepCrossSlope?: boolean;
  severity: SlopeSeverityLevel;
  colorHex: string;
  lat: number;
  lng: number;
}

export interface RouteTopographyAnalysis {
  totalDistance3D: number;
  totalDistance2D: number;
  elevationGain: number;
  elevationLoss: number;
  minElev: number | null;
  maxElev: number | null;
  maxSlopeDeg: number | null;
  maxPathSlopeDeg?: number | null;
  maxTerrainSlopeDeg?: number | null;
  hasElevationData: boolean;
  hasDangerSlope: boolean;
  hasSteepCrossSlope: boolean;
  demSourceBadge: string;
  demSourcePref?: DemSourcePref;
  fallbackToast?: string | null;
  steepCrossSlopeWarning: string | null;
  offlineNotice: string | null;
  points: RouteTopographyProfilePoint[];
}

/**
 * Formats primary topographic distance readout:
 * - With DEM elevation data: e.g. "1.42 km (3D)" or "420 m (3D)"
 * - Without DEM elevation data (offline fallback): e.g. "1.42 km (2D)" or "420 m (2D)"
 */
export function formatSurfaceDistance3D(
  distanceMeters: number,
  hasElevationData: boolean = true,
  units: 'metric' | 'imperial' = 'metric'
): string {
  const safeMeters = Number.isFinite(distanceMeters) ? Math.max(0, distanceMeters) : 0;
  const suffix = hasElevationData ? '(3D)' : '(2D)';
  if (units === 'imperial') {
    const miles = safeMeters / 1609.344;
    if (miles >= 0.1) {
      return `${miles.toFixed(2)} mi ${suffix}`;
    }
    return `${Math.round(safeMeters * 3.280839895013123)} ft ${suffix}`;
  }
  if (safeMeters >= 1000) {
    return `${(safeMeters / 1000).toFixed(2)} km ${suffix}`;
  }
  return `${Math.round(safeMeters)} m ${suffix}`;
}

function normalizeTopographyLatLngs(
  latLngs: RouteTopographyLatLngInput[]
): Array<{ lat: number; lng: number; ele: number | null }> {
  const result: Array<{ lat: number; lng: number; ele: number | null }> = [];
  for (const pt of latLngs) {
    if (Array.isArray(pt)) {
      if (pt.length >= 2) {
        const lat = Number(pt[0]);
        const lng = Number(pt[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          result.push({ lat, lng, ele: null });
        }
      }
    } else if (pt && typeof pt === 'object') {
      const lat = Number(pt.lat);
      const lng = Number(pt.lng ?? pt.lon);
      const rawEle = pt.elevationMeters ?? pt.ele;
      const ele =
        typeof rawEle === 'number' && Number.isFinite(rawEle) && rawEle > -500 && rawEle < 9000
          ? rawEle
          : null;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        result.push({ lat, lng, ele });
      }
    }
  }
  return result;
}

/**
 * Resamples any route (Navigate To Direct, Safe Path, or Drawn/Saved Route) every ~25 meters,
 * fetches bilinearly interpolated DEM elevation via `getElevationProfile()`, samples true 2D terrain
 * slope (`getTerrainSlopeAt`) at each segment to detect cross-slope hazards (`hasSteepCrossSlope`),
 * applies 3-point moving average + 2.5m hysteresis for noise-filtered `elevationGain`/`elevationLoss`,
 * and keeps raw interpolated elevation for Min/Max labels and chart tooltips.
 */
export async function analyzeRouteTopography(
  latLngs: RouteTopographyLatLngInput[],
  options?: {
    stepMeters?: number;
    maxSamples?: number;
    zoom?: number;
    hysteresisMeters?: number;
    demSourcePref?: DemSourcePref;
    demnasTimeoutMs?: number;
  }
): Promise<RouteTopographyAnalysis> {
  const normalized = normalizeTopographyLatLngs(latLngs);
  if (normalized.length < 2) {
    return {
      totalDistance3D: 0,
      totalDistance2D: 0,
      elevationGain: 0,
      elevationLoss: 0,
      minElev: null,
      maxElev: null,
      maxSlopeDeg: null,
      maxPathSlopeDeg: null,
      maxTerrainSlopeDeg: null,
      hasElevationData: false,
      hasDangerSlope: false,
      hasSteepCrossSlope: false,
      demSourceBadge: DEM_SOURCE_BADGE_TEXT,
      demSourcePref: options?.demSourcePref,
      fallbackToast: null,
      steepCrossSlopeWarning: null,
      offlineNotice: null,
      points: normalized.map((p, idx) => ({
        index: idx,
        dist3D: 0,
        dist2D: 0,
        elev: null,
        slopeDeg: null,
        pathSlopeDeg: null,
        terrainSlopeDeg: null,
        effectiveHazardSlope: null,
        isSteepCrossSlope: false,
        severity: 'unknown',
        colorHex: SLOPE_COLOR_FALLBACK_CYAN,
        lat: p.lat,
        lng: p.lng,
      })),
    };
  }

  const baseStepMeters = Math.max(5, options?.stepMeters ?? 25);
  const maxSamples = Math.max(12, Math.min(200, options?.maxSamples ?? 72));

  // Measure total 2D length to adapt spacing & DEM tile zoom if a route is very long so we stay fast on mobile
  let rawTotal2D = 0;
  for (let i = 0; i < normalized.length - 1; i++) {
    rawTotal2D += calculateHaversineDistanceMeters(
      normalized[i].lat,
      normalized[i].lng,
      normalized[i + 1].lat,
      normalized[i + 1].lng
    );
  }
  const effectiveStepMeters =
    rawTotal2D > baseStepMeters * (maxSamples - 1)
      ? rawTotal2D / (maxSamples - 1)
      : baseStepMeters;

  const effectiveZoom =
    options?.zoom ??
    (rawTotal2D > 300_000 ? 7 : rawTotal2D > 100_000 ? 9 : rawTotal2D > 25_000 ? 11 : 14);

  // Resample route legs evenly every ~25m (or adaptive spacing on very long routes), preserving interpolated GPX <ele> if present
  const resampled: Array<{ lat: number; lng: number; ele: number | null }> = [];
  for (let i = 0; i < normalized.length - 1; i++) {
    const a = normalized[i];
    const b = normalized[i + 1];
    const legDist = calculateHaversineDistanceMeters(a.lat, a.lng, b.lat, b.lng);
    const subCount = Math.max(1, Math.round(legDist / effectiveStepMeters));
    for (let s = 0; s < subCount; s++) {
      const t = s / subCount;
      const interpEle =
        a.ele !== null && b.ele !== null
          ? Number((a.ele + (b.ele - a.ele) * t).toFixed(2))
          : s === 0
          ? a.ele
          : null;
      resampled.push({
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
        ele: interpEle,
      });
    }
  }
  resampled.push(normalized[normalized.length - 1]);

  // Multi-tier elevation profile: respects DemSourcePref ('auto' | 'demnas' | 'terrarium' | 'gpx')
  const elevationProfile = await getElevationProfile(
    resampled.map((p) => ({ lat: p.lat, lng: p.lng, ele: p.ele })),
    {
      zoom: effectiveZoom,
      timeoutMs: 1200,
      demSourcePref: options?.demSourcePref,
      demnasTimeoutMs: options?.demnasTimeoutMs,
    }
  );

  const hasAnyValidElev = elevationProfile.samples.some(
    (s) => s.elevationMeters !== null && Number.isFinite(s.elevationMeters)
  );
  const usedDemnas = elevationProfile.demSource === 'demnas_big';
  const usedGpxOnly = elevationProfile.demSource === 'gpx_ele';

  // Compute true 2D terrain slope at each sample point using batched DEMNAS or fast Terrarium Bilinear
  let pointTerrainSlopes: Array<number | null> = new Array(resampled.length).fill(null);
  if (hasAnyValidElev && !usedGpxOnly) {
    const slopeQueryPoints = resampled.map((pt, idx) => {
      if (idx === 0) {
        return { lat: pt.lat, lng: pt.lng };
      }
      const prev = resampled[idx - 1];
      return {
        lat: (prev.lat + pt.lat) / 2,
        lng: (prev.lng + pt.lng) / 2,
      };
    });
    pointTerrainSlopes = await getTerrainSlopesForPoints(slopeQueryPoints, {
      stepMeters: DEFAULT_TERRAIN_SLOPE_STEP_METERS,
      zoom: effectiveZoom,
      timeoutMs: usedDemnas ? 4000 : 900,
      preferDemnas: usedDemnas,
    });
  }

  let totalDistance2D = 0;
  let totalDistance3D = 0;
  let minElev: number | null = null;
  let maxElev: number | null = null;
  let maxSlopeDeg: number | null = null;
  let maxPathSlopeDeg: number | null = null;
  let maxTerrainSlopeDeg: number | null = null;
  let validElevCount = 0;
  let hasDangerSlope = false;
  let hasSteepCrossSlope = false;

  const profilePoints: RouteTopographyProfilePoint[] = [];
  const rawInterpolatedElevs: Array<number | null> = [];

  for (let i = 0; i < resampled.length; i++) {
    const pt = resampled[i];
    const elevRaw = elevationProfile.samples[i]?.elevationMeters ?? null;
    const elev = elevRaw !== null && Number.isFinite(elevRaw) ? Number(elevRaw.toFixed(1)) : null;
    rawInterpolatedElevs.push(elevRaw);

    if (elev !== null) {
      validElevCount++;
      if (minElev === null || elev < minElev) minElev = elev;
      if (maxElev === null || elev > maxElev) maxElev = elev;
    }

    if (i === 0) {
      const tSlope0 = pointTerrainSlopes[0];
      const hazard0 = evaluateSegmentHazardAndCrossSlope(elev !== null ? 0 : null, tSlope0);
      const class0 = classifySlopeSeverity(hazard0.effectiveHazardSlope);
      profilePoints.push({
        index: 0,
        dist3D: 0,
        dist2D: 0,
        elev,
        slopeDeg: hazard0.effectiveHazardSlope,
        pathSlopeDeg: hazard0.pathSlopeDeg,
        terrainSlopeDeg: hazard0.terrainSlopeDeg,
        effectiveHazardSlope: hazard0.effectiveHazardSlope,
        isSteepCrossSlope: hazard0.isSteepCrossSlope,
        severity: elev !== null ? class0.severity : 'unknown',
        colorHex: elev !== null ? class0.colorHex : SLOPE_COLOR_FALLBACK_CYAN,
        lat: pt.lat,
        lng: pt.lng,
      });
      continue;
    }

    const prevPt = resampled[i - 1];
    const prevElev = profilePoints[i - 1].elev;
    const d2D = calculateHaversineDistanceMeters(prevPt.lat, prevPt.lng, pt.lat, pt.lng);
    totalDistance2D += d2D;

    let d3D = d2D;
    let pathSlopeDeg: number | null = null;

    if (prevElev !== null && elev !== null) {
      const dH = elev - prevElev;
      d3D = Math.sqrt(d2D * d2D + dH * dH);

      if (d2D > 0.001) {
        pathSlopeDeg = Number((Math.atan(Math.abs(dH) / d2D) * (180 / Math.PI)).toFixed(1));
      } else {
        pathSlopeDeg = 0;
      }
    }

    totalDistance3D += d3D;

    const terrainSlopeDeg = pointTerrainSlopes[i];
    const hazard = evaluateSegmentHazardAndCrossSlope(pathSlopeDeg, terrainSlopeDeg);
    const effectiveHazardSlope = hazard.effectiveHazardSlope;
    const classified = classifySlopeSeverity(effectiveHazardSlope);

    if (classified.severity === 'danger') {
      hasDangerSlope = true;
    }
    if (hazard.isSteepCrossSlope) {
      hasSteepCrossSlope = true;
    }

    if (
      effectiveHazardSlope !== null &&
      (maxSlopeDeg === null || effectiveHazardSlope > maxSlopeDeg)
    ) {
      maxSlopeDeg = effectiveHazardSlope;
    }
    if (
      hazard.pathSlopeDeg !== null &&
      (maxPathSlopeDeg === null || hazard.pathSlopeDeg > maxPathSlopeDeg)
    ) {
      maxPathSlopeDeg = hazard.pathSlopeDeg;
    }
    if (
      hazard.terrainSlopeDeg !== null &&
      (maxTerrainSlopeDeg === null || hazard.terrainSlopeDeg > maxTerrainSlopeDeg)
    ) {
      maxTerrainSlopeDeg = hazard.terrainSlopeDeg;
    }

    profilePoints.push({
      index: i,
      dist3D: Number(totalDistance3D.toFixed(2)),
      dist2D: Number(totalDistance2D.toFixed(2)),
      elev,
      slopeDeg: effectiveHazardSlope,
      pathSlopeDeg: hazard.pathSlopeDeg,
      terrainSlopeDeg: hazard.terrainSlopeDeg,
      effectiveHazardSlope,
      isSteepCrossSlope: hazard.isSteepCrossSlope,
      severity: classified.severity,
      colorHex: classified.colorHex,
      lat: pt.lat,
      lng: pt.lng,
    });
  }

  // 3. NOISE-FILTERED ELEVATION GAIN & LOSS (3-POINT MOVING AVERAGE + 2.5M HYSTERESIS)
  const filteredGainLoss = computeNoiseFilteredElevationGainLoss(rawInterpolatedElevs, {
    hysteresisMeters: options?.hysteresisMeters ?? DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
    useThreePointMovingAverage: true,
  });

  const hasElevationData = validElevCount >= 2;
  const finalTotal3D = hasElevationData ? totalDistance3D : totalDistance2D;

  return {
    totalDistance3D: Number(finalTotal3D.toFixed(2)),
    totalDistance2D: Number(totalDistance2D.toFixed(2)),
    elevationGain: hasElevationData ? filteredGainLoss.elevationGain : 0,
    elevationLoss: hasElevationData ? filteredGainLoss.elevationLoss : 0,
    minElev,
    maxElev,
    maxSlopeDeg,
    maxPathSlopeDeg,
    maxTerrainSlopeDeg,
    hasElevationData,
    hasDangerSlope,
    hasSteepCrossSlope,
    demSourceBadge: elevationProfile.demSourceBadge || DEM_SOURCE_BADGE_TEXT,
    demSourcePref: elevationProfile.appliedPref,
    fallbackToast: elevationProfile.fallbackToast ?? null,
    steepCrossSlopeWarning: hasSteepCrossSlope ? STEEP_CROSS_SLOPE_WARNING_TEXT : null,
    offlineNotice: hasElevationData ? null : OFFLINE_ELEVATION_FALLBACK_NOTICE,
    points: profilePoints,
  };
}

/**
 * Formats an inline segment 3D distance label in Gaia GPS style:
 * - < 1000m: e.g. `331.8 m`, `929.5 m`
 * - >= 1000m: e.g. `1.2 km`, `2.45 km`
 */
export function formatGaiaSegmentDistanceLabel(
  distanceMeters: number,
  units: 'metric' | 'imperial' = 'metric'
): string {
  const safe = Number.isFinite(distanceMeters) ? Math.max(0, distanceMeters) : 0;
  if (units === 'imperial') {
    const miles = safe / 1609.344;
    if (miles >= 0.1) {
      const formattedMi = miles >= 10 ? miles.toFixed(1) : Number(miles.toFixed(2)).toString();
      return `${formattedMi.includes('.') ? formattedMi : miles.toFixed(1)} mi`;
    }
    const feet = safe * 3.280839895013123;
    return `${Math.round(feet)} ft`;
  }
  if (safe >= 1000) {
    const km = safe / 1000;
    const formattedKm = km >= 10 ? km.toFixed(1) : Number(km.toFixed(2)).toString();
    return `${formattedKm.includes('.') ? formattedKm : km.toFixed(1)} km`;
  }
  return `${safe.toFixed(1)} m`;
}

/**
 * Computes an upright, readable rotation angle in degrees `[-90, 90]` for an inline text label
 * placed along a screen segment from `(x1, y1)` to `(x2, y2)`.
 */
export function computeReadableSegmentLabelAngleDeg(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.hypot(dx, dy) < 1e-3) return 0;
  let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angleDeg > 90) angleDeg -= 180;
  if (angleDeg < -90) angleDeg += 180;
  return Number(angleDeg.toFixed(2));
}

export interface GaiaXAxisTick {
  distMeters: number;
  kmValue: number;
  label: string;
  ratio: number;
}

/**
 * Computes clean evenly spaced X-axis kilometer (or mile) ticks directly below the Gaia-style elevation chart:
 * e.g. `0.25`, `0.5`, `0.75`, `1`, `1.25` ...
 */
export function computeGaiaXAxisKilometerTicks(
  totalDistanceMeters: number,
  units: 'metric' | 'imperial' = 'metric'
): GaiaXAxisTick[] {
  const safeTotal = Number.isFinite(totalDistanceMeters) ? Math.max(1, totalDistanceMeters) : 1000;
  const metersPerMajorUnit = units === 'imperial' ? 1609.344 : 1000;
  const totalMajor = safeTotal / metersPerMajorUnit;

  let stepMajor = 0.25;
  if (totalMajor <= 0.35) stepMajor = 0.05;
  else if (totalMajor <= 0.8) stepMajor = 0.1;
  else if (totalMajor <= 2.2) stepMajor = 0.25;
  else if (totalMajor <= 5.0) stepMajor = 0.5;
  else if (totalMajor <= 12.0) stepMajor = 1;
  else if (totalMajor <= 25.0) stepMajor = 2.5;
  else stepMajor = Math.max(5, Math.ceil(totalMajor / 6));

  const ticks: GaiaXAxisTick[] = [];
  for (let val = stepMajor; val <= totalMajor + 1e-6; val = Number((val + stepMajor).toFixed(4))) {
    const distMeters = val * metersPerMajorUnit;
    const ratio = Math.max(0, Math.min(1, distMeters / safeTotal));
    // Avoid crowding the very right edge if too close to 100%
    if (ratio > 0.97 && ticks.length >= 2) break;
    const label = Number(val.toFixed(2)).toString();
    ticks.push({
      distMeters,
      kmValue: val,
      label,
      ratio,
    });
  }

  if (ticks.length === 0) {
    const midVal = Number((totalMajor / 2).toFixed(2));
    ticks.push({
      distMeters: safeTotal / 2,
      kmValue: midVal,
      label: midVal > 0 ? midVal.toString() : '0.25',
      ratio: 0.5,
    });
  }

  return ticks;
}

/**
 * Formats right-aligned Y-axis elevation labels inside the Gaia chart (e.g., `2,700 m` or `8,858 ft`).
 */
export function formatGaiaElevationYAxisLabel(
  elevMeters: number | null | undefined,
  units: 'metric' | 'imperial' = 'metric'
): string {
  if (elevMeters === null || elevMeters === undefined || !Number.isFinite(elevMeters)) {
    return units === 'imperial' ? '0 ft' : '0 m';
  }
  if (units === 'imperial') {
    const feet = Math.round(elevMeters * 3.280839895013123);
    return `${feet.toLocaleString('en-US')} ft`;
  }
  return `${Math.round(elevMeters).toLocaleString('en-US')} m`;
}

/**
 * Formats the compact bottom summary strip metrics in Gaia GPS style:
 * `[Total 3D Distance]  +[Gain] m (-[Loss] m)` (or `mi` / `ft` when `units === 'imperial'`).
 */
export function formatGaiaCompactSummaryMetrics(params: {
  totalDistanceMeters: number;
  elevationGainMeters: number;
  elevationLossMeters: number;
  units?: 'metric' | 'imperial';
}): {
  distanceText: string;
  gainText: string;
  lossText: string;
  combinedText: string;
} {
  const units = params.units ?? 'metric';
  const safeDist = Number.isFinite(params.totalDistanceMeters)
    ? Math.max(0, params.totalDistanceMeters)
    : 0;
  let distanceText: string;
  if (units === 'imperial') {
    const miles = safeDist / 1609.344;
    distanceText =
      miles >= 0.1
        ? `${miles.toFixed(miles >= 10 ? 1 : 2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')} mi`
        : `${Math.round(safeDist * 3.280839895013123)} ft`;
  } else {
    distanceText =
      safeDist >= 1000
        ? `${(safeDist / 1000).toFixed(safeDist >= 10000 ? 1 : 2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')} km`
        : `${Math.round(safeDist)} m`;
  }
  const factorElev = units === 'imperial' ? 3.280839895013123 : 1;
  const elevSuffix = units === 'imperial' ? 'ft' : 'm';
  const gainVal = Math.round(
    (Number.isFinite(params.elevationGainMeters) ? Math.max(0, params.elevationGainMeters) : 0) *
      factorElev
  );
  const lossVal = Math.round(
    (Number.isFinite(params.elevationLossMeters) ? Math.max(0, params.elevationLossMeters) : 0) *
      factorElev
  );
  const gainText = `+${gainVal} ${elevSuffix}`;
  const lossText = `(-${lossVal} ${elevSuffix})`;
  return {
    distanceText,
    gainText,
    lossText,
    combinedText: `${distanceText}  ${gainText} ${lossText}`,
  };
}

export const TRACKLOG_SOLID_RED_FALLBACK_HEX = '#EF4444';
export const DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS = 28;

/**
 * Resamples/smooths a recorded or imported GPS tracklog along its cumulative 2D path
 * at uniform ~25–30m intervals (default 28m) before DEM slope analysis.
 * - Consolidates closely spaced GPS points (e.g. 5m–10m fixes) into ~28m intervals so slope colors
 *   transition cleanly and realistically without flickering every 10 meters.
 * - Subdivides long straight segments (>28m) into ~28m intervals.
 * - Always preserves the exact start and end coordinates.
 */
export function resampleTracklogForSlopeIntervals(
  latLngs: RouteTopographyLatLngInput[],
  intervalMeters: number = DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS
): Array<{ lat: number; lng: number }> {
  const normalized = normalizeTopographyLatLngs(latLngs);
  if (normalized.length <= 1) {
    return normalized;
  }

  const targetStep = Math.max(15, Math.min(50, intervalMeters));
  const result: Array<{ lat: number; lng: number }> = [
    { lat: normalized[0].lat, lng: normalized[0].lng },
  ];

  let distSinceLastSample = 0;

  for (let i = 0; i < normalized.length - 1; i++) {
    let curLat = normalized[i].lat;
    let curLng = normalized[i].lng;
    const endLat = normalized[i + 1].lat;
    const endLng = normalized[i + 1].lng;

    let segRemaining = calculateHaversineDistanceMeters(curLat, curLng, endLat, endLng);
    if (segRemaining <= 1e-6) {
      continue;
    }

    while (distSinceLastSample + segRemaining >= targetStep) {
      const needed = targetStep - distSinceLastSample;
      const ratio = Math.max(0, Math.min(1, needed / segRemaining));
      curLat = curLat + (endLat - curLat) * ratio;
      curLng = curLng + (endLng - curLng) * ratio;
      result.push({ lat: curLat, lng: curLng });
      segRemaining = Math.max(0, segRemaining - needed);
      distSinceLastSample = 0;
    }

    distSinceLastSample += segRemaining;
  }

  const finalPt = normalized[normalized.length - 1];
  const lastEmitted = result[result.length - 1];
  const tailDist = calculateHaversineDistanceMeters(
    lastEmitted.lat,
    lastEmitted.lng,
    finalPt.lat,
    finalPt.lng
  );

  if (result.length === 1) {
    result.push({ lat: finalPt.lat, lng: finalPt.lng });
  } else if (tailDist > 1e-3) {
    // If the leftover tail is very short (<35% of targetStep) and we already have >= 2 samples,
    // snap the last emitted sample to the exact endpoint to avoid a tiny flickering tail segment.
    if (tailDist < targetStep * 0.35 && result.length >= 2) {
      result[result.length - 1] = { lat: finalPt.lat, lng: finalPt.lng };
    } else {
      result.push({ lat: finalPt.lat, lng: finalPt.lng });
    }
  }

  return result;
}

/**
 * Computes 3-color DEM slope angle styling (Green <=20°, Yellow/Amber 21°–35°, Red >35°) for a saved
 * or completed Tracklog by resampling coordinates over ~25–30m intervals and passing them through
 * `analyzeRouteTopography()` (AWS Terrarium DEM via `elevationService.ts`, NEVER raw noisy GPS altitude).
 * - OFFLINE FALLBACK: When offline and DEM tiles are not cached (`!topo.hasElevationData`),
 *   gracefully returns solid red (`#EF4444`) segments without errors.
 */
export async function computeTracklogDemSlopeAnalysis(params: {
  points: RouteVertex[];
  zone?: number;
  isSouthHemi?: boolean;
  datum?: GeodeticDatum;
  stepMeters?: number;
  zoom?: number;
}): Promise<{
  segments: DrawnRouteSlopeSegment[];
  summary: DrawnRouteSlopeSummary;
  topography: RouteTopographyAnalysis;
}> {
  const { points } = params;
  const zone = params.zone || 49;
  const isSouthHemi = params.isSouthHemi ?? true;
  const datum = params.datum || 'WGS84';
  const stepMeters = Math.max(20, Math.min(40, params.stepMeters ?? DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS));

  if (!Array.isArray(points) || points.length < 2) {
    const emptyTopo = await analyzeRouteTopography([], { stepMeters, zoom: params.zoom });
    return {
      segments: [],
      summary: {
        totalDistanceMeters: 0,
        maxSlopeAngleDeg: null,
        hasDangerSlope: false,
        hasMediumSlope: false,
        hasElevationData: false,
        safeSegmentCount: 0,
        mediumSegmentCount: 0,
        dangerSegmentCount: 0,
        warningText: null,
      },
      topography: emptyTopo,
    };
  }

  // Extract geographic (lat, lng) coordinates ONLY (ignoring noisy raw GPS elevationMeters)
  const rawLatLngs: Array<{ lat: number; lng: number }> = points.map((pt) => {
    if (
      typeof pt.lat === 'number' &&
      Number.isFinite(pt.lat) &&
      typeof pt.lon === 'number' &&
      Number.isFinite(pt.lon)
    ) {
      return { lat: pt.lat, lng: pt.lon };
    }
    const geo = utmToLatLon(pt.easting, pt.northing, zone, isSouthHemi, datum);
    return { lat: geo.lat, lng: geo.lon };
  });

  // Smooth/sample coordinates at ~25-30m intervals so slope transitions never flicker every 10m
  const sampledLatLngs = resampleTracklogForSlopeIntervals(rawLatLngs, stepMeters);

  // Run through analyzeRouteTopography() (AWS Terrarium DEM via elevationService.ts)
  const topo = await analyzeRouteTopography(sampledLatLngs, {
    stepMeters,
    zoom: params.zoom,
  });

  const segments: DrawnRouteSlopeSegment[] = [];
  let safeSegmentCount = 0;
  let mediumSegmentCount = 0;
  let dangerSegmentCount = 0;

  for (let i = 0; i < topo.points.length - 1; i++) {
    const p1 = topo.points[i];
    const p2 = topo.points[i + 1];
    const [e1, n1] = latLonToUtm(p1.lat, p1.lng, zone, isSouthHemi, datum);
    const [e2, n2] = latLonToUtm(p2.lat, p2.lng, zone, isSouthHemi, datum);
    const segDist2D = Math.max(0, p2.dist2D - p1.dist2D);

    const hasSegElev =
      topo.hasElevationData && p2.severity !== 'unknown' && p2.slopeDeg !== null;
    const segSeverity: SlopeSeverityLevel = hasSegElev ? p2.severity : 'unknown';
    const segColorHex = hasSegElev ? p2.colorHex : TRACKLOG_SOLID_RED_FALLBACK_HEX;

    if (segSeverity === 'safe') safeSegmentCount++;
    else if (segSeverity === 'medium') mediumSegmentCount++;
    else if (segSeverity === 'danger') dangerSegmentCount++;

    segments.push({
      index: i,
      startLat: p1.lat,
      startLng: p1.lng,
      endLat: p2.lat,
      endLng: p2.lng,
      startEasting: Number(e1.toFixed(1)),
      startNorthing: Number(n1.toFixed(1)),
      endEasting: Number(e2.toFixed(1)),
      endNorthing: Number(n2.toFixed(1)),
      startElevationMeters: p1.elev,
      endElevationMeters: p2.elev,
      segmentDistanceMeters: Number(segDist2D.toFixed(2)),
      slopeAngleDeg: p2.slopeDeg,
      pathSlopeDeg: p2.pathSlopeDeg ?? null,
      terrainSlopeDeg: p2.terrainSlopeDeg ?? null,
      effectiveHazardSlope: p2.effectiveHazardSlope ?? p2.slopeDeg,
      isSteepCrossSlope: Boolean(p2.isSteepCrossSlope),
      severity: segSeverity,
      colorHex: segColorHex,
      isFallback: false,
    });
  }

  const hasElevationData = topo.hasElevationData && (safeSegmentCount + mediumSegmentCount + dangerSegmentCount > 0);
  const hasDangerSlope = dangerSegmentCount > 0;
  const hasMediumSlope = mediumSegmentCount > 0;

  return {
    segments,
    summary: {
      totalDistanceMeters: Number((hasElevationData ? topo.totalDistance3D : topo.totalDistance2D).toFixed(1)),
      totalDistance3DMeters: Number((hasElevationData ? topo.totalDistance3D : topo.totalDistance2D).toFixed(1)),
      totalDistance2DMeters: Number(topo.totalDistance2D.toFixed(1)),
      elevationGainMeters: Number(topo.elevationGain.toFixed(1)),
      elevationLossMeters: Number(topo.elevationLoss.toFixed(1)),
      minElevationMeters: topo.minElev !== null ? Number(topo.minElev.toFixed(1)) : null,
      maxElevationMeters: topo.maxElev !== null ? Number(topo.maxElev.toFixed(1)) : null,
      maxSlopeAngleDeg: topo.maxSlopeDeg,
      maxPathSlopeDeg: topo.maxPathSlopeDeg ?? null,
      maxTerrainSlopeDeg: topo.maxTerrainSlopeDeg ?? null,
      hasDangerSlope,
      hasMediumSlope,
      hasSteepCrossSlope: topo.hasSteepCrossSlope,
      hasElevationData,
      safeSegmentCount,
      mediumSegmentCount,
      dangerSegmentCount,
      warningText: hasDangerSlope ? '⚠️ Melewati lereng >35°' : null,
    },
    topography: topo,
  };
}






