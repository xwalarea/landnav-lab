import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import type { CapacitorFilesystemAdapter } from '../utils/mapStorage';

export const TERRARIUM_TILE_URL_TEMPLATE =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const DEFAULT_TERRARIUM_ZOOM = 14;
export const TERRARIUM_TILE_SIZE = 256;

export const DEMNAS_DIRECT_URL =
  'https://geoservices.big.go.id/raster/rest/services/DEMNAS/DEM_Indonesia/ImageServer/getSamples';
export const DEMNAS_PWA_PROXY_URL =
  'https://landnav-demnas-proxy.ihwalprajaputrapratama-1c9.workers.dev';
export const DEMNAS_GET_SAMPLES_URL = DEMNAS_DIRECT_URL;
export const DEMNAS_TIMEOUT_MS = 8000;
export const DEMNAS_MAX_SINGLE_REQUEST_POINTS = 80;
export const DEMNAS_MAX_POINTS_PER_BATCH = DEMNAS_MAX_SINGLE_REQUEST_POINTS;
export const DEMNAS_MIN_VALID_RATIO = 0.5;
export const INDONESIA_DEMNAS_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

const TERRARIUM_IDB_NAME = 'landnav_terrarium_dem_cache_db_v1';
const TERRARIUM_IDB_VERSION = 1;
const STORE_TERRARIUM_TILES = 'terrarium_tiles';
const CAPACITOR_DEM_FOLDER = 'landnav_dem_tiles';

export interface TerrariumTileCoord {
  z: number;
  x: number;
  y: number;
  pixelX: number;
  pixelY: number;
  fracX: number;
  fracY: number;
  exactPixelX: number;
  exactPixelY: number;
  url: string;
  key: string;
}

export interface TerrainSlopeSampleResult {
  elevationMeters: number | null;
  elevN: number | null;
  elevS: number | null;
  elevE: number | null;
  elevW: number | null;
  dzDx: number | null;
  dzDy: number | null;
  trueTerrainSlopeDeg: number | null;
  stepMeters: number;
}

export type DemElevationSource =
  | 'demnas_big'
  | 'terrarium_bilinear'
  | 'gpx_ele'
  | 'none';
export type DemSourcePref = 'auto' | 'demnas' | 'terrarium' | 'gpx';

export const DEM_SOURCE_PREF_STORAGE_KEY = 'landnav_dem_source_pref';
export const DEM_SOURCE_PREF_CHANGED_EVENT = 'landnav:dem-source-pref-changed';

export interface DemSourcePrefOptionMeta {
  id: DemSourcePref;
  label: string;
  sublabel: string;
}

export const DEM_SOURCE_PREF_OPTIONS: readonly DemSourcePrefOptionMeta[] = [
  { id: 'auto', label: 'Auto (Terrarium ~30m)', sublabel: 'Terrarium → GPX Asli' },
  { id: 'demnas', label: 'DEMNAS BIG (~8m — Manual)', sublabel: 'Resolusi Tinggi (Online)' },
  { id: 'terrarium', label: 'Terrarium (~30m)', sublabel: 'Bilinear Global' },
  { id: 'gpx', label: 'GPX Asli', sublabel: 'Elevasi Bawaan File' },
] as const;

export const DEMNAS_FORCED_FALLBACK_TOAST =
  'Server BIG lambat/sibuk — dialihkan ke Terrarium ~30m';
export const GPX_FORCED_FALLBACK_TOAST =
  'Track tidak memiliki data elevasi GPX (<ele>), memakai fallback Terrarium.';

export function isValidDemSourcePref(value: unknown): value is DemSourcePref {
  return (
    value === 'auto' ||
    value === 'demnas' ||
    value === 'terrarium' ||
    value === 'gpx'
  );
}

export function getStoredDemSourcePref(): DemSourcePref {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(DEM_SOURCE_PREF_STORAGE_KEY);
      if (isValidDemSourcePref(stored)) {
        return stored;
      }
    }
  } catch {
    // Ignore storage access errors in private/restricted environments
  }
  return 'auto';
}

export function setStoredDemSourcePref(pref: DemSourcePref): void {
  const safePref: DemSourcePref = isValidDemSourcePref(pref) ? pref : 'auto';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEM_SOURCE_PREF_STORAGE_KEY, safePref);
    }
  } catch {
    // Ignore storage quota/access errors
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(DEM_SOURCE_PREF_CHANGED_EVENT, {
          detail: { pref: safePref },
        })
      );
    }
  } catch {
    // Ignore event dispatch failures in non-browser environments
  }
}

export const DEFAULT_TERRAIN_SLOPE_STEP_METERS = 22.5;
export const DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS = 2.5;
export const DEM_SOURCE_BADGE_DEMNAS = 'DEM: DEMNAS BIG ~8m';
export const DEM_SOURCE_BADGE_TERRARIUM = 'DEM: Terrarium ~30m';
export const DEM_SOURCE_BADGE_GPX = 'DEM: GPX Asli';
export const DEM_SOURCE_BADGE_TEXT = DEM_SOURCE_BADGE_TERRARIUM;
export const STEEP_CROSS_SLOPE_WARNING_TEXT = '⚠️ Lereng Melintang >35°';

export function getDemSourceBadgeLabel(source: DemElevationSource): string {
  switch (source) {
    case 'demnas_big':
      return DEM_SOURCE_BADGE_DEMNAS;
    case 'gpx_ele':
      return DEM_SOURCE_BADGE_GPX;
    case 'terrarium_bilinear':
    case 'none':
    default:
      return DEM_SOURCE_BADGE_TERRARIUM;
  }
}

export interface ElevationInputPoint {
  lat?: number;
  lng?: number;
  lon?: number;
  latitude?: number;
  longitude?: number;
  easting?: number;
  northing?: number;
  ele?: number | null;
  elevationMeters?: number | null;
  id?: string;
  label?: string;
}

export interface ElevationProfileSample {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number | null;
  distanceFromStartMeters: number;
  segmentDistanceMeters: number;
}

export interface ElevationProfileResult {
  samples: ElevationProfileSample[];
  totalDistanceMeters: number;
  minElevationMeters: number | null;
  maxElevationMeters: number | null;
  totalAscentMeters: number;
  totalDescentMeters: number;
  demSource?: DemElevationSource;
  demSourceBadge?: string;
  appliedPref?: DemSourcePref;
  fallbackToast?: string | null;
}

export interface DecodedTerrariumTile {
  z: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray | Uint8Array;
}

export interface ElevationBBox {
  north?: number;
  south?: number;
  east?: number;
  west?: number;
  northLat?: number;
  southLat?: number;
  eastLon?: number;
  westLon?: number;
}

export interface PrefetchTerrariumOptions {
  zoomLevels?: number[];
  onProgress?: (done: number, total: number, cached: number) => void;
  timeoutMs?: number;
  batchSize?: number;
}

// In-memory LRU-like caches for instant synchronous/repeated coordinate sampling
const memoryRawPngCache = new Map<string, Uint8Array>();
const memoryDecodedTileCache = new Map<string, DecodedTerrariumTile>();
const memoryFailedTileCache = new Map<string, number>();
const inFlightTileLoads = new Map<string, Promise<DecodedTerrariumTile | null>>();
const FAILED_TILE_TTL_MS = 15000;

// In-memory caches for DEMNAS BIG elevation arrays (keyed by track/route ID or coordinate hash) & individual points
const memoryDemnasProfileCache = new Map<string, Array<number | null>>();
const memoryDemnasPointCache = new Map<string, number>();
const MAX_DEMNAS_PROFILE_CACHE_ENTRIES = 120;
const MAX_DEMNAS_POINT_CACHE_ENTRIES = 12000;

export interface DemnasTestRequestMeta {
  url: string;
  method: 'POST';
  headers: Record<string, string>;
  body: string;
  timeoutMs: number;
  signal?: AbortSignal;
  transport?: 'capacitor_http' | 'fetch';
}

export interface DemnasCapacitorHttpPostRequest {
  url: string;
  headers: Record<string, string>;
  data: string;
  connectTimeout: number;
  readTimeout: number;
}

export interface DemnasCapacitorHttpResponse {
  status: number;
  data: unknown;
}

// Test environment overrides for deterministic unit testing in Node
let testIsNativePlatform: boolean | null = null;
let testIsOnline: boolean | null = null;
let testFilesystemAdapter: CapacitorFilesystemAdapter | null = null;
let testFetchTileBytes: ((url: string, coord: { z: number; x: number; y: number }) => Promise<Uint8Array | null>) | null =
  null;
let testDecodePngToRgba:
  | ((pngBytes: Uint8Array, coord: { z: number; x: number; y: number }) => Promise<DecodedTerrariumTile | null>)
  | null = null;
let testFetchDemnasSamples:
  | ((points: Array<{ lat: number; lng: number }>, req: DemnasTestRequestMeta) => Promise<unknown>)
  | null = null;
let testCapacitorHttpPost:
  | ((options: DemnasCapacitorHttpPostRequest) => Promise<DemnasCapacitorHttpResponse>)
  | null = null;
let testEnableDemnasNetworkInTests: boolean | null = null;

/**
 * Configures deterministic mocks for `node:test` unit testing without network or browser canvas.
 */
export function configureElevationServiceTestEnvironment(options: {
  isNativePlatform?: boolean | null;
  isOnline?: boolean | null;
  filesystemAdapter?: CapacitorFilesystemAdapter | null;
  fetchTileBytes?: ((url: string, coord: { z: number; x: number; y: number }) => Promise<Uint8Array | null>) | null;
  decodePngToRgba?:
    | ((pngBytes: Uint8Array, coord: { z: number; x: number; y: number }) => Promise<DecodedTerrariumTile | null>)
    | null;
  fetchDemnasSamples?:
    | ((points: Array<{ lat: number; lng: number }>, req: DemnasTestRequestMeta) => Promise<unknown>)
    | null;
  capacitorHttpPost?:
    | ((options: DemnasCapacitorHttpPostRequest) => Promise<DemnasCapacitorHttpResponse>)
    | null;
  enableDemnasNetworkInTests?: boolean | null;
  clearCaches?: boolean;
}): void {
  if (options.isNativePlatform !== undefined) {
    testIsNativePlatform = options.isNativePlatform;
  }
  if (options.isOnline !== undefined) {
    testIsOnline = options.isOnline;
  }
  if (options.filesystemAdapter !== undefined) {
    testFilesystemAdapter = options.filesystemAdapter;
  }
  if (options.fetchTileBytes !== undefined) {
    testFetchTileBytes = options.fetchTileBytes;
  }
  if (options.decodePngToRgba !== undefined) {
    testDecodePngToRgba = options.decodePngToRgba;
  }
  if (options.fetchDemnasSamples !== undefined) {
    testFetchDemnasSamples = options.fetchDemnasSamples;
  }
  if (options.capacitorHttpPost !== undefined) {
    testCapacitorHttpPost = options.capacitorHttpPost;
  }
  if (options.enableDemnasNetworkInTests !== undefined) {
    testEnableDemnasNetworkInTests = options.enableDemnasNetworkInTests;
  }
  if (options.clearCaches) {
    memoryRawPngCache.clear();
    memoryDecodedTileCache.clear();
    memoryFailedTileCache.clear();
    inFlightTileLoads.clear();
    memoryDemnasProfileCache.clear();
    memoryDemnasPointCache.clear();
  }
}

/**
 * Indonesia Bounding Box Guard for DEMNAS BIG ImageServer (~8.3m):
 * Returns true strictly when `lat` is within `[-11.5, 6.5]` and `lng` is within `[94.5, 141.5]`.
 */
export function isWithinIndonesiaBounds(lat: number, lng: number): boolean {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return false;
  }
  return (
    lat >= INDONESIA_DEMNAS_BOUNDS.minLat &&
    lat <= INDONESIA_DEMNAS_BOUNDS.maxLat &&
    lng >= INDONESIA_DEMNAS_BOUNDS.minLng &&
    lng <= INDONESIA_DEMNAS_BOUNDS.maxLng
  );
}

function getDemnasPointCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/**
 * Deterministic cache key for DEMNAS profile arrays (keyed by explicit track/route ID or coordinate hash).
 */
export function computeDemnasProfileCacheKey(
  points: Array<{ lat: number; lng: number }>,
  cacheKey?: string
): string {
  if (cacheKey && cacheKey.trim().length > 0) {
    return `id:${cacheKey.trim()}:${points.length}`;
  }
  let hash = 2166136261;
  for (let i = 0; i < points.length; i++) {
    const token = `${points[i].lat.toFixed(5)},${points[i].lng.toFixed(5)};`;
    for (let j = 0; j < token.length; j++) {
      hash ^= token.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
  }
  return `coords:${points.length}:${(hash >>> 0).toString(16)}`;
}

function setDemnasProfileCache(key: string, values: Array<number | null>): void {
  if (memoryDemnasProfileCache.size >= MAX_DEMNAS_PROFILE_CACHE_ENTRIES) {
    const firstKey = memoryDemnasProfileCache.keys().next().value;
    if (firstKey !== undefined) {
      memoryDemnasProfileCache.delete(firstKey);
    }
  }
  memoryDemnasProfileCache.set(key, values.slice());
}

function setDemnasPointCache(lat: number, lng: number, value: number): void {
  if (memoryDemnasPointCache.size >= MAX_DEMNAS_POINT_CACHE_ENTRIES) {
    const firstKey = memoryDemnasPointCache.keys().next().value;
    if (firstKey !== undefined) {
      memoryDemnasPointCache.delete(firstKey);
    }
  }
  memoryDemnasPointCache.set(getDemnasPointCacheKey(lat, lng), value);
}

/**
 * Parses a single ArcGIS ImageServer `/getSamples` sample entry into a valid numeric elevation
 * (`Number.isFinite(num) && num > -500 && num < 9000`), explicitly converting via `parseFloat(String(value))`
 * and returning `null` for `NoData`, `NaN`, or ArcGIS F32 NoData spikes (e.g. `~1.13e38`).
 */
export function parseDemnasElevationSampleValue(rawSample: unknown): number | null {
  let rawVal: unknown = rawSample;
  if (rawSample && typeof rawSample === 'object') {
    const obj = rawSample as Record<string, unknown>;
    if ('value' in obj) {
      rawVal = obj.value;
    } else if (obj.attributes && typeof obj.attributes === 'object') {
      const attrs = obj.attributes as Record<string, unknown>;
      rawVal = attrs.value ?? attrs.Value ?? attrs.Raster ?? attrs.PixelValue;
    }
  }

  if (rawVal === null || rawVal === undefined || typeof rawVal === 'boolean') {
    return null;
  }

  const num = parseFloat(String(rawVal).trim());
  if (!Number.isFinite(num) || num <= -500 || num >= 9000) {
    return null;
  }
  return Number(num.toFixed(2));
}

/**
 * Linearly interpolates isolated `null` (NoData/out-of-range) DEMNAS elevation entries
 * from their nearest valid neighboring DEMNAS points (edge gaps clamp to the nearest valid neighbor).
 */
export function interpolateMissingDemnasPoints(
  values: Array<number | null>
): Array<number | null> {
  if (!Array.isArray(values) || values.length === 0) {
    return [];
  }
  const result = values.slice();
  const hasAnyValid = result.some((v) => v !== null && Number.isFinite(v));
  if (!hasAnyValid) {
    return result;
  }

  for (let i = 0; i < result.length; i++) {
    if (result[i] !== null && Number.isFinite(result[i])) {
      continue;
    }
    let prevIdx = -1;
    for (let l = i - 1; l >= 0; l--) {
      if (values[l] !== null && Number.isFinite(values[l])) {
        prevIdx = l;
        break;
      }
    }
    let nextIdx = -1;
    for (let r = i + 1; r < values.length; r++) {
      if (values[r] !== null && Number.isFinite(values[r])) {
        nextIdx = r;
        break;
      }
    }

    if (prevIdx !== -1 && nextIdx !== -1) {
      const prevVal = values[prevIdx] as number;
      const nextVal = values[nextIdx] as number;
      const t = (i - prevIdx) / (nextIdx - prevIdx);
      result[i] = Number((prevVal + (nextVal - prevVal) * t).toFixed(2));
    } else if (nextIdx !== -1) {
      result[i] = values[nextIdx] as number;
    } else if (prevIdx !== -1) {
      result[i] = values[prevIdx] as number;
    }
  }

  return result;
}

/**
 * Builds the `application/x-www-form-urlencoded` POST payload for DEMNAS BIG ImageServer `/getSamples`.
 * Uses `RSP_NearestNeighbor` to prevent ArcGIS ImageServer F32 NoData seamline bleed (`~1.13e38`).
 */
export function buildDemnasGetSamplesFormBody(points: Array<{ lat: number; lng: number }>): string {
  const geometry = JSON.stringify({
    points: points.map((p) => [Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))]),
    spatialReference: { wkid: 4326 },
  });
  const params = new URLSearchParams();
  params.set('geometry', geometry);
  params.set('geometryType', 'esriGeometryMultipoint');
  params.set('returnFirstValueOnly', 'true');
  params.set('interpolation', 'RSP_NearestNeighbor');
  params.set('f', 'json');
  return params.toString();
}

/**
 * Safely parses DEMNAS ImageServer / CapacitorHttp response payloads, handling both
 * already-parsed JSON objects and raw JSON strings without throwing.
 */
export function parseDemnasResponseData(rawData: unknown): unknown | null {
  if (rawData === null || rawData === undefined) {
    return null;
  }
  if (typeof rawData === 'string') {
    const trimmed = rawData.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  if (typeof rawData === 'object') {
    return rawData;
  }
  return null;
}

/**
 * Uniformly resamples an array of route coordinates down to at most `maxPoints` (default 80)
 * so manual DEMNAS BIG queries always complete in a single HTTP request without multi-batch stalls.
 * Always includes the exact start (`0`) and end (`N - 1`) indices.
 */
export function resampleRoutePointsForSingleDemnasRequest(
  points: Array<{ lat: number; lng: number }>,
  maxPoints: number = DEMNAS_MAX_SINGLE_REQUEST_POINTS
): {
  queryPoints: Array<{ lat: number; lng: number }>;
  sampleIndices: number[];
} {
  const safeMax = Math.max(2, Math.min(150, Math.round(maxPoints)));
  if (points.length <= safeMax) {
    return {
      queryPoints: points.slice(),
      sampleIndices: points.map((_, idx) => idx),
    };
  }
  const sampleIndices: number[] = [];
  const queryPoints: Array<{ lat: number; lng: number }> = [];
  const lastIdx = points.length - 1;
  for (let k = 0; k < safeMax; k++) {
    const mappedIdx = k === safeMax - 1 ? lastIdx : Math.round((k * lastIdx) / (safeMax - 1));
    sampleIndices.push(mappedIdx);
    queryPoints.push(points[mappedIdx]);
  }
  return { queryPoints, sampleIndices };
}

/**
 * Manual Opt-In Online Elevation Source (Indonesia Only): DEMNAS BIG ImageServer (~8.3m).
 * - Checks `isDeviceOnline()` and `isWithinIndonesiaBounds` for all sample points.
 * - Uses in-memory cache keyed by track/route ID or coordinate hash so re-selecting avoids re-fetching.
 * - If `points.length > 80`, resamples query points down to `<= 80` points so the entire route
 *   is fetched in a single fast request, then linearly interpolates back onto all route vertices.
 * - Dual-path transport with 8000ms timeout:
 *   1. Capacitor Android APK (`Capacitor.isNativePlatform() === true`): direct POST to `DEMNAS_DIRECT_URL`
 *      via `CapacitorHttp.post` (bypasses Android WebView CORS without global CapacitorHttp interception).
 *   2. Web / PWA (`!Capacitor.isNativePlatform()`): standard `fetch` POST to `DEMNAS_PWA_PROXY_URL`
 *      (Cloudflare CORS proxy) with `AbortController` timeout.
 * - Silently returns `null` on timeout, network/CORS error, invalid JSON, or mostly `NoData` (`< 50%` valid)
 *   so callers immediately fall back to Terrarium Bilinear (~30m).
 */
export async function fetchDemnasElevationsBatch(
  points: Array<{ lat: number; lng: number }>,
  options?: {
    cacheKey?: string;
    timeoutMs?: number;
    batchSize?: number;
  }
): Promise<Array<number | null> | null> {
  if (!Array.isArray(points) || points.length === 0) {
    return null;
  }
  if (!isDeviceOnline()) {
    return null;
  }
  // Indonesia-only bounding box guard
  if (!points.every((p) => isWithinIndonesiaBounds(p.lat, p.lng))) {
    return null;
  }

  // 1. Check in-memory profile cache first (instant hit on track re-selection)
  const profileCacheKey = computeDemnasProfileCacheKey(points, options?.cacheKey);
  const cachedProfile = memoryDemnasProfileCache.get(profileCacheKey);
  if (cachedProfile && cachedProfile.length === points.length) {
    return cachedProfile.slice();
  }

  // 2. Check if every single point is already present in memoryDemnasPointCache
  const pointCacheHits: number[] = [];
  let allPointsCached = true;
  for (let i = 0; i < points.length; i++) {
    const cachedVal = memoryDemnasPointCache.get(
      getDemnasPointCacheKey(points[i].lat, points[i].lng)
    );
    if (cachedVal === undefined) {
      allPointsCached = false;
      break;
    }
    pointCacheHits.push(cachedVal);
  }
  if (allPointsCached && pointCacheHits.length === points.length) {
    setDemnasProfileCache(profileCacheKey, pointCacheHits);
    return pointCacheHits;
  }

  // In unit tests configured solely for Terrarium tile mocks, avoid hitting the live BIG/proxy endpoint
  if (
    !testFetchDemnasSamples &&
    !testCapacitorHttpPost &&
    testEnableDemnasNetworkInTests !== true &&
    (testFetchTileBytes !== null || testDecodePngToRgba !== null)
  ) {
    return null;
  }

  const isNative = isElevationNativePlatform();
  if (!testFetchDemnasSamples && !isNative && typeof fetch !== 'function') {
    return null;
  }

  const maxRequestPoints = Math.max(
    1,
    Math.min(150, Math.round(options?.batchSize ?? DEMNAS_MAX_SINGLE_REQUEST_POINTS))
  );
  const timeoutMs = Math.max(250, Math.min(DEMNAS_TIMEOUT_MS, options?.timeoutMs ?? DEMNAS_TIMEOUT_MS));

  const { queryPoints, sampleIndices } = resampleRoutePointsForSingleDemnasRequest(
    points,
    maxRequestPoints
  );

  const sampledValues: Array<number | null> = new Array(queryPoints.length).fill(null);
  let validCount = 0;

  try {
    const body = buildDemnasGetSamplesFormBody(queryPoints);
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
    };
    const targetUrl = isNative ? DEMNAS_DIRECT_URL : DEMNAS_PWA_PROXY_URL;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let timedOut = false;

    const timeoutPromise = new Promise<null>((resolve) => {
      if (typeof setTimeout === 'function') {
        timer = setTimeout(() => {
          timedOut = true;
          try {
            controller?.abort();
          } catch {
            // ignore abort errors
          }
          resolve(null);
        }, timeoutMs);
      }
    });

    const requestPromise = (async (): Promise<unknown | null> => {
      try {
        if (testFetchDemnasSamples) {
          const raw = await testFetchDemnasSamples(queryPoints, {
            url: targetUrl,
            method: 'POST',
            headers,
            body,
            timeoutMs,
            signal: controller?.signal,
            transport: isNative ? 'capacitor_http' : 'fetch',
          });
          return parseDemnasResponseData(raw);
        }

        if (isNative) {
          const postFn =
            testCapacitorHttpPost ??
            ((opts: DemnasCapacitorHttpPostRequest) => CapacitorHttp.post(opts));
          const response = await postFn({
            url: DEMNAS_DIRECT_URL,
            headers,
            data: body,
            connectTimeout: timeoutMs,
            readTimeout: timeoutMs,
          });
          if (
            !response ||
            typeof response.status !== 'number' ||
            response.status < 200 ||
            response.status >= 300
          ) {
            return null;
          }
          return parseDemnasResponseData(response.data);
        }

        const response = await fetch(DEMNAS_PWA_PROXY_URL, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          headers,
          body,
          signal: controller ? controller.signal : undefined,
        });
        if (!response || !response.ok) {
          return null;
        }
        const rawJson = await response.json();
        return parseDemnasResponseData(rawJson);
      } catch {
        return null;
      }
    })();

    let data: unknown = null;
    try {
      data = await Promise.race([requestPromise, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }

    if (timedOut || !data || typeof data !== 'object') {
      return null;
    }

    const payload = data as { samples?: unknown[]; error?: unknown };
    if (payload.error || !Array.isArray(payload.samples) || payload.samples.length === 0) {
      return null;
    }

    // Align parsed samples back to the queryPoints indices (respecting explicit locationId when present)
    if (payload.samples.length === queryPoints.length) {
      const hasValidLocationIds = payload.samples.every((s) => {
        const id = (s as { locationId?: unknown })?.locationId;
        return (
          typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < queryPoints.length
        );
      });
      for (let i = 0; i < queryPoints.length; i++) {
        const sample = payload.samples[i] as { locationId?: number };
        const targetIdx = hasValidLocationIds ? (sample.locationId as number) : i;
        sampledValues[targetIdx] = parseDemnasElevationSampleValue(sample);
      }
    } else {
      for (let i = 0; i < payload.samples.length; i++) {
        const sample = payload.samples[i] as {
          locationId?: number;
          location?: { x?: number; y?: number };
        };
        const parsedVal = parseDemnasElevationSampleValue(sample);
        if (parsedVal === null) continue;
        if (
          typeof sample?.locationId === 'number' &&
          sample.locationId >= 0 &&
          sample.locationId < queryPoints.length
        ) {
          sampledValues[sample.locationId] = parsedVal;
        } else if (
          sample?.location &&
          typeof sample.location.x === 'number' &&
          typeof sample.location.y === 'number'
        ) {
          let bestIdx = -1;
          let bestDist = Infinity;
          for (let j = 0; j < queryPoints.length; j++) {
            const d =
              Math.abs(queryPoints[j].lng - sample.location.x) +
              Math.abs(queryPoints[j].lat - sample.location.y);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = j;
            }
          }
          if (bestIdx !== -1 && bestDist < 0.002) {
            sampledValues[bestIdx] = parsedVal;
          }
        } else if (i < queryPoints.length) {
          sampledValues[i] = parsedVal;
        }
      }
    }

    for (let i = 0; i < queryPoints.length; i++) {
      if (sampledValues[i] !== null) {
        validCount++;
      }
    }
  } catch {
    return null;
  }

  // Only fall back to Terrarium if > 50% of sampled points are invalid
  if (validCount / queryPoints.length < DEMNAS_MIN_VALID_RATIO) {
    return null;
  }

  // Cache genuine non-interpolated point samples
  for (let i = 0; i < queryPoints.length; i++) {
    const rawValid = sampledValues[i];
    if (rawValid !== null) {
      setDemnasPointCache(queryPoints[i].lat, queryPoints[i].lng, rawValid);
    }
  }

  // Fill isolated NoData spikes among sampled points
  const interpolatedSampled = interpolateMissingDemnasPoints(sampledValues);

  // Expand sampled elevations back onto the full route point array if resampled
  let finalElevations: Array<number | null>;
  if (queryPoints.length === points.length) {
    finalElevations = interpolatedSampled;
  } else {
    const expanded: Array<number | null> = new Array(points.length).fill(null);
    for (let k = 0; k < sampleIndices.length; k++) {
      expanded[sampleIndices[k]] = interpolatedSampled[k];
    }
    finalElevations = interpolateMissingDemnasPoints(expanded);
  }

  setDemnasProfileCache(profileCacheKey, finalElevations);

  return finalElevations;
}

export function isElevationNativePlatform(): boolean {
  if (testIsNativePlatform !== null) {
    return testIsNativePlatform;
  }
  try {
    return Boolean(
      Capacitor &&
        typeof Capacitor.isNativePlatform === 'function' &&
        Capacitor.isNativePlatform()
    );
  } catch {
    return false;
  }
}

function isDeviceOnline(): boolean {
  if (testIsOnline !== null) {
    return testIsOnline;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

function getFilesystem(): CapacitorFilesystemAdapter {
  if (testFilesystemAdapter) {
    return testFilesystemAdapter;
  }
  return Filesystem as unknown as CapacitorFilesystemAdapter;
}

/**
 * 1. TERRARIUM RGB FORMULA DECODER
 * Decodes elevation in meters from pixel RGB values using the exact AWS Terrarium formula:
 * `elevation = (R * 256 + G + B / 256) - 32768`
 */
export function decodeTerrariumRgb(r: number, g: number, b: number): number {
  const raw = r * 256 + g + b / 256 - 32768;
  return Number(raw.toFixed(2));
}

/**
 * Encodes an elevation in meters into Terrarium RGB `[R, G, B]` values (0–255).
 * Useful for generating synthetic test tiles and verifying exact round-trip decoding.
 */
export function encodeElevationToTerrariumRgb(elevationMeters: number): [number, number, number] {
  const shifted = Math.max(0, Math.min(65535.996, elevationMeters + 32768));
  const r = Math.floor(shifted / 256);
  const rem = shifted - r * 256;
  const g = Math.floor(rem);
  const b = Math.round((rem - g) * 256);
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
  ];
}

/**
 * Builds the AWS Terrarium RGB tile URL for `{z}/{x}/{y}`.
 */
export function buildTerrariumTileUrl(z: number, x: number, y: number): string {
  return `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
}

export function getTerrariumTileKey(z: number, x: number, y: number): string {
  return `${z}_${x}_${y}`;
}

export function getCapacitorDemTilePath(z: number, x: number, y: number): string {
  return `${CAPACITOR_DEM_FOLDER}/${z}_${x}_${y}.png`;
}

/**
 * Converts geographic `(lat, lng)` at zoom `z` (default 14) into slippy tile `{z, x, y}`
 * and intra-tile pixel coordinates `(pixelX, pixelY)` within the 256×256 PNG.
 */
export function latLngToTerrariumTileCoord(
  lat: number,
  lng: number,
  zoom: number = DEFAULT_TERRARIUM_ZOOM
): TerrariumTileCoord {
  const z = Math.max(0, Math.min(15, Math.round(zoom)));
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const normalizedLng = ((((lng + 180) % 360) + 360) % 360) - 180;

  const n = Math.pow(2, z);
  const exactTileX = ((normalizedLng + 180) / 360) * n;
  const latRad = (clampedLat * Math.PI) / 180;
  const exactTileY =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const x = Math.max(0, Math.min(n - 1, Math.floor(exactTileX)));
  const y = Math.max(0, Math.min(n - 1, Math.floor(exactTileY)));

  const fracTileX = Math.max(0, Math.min(0.999999, exactTileX - x));
  const fracTileY = Math.max(0, Math.min(0.999999, exactTileY - y));

  const exactPixelX = fracTileX * TERRARIUM_TILE_SIZE;
  const exactPixelY = fracTileY * TERRARIUM_TILE_SIZE;
  const pixelX = Math.max(0, Math.min(TERRARIUM_TILE_SIZE - 1, Math.floor(exactPixelX)));
  const pixelY = Math.max(0, Math.min(TERRARIUM_TILE_SIZE - 1, Math.floor(exactPixelY)));

  return {
    z,
    x,
    y,
    pixelX,
    pixelY,
    fracX: exactPixelX - pixelX,
    fracY: exactPixelY - pixelY,
    exactPixelX,
    exactPixelY,
    url: buildTerrariumTileUrl(z, x, y),
    key: getTerrariumTileKey(z, x, y),
  };
}

/**
 * Enumerates all AWS Terrarium tiles at the given zoom levels (defaults to `[13, 14]`)
 * covering the specified geographic bounding box.
 */
export function enumerateTerrariumTilesForBBox(
  bboxInput: ElevationBBox,
  zoomLevels: number[] = [13, 14],
  maxTilesCap: number = 350
): Array<{ z: number; x: number; y: number; key: string; url: string }> {
  const north = bboxInput.north ?? bboxInput.northLat;
  const south = bboxInput.south ?? bboxInput.southLat;
  const east = bboxInput.east ?? bboxInput.eastLon;
  const west = bboxInput.west ?? bboxInput.westLon;

  if (
    typeof north !== 'number' ||
    typeof south !== 'number' ||
    typeof east !== 'number' ||
    typeof west !== 'number' ||
    !Number.isFinite(north) ||
    !Number.isFinite(south) ||
    !Number.isFinite(east) ||
    !Number.isFinite(west)
  ) {
    return [];
  }

  const maxLat = Math.max(north, south);
  const minLat = Math.min(north, south);
  const maxLng = Math.max(east, west);
  const minLng = Math.min(east, west);

  const tiles: Array<{ z: number; x: number; y: number; key: string; url: string }> = [];
  const seen = new Set<string>();

  for (const rawZ of zoomLevels) {
    const z = Math.max(10, Math.min(15, Math.round(rawZ)));
    const nw = latLngToTerrariumTileCoord(maxLat, minLng, z);
    const se = latLngToTerrariumTileCoord(minLat, maxLng, z);

    const minX = Math.min(nw.x, se.x);
    const maxX = Math.max(nw.x, se.x);
    const minY = Math.min(nw.y, se.y);
    const maxY = Math.max(nw.y, se.y);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        if (tiles.length >= maxTilesCap) {
          return tiles;
        }
        const key = getTerrariumTileKey(z, x, y);
        if (!seen.has(key)) {
          seen.add(key);
          tiles.push({
            z,
            x,
            y,
            key,
            url: buildTerrariumTileUrl(z, x, y),
          });
        }
      }
    }
  }

  return tiles;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(sub));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(clean, 'base64'));
  }
  const binaryString = atob(clean);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

let cachedTerrariumIdbPromise: Promise<IDBDatabase | null> | null = null;

function openTerrariumIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (cachedTerrariumIdbPromise) {
    return cachedTerrariumIdbPromise;
  }
  cachedTerrariumIdbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(TERRARIUM_IDB_NAME, TERRARIUM_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TERRARIUM_TILES)) {
          db.createObjectStore(STORE_TERRARIUM_TILES);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          cachedTerrariumIdbPromise = null;
        };
        db.onclose = () => {
          cachedTerrariumIdbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedTerrariumIdbPromise = null;
        resolve(null);
      };
    } catch {
      cachedTerrariumIdbPromise = null;
      resolve(null);
    }
  });
  return cachedTerrariumIdbPromise;
}

/**
 * Reads a cached Terrarium PNG tile from local offline storage:
 * 1. In-memory cache
 * 2. Capacitor Filesystem (`Directory.Data` / `landnav_dem_tiles/{z}_{x}_{y}.png`) if native APK
 * 3. Browser `IndexedDB` (`landnav_terrarium_dem_cache_db_v1`) if Web/PWA
 */
export async function readTerrariumTileFromOfflineCache(
  z: number,
  x: number,
  y: number
): Promise<Uint8Array | null> {
  const key = getTerrariumTileKey(z, x, y);
  const mem = memoryRawPngCache.get(key);
  if (mem) {
    return mem;
  }

  if (isElevationNativePlatform()) {
    try {
      const fs = getFilesystem();
      const path = getCapacitorDemTilePath(z, x, y);
      const res = await fs.readFile({
        path,
        directory: Directory.Data,
      });
      if (typeof res.data === 'string') {
        const bytes = base64ToUint8Array(res.data);
        memoryRawPngCache.set(key, bytes);
        return bytes;
      }
      if (typeof Blob !== 'undefined' && res.data instanceof Blob) {
        const buf = await res.data.arrayBuffer();
        const bytes = new Uint8Array(buf);
        memoryRawPngCache.set(key, bytes);
        return bytes;
      }
    } catch {
      return null;
    }
  }

  const db = await openTerrariumIdb();
  if (db) {
    const stored = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(STORE_TERRARIUM_TILES, 'readonly');
        const req = tx.objectStore(STORE_TERRARIUM_TILES).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        cachedTerrariumIdbPromise = null;
        resolve(null);
      }
    });

    if (stored instanceof Uint8Array) {
      memoryRawPngCache.set(key, stored);
      return stored;
    }
    if (stored instanceof ArrayBuffer) {
      const bytes = new Uint8Array(stored);
      memoryRawPngCache.set(key, bytes);
      return bytes;
    }
    if (typeof Blob !== 'undefined' && stored instanceof Blob) {
      const buf = await stored.arrayBuffer();
      const bytes = new Uint8Array(buf);
      memoryRawPngCache.set(key, bytes);
      return bytes;
    }
  }

  return null;
}

/**
 * Persists a downloaded Terrarium PNG tile into local offline storage:
 * - On Capacitor Android APK: `@capacitor/filesystem` (`Directory.Data` inside `landnav_dem_tiles/`)
 * - On Web/PWA: `IndexedDB` (`landnav_terrarium_dem_cache_db_v1`)
 */
export async function writeTerrariumTileToOfflineCache(
  z: number,
  x: number,
  y: number,
  pngBytes: Uint8Array
): Promise<void> {
  const key = getTerrariumTileKey(z, x, y);
  memoryRawPngCache.set(key, pngBytes);

  if (isElevationNativePlatform()) {
    try {
      const fs = getFilesystem();
      const path = getCapacitorDemTilePath(z, x, y);
      await fs.writeFile({
        path,
        data: uint8ArrayToBase64(pngBytes),
        directory: Directory.Data,
        recursive: true,
      });
      return;
    } catch {
      // Fallback to memory/IndexedDB if filesystem write fails
    }
  }

  const db = await openTerrariumIdb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_TERRARIUM_TILES, 'readwrite');
        const blobToSave =
          typeof Blob !== 'undefined'
            ? new Blob([pngBytes.slice().buffer as ArrayBuffer], { type: 'image/png' })
            : pngBytes;
        tx.objectStore(STORE_TERRARIUM_TILES).put(blobToSave, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        cachedTerrariumIdbPromise = null;
        resolve();
      }
    });
  }
}

/**
 * Checks whether a Terrarium tile `{z, x, y}` is already cached offline.
 */
export async function isTerrariumTileCachedOffline(
  z: number,
  x: number,
  y: number
): Promise<boolean> {
  const bytes = await readTerrariumTileFromOfflineCache(z, x, y);
  return Boolean(bytes && bytes.byteLength > 0);
}

/**
 * Fetches raw Terrarium tile PNG bytes from network with a clean timeout.
 * Returns `null` cleanly if offline or if the request fails.
 */
async function fetchTerrariumTileBytesFromNetwork(
  z: number,
  x: number,
  y: number,
  timeoutMs: number = 4500
): Promise<Uint8Array | null> {
  if (!isDeviceOnline()) {
    return null;
  }

  const url = buildTerrariumTileUrl(z, x, y);
  if (testFetchTileBytes) {
    try {
      return await testFetchTileBytes(url, { z, x, y });
    } catch {
      return null;
    }
  }

  if (typeof fetch !== 'function') {
    return null;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const effectiveTimeout = Math.max(500, timeoutMs || 4500);

  const timeoutPromise = new Promise<null>((resolve) => {
    if (typeof setTimeout === 'function') {
      timer = setTimeout(() => {
        try {
          controller?.abort();
        } catch {
          // ignore
        }
        resolve(null);
      }, effectiveTimeout);
    }
  });

  try {
    const fetchAndRead = (async (): Promise<Uint8Array | null> => {
      const response = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        signal: controller ? controller.signal : undefined,
      });
      if (!response || !response.ok) {
        console.warn(
          `[ElevationService] Terrarium DEM fetch returned HTTP ${response?.status ?? 'ERR'} for ${z}/${x}/${y}`
        );
        return null;
      }
      const buf = await response.arrayBuffer();
      if (!buf || buf.byteLength === 0) {
        console.warn(
          `[ElevationService] Terrarium DEM fetch returned empty body for ${z}/${x}/${y}`
        );
        return null;
      }
      return new Uint8Array(buf);
    })().catch((err) => {
      if ((err as { name?: string })?.name !== 'AbortError') {
        console.warn(`[ElevationService] Terrarium DEM fetch error for ${z}/${x}/${y}:`, err);
      }
      return null;
    });

    return await Promise.race([fetchAndRead, timeoutPromise]);
  } catch (err) {
    console.warn(`[ElevationService] Terrarium DEM fetch exception for ${z}/${x}/${y}:`, err);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Decodes a 256×256 PNG byte buffer into raw RGBA pixel values using OffscreenCanvas / HTMLCanvasElement.
 */
async function decodePngBytesToTerrariumTile(
  pngBytes: Uint8Array,
  z: number,
  x: number,
  y: number
): Promise<DecodedTerrariumTile | null> {
  if (testDecodePngToRgba) {
    try {
      return await testDecodePngToRgba(pngBytes, { z, x, y });
    } catch {
      return null;
    }
  }

  // Fallback for synthetic raw RGBA buffers in headless environments (256 * 256 * 4 = 262144 bytes)
  if (pngBytes.byteLength === TERRARIUM_TILE_SIZE * TERRARIUM_TILE_SIZE * 4) {
    return {
      z,
      x,
      y,
      width: TERRARIUM_TILE_SIZE,
      height: TERRARIUM_TILE_SIZE,
      rgba: pngBytes,
    };
  }

  try {
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined') {
      const blob = new Blob([pngBytes.slice().buffer as ArrayBuffer], { type: 'image/png' });
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width || TERRARIUM_TILE_SIZE, bitmap.height || TERRARIUM_TILE_SIZE);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        bitmap.close?.();
        return null;
      }
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      bitmap.close?.();
      return {
        z,
        x,
        y,
        width: canvas.width,
        height: canvas.height,
        rgba: imgData.data,
      };
    }

    if (typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([pngBytes.slice().buffer as ArrayBuffer], { type: 'image/png' });
      const objectUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = (err) => reject(err);
          el.src = objectUrl;
        });
        const w = img.naturalWidth || TERRARIUM_TILE_SIZE;
        const h = img.naturalHeight || TERRARIUM_TILE_SIZE;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        return {
          z,
          x,
          y,
          width: w,
          height: h,
          rgba: imgData.data,
        };
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Loads and decodes a Terrarium tile `{z, x, y}` following a strict Offline-First strategy:
 * 1. Check decoded memory cache.
 * 2. Check offline storage (`IndexedDB` on Web/PWA or `@capacitor/filesystem` on Android APK).
 * 3. If not cached and device is online, fetch from AWS Terrarium S3, cache it offline, and decode.
 * 4. If offline and not cached, return `null` cleanly without throwing.
 */
export async function loadDecodedTerrariumTile(
  z: number,
  x: number,
  y: number,
  timeoutMs?: number
): Promise<DecodedTerrariumTile | null> {
  const key = getTerrariumTileKey(z, x, y);
  const memCached = memoryDecodedTileCache.get(key);
  if (memCached) {
    return memCached;
  }

  const failedAt = memoryFailedTileCache.get(key);
  if (failedAt && Date.now() - failedAt < FAILED_TILE_TTL_MS) {
    return null;
  }

  const existingInFlight = inFlightTileLoads.get(key);
  if (existingInFlight) {
    return existingInFlight;
  }

  const loadPromise = (async (): Promise<DecodedTerrariumTile | null> => {
    try {
      // 1. Offline Cache First
      let pngBytes = await readTerrariumTileFromOfflineCache(z, x, y);

      // 2. Network Fetch if not in offline cache
      if (!pngBytes) {
        pngBytes = await fetchTerrariumTileBytesFromNetwork(z, x, y, timeoutMs);
        if (pngBytes) {
          await writeTerrariumTileToOfflineCache(z, x, y, pngBytes);
        }
      }

      let decoded: DecodedTerrariumTile | null = null;
      if (pngBytes) {
        decoded = await decodePngBytesToTerrariumTile(pngBytes, z, x, y);
      } else if (
        isDeviceOnline() &&
        !testFetchTileBytes &&
        typeof document !== 'undefined' &&
        typeof Image !== 'undefined'
      ) {
        // 3. Browser Image CORS fallback if fetch() was blocked or returned empty
        try {
          const url = buildTerrariumTileUrl(z, x, y);
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            const t = setTimeout(() => reject(new Error('Image load timeout')), timeoutMs ?? 4500);
            el.onload = () => {
              clearTimeout(t);
              resolve(el);
            };
            el.onerror = (err) => {
              clearTimeout(t);
              reject(err);
            };
            el.src = url;
          });
          const w = img.naturalWidth || TERRARIUM_TILE_SIZE;
          const h = img.naturalHeight || TERRARIUM_TILE_SIZE;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            const imgData = ctx.getImageData(0, 0, w, h);
            decoded = { z, x, y, width: w, height: h, rgba: imgData.data };
          }
        } catch (imgErr) {
          console.warn(
            `[ElevationService] Terrarium DEM image fallback failed for ${z}/${x}/${y}:`,
            imgErr
          );
        }
      }

      if (!decoded) {
        console.warn(`[ElevationService] Terrarium DEM tile ${z}/${x}/${y} unavailable or empty.`);
        memoryFailedTileCache.set(key, Date.now());
        return null;
      }

      memoryDecodedTileCache.set(key, decoded);
      memoryFailedTileCache.delete(key);
      return decoded;
    } finally {
      inFlightTileLoads.delete(key);
    }
  })();

  inFlightTileLoads.set(key, loadPromise);
  return loadPromise;
}

function readSingleTilePixelElevation(
  tile: DecodedTerrariumTile,
  px: number,
  py: number
): number | null {
  const w = tile.width || TERRARIUM_TILE_SIZE;
  const h = tile.height || TERRARIUM_TILE_SIZE;
  const clampedX = Math.max(0, Math.min(w - 1, Math.floor(px)));
  const clampedY = Math.max(0, Math.min(h - 1, Math.floor(py)));
  const idx = (clampedY * w + clampedX) * 4;
  if (idx + 2 >= tile.rgba.length) {
    return null;
  }
  const r = tile.rgba[idx];
  const g = tile.rgba[idx + 1];
  const b = tile.rgba[idx + 2];
  const elevation = decodeTerrariumRgb(r, g, b);
  if (!Number.isFinite(elevation) || elevation < -11000 || elevation > 9000) {
    return null;
  }
  return elevation;
}

/**
 * 1. BILINEAR INTERPOLATION FOR TERRARIUM DEM TILES
 * Computes exact fractional pixel coordinates `(fx, fy)` inside the 256×256 tile and performs
 * Bilinear Interpolation across the 4 surrounding pixels `(x0, y0)`, `(x1, y0)`, `(x0, y1)`, `(x1, y1)`
 * (clamping safely at tile edges `[0, 255]`). Eliminates stair-stepping artifacts on elevation profiles and slopes.
 */
export function sampleDecodedTileElevationBilinear(
  tile: DecodedTerrariumTile,
  exactPixelX: number,
  exactPixelY: number
): number | null {
  const w = tile.width || TERRARIUM_TILE_SIZE;
  const h = tile.height || TERRARIUM_TILE_SIZE;

  const clampedExactX = Math.max(0, Math.min(w - 1, exactPixelX));
  const clampedExactY = Math.max(0, Math.min(h - 1, exactPixelY));

  const x0 = Math.max(0, Math.min(w - 1, Math.floor(clampedExactX)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(clampedExactY)));
  const x1 = Math.max(0, Math.min(w - 1, x0 + 1));
  const y1 = Math.max(0, Math.min(h - 1, y0 + 1));

  const fx = Math.max(0, Math.min(1, clampedExactX - x0));
  const fy = Math.max(0, Math.min(1, clampedExactY - y0));

  const e00 = readSingleTilePixelElevation(tile, x0, y0);
  const e10 = readSingleTilePixelElevation(tile, x1, y0);
  const e01 = readSingleTilePixelElevation(tile, x0, y1);
  const e11 = readSingleTilePixelElevation(tile, x1, y1);

  if (e00 !== null && e10 !== null && e01 !== null && e11 !== null) {
    const top = e00 * (1 - fx) + e10 * fx;
    const bottom = e01 * (1 - fx) + e11 * fx;
    const interpolated = top * (1 - fy) + bottom * fy;
    return Number(interpolated.toFixed(2));
  }

  // Graceful partial-corner weighted interpolation if a corner pixel is invalid
  const weightedCorners: Array<{ val: number | null; weight: number }> = [
    { val: e00, weight: (1 - fx) * (1 - fy) },
    { val: e10, weight: fx * (1 - fy) },
    { val: e01, weight: (1 - fx) * fy },
    { val: e11, weight: fx * fy },
  ];
  let weightedSum = 0;
  let totalWeight = 0;
  for (const c of weightedCorners) {
    if (c.val !== null) {
      weightedSum += c.val * c.weight;
      totalWeight += c.weight;
    }
  }
  if (totalWeight <= 0) {
    return e00;
  }
  return Number((weightedSum / totalWeight).toFixed(2));
}

function sampleDecodedTileElevation(
  tile: DecodedTerrariumTile,
  coord: Pick<TerrariumTileCoord, 'pixelX' | 'pixelY' | 'fracX' | 'fracY' | 'exactPixelX' | 'exactPixelY'>
): number | null {
  const exactX =
    typeof coord.exactPixelX === 'number' && Number.isFinite(coord.exactPixelX)
      ? coord.exactPixelX
      : coord.pixelX + (coord.fracX || 0);
  const exactY =
    typeof coord.exactPixelY === 'number' && Number.isFinite(coord.exactPixelY)
      ? coord.exactPixelY
      : coord.pixelY + (coord.fracY || 0);
  return sampleDecodedTileElevationBilinear(tile, exactX, exactY);
}

/**
 * 1 & 3. GET ELEVATION AT (lat, lng)
 * Samples elevation in meters at `(lat, lng)`:
 * - Primary (Online in Indonesia, unless `skipDemnas: true`): DEMNAS BIG ImageServer (~8.3m) with in-memory cache
 * - Automatic Fallback (Offline / Global / Timeout / Error): AWS Terrarium RGB tiles using Bilinear Interpolation (~30m)
 * Never throws: returns `null` cleanly if offline and DEM tiles for that area are not cached.
 */
export async function getElevationAt(
  lat: number,
  lng: number,
  options?: { zoom?: number; timeoutMs?: number; skipDemnas?: boolean }
): Promise<number | null> {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  try {
    const storedPref = getStoredDemSourcePref();
    const effectivePref: DemSourcePref =
      options?.skipDemnas === true && storedPref === 'demnas' ? 'terrarium' : storedPref;
    const allowDemnas = !options?.skipDemnas && effectivePref === 'demnas';

    // Manual Opt-In Tier: DEMNAS BIG (~8.3m) point cache or live query when online inside Indonesia
    if (allowDemnas && isWithinIndonesiaBounds(lat, lng)) {
      const cachedDemnas = memoryDemnasPointCache.get(getDemnasPointCacheKey(lat, lng));
      if (cachedDemnas !== undefined) {
        return cachedDemnas;
      }
      if (isDeviceOnline()) {
        const demnasVals = await fetchDemnasElevationsBatch([{ lat, lng }], {
          timeoutMs: options?.timeoutMs ?? DEMNAS_TIMEOUT_MS,
        });
        if (demnasVals && demnasVals[0] !== null && Number.isFinite(demnasVals[0])) {
          return demnasVals[0];
        }
      }
    }

    const primaryZoom = options?.zoom ? Math.max(7, Math.min(15, Math.round(options.zoom))) : DEFAULT_TERRARIUM_ZOOM;
    const timeoutMs = options?.timeoutMs;
    const primaryCoord = latLngToTerrariumTileCoord(lat, lng, primaryZoom);
    const primaryKey = getTerrariumTileKey(primaryCoord.z, primaryCoord.x, primaryCoord.y);

    // 0. Instant synchronous memory cache hits (decoded tile or recent failure)
    const memTile = memoryDecodedTileCache.get(primaryKey);
    if (memTile) {
      return sampleDecodedTileElevation(memTile, primaryCoord);
    }

    const primaryFailedAt = memoryFailedTileCache.get(primaryKey);
    const primaryRecentlyFailed = Boolean(primaryFailedAt && Date.now() - primaryFailedAt < FAILED_TILE_TTL_MS);

    if (primaryRecentlyFailed) {
      // Only fall back to Z13 if already decoded in memory
      if (primaryZoom === 14) {
        const z13Coord = latLngToTerrariumTileCoord(lat, lng, 13);
        const z13Mem = memoryDecodedTileCache.get(getTerrariumTileKey(z13Coord.z, z13Coord.x, z13Coord.y));
        if (z13Mem) {
          return sampleDecodedTileElevation(z13Mem, z13Coord);
        }
      }
      return null;
    }

    // First check if primaryZoom (e.g. Z14) or fallback Z13 is already in offline cache
    // so offline lookups hit cached Z13 tiles immediately without trying network first
    const z14Cached = await readTerrariumTileFromOfflineCache(
      primaryCoord.z,
      primaryCoord.x,
      primaryCoord.y
    );
    if (z14Cached) {
      const decoded = await loadDecodedTerrariumTile(primaryCoord.z, primaryCoord.x, primaryCoord.y, timeoutMs);
      if (decoded) {
        return sampleDecodedTileElevation(decoded, primaryCoord);
      }
    }

    if (primaryZoom !== 13) {
      const z13Coord = latLngToTerrariumTileCoord(lat, lng, 13);
      const z13Cached = await readTerrariumTileFromOfflineCache(z13Coord.z, z13Coord.x, z13Coord.y);
      if (z13Cached && !isDeviceOnline()) {
        const decoded13 = await loadDecodedTerrariumTile(z13Coord.z, z13Coord.x, z13Coord.y, timeoutMs);
        if (decoded13) {
          return sampleDecodedTileElevation(decoded13, z13Coord);
        }
      }
    }

    // Attempt full load at primaryZoom (cache -> network)
    const tile = await loadDecodedTerrariumTile(primaryCoord.z, primaryCoord.x, primaryCoord.y, timeoutMs);
    if (tile) {
      return sampleDecodedTileElevation(tile, primaryCoord);
    }

    // Fallback to Zoom 13 only when primaryZoom was 14 and Z13 hasn't recently failed
    if (primaryZoom === 14) {
      const fallbackCoord = latLngToTerrariumTileCoord(lat, lng, 13);
      const fallbackKey = getTerrariumTileKey(fallbackCoord.z, fallbackCoord.x, fallbackCoord.y);
      const fallbackFailedAt = memoryFailedTileCache.get(fallbackKey);
      if (!fallbackFailedAt || Date.now() - fallbackFailedAt >= FAILED_TILE_TTL_MS) {
        const fallbackTile = await loadDecodedTerrariumTile(
          fallbackCoord.z,
          fallbackCoord.x,
          fallbackCoord.y,
          timeoutMs
        );
        if (fallbackTile) {
          return sampleDecodedTileElevation(fallbackTile, fallbackCoord);
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * 2. TRUE TERRAIN SLOPE & CROSS-SLOPE DETECTION
 * Samples bilinearly interpolated elevation at 4 cardinal offsets (~20–25m North, South, East, West)
 * around `(lat, lng)` to calculate the true 2D terrain gradient vector:
 * - `dz_dx = (elevE - elevW) / (2 * stepMeters)`
 * - `dz_dy = (elevN - elevS) / (2 * stepMeters)`
 * - `trueTerrainSlopeDeg = Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy)) * (180 / Math.PI)`
 */
export function computeTrueTerrainSlopeFromCardinalElevations(params: {
  elevN: number | null;
  elevS: number | null;
  elevE: number | null;
  elevW: number | null;
  stepMeters?: number;
}): {
  dzDx: number | null;
  dzDy: number | null;
  trueTerrainSlopeDeg: number | null;
} {
  const { elevN, elevS, elevE, elevW } = params;
  const stepMeters = Math.max(1, params.stepMeters ?? DEFAULT_TERRAIN_SLOPE_STEP_METERS);
  if (
    elevN === null ||
    elevS === null ||
    elevE === null ||
    elevW === null ||
    !Number.isFinite(elevN) ||
    !Number.isFinite(elevS) ||
    !Number.isFinite(elevE) ||
    !Number.isFinite(elevW)
  ) {
    return {
      dzDx: null,
      dzDy: null,
      trueTerrainSlopeDeg: null,
    };
  }
  const dz_dx = (elevE - elevW) / (2 * stepMeters);
  const dz_dy = (elevN - elevS) / (2 * stepMeters);
  const trueTerrainSlopeDeg =
    Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy)) * (180 / Math.PI);
  return {
    dzDx: Number(dz_dx.toFixed(4)),
    dzDy: Number(dz_dy.toFixed(4)),
    trueTerrainSlopeDeg: Number(trueTerrainSlopeDeg.toFixed(2)),
  };
}

export async function getTerrainSlopeAt(
  lat: number,
  lng: number,
  options?: {
    stepMeters?: number;
    zoom?: number;
    timeoutMs?: number;
    skipDemnas?: boolean;
  }
): Promise<TerrainSlopeSampleResult> {
  const stepMeters = Math.max(5, options?.stepMeters ?? DEFAULT_TERRAIN_SLOPE_STEP_METERS);
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -89.9 ||
    lat > 89.9 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      elevationMeters: null,
      elevN: null,
      elevS: null,
      elevE: null,
      elevW: null,
      dzDx: null,
      dzDy: null,
      trueTerrainSlopeDeg: null,
      stepMeters,
    };
  }

  const metersPerDegLat = 111132.92;
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const metersPerDegLng = 111412.84 * cosLat;

  const dLat = stepMeters / metersPerDegLat;
  const dLng = stepMeters / metersPerDegLng;

  const cardinalCoords = [
    { lat, lng },
    { lat: lat + dLat, lng },
    { lat: lat - dLat, lng },
    { lat, lng: lng + dLng },
    { lat, lng: lng - dLng },
  ];

  // Try batched DEMNAS query for all 5 cardinal points when inside Indonesia & enabled
  let sampled: Array<number | null> | null = null;
  if (!options?.skipDemnas && isDeviceOnline() && isWithinIndonesiaBounds(lat, lng)) {
    sampled = await fetchDemnasElevationsBatch(cardinalCoords, {
      timeoutMs: options?.timeoutMs ?? DEMNAS_TIMEOUT_MS,
    });
  }

  let elevationMeters: number | null;
  let elevN: number | null;
  let elevS: number | null;
  let elevE: number | null;
  let elevW: number | null;

  if (sampled && sampled.length === 5 && sampled.every((v) => v !== null)) {
    [elevationMeters, elevN, elevS, elevE, elevW] = sampled;
  } else {
    const elevOpts = { zoom: options?.zoom, timeoutMs: options?.timeoutMs, skipDemnas: true };
    [elevationMeters, elevN, elevS, elevE, elevW] = await Promise.all([
      getElevationAt(lat, lng, elevOpts),
      getElevationAt(lat + dLat, lng, elevOpts),
      getElevationAt(lat - dLat, lng, elevOpts),
      getElevationAt(lat, lng + dLng, elevOpts),
      getElevationAt(lat, lng - dLng, elevOpts),
    ]);
  }

  const grad = computeTrueTerrainSlopeFromCardinalElevations({
    elevN,
    elevS,
    elevE,
    elevW,
    stepMeters,
  });

  return {
    elevationMeters,
    elevN,
    elevS,
    elevE,
    elevW,
    dzDx: grad.dzDx,
    dzDy: grad.dzDy,
    trueTerrainSlopeDeg: grad.trueTerrainSlopeDeg,
    stepMeters,
  };
}

/**
 * Batched 2D terrain slope calculation across an array of route sample points.
 * Supports batched DEMNAS BIG POST queries and fast Terrarium Bilinear fallback.
 */
export async function getTerrainSlopesForPoints(
  points: Array<{ lat: number; lng: number }>,
  options?: {
    stepMeters?: number;
    zoom?: number;
    timeoutMs?: number;
    preferDemnas?: boolean;
    cacheKey?: string;
  }
): Promise<Array<number | null>> {
  if (!Array.isArray(points) || points.length === 0) {
    return [];
  }
  const stepMeters = Math.max(5, options?.stepMeters ?? DEFAULT_TERRAIN_SLOPE_STEP_METERS);
  const metersPerDegLat = 111132.92;

  const cardinalPoints: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i < points.length; i++) {
    const { lat, lng } = points[i];
    const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
    const metersPerDegLng = 111412.84 * cosLat;
    const dLat = stepMeters / metersPerDegLat;
    const dLng = stepMeters / metersPerDegLng;
    cardinalPoints.push(
      { lat: lat + dLat, lng },
      { lat: lat - dLat, lng },
      { lat, lng: lng + dLng },
      { lat, lng: lng - dLng }
    );
  }

  if (options?.preferDemnas && isDeviceOnline()) {
    const demnasBatch = await fetchDemnasElevationsBatch(cardinalPoints, {
      cacheKey: options.cacheKey ? `${options.cacheKey}:slopes` : undefined,
      timeoutMs: options.timeoutMs ?? DEMNAS_TIMEOUT_MS,
    });
    if (demnasBatch && demnasBatch.length === cardinalPoints.length) {
      return points.map((_pt, idx) => {
        const base = idx * 4;
        const grad = computeTrueTerrainSlopeFromCardinalElevations({
          elevN: demnasBatch[base],
          elevS: demnasBatch[base + 1],
          elevE: demnasBatch[base + 2],
          elevW: demnasBatch[base + 3],
          stepMeters,
        });
        return grad.trueTerrainSlopeDeg;
      });
    }
  }

  return Promise.all(
    points.map(async (pt) => {
      const ts = await getTerrainSlopeAt(pt.lat, pt.lng, {
        stepMeters,
        zoom: options?.zoom,
        timeoutMs: options?.timeoutMs,
        skipDemnas: true,
      });
      return ts.trueTerrainSlopeDeg;
    })
  );
}

/**
 * 3. NOISE-FILTERED ELEVATION GAIN & LOSS (3-POINT MOVING AVERAGE + 2.5M HYSTERESIS)
 * - Applies a light 3-point moving average smoothing to valid sampled elevations.
 * - Uses a 2.5-meter vertical hysteresis threshold: only accumulates `elevationGain` (+m) or
 *   `elevationLoss` (-m) when cumulative elevation change exceeds `2.5m` from the last confirmed inflection point.
 */
export function applyThreePointMovingAverageElevations(
  elevations: Array<number | null>
): Array<number | null> {
  const n = elevations.length;
  if (n === 0) return [];
  const smoothed: Array<number | null> = new Array(n).fill(null);

  for (let i = 0; i < n; i++) {
    const center = elevations[i];
    if (center === null || !Number.isFinite(center)) {
      smoothed[i] = null;
      continue;
    }
    // Preserve exact start and end boundary anchors while smoothing interior points with 3-point window
    if (i === 0 || i === n - 1) {
      smoothed[i] = center;
      continue;
    }
    const prev = elevations[i - 1];
    const next = elevations[i + 1];
    let sum = center;
    let count = 1;
    if (prev !== null && Number.isFinite(prev)) {
      sum += prev;
      count++;
    }
    if (next !== null && Number.isFinite(next)) {
      sum += next;
      count++;
    }
    smoothed[i] = Number((sum / count).toFixed(2));
  }

  return smoothed;
}

export function computeNoiseFilteredElevationGainLoss(
  rawElevations: Array<number | null>,
  options?: {
    hysteresisMeters?: number;
    useThreePointMovingAverage?: boolean;
  }
): {
  elevationGain: number;
  elevationLoss: number;
  smoothedElevations: Array<number | null>;
} {
  const hysteresis = Math.max(
    0,
    options?.hysteresisMeters ?? DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS
  );
  const useSmoothing = options?.useThreePointMovingAverage !== false;
  const smoothedElevations = useSmoothing
    ? applyThreePointMovingAverageElevations(rawElevations)
    : rawElevations.slice();

  const validValues = smoothedElevations.filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  if (validValues.length < 2) {
    return {
      elevationGain: 0,
      elevationLoss: 0,
      smoothedElevations,
    };
  }

  let gain = 0;
  let loss = 0;
  let anchor = validValues[0];
  let extreme = validValues[0];
  let trend: 'up' | 'down' | 'none' = 'none';

  for (let i = 1; i < validValues.length; i++) {
    const e = validValues[i];
    if (trend === 'none') {
      const diff = e - anchor;
      if (diff >= hysteresis) {
        gain += diff;
        anchor = e;
        extreme = e;
        trend = 'up';
      } else if (diff <= -hysteresis) {
        loss += Math.abs(diff);
        anchor = e;
        extreme = e;
        trend = 'down';
      }
    } else if (trend === 'up') {
      if (e >= extreme) {
        gain += e - extreme;
        extreme = e;
        anchor = e;
      } else if (extreme - e >= hysteresis) {
        loss += extreme - e;
        extreme = e;
        anchor = e;
        trend = 'down';
      }
    } else if (trend === 'down') {
      if (e <= extreme) {
        loss += extreme - e;
        extreme = e;
        anchor = e;
      } else if (e - extreme >= hysteresis) {
        gain += e - extreme;
        extreme = e;
        anchor = e;
        trend = 'up';
      }
    }
  }

  return {
    elevationGain: Number(gain.toFixed(1)),
    elevationLoss: Number(loss.toFixed(1)),
    smoothedElevations,
  };
}

function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeInputPoint(
  pt: ElevationInputPoint | [number, number]
): { lat: number; lng: number; fallbackEle: number | null } | null {
  if (Array.isArray(pt)) {
    if (pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
      return { lat: pt[0], lng: pt[1], fallbackEle: null };
    }
    return null;
  }
  if (!pt || typeof pt !== 'object') return null;
  const lat = pt.lat ?? pt.latitude;
  const lng = pt.lng ?? pt.lon ?? pt.longitude;
  const rawEle = pt.elevationMeters ?? pt.ele;
  const fallbackEle =
    typeof rawEle === 'number' && Number.isFinite(rawEle) && rawEle > -500 && rawEle < 9000
      ? Number(rawEle.toFixed(2))
      : null;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng, fallbackEle };
  }
  return null;
}

/**
 * 1. GET ELEVATION PROFILE (pointsArray)
 * Multi-tier elevation profile sampler:
 * - Tier 1 (Online in Indonesia): DEMNAS BIG ImageServer (~8.3m) with in-memory cache & 4000ms AbortController timeout.
 * - Tier 2 (Fallback — Offline / Global / Timeout / NoData): AWS Terrarium Bilinear (~30m).
 * - Tier 3 (Offline w/o cached Terrarium tiles): Graceful fallback to embedded GPX `<ele>` values when provided.
 */
export async function getElevationProfile(
  pointsArray: Array<ElevationInputPoint | [number, number]>,
  options?: {
    zoom?: number;
    timeoutMs?: number;
    demnasTimeoutMs?: number;
    cacheKey?: string;
    skipDemnas?: boolean;
    demSourcePref?: DemSourcePref;
  }
): Promise<ElevationProfileResult> {
  const effectivePref: DemSourcePref =
    options?.demSourcePref && isValidDemSourcePref(options.demSourcePref)
      ? options.demSourcePref
      : options?.skipDemnas
      ? 'terrarium'
      : getStoredDemSourcePref();

  if (!Array.isArray(pointsArray) || pointsArray.length === 0) {
    return {
      samples: [],
      totalDistanceMeters: 0,
      minElevationMeters: null,
      maxElevationMeters: null,
      totalAscentMeters: 0,
      totalDescentMeters: 0,
      demSource: 'none',
      demSourceBadge: DEM_SOURCE_BADGE_TERRARIUM,
      appliedPref: effectivePref,
      fallbackToast: null,
    };
  }

  const normalizedPoints: Array<{ lat: number; lng: number; fallbackEle: number | null }> = [];
  for (const raw of pointsArray) {
    const norm = normalizeInputPoint(raw);
    if (norm) {
      normalizedPoints.push(norm);
    }
  }

  if (normalizedPoints.length === 0) {
    return {
      samples: [],
      totalDistanceMeters: 0,
      minElevationMeters: null,
      maxElevationMeters: null,
      totalAscentMeters: 0,
      totalDescentMeters: 0,
      demSource: 'none',
      demSourceBadge: DEM_SOURCE_BADGE_TERRARIUM,
      appliedPref: effectivePref,
      fallbackToast: null,
    };
  }

  let demSource: DemElevationSource = 'none';
  let resolvedElevations: Array<number | null> = new Array(normalizedPoints.length).fill(null);
  let fallbackToast: string | null = null;

  const tryReadEmbeddedGpx = (): boolean => {
    let gpxValidCount = 0;
    const gpxElevations: Array<number | null> = new Array(normalizedPoints.length).fill(null);
    for (let i = 0; i < normalizedPoints.length; i++) {
      const ele = normalizedPoints[i].fallbackEle;
      if (ele !== null && Number.isFinite(ele)) {
        gpxElevations[i] = ele;
        gpxValidCount++;
      }
    }
    const minRequired = normalizedPoints.length >= 2 ? 2 : 1;
    if (gpxValidCount >= minRequired) {
      resolvedElevations = gpxElevations;
      demSource = 'gpx_ele';
      return true;
    }
    return false;
  };

  const tryReadTerrariumBilinear = async (): Promise<boolean> => {
    const effectiveZoom = options?.zoom
      ? Math.max(7, Math.min(15, Math.round(options.zoom)))
      : DEFAULT_TERRARIUM_ZOOM;
    const uniqueTileCoords: Array<{ lat: number; lng: number }> = [];
    const seenTileKeys = new Set<string>();
    for (const pt of normalizedPoints) {
      const tc = latLngToTerrariumTileCoord(pt.lat, pt.lng, effectiveZoom);
      if (!seenTileKeys.has(tc.key)) {
        seenTileKeys.add(tc.key);
        uniqueTileCoords.push(pt);
      }
    }
    if (uniqueTileCoords.length > 1) {
      await Promise.all(
        uniqueTileCoords.map((pt) =>
          getElevationAt(pt.lat, pt.lng, {
            zoom: effectiveZoom,
            timeoutMs: options?.timeoutMs,
            skipDemnas: true,
          }).catch(() => null)
        )
      );
    }

    let terrariumValidCount = 0;
    for (let i = 0; i < normalizedPoints.length; i++) {
      const pt = normalizedPoints[i];
      const elevation = await getElevationAt(pt.lat, pt.lng, {
        zoom: options?.zoom,
        timeoutMs: options?.timeoutMs,
        skipDemnas: true,
      });
      resolvedElevations[i] = elevation;
      if (elevation !== null && Number.isFinite(elevation)) {
        terrariumValidCount++;
      }
    }

    if (terrariumValidCount > 0) {
      demSource = 'terrarium_bilinear';
      return true;
    }
    return false;
  };

  const tryReadDemnasBig = async (): Promise<boolean> => {
    const demnasElevations = await fetchDemnasElevationsBatch(normalizedPoints, {
      cacheKey: options?.cacheKey,
      timeoutMs: options?.demnasTimeoutMs ?? DEMNAS_TIMEOUT_MS,
    });
    if (demnasElevations && demnasElevations.length === normalizedPoints.length) {
      demSource = 'demnas_big';
      resolvedElevations = demnasElevations.slice();
      // Backfill any isolated null points via Terrarium Bilinear without demoting primary source
      for (let i = 0; i < resolvedElevations.length; i++) {
        if (resolvedElevations[i] === null) {
          const backfill = await getElevationAt(normalizedPoints[i].lat, normalizedPoints[i].lng, {
            zoom: options?.zoom,
            timeoutMs: options?.timeoutMs,
            skipDemnas: true,
          });
          if (backfill !== null && Number.isFinite(backfill)) {
            resolvedElevations[i] = backfill;
          }
        }
      }
      return true;
    }
    return false;
  };

  if (effectivePref === 'gpx') {
    // Mode 'gpx': Use embedded GPX <ele> directly; fallback to Terrarium + toast if missing
    if (!tryReadEmbeddedGpx()) {
      fallbackToast = GPX_FORCED_FALLBACK_TOAST;
      await tryReadTerrariumBilinear();
    }
  } else if (effectivePref === 'demnas') {
    // Mode 'demnas' (Manual Opt-In): Query DEMNAS BIG (~8.3m); if unavailable/offline/outside Indonesia/timeout, show toast & fall back
    const okDemnas = !options?.skipDemnas ? await tryReadDemnasBig() : false;
    if (!okDemnas) {
      fallbackToast = DEMNAS_FORCED_FALLBACK_TOAST;
      const okTerrarium = await tryReadTerrariumBilinear();
      if (!okTerrarium) {
        tryReadEmbeddedGpx();
      }
    }
  } else {
    // Mode 'auto' (default) & 'terrarium': Fast Terrarium Bilinear (~30m) -> offline GPX <ele> fallback (no DEMNAS wait, no warning toast)
    const okTerrarium = await tryReadTerrariumBilinear();
    if (!okTerrarium) {
      tryReadEmbeddedGpx();
    }
  }

  const samples: ElevationProfileSample[] = [];
  let cumulativeDistance = 0;
  let minEle: number | null = null;
  let maxEle: number | null = null;
  let totalAscent = 0;
  let totalDescent = 0;

  for (let i = 0; i < normalizedPoints.length; i++) {
    const pt = normalizedPoints[i];
    const segDist =
      i > 0
        ? haversineDistanceMeters(
            normalizedPoints[i - 1].lat,
            normalizedPoints[i - 1].lng,
            pt.lat,
            pt.lng
          )
        : 0;
    cumulativeDistance += segDist;

    const elevation = resolvedElevations[i];
    if (elevation !== null && Number.isFinite(elevation)) {
      if (minEle === null || elevation < minEle) minEle = elevation;
      if (maxEle === null || elevation > maxEle) maxEle = elevation;
    }

    samples.push({
      index: i,
      lat: pt.lat,
      lng: pt.lng,
      elevationMeters: elevation,
      distanceFromStartMeters: Number(cumulativeDistance.toFixed(2)),
      segmentDistanceMeters: Number(segDist.toFixed(2)),
    });
  }

  const filteredGainLoss = computeNoiseFilteredElevationGainLoss(
    samples.map((s) => s.elevationMeters),
    {
      hysteresisMeters: DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
      useThreePointMovingAverage: true,
    }
  );
  totalAscent = filteredGainLoss.elevationGain;
  totalDescent = filteredGainLoss.elevationLoss;

  return {
    samples,
    totalDistanceMeters: Number(cumulativeDistance.toFixed(2)),
    minElevationMeters: minEle,
    maxElevationMeters: maxEle,
    totalAscentMeters: Number(totalAscent.toFixed(2)),
    totalDescentMeters: Number(totalDescent.toFixed(2)),
    demSource,
    demSourceBadge: getDemSourceBadgeLabel(demSource),
    appliedPref: effectivePref,
    fallbackToast,
  };
}

/**
 * 2. OFFLINE CACHE INTEGRATION FOR "DOWNLOAD AREA PETA"
 * Automatically downloads and caches the matching Zoom 13–14 AWS Terrarium elevation tiles
 * for the given geographic BBox in the background (`IndexedDB` on Web/PWA, `@capacitor/filesystem` on Android APK).
 */
export async function prefetchTerrariumTilesForBBox(
  bbox: ElevationBBox,
  options?: PrefetchTerrariumOptions
): Promise<{
  totalTiles: number;
  cachedTiles: number;
  totalBytes: number;
  tileKeys: string[];
}> {
  const zoomLevels = options?.zoomLevels && options.zoomLevels.length > 0 ? options.zoomLevels : [13, 14];
  const tiles = enumerateTerrariumTilesForBBox(bbox, zoomLevels);
  if (tiles.length === 0) {
    options?.onProgress?.(0, 0, 0);
    return { totalTiles: 0, cachedTiles: 0, totalBytes: 0, tileKeys: [] };
  }

  const batchSize = Math.max(1, options?.batchSize ?? 6);
  const timeoutMs = options?.timeoutMs ?? 4500;
  let cachedCount = 0;
  let totalBytes = 0;
  const cachedKeys: string[] = [];

  for (let i = 0; i < tiles.length; i += batchSize) {
    const batch = tiles.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (t) => {
        try {
          const existing = await readTerrariumTileFromOfflineCache(t.z, t.x, t.y);
          if (existing && existing.byteLength > 0) {
            cachedCount++;
            totalBytes += existing.byteLength;
            cachedKeys.push(t.key);
            return;
          }
          const fetched = await fetchTerrariumTileBytesFromNetwork(t.z, t.x, t.y, timeoutMs);
          if (fetched && fetched.byteLength > 0) {
            await writeTerrariumTileToOfflineCache(t.z, t.x, t.y, fetched);
            cachedCount++;
            totalBytes += fetched.byteLength;
            cachedKeys.push(t.key);
          }
        } catch {
          // Never throw during background DEM prefetch
        }
      })
    );

    const done = Math.min(tiles.length, i + batch.length);
    options?.onProgress?.(done, tiles.length, cachedCount);
  }

  return {
    totalTiles: tiles.length,
    cachedTiles: cachedCount,
    totalBytes,
    tileKeys: cachedKeys,
  };
}

/**
 * Clears ONLY cached Terrarium DEM elevation tiles (in-memory, IndexedDB, and Capacitor DEM folder).
 * Never touches saved Waypoints, Routes, Tracklogs, Polygons, Custom Maps, or Projects.
 */
export async function clearTerrariumDemTileCache(): Promise<{
  clearedMemory: boolean;
  clearedIdb: boolean;
  clearedNative: boolean;
}> {
  memoryRawPngCache.clear();
  memoryDecodedTileCache.clear();
  memoryFailedTileCache.clear();
  inFlightTileLoads.clear();
  memoryDemnasProfileCache.clear();
  memoryDemnasPointCache.clear();

  let clearedIdb = false;
  let clearedNative = false;

  if (isElevationNativePlatform()) {
    try {
      const fs = getFilesystem() as unknown as {
        rmdir?: (opts: { path: string; directory: Directory; recursive?: boolean }) => Promise<void>;
      };
      if (typeof fs.rmdir === 'function') {
        await fs.rmdir({
          path: CAPACITOR_DEM_FOLDER,
          directory: Directory.Data,
          recursive: true,
        });
        clearedNative = true;
      }
    } catch {
      // Ignore if directory does not exist
    }
  }

  const db = await openTerrariumIdb();
  if (db) {
    clearedIdb = await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(STORE_TERRARIUM_TILES, 'readwrite');
        tx.objectStore(STORE_TERRARIUM_TILES).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        cachedTerrariumIdbPromise = null;
        resolve(false);
      }
    });
  }

  return {
    clearedMemory: true,
    clearedIdb,
    clearedNative,
  };
}

