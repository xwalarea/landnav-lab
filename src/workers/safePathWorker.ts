/**
 * Pure A* Least-Cost Pathfinding & Douglas-Peucker Path Simplification
 * Used inside `safePathWorker.ts` (Web Worker) and re-exported for unit tests.
 */

export const SAFE_PATH_MAX_DISTANCE_METERS = 3500;
export const SAFE_PATH_TURN_ADVANCE_RADIUS_METERS = 20;
export const SAFE_PATH_DISTANCE_GUARD_TOAST =
  'Jarak terlalu jauh untuk Safe Path di HP, gunakan titik antara / Direct';
export const SAFE_PATH_SAFETY_DISCLAIMER =
  'Estimasi berdasarkan DEM — tetap verifikasi tebing sempit, sungai & vegetasi di lapangan.';

export type NavigateToPathMode = 'direct' | 'safe_path';

export type SafePathSlopeSeverity = 'safe' | 'medium' | 'danger' | 'unknown';

export const SAFE_PATH_COLOR_GREEN = '#22c55e';
export const SAFE_PATH_COLOR_YELLOW = '#eab308';
export const SAFE_PATH_COLOR_RED = '#ef4444';
export const SAFE_PATH_COLOR_FALLBACK = '#06b6d4';

export interface SafePathTurnPoint {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number | null;
  distanceFromStartMeters: number;
  turnAngleDeg: number;
  isFinalTarget: boolean;
}

export interface SafePathLegSegment {
  index: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  startElevationMeters: number | null;
  endElevationMeters: number | null;
  segmentDistanceMeters: number;
  slopeAngleDeg: number | null;
  severity: SafePathSlopeSeverity;
  colorHex: string;
}

export interface SafePathWorkerGridRequest {
  requestId: string;
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  northLat: number;
  southLat: number;
  westLng: number;
  eastLng: number;
  rows: number;
  cols: number;
  cellSizeMeters: number;
  /** Row-major Float32Array (or number[]) of size rows * cols; NaN indicates missing elevation */
  elevations: Float32Array | number[];
  douglasPeuckerEpsilonMeters?: number;
}

export interface SafePathComputationResult {
  requestId: string;
  success: boolean;
  errorReason: string | null;
  originLat: number;
  originLng: number;
  targetLat: number;
  targetLng: number;
  directDistanceMeters: number;
  totalPathDistanceMeters: number;
  waypoints: Array<{
    lat: number;
    lng: number;
    elevationMeters: number | null;
  }>;
  turnPoints: SafePathTurnPoint[];
  segments: SafePathLegSegment[];
  maxSlopeAngleDeg: number | null;
  hasDangerSlope: boolean;
  hasMediumSlope: boolean;
  safeSegmentCount: number;
  mediumSegmentCount: number;
  dangerSegmentCount: number;
  hasElevationData: boolean;
  disclaimerText: string;
}

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Exact slope angle formula: `angle = Math.atan(Math.abs(elev2 - elev1) / segmentDistance) * (180 / Math.PI)`
 */
export function computeSlopeAngleDeg(
  elev1: number | null | undefined,
  elev2: number | null | undefined,
  distanceMeters: number
): number | null {
  if (
    elev1 === null ||
    elev1 === undefined ||
    elev2 === null ||
    elev2 === undefined ||
    !Number.isFinite(elev1) ||
    !Number.isFinite(elev2) ||
    !Number.isFinite(distanceMeters) ||
    distanceMeters <= 0.01
  ) {
    return null;
  }
  const angle = Math.atan(Math.abs(elev2 - elev1) / distanceMeters) * (180 / Math.PI);
  return Number(angle.toFixed(2));
}

/**
 * Classifies a slope angle in degrees into Green (0°–20°), Yellow (21°–35°), or Red (>35°).
 */
export function classifySafePathSlope(slopeAngleDeg: number | null | undefined): {
  severity: SafePathSlopeSeverity;
  colorHex: string;
} {
  if (slopeAngleDeg === null || slopeAngleDeg === undefined || !Number.isFinite(slopeAngleDeg)) {
    return { severity: 'unknown', colorHex: SAFE_PATH_COLOR_FALLBACK };
  }
  const a = Math.abs(slopeAngleDeg);
  if (a > 35) {
    return { severity: 'danger', colorHex: SAFE_PATH_COLOR_RED };
  }
  if (a > 20) {
    return { severity: 'medium', colorHex: SAFE_PATH_COLOR_YELLOW };
  }
  return { severity: 'safe', colorHex: SAFE_PATH_COLOR_GREEN };
}

/**
 * Computes the A* movement cost multiplier for a given slope angle in degrees:
 * - 0°–20°: Normal cost (`1x`)
 * - 21°–35°: Moderate penalty (`3x–5x`, scaled smoothly from 3x at 21° to 5x at 35°)
 * - >35°: Extreme penalty (`50x` / avoid unless no other path exists)
 */
export function computeSlopeMovementCostMultiplier(slopeAngleDeg: number | null | undefined): number {
  if (slopeAngleDeg === null || slopeAngleDeg === undefined || !Number.isFinite(slopeAngleDeg)) {
    return 1.25;
  }
  const angle = Math.abs(slopeAngleDeg);
  if (angle <= 20) {
    return 1.0;
  }
  if (angle <= 35) {
    const ratio = (angle - 20) / 15; // 0.0 at 20°, 1.0 at 35°
    return Number((3.0 + ratio * 2.0).toFixed(3)); // 3x to 5x
  }
  // > 35°: Extreme penalty (50x base + extra gradient so A* still prefers 38° over 65° if forced)
  return Number((50.0 + Math.min(50, (angle - 35) * 1.5)).toFixed(3));
}

/**
 * Perpendicular distance in meters from a point `P` to line segment `A -> B` in local equirectangular projection.
 */
function perpendicularDistanceMeters(
  p: { lat: number; lng: number },
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const meanLatRad = (((a.lat + b.lat + p.lat) / 3) * Math.PI) / 180;
  const metersPerDegLat = 111132.92;
  const metersPerDegLng = 111412.84 * Math.cos(meanLatRad);

  const px = (p.lng - a.lng) * metersPerDegLng;
  const py = (p.lat - a.lat) * metersPerDegLat;
  const bx = (b.lng - a.lng) * metersPerDegLng;
  const by = (b.lat - a.lat) * metersPerDegLat;

  const segLenSq = bx * bx + by * by;
  if (segLenSq <= 1e-6) {
    return Math.hypot(px, py);
  }
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / segLenSq));
  const projX = t * bx;
  const projY = t * by;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Simplifies a grid polyline using the Ramer-Douglas-Peucker algorithm (with tolerance in meters)
 * so the A* path becomes clean, readable tactical route legs instead of jagged zigzag grid pixels.
 */
export function simplifyPathDouglasPeucker<
  T extends { lat: number; lng: number; elevationMeters?: number | null }
>(points: T[], epsilonMeters: number = 14): T[] {
  if (!Array.isArray(points) || points.length <= 2) {
    return points ? [...points] : [];
  }
  const eps = Math.max(1, epsilonMeters);

  function rdpRecursive(slice: T[]): T[] {
    if (slice.length <= 2) return slice;
    const first = slice[0];
    const last = slice[slice.length - 1];
    let maxDist = -1;
    let splitIdx = -1;

    for (let i = 1; i < slice.length - 1; i++) {
      const dist = perpendicularDistanceMeters(slice[i], first, last);
      if (dist > maxDist) {
        maxDist = dist;
        splitIdx = i;
      }
    }

    if (maxDist > eps && splitIdx > 0) {
      const left = rdpRecursive(slice.slice(0, splitIdx + 1));
      const right = rdpRecursive(slice.slice(splitIdx));
      return [...left.slice(0, -1), ...right];
    }
    return [first, last];
  }

  return rdpRecursive(points);
}

/**
 * Computes initial true azimuth (0°–360°) from point 1 to point 2.
 */
function forwardAzimuthDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return ((toDeg(Math.atan2(y, x)) % 360) + 360) % 360;
}

/**
 * Runs the 8-direction A* Least-Cost Pathfinding algorithm on an elevation grid,
 * simplifies the path with Douglas-Peucker, and returns color-coded segments + major turn waypoints.
 */
export function runAStarSafePathOnElevationGrid(
  req: SafePathWorkerGridRequest
): SafePathComputationResult {
  const directDistanceMeters = haversineMeters(
    req.originLat,
    req.originLng,
    req.targetLat,
    req.targetLng
  );

  // Enforce tactical distance guard (<= 3.5 km)
  if (directDistanceMeters > SAFE_PATH_MAX_DISTANCE_METERS) {
    return {
      requestId: req.requestId,
      success: false,
      errorReason: SAFE_PATH_DISTANCE_GUARD_TOAST,
      originLat: req.originLat,
      originLng: req.originLng,
      targetLat: req.targetLat,
      targetLng: req.targetLng,
      directDistanceMeters: Number(directDistanceMeters.toFixed(2)),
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

  const rows = Math.max(2, Math.round(req.rows));
  const cols = Math.max(2, Math.round(req.cols));
  const totalCells = rows * cols;
  const elevations = req.elevations;

  const latSpan = req.northLat - req.southLat;
  const lngSpan = req.eastLng - req.westLng;

  const rowToLat = (r: number): number =>
    req.northLat - (r / Math.max(1, rows - 1)) * latSpan;
  const colToLng = (c: number): number =>
    req.westLng + (c / Math.max(1, cols - 1)) * lngSpan;

  const latToRow = (lat: number): number => {
    if (Math.abs(latSpan) < 1e-9) return 0;
    const norm = (req.northLat - lat) / latSpan;
    return Math.max(0, Math.min(rows - 1, Math.round(norm * (rows - 1))));
  };
  const lngToCol = (lng: number): number => {
    if (Math.abs(lngSpan) < 1e-9) return 0;
    const norm = (lng - req.westLng) / lngSpan;
    return Math.max(0, Math.min(cols - 1, Math.round(norm * (cols - 1))));
  };

  const getCellElev = (r: number, c: number): number | null => {
    const idx = r * cols + c;
    if (idx < 0 || idx >= elevations.length) return null;
    const val = elevations[idx];
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  };

  let validElevCount = 0;
  for (let i = 0; i < Math.min(totalCells, elevations.length); i++) {
    if (typeof elevations[i] === 'number' && Number.isFinite(elevations[i])) {
      validElevCount++;
    }
  }
  const hasElevationData = validElevCount > 0;

  const startRow = latToRow(req.originLat);
  const startCol = lngToCol(req.originLng);
  const goalRow = latToRow(req.targetLat);
  const goalCol = lngToCol(req.targetLng);

  const startIdx = startRow * cols + startCol;
  const goalIdx = goalRow * cols + goalCol;

  const gScore = new Float64Array(totalCells);
  const fScore = new Float64Array(totalCells);
  const cameFrom = new Int32Array(totalCells);
  const closed = new Uint8Array(totalCells);

  for (let i = 0; i < totalCells; i++) {
    gScore[i] = Number.POSITIVE_INFINITY;
    fScore[i] = Number.POSITIVE_INFINITY;
    cameFrom[i] = -1;
  }

  const cellSize = Math.max(5, req.cellSizeMeters || 25);
  const heuristic = (r: number, c: number): number => {
    return Math.hypot(r - goalRow, c - goalCol) * cellSize;
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = heuristic(startRow, startCol);

  // Lightweight binary min-heap for A* open set
  const heapNodes: number[] = [startIdx];
  const heapPush = (nodeIdx: number) => {
    heapNodes.push(nodeIdx);
    let i = heapNodes.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (fScore[heapNodes[i]] >= fScore[heapNodes[parent]]) break;
      const tmp = heapNodes[i];
      heapNodes[i] = heapNodes[parent];
      heapNodes[parent] = tmp;
      i = parent;
    }
  };

  const heapPop = (): number | undefined => {
    if (heapNodes.length === 0) return undefined;
    const top = heapNodes[0];
    const last = heapNodes.pop()!;
    if (heapNodes.length > 0) {
      heapNodes[0] = last;
      let i = 0;
      const n = heapNodes.length;
      while (true) {
        let smallest = i;
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        if (left < n && fScore[heapNodes[left]] < fScore[heapNodes[smallest]]) {
          smallest = left;
        }
        if (right < n && fScore[heapNodes[right]] < fScore[heapNodes[smallest]]) {
          smallest = right;
        }
        if (smallest === i) break;
        const tmp = heapNodes[i];
        heapNodes[i] = heapNodes[smallest];
        heapNodes[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  // 8-connected neighborhood
  const dRows = [-1, -1, -1, 0, 0, 1, 1, 1];
  const dCols = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dStepMult = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];

  while (heapNodes.length > 0) {
    const currentIdx = heapPop()!;
    if (currentIdx === goalIdx) {
      break;
    }
    if (closed[currentIdx]) continue;
    closed[currentIdx] = 1;

    const cRow = Math.floor(currentIdx / cols);
    const cCol = currentIdx % cols;
    const cElev = getCellElev(cRow, cCol);

    for (let dir = 0; dir < 8; dir++) {
      const nRow = cRow + dRows[dir];
      const nCol = cCol + dCols[dir];
      if (nRow < 0 || nRow >= rows || nCol < 0 || nCol >= cols) continue;

      const nIdx = nRow * cols + nCol;
      if (closed[nIdx]) continue;

      const stepDistanceMeters = cellSize * dStepMult[dir];
      const nElev = getCellElev(nRow, nCol);
      const slopeDeg = computeSlopeAngleDeg(cElev, nElev, stepDistanceMeters);
      const costMultiplier = computeSlopeMovementCostMultiplier(slopeDeg);
      const stepCost = stepDistanceMeters * costMultiplier;

      const tentativeG = gScore[currentIdx] + stepCost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = currentIdx;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + heuristic(nRow, nCol);
        heapPush(nIdx);
      }
    }
  }

  // Reconstruct raw grid path
  const rawGridIndices: number[] = [];
  if (cameFrom[goalIdx] !== -1 || startIdx === goalIdx) {
    let curr = goalIdx;
    while (curr !== -1) {
      rawGridIndices.push(curr);
      if (curr === startIdx) break;
      curr = cameFrom[curr];
    }
    rawGridIndices.reverse();
  } else {
    rawGridIndices.push(startIdx, goalIdx);
  }

  const rawPoints: Array<{ lat: number; lng: number; elevationMeters: number | null }> =
    rawGridIndices.map((idx, i) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const isFirst = i === 0;
      const isLast = i === rawGridIndices.length - 1;
      return {
        lat: isFirst ? req.originLat : isLast ? req.targetLat : rowToLat(r),
        lng: isFirst ? req.originLng : isLast ? req.targetLng : colToLng(c),
        elevationMeters: getCellElev(r, c),
      };
    });

  // Simplify jagged grid steps into clean tactical route legs using Douglas-Peucker
  const dpEpsilon = req.douglasPeuckerEpsilonMeters ?? Math.max(10, cellSize * 0.65);
  const simplifiedWaypoints = simplifyPathDouglasPeucker(rawPoints, dpEpsilon);

  // Ensure exact origin and target coordinates are preserved at ends
  if (simplifiedWaypoints.length >= 1) {
    simplifiedWaypoints[0] = {
      ...simplifiedWaypoints[0],
      lat: req.originLat,
      lng: req.originLng,
    };
    simplifiedWaypoints[simplifiedWaypoints.length - 1] = {
      ...simplifiedWaypoints[simplifiedWaypoints.length - 1],
      lat: req.targetLat,
      lng: req.targetLng,
    };
  }

  // Subdivide any long simplified leg into ~28m display segments so slope color-coding remains high resolution
  const segments: SafePathLegSegment[] = [];
  let totalPathDistanceMeters = 0;
  let maxSlopeAngleDeg: number | null = null;
  let safeSegmentCount = 0;
  let mediumSegmentCount = 0;
  let dangerSegmentCount = 0;

  const interpolateElev = (lat: number, lng: number): number | null => {
    const r = latToRow(lat);
    const c = lngToCol(lng);
    return getCellElev(r, c);
  };

  for (let i = 0; i < simplifiedWaypoints.length - 1; i++) {
    const p1 = simplifiedWaypoints[i];
    const p2 = simplifiedWaypoints[i + 1];
    const legDist = haversineMeters(p1.lat, p1.lng, p2.lat, p2.lng);
    const subCount = Math.max(1, Math.min(30, Math.round(legDist / 28)));

    for (let s = 0; s < subCount; s++) {
      const t1 = s / subCount;
      const t2 = (s + 1) / subCount;
      const sLat1 = p1.lat + (p2.lat - p1.lat) * t1;
      const sLng1 = p1.lng + (p2.lng - p1.lng) * t1;
      const sLat2 = p1.lat + (p2.lat - p1.lat) * t2;
      const sLng2 = p1.lng + (p2.lng - p1.lng) * t2;

      const segDist = haversineMeters(sLat1, sLng1, sLat2, sLng2);
      totalPathDistanceMeters += segDist;

      const e1 = s === 0 && p1.elevationMeters !== null ? p1.elevationMeters : interpolateElev(sLat1, sLng1);
      const e2 =
        s === subCount - 1 && p2.elevationMeters !== null
          ? p2.elevationMeters
          : interpolateElev(sLat2, sLng2);

      const slopeAngleDeg = computeSlopeAngleDeg(e1, e2, segDist);
      const classified = classifySafePathSlope(slopeAngleDeg);

      if (classified.severity === 'safe') safeSegmentCount++;
      else if (classified.severity === 'medium') mediumSegmentCount++;
      else if (classified.severity === 'danger') dangerSegmentCount++;

      if (slopeAngleDeg !== null && (maxSlopeAngleDeg === null || slopeAngleDeg > maxSlopeAngleDeg)) {
        maxSlopeAngleDeg = slopeAngleDeg;
      }

      segments.push({
        index: segments.length,
        startLat: sLat1,
        startLng: sLng1,
        endLat: sLat2,
        endLng: sLng2,
        startElevationMeters: e1,
        endElevationMeters: e2,
        segmentDistanceMeters: Number(segDist.toFixed(2)),
        slopeAngleDeg,
        severity: classified.severity,
        colorHex: classified.colorHex,
      });
    }
  }

  // Extract major turn points (intermediate simplified vertices + final target)
  const turnPoints: SafePathTurnPoint[] = [];
  let cumDist = 0;
  for (let i = 1; i < simplifiedWaypoints.length; i++) {
    const prev = simplifiedWaypoints[i - 1];
    const curr = simplifiedWaypoints[i];
    cumDist += haversineMeters(prev.lat, prev.lng, curr.lat, curr.lng);
    const isFinal = i === simplifiedWaypoints.length - 1;

    let turnAngleDeg = 0;
    if (!isFinal && i + 1 < simplifiedWaypoints.length) {
      const next = simplifiedWaypoints[i + 1];
      const b1 = forwardAzimuthDeg(prev.lat, prev.lng, curr.lat, curr.lng);
      const b2 = forwardAzimuthDeg(curr.lat, curr.lng, next.lat, next.lng);
      const diff = Math.abs(b2 - b1) % 360;
      turnAngleDeg = Number((diff > 180 ? 360 - diff : diff).toFixed(1));
    }

    turnPoints.push({
      index: turnPoints.length,
      lat: curr.lat,
      lng: curr.lng,
      elevationMeters: curr.elevationMeters ?? interpolateElev(curr.lat, curr.lng),
      distanceFromStartMeters: Number(cumDist.toFixed(2)),
      turnAngleDeg,
      isFinalTarget: isFinal,
    });
  }

  return {
    requestId: req.requestId,
    success: true,
    errorReason: null,
    originLat: req.originLat,
    originLng: req.originLng,
    targetLat: req.targetLat,
    targetLng: req.targetLng,
    directDistanceMeters: Number(directDistanceMeters.toFixed(2)),
    totalPathDistanceMeters: Number(totalPathDistanceMeters.toFixed(2)),
    waypoints: simplifiedWaypoints,
    turnPoints,
    segments,
    maxSlopeAngleDeg,
    hasDangerSlope: dangerSegmentCount > 0,
    hasMediumSlope: mediumSegmentCount > 0,
    safeSegmentCount,
    mediumSegmentCount,
    dangerSegmentCount,
    hasElevationData,
    disclaimerText: SAFE_PATH_SAFETY_DISCLAIMER,
  };
}

// Web Worker message handler (active only when running inside a dedicated Worker global scope)
const isDedicatedWorkerScope =
  typeof self !== 'undefined' &&
  typeof window === 'undefined' &&
  typeof (self as unknown as { postMessage?: unknown }).postMessage === 'function' &&
  typeof (self as unknown as { addEventListener?: unknown }).addEventListener === 'function';

if (isDedicatedWorkerScope) {
  self.addEventListener('message', (event: MessageEvent<SafePathWorkerGridRequest>) => {
    const req = event.data;
    if (!req || !req.requestId) return;
    try {
      const result = runAStarSafePathOnElevationGrid(req);
      (self as unknown as { postMessage: (msg: SafePathComputationResult) => void }).postMessage(
        result
      );
    } catch (err) {
      const fallbackResult: SafePathComputationResult = {
        requestId: req.requestId,
        success: false,
        errorReason: err instanceof Error ? err.message : 'Gagal menghitung jalur aman',
        originLat: req.originLat,
        originLng: req.originLng,
        targetLat: req.targetLat,
        targetLng: req.targetLng,
        directDistanceMeters: 0,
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
      (self as unknown as { postMessage: (msg: SafePathComputationResult) => void }).postMessage(
        fallbackResult
      );
    }
  });
}
