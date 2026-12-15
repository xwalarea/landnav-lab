import {
  DecodedTerrariumTile,
  decodeTerrariumRgb,
  loadDecodedTerrariumTile,
} from '../services/elevationService';
import {
  GeodeticDatum,
  latLonToTileXY,
  latLonToUtm,
  latToMercatorNormY,
  lonToMercatorNormX,
  MapCalibration,
  pixelToUtm,
  resolvePrintCanvasGeodeticBounds,
  tileXYToLatLon,
  utmToLatLon,
  utmToPixel,
} from './geo';

export const CONTOUR_GRID_CELLS = 64;
export const MIN_CONTOUR_RENDER_ZOOM = 12;
export const MIN_DEM_SOURCE_TILE_ZOOM = 10;
export const MAX_VISIBLE_DEM_CONTOUR_TILES = 64;
export const MAX_CACHED_CONTOUR_TILES = 160;

export interface ContourIntervalSpec {
  minorMeters: number;
  indexMeters: number;
  indexEvery: number;
}

export interface ContourPolylineSpec {
  levelMeters: number;
  isIndex: boolean;
  /** Packed [u0, v0, u1, v1, ...] normalized in [0..1] tile space */
  points: Float32Array;
}

export interface ContourLabelCandidateSpec {
  levelMeters: number;
  u: number;
  v: number;
  angleRad: number;
}

export interface DemContourTileData {
  key: string;
  z: number;
  x: number;
  y: number;
  interval: ContourIntervalSpec;
  polylines: ContourPolylineSpec[];
  labelCandidates: ContourLabelCandidateSpec[];
}

export interface DemContourTileCacheEntry {
  key: string;
  status: 'loading' | 'loaded' | 'error';
  data: DemContourTileData | null;
  listeners: Set<() => void>;
}

export interface ProjectedContourLabelCandidate {
  levelMeters: number;
  x: number;
  y: number;
  angleRad: number;
}

/**
 * Resolves topographic contour intervals for Z12+:
 * - 12.5 m minor interval
 * - 50 m index contour (every 4th interval: 50, 100, 150, 200, ...)
 * - < Z12: null (skipped to prevent visual clutter & excess DEM tile requests)
 */
export function resolveContourIntervalSpec(zoom: number): ContourIntervalSpec | null {
  if (!Number.isFinite(zoom) || zoom < MIN_CONTOUR_RENDER_ZOOM) {
    return null;
  }
  return { minorMeters: 12.5, indexMeters: 50, indexEvery: 4 };
}

/**
 * Maps display/print map zoom to an efficient Terrarium DEM tile zoom (`12..14`).
 * Clamping at Z14 keeps mobile tile counts & RAM small while vector contour strokes remain crisp at Z15–Z18 & 200 DPI.
 */
export function resolveDemContourTileZoom(mapZoom: number): number {
  const safe = Number.isFinite(mapZoom) ? Math.round(mapZoom) : 14;
  return Math.max(MIN_CONTOUR_RENDER_ZOOM, Math.min(14, safe));
}

export function buildDemContourCacheKey(
  z: number,
  x: number,
  y: number,
  interval: ContourIntervalSpec
): string {
  return `${z}/${x}/${y}/${interval.minorMeters}/${interval.indexMeters}`;
}

/**
 * Samples and lightly smooths a 65×65 elevation grid from a 256×256 Terrarium RGBA tile.
 */
function buildSmoothedElevationGrid(tile: DecodedTerrariumTile): {
  grid: Float32Array;
  minElev: number;
  maxElev: number;
  validCount: number;
} {
  const dim = CONTOUR_GRID_CELLS + 1; // 65
  const raw = new Float32Array(dim * dim);
  const w = tile.width || 256;
  const h = tile.height || 256;
  let validCount = 0;

  for (let gy = 0; gy < dim; gy++) {
    const py = Math.min(h - 1, Math.round((gy / CONTOUR_GRID_CELLS) * (h - 1)));
    for (let gx = 0; gx < dim; gx++) {
      const px = Math.min(w - 1, Math.round((gx / CONTOUR_GRID_CELLS) * (w - 1)));
      const rgbaIdx = (py * w + px) * 4;
      if (rgbaIdx + 2 < tile.rgba.length) {
        const elev = decodeTerrariumRgb(
          tile.rgba[rgbaIdx],
          tile.rgba[rgbaIdx + 1],
          tile.rgba[rgbaIdx + 2]
        );
        if (Number.isFinite(elev) && elev > -500 && elev < 9000) {
          raw[gy * dim + gx] = elev;
          if (elev > 0) validCount++;
        } else {
          raw[gy * dim + gx] = Number.NaN;
        }
      } else {
        raw[gy * dim + gx] = Number.NaN;
      }
    }
  }

  // Light 1-pass smoothing reduces 1m DEM quantization noise without crossing tile edges
  const smoothed = new Float32Array(dim * dim);
  let minElev = Infinity;
  let maxElev = -Infinity;

  for (let gy = 0; gy < dim; gy++) {
    for (let gx = 0; gx < dim; gx++) {
      const idx = gy * dim + gx;
      const center = raw[idx];
      if (!Number.isFinite(center)) {
        smoothed[idx] = Number.NaN;
        continue;
      }

      let val = center;
      if (gx > 0 && gx < dim - 1 && gy > 0 && gy < dim - 1) {
        let sum = center * 4;
        let weight = 4;
        const n = raw[(gy - 1) * dim + gx];
        const s = raw[(gy + 1) * dim + gx];
        const e = raw[gy * dim + (gx + 1)];
        const wst = raw[gy * dim + (gx - 1)];
        if (Number.isFinite(n)) {
          sum += n * 2;
          weight += 2;
        }
        if (Number.isFinite(s)) {
          sum += s * 2;
          weight += 2;
        }
        if (Number.isFinite(e)) {
          sum += e * 2;
          weight += 2;
        }
        if (Number.isFinite(wst)) {
          sum += wst * 2;
          weight += 2;
        }
        val = sum / weight;
      } else if ((gx === 0 || gx === dim - 1) && gy > 0 && gy < dim - 1) {
        // 1D vertical edge smoothing preserves exact left/right neighbor continuity
        const n = raw[(gy - 1) * dim + gx];
        const s = raw[(gy + 1) * dim + gx];
        if (Number.isFinite(n) && Number.isFinite(s)) {
          val = (n + center * 2 + s) * 0.25;
        }
      } else if ((gy === 0 || gy === dim - 1) && gx > 0 && gx < dim - 1) {
        // 1D horizontal edge smoothing preserves exact top/bottom neighbor continuity
        const wst = raw[gy * dim + (gx - 1)];
        const e = raw[gy * dim + (gx + 1)];
        if (Number.isFinite(wst) && Number.isFinite(e)) {
          val = (wst + center * 2 + e) * 0.25;
        }
      }

      smoothed[idx] = val;
      if (val < minElev) minElev = val;
      if (val > maxElev) maxElev = val;
    }
  }

  return { grid: smoothed, minElev, maxElev, validCount };
}

function interpolateEdgePoint(
  x1: number,
  y1: number,
  v1: number,
  x2: number,
  y2: number,
  v2: number,
  level: number
): [number, number] {
  const denom = v2 - v1;
  if (Math.abs(denom) < 1e-6) {
    return [(x1 + x2) * 0.5, (y1 + y2) * 0.5];
  }
  const t = Math.max(0, Math.min(1, (level - v1) / denom));
  return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
}

function quantizeCoordKey(u: number, v: number): string {
  return `${Math.round(u * 16384)}_${Math.round(v * 16384)}`;
}

/**
 * Chains unordered Marching Squares segments `[x0, y0, x1, y1, ...]` into continuous polylines.
 */
function chainContourSegments(segments: number[]): Float32Array[] {
  const segCount = Math.floor(segments.length / 4);
  if (segCount === 0) return [];

  const endpointMap = new Map<string, number[]>();
  for (let i = 0; i < segCount; i++) {
    const base = i * 4;
    const k0 = quantizeCoordKey(segments[base], segments[base + 1]);
    const k1 = quantizeCoordKey(segments[base + 2], segments[base + 3]);
    let arr0 = endpointMap.get(k0);
    if (!arr0) {
      arr0 = [];
      endpointMap.set(k0, arr0);
    }
    arr0.push(i);
    if (k1 !== k0) {
      let arr1 = endpointMap.get(k1);
      if (!arr1) {
        arr1 = [];
        endpointMap.set(k1, arr1);
      }
      arr1.push(i);
    }
  }

  const used = new Uint8Array(segCount);
  const polylines: Float32Array[] = [];

  for (let startSeg = 0; startSeg < segCount; startSeg++) {
    if (used[startSeg]) continue;
    used[startSeg] = 1;

    const base = startSeg * 4;
    const chain: number[] = [
      segments[base],
      segments[base + 1],
      segments[base + 2],
      segments[base + 3],
    ];

    // Extend forward
    let guard = 0;
    while (guard++ < segCount) {
      const tailU = chain[chain.length - 2];
      const tailV = chain[chain.length - 1];
      const key = quantizeCoordKey(tailU, tailV);
      const candidates = endpointMap.get(key);
      if (!candidates) break;

      let matched = false;
      for (const idx of candidates) {
        if (used[idx]) continue;
        const b = idx * 4;
        const kA = quantizeCoordKey(segments[b], segments[b + 1]);
        const kB = quantizeCoordKey(segments[b + 2], segments[b + 3]);
        if (kA === key) {
          used[idx] = 1;
          chain.push(segments[b + 2], segments[b + 3]);
          matched = true;
          break;
        }
        if (kB === key) {
          used[idx] = 1;
          chain.push(segments[b], segments[b + 1]);
          matched = true;
          break;
        }
      }
      if (!matched) break;
    }

    // Extend backward
    const headPrefix: number[] = [];
    guard = 0;
    while (guard++ < segCount) {
      const headU = headPrefix.length >= 2 ? headPrefix[headPrefix.length - 2] : chain[0];
      const headV = headPrefix.length >= 2 ? headPrefix[headPrefix.length - 1] : chain[1];
      const key = quantizeCoordKey(headU, headV);
      const candidates = endpointMap.get(key);
      if (!candidates) break;

      let matched = false;
      for (const idx of candidates) {
        if (used[idx]) continue;
        const b = idx * 4;
        const kA = quantizeCoordKey(segments[b], segments[b + 1]);
        const kB = quantizeCoordKey(segments[b + 2], segments[b + 3]);
        if (kA === key) {
          used[idx] = 1;
          headPrefix.push(segments[b + 2], segments[b + 3]);
          matched = true;
          break;
        }
        if (kB === key) {
          used[idx] = 1;
          headPrefix.push(segments[b], segments[b + 1]);
          matched = true;
          break;
        }
      }
      if (!matched) break;
    }

    if (headPrefix.length > 0) {
      const merged = new Float32Array(headPrefix.length + chain.length);
      let out = 0;
      for (let i = headPrefix.length - 2; i >= 0; i -= 2) {
        merged[out++] = headPrefix[i];
        merged[out++] = headPrefix[i + 1];
      }
      for (let i = 0; i < chain.length; i++) {
        merged[out++] = chain[i];
      }
      polylines.push(merged);
    } else {
      polylines.push(new Float32Array(chain));
    }
  }

  return polylines;
}

/**
 * Generates Marching Squares contour polylines & index-contour elevation label candidates
 * in `[0..1] × [0..1]` normalized tile space from a decoded 256×256 Terrarium tile.
 */
export function generateContourTileFromDecodedDem(
  tile: DecodedTerrariumTile,
  interval: ContourIntervalSpec
): DemContourTileData {
  const key = buildDemContourCacheKey(tile.z, tile.x, tile.y, interval);
  if (!tile || !tile.rgba || tile.rgba.length < 4) {
    console.warn(`[ContourOverlay] Empty/invalid DEM tile buffer for ${key}`);
    return {
      key,
      z: tile?.z ?? 0,
      x: tile?.x ?? 0,
      y: tile?.y ?? 0,
      interval,
      polylines: [],
      labelCandidates: [],
    };
  }

  const { grid, minElev, maxElev, validCount } = buildSmoothedElevationGrid(tile);

  if (!Number.isFinite(minElev) || !Number.isFinite(maxElev)) {
    console.warn(
      `[ContourOverlay] DEM tile ${key} returned no finite elevation values (rgba length=${tile.rgba.length}).`
    );
    return {
      key,
      z: tile.z,
      x: tile.x,
      y: tile.y,
      interval,
      polylines: [],
      labelCandidates: [],
    };
  }

  if (validCount === 0 || maxElev <= 0) {
    return {
      key,
      z: tile.z,
      x: tile.x,
      y: tile.y,
      interval,
      polylines: [],
      labelCandidates: [],
    };
  }

  const dim = CONTOUR_GRID_CELLS + 1;
  const invCells = 1 / CONTOUR_GRID_CELLS;
  const startLevel = Math.max(
    interval.minorMeters,
    Math.ceil(minElev / interval.minorMeters) * interval.minorMeters
  );
  const endLevel = Math.floor(maxElev / interval.minorMeters) * interval.minorMeters;

  const polylines: ContourPolylineSpec[] = [];
  const labelCandidates: ContourLabelCandidateSpec[] = [];

  if (endLevel < startLevel) {
    return {
      key,
      z: tile.z,
      x: tile.x,
      y: tile.y,
      interval,
      polylines,
      labelCandidates,
    };
  }

  // Safety cap against corrupted elevation tiles (supports up to 4000m relief at 12.5m interval)
  const maxLevels = 320;
  const totalSteps = Math.min(
    maxLevels,
    Math.floor((endLevel - startLevel) / interval.minorMeters) + 1
  );

  for (let step = 0; step < totalSteps; step++) {
    const level = Number((startLevel + step * interval.minorMeters).toFixed(2));
    if (level <= 0) continue;

    const modIndex = Math.abs(level % interval.indexMeters);
    const isIndex = modIndex < 1e-6 || Math.abs(modIndex - interval.indexMeters) < 1e-6;
    const segs: number[] = [];

    for (let gy = 0; gy < CONTOUR_GRID_CELLS; gy++) {
      const y0 = gy * invCells;
      const y1 = (gy + 1) * invCells;
      const rowOffset0 = gy * dim;
      const rowOffset1 = (gy + 1) * dim;

      for (let gx = 0; gx < CONTOUR_GRID_CELLS; gx++) {
        const tl = grid[rowOffset0 + gx];
        const tr = grid[rowOffset0 + gx + 1];
        const br = grid[rowOffset1 + gx + 1];
        const bl = grid[rowOffset1 + gx];

        if (
          !Number.isFinite(tl) ||
          !Number.isFinite(tr) ||
          !Number.isFinite(br) ||
          !Number.isFinite(bl)
        ) {
          continue;
        }

        const mask =
          (tl >= level ? 8 : 0) |
          (tr >= level ? 4 : 0) |
          (br >= level ? 2 : 0) |
          (bl >= level ? 1 : 0);

        if (mask === 0 || mask === 15) continue;

        const x0 = gx * invCells;
        const x1 = (gx + 1) * invCells;

        // Edges: 0 = top (tl->tr), 1 = right (tr->br), 2 = bottom (bl->br), 3 = left (tl->bl)
        const top = () => interpolateEdgePoint(x0, y0, tl, x1, y0, tr, level);
        const right = () => interpolateEdgePoint(x1, y0, tr, x1, y1, br, level);
        const bottom = () => interpolateEdgePoint(x0, y1, bl, x1, y1, br, level);
        const left = () => interpolateEdgePoint(x0, y0, tl, x0, y1, bl, level);

        const pushSeg = (a: [number, number], b: [number, number]) => {
          segs.push(a[0], a[1], b[0], b[1]);
        };

        switch (mask) {
          case 1:
          case 14:
            pushSeg(left(), bottom());
            break;
          case 2:
          case 13:
            pushSeg(bottom(), right());
            break;
          case 3:
          case 12:
            pushSeg(left(), right());
            break;
          case 4:
          case 11:
            pushSeg(top(), right());
            break;
          case 5: {
            const centerAvg = (tl + tr + br + bl) * 0.25;
            if (centerAvg >= level) {
              pushSeg(top(), left());
              pushSeg(bottom(), right());
            } else {
              pushSeg(top(), right());
              pushSeg(bottom(), left());
            }
            break;
          }
          case 6:
          case 9:
            pushSeg(top(), bottom());
            break;
          case 7:
          case 8:
            pushSeg(top(), left());
            break;
          case 10: {
            const centerAvg = (tl + tr + br + bl) * 0.25;
            if (centerAvg >= level) {
              pushSeg(top(), right());
              pushSeg(bottom(), left());
            } else {
              pushSeg(top(), left());
              pushSeg(bottom(), right());
            }
            break;
          }
          default:
            break;
        }
      }
    }

    if (segs.length === 0) continue;

    const chained = chainContourSegments(segs);
    for (const pts of chained) {
      polylines.push({
        levelMeters: level,
        isIndex,
        points: pts,
      });

      if (isIndex && pts.length >= 8) {
        let len = 0;
        for (let i = 2; i < pts.length; i += 2) {
          len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
        }
        if (len >= 0.22) {
          const midVertIdx = Math.floor(pts.length / 4) * 2;
          const prevIdx = Math.max(0, midVertIdx - 4);
          const nextIdx = Math.min(pts.length - 2, midVertIdx + 4);
          const u = pts[midVertIdx];
          const v = pts[midVertIdx + 1];
          // Keep label away from tile borders so text isn't clipped at seams
          if (u >= 0.12 && u <= 0.88 && v >= 0.12 && v <= 0.88) {
            const dx = pts[nextIdx] - pts[prevIdx];
            const dy = pts[nextIdx + 1] - pts[prevIdx + 1];
            const angleRad = Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : 0;
            labelCandidates.push({
              levelMeters: level,
              u,
              v,
              angleRad,
            });
          }
        }
      }
    }
  }

  return {
    key,
    z: tile.z,
    x: tile.x,
    y: tile.y,
    interval,
    polylines,
    labelCandidates,
  };
}

// Bounded in-memory LRU cache for extracted contour tiles
const demContourTileCache = new Map<string, DemContourTileCacheEntry>();

function touchLruContourCache(key: string, entry: DemContourTileCacheEntry) {
  demContourTileCache.delete(key);
  demContourTileCache.set(key, entry);
  while (demContourTileCache.size > MAX_CACHED_CONTOUR_TILES) {
    const oldestKey = demContourTileCache.keys().next().value;
    if (oldestKey === undefined) break;
    demContourTileCache.delete(oldestKey);
  }
}

export function clearDemContourTileCache(): void {
  demContourTileCache.clear();
}

export function getDemContourTileCacheSize(): number {
  return demContourTileCache.size;
}

/**
 * Returns the cached contour tile for `(z, x, y, interval)` or starts loading + computing it asynchronously.
 * Fires `onLoaded()` when the contour geometry finishes building (or fails cleanly).
 */
export function getOrLoadDemContourTile(
  z: number,
  x: number,
  y: number,
  interval: ContourIntervalSpec,
  onLoaded: () => void
): DemContourTileCacheEntry {
  const safeZ = Math.max(MIN_DEM_SOURCE_TILE_ZOOM, Math.min(14, Math.round(z)));
  const maxIdx = Math.pow(2, safeZ);
  const wrappedX = ((Math.floor(x) % maxIdx) + maxIdx) % maxIdx;
  const clampedY = Math.max(0, Math.min(maxIdx - 1, Math.floor(y)));
  const key = buildDemContourCacheKey(safeZ, wrappedX, clampedY, interval);

  const existing = demContourTileCache.get(key);
  if (existing) {
    touchLruContourCache(key, existing);
    if (existing.status === 'loading') {
      existing.listeners.add(onLoaded);
    }
    return existing;
  }

  const entry: DemContourTileCacheEntry = {
    key,
    status: 'loading',
    data: null,
    listeners: new Set([onLoaded]),
  };
  touchLruContourCache(key, entry);

  void loadDecodedTerrariumTile(safeZ, wrappedX, clampedY, 5500)
    .then((decoded) => {
      if (!decoded) {
        console.warn(
          `[ContourOverlay] Terrarium DEM tile ${safeZ}/${wrappedX}/${clampedY} failed to load or decode (empty response / offline).`
        );
        entry.status = 'error';
        entry.data = null;
      } else {
        entry.data = generateContourTileFromDecodedDem(decoded, interval);
        entry.status = 'loaded';
      }
      entry.listeners.forEach((cb) => cb());
      entry.listeners.clear();
    })
    .catch((err) => {
      console.error(
        `[ContourOverlay] Unexpected error building contour tile ${safeZ}/${wrappedX}/${clampedY}:`,
        err
      );
      entry.status = 'error';
      entry.data = null;
      entry.listeners.forEach((cb) => cb());
      entry.listeners.clear();
    });

  return entry;
}

export interface CameraDemContourTileSpec {
  key: string;
  z: number;
  x: number;
  y: number;
  interval: ContourIntervalSpec;
  drawX: number;
  drawY: number;
  tilePxSize: number;
}

/**
 * Computes visible DEM contour tiles for Web Mercator online-basemap preview at Zoom 12+.
 * Automatically steps `demZ` down if needed and prioritizes viewport-center tiles so wide/rotated
 * screens NEVER silently skip drawing contours.
 */
export function getVisibleDemContourTilesForCamera(
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewport: { width: number; height: number; isHeadingUp?: boolean },
  maxTiles: number = MAX_VISIBLE_DEM_CONTOUR_TILES
): CameraDemContourTileSpec[] {
  const interval = resolveContourIntervalSpec(camera.zoom);
  if (!interval) return [];

  const width = Math.max(1, viewport.width || 1280);
  const height = Math.max(1, viewport.height || 720);
  const effectiveSpanW = viewport.isHeadingUp ? Math.hypot(width, height) : width;
  const effectiveSpanH = viewport.isHeadingUp ? Math.hypot(width, height) : height;
  const safeLat = Math.max(-85, Math.min(85, camera.centerLat));
  const latRad = (safeLat * Math.PI) / 180;

  let demZ = resolveDemContourTileZoom(camera.zoom);
  const computeRange = (z: number) => {
    const n = Math.pow(2, z);
    const centerTileX = ((camera.centerLon + 180) / 360) * n;
    const centerTileY =
      ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
    const tilePxSize = 256 * Math.pow(2, camera.zoom - z);
    const halfX = Math.max(1, Math.ceil(effectiveSpanW / 2 / tilePxSize) + 1);
    const halfY = Math.max(1, Math.ceil(effectiveSpanH / 2 / tilePxSize) + 1);
    const minTx = Math.floor(centerTileX) - halfX;
    const maxTx = Math.floor(centerTileX) + halfX;
    const minTy = Math.max(0, Math.floor(centerTileY) - halfY);
    const maxTy = Math.min(n - 1, Math.floor(centerTileY) + halfY);
    const count = Math.max(0, maxTx - minTx + 1) * Math.max(0, maxTy - minTy + 1);
    return { n, centerTileX, centerTileY, tilePxSize, minTx, maxTx, minTy, maxTy, count };
  };

  let range = computeRange(demZ);
  while (range.count > maxTiles && demZ > MIN_DEM_SOURCE_TILE_ZOOM) {
    demZ -= 1;
    range = computeRange(demZ);
  }

  const candidates: Array<CameraDemContourTileSpec & { distSq: number }> = [];
  for (let dtx = range.minTx; dtx <= range.maxTx; dtx++) {
    const wrappedDemTx = ((dtx % range.n) + range.n) % range.n;
    const drawX = width / 2 + (dtx - range.centerTileX) * range.tilePxSize;
    for (let dty = range.minTy; dty <= range.maxTy; dty++) {
      const drawY = height / 2 + (dty - range.centerTileY) * range.tilePxSize;
      const dx = dtx + 0.5 - range.centerTileX;
      const dy = dty + 0.5 - range.centerTileY;
      candidates.push({
        key: buildDemContourCacheKey(demZ, wrappedDemTx, dty, interval),
        z: demZ,
        x: wrappedDemTx,
        y: dty,
        interval,
        drawX,
        drawY,
        tilePxSize: range.tilePxSize,
        distSq: dx * dx + dy * dy,
      });
    }
  }

  if (candidates.length > maxTiles) {
    candidates.sort((a, b) => a.distSq - b.distSq);
    candidates.length = maxTiles;
  }

  return candidates.map(({ distSq: _distSq, ...spec }) => spec);
}

export interface UtmDemContourTileSpec {
  key: string;
  z: number;
  x: number;
  y: number;
  interval: ContourIntervalSpec;
  normLeft: number;
  normTop: number;
  normWidth: number;
  normHeight: number;
}

/**
 * Computes visible DEM contour tile rects in normalized `[0..1]` coordinates inside a UTM print bounding box.
 */
export function getDemContourTilesForUtmBounds(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  zone: number,
  isSouthHemi: boolean,
  mapZoom: number,
  datum: GeodeticDatum = 'WGS84',
  maxTiles: number = MAX_VISIBLE_DEM_CONTOUR_TILES
): UtmDemContourTileSpec[] {
  const interval = resolveContourIntervalSpec(mapZoom);
  if (!interval) return [];

  const geoBounds = resolvePrintCanvasGeodeticBounds(
    boundsUtm,
    zone,
    isSouthHemi,
    datum,
    'EPSG:3857'
  );
  const { north, south, west, east, mercatorNorm } = geoBounds;

  let demZ = resolveDemContourTileZoom(mapZoom);
  let tlTile = latLonToTileXY(north, west, demZ);
  let brTile = latLonToTileXY(south, east, demZ);
  let startX = Math.floor(Math.min(tlTile.x, brTile.x));
  let endX = Math.floor(Math.max(tlTile.x, brTile.x));
  let startY = Math.floor(Math.min(tlTile.y, brTile.y));
  let endY = Math.floor(Math.max(tlTile.y, brTile.y));

  while ((endX - startX + 1) * (endY - startY + 1) > maxTiles && demZ > MIN_DEM_SOURCE_TILE_ZOOM) {
    demZ -= 1;
    tlTile = latLonToTileXY(north, west, demZ);
    brTile = latLonToTileXY(south, east, demZ);
    startX = Math.floor(Math.min(tlTile.x, brTile.x));
    endX = Math.floor(Math.max(tlTile.x, brTile.x));
    startY = Math.floor(Math.min(tlTile.y, brTile.y));
    endY = Math.floor(Math.max(tlTile.y, brTile.y));
  }

  if ((endX - startX + 1) * (endY - startY + 1) > maxTiles) {
    return [];
  }

  const maxIdx = Math.pow(2, demZ);
  const specs: UtmDemContourTileSpec[] = [];

  for (let tx = startX; tx <= endX; tx++) {
    const wrappedX = ((tx % maxIdx) + maxIdx) % maxIdx;
    for (let ty = startY; ty <= endY; ty++) {
      if (ty < 0 || ty >= maxIdx) continue;
      const nw = tileXYToLatLon(tx, ty, demZ);
      const se = tileXYToLatLon(tx + 1, ty + 1, demZ);
      const tileMinMercX = lonToMercatorNormX(nw.lon);
      const tileMaxMercX = lonToMercatorNormX(se.lon);
      const tileMinMercY = latToMercatorNormY(nw.lat);
      const tileMaxMercY = latToMercatorNormY(se.lat);

      specs.push({
        key: buildDemContourCacheKey(demZ, wrappedX, ty, interval),
        z: demZ,
        x: wrappedX,
        y: ty,
        interval,
        normLeft: (tileMinMercX - mercatorNorm.minX) / mercatorNorm.spanX,
        normTop: (tileMinMercY - mercatorNorm.minY) / mercatorNorm.spanY,
        normWidth: (tileMaxMercX - tileMinMercX) / mercatorNorm.spanX,
        normHeight: (tileMaxMercY - tileMinMercY) / mercatorNorm.spanY,
      });
    }
  }

  return specs;
}

export interface CanvasDemContourTileSpec {
  key: string;
  z: number;
  x: number;
  y: number;
  interval: ContourIntervalSpec;
  pxLeft: number;
  pyTop: number;
  pxWidth: number;
  pyHeight: number;
}

/**
 * Computes visible DEM contour tiles in raster calibration pixel coordinates for raster-underlay mode.
 */
export function getVisibleDemContourTilesForCalibration(
  calibration: MapCalibration,
  viewportMapBounds: { minPx: number; maxPx: number; minPy: number; maxPy: number },
  canvasScale: number
): CanvasDemContourTileSpec[] {
  const estZoom =
    canvasScale >= 1.2
      ? 16
      : canvasScale >= 0.55
      ? 15
      : canvasScale >= 0.25
      ? 14
      : canvasScale >= 0.1
      ? 12
      : 9;
  const interval = resolveContourIntervalSpec(estZoom);
  if (!interval) return [];

  const w = calibration.widthPixels || 2519;
  const h = calibration.heightPixels || 3779;
  const minPx = Math.max(-w * 20, Math.min(w * 21, viewportMapBounds.minPx));
  const maxPx = Math.max(-w * 20, Math.min(w * 21, viewportMapBounds.maxPx));
  const minPy = Math.max(-h * 20, Math.min(h * 21, viewportMapBounds.minPy));
  const maxPy = Math.max(-h * 20, Math.min(h * 21, viewportMapBounds.maxPy));

  const [ulE, ulN] = pixelToUtm(minPx, minPy, calibration);
  const [lrE, lrN] = pixelToUtm(maxPx, maxPy, calibration);
  const isSouth = calibration.hemisphere === 'S';
  const ulLL = utmToLatLon(ulE, ulN, calibration.zone, isSouth);
  const lrLL = utmToLatLon(lrE, lrN, calibration.zone, isSouth);

  const northLat = Math.max(ulLL.lat, lrLL.lat);
  const southLat = Math.min(ulLL.lat, lrLL.lat);
  const westLon = Math.min(ulLL.lon, lrLL.lon);
  const eastLon = Math.max(ulLL.lon, lrLL.lon);

  let demZ = resolveDemContourTileZoom(estZoom);
  let tlTile = latLonToTileXY(northLat, westLon, demZ);
  let brTile = latLonToTileXY(southLat, eastLon, demZ);
  let startX = Math.floor(Math.min(tlTile.x, brTile.x));
  let endX = Math.floor(Math.max(tlTile.x, brTile.x));
  let startY = Math.floor(Math.min(tlTile.y, brTile.y));
  let endY = Math.floor(Math.max(tlTile.y, brTile.y));

  while (
    (endX - startX + 1) * (endY - startY + 1) > MAX_VISIBLE_DEM_CONTOUR_TILES &&
    demZ > MIN_DEM_SOURCE_TILE_ZOOM
  ) {
    demZ -= 1;
    tlTile = latLonToTileXY(northLat, westLon, demZ);
    brTile = latLonToTileXY(southLat, eastLon, demZ);
    startX = Math.floor(Math.min(tlTile.x, brTile.x));
    endX = Math.floor(Math.max(tlTile.x, brTile.x));
    startY = Math.floor(Math.min(tlTile.y, brTile.y));
    endY = Math.floor(Math.max(tlTile.y, brTile.y));
  }

  if ((endX - startX + 1) * (endY - startY + 1) > MAX_VISIBLE_DEM_CONTOUR_TILES) {
    return [];
  }

  const maxIdx = Math.pow(2, demZ);
  const tiles: CanvasDemContourTileSpec[] = [];

  for (let tx = startX; tx <= endX; tx++) {
    const wrappedX = ((tx % maxIdx) + maxIdx) % maxIdx;
    for (let ty = startY; ty <= endY; ty++) {
      if (ty < 0 || ty >= maxIdx) continue;
      const nw = tileXYToLatLon(tx, ty, demZ);
      const se = tileXYToLatLon(tx + 1, ty + 1, demZ);
      const [nwE, nwN] = latLonToUtm(nw.lat, nw.lon, calibration.zone, isSouth);
      const [seE, seN] = latLonToUtm(se.lat, se.lon, calibration.zone, isSouth);
      const [px1, py1] = utmToPixel(nwE, nwN, calibration);
      const [px2, py2] = utmToPixel(seE, seN, calibration);

      tiles.push({
        key: buildDemContourCacheKey(demZ, wrappedX, ty, interval),
        z: demZ,
        x: wrappedX,
        y: ty,
        interval,
        pxLeft: Math.min(px1, px2),
        pyTop: Math.min(py1, py2),
        pxWidth: Math.abs(px2 - px1),
        pyHeight: Math.abs(py2 - py1),
      });
    }
  }

  return tiles;
}

/**
 * Preloads & computes contour tiles before PNG / GeoPDF print export, with a bounded timeout.
 */
export async function awaitDemContourTilesLoaded(
  specs: Array<{ z: number; x: number; y: number; interval: ContourIntervalSpec }>,
  timeoutMs: number = 8000
): Promise<void> {
  if (!specs || specs.length === 0) return;

  const pending: Promise<void>[] = [];
  for (const s of specs) {
    const entry = getOrLoadDemContourTile(s.z, s.x, s.y, s.interval, () => {});
    if (entry.status === 'loading') {
      pending.push(
        new Promise<void>((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          entry.listeners.add(done);
        })
      );
    }
  }

  if (pending.length === 0) return;
  await Promise.race([
    Promise.all(pending),
    new Promise<void>((resolve) => setTimeout(resolve, Math.max(1000, timeoutMs))),
  ]);
}

/**
 * Draws cached RBI-style sepia-brown minor & index contour lines for a single DEM tile
 * onto a 2D canvas context and collects label candidates for collision-free final rendering.
 */
export function drawDemContourTileToContext(
  ctx: CanvasRenderingContext2D,
  contourData: DemContourTileData,
  drawX: number,
  drawY: number,
  drawW: number,
  drawH: number,
  options?: {
    strokeScale?: number;
    collectLabels?: ProjectedContourLabelCandidate[];
  }
): void {
  if (!contourData || contourData.polylines.length === 0) return;
  const strokeScale = options?.strokeScale ?? 1;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Minor 12.5m contours (fine hairline ~0.5px warm brown at ~60% opacity so steep slopes stay crisp)
  ctx.beginPath();
  for (const poly of contourData.polylines) {
    if (poly.isIndex) continue;
    const pts = poly.points;
    if (pts.length < 4) continue;
    ctx.moveTo(drawX + pts[0] * drawW, drawY + pts[1] * drawH);
    for (let i = 2; i < pts.length; i += 2) {
      ctx.lineTo(drawX + pts[i] * drawW, drawY + pts[i + 1] * drawH);
    }
  }
  ctx.strokeStyle = 'rgba(138, 86, 42, 0.6)';
  ctx.lineWidth = Math.max(0.32, 0.5 * strokeScale);
  ctx.stroke();

  // 2. Index 50m contours (crisp medium ~1.05px darker warm brown at ~88% opacity every 4th interval)
  ctx.beginPath();
  for (const poly of contourData.polylines) {
    if (!poly.isIndex) continue;
    const pts = poly.points;
    if (pts.length < 4) continue;
    ctx.moveTo(drawX + pts[0] * drawW, drawY + pts[1] * drawH);
    for (let i = 2; i < pts.length; i += 2) {
      ctx.lineTo(drawX + pts[i] * drawW, drawY + pts[i + 1] * drawH);
    }
  }
  ctx.strokeStyle = 'rgba(96, 52, 18, 0.88)';
  ctx.lineWidth = Math.max(0.68, 1.05 * strokeScale);
  ctx.stroke();

  ctx.restore();

  if (options?.collectLabels && contourData.labelCandidates.length > 0) {
    for (const c of contourData.labelCandidates) {
      const mod50 = Math.abs(c.levelMeters % 50);
      if (mod50 >= 1e-4 && Math.abs(mod50 - 50) >= 1e-4) continue;
      options.collectLabels.push({
        levelMeters: c.levelMeters,
        x: drawX + c.u * drawW,
        y: drawY + c.v * drawH,
        angleRad: c.angleRad,
      });
    }
  }
}

/**
 * Draws upright, haloed elevation labels (`mdpl`) strictly on 50m index contours with collision filtering.
 */
export function drawDemContourLabels(
  ctx: CanvasRenderingContext2D,
  candidates: ProjectedContourLabelCandidate[],
  options?: {
    fontScale?: number;
    minSpacingPx?: number;
    bounds?: { left: number; top: number; right: number; bottom: number };
  }
): void {
  if (!candidates || candidates.length === 0) return;

  const fontScale = options?.fontScale ?? 1;
  const minSpacing = (options?.minSpacingPx ?? 190) * fontScale;
  const minSpacingSq = minSpacing * minSpacing;
  const placed: Array<{ x: number; y: number }> = [];
  const bounds = options?.bounds;

  ctx.save();
  const fontPx = Math.max(7.5, Math.round(9.0 * fontScale * 10) / 10);
  ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(250, 247, 240, 0.92)';
  ctx.lineWidth = Math.max(1.5, 2.1 * fontScale);
  ctx.fillStyle = 'rgba(90, 48, 16, 0.92)';

  for (const item of candidates) {
    // Strictly enforce index-only (50m multiple) elevation labels
    const mod50 = Math.abs(item.levelMeters % 50);
    if (mod50 >= 1e-4 && Math.abs(mod50 - 50) >= 1e-4) {
      continue;
    }

    if (bounds) {
      if (
        item.x < bounds.left + 16 * fontScale ||
        item.x > bounds.right - 16 * fontScale ||
        item.y < bounds.top + 10 * fontScale ||
        item.y > bounds.bottom - 10 * fontScale
      ) {
        continue;
      }
    }

    let tooClose = false;
    for (const p of placed) {
      const dx = item.x - p.x;
      const dy = item.y - p.y;
      if (dx * dx + dy * dy < minSpacingSq) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    placed.push({ x: item.x, y: item.y });

    let angle = item.angleRad;
    if (angle > Math.PI * 0.5) angle -= Math.PI;
    if (angle < -Math.PI * 0.5) angle += Math.PI;

    const labelText = `${Math.round(item.levelMeters)} mdpl`;

    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(angle);
    ctx.strokeText(labelText, 0, 0);
    ctx.fillText(labelText, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
