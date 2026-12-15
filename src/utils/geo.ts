/**
 * Geo calculation utilities for UTM Zone 49S (Claket map region) and general coordinate systems.
 * Supports:
 * - Affine calibration for Claket 2025 map
 * - UTM (Easting/Northing) to Geographic (Lat/Lon WGS84) conversion
 * - Lat/Lon to DMS formatting
 * - Azimuth (degrees and mils) & distance calculations
 * - 6-figure, 8-figure, 10-figure Military Grid Reference System (MGRS) formatting
 * - Romer "Read Right and Up" offset calculations
 */

import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { getElevationAt } from '../services/elevationService';

export interface MapCalibration {
  name: string;
  description: string;
  upperLeftX: number;
  upperLeftY: number;
  lowerRightX: number;
  lowerRightY: number;
  widthPixels: number;
  heightPixels: number;
  westLongitude: string;
  northLatitude: string;
  eastLongitude: string;
  southLatitude: string;
  ulCornerLongitude: string;
  ulCornerLatitude: string;
  urCornerLongitude: string;
  urCornerLatitude: string;
  lrCornerLongitude: string;
  lrCornerLatitude: string;
  llCornerLongitude: string;
  llCornerLatitude: string;
  projDesc: string;
  projDatum: string;
  projUnits: string;
  epsgCode: string;
  bboxAreaSqKm: number;
  zone: number;
  hemisphere: 'N' | 'S';
  magneticDeclinationDeg: number; // 0° 47' E
  pixelRef0: [number, number];
  pixelRef1: [number, number];
  utmRef0: [number, number];
  utmRef1: [number, number];
  pixelsPerKm: number;
  datum?: 'WGS84' | 'DGN95';
  /** Exact geographic bounds for Web Mercator (EPSG:3857) or L.imageOverlay alignment */
  geoBounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  /** Coordinate mapping mode: 'EPSG:3857' uses exact Web Mercator pixel projection; default 'UTM' uses UTM bounds/affine */
  projectionMode?: 'EPSG:3857' | 'UTM';
  affineModel?: AffineModel;
  isPreWarped?: boolean;
  canvasTransform?: AffineMatrix2D;
  gcpList?: Array<{
    id: string;
    label: string;
    pixelX: number;
    pixelY: number;
    utmEasting: number;
    utmNorthing: number;
    lat: number;
    lon: number;
    active: boolean;
    inputMethod?: 'visual_sync' | 'manual';
    utmZone?: number;
    hemisphere?: 'N' | 'S';
    residualErrorMeters?: number;
  }>;
}

export type GeodeticDatum = 'WGS84' | 'DGN95';
export type OnlineTileProvider = 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';

export const ESRI_WORLD_TOPO_TILE_URL_TEMPLATE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';
export const ESRI_WORLD_HILLSHADE_TILE_URL_TEMPLATE =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}';
export const BIG_RBI_PROXY_TILE_URL_TEMPLATE =
  'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/{z}/{y}/{x}';
export const BIG_RBI_DIRECT_TILE_URL_TEMPLATE =
  'https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/{z}/{y}/{x}';
export const BIG_RBI_TILE_URL_TEMPLATE = BIG_RBI_PROXY_TILE_URL_TEMPLATE;

/**
 * Returns true if the URL targets either the Cloudflare Worker proxy or the official BIG Rupabumi Indonesia (RBI) MapServer tile endpoint.
 */
export function isBigRbiTileUrl(url: string): boolean {
  if (typeof url !== 'string' || !url) return false;
  return (
    url.includes('rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/') ||
    url.includes('geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/')
  );
}

/**
 * Returns the maximum native cached tile LOD supported by each online basemap provider.
 * RBI Indonesia (BIG) MapServer supports LOD 0..16 (`maxNativeZoom: 16`), so zooms > 16 must overzoom.
 */
export function getProviderMaxNativeZoom(provider: OnlineTileProvider = 'opentopomap'): number {
  if (provider === 'rbi_big') return 16;
  if (provider === 'opentopomap') return 17;
  return 18;
}

/**
 * Builds a standardized EPSG:3857 `{z}/{y}/{x}` PNG tile URL via Cloudflare Worker proxy
 * for BIG Rupabumi Indonesia with strict LOD clamping (`maxNativeZoom: 16`), X wrapping, and Y bounds clamping.
 */
export function buildBigRbiProxyTileUrl(z: number, x: number, y: number): string {
  const maxNativeZoom = getProviderMaxNativeZoom('rbi_big');
  const rawZ = Math.max(0, Math.round(z));
  const rawMaxIdx = Math.pow(2, rawZ);
  const rawWrappedX = ((x % rawMaxIdx) + rawMaxIdx) % rawMaxIdx;
  const rawClampedY = Math.max(0, Math.min(rawMaxIdx - 1, y));

  const effectiveZ = Math.min(maxNativeZoom, rawZ);
  const zoomDiff = rawZ - effectiveZ;
  const scale = zoomDiff > 0 ? Math.pow(2, zoomDiff) : 1;
  const effMaxIdx = Math.pow(2, effectiveZ);
  const wrappedX = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawWrappedX / scale)));
  const clampedY = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawClampedY / scale)));

  return BIG_RBI_PROXY_TILE_URL_TEMPLATE.replace('{z}', String(effectiveZ))
    .replace('{y}', String(clampedY))
    .replace('{x}', String(wrappedX));
}

/**
 * Builds a standardized EPSG:3857 `{z}/{y}/{x}` direct fallback PNG tile URL for BIG Rupabumi Indonesia MapServer.
 */
export function buildBigRbiTileUrl(z: number, x: number, y: number): string {
  const maxNativeZoom = getProviderMaxNativeZoom('rbi_big');
  const rawZ = Math.max(0, Math.round(z));
  const rawMaxIdx = Math.pow(2, rawZ);
  const rawWrappedX = ((x % rawMaxIdx) + rawMaxIdx) % rawMaxIdx;
  const rawClampedY = Math.max(0, Math.min(rawMaxIdx - 1, y));

  const effectiveZ = Math.min(maxNativeZoom, rawZ);
  const zoomDiff = rawZ - effectiveZ;
  const scale = zoomDiff > 0 ? Math.pow(2, zoomDiff) : 1;
  const effMaxIdx = Math.pow(2, effectiveZ);
  const wrappedX = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawWrappedX / scale)));
  const clampedY = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawClampedY / scale)));

  return BIG_RBI_DIRECT_TILE_URL_TEMPLATE.replace('{z}', String(effectiveZ))
    .replace('{y}', String(clampedY))
    .replace('{x}', String(wrappedX));
}

export const TILE_CACHE_STORAGE_NAME = 'landnav-map-tiles-cache-v1';
const BIG_RBI_TILE_MAX_CONCURRENCY = 6;

export interface TileCapacitorHttpGetOptions {
  url: string;
  responseType?: 'blob' | 'arraybuffer' | 'json' | 'text' | 'document';
  connectTimeout?: number;
  readTimeout?: number;
  headers?: Record<string, string>;
}

export interface TileCapacitorHttpResponse {
  status: number;
  data: unknown;
  headers?: Record<string, string>;
}

let tileTestNativePlatformOverride: boolean | null = null;
let tileTestCapacitorHttpGet:
  | ((options: TileCapacitorHttpGetOptions) => Promise<TileCapacitorHttpResponse>)
  | null = null;

export function setTileLoaderTestHooks(hooks: {
  isNativePlatform?: boolean | null;
  capacitorHttpGet?:
    | ((options: TileCapacitorHttpGetOptions) => Promise<TileCapacitorHttpResponse>)
    | null;
}): void {
  if (hooks.isNativePlatform !== undefined) {
    tileTestNativePlatformOverride = hooks.isNativePlatform;
  }
  if (hooks.capacitorHttpGet !== undefined) {
    tileTestCapacitorHttpGet = hooks.capacitorHttpGet;
  }
}

export function isNativePlatformForTiles(): boolean {
  if (tileTestNativePlatformOverride !== null) {
    return tileTestNativePlatformOverride;
  }
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform()
    );
  } catch {
    return false;
  }
}

function decodeBase64TileToBytes(base64Raw: string): Uint8Array | null {
  try {
    const cleaned = base64Raw
      .replace(/^data:[^;]+;base64,/i, '')
      .replace(/\s+/g, '');
    if (!cleaned) return null;
    if (typeof atob === 'function') {
      const binary = atob(cleaned);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(cleaned, 'base64'));
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidRasterTileBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 12) return false;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return true;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return true;
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return true;
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function isValidRasterTileBlob(blob: Blob | null | undefined): Promise<boolean> {
  if (!blob || blob.size < 12) return false;
  const mime = (blob.type || '').toLowerCase();
  if (
    mime.includes('text/html') ||
    mime.includes('application/json') ||
    mime.includes('text/xml') ||
    mime.includes('application/xml') ||
    mime.includes('text/plain')
  ) {
    return false;
  }
  if (typeof blob.arrayBuffer === 'function') {
    try {
      const head = await blob.slice(0, 16).arrayBuffer();
      return isValidRasterTileBytes(new Uint8Array(head));
    } catch {
      return !mime || mime.startsWith('image/');
    }
  }
  return !mime || mime.startsWith('image/');
}

let activeBigTileRequests = 0;
const bigTileConcurrencyQueue: Array<() => void> = [];

async function runWithBigTileConcurrencyLimit<T>(task: () => Promise<T>): Promise<T> {
  if (activeBigTileRequests >= BIG_RBI_TILE_MAX_CONCURRENCY) {
    await new Promise<void>((resolve) => {
      bigTileConcurrencyQueue.push(resolve);
    });
  }
  activeBigTileRequests++;
  try {
    return await task();
  } finally {
    activeBigTileRequests = Math.max(0, activeBigTileRequests - 1);
    const next = bigTileConcurrencyQueue.shift();
    if (next) next();
  }
}

export async function fetchTileBlobNativeCapacitor(
  url: string,
  timeoutMs: number = 8500
): Promise<Blob | null> {
  if (!isNativePlatformForTiles() && !tileTestCapacitorHttpGet) {
    return null;
  }
  const getFn =
    tileTestCapacitorHttpGet ??
    ((opts: TileCapacitorHttpGetOptions) => CapacitorHttp.get(opts));

  const navUa =
    typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
      ? navigator.userAgent.trim()
      : '';
  const userAgent =
    navUa && /Mozilla\/5\.0/i.test(navUa)
      ? navUa
      : 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const requestPromise = getFn({
      url,
      responseType: 'blob',
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      headers: {
        Accept: 'image/png,image/*,*/*;q=0.8',
        'User-Agent': userAgent,
      },
    });
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs + 500);
    });
    const response = await Promise.race([requestPromise, timeoutPromise]);
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (
      !response ||
      typeof response.status !== 'number' ||
      response.status < 200 ||
      response.status >= 300
    ) {
      return null;
    }

    let contentType = 'image/png';
    if (response.headers && typeof response.headers === 'object') {
      for (const [k, v] of Object.entries(response.headers)) {
        if (k.toLowerCase() === 'content-type' && typeof v === 'string' && v.trim()) {
          contentType = v.split(';')[0].trim().toLowerCase();
          break;
        }
      }
    }
    if (
      contentType.includes('text/html') ||
      contentType.includes('application/json') ||
      contentType.includes('text/xml') ||
      contentType.includes('application/xml') ||
      contentType.includes('text/plain')
    ) {
      return null;
    }

    const payload = response.data;
    if (typeof Blob !== 'undefined' && payload instanceof Blob) {
      return (await isValidRasterTileBlob(payload)) ? payload : null;
    }
    if (payload instanceof ArrayBuffer) {
      const bytes = new Uint8Array(payload);
      if (!isValidRasterTileBytes(bytes)) return null;
      return new Blob([bytes], {
        type: contentType.startsWith('image/') ? contentType : 'image/png',
      });
    }
    if (ArrayBuffer.isView(payload)) {
      const viewBytes = new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
      if (!isValidRasterTileBytes(viewBytes)) return null;
      const copy = new Uint8Array(viewBytes.length);
      copy.set(viewBytes);
      return new Blob([copy], {
        type: contentType.startsWith('image/') ? contentType : 'image/png',
      });
    }
    if (typeof payload === 'string') {
      const bytes = decodeBase64TileToBytes(payload);
      if (!bytes || !isValidRasterTileBytes(bytes)) return null;
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      return new Blob([copy], {
        type: contentType.startsWith('image/') ? contentType : 'image/png',
      });
    }
  } catch {
    if (timer) clearTimeout(timer);
  }
  return null;
}

export async function fetchTileBlobWithResilience(
  url: string,
  options?: {
    timeoutMs?: number;
    bypassCache?: boolean;
    maxRetries?: number;
    cacheMode?: RequestCache;
    signal?: AbortSignal;
    webFetch?: (input: string, init?: RequestInit) => Promise<Response>;
  }
): Promise<Blob | null> {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return null;
  }
  if (options?.signal?.aborted) {
    return null;
  }

  if (!options?.bypassCache && typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(TILE_CACHE_STORAGE_NAME);
      const cachedResp = await cache.match(url, { ignoreVary: true });
      if (cachedResp && cachedResp.ok && cachedResp.type !== 'opaque') {
        const cachedBlob = await cachedResp.blob();
        if (await isValidRasterTileBlob(cachedBlob)) {
          return cachedBlob;
        }
      }
    } catch {
      // continue to live network transport
    }
  }

  const isBig = isBigRbiTileUrl(url);
  const isNative = isNativePlatformForTiles();
  const timeoutMs = Math.max(2500, options?.timeoutMs ?? (isBig ? 8500 : 12000));
  const retries = Math.max(0, options?.maxRetries ?? (isBig ? 1 : 0));

  const persistTileBlob = (blob: Blob) => {
    if (typeof window !== 'undefined' && 'caches' in window) {
      window.caches
        .open(TILE_CACHE_STORAGE_NAME)
        .then((c) =>
          c.put(
            url,
            new Response(blob, {
              status: 200,
              headers: { 'Content-Type': blob.type || 'image/png' },
            })
          )
        )
        .catch(() => {});
    }
  };

  const fetchImpl = options?.webFetch ?? (typeof fetch === 'function' ? fetch : null);
  const fetchViaWebView = async (): Promise<Blob | null> => {
    if (!fetchImpl || options?.signal?.aborted) return null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const onExternalAbort = () => controller?.abort();
    if (options?.signal && controller) {
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetchImpl(url, {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: options?.cacheMode ?? 'default',
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (timer) clearTimeout(timer);
      if (options?.signal) options.signal.removeEventListener('abort', onExternalAbort);
      if (!resp || !resp.ok) return null;
      const blob = await resp.blob();
      if (await isValidRasterTileBlob(blob)) {
        return blob;
      }
    } catch {
      if (timer) clearTimeout(timer);
      if (options?.signal) options.signal.removeEventListener('abort', onExternalAbort);
    }
    return null;
  };

  const runAttempt = async (): Promise<Blob | null> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (options?.signal?.aborted) return null;
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 320 * attempt));
      }
      let blob: Blob | null = null;
      if (isNative && isBig) {
        blob = await fetchTileBlobNativeCapacitor(url, timeoutMs);
        if (!blob) {
          blob = await fetchViaWebView();
        }
      } else {
        blob = await fetchViaWebView();
        if (!blob && isNative) {
          blob = await fetchTileBlobNativeCapacitor(url, timeoutMs);
        }
      }
      if (blob) {
        persistTileBlob(blob);
        return blob;
      }
    }
    return null;
  };

  return isBig ? runWithBigTileConcurrencyLimit(runAttempt) : runAttempt();
}

// Kalibrasi Akurat Berdasarkan Metadata GeoPDF Claket 2025 edit.pdf - Jawa Timur
// EPSG:32749 - WGS 84 / UTM Zone 49S
export const CLAKET_CALIBRATION: MapCalibration = {
  name: 'Claket 2025 (1:25.000)',
  description: 'Claket 2025 edit.pdf - Jawa Timur',
  upperLeftX: 669593.295,
  upperLeftY: 9153450.684,
  lowerRightX: 677594.685,
  lowerRightY: 9141453.482,
  widthPixels: 2519,
  heightPixels: 3779,
  westLongitude: '112° 32\' 15.1047" E',
  northLatitude: '7° 39\' 19.9199" S',
  eastLongitude: '112° 36\' 37.6579" E',
  southLatitude: '7° 45\' 51.4139" S',
  ulCornerLongitude: '112° 32\' 15.1047" E',
  ulCornerLatitude: '7° 39\' 20.8733" S',
  urCornerLongitude: '112° 36\' 36.1814" E',
  urCornerLatitude: '7° 39\' 19.9199" S',
  lrCornerLongitude: '112° 36\' 37.6579" E',
  lrCornerLatitude: '7° 45\' 50.4468" S',
  llCornerLongitude: '112° 32\' 16.5147" E',
  llCornerLatitude: '7° 45\' 51.4139" S',
  projDesc: 'UTM Zone -49 / WGS84 / meters',
  projDatum: 'WGS84',
  projUnits: 'meters',
  epsgCode: 'EPSG:32749',
  bboxAreaSqKm: 95.994,
  zone: 49,
  hemisphere: 'S',
  magneticDeclinationDeg: 0.7833, // 0° 47'
  pixelRef0: [0, 0],
  pixelRef1: [2519, 3779],
  utmRef0: [669593.295, 9153450.684],
  utmRef1: [677594.685, 9141453.482],
  pixelsPerKm: 314.82,
};

// Kalibrasi Akurat Berdasarkan Metadata GeoPDF Penanggungan_OSM_style_id_ultralight_jatim.pdf
// DGN_1995_UTM_Zone_49S / WGS 84 (EPSG:32749)
export const PENANGGUNGAN_CALIBRATION: MapCalibration = {
  name: 'G. Pawitra - Penanggungan (1:25.000)',
  description: 'Penanggungan OSM Style ID Ultralight Jatim (GeoPDF)',
  upperLeftX: 673846.006,
  upperLeftY: 9161033.762,
  lowerRightX: 681198.061,
  lowerRightY: 9155859.263,
  widthPixels: 2893,
  heightPixels: 2036,
  westLongitude: '112° 34\' 35.8" E',
  northLatitude: '7° 35\' 18.2" S',
  eastLongitude: '112° 38\' 35.6" E',
  southLatitude: '7° 38\' 06.9" S',
  ulCornerLongitude: '112° 34\' 35.8" E',
  ulCornerLatitude: '7° 35\' 18.2" S',
  urCornerLongitude: '112° 38\' 35.6" E',
  urCornerLatitude: '7° 35\' 18.2" S',
  lrCornerLongitude: '112° 38\' 35.6" E',
  lrCornerLatitude: '7° 38\' 06.9" S',
  llCornerLongitude: '112° 34\' 35.8" E',
  llCornerLatitude: '7° 38\' 06.9" S',
  projDesc: 'DGN_1995_UTM_Zone_49S / WGS 84 / meter',
  projDatum: 'WGS84 / DGN 1995',
  projUnits: 'meter',
  epsgCode: 'EPSG:32749',
  bboxAreaSqKm: 30.04,
  zone: 49,
  hemisphere: 'S',
  magneticDeclinationDeg: 0.7833, // 0° 47' E
  pixelRef0: [48.3, 45.8],
  pixelRef1: [2439.6, 1991.1],
  utmRef0: [673968.8, 9160917.3],
  utmRef1: [680045.9, 9155973.3],
  pixelsPerKm: 393.5, // 1km grid = 393.5 pixels at 250 DPI
};

/**
 * Converts image pixel coordinates to UTM coordinates with full 6-parameter 2D Affine transform
 * when `calib.affineModel` is present (and the image is not already pre-warped to an axis-aligned bbox),
 * or falls back to bounding-box scaling.
 */
export function pixelToUtm(
  px: number,
  py: number,
  calib: MapCalibration = CLAKET_CALIBRATION
): [number, number] {
  if (calib.projectionMode === 'EPSG:3857' && calib.geoBounds) {
    const WM_PRECISION_ZOOM = 20;
    const nwPx = projectLatLngToWebMercatorPixel(
      { lat: calib.geoBounds.north, lng: calib.geoBounds.west },
      WM_PRECISION_ZOOM
    );
    const sePx = projectLatLngToWebMercatorPixel(
      { lat: calib.geoBounds.south, lng: calib.geoBounds.east },
      WM_PRECISION_ZOOM
    );
    const w = Math.max(1, calib.widthPixels);
    const h = Math.max(1, calib.heightPixels);
    const wmX = nwPx.x + (px / w) * (sePx.x - nwPx.x);
    const wmY = nwPx.y + (py / h) * (sePx.y - nwPx.y);
    const { lat, lon } = tileXYToLatLon(wmX / 256, wmY / 256, WM_PRECISION_ZOOM);
    return latLonToUtm(lat, lon, calib.zone || 49, calib.hemisphere !== 'N', calib.datum);
  }
  if (calib.affineModel && !calib.isPreWarped) {
    return pixelToUtmFromAffine(px, py, calib.affineModel);
  }
  const metersPerPixelX = (calib.lowerRightX - calib.upperLeftX) / calib.widthPixels;
  const metersPerPixelY = (calib.upperLeftY - calib.lowerRightY) / calib.heightPixels;

  const easting = calib.upperLeftX + px * metersPerPixelX;
  const northing = calib.upperLeftY - py * metersPerPixelY;

  return [easting, northing];
}

/**
 * Converts UTM coordinates to image pixel coordinates with full 6-parameter 2D Affine transform
 * when `calib.affineModel` is present (and the image is not already pre-warped to an axis-aligned bbox),
 * or exact Web Mercator (`EPSG:3857`) when `calib.projectionMode === 'EPSG:3857'` & `calib.geoBounds` is present,
 * or falls back to bounding-box scaling.
 */
export function utmToPixel(
  easting: number,
  northing: number,
  calib: MapCalibration = CLAKET_CALIBRATION
): [number, number] {
  if (calib.projectionMode === 'EPSG:3857' && calib.geoBounds) {
    const WM_PRECISION_ZOOM = 20;
    const { lat, lon } = utmToLatLon(
      easting,
      northing,
      calib.zone || 49,
      calib.hemisphere !== 'N',
      calib.datum
    );
    const nwPx = projectLatLngToWebMercatorPixel(
      { lat: calib.geoBounds.north, lng: calib.geoBounds.west },
      WM_PRECISION_ZOOM
    );
    const sePx = projectLatLngToWebMercatorPixel(
      { lat: calib.geoBounds.south, lng: calib.geoBounds.east },
      WM_PRECISION_ZOOM
    );
    const ptPx = projectLatLngToWebMercatorPixel({ lat, lng: lon }, WM_PRECISION_ZOOM);
    const spanX = sePx.x - nwPx.x || 1;
    const spanY = sePx.y - nwPx.y || 1;
    const px = ((ptPx.x - nwPx.x) / spanX) * Math.max(1, calib.widthPixels);
    const py = ((ptPx.y - nwPx.y) / spanY) * Math.max(1, calib.heightPixels);
    return [px, py];
  }
  if (calib.affineModel && !calib.isPreWarped) {
    return utmToPixelFromAffine(easting, northing, calib.affineModel);
  }
  const metersPerPixelX = (calib.lowerRightX - calib.upperLeftX) / calib.widthPixels;
  const metersPerPixelY = (calib.upperLeftY - calib.lowerRightY) / calib.heightPixels;

  const px = (easting - calib.upperLeftX) / metersPerPixelX;
  const py = (calib.upperLeftY - northing) / metersPerPixelY;

  return [px, py];
}

/**
 * High-accuracy conversion from UTM Zone 49S (WGS84) to Latitude & Longitude in Decimal Degrees
 * Central Meridian for Zone 49 is 111°E, False Easting = 500,000m, False Northing = 10,000,000m
 */
export function utmToLatLon(
  easting: number,
  northing: number,
  zone: number = 49,
  isSouthernHemisphere: boolean = true,
  _datum?: 'WGS84' | 'DGN95'
): { lat: number; lon: number } {
  const a = 6378137; // WGS84 semi-major axis
  const e = 0.081819191; // eccentricity
  const e1sq = 0.006739497;
  const k0 = 0.9996;

  const x = easting - 500000;
  const y = isSouthernHemisphere ? northing - 10000000 : northing;

  const m = y / k0;
  const mu =
    m /
    (a *
      (1 -
        Math.pow(e, 2) / 4 -
        (3 * Math.pow(e, 4)) / 64 -
        (5 * Math.pow(e, 6)) / 256));

  const e1 =
    (1 - Math.sqrt(1 - Math.pow(e, 2))) / (1 + Math.sqrt(1 - Math.pow(e, 2)));

  const j1 = (3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32;
  const j2 = (21 * Math.pow(e1, 2)) / 16 - (55 * Math.pow(e1, 4)) / 32;
  const j3 = (151 * Math.pow(e1, 3)) / 96;

  const fp =
    mu +
    j1 * Math.sin(2 * mu) +
    j2 * Math.sin(4 * mu) +
    j3 * Math.sin(6 * mu);

  const c1 = e1sq * Math.pow(Math.cos(fp), 2);
  const t1 = Math.pow(Math.tan(fp), 2);
  const r1 =
    (a * (1 - Math.pow(e, 2))) /
    Math.pow(1 - Math.pow(e, 2) * Math.pow(Math.sin(fp), 2), 1.5);
  const n1 = a / Math.sqrt(1 - Math.pow(e, 2) * Math.pow(Math.sin(fp), 2));

  const d = x / (n1 * k0);

  const latRad =
    fp -
    ((n1 * Math.tan(fp)) / r1) *
      (Math.pow(d, 2) / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * Math.pow(c1, 2) - 9 * e1sq) *
          Math.pow(d, 4)) /
          24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * Math.pow(t1, 2) - 252 * e1sq) *
          Math.pow(d, 6)) /
          720);

  const lonOrigin = (zone - 1) * 6 - 180 + 3;
  const lonRad =
    (d -
      ((1 + 2 * t1 + c1) * Math.pow(d, 3)) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * Math.pow(c1, 2) + 8 * e1sq + 24 * Math.pow(t1, 2)) *
        Math.pow(d, 5)) /
        120) /
    Math.cos(fp);

  const lat = (latRad * 180) / Math.PI;
  const lon = lonOrigin + (lonRad * 180) / Math.PI;

  return { lat, lon };
}

/**
 * High-accuracy conversion from Latitude & Longitude (WGS84) to UTM Easting & Northing
 */
export function latLonToUtm(
  lat: number,
  lon: number,
  zone: number = 49,
  isSouthernHemisphere: boolean = true,
  _datum?: 'WGS84' | 'DGN95'
): [number, number] {
  const a = 6378137.0; // WGS84 semi-major axis
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e = Math.sqrt(2 * f - f * f);
  const ePrimeSq = (e * e) / (1 - e * e);

  const radLat = (lat * Math.PI) / 180;
  const radLon = (lon * Math.PI) / 180;
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);

  const N = a / Math.sqrt(1 - e * e * Math.sin(radLat) * Math.sin(radLat));
  const T = Math.tan(radLat) * Math.tan(radLat);
  const C = ePrimeSq * Math.cos(radLat) * Math.cos(radLat);
  const A = Math.cos(radLat) * (radLon - lon0);

  const M =
    a *
    ((1 - (e * e) / 4 - (3 * Math.pow(e, 4)) / 64 - (5 * Math.pow(e, 6)) / 256) * radLat -
      ((3 * e * e) / 8 + (3 * Math.pow(e, 4)) / 32 + (45 * Math.pow(e, 6)) / 1024) *
        Math.sin(2 * radLat) +
      ((15 * Math.pow(e, 4)) / 256 + (45 * Math.pow(e, 6)) / 1024) * Math.sin(4 * radLat) -
      ((35 * Math.pow(e, 6)) / 3072) * Math.sin(6 * radLat));

  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ePrimeSq) * Math.pow(A, 5)) / 120) +
    500000;

  let northing =
    k0 *
    (M +
      N *
        Math.tan(radLat) *
        (Math.pow(A, 2) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ePrimeSq) * Math.pow(A, 6)) / 720));

  if (isSouthernHemisphere) {
    northing += 10000000;
  }

  return [easting, northing];
}

/**
 * Formats decimal degrees to Degrees, Minutes, Seconds (DMS) string
 */
export function formatDMS(dd: number, isLat: boolean): string {
  const dir = isLat ? (dd >= 0 ? 'N' : 'S') : dd >= 0 ? 'E' : 'W';
  const abs = Math.abs(dd);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(1);
  return `${deg}°${min}'${sec}"${dir}`;
}

/**
 * Computes straight line Euclidean distance in meters between two UTM coordinates
 */
export function calculateUtmDistance(
  e1: number,
  n1: number,
  e2: number,
  n2: number
): number {
  const de = e2 - e1;
  const dn = n2 - n1;
  return Math.sqrt(de * de + dn * dn);
}

/**
 * Computes azimuth (bearing) in degrees [0, 360) and NATO mils [0, 6400)
 */
export function calculateAzimuth(
  e1: number,
  n1: number,
  e2: number,
  n2: number
): { degrees: number; mils: number; backDegrees: number } {
  const de = e2 - e1;
  const dn = n2 - n1;
  let rad = Math.atan2(de, dn);
  if (rad < 0) rad += 2 * Math.PI;
  const degrees = (rad * 180) / Math.PI;
  const mils = Math.round((degrees / 360) * 6400);
  const backDegrees = (degrees + 180) % 360;

  return {
    degrees: Number(degrees.toFixed(1)),
    mils,
    backDegrees: Number(backDegrees.toFixed(1)),
  };
}

/**
 * Calculates spherical geographic distance in meters between Point A and Point B
 * matching Leaflet's `map.distance(pointA, pointB)` (CRS.Earth.distance, R = 6371000 m),
 * with fallback to Euclidean UTM distance if lat/lon coordinates are not provided.
 */
export function calculateLeafletDistance(
  pointA: { lat?: number; lon?: number; easting?: number; northing?: number },
  pointB: { lat?: number; lon?: number; easting?: number; northing?: number }
): number {
  if (
    typeof pointA.lat === 'number' &&
    typeof pointA.lon === 'number' &&
    typeof pointB.lat === 'number' &&
    typeof pointB.lon === 'number' &&
    Number.isFinite(pointA.lat) &&
    Number.isFinite(pointA.lon) &&
    Number.isFinite(pointB.lat) &&
    Number.isFinite(pointB.lon)
  ) {
    const rad = Math.PI / 180;
    const lat1 = pointA.lat * rad;
    const lat2 = pointB.lat * rad;
    const dLat = (pointB.lat - pointA.lat) * rad;
    const dLon = (pointB.lon - pointA.lon) * rad;
    const sinDLat = Math.sin(dLat / 2);
    const sinDLon = Math.sin(dLon / 2);
    const a =
      sinDLat * sinDLat +
      Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    const dist = 6371000 * c;
    if (Number.isFinite(dist)) return dist;
  }

  if (
    typeof pointA.easting === 'number' &&
    typeof pointA.northing === 'number' &&
    typeof pointB.easting === 'number' &&
    typeof pointB.northing === 'number'
  ) {
    return calculateUtmDistance(pointA.easting, pointA.northing, pointB.easting, pointB.northing);
  }

  return 0;
}

/**
 * Standard forward geographic bearing formula from Point A to Point B:
 * θ = atan2(sin(Δλ)⋅cos(φ2), cos(φ1)⋅sin(φ2) − sin(φ1)⋅cos(φ2)⋅cos(Δλ))
 * Normalized to 0° - 360°.
 */
export function calculateGeographicBearing(
  pointA: { lat?: number; lon?: number; easting?: number; northing?: number },
  pointB: { lat?: number; lon?: number; easting?: number; northing?: number }
): { degrees: number; mils: number; backDegrees: number } {
  if (
    typeof pointA.lat === 'number' &&
    typeof pointA.lon === 'number' &&
    typeof pointB.lat === 'number' &&
    typeof pointB.lon === 'number' &&
    Number.isFinite(pointA.lat) &&
    Number.isFinite(pointA.lon) &&
    Number.isFinite(pointB.lat) &&
    Number.isFinite(pointB.lon)
  ) {
    const rad = Math.PI / 180;
    const lat1 = pointA.lat * rad;
    const lat2 = pointB.lat * rad;
    const dLon = (pointB.lon - pointA.lon) * rad;
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x =
      Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    const rawDeg = (Math.atan2(y, x) * 180) / Math.PI;
    const normalizedDeg = ((rawDeg % 360) + 360) % 360;
    const degrees = Number(normalizedDeg.toFixed(1));
    const mils = Math.round((normalizedDeg / 360) * 6400) % 6400;
    const backDegrees = Number((((normalizedDeg + 180) % 360 + 360) % 360).toFixed(1));
    return { degrees, mils, backDegrees };
  }

  if (
    typeof pointA.easting === 'number' &&
    typeof pointA.northing === 'number' &&
    typeof pointB.easting === 'number' &&
    typeof pointB.northing === 'number'
  ) {
    return calculateAzimuth(pointA.easting, pointA.northing, pointB.easting, pointB.northing);
  }

  return { degrees: 0, mils: 0, backDegrees: 180 };
}

/**
 * Neatly formats distance in meters (e.g. "850 m" or "1.2 km" / "1.25 km")
 */
export function formatRulerDistance(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return '0 m';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  const km = distanceMeters / 1000;
  const kmFixed1 = Number(km.toFixed(1));
  const kmFixed2 = Number(km.toFixed(2));
  return Math.abs(kmFixed2 - kmFixed1) < 0.01
    ? `${km.toFixed(1)} km`
    : `${km.toFixed(2)} km`;
}

/**
 * Formats the live measurement ruler tooltip text: "Jarak: [X] | Sudut: [Y]°"
 */
export function formatRulerTooltipLabel(distanceMeters: number, azimuthDeg: number): string {
  const distStr = formatRulerDistance(distanceMeters);
  const safeAz = Number.isFinite(azimuthDeg) ? ((azimuthDeg % 360) + 360) % 360 : 0;
  const azRounded = Number(safeAz.toFixed(1));
  const azStr = Number.isInteger(azRounded) ? `${azRounded}` : azRounded.toFixed(1);
  return `Jarak: ${distStr} | Sudut: ${azStr}°`;
}

/**
 * Computes full live measurement metrics between Point A and Point B
 */
export function computeRulerLiveMeasurement(
  pointA: { lat?: number; lon?: number; easting?: number; northing?: number },
  pointB: { lat?: number; lon?: number; easting?: number; northing?: number }
): {
  distanceMeters: number;
  distanceKm: number;
  formattedDistance: string;
  azimuthDeg: number;
  azimuthMils: number;
  backAzimuthDeg: number;
  tooltipLabel: string;
} {
  const distanceMeters = calculateLeafletDistance(pointA, pointB);
  const bearing = calculateGeographicBearing(pointA, pointB);
  const formattedDistance = formatRulerDistance(distanceMeters);
  const tooltipLabel = formatRulerTooltipLabel(distanceMeters, bearing.degrees);

  return {
    distanceMeters,
    distanceKm: distanceMeters / 1000,
    formattedDistance,
    azimuthDeg: bearing.degrees,
    azimuthMils: bearing.mils,
    backAzimuthDeg: bearing.backDegrees,
    tooltipLabel,
  };
}

export interface RomerReading {
  gridSquareEasting: number; // e.g. 673 (representing 673000)
  gridSquareNorthing: number; // e.g. 9148 (representing 9148000)
  offsetEastMeters: number; // 0 - 999 meters
  offsetNorthMeters: number; // 0 - 999 meters
  sixFigure: string; // e.g. "734 486" (100m accuracy)
  eightFigure: string; // e.g. "7345 4862" (10m accuracy)
  tenFigure: string; // e.g. "73450 48620" (1m accuracy)
  fullUtmString: string;
}

export function computeRomerReading(easting: number, northing: number): RomerReading {
  const eInt = Math.floor(easting);
  const nInt = Math.floor(northing);

  const gridSquareE = Math.floor(eInt / 1000);
  const gridSquareN = Math.floor(nInt / 1000);

  const offsetE = Math.max(0, Math.min(999, ((eInt % 1000) + 1000) % 1000));
  const offsetN = Math.max(0, Math.min(999, ((nInt % 1000) + 1000) % 1000));

  const eSquareLast2 = String(gridSquareE).slice(-2);
  const nSquareLast2 = String(gridSquareN).slice(-2);

  const eOffset100 = Math.floor(offsetE / 100);
  const nOffset100 = Math.floor(offsetN / 100);
  const sixFigure = `${eSquareLast2}${eOffset100} ${nSquareLast2}${nOffset100}`;

  const eOffset10 = Math.floor(offsetE / 10).toString().padStart(2, '0');
  const nOffset10 = Math.floor(offsetN / 10).toString().padStart(2, '0');
  const eightFigure = `${eSquareLast2}${eOffset10} ${nSquareLast2}${nOffset10}`;

  const eOffset1 = Math.floor(offsetE).toString().padStart(3, '0');
  const nOffset1 = Math.floor(offsetN).toString().padStart(3, '0');
  const tenFigure = `${eSquareLast2}${eOffset1} ${nSquareLast2}${nOffset1}`;

  const fullUtmString = `49S ${eInt}mE ${nInt}mN`;

  return {
    gridSquareEasting: gridSquareE,
    gridSquareNorthing: gridSquareN,
    offsetEastMeters: offsetE,
    offsetNorthMeters: offsetN,
    sixFigure,
    eightFigure,
    tenFigure,
    fullUtmString,
  };
}

// ==========================================
// 1. DATUM SUPPORT: WGS 84 & DGN 95
// ==========================================

export interface DatumInfo {
  id: 'WGS84' | 'DGN95';
  name: string;
  fullName: string;
  authority: string;
  ellipsoid: string;
  semiMajorAxis: number;
  inverseFlattening: number;
  epsgGeographic: string;
  epsgUtm49S: string;
  description: string;
  isNationalStandard: boolean;
}

/**
 * Returns geodetic information for WGS 84 or DGN 95
 * DGN 95 (Datum Geodesi Nasional 1995) is Indonesia's official geodetic datum,
 * maintained by BIG (Badan Informasi Geospasial, formerly Bakosurtanal).
 * It uses the WGS 84 / GRS 1980 ellipsoid tied to ITRF96.
 */
export function getDatumInfo(datum: 'WGS84' | 'DGN95'): DatumInfo {
  if (datum === 'DGN95') {
    return {
      id: 'DGN95',
      name: 'DGN 95',
      fullName: 'Datum Geodesi Nasional 1995',
      authority: 'Badan Informasi Geospasial (BIG) / Bakosurtanal RI',
      ellipsoid: 'WGS 84 / GRS 1980 (a = 6.378.137,0 m, 1/f = 298,257222101)',
      semiMajorAxis: 6378137.0,
      inverseFlattening: 298.257222101,
      epsgGeographic: 'EPSG:4755',
      epsgUtm49S: 'EPSG:23849 (DGN95 / Indonesia UTM Zone 49S)',
      description: 'Datum geodetik resmi Republik Indonesia. Wajib digunakan untuk Peta Rupa Bumi Indonesia (RBI) 1:25.000 / 1:50.000 dan Peta Militer Topografi TNI.',
      isNationalStandard: true,
    };
  }

  return {
    id: 'WGS84',
    name: 'WGS 84',
    fullName: 'World Geodetic System 1984',
    authority: 'National Geospatial-Intelligence Agency (NGA) / DoD USA',
    ellipsoid: 'WGS 84 (a = 6.378.137,0 m, 1/f = 298,257223563)',
    semiMajorAxis: 6378137.0,
    inverseFlattening: 298.257223563,
    epsgGeographic: 'EPSG:4326',
    epsgUtm49S: 'EPSG:32749 (WGS 84 / UTM Zone 49S)',
    description: 'Datum geodetik standar referensi global yang digunakan pada satelit GPS internasional.',
    isNationalStandard: false,
  };
}

// ==========================================
// 2. DEGREE MINUTES SECONDS (DMS) & UTILITIES
// ==========================================

export interface DmsComponents {
  deg: number;
  min: number;
  sec: number;
  dir: 'N' | 'S' | 'E' | 'W';
}

/**
 * Decomposes decimal degrees into degree, minute, second components
 */
export function decimalToDmsComponents(dd: number, isLat: boolean): DmsComponents {
  const dir = isLat ? (dd >= 0 ? 'N' : 'S') : dd >= 0 ? 'E' : 'W';
  const abs = Math.abs(dd);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Number(((minFloat - min) * 60).toFixed(2));
  return { deg, min, sec, dir };
}

/**
 * Recomposes degree, minute, second components back to decimal degrees
 */
export function dmsComponentsToDecimal(
  deg: number,
  min: number,
  sec: number,
  dir: 'N' | 'S' | 'E' | 'W'
): number {
  const val = Math.abs(deg) + Math.abs(min) / 60 + Math.abs(sec) / 3600;
  return dir === 'S' || dir === 'W' ? -val : val;
}

/**
 * Strictly formats decimal degrees into standard Degrees, Minutes, Seconds (DD°MM'SS") format.
 * Examples:
 *   -7.6558 -> 07°39'20.9"S
 *   112.5375 -> 112°32'15.0"E
 */
export function formatDDMMSS(dd: number, isLat: boolean): string {
  if (!Number.isFinite(dd)) return isLat ? `00°00'00.0"S` : `000°00'00.0"E`;
  const dir = isLat ? (dd >= 0 ? 'N' : 'S') : dd >= 0 ? 'E' : 'W';
  const abs = Math.abs(dd);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const secFloat = (minFloat - min) * 60;
  const sec = secFloat.toFixed(1);
  const padDeg = isLat ? String(deg).padStart(2, '0') : String(deg).padStart(3, '0');
  const padMin = String(min).padStart(2, '0');
  const padSec = secFloat < 10 ? `0${sec}` : sec;
  return `${padDeg}°${padMin}'${padSec}"${dir}`;
}

/**
 * Strictly parses Degrees, Minutes, Seconds string (DD°MM'SS") or decimal degrees to decimal degree number.
 */
export function parseDDMMSS(input: string, isLat: boolean): number | null {
  if (!input || !input.trim()) return null;
  const s = input.trim();

  // Standard DMS regex matching: e.g. 07°39'20.9"S, 07° 39' 20.9" S, 7 39 20.9 S, 112°32'15.0"E
  const dmsRegex = /([+-]?\d+(?:\.\d+)?)\s*(?:°|deg|d|\s)\s*(\d+(?:\.\d+)?)\s*(?:'|min|m|\s)\s*(\d+(?:\.\d+)?)\s*(?:"|sec|s)?\s*([NSEWnsew])?/i;
  const match = s.match(dmsRegex);
  if (match) {
    const deg = parseFloat(match[1]);
    const min = parseFloat(match[2]);
    const sec = parseFloat(match[3] || '0');
    let dir = match[4]?.toUpperCase() as 'N' | 'S' | 'E' | 'W' | undefined;
    if (!dir) {
      dir = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
    }
    const sign = dir === 'S' || dir === 'W' ? -1 : 1;
    const result = sign * (Math.abs(deg) + min / 60 + sec / 3600);
    return Number.isFinite(result) ? result : null;
  }

  // Deg and Min regex: e.g. 07°39.34' S
  const dmRegex = /([+-]?\d+(?:\.\d+)?)\s*(?:°|deg|d|\s)\s*(\d+(?:\.\d+)?)\s*(?:'|min|m)?\s*([NSEWnsew])?/i;
  const dmMatch = s.match(dmRegex);
  if (dmMatch) {
    const deg = parseFloat(dmMatch[1]);
    const min = parseFloat(dmMatch[2]);
    let dir = dmMatch[3]?.toUpperCase() as 'N' | 'S' | 'E' | 'W' | undefined;
    if (!dir) {
      dir = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
    }
    const sign = dir === 'S' || dir === 'W' ? -1 : 1;
    const result = sign * (Math.abs(deg) + min / 60);
    return Number.isFinite(result) ? result : null;
  }

  // Pure number or decimal degrees (e.g. -7.6558, 112.5375, -7.6558S)
  const dirMatch = s.match(/([+-]?\d+(?:\.\d+)?)\s*([NSEWnsew])?/i);
  if (dirMatch) {
    let val = parseFloat(dirMatch[1]);
    const dir = dirMatch[2]?.toUpperCase();
    if (dir === 'S' || dir === 'W') {
      val = -Math.abs(val);
    } else if (dir === 'N' || dir === 'E') {
      val = Math.abs(val);
    }
    return Number.isFinite(val) ? val : null;
  }

  return null;
}

/**
 * Parses a DMS string (e.g. 7° 39' 20.8" S, 112° 32' 15.1" E, 7 39 20.8 S, or decimal degrees)
 */
export function parseDmsString(input: string, isLat?: boolean): number | null {
  if (!input || !input.trim()) return null;
  const s = input.trim();

  // Decimal degrees direct
  const numOnly = Number(s);
  if (!isNaN(numOnly)) {
    return numOnly;
  }

  // Regex pattern with Deg, Min, Sec and direction
  // Examples: 7° 39' 20.8" S, 7°39'20.8"S, 112d 32m 15.1s E, 7 39 20.8 S
  const dmsRegex = /([+-]?\d+(?:\.\d+)?)\s*(?:°|deg|d|\s)\s*(\d+(?:\.\d+)?)\s*(?:'|min|m|\s)\s*(\d+(?:\.\d+)?)\s*(?:"|sec|s)?\s*([NSEWnsew])?/i;
  const match = s.match(dmsRegex);
  if (match) {
    const deg = parseFloat(match[1]);
    const min = parseFloat(match[2]);
    const sec = parseFloat(match[3] || '0');
    let dir = match[4]?.toUpperCase() as 'N' | 'S' | 'E' | 'W' | undefined;
    if (!dir && isLat !== undefined) {
      dir = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
    }
    const sign = dir === 'S' || dir === 'W' ? -1 : 1;
    return sign * (Math.abs(deg) + min / 60 + sec / 3600);
  }

  // Regex for Deg and Min only: e.g. 7° 39.34' S
  const dmRegex = /([+-]?\d+(?:\.\d+)?)\s*(?:°|deg|d|\s)\s*(\d+(?:\.\d+)?)\s*(?:'|min|m)?\s*([NSEWnsew])?/i;
  const dmMatch = s.match(dmRegex);
  if (dmMatch) {
    const deg = parseFloat(dmMatch[1]);
    const min = parseFloat(dmMatch[2]);
    let dir = dmMatch[3]?.toUpperCase() as 'N' | 'S' | 'E' | 'W' | undefined;
    const sign = dir === 'S' || dir === 'W' ? -1 : 1;
    return sign * (Math.abs(deg) + min / 60);
  }

  return null;
}

/**
 * Universal Coordinate Input Parser
 * Automatically identifies whether input is UTM, DMS, or Decimal Degrees
 */
export function parseUniversalCoordinate(
  input: string,
  defaultZone: number = 49,
  isSouthernHemisphere: boolean = true
): {
  type: 'UTM' | 'DMS' | 'DD';
  easting: number;
  northing: number;
  lat: number;
  lon: number;
} | null {
  if (!input || !input.trim()) return null;
  const s = input.trim();

  // 1. Try UTM: e.g. "673450 9148620", "673450, 9148620", "49S 673450mE 9148620mN"
  const utmMatch = s.match(
    /(?:(?:4[89]|5[0-4])\s*[NS]\s+)?([0-9]{5,7}(?:\.[0-9]+)?)\s*(?:mE|,|\/|\s)\s*([0-9]{6,8}(?:\.[0-9]+)?)(?:\s*mN)?/i
  );
  if (utmMatch) {
    const easting = parseFloat(utmMatch[1]);
    const northing = parseFloat(utmMatch[2]);
    if (easting >= 100000 && easting <= 900000 && northing >= 0 && northing <= 10000000) {
      const { lat, lon } = utmToLatLon(easting, northing, defaultZone, isSouthernHemisphere);
      return { type: 'UTM', easting, northing, lat, lon };
    }
  }

  // 2. Try Lat/Lon pair: e.g. "7°39'20.8"S, 112°32'15.1"E" or "-7.6558, 112.5375"
  const parts = s.split(/[,;\t|]+/).map((p) => p.trim());
  if (parts.length >= 2) {
    const lat = parseDmsString(parts[0], true);
    const lon = parseDmsString(parts[1], false);
    if (lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      const [easting, northing] = latLonToUtm(lat, lon, defaultZone, isSouthernHemisphere);
      return {
        type: s.includes('°') ? 'DMS' : 'DD',
        easting,
        northing,
        lat,
        lon,
      };
    }
  }

  return null;
}

// ==========================================
// 3. GEOREFERENCING AFFINE LEAST SQUARES ENGINE
// ==========================================

export interface AffineMatrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface GcpAnchorPoint {
  pixelX: number;
  pixelY: number;
  utmEasting: number;
  utmNorthing: number;
  lat: number;
  lon: number;
}

export interface ProjectiveHomography2D {
  /** Normalized 3x3 forward homography matrix [h00,h01,h02, h10,h11,h12, h20,h21,h22] */
  hNorm: [number, number, number, number, number, number, number, number, number];
  /** Normalized 3x3 inverse homography matrix */
  hInvNorm: [number, number, number, number, number, number, number, number, number];
  srcMeanX: number;
  srcMeanY: number;
  srcScale: number;
  dstMeanX: number;
  dstMeanY: number;
  dstScale: number;
  isValid: boolean;
}

export interface ThinPlateSpline2D {
  srcPointsNorm: Array<{ u: number; v: number }>;
  weightsX: number[];
  weightsY: number[];
  affineX: [number, number, number]; // [a0, au, av]
  affineY: [number, number, number]; // [b0, bu, bv]
  srcMeanX: number;
  srcMeanY: number;
  srcScale: number;
  dstMeanX: number;
  dstMeanY: number;
  dstScale: number;
}

export interface PiecewiseWarpTriangle {
  src0: { x: number; y: number };
  src1: { x: number; y: number };
  src2: { x: number; y: number };
  dst0: { x: number; y: number };
  dst1: { x: number; y: number };
  dst2: { x: number; y: number };
  matrix: AffineMatrix2D;
}

export interface PiecewiseWarpMeshResult {
  triangles: PiecewiseWarpTriangle[];
  perimeterTargetPoints: Array<{ x: number; y: number }>;
  gcpTargetPoints: Array<{ pixelX: number; pixelY: number; targetX: number; targetY: number }>;
}

export interface AffineModel {
  // Transformation:
  // X_geo = a*px + b*py + c
  // Y_geo = d*px + e*py + f
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  residuals: number[]; // Euclidean error in meters for each point relative to 1st-order affine plane (for outlier detection)
  rmse: number; // Root Mean Square Error in meters relative to 1st-order affine plane
  pixelsPerKm: number;
  pointCount?: number;
  /**
   * Direct 6-parameter 2D Affine transformation mapping image pixels (px, py)
   * strictly to Geographic coordinates (lon, lat):
   *   lon = geoAffine.a * px + geoAffine.b * py + geoAffine.c
   *   lat = geoAffine.d * px + geoAffine.e * py + geoAffine.f
   */
  geoAffine?: AffineMatrix2D;
  scaleX?: number;
  scaleY?: number;
  shearX?: number;
  shearY?: number;
  isNonUniform?: boolean;
  isFlippedX?: boolean;
  isFlippedY?: boolean;
  isInvertedOrientation?: boolean;
  transformType?: 'translation' | 'two_point' | 'affine' | 'projective' | 'tps_rubber_sheet';
  anchorPoints?: GcpAnchorPoint[];
  anchorResiduals?: number[];
  anchorRmse?: number;
  projectiveUtm?: ProjectiveHomography2D;
  projectiveGeo?: ProjectiveHomography2D;
  tpsUtm?: ThinPlateSpline2D;
  tpsGeo?: ThinPlateSpline2D;
  tpsInvUtm?: ThinPlateSpline2D;
  tpsInvGeo?: ThinPlateSpline2D;
  canvasTransform?: AffineMatrix2D;
}

export interface UtmZoneDetectionResult {
  zone: number;
  hemisphere: 'N' | 'S';
  zoneLabel: string;
  epsgWGS84: string;
  epsgDGN95: string;
  centralMeridian: number;
  regionName: string;
  source: string;
}

const INDONESIAN_UTM_REGIONS: Record<number, string> = {
  46: 'Aceh, Sabang, P. Simeulue (90°BT–96°BT)',
  47: 'Sumatera Utara, Sumatera Barat, Riau, Kepri (96°BT–102°BT)',
  48: 'Sumsel, Lampung, Banten, DKI Jakarta, Jawa Barat, Kalbar (102°BT–108°BT)',
  49: 'Jawa Tengah, DIY, Jawa Timur, Kalimantan Tengah (108°BT–114°BT)',
  50: 'Bali, NTB, NTT Barat, Kalsel, Kaltim, Sulawesi (114°BT–120°BT)',
  51: 'NTT Timur, Sulawesi Utara/Tenggara, Maluku Utara (120°BT–126°BT)',
  52: 'Maluku, Ambon, Papua Barat, Raja Ampat (126°BT–132°BT)',
  53: 'Papua Tengah, Nabire, Timika, Biak (132°BT–138°BT)',
  54: 'Papua Timur, Jayapura, Peg. Bintang, Merauke (138°BT–144°BT)',
};

/**
 * Automatically detects UTM Zone (1-60) and Hemisphere ('N'|'S') from Latitude & Longitude
 */
export function detectUtmZoneFromLatLon(
  lat: number,
  lon: number,
  sourceLabel: string = 'Koordinat Geografis'
): UtmZoneDetectionResult {
  const normalizedLon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const zone = Math.max(1, Math.min(60, Math.floor((normalizedLon + 180) / 6) + 1));
  const hemisphere: 'N' | 'S' = lat < 0 ? 'S' : 'N';
  const centralMeridian = (zone - 1) * 6 - 180 + 3;
  const zoneStr = String(zone).padStart(2, '0');
  const epsgWGS84 = hemisphere === 'S' ? `EPSG:327${zoneStr}` : `EPSG:326${zoneStr}`;
  const epsgDGN95 =
    zone >= 46 && zone <= 54
      ? `EPSG:238${hemisphere === 'N' ? zone - 16 : zone + 20}`
      : epsgWGS84;
  const regionName =
    INDONESIAN_UTM_REGIONS[zone] ||
    `Meridian Tengah ${centralMeridian >= 0 ? centralMeridian + '°BT' : Math.abs(centralMeridian) + '°BB'}`;

  return {
    zone,
    hemisphere,
    zoneLabel: `${zone}${hemisphere}`,
    epsgWGS84,
    epsgDGN95,
    centralMeridian,
    regionName,
    source: sourceLabel,
  };
}

/**
 * Automatically detects UTM Zone and Hemisphere from available context:
 * 1. Explicit Geographic (Lat/Lon) coordinates
 * 2. Map title / filename keywords (e.g., "48S", "49S", "Jakarta", "Jatim", "Claket", "Bali", etc.)
 * 3. UTM Northing value (False Northing 7,000,000 - 10,000,000 mN => Southern Hemisphere 'S')
 */
export function detectUtmZoneFromContext(params: {
  lat?: number;
  lon?: number;
  easting?: number;
  northing?: number;
  mapTitle?: string;
  fallbackZone?: number;
  fallbackHemisphere?: 'N' | 'S';
}): UtmZoneDetectionResult {
  const {
    lat,
    lon,
    northing,
    mapTitle = '',
    fallbackZone = 49,
    fallbackHemisphere = 'S',
  } = params;

  // 1. Direct detection from valid Lat/Lon
  if (
    lat !== undefined &&
    lon !== undefined &&
    !isNaN(lat) &&
    !isNaN(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  ) {
    return detectUtmZoneFromLatLon(lat, lon, 'Otomatis dari Koordinat Lintang/Bujur');
  }

  let detectedZone = fallbackZone;
  let detectedHemi: 'N' | 'S' = fallbackHemisphere;
  let source = 'Otomatis dari Metadata Peta & Koordinat UTM';

  // 2. Check Northing for Southern vs Northern Hemisphere in equatorial/tropical belts
  if (northing !== undefined && !isNaN(northing)) {
    if (northing >= 5000000 && northing <= 10000000) {
      detectedHemi = 'S';
      source = 'Otomatis (False Northing 10.000.000m = Belahan Bumi Selatan / S)';
    } else if (northing > 0 && northing < 5000000) {
      detectedHemi = 'N';
      source = 'Otomatis (Northing < 5.000.000m = Belahan Bumi Utara / N)';
    }
  }

  // 3. Check mapTitle / filename for explicit zone pattern (e.g. "48S", "49S", "50S", "UTM 48", etc.)
  const explicitMatch = mapTitle.match(/\b([1-5]?\d)\s*([NS])\b/i) || mapTitle.match(/utm[\s_-]*([1-5]?\d)\s*([NS])?/i);
  if (explicitMatch) {
    const z = parseInt(explicitMatch[1], 10);
    if (z >= 1 && z <= 60) {
      detectedZone = z;
      if (explicitMatch[2]) {
        detectedHemi = explicitMatch[2].toUpperCase() as 'N' | 'S';
      }
      source = `Otomatis dari Nama Peta (Zona ${detectedZone}${detectedHemi})`;
    }
  } else {
    const lowerTitle = mapTitle.toLowerCase();
    if (/aceh|sabang|banda aceh/.test(lowerTitle)) {
      detectedZone = 46;
      detectedHemi = 'N';
      source = 'Otomatis dari Wilayah Peta (Aceh - 46N)';
    } else if (/medan|sumut|toba|padang|sumbar|pekanbaru|riau/.test(lowerTitle)) {
      detectedZone = 47;
      detectedHemi = /medan|sumut|toba/.test(lowerTitle) ? 'N' : 'S';
      source = `Otomatis dari Wilayah Peta (Sumatera - 47${detectedHemi})`;
    } else if (/jakarta|bandung|bogor|jabar|banten|lampung|palembang|sumsel|gede|pangrango|halimun|salak|ciremai|pontianak/.test(lowerTitle)) {
      detectedZone = 48;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Jawa Barat / DKI / Sumsel - 48S)';
    } else if (/claket|penanggungan|pawitra|welirang|arjuno|semeru|bromo|malang|surabaya|jatim|jateng|semarang|yogya|merapi|slamet|lawu|raung|ijen/.test(lowerTitle)) {
      detectedZone = 49;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Jawa Tengah / Jawa Timur - 49S)';
    } else if (/bali|agung|batur|lombok|rinjani|ntb|tambora|makassar|sulsel|balikpapan|samarinda|kaltim|banjarmasin/.test(lowerTitle)) {
      detectedZone = 50;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Bali / NTB / Kalimantan / Sulawesi - 50S)';
    } else if (/kupang|flores|ntt|manado|sulut|ternate|halmahera/.test(lowerTitle)) {
      detectedZone = 51;
      detectedHemi = /manado|sulut|ternate|halmahera/.test(lowerTitle) ? 'N' : 'S';
      source = `Otomatis dari Wilayah Peta (Sulawesi / NTT / Maluku Utara - 51${detectedHemi})`;
    } else if (/ambon|maluku|sorong|raja ampat|manokwari/.test(lowerTitle)) {
      detectedZone = 52;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Maluku / Papua Barat - 52S)';
    } else if (/timika|carstensz|jaya wijaya|nabire|biak/.test(lowerTitle)) {
      detectedZone = 53;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Papua Tengah - 53S)';
    } else if (/jayapura|merauke|wamena/.test(lowerTitle)) {
      detectedZone = 54;
      detectedHemi = 'S';
      source = 'Otomatis dari Wilayah Peta (Papua Timur - 54S)';
    }
  }

  const centralMeridian = (detectedZone - 1) * 6 - 180 + 3;
  const approxLat = detectedHemi === 'S' ? -7.65 : 2.5;
  const result = detectUtmZoneFromLatLon(approxLat, centralMeridian, source);
  return {
    ...result,
    zone: detectedZone,
    hemisphere: detectedHemi,
    zoneLabel: `${detectedZone}${detectedHemi}`,
  };
}

/**
 * Solves an N x N linear system A * x = b using Gaussian elimination with partial pivoting.
 */
export function solveLinearSystemNxN(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  if (n === 0 || matrix.length !== n) return null;

  const aug: number[][] = matrix.map((row, idx) => [...row, rhs[idx]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(aug[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }

    let pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-12) {
      pivot = pivot >= 0 ? 1e-12 : -1e-12;
      aug[col][col] = pivot;
    }

    for (let row = col + 1; row < n; row++) {
      const factor = aug[row][col] / pivot;
      if (Math.abs(factor) < 1e-18) continue;
      for (let k = col; k <= n; k++) {
        aug[row][k] -= factor * aug[col][k];
      }
    }
  }

  const sol = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = aug[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= aug[i][j] * sol[j];
    }
    const diag = aug[i][i];
    if (Math.abs(diag) < 1e-14) return null;
    sol[i] = sum / diag;
    if (!Number.isFinite(sol[i])) return null;
  }

  return sol;
}

function invert3x3Matrix(
  m: [number, number, number, number, number, number, number, number, number]
): [number, number, number, number, number, number, number, number, number] | null {
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m;
  const c00 = m4 * m8 - m5 * m7;
  const c01 = -(m3 * m8 - m5 * m6);
  const c02 = m3 * m7 - m4 * m6;

  const det = m0 * c00 + m1 * c01 + m2 * c02;
  if (Math.abs(det) < 1e-14 || !Number.isFinite(det)) return null;
  const invDet = 1 / det;

  const c10 = -(m1 * m8 - m2 * m7);
  const c11 = m0 * m8 - m2 * m6;
  const c12 = -(m0 * m7 - m1 * m6);

  const c20 = m1 * m5 - m2 * m4;
  const c21 = -(m0 * m5 - m2 * m3);
  const c22 = m0 * m4 - m1 * m3;

  return [
    c00 * invDet,
    c10 * invDet,
    c20 * invDet,
    c01 * invDet,
    c11 * invDet,
    c21 * invDet,
    c02 * invDet,
    c12 * invDet,
    c22 * invDet,
  ];
}

/**
 * Solves an exact 8-parameter 2D Projective Homography for 4 point correspondences
 * using Hartley centroid/scale normalization.
 */
export function solveProjectiveHomography2D(
  points: Array<{ srcX: number; srcY: number; dstX: number; dstY: number }>
): ProjectiveHomography2D | null {
  if (points.length !== 4) return null;

  let srcMeanX = 0;
  let srcMeanY = 0;
  let dstMeanX = 0;
  let dstMeanY = 0;
  for (const pt of points) {
    srcMeanX += pt.srcX;
    srcMeanY += pt.srcY;
    dstMeanX += pt.dstX;
    dstMeanY += pt.dstY;
  }
  srcMeanX /= 4;
  srcMeanY /= 4;
  dstMeanX /= 4;
  dstMeanY /= 4;

  let srcDistSum = 0;
  let dstDistSum = 0;
  for (const pt of points) {
    srcDistSum += Math.hypot(pt.srcX - srcMeanX, pt.srcY - srcMeanY);
    dstDistSum += Math.hypot(pt.dstX - dstMeanX, pt.dstY - dstMeanY);
  }
  const srcScale = srcDistSum > 1e-9 ? (4 * Math.SQRT2) / srcDistSum : 1;
  const dstScale = dstDistSum > 1e-9 ? (4 * Math.SQRT2) / dstDistSum : 1;

  const mat: number[][] = [];
  const rhs: number[] = [];

  const normPts = points.map((pt) => ({
    u: (pt.srcX - srcMeanX) * srcScale,
    v: (pt.srcY - srcMeanY) * srcScale,
    X: (pt.dstX - dstMeanX) * dstScale,
    Y: (pt.dstY - dstMeanY) * dstScale,
  }));

  for (const p of normPts) {
    mat.push([p.u, p.v, 1, 0, 0, 0, -p.u * p.X, -p.v * p.X]);
    rhs.push(p.X);
    mat.push([0, 0, 0, p.u, p.v, 1, -p.u * p.Y, -p.v * p.Y]);
    rhs.push(p.Y);
  }

  const sol = solveLinearSystemNxN(mat, rhs);
  if (!sol) return null;

  const hNorm: [number, number, number, number, number, number, number, number, number] = [
    sol[0],
    sol[1],
    sol[2],
    sol[3],
    sol[4],
    sol[5],
    sol[6],
    sol[7],
    1,
  ];
  const hInvNorm = invert3x3Matrix(hNorm);
  if (!hInvNorm) return null;

  // Check pole/horizon validity across all 4 GCPs and expanded bounding box [-2.5, 2.5]^2
  let isValid = true;
  const testCoords = [
    ...normPts.map((p) => ({ u: p.u, v: p.v })),
    { u: -2.2, v: -2.2 },
    { u: 2.2, v: -2.2 },
    { u: 2.2, v: 2.2 },
    { u: -2.2, v: 2.2 },
    { u: 0, v: 0 },
  ];
  for (const tc of testCoords) {
    const w = hNorm[6] * tc.u + hNorm[7] * tc.v + hNorm[8];
    if (!Number.isFinite(w) || w <= 0.12) {
      isValid = false;
      break;
    }
  }

  const result: ProjectiveHomography2D = {
    hNorm,
    hInvNorm,
    srcMeanX,
    srcMeanY,
    srcScale,
    dstMeanX,
    dstMeanY,
    dstScale,
    isValid,
  };

  if (isValid) {
    // Verify exact interpolation at all 4 points
    for (const pt of points) {
      const fwd = evaluateProjectiveHomography2D(result, pt.srcX, pt.srcY, false);
      if (!fwd) {
        result.isValid = false;
        break;
      }
      const err = Math.hypot(fwd[0] - pt.dstX, fwd[1] - pt.dstY) * dstScale;
      if (err > 1e-3) {
        result.isValid = false;
        break;
      }
    }
  }

  return result;
}

export function evaluateProjectiveHomography2D(
  homography: ProjectiveHomography2D,
  x: number,
  y: number,
  inverse: boolean = false
): [number, number] | null {
  if (!inverse) {
    const u = (x - homography.srcMeanX) * homography.srcScale;
    const v = (y - homography.srcMeanY) * homography.srcScale;
    const h = homography.hNorm;
    const w = h[6] * u + h[7] * v + h[8];
    if (Math.abs(w) < 1e-9) return null;
    const X = (h[0] * u + h[1] * v + h[2]) / w;
    const Y = (h[3] * u + h[4] * v + h[5]) / w;
    const dstX = X / homography.dstScale + homography.dstMeanX;
    const dstY = Y / homography.dstScale + homography.dstMeanY;
    if (!Number.isFinite(dstX) || !Number.isFinite(dstY)) return null;
    return [dstX, dstY];
  } else {
    const X = (x - homography.dstMeanX) * homography.dstScale;
    const Y = (y - homography.dstMeanY) * homography.dstScale;
    const hi = homography.hInvNorm;
    const w = hi[6] * X + hi[7] * Y + hi[8];
    if (Math.abs(w) < 1e-9) return null;
    const u = (hi[0] * X + hi[1] * Y + hi[2]) / w;
    const v = (hi[3] * X + hi[4] * Y + hi[5]) / w;
    const srcX = u / homography.srcScale + homography.srcMeanX;
    const srcY = v / homography.srcScale + homography.srcMeanY;
    if (!Number.isFinite(srcX) || !Number.isFinite(srcY)) return null;
    return [srcX, srcY];
  }
}

function tpsKernel(rSq: number): number {
  if (rSq <= 1e-16) return 0;
  return rSq * Math.log(rSq);
}

/**
 * Solves an exact 2D Thin-Plate Spline (TPS) Rubber-Sheeting transformation for N >= 3 points.
 * Every control point (srcX, srcY) is interpolated to its exact (dstX, dstY) coordinate with zero error,
 * while minimizing the bending energy across the 2D sheet.
 */
export function solveThinPlateSpline2D(
  points: Array<{ srcX: number; srcY: number; dstX: number; dstY: number }>
): ThinPlateSpline2D | null {
  const n = points.length;
  if (n < 3) return null;

  let srcMeanX = 0;
  let srcMeanY = 0;
  let dstMeanX = 0;
  let dstMeanY = 0;
  for (const pt of points) {
    srcMeanX += pt.srcX;
    srcMeanY += pt.srcY;
    dstMeanX += pt.dstX;
    dstMeanY += pt.dstY;
  }
  srcMeanX /= n;
  srcMeanY /= n;
  dstMeanX /= n;
  dstMeanY /= n;

  let srcDistSum = 0;
  let dstDistSum = 0;
  for (const pt of points) {
    srcDistSum += Math.hypot(pt.srcX - srcMeanX, pt.srcY - srcMeanY);
    dstDistSum += Math.hypot(pt.dstX - dstMeanX, pt.dstY - dstMeanY);
  }
  const srcScale = srcDistSum > 1e-9 ? (n * Math.SQRT2) / srcDistSum : 1;
  const dstScale = dstDistSum > 1e-9 ? (n * Math.SQRT2) / dstDistSum : 1;

  const srcPointsNorm = points.map((pt) => ({
    u: (pt.srcX - srcMeanX) * srcScale,
    v: (pt.srcY - srcMeanY) * srcScale,
  }));
  const dstPointsNorm = points.map((pt) => ({
    X: (pt.dstX - dstMeanX) * dstScale,
    Y: (pt.dstY - dstMeanY) * dstScale,
  }));

  const dim = n + 3;
  const matX: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const rhsX = new Array<number>(dim).fill(0);
  const rhsY = new Array<number>(dim).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const du = srcPointsNorm[i].u - srcPointsNorm[j].u;
      const dv = srcPointsNorm[i].v - srcPointsNorm[j].v;
      const val = tpsKernel(du * du + dv * dv);
      matX[i][j] = val;
      matX[j][i] = val;
    }
    matX[i][n] = 1;
    matX[i][n + 1] = srcPointsNorm[i].u;
    matX[i][n + 2] = srcPointsNorm[i].v;

    matX[n][i] = 1;
    matX[n + 1][i] = srcPointsNorm[i].u;
    matX[n + 2][i] = srcPointsNorm[i].v;

    rhsX[i] = dstPointsNorm[i].X;
    rhsY[i] = dstPointsNorm[i].Y;
  }

  const solX = solveLinearSystemNxN(matX, rhsX);
  const solY = solveLinearSystemNxN(matX, rhsY);
  if (!solX || !solY) return null;

  return {
    srcPointsNorm,
    weightsX: solX.slice(0, n),
    weightsY: solY.slice(0, n),
    affineX: [solX[n], solX[n + 1], solX[n + 2]],
    affineY: [solY[n], solY[n + 1], solY[n + 2]],
    srcMeanX,
    srcMeanY,
    srcScale,
    dstMeanX,
    dstMeanY,
    dstScale,
  };
}

export function evaluateThinPlateSpline2D(
  tps: ThinPlateSpline2D,
  x: number,
  y: number
): [number, number] {
  const u = (x - tps.srcMeanX) * tps.srcScale;
  const v = (y - tps.srcMeanY) * tps.srcScale;

  let X = tps.affineX[0] + tps.affineX[1] * u + tps.affineX[2] * v;
  let Y = tps.affineY[0] + tps.affineY[1] * u + tps.affineY[2] * v;

  const n = tps.srcPointsNorm.length;
  for (let i = 0; i < n; i++) {
    const du = u - tps.srcPointsNorm[i].u;
    const dv = v - tps.srcPointsNorm[i].v;
    const kVal = tpsKernel(du * du + dv * dv);
    X += tps.weightsX[i] * kVal;
    Y += tps.weightsY[i] * kVal;
  }

  const dstX = X / tps.dstScale + tps.dstMeanX;
  const dstY = Y / tps.dstScale + tps.dstMeanY;
  return [dstX, dstY];
}

/**
 * Inverts a 2D Thin-Plate Spline at `(targetX, targetY)` using an initial inverse TPS estimate
 * refined via damped Newton-Raphson iterations on the analytical Jacobian of `forwardTps`.
 */
export function invertThinPlateSpline2D(
  forwardTps: ThinPlateSpline2D,
  inverseTps: ThinPlateSpline2D | undefined,
  targetX: number,
  targetY: number,
  fallbackLinear?: [number, number]
): [number, number] {
  let curX = fallbackLinear ? fallbackLinear[0] : forwardTps.srcMeanX;
  let curY = fallbackLinear ? fallbackLinear[1] : forwardTps.srcMeanY;

  if (inverseTps) {
    const [estX, estY] = evaluateThinPlateSpline2D(inverseTps, targetX, targetY);
    if (Number.isFinite(estX) && Number.isFinite(estY)) {
      curX = estX;
      curY = estY;
    }
  }

  const sScale = forwardTps.srcScale;
  const dScale = forwardTps.dstScale;
  const n = forwardTps.srcPointsNorm.length;

  for (let iter = 0; iter < 8; iter++) {
    const [fx, fy] = evaluateThinPlateSpline2D(forwardTps, curX, curY);
    const errX = fx - targetX;
    const errY = fy - targetY;
    if (Math.hypot(errX * dScale, errY * dScale) < 1e-7) {
      break;
    }

    const u = (curX - forwardTps.srcMeanX) * sScale;
    const v = (curY - forwardTps.srcMeanY) * sScale;

    let dXdu = forwardTps.affineX[1];
    let dXdv = forwardTps.affineX[2];
    let dYdu = forwardTps.affineY[1];
    let dYdv = forwardTps.affineY[2];

    for (let i = 0; i < n; i++) {
      const du = u - forwardTps.srcPointsNorm[i].u;
      const dv = v - forwardTps.srcPointsNorm[i].v;
      const rSq = du * du + dv * dv;
      if (rSq > 1e-16) {
        const factor = 2 * (Math.log(rSq) + 1);
        const dKdu = du * factor;
        const dKdv = dv * factor;
        dXdu += forwardTps.weightsX[i] * dKdu;
        dXdv += forwardTps.weightsX[i] * dKdv;
        dYdu += forwardTps.weightsY[i] * dKdu;
        dYdv += forwardTps.weightsY[i] * dKdv;
      }
    }

    const j00 = (dXdu * sScale) / dScale;
    const j01 = (dXdv * sScale) / dScale;
    const j10 = (dYdu * sScale) / dScale;
    const j11 = (dYdv * sScale) / dScale;

    const det = j00 * j11 - j01 * j10;
    if (Math.abs(det) < 1e-14) break;

    const stepX = (j11 * errX - j01 * errY) / det;
    const stepY = (-j10 * errX + j00 * errY) / det;

    curX -= stepX;
    curY -= stepY;
  }

  return [curX, curY];
}

/**
 * Converts (utmEasting, utmNorthing) to image pixel (px, py) using an AffineModel.
 * Strictly honors active GCP anchors, 4-point Projective Homography, and 4+ point Thin-Plate Spline
 * Rubber-Sheeting when present.
 */
export function utmToPixelFromAffine(
  easting: number,
  northing: number,
  affine: AffineModel
): [number, number] {
  if (affine.anchorPoints && affine.anchorPoints.length > 0) {
    for (const anchor of affine.anchorPoints) {
      if (
        Math.abs(easting - anchor.utmEasting) <= 1e-2 &&
        Math.abs(northing - anchor.utmNorthing) <= 1e-2
      ) {
        return [anchor.pixelX, anchor.pixelY];
      }
    }
  }

  const det = affine.a * affine.e - affine.b * affine.d;
  let linPx = 0;
  let linPy = 0;
  if (Math.abs(det) >= 1e-12) {
    const dE = easting - affine.c;
    const dN = northing - affine.f;
    linPx = (affine.e * dE - affine.b * dN) / det;
    linPy = (-affine.d * dE + affine.a * dN) / det;
  }

  if (affine.pointCount === 4 && affine.projectiveUtm && affine.projectiveUtm.isValid) {
    const proj = evaluateProjectiveHomography2D(affine.projectiveUtm, easting, northing, true);
    if (proj) return proj;
  }

  if ((affine.pointCount ?? 0) >= 4 && affine.tpsUtm) {
    return invertThinPlateSpline2D(affine.tpsUtm, affine.tpsInvUtm, easting, northing, [
      linPx,
      linPy,
    ]);
  }

  return [linPx, linPy];
}

/**
 * Converts image pixel (px, py) to (utmEasting, utmNorthing) using an AffineModel.
 * Strictly anchors every active GCP pixel to its exact target UTM coordinate, and uses
 * Projective Homography (4 points) or Thin-Plate Spline Rubber-Sheeting (4+ points).
 */
export function pixelToUtmFromAffine(
  px: number,
  py: number,
  affine: AffineModel
): [number, number] {
  if (affine.anchorPoints && affine.anchorPoints.length > 0) {
    for (const anchor of affine.anchorPoints) {
      if (Math.abs(px - anchor.pixelX) <= 1e-3 && Math.abs(py - anchor.pixelY) <= 1e-3) {
        return [anchor.utmEasting, anchor.utmNorthing];
      }
    }
  }

  if (affine.pointCount === 4 && affine.projectiveUtm && affine.projectiveUtm.isValid) {
    const proj = evaluateProjectiveHomography2D(affine.projectiveUtm, px, py, false);
    if (proj) return proj;
  }

  if ((affine.pointCount ?? 0) >= 4 && affine.tpsUtm) {
    return evaluateThinPlateSpline2D(affine.tpsUtm, px, py);
  }

  const easting = affine.a * px + affine.b * py + affine.c;
  const northing = affine.d * px + affine.e * py + affine.f;
  return [easting, northing];
}

/**
 * Converts image pixel (px, py) strictly to Geographic (lat, lon) using exact GCP anchors,
 * 4-point Projective Homography, 4+ point Thin-Plate Spline Rubber-Sheeting, or the 6-parameter
 * `geoAffine` matrix.
 */
export function pixelToLatLonFromAffine(
  px: number,
  py: number,
  affine: AffineModel,
  zone: number = 49,
  isSouthernHemisphere: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): { lat: number; lon: number } {
  if (affine.anchorPoints && affine.anchorPoints.length > 0) {
    for (const anchor of affine.anchorPoints) {
      if (Math.abs(px - anchor.pixelX) <= 1e-3 && Math.abs(py - anchor.pixelY) <= 1e-3) {
        return { lat: anchor.lat, lon: anchor.lon };
      }
    }
  }

  if (affine.pointCount === 4 && affine.projectiveGeo && affine.projectiveGeo.isValid) {
    const proj = evaluateProjectiveHomography2D(affine.projectiveGeo, px, py, false);
    if (proj && Math.abs(proj[1]) <= 90 && Math.abs(proj[0]) <= 180) {
      return { lon: proj[0], lat: proj[1] };
    }
  }

  if ((affine.pointCount ?? 0) >= 4 && affine.tpsGeo) {
    const [lon, lat] = evaluateThinPlateSpline2D(affine.tpsGeo, px, py);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat, lon };
    }
  }

  if (affine.geoAffine) {
    const g = affine.geoAffine;
    const lon = g.a * px + g.b * py + g.c;
    const lat = g.d * px + g.e * py + g.f;
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat, lon };
    }
  }
  const [easting, northing] = pixelToUtmFromAffine(px, py, affine);
  return utmToLatLon(easting, northing, zone, isSouthernHemisphere, datum);
}

/**
 * Converts Geographic (lat, lon) strictly to image pixel (px, py) using exact GCP anchors,
 * inverse 4-point Projective Homography, inverse 4+ point Thin-Plate Spline Rubber-Sheeting,
 * or the inverse of the 6-parameter `geoAffine` matrix.
 */
export function latLonToPixelFromAffine(
  lat: number,
  lon: number,
  affine: AffineModel,
  zone: number = 49,
  isSouthernHemisphere: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): [number, number] {
  if (affine.anchorPoints && affine.anchorPoints.length > 0) {
    for (const anchor of affine.anchorPoints) {
      if (Math.abs(lat - anchor.lat) <= 1e-7 && Math.abs(lon - anchor.lon) <= 1e-7) {
        return [anchor.pixelX, anchor.pixelY];
      }
    }
  }

  let linPx = 0;
  let linPy = 0;
  let hasLin = false;

  if (affine.geoAffine) {
    const g = affine.geoAffine;
    const K = 1e5;
    const ga = g.a * K;
    const gb = g.b * K;
    const gd = g.d * K;
    const ge = g.e * K;
    const det = ga * ge - gb * gd;
    if (Math.abs(det) > 1e-12) {
      const dLon = (lon - g.c) * K;
      const dLat = (lat - g.f) * K;
      const px = (ge * dLon - gb * dLat) / det;
      const py = (-gd * dLon + ga * dLat) / det;
      if (Number.isFinite(px) && Number.isFinite(py)) {
        linPx = px;
        linPy = py;
        hasLin = true;
      }
    }
  }

  if (affine.pointCount === 4 && affine.projectiveGeo && affine.projectiveGeo.isValid) {
    const proj = evaluateProjectiveHomography2D(affine.projectiveGeo, lon, lat, true);
    if (proj) return proj;
  }

  if ((affine.pointCount ?? 0) >= 4 && affine.tpsGeo) {
    return invertThinPlateSpline2D(
      affine.tpsGeo,
      affine.tpsInvGeo,
      lon,
      lat,
      hasLin ? [linPx, linPy] : undefined
    );
  }

  if (hasLin) {
    return [linPx, linPy];
  }

  const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthernHemisphere, datum);
  return utmToPixelFromAffine(easting, northing, affine);
}

/**
 * Computes the exact 6-parameter HTML5 Canvas `ctx.setTransform(a, b, c, d, e, f)` matrix
 * that maps a single source triangle `(src0, src1, src2)` to a destination triangle `(dst0, dst1, dst2)`:
 *   dst.x = a * src.x + c * src.y + e
 *   dst.y = b * src.x + d * src.y + f
 */
export function computeTriangleAffineMatrix(
  src0: { x: number; y: number },
  src1: { x: number; y: number },
  src2: { x: number; y: number },
  dst0: { x: number; y: number },
  dst1: { x: number; y: number },
  dst2: { x: number; y: number }
): AffineMatrix2D | null {
  const ux1 = src1.x - src0.x;
  const uy1 = src1.y - src0.y;
  const ux2 = src2.x - src0.x;
  const uy2 = src2.y - src0.y;

  const det = ux1 * uy2 - uy1 * ux2;
  if (Math.abs(det) < 1e-8) return null;
  const invDet = 1 / det;

  const vx1 = dst1.x - dst0.x;
  const vy1 = dst1.y - dst0.y;
  const vx2 = dst2.x - dst0.x;
  const vy2 = dst2.y - dst0.y;

  const a = (vx1 * uy2 - vx2 * uy1) * invDet;
  const c = (-vx1 * ux2 + vx2 * ux1) * invDet;
  const e = dst0.x - a * src0.x - c * src0.y;

  const b = (vy1 * uy2 - vy2 * uy1) * invDet;
  const d = (-vy1 * ux2 + vy2 * ux1) * invDet;
  const f = dst0.y - b * src0.x - d * src0.y;

  return { a, b, c, d, e, f };
}

/**
 * Builds a Piecewise Affine Triangle Mesh in source pixel coordinates `[0, widthPx] x [0, heightPx]`
 * that incorporates both a subdivision grid AND the exact active GCP pixel coordinates,
 * triangulated via Bowyer-Watson 2D Delaunay triangulation so that every GCP pixel is a mesh vertex
 * anchored strictly to its exact target screen/canvas coordinate.
 */
export function buildPiecewiseWarpTriangleMesh(params: {
  widthPx: number;
  heightPx: number;
  gridCols?: number;
  gridRows?: number;
  gcpPoints?: Array<{ pixelX: number; pixelY: number; targetX: number; targetY: number }>;
  projectPixelToTarget: (px: number, py: number) => { x: number; y: number };
}): PiecewiseWarpMeshResult {
  const w = Math.max(1, params.widthPx);
  const h = Math.max(1, params.heightPx);
  const cols = Math.max(1, params.gridCols ?? 8);
  const rows = Math.max(1, params.gridRows ?? 8);
  const gcpPts = params.gcpPoints ?? [];

  interface MeshVertex {
    px: number;
    py: number;
    tx: number;
    ty: number;
    isGcp?: boolean;
  }

  const vertices: MeshVertex[] = [];
  const minDistPx = Math.max(2, Math.hypot(w / cols, h / rows) * 0.14);

  // 1. Insert active GCP vertices first so they are never deduplicated away
  const gcpTargetPoints: Array<{ pixelX: number; pixelY: number; targetX: number; targetY: number }> = [];
  for (const gcp of gcpPts) {
    if (!Number.isFinite(gcp.pixelX) || !Number.isFinite(gcp.pixelY)) continue;
    if (!Number.isFinite(gcp.targetX) || !Number.isFinite(gcp.targetY)) continue;
    gcpTargetPoints.push({
      pixelX: gcp.pixelX,
      pixelY: gcp.pixelY,
      targetX: gcp.targetX,
      targetY: gcp.targetY,
    });
    // Include in interior/boundary triangulation if within expanded image domain
    if (
      gcp.pixelX >= -w * 0.15 &&
      gcp.pixelX <= w * 1.15 &&
      gcp.pixelY >= -h * 0.15 &&
      gcp.pixelY <= h * 1.15
    ) {
      const clampedPx = Math.max(0, Math.min(w, gcp.pixelX));
      const clampedPy = Math.max(0, Math.min(h, gcp.pixelY));
      const isExactInBounds = Math.abs(clampedPx - gcp.pixelX) < 1e-3 && Math.abs(clampedPy - gcp.pixelY) < 1e-3;
      if (isExactInBounds) {
        const duplicate = vertices.some(
          (v) => Math.hypot(v.px - gcp.pixelX, v.py - gcp.pixelY) < 1
        );
        if (!duplicate) {
          vertices.push({
            px: gcp.pixelX,
            py: gcp.pixelY,
            tx: gcp.targetX,
            ty: gcp.targetY,
            isGcp: true,
          });
        }
      }
    }
  }

  const resolveVertexTarget = (px: number, py: number): { x: number; y: number } => {
    for (const g of gcpTargetPoints) {
      if (Math.hypot(px - g.pixelX, py - g.pixelY) < 1e-2) {
        return { x: g.targetX, y: g.targetY };
      }
    }
    return params.projectPixelToTarget(px, py);
  };

  // 2. Always include the 4 exact image corners (unless a GCP is already at that exact corner)
  const corners = [
    { px: 0, py: 0 },
    { px: w, py: 0 },
    { px: w, py: h },
    { px: 0, py: h },
  ];
  for (const c of corners) {
    const exists = vertices.some((v) => Math.hypot(v.px - c.px, v.py - c.py) < 2);
    if (!exists) {
      const tgt = resolveVertexTarget(c.px, c.py);
      vertices.push({ px: c.px, py: c.py, tx: tgt.x, ty: tgt.y });
    }
  }

  // 3. Add regular subdivision grid points
  for (let r = 0; r <= rows; r++) {
    const py = (r / rows) * h;
    for (let c = 0; c <= cols; c++) {
      const px = (c / cols) * w;
      const isBoundary = r === 0 || r === rows || c === 0 || c === cols;
      const threshold = isBoundary ? 2 : minDistPx;
      const tooClose = vertices.some((v) => Math.hypot(v.px - px, v.py - py) < threshold);
      if (!tooClose) {
        const tgt = resolveVertexTarget(px, py);
        vertices.push({ px, py, tx: tgt.x, ty: tgt.y });
      }
    }
  }

  // 4. Bowyer-Watson 2D Delaunay triangulation in source pixel space
  const superScale = Math.max(w, h) * 10;
  const st0: MeshVertex = { px: -superScale, py: -superScale, tx: 0, ty: 0 };
  const st1: MeshVertex = { px: 3 * superScale, py: -superScale, tx: 0, ty: 0 };
  const st2: MeshVertex = { px: -superScale, py: 3 * superScale, tx: 0, ty: 0 };
  const allPts = [...vertices, st0, st1, st2];
  const stIdx0 = vertices.length;
  const stIdx1 = vertices.length + 1;
  const stIdx2 = vertices.length + 2;

  type TriIdx = [number, number, number];
  let triList: TriIdx[] = [[stIdx0, stIdx1, stIdx2]];

  const inCircumcircle = (p: MeshVertex, i0: number, i1: number, i2: number): boolean => {
    const a = allPts[i0];
    const b = allPts[i1];
    const c = allPts[i2];
    const ax = a.px - p.px;
    const ay = a.py - p.py;
    const bx = b.px - p.px;
    const by = b.py - p.py;
    const cx = c.px - p.px;
    const cy = c.py - p.py;

    const det =
      (ax * ax + ay * ay) * (bx * cy - cx * by) -
      (bx * bx + by * by) * (ax * cy - cx * ay) +
      (cx * cx + cy * cy) * (ax * by - bx * ay);
    const orient = (b.px - a.px) * (c.py - a.py) - (b.py - a.py) * (c.px - a.px);
    return orient > 0 ? det > 1e-7 : det < -1e-7;
  };

  for (let pIdx = 0; pIdx < vertices.length; pIdx++) {
    const p = allPts[pIdx];
    const badTris: TriIdx[] = [];
    for (const tri of triList) {
      if (inCircumcircle(p, tri[0], tri[1], tri[2])) {
        badTris.push(tri);
      }
    }

    const polygonEdges: Array<[number, number]> = [];
    for (const bt of badTris) {
      const edges: Array<[number, number]> = [
        [bt[0], bt[1]],
        [bt[1], bt[2]],
        [bt[2], bt[0]],
      ];
      for (const edge of edges) {
        let shared = false;
        for (const other of badTris) {
          if (other === bt) continue;
          if (
            (other[0] === edge[0] || other[1] === edge[0] || other[2] === edge[0]) &&
            (other[0] === edge[1] || other[1] === edge[1] || other[2] === edge[1])
          ) {
            shared = true;
            break;
          }
        }
        if (!shared) {
          polygonEdges.push(edge);
        }
      }
    }

    triList = triList.filter((t) => !badTris.includes(t));
    for (const edge of polygonEdges) {
      triList.push([edge[0], edge[1], pIdx]);
    }
  }

  const finalTris = triList.filter(
    (t) => t[0] < stIdx0 && t[1] < stIdx0 && t[2] < stIdx0
  );

  const triangles: PiecewiseWarpTriangle[] = [];
  for (const [i0, i1, i2] of finalTris) {
    const v0 = allPts[i0];
    const v1 = allPts[i1];
    const v2 = allPts[i2];
    const src0 = { x: v0.px, y: v0.py };
    const src1 = { x: v1.px, y: v1.py };
    const src2 = { x: v2.px, y: v2.py };
    const dst0 = { x: v0.tx, y: v0.ty };
    const dst1 = { x: v1.tx, y: v1.ty };
    const dst2 = { x: v2.tx, y: v2.ty };
    const matrix = computeTriangleAffineMatrix(src0, src1, src2, dst0, dst1, dst2);
    if (matrix) {
      triangles.push({ src0, src1, src2, dst0, dst1, dst2, matrix });
    }
  }

  // Build ordered perimeter points for drawing the warped boundary polygon
  const perimeterTargetPoints: Array<{ x: number; y: number }> = [];
  for (let c = 0; c <= cols; c++) {
    perimeterTargetPoints.push(resolveVertexTarget((c / cols) * w, 0));
  }
  for (let r = 1; r <= rows; r++) {
    perimeterTargetPoints.push(resolveVertexTarget(w, (r / rows) * h));
  }
  for (let c = cols - 1; c >= 0; c--) {
    perimeterTargetPoints.push(resolveVertexTarget((c / cols) * w, h));
  }
  for (let r = rows - 1; r >= 1; r--) {
    perimeterTargetPoints.push(resolveVertexTarget(0, (r / rows) * h));
  }

  return {
    triangles,
    perimeterTargetPoints,
    gcpTargetPoints,
  };
}

/**
 * Draws a source image onto a 2D Canvas or OffscreenCanvas context using a Piecewise Affine
 * Triangle Mesh (`PiecewiseWarpMeshResult`). Each triangle is clipped and drawn with its exact
 * per-triangle `ctx.setTransform` so Projective (4-point), Thin-Plate Spline Rubber-Sheeting (4+ points),
 * flipped, skewed, and stretched images match every GCP anchor 1:1.
 */
export function drawPiecewiseWarpedImageOnCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: CanvasImageSource,
  mesh: PiecewiseWarpMeshResult,
  options?: {
    sourceWidthPx?: number;
    sourceHeightPx?: number;
    dpr?: number;
    opacity?: number;
    singleAffineMatrix?: AffineMatrix2D;
    drawPerimeterStroke?: boolean;
    strokeStyle?: string;
    lineWidth?: number;
  }
): void {
  const dpr = options?.dpr ?? 1;
  const srcW = options?.sourceWidthPx;
  const srcH = options?.sourceHeightPx;

  ctx.save();
  if (options?.opacity !== undefined) {
    ctx.globalAlpha = options.opacity;
  }
  ctx.imageSmoothingEnabled = false;

  if (options?.singleAffineMatrix) {
    const m = options.singleAffineMatrix;
    ctx.save();
    ctx.setTransform(
      m.a * dpr,
      m.b * dpr,
      m.c * dpr,
      m.d * dpr,
      m.e * dpr,
      m.f * dpr
    );
    if (srcW && srcH) {
      ctx.drawImage(source, 0, 0, srcW, srcH);
    } else {
      ctx.drawImage(source, 0, 0);
    }
    ctx.restore();
  } else {
    for (const tri of mesh.triangles) {
      const { dst0, dst1, dst2, matrix } = tri;
      const cx = (dst0.x + dst1.x + dst2.x) / 3;
      const cy = (dst0.y + dst1.y + dst2.y) / 3;

      const expandPt = (pt: { x: number; y: number }) => {
        const dx = pt.x - cx;
        const dy = pt.y - cy;
        const len = Math.hypot(dx, dy);
        if (len < 1e-5) return { x: pt.x * dpr, y: pt.y * dpr };
        const pad = 0.65;
        return {
          x: (pt.x + (dx / len) * pad) * dpr,
          y: (pt.y + (dy / len) * pad) * dpr,
        };
      };

      const p0 = expandPt(dst0);
      const p1 = expandPt(dst1);
      const p2 = expandPt(dst2);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.closePath();
      ctx.clip();

      ctx.setTransform(
        matrix.a * dpr,
        matrix.b * dpr,
        matrix.c * dpr,
        matrix.d * dpr,
        matrix.e * dpr,
        matrix.f * dpr
      );

      if (srcW && srcH) {
        ctx.drawImage(source, 0, 0, srcW, srcH);
      } else {
        ctx.drawImage(source, 0, 0);
      }
      ctx.restore();
    }
  }

  if (options?.drawPerimeterStroke && mesh.perimeterTargetPoints.length >= 3) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.moveTo(mesh.perimeterTargetPoints[0].x, mesh.perimeterTargetPoints[0].y);
    for (let i = 1; i < mesh.perimeterTargetPoints.length; i++) {
      ctx.lineTo(mesh.perimeterTargetPoints[i].x, mesh.perimeterTargetPoints[i].y);
    }
    ctx.closePath();
    ctx.strokeStyle = options.strokeStyle || 'rgba(34, 211, 238, 0.92)';
    ctx.lineWidth = options.lineWidth ?? 2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Computes the exact 6-parameter HTML5 Canvas / OffscreenCanvas `ctx.setTransform(a, b, c, d, e, f)`
 * matrix that warps, stretches non-uniformly, flips, and shears a source raster image of `(originalWidthPx, originalHeightPx)`
 * onto a target canvas of `(targetWidthPx, targetHeightPx)` covering the geographic/UTM bounding box of the
 * transformed image corners and active GCP anchors.
 *
 * In HTML5 Canvas:
 *   x_canvas = a * px + c * py + e
 *   y_canvas = b * px + d * py + f
 */
export function computeCanvasWarpTransformMatrix(params: {
  originalWidthPx: number;
  originalHeightPx: number;
  targetWidthPx?: number;
  targetHeightPx?: number;
  affineModel: AffineModel;
}): {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number };
} {
  const origW = Math.max(1, params.originalWidthPx);
  const origH = Math.max(1, params.originalHeightPx);
  const outW = Math.max(1, params.targetWidthPx ?? origW);
  const outH = Math.max(1, params.targetHeightPx ?? origH);
  const aff = params.affineModel;

  const [ulE, ulN] = pixelToUtmFromAffine(0, 0, aff);
  const [urE, urN] = pixelToUtmFromAffine(origW, 0, aff);
  const [lrE, lrN] = pixelToUtmFromAffine(origW, origH, aff);
  const [llE, llN] = pixelToUtmFromAffine(0, origH, aff);

  let minE = Math.min(ulE, urE, lrE, llE);
  let maxE = Math.max(ulE, urE, lrE, llE);
  let minN = Math.min(ulN, urN, lrN, llN);
  let maxN = Math.max(ulN, urN, lrN, llN);

  if (aff.anchorPoints) {
    for (const pt of aff.anchorPoints) {
      if (pt.pixelX >= 0 && pt.pixelX <= origW && pt.pixelY >= 0 && pt.pixelY <= origH) {
        minE = Math.min(minE, pt.utmEasting);
        maxE = Math.max(maxE, pt.utmEasting);
        minN = Math.min(minN, pt.utmNorthing);
        maxN = Math.max(maxN, pt.utmNorthing);
      }
    }
  }

  const spanE = Math.max(1e-6, maxE - minE);
  const spanN = Math.max(1e-6, maxN - minN);

  const a = (aff.a / spanE) * outW;
  const b = (-aff.d / spanN) * outH;
  const c = (aff.b / spanE) * outW;
  const d = (-aff.e / spanN) * outH;
  const e = ((aff.c - minE) / spanE) * outW;
  const f = ((maxN - aff.f) / spanN) * outH;

  return {
    a,
    b,
    c,
    d,
    e,
    f,
    boundsUtm: { minE, maxE, minN, maxN },
  };
}

/**
 * Computes the exact 6-parameter HTML5 Canvas `ctx.setTransform(a, b, c, d, e, f)` matrix
 * to warp and non-uniformly stretch a raster image directly onto a Leaflet Canvas overlay,
 * given the projected screen coordinates of image corners `(0,0)`, `(widthPx,0)`, and `(0,heightPx)`.
 */
export function computeLeafletCanvasWarpMatrix(params: {
  widthPx: number;
  heightPx: number;
  originScreen: { x: number; y: number };
  topRightScreen: { x: number; y: number };
  bottomLeftScreen: { x: number; y: number };
}): AffineMatrix2D {
  const w = Math.max(1, params.widthPx);
  const h = Math.max(1, params.heightPx);
  const a = (params.topRightScreen.x - params.originScreen.x) / w;
  const b = (params.topRightScreen.y - params.originScreen.y) / w;
  const c = (params.bottomLeftScreen.x - params.originScreen.x) / h;
  const d = (params.bottomLeftScreen.y - params.originScreen.y) / h;
  const e = params.originScreen.x;
  const f = params.originScreen.y;
  return { a, b, c, d, e, f };
}

/**
 * Solves the multipoint Georeferencing Transformation with strict GCP anchoring and full non-uniform distortion:
 * - 1 GCP point: Anchored geotransform at exact GCP pixel & coordinate
 * - 2 GCP points: Unrestricted non-uniform X/Y scale (allowing flips) when spanning 2D, or similarity transform
 * - 3 GCP points: Exact 6-parameter 2D Affine transformation (allows full skew, stretch, squish, rotation, upside-down flip, or mirror)
 * - 4 GCP points: Exact 8-parameter 2D Projective Homography + Thin-Plate Spline Rubber-Sheeting (anchors all 4 GCPs with 0.00m error)
 * - 5+ GCP points: Exact 2D Thin-Plate Spline (TPS) Rubber-Sheeting + 1st-order Affine OLS residuals for outlier diagnostics
 */
export function solveAffineTransform(
  points: {
    pixelX: number;
    pixelY: number;
    utmEasting: number;
    utmNorthing: number;
    lat?: number;
    lon?: number;
  }[],
  nominalPixelsPerKm: number = 314.82,
  options?: {
    utmZone?: number;
    isSouthernHemisphere?: boolean;
    datum?: 'WGS84' | 'DGN95';
  }
): AffineModel | null {
  const n = points.length;
  if (n < 1) return null;

  const zone = options?.utmZone ?? 49;
  const isSouth = options?.isSouthernHemisphere ?? true;
  const datum = options?.datum ?? 'WGS84';

  const enrichedPoints: GcpAnchorPoint[] = points.map((pt) => {
    if (
      pt.lat !== undefined &&
      pt.lon !== undefined &&
      Number.isFinite(pt.lat) &&
      Number.isFinite(pt.lon)
    ) {
      return {
        pixelX: pt.pixelX,
        pixelY: pt.pixelY,
        utmEasting: pt.utmEasting,
        utmNorthing: pt.utmNorthing,
        lat: pt.lat,
        lon: pt.lon,
      };
    }
    const ll = utmToLatLon(pt.utmEasting, pt.utmNorthing, zone, isSouth, datum);
    return {
      pixelX: pt.pixelX,
      pixelY: pt.pixelY,
      utmEasting: pt.utmEasting,
      utmNorthing: pt.utmNorthing,
      lat: ll.lat,
      lon: ll.lon,
    };
  });

  if (n === 1) {
    const p1 = enrichedPoints[0];
    const safePxPerKm = nominalPixelsPerKm > 10 ? nominalPixelsPerKm : 314.82;
    const metersPerPixel = 1000 / safePxPerKm;
    const a = metersPerPixel;
    const b = 0;
    const c = p1.utmEasting - a * p1.pixelX;
    const d = 0;
    const e = -metersPerPixel;
    const f = p1.utmNorthing - e * p1.pixelY;

    const degPerMeterLat = 1 / 110574;
    const degPerMeterLon = 1 / (111320 * Math.max(0.1, Math.cos((p1.lat * Math.PI) / 180)));
    const ga = a * degPerMeterLon;
    const ge = e * degPerMeterLat;
    const gc = p1.lon - ga * p1.pixelX;
    const gf = p1.lat - ge * p1.pixelY;

    return {
      a,
      b,
      c,
      d,
      e,
      f,
      residuals: [0],
      rmse: 0,
      pixelsPerKm: Number(safePxPerKm.toFixed(2)),
      pointCount: 1,
      geoAffine: { a: ga, b: 0, c: gc, d: 0, e: ge, f: gf },
      scaleX: metersPerPixel,
      scaleY: metersPerPixel,
      shearX: 0,
      shearY: 0,
      isNonUniform: false,
      isFlippedX: false,
      isFlippedY: false,
      isInvertedOrientation: false,
      transformType: 'translation',
      anchorPoints: enrichedPoints,
      anchorResiduals: [0],
      anchorRmse: 0,
    };
  }

  if (n === 2) {
    const p1 = enrichedPoints[0];
    const p2 = enrichedPoints[1];
    const dpx = p2.pixelX - p1.pixelX;
    const dpy = p2.pixelY - p1.pixelY;
    const dyNorth = -dpy;
    const dpSq = dpx * dpx + dyNorth * dyNorth;
    if (dpSq < 1e-6) return null;

    const dX = p2.utmEasting - p1.utmEasting;
    const dY = p2.utmNorthing - p1.utmNorthing;

    let a: number;
    let b: number;
    let c: number;
    let d: number;
    let e: number;
    let f: number;

    // Allow full non-uniform stretching AND upside-down/horizontal flipping when the 2 points span both X and Y axes
    if (Math.abs(dpx) > 5 && Math.abs(dpy) > 5 && Math.abs(dX) > 1e-6 && Math.abs(dY) > 1e-6) {
      a = dX / dpx;
      b = 0;
      c = p1.utmEasting - a * p1.pixelX;
      d = 0;
      e = dY / dpy;
      f = p1.utmNorthing - e * p1.pixelY;
    } else {
      const sCos = (dX * dpx + dY * dyNorth) / dpSq;
      const sSin = (dY * dpx - dX * dyNorth) / dpSq;
      a = sCos;
      b = sSin;
      c = p1.utmEasting - (a * p1.pixelX + b * p1.pixelY);
      d = sSin;
      e = -sCos;
      f = p1.utmNorthing - (d * p1.pixelX + e * p1.pixelY);
    }

    const dLon = p2.lon - p1.lon;
    const dLat = p2.lat - p1.lat;
    let ga: number;
    let gb = 0;
    let gc: number;
    let gd = 0;
    let ge: number;
    let gf: number;

    if (Math.abs(dpx) > 5 && Math.abs(dpy) > 5 && Math.abs(dLon) > 1e-9 && Math.abs(dLat) > 1e-9) {
      ga = dLon / dpx;
      ge = dLat / dpy;
      gc = p1.lon - ga * p1.pixelX;
      gf = p1.lat - ge * p1.pixelY;
    } else {
      const gCos = (dLon * dpx + dLat * dyNorth) / dpSq;
      const gSin = (dLat * dpx - dLon * dyNorth) / dpSq;
      ga = gCos;
      gb = gSin;
      gc = p1.lon - (ga * p1.pixelX + gb * p1.pixelY);
      gd = gSin;
      ge = -gCos;
      gf = p1.lat - (gd * p1.pixelX + ge * p1.pixelY);
    }

    const scaleX = Math.sqrt(a * a + d * d);
    const scaleY = Math.sqrt(b * b + e * e);
    const avgScale = (scaleX + scaleY) / 2;
    const pixelsPerKm = avgScale > 0 ? Number((1000 / avgScale).toFixed(2)) : 314.82;
    const jacobian = a * e - b * d;

    return {
      a,
      b,
      c,
      d,
      e,
      f,
      residuals: [0, 0],
      rmse: 0,
      pixelsPerKm,
      pointCount: 2,
      geoAffine: { a: ga, b: gb, c: gc, d: gd, e: ge, f: gf },
      scaleX,
      scaleY,
      shearX: b,
      shearY: d,
      isNonUniform: Math.abs(scaleX - scaleY) > 1e-4 || Math.abs(b) > 1e-5 || Math.abs(d) > 1e-5,
      isFlippedX: a < 0,
      isFlippedY: e > 0,
      isInvertedOrientation: jacobian > 0,
      transformType: 'two_point',
      anchorPoints: enrichedPoints,
      anchorResiduals: [0, 0],
      anchorRmse: 0,
    };
  }

  let s_x = 0;
  let s_y = 0;
  let s_X = 0;
  let s_Y = 0;
  let s_Lon = 0;
  let s_Lat = 0;

  for (const pt of enrichedPoints) {
    s_x += pt.pixelX;
    s_y += pt.pixelY;
    s_X += pt.utmEasting;
    s_Y += pt.utmNorthing;
    s_Lon += pt.lon;
    s_Lat += pt.lat;
  }

  const meanPx = s_x / n;
  const meanPy = s_y / n;
  const meanX = s_X / n;
  const meanY = s_Y / n;
  const meanLon = s_Lon / n;
  const meanLat = s_Lat / n;

  let S_uu = 0;
  let S_vv = 0;
  let S_uv = 0;
  let S_uX = 0;
  let S_vX = 0;
  let S_uY = 0;
  let S_vY = 0;
  let S_uLon = 0;
  let S_vLon = 0;
  let S_uLat = 0;
  let S_vLat = 0;

  for (const pt of enrichedPoints) {
    const u = pt.pixelX - meanPx;
    const v = pt.pixelY - meanPy;
    const dX = pt.utmEasting - meanX;
    const dY = pt.utmNorthing - meanY;
    const dLon = pt.lon - meanLon;
    const dLat = pt.lat - meanLat;

    S_uu += u * u;
    S_vv += v * v;
    S_uv += u * v;
    S_uX += u * dX;
    S_vX += v * dX;
    S_uY += u * dY;
    S_vY += v * dY;
    S_uLon += u * dLon;
    S_vLon += v * dLon;
    S_uLat += u * dLat;
    S_vLat += v * dLat;
  }

  const det2x2 = S_uu * S_vv - S_uv * S_uv;

  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  let e = 0;
  let f = 0;

  let ga = 0;
  let gb = 0;
  let gc = 0;
  let gd = 0;
  let ge = 0;
  let gf = 0;

  // Only fall back when the pixel coordinates themselves are strictly collinear in 2D image space.
  // DO NOT reject negative `a`, positive `e` (upside-down flip), or positive Jacobian (mirroring/reflection)!
  const useCollinearFallback = Math.abs(det2x2) < 1e-8;

  if (!useCollinearFallback) {
    a = (S_vv * S_uX - S_uv * S_vX) / det2x2;
    b = (-S_uv * S_uX + S_uu * S_vX) / det2x2;
    c = meanX - a * meanPx - b * meanPy;

    d = (S_vv * S_uY - S_uv * S_vY) / det2x2;
    e = (-S_uv * S_uY + S_uu * S_vY) / det2x2;
    f = meanY - d * meanPx - e * meanPy;

    ga = (S_vv * S_uLon - S_uv * S_vLon) / det2x2;
    gb = (-S_uv * S_uLon + S_uu * S_vLon) / det2x2;
    gc = meanLon - ga * meanPx - gb * meanPy;

    gd = (S_vv * S_uLat - S_uv * S_vLat) / det2x2;
    ge = (-S_uv * S_uLat + S_uu * S_vLat) / det2x2;
    gf = meanLat - gd * meanPx - ge * meanPy;
  } else {
    const denom = S_uu + S_vv;
    const isoScale =
      denom > 1e-6
        ? Math.abs((S_uX - S_vY) / denom) || (nominalPixelsPerKm > 0 ? 1000 / nominalPixelsPerKm : 2.5)
        : nominalPixelsPerKm > 0
          ? 1000 / nominalPixelsPerKm
          : 2.5;

    a = S_uu > 10 && Math.abs(S_uX) > 1e-6 ? S_uX / S_uu : isoScale;
    e = S_vv > 10 && Math.abs(S_vY) > 1e-6 ? S_vY / S_vv : -isoScale;
    b = 0;
    d = 0;
    c = meanX - a * meanPx;
    f = meanY - e * meanPy;

    const degPerMeterLat = 1 / 110574;
    const degPerMeterLon = 1 / (111320 * Math.max(0.1, Math.cos((meanLat * Math.PI) / 180)));
    ga = S_uu > 10 && Math.abs(S_uLon) > 1e-9 ? S_uLon / S_uu : a * degPerMeterLon;
    ge = S_vv > 10 && Math.abs(S_vLat) > 1e-9 ? S_vLat / S_vv : e * degPerMeterLat;
    gb = 0;
    gd = 0;
    gc = meanLon - ga * meanPx;
    gf = meanLat - ge * meanPy;
  }

  const residuals: number[] = [];
  let sumSqErr = 0;

  for (const pt of enrichedPoints) {
    const estX = a * pt.pixelX + b * pt.pixelY + c;
    const estY = d * pt.pixelX + e * pt.pixelY + f;
    const errX = estX - pt.utmEasting;
    const errY = estY - pt.utmNorthing;
    const errDist = Math.sqrt(errX * errX + errY * errY);
    residuals.push(Number(errDist.toFixed(2)));
    sumSqErr += errDist * errDist;
  }

  const rmse = Number(Math.sqrt(sumSqErr / n).toFixed(2));
  const metersPerPixelX = Math.sqrt(a * a + d * d);
  const metersPerPixelY = Math.sqrt(b * b + e * e);
  const avgMetersPerPixel = (metersPerPixelX + metersPerPixelY) / 2;
  const pixelsPerKm = avgMetersPerPixel > 0 ? Number((1000 / avgMetersPerPixel).toFixed(2)) : 300;
  const jacobian = a * e - b * d;

  let projectiveUtm: ProjectiveHomography2D | undefined;
  let projectiveGeo: ProjectiveHomography2D | undefined;
  let tpsUtm: ThinPlateSpline2D | undefined;
  let tpsGeo: ThinPlateSpline2D | undefined;
  let tpsInvUtm: ThinPlateSpline2D | undefined;
  let tpsInvGeo: ThinPlateSpline2D | undefined;
  let transformType: AffineModel['transformType'] = 'affine';

  if (n >= 4 && !useCollinearFallback) {
    if (n === 4) {
      const pUtm = solveProjectiveHomography2D(
        enrichedPoints.map((p) => ({
          srcX: p.pixelX,
          srcY: p.pixelY,
          dstX: p.utmEasting,
          dstY: p.utmNorthing,
        }))
      );
      const pGeo = solveProjectiveHomography2D(
        enrichedPoints.map((p) => ({
          srcX: p.pixelX,
          srcY: p.pixelY,
          dstX: p.lon,
          dstY: p.lat,
        }))
      );
      if (pUtm) projectiveUtm = pUtm;
      if (pGeo) projectiveGeo = pGeo;
      transformType = pUtm?.isValid ? 'projective' : 'tps_rubber_sheet';
    } else {
      transformType = 'tps_rubber_sheet';
    }

    const solvedTpsUtm = solveThinPlateSpline2D(
      enrichedPoints.map((p) => ({
        srcX: p.pixelX,
        srcY: p.pixelY,
        dstX: p.utmEasting,
        dstY: p.utmNorthing,
      }))
    );
    const solvedTpsGeo = solveThinPlateSpline2D(
      enrichedPoints.map((p) => ({
        srcX: p.pixelX,
        srcY: p.pixelY,
        dstX: p.lon,
        dstY: p.lat,
      }))
    );
    const solvedTpsInvUtm = solveThinPlateSpline2D(
      enrichedPoints.map((p) => ({
        srcX: p.utmEasting,
        srcY: p.utmNorthing,
        dstX: p.pixelX,
        dstY: p.pixelY,
      }))
    );
    const solvedTpsInvGeo = solveThinPlateSpline2D(
      enrichedPoints.map((p) => ({
        srcX: p.lon,
        srcY: p.lat,
        dstX: p.pixelX,
        dstY: p.pixelY,
      }))
    );

    if (solvedTpsUtm) tpsUtm = solvedTpsUtm;
    if (solvedTpsGeo) tpsGeo = solvedTpsGeo;
    if (solvedTpsInvUtm) tpsInvUtm = solvedTpsInvUtm;
    if (solvedTpsInvGeo) tpsInvGeo = solvedTpsInvGeo;
  }

  return {
    a,
    b,
    c,
    d,
    e,
    f,
    residuals,
    rmse,
    pixelsPerKm,
    pointCount: n,
    geoAffine: { a: ga, b: gb, c: gc, d: gd, e: ge, f: gf },
    scaleX: metersPerPixelX,
    scaleY: metersPerPixelY,
    shearX: b,
    shearY: d,
    isNonUniform:
      Math.abs(metersPerPixelX - metersPerPixelY) > 1e-4 ||
      Math.abs(b) > 1e-5 ||
      Math.abs(d) > 1e-5 ||
      transformType === 'projective' ||
      transformType === 'tps_rubber_sheet',
    isFlippedX: a < 0,
    isFlippedY: e > 0,
    isInvertedOrientation: jacobian > 0,
    transformType,
    anchorPoints: enrichedPoints,
    anchorResiduals: enrichedPoints.map(() => 0),
    anchorRmse: 0,
    projectiveUtm,
    projectiveGeo,
    tpsUtm,
    tpsGeo,
    tpsInvUtm,
    tpsInvGeo,
  };
}

/**
 * Generates standard GIS World File content (.tfw, .pgw, .jgw)
 * Format (6 lines):
 * Line 1: A (pixel size in X direction)
 * Line 2: D (rotation term)
 * Line 3: B (rotation term)
 * Line 4: E (pixel size in Y direction, negative)
 * Line 5: C (X coordinate of center of upper left pixel)
 * Line 6: F (Y coordinate of center of upper left pixel)
 */
export function generateWorldFileContent(affine: AffineModel): string {
  return [
    affine.a.toFixed(8),
    affine.d.toFixed(8),
    affine.b.toFixed(8),
    affine.e.toFixed(8),
    affine.c.toFixed(4),
    affine.f.toFixed(4),
  ].join('\n');
}

// ==========================================
// 4. A4 MAP CROPPING & PRINT CALCULATIONS
// ==========================================

export type PrintPaperSize = 'A4' | 'A3';

export interface A4PrintCoverage {
  paperSize: PrintPaperSize;
  scaleRatio: number;
  scaleLabel: string;
  orientation: 'landscape' | 'portrait';
  paperWidthMm: number;
  paperHeightMm: number;
  mapWidthMm: number;
  mapHeightMm: number;
  groundWidthMeters: number;
  groundHeightMeters: number;
  centerUtm: [number, number];
  boundsUtm: {
    minE: number;
    maxE: number;
    minN: number;
    maxN: number;
  };
  gridLinesUtmE: number[];
  gridLinesUtmN: number[];
  karvakGridSizeMm: number; // Exactly 40mm at 1:25.000 (1km = 4cm on paper)
  barScaleStepsMeters: number[];
}

/**
 * Calculates real-world ground coverage and neatline grid coordinates
 * for printing on standard ISO A4 (210 x 297 mm) or ISO A3 (297 x 420 mm) paper
 * at chosen scale (default 1:25.000).
 * Uses the exact neatline box dimensions from calculateHighDpiPrintDimensions so that
 * horizontal and vertical scales are 100% isotropic (1 mm on paper = 25 m on ground in both axes).
 */
export function calculateA4PrintCoverage(
  centerUtm: [number, number],
  scaleRatio: number = 25000,
  orientation: 'landscape' | 'portrait' = 'landscape',
  snapTo1kmGrid: boolean = true,
  paperSize: PrintPaperSize = 'A4'
): A4PrintCoverage {
  const isLand = orientation === 'landscape';
  const isA3 = paperSize === 'A3';
  const paperWidthMm = isA3 ? (isLand ? 420 : 297) : isLand ? 297 : 210;
  const paperHeightMm = isA3 ? (isLand ? 297 : 420) : isLand ? 210 : 297;

  // Exact logical neatline frame matching drawPrintPreview & calculateHighDpiPrintDimensions:
  // A4 Base canvas: 1754x1240 (landscape) or 1240x1754 (portrait)
  // A3 Base canvas: 2480x1754 (landscape) or 1754x2480 (portrait)
  const baseWidthPx = isA3 ? (isLand ? 2480 : 1754) : isLand ? 1754 : 1240;
  const baseHeightPx = isA3 ? (isLand ? 1754 : 2480) : isLand ? 1240 : 1754;
  const outerMarginPx = 38;
  const collarSizePx = 36;
  const headerHeight = 62;
  const footerHeight = isLand ? 168 : 178;

  const mapLeft = outerMarginPx + collarSizePx; // 74
  const mapTop = outerMarginPx + headerHeight + 6 + collarSizePx; // 142
  const mapWidthPx = baseWidthPx - 2 * mapLeft;
  const mapHeightPx = baseHeightPx - mapTop - outerMarginPx - footerHeight - collarSizePx;

  const mapWidthMm = Number(((mapWidthPx / baseWidthPx) * paperWidthMm).toFixed(4));
  const mapHeightMm = Number(((mapHeightPx / baseHeightPx) * paperHeightMm).toFixed(4));

  // Real ground meters covered by the map body:
  // mm * (scaleRatio / 1000) = meters
  const groundWidthMeters = Number((mapWidthMm * (scaleRatio / 1000)).toFixed(3));
  const groundHeightMeters = Number((mapHeightMm * (scaleRatio / 1000)).toFixed(3));

  let cE = centerUtm[0];
  let cN = centerUtm[1];

  // Dynamically calculate grid interval based on print scale ratio
  const gridStepMeters =
    scaleRatio <= 10000
      ? 500
      : scaleRatio <= 35000
      ? 1000
      : scaleRatio <= 75000
      ? 2000
      : scaleRatio <= 150000
      ? 5000
      : scaleRatio <= 350000
      ? 10000
      : scaleRatio <= 1000000
      ? 50000
      : scaleRatio <= 3000000
      ? 100000
      : 250000;

  if (snapTo1kmGrid) {
    // Snap center so that grid lines land symmetrically on neatlines
    const halfStep = gridStepMeters / 2;
    cE = Math.round(cE / halfStep) * halfStep;
    cN = Math.round(cN / halfStep) * halfStep;
  }

  const halfW = groundWidthMeters / 2;
  const halfH = groundHeightMeters / 2;

  const minE = cE - halfW;
  const maxE = cE + halfW;
  const minN = cN - halfH;
  const maxN = cN + halfH;

  // Generate UTM grid line coordinates inside the neatline
  const gridLinesUtmE: number[] = [];
  const startE = Math.ceil(minE / gridStepMeters) * gridStepMeters;
  for (let e = startE; e <= maxE; e += gridStepMeters) {
    gridLinesUtmE.push(e);
  }

  const gridLinesUtmN: number[] = [];
  const startN = Math.ceil(minN / gridStepMeters) * gridStepMeters;
  for (let n = startN; n <= maxN; n += gridStepMeters) {
    gridLinesUtmN.push(n);
  }

  // Grid size on paper (mm)
  const karvakGridSizeMm = (gridStepMeters / scaleRatio) * 1000;

  // Bar scale segments: e.g. 0 - 500m - 1000m - 2000m or scaled for regional views
  const barScaleStepsMeters =
    scaleRatio <= 10000
      ? [0, 250, 500, 1000]
      : scaleRatio <= 25000
      ? [0, 500, 1000, 2000]
      : scaleRatio <= 50000
      ? [0, 1000, 2000, 4000]
      : scaleRatio <= 100000
      ? [0, 2000, 5000, 10000]
      : scaleRatio <= 250000
      ? [0, 5000, 10000, 20000]
      : [0, 25000, 50000, 100000];

  return {
    paperSize,
    scaleRatio,
    scaleLabel: `1:${scaleRatio.toLocaleString()}`,
    orientation,
    paperWidthMm,
    paperHeightMm,
    mapWidthMm,
    mapHeightMm,
    groundWidthMeters,
    groundHeightMeters,
    centerUtm: [cE, cN],
    boundsUtm: { minE, maxE, minN, maxN },
    gridLinesUtmE,
    gridLinesUtmN,
    karvakGridSizeMm,
    barScaleStepsMeters,
  };
}

/**
 * Automatic Geodetic Grid Convergence (Konvergensi Grid γ) & Declination Diagram Info
 */
export interface GridConvergenceInfo {
  /** Signed Grid Convergence angle γ in degrees (Negative = West of True North, Positive = East of True North) */
  convergenceDeg: number;
  /** Absolute value of γ in degrees */
  convergenceAbsDeg: number;
  /** Rounded 1-decimal absolute value of γ in degrees for diagram callouts (e.g. 0.2) */
  convergenceRounded1DecDeg: number;
  /** Formatted DMS string of γ (e.g. "0° 12' 30.4\" W (Barat)") */
  convergenceDms: string;
  /** Compact DMS string for map collar diagrams (e.g. "0° 12' 30\" B" or "-0° 12' 30\"") */
  convergenceCompactDms: string;
  /** Convergence in NATO mils (6400 mils = 360°) */
  convergenceMils: number;
  /** Direction of Grid North relative to True North ('W' = Barat, 'E' = Timur) */
  direction: 'W' | 'E';
  /** Indonesian label for direction ("Barat (W)" or "Timur (E)") */
  directionLabelId: string;
  /** UTM Zone number (1..60) */
  utmZone: number;
  /** Hemisphere ('N' | 'S') */
  hemisphere: 'N' | 'S';
  /** Central Meridian λ0 of the UTM zone in degrees */
  centralMeridianDeg: number;
  /** Longitude offset Δλ = λ - λ0 from Central Meridian in degrees */
  deltaLonDeg: number;
  /** Magnetic Declination δ in degrees (Positive = East, Negative = West) */
  magneticDeclinationDeg: number;
  /** Rounded 1-decimal absolute Magnetic Declination in degrees for diagram callouts (e.g. 0.8) */
  magneticDeclinationRounded1DecDeg: number;
  /** Formatted Magnetic Declination DMS (e.g. "0° 47' 00\" E") */
  magneticDeclinationDms: string;
  /** Magnetic Declination in NATO mils */
  magneticDeclinationMils: number;
  /** Grid-Magnetic (G-M) Angle = δ - γ (angle from Grid North UP/GN to Magnetic North UM/MN) in degrees */
  gmAngleDeg: number;
  /** Absolute value of G-M Angle in degrees */
  gmAngleAbsDeg: number;
  /** Rounded 1-decimal absolute G-M Angle in degrees for diagram callouts (e.g. 1.0) */
  gmAngleRounded1DecDeg: number;
  /** Formatted G-M Angle in DMS (e.g. "0° 59' 30\" E") */
  gmAngleDms: string;
  /** G-M Angle in NATO mils */
  gmAngleMils: number;
  /** Sample target bearing measured relative to Grid North (GN / UP), e.g. 70.0° */
  sampleTargetGridAzimuthDeg: number;
  /** Sample target bearing measured relative to Magnetic North (MN / UM), e.g. 69.0° */
  sampleTargetMagneticAzimuthDeg: number;
  /** Formatted coordinate header for Declination Reference Card, e.g. "S 7.7°  E 112.6°" */
  gmaCardHeaderLocation: string;
  /** Relation phrase in Indonesian for GMA diagram ("lebih besar 1.0°" or "lebih kecil 1.0°") */
  gmaRelationPhraseId: string;
  /** Rule for converting Magnetic (Compass MN) to Grid (Map GN) azimuth */
  compassToGridRule: string;
  /** Rule for converting Grid (Map GN) to Magnetic (Compass MN) azimuth */
  gridToCompassRule: string;
  /** Summary title in Indonesian */
  summaryTitle: string;
  /** Detailed cartographic/tactical explanation in Indonesian */
  explanation: string;
  /** Practical compass <-> grid azimuth conversion formula */
  conversionFormula: string;
}

/**
 * Format an unsigned angle in degrees into `D° M' S"`
 */
export function formatAngleDms(absDeg: number, precisionSec: number = 1): string {
  const safe = Math.max(0, Math.abs(absDeg));
  let deg = Math.floor(safe);
  const minFloat = (safe - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = Number(((minFloat - min) * 60).toFixed(precisionSec));
  if (sec >= 60) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  const secStr = precisionSec === 0 ? String(Math.round(sec)).padStart(2, '0') : sec.toFixed(precisionSec);
  return `${deg}° ${String(min).padStart(2, '0')}' ${secStr}"`;
}

/**
 * Automatically calculates exact Transverse Mercator / UTM Grid Convergence (γ)
 * at any geodetic coordinate (lat, lon):
 *   γ = arctan(tan(λ - λ0) * sin(φ)) + higher-order ellipsoidal term
 *
 * Also computes the Grid-Magnetic Angle (GMA / Sudut Peta-Magnetik) and provides
 * structured Declination Reference Card parameters (TN, GN, MN, GMA, Target bearing example).
 */
export function calculateGridConvergence(
  lat: number,
  lon: number,
  overrideUtmZone?: number,
  magneticDeclinationDeg: number = 0.7833 // Default ~0° 47' E (WMM Indonesia / Jawa Timur)
): GridConvergenceInfo {
  const utmZone =
    overrideUtmZone && overrideUtmZone >= 1 && overrideUtmZone <= 60
      ? overrideUtmZone
      : Math.max(1, Math.min(60, Math.floor((lon + 180) / 6) + 1));

  const hemisphere: 'N' | 'S' = lat < 0 ? 'S' : 'N';
  const centralMeridianDeg = (utmZone - 1) * 6 - 180 + 3;
  const deltaLonDeg = lon - centralMeridianDeg;

  const phi = (lat * Math.PI) / 180;
  const dLambda = (deltaLonDeg * Math.PI) / 180;

  // WGS84 / GRS80 second eccentricity squared e'^2
  const e2 = 0.00669437999014;
  const ep2 = e2 / (1 - e2);
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const eta2 = ep2 * cosPhi * cosPhi;

  // Spherical exact term + ellipsoidal cubic correction
  const primaryRad = Math.atan(Math.tan(dLambda) * sinPhi);
  const cubicCorrectionRad =
    ((dLambda * dLambda * dLambda) / 3) *
    sinPhi *
    cosPhi *
    cosPhi *
    (1 + 3 * eta2 + 2 * eta2 * eta2);

  const gammaRad = primaryRad + cubicCorrectionRad;
  const convergenceDeg = Number(((gammaRad * 180) / Math.PI).toFixed(6));
  const convergenceAbsDeg = Math.abs(convergenceDeg);
  const convergenceRounded1DecDeg = Number(convergenceAbsDeg.toFixed(1));

  const direction: 'W' | 'E' = convergenceDeg < 0 ? 'W' : 'E';
  const directionLabelId = direction === 'W' ? 'Barat (W)' : 'Timur (E)';
  const dirShortId = direction === 'W' ? 'B' : 'T';

  const dmsCore = formatAngleDms(convergenceAbsDeg, 1);
  const dmsCompactCore = formatAngleDms(convergenceAbsDeg, 0);
  const signPrefix = convergenceDeg < 0 ? '-' : '+';

  const convergenceDms = `${signPrefix}${dmsCore} (${directionLabelId})`;
  const convergenceCompactDms = `${dmsCompactCore} ${dirShortId} (${convergenceDeg >= 0 ? '+' : ''}${convergenceDeg.toFixed(2)}°)`;

  // NATO mils: 6400 mils = 360 deg
  const convergenceMils = Number(((convergenceAbsDeg / 360) * 6400).toFixed(1));

  // Magnetic Declination (δ) & Grid-Magnetic Angle (GMA = δ - γ)
  const magAbs = Math.abs(magneticDeclinationDeg);
  const magneticDeclinationRounded1DecDeg = Number(magAbs.toFixed(1));
  const magDir: 'E' | 'W' = magneticDeclinationDeg >= 0 ? 'E' : 'W';
  const magneticDeclinationDms = `${formatAngleDms(magAbs, 0)} ${magDir === 'E' ? 'T (E)' : 'B (W)'}`;
  const magneticDeclinationMils = Number(((magAbs / 360) * 6400).toFixed(1));

  // GMA (Grid-Magnetic Angle): angle from Grid North (GN / UP) to Magnetic North (MN / UM)
  const gmAngleDeg = Number((magneticDeclinationDeg - convergenceDeg).toFixed(6));
  const gmAngleAbsDeg = Math.abs(gmAngleDeg);
  const gmAngleRounded1DecDeg = Number(gmAngleAbsDeg.toFixed(1));
  const gmDir: 'E' | 'W' = gmAngleDeg >= 0 ? 'E' : 'W';
  const gmAngleDms = `${formatAngleDms(gmAngleAbsDeg, 0)} ${gmDir === 'E' ? 'Timur (E)' : 'Barat (W)'}`;
  const gmAngleMils = Number(((gmAngleAbsDeg / 360) * 6400).toFixed(1));

  // Sample Target (Tgt) bearing matching MapTools Declination Reference Card (70.0° relative to GN)
  const sampleTargetGridAzimuthDeg = 70.0;
  const signedGma1Dec = gmAngleDeg >= 0 ? gmAngleRounded1DecDeg : -gmAngleRounded1DecDeg;
  const sampleTargetMagneticAzimuthDeg = Number(
    (sampleTargetGridAzimuthDeg - signedGma1Dec).toFixed(1)
  );

  const latHemiChar = lat < 0 ? 'S' : 'N';
  const lonHemiChar = lon < 0 ? 'W' : 'E';
  const gmaCardHeaderLocation = `${latHemiChar} ${Math.abs(lat).toFixed(1)}°  ${lonHemiChar} ${Math.abs(lon).toFixed(1)}°`;

  const gmaRelationPhraseId =
    gmAngleDeg >= 0
      ? `lebih besar ${gmAngleRounded1DecDeg.toFixed(1)}°`
      : `lebih kecil ${gmAngleRounded1DecDeg.toFixed(1)}°`;

  const compassToGridRule =
    gmAngleDeg >= 0
      ? `Kompas (MN) → Peta (GN): Azimut GN = Azimut MN + ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)} / ${gmAngleMils} mil)`
      : `Kompas (MN) → Peta (GN): Azimut GN = Azimut MN - ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)} / ${gmAngleMils} mil)`;

  const gridToCompassRule =
    gmAngleDeg >= 0
      ? `Peta (GN) → Kompas (MN): Azimut MN = Azimut GN - ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)} / ${gmAngleMils} mil)`
      : `Peta (GN) → Kompas (MN): Azimut MN = Azimut GN + ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)} / ${gmAngleMils} mil)`;

  const summaryTitle = `Konvergensi Grid (γ): ${signPrefix}${dmsCompactCore} (${convergenceAbsDeg.toFixed(2)}° ${directionLabelId} / ${convergenceMils} mil)`;

  const meridianPosText =
    deltaLonDeg >= 0
      ? `${Math.abs(deltaLonDeg).toFixed(2)}° di sebelah Timur Meridian Tengah (${centralMeridianDeg}° BT)`
      : `${Math.abs(deltaLonDeg).toFixed(2)}° di sebelah Barat Meridian Tengah (${centralMeridianDeg}° BT)`;

  const explanation = `Titik berada pada Zona UTM ${utmZone}${hemisphere} (${meridianPosText}). Garis Utara Peta (GN / UP) menyimpang sebesar ${dmsCore} (${convergenceRounded1DecDeg.toFixed(1)}° atau ${convergenceMils} mil) ke arah ${directionLabelId} terhadap Utara Sebenarnya (TN / US). Deklinasi Magnetik (δ) ke Utara Kompas (MN / UM) adalah ${magneticDeclinationDms} (${magneticDeclinationRounded1DecDeg.toFixed(1)}°). Maka Sudut Peta–Magnetik (GMA = δ - γ) adalah ${gmAngleDms} (${gmAngleRounded1DecDeg.toFixed(1)}° / ${gmAngleMils} mil).`;

  const conversionFormula =
    gmAngleDeg >= 0
      ? `Azimut Peta (GN/UP) = Azimut Kompas (MN/UM) + ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)})`
      : `Azimut Peta (GN/UP) = Azimut Kompas (MN/UM) - ${gmAngleRounded1DecDeg.toFixed(1)}° (${formatAngleDms(gmAngleAbsDeg, 0)})`;

  return {
    convergenceDeg,
    convergenceAbsDeg,
    convergenceRounded1DecDeg,
    convergenceDms,
    convergenceCompactDms,
    convergenceMils,
    direction,
    directionLabelId,
    utmZone,
    hemisphere,
    centralMeridianDeg,
    deltaLonDeg: Number(deltaLonDeg.toFixed(5)),
    magneticDeclinationDeg,
    magneticDeclinationRounded1DecDeg,
    magneticDeclinationDms,
    magneticDeclinationMils,
    gmAngleDeg,
    gmAngleAbsDeg,
    gmAngleRounded1DecDeg,
    gmAngleDms,
    gmAngleMils,
    sampleTargetGridAzimuthDeg,
    sampleTargetMagneticAzimuthDeg,
    gmaCardHeaderLocation,
    gmaRelationPhraseId,
    compassToGridRule,
    gridToCompassRule,
    summaryTitle,
    explanation,
    conversionFormula,
  };
}

// ============================================================================
// 5. HIGH-RESOLUTION UNCOMPRESSED A4 GEOPDF & GEOTIFF CALIBRATION UTILITIES
// ============================================================================

export const MM_TO_PT = 72 / 25.4;

export interface HighDpiPrintDimensions {
  paperSize: PrintPaperSize;
  dpi: number;
  dpiScale: number;
  baseWidthPx: number;
  baseHeightPx: number;
  widthPx: number;
  heightPx: number;
  pageWidthPt: number;
  pageHeightPt: number;
  paperWidthMm: number;
  paperHeightMm: number;
  mapFrameLogical: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  mapFrameMm: {
    mapX: number;
    mapY: number;
    mapW: number;
    mapH: number;
  };
  mapFramePdfBBox: [number, number, number, number];
}

/**
 * Computes exact pixel dimensions, scale factor, and PDF point BBox for High-DPI A4 or A3 Print / GeoPDF export.
 * Base cartographic layout uses 150 DPI logical units:
 * - A4: 1754x1240 (landscape) / 1240x1754 (portrait) -> 300 DPI: 3508x2480, 450 DPI: 5262x3720, 600 DPI: 7016x4960
 * - A3: 2480x1754 (landscape) / 1754x2480 (portrait) -> 300 DPI: 4960x3508, 450 DPI: 7440x5262, 600 DPI: 9920x7016
 */
export function calculateHighDpiPrintDimensions(
  orientation: 'landscape' | 'portrait' = 'landscape',
  dpi: number = 150,
  paperSize: PrintPaperSize = 'A4'
): HighDpiPrintDimensions {
  const safeDpi = Math.max(75, Math.min(600, Math.round(dpi)));
  const dpiScale = safeDpi / 150;
  const isLand = orientation === 'landscape';
  const isA3 = paperSize === 'A3';

  const baseWidthPx = isA3 ? (isLand ? 2480 : 1754) : isLand ? 1754 : 1240;
  const baseHeightPx = isA3 ? (isLand ? 1754 : 2480) : isLand ? 1240 : 1754;

  // Standard ISO A4 (297x210 mm) & ISO A3 (420x297 mm) converted with exact MM_TO_PT = 72 / 25.4
  const paperWidthMm = isA3 ? (isLand ? 420 : 297) : isLand ? 297 : 210;
  const paperHeightMm = isA3 ? (isLand ? 297 : 420) : isLand ? 210 : 297;
  const pageWidthPt = Number((paperWidthMm * MM_TO_PT).toFixed(3));
  const pageHeightPt = Number((paperHeightMm * MM_TO_PT).toFixed(3));

  // Absolute physical pixel calculation based on target DPI (e.g. ~2339x1654 px for A4 200 DPI, 1754x1240 px for 150 DPI)
  const widthPx = Math.round(baseWidthPx * dpiScale);
  const heightPx = Math.round(baseHeightPx * dpiScale);

  // Logical inner map viewport geometry matching drawPrintPreview in MapCropPrintModal.tsx
  // (strictly the inner map canvas rectangle, excluding border stroke padding and exterior collar margins)
  const outerMarginPx = 38;
  const collarSizePx = 36;
  const headerHeight = 62;
  const footerHeight = isLand ? 168 : 178;

  const mapLeft = outerMarginPx + collarSizePx; // 74
  const mapTop = outerMarginPx + headerHeight + 6 + collarSizePx; // 142
  const mapWidth = baseWidthPx - 2 * (outerMarginPx + collarSizePx);
  const mapHeight = baseHeightPx - mapTop - outerMarginPx - footerHeight - collarSizePx;

  // Exact inner map rectangle (mapX, mapY, mapW, mapH) in millimeters on the page
  const mapX = (mapLeft / baseWidthPx) * paperWidthMm;
  const mapY = (mapTop / baseHeightPx) * paperHeightMm;
  const mapW = (mapWidth / baseWidthPx) * paperWidthMm;
  const mapH = (mapHeight / baseHeightPx) * paperHeightMm;

  // Exact ISO 32000-1 /BBox [llx lly urx ury] in bottom-up PDF points using MM_TO_PT = 72 / 25.4:
  //   llx = mapX * MM_TO_PT
  //   lly = (pageHeightMm - (mapY + mapH)) * MM_TO_PT
  //   urx = (mapX + mapW) * MM_TO_PT
  //   ury = (pageHeightMm - mapY) * MM_TO_PT
  const llx = Number((mapX * MM_TO_PT).toFixed(4));
  const lly = Number(((paperHeightMm - (mapY + mapH)) * MM_TO_PT).toFixed(4));
  const urx = Number(((mapX + mapW) * MM_TO_PT).toFixed(4));
  const ury = Number(((paperHeightMm - mapY) * MM_TO_PT).toFixed(4));

  return {
    paperSize,
    dpi: safeDpi,
    dpiScale,
    baseWidthPx,
    baseHeightPx,
    widthPx,
    heightPx,
    pageWidthPt,
    pageHeightPt,
    paperWidthMm,
    paperHeightMm,
    mapFrameLogical: {
      left: mapLeft,
      top: mapTop,
      width: mapWidth,
      height: mapHeight,
    },
    mapFrameMm: {
      mapX,
      mapY,
      mapW,
      mapH,
    },
    mapFramePdfBBox: [llx, lly, urx, ury],
  };
}

export interface DynamicZoomForcingResult {
  naturalBoundsZoom: number;
  naturalBoundsZoomFloor: number;
  forcedZoom: number;
  multiplier: number;
  targetWidthPx: number;
  targetHeightPx: number;
  supersampledWidthPx: number;
  supersampledHeightPx: number;
  supersampledMapFrameWidthPx: number;
  supersampledMapFrameHeightPx: number;
  supersampledBoundsZoom: number;
}

/**
 * Calculates the Web Mercator zoom level required to fit a given UTM bounding box
 * into container pixel dimensions (map.getBoundsZoom).
 */
export function calculateBoundsZoom(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  containerWidthPx: number,
  containerHeightPx: number,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84'
): number {
  const ulLL = utmToLatLon(boundsUtm.minE, boundsUtm.maxN, zone, isSouthHemi, datum);
  const lrLL = utmToLatLon(boundsUtm.maxE, boundsUtm.minN, zone, isSouthHemi, datum);
  const northLat = Math.max(ulLL.lat, lrLL.lat);
  const southLat = Math.min(ulLL.lat, lrLL.lat);
  const westLon = Math.min(ulLL.lon, lrLL.lon);
  const eastLon = Math.max(ulLL.lon, lrLL.lon);

  const dNormX = Math.max(1e-9, Math.abs(lonToMercatorNormX(eastLon) - lonToMercatorNormX(westLon)));
  const dNormY = Math.max(1e-9, Math.abs(latToMercatorNormY(southLat) - latToMercatorNormY(northLat)));

  const safeW = Math.max(10, containerWidthPx);
  const safeH = Math.max(10, containerHeightPx);

  const zoomX = Math.log2(safeW / (256 * dNormX));
  const zoomY = Math.log2(safeH / (256 * dNormY));
  return Math.min(zoomX, zoomY);
}

/**
 * Dynamic Zoom Forcing Calculator:
 * Determines if the natural getBoundsZoom on the target print container is below minForcedZoom (15).
 * If so, calculates the proportional multiplier required so that the enlarged container
 * reaches at least Level Zoom 15, and provides supersampled dimensions.
 */
export function calculateDynamicZoomForcing(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  printDims: HighDpiPrintDimensions,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84',
  minForcedZoom: number = 15
): DynamicZoomForcingResult {
  const targetMapW = Math.round(printDims.mapFrameLogical.width * printDims.dpiScale);
  const targetMapH = Math.round(printDims.mapFrameLogical.height * printDims.dpiScale);

  const naturalZoom = calculateBoundsZoom(boundsUtm, targetMapW, targetMapH, zone, isSouthHemi, datum);
  const naturalZoomFloor = Math.floor(naturalZoom);

  let multiplier = 1.0;
  let forcedZoom = Math.max(minForcedZoom, Math.round(naturalZoom));

  if (naturalZoom < minForcedZoom) {
    forcedZoom = minForcedZoom;
    const ulLL = utmToLatLon(boundsUtm.minE, boundsUtm.maxN, zone, isSouthHemi, datum);
    const lrLL = utmToLatLon(boundsUtm.maxE, boundsUtm.minN, zone, isSouthHemi, datum);
    const northLat = Math.max(ulLL.lat, lrLL.lat);
    const southLat = Math.min(ulLL.lat, lrLL.lat);
    const westLon = Math.min(ulLL.lon, lrLL.lon);
    const eastLon = Math.max(ulLL.lon, lrLL.lon);

    const dNormX = Math.max(1e-9, Math.abs(lonToMercatorNormX(eastLon) - lonToMercatorNormX(westLon)));
    const dNormY = Math.max(1e-9, Math.abs(latToMercatorNormY(southLat) - latToMercatorNormY(northLat)));

    // Container size required for minForcedZoom:
    const reqW = 256 * Math.pow(2, minForcedZoom) * dNormX;
    const reqH = 256 * Math.pow(2, minForcedZoom) * dNormY;

    const multX = reqW / targetMapW;
    const multY = reqH / targetMapH;
    multiplier = Math.max(1.0, multX, multY);
  }

  // Safety cap to prevent extreme GPU / canvas memory exhaustion (limit max canvas dimension to <= 8192px)
  const maxAllowedMultiplier = Math.max(1.0, 8192 / Math.max(printDims.widthPx, printDims.heightPx));
  multiplier = Number(Math.min(maxAllowedMultiplier, multiplier).toFixed(4));

  const supersampledWidthPx = Math.round(printDims.widthPx * multiplier);
  const supersampledHeightPx = Math.round(printDims.heightPx * multiplier);
  const supersampledMapFrameWidthPx = Math.round(targetMapW * multiplier);
  const supersampledMapFrameHeightPx = Math.round(targetMapH * multiplier);

  const supersampledBoundsZoom = calculateBoundsZoom(
    boundsUtm,
    supersampledMapFrameWidthPx,
    supersampledMapFrameHeightPx,
    zone,
    isSouthHemi,
    datum
  );

  return {
    naturalBoundsZoom: Number(naturalZoom.toFixed(2)),
    naturalBoundsZoomFloor: naturalZoomFloor,
    forcedZoom,
    multiplier,
    targetWidthPx: printDims.widthPx,
    targetHeightPx: printDims.heightPx,
    supersampledWidthPx,
    supersampledHeightPx,
    supersampledMapFrameWidthPx,
    supersampledMapFrameHeightPx,
    supersampledBoundsZoom: Number(supersampledBoundsZoom.toFixed(2)),
  };
}

export interface PrintCanvasGeodeticBounds {
  north: number;
  south: number;
  east: number;
  west: number;
  leafletBounds: [[number, number], [number, number]];
  corners: {
    sw: { lat: number; lon: number };
    nw: { lat: number; lon: number };
    ne: { lat: number; lon: number };
    se: { lat: number; lon: number };
  };
  gpts: [number, number, number, number, number, number, number, number];
  lpts: [number, number, number, number, number, number, number, number];
  mercatorNorm: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    spanX: number;
    spanY: number;
  };
}

/**
 * Single Source of Truth for the cropped map canvas bounds (`LatLngBounds`),
 * Web Mercator normalized extents (used to stitch basemap tiles and position blue DMS graticule lines),
 * and the 4 corners `[SW, NW, NE, SE]` written to ISO 32000-1 `/GPTS` paired with `/LPTS [0 0 0 1 1 1 1 0]`.
 */
export function resolvePrintCanvasGeodeticBounds(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84',
  projectionMode: 'EPSG:3857' | 'UTM' = 'EPSG:3857',
  overrideBounds?: { north: number; south: number; east: number; west: number }
): PrintCanvasGeodeticBounds {
  const minE = Math.min(boundsUtm.minE, boundsUtm.maxE);
  const maxE = Math.max(boundsUtm.minE, boundsUtm.maxE);
  const minN = Math.min(boundsUtm.minN, boundsUtm.maxN);
  const maxN = Math.max(boundsUtm.minN, boundsUtm.maxN);

  const ll = utmToLatLon(minE, minN, zone, isSouthHemi, datum);
  const ul = utmToLatLon(minE, maxN, zone, isSouthHemi, datum);
  const ur = utmToLatLon(maxE, maxN, zone, isSouthHemi, datum);
  const lr = utmToLatLon(maxE, minN, zone, isSouthHemi, datum);

  let north: number;
  let south: number;
  let west: number;
  let east: number;

  if (overrideBounds) {
    north = Math.max(overrideBounds.north, overrideBounds.south);
    south = Math.min(overrideBounds.north, overrideBounds.south);
    west = Math.min(overrideBounds.west, overrideBounds.east);
    east = Math.max(overrideBounds.west, overrideBounds.east);
  } else if (projectionMode === 'EPSG:3857') {
    // Derive exact centered Web Mercator (EPSG:3857) bounds directly from the map center & ground dimensions:
    // - Centered at exact (cE, cN) -> (centerLat, centerLon)
    // - Strictly isotropic Mercator spanX / spanY === groundW / groundH === neatW_mm / neatH_mm
    //   so both A4 and A3 tiles, /GPTS, and grids never suffer diagonal [ul, lr] skew or ellipsoid/sphere aspect stretch.
    const cE = (minE + maxE) / 2;
    const cN = (minN + maxN) / 2;
    const groundW = Math.max(1e-3, maxE - minE);
    const groundH = Math.max(1e-3, maxN - minN);
    const centerLL = utmToLatLon(cE, cN, zone, isSouthHemi, datum);
    const EARTH_CIRC_M = 2 * Math.PI * 6378137;
    const cosLat = Math.max(1e-6, Math.cos((centerLL.lat * Math.PI) / 180));
    const spanX = groundW / (EARTH_CIRC_M * cosLat);
    const spanY = groundH / (EARTH_CIRC_M * cosLat);
    const cX = lonToMercatorNormX(centerLL.lon);
    const cY = latToMercatorNormY(centerLL.lat);
    const mercMinX = cX - spanX / 2;
    const mercMaxX = cX + spanX / 2;
    const mercMinY = Math.max(1e-9, cY - spanY / 2);
    const mercMaxY = Math.min(1 - 1e-9, cY + spanY / 2);

    north = mercatorNormYToLat(mercMinY);
    south = mercatorNormYToLat(mercMaxY);
    west = mercMinX * 360 - 180;
    east = mercMaxX * 360 - 180;
  } else {
    north = Math.max(ul.lat, ur.lat);
    south = Math.min(ll.lat, lr.lat);
    west = Math.min(ul.lon, ll.lon);
    east = Math.max(ur.lon, lr.lon);
  }

  const sw = projectionMode === 'UTM' ? ll : { lat: south, lon: west };
  const nw = projectionMode === 'UTM' ? ul : { lat: north, lon: west };
  const ne = projectionMode === 'UTM' ? ur : { lat: north, lon: east };
  const se = projectionMode === 'UTM' ? lr : { lat: south, lon: east };

  // Standard ISO 32000-1 Geographic order matching /LPTS [0 0 0 1 1 1 1 0] -> [SW, NW, NE, SE] in [lat, lon]
  const gpts: [number, number, number, number, number, number, number, number] = [
    Number(sw.lat.toFixed(7)),
    Number(sw.lon.toFixed(7)),
    Number(nw.lat.toFixed(7)),
    Number(nw.lon.toFixed(7)),
    Number(ne.lat.toFixed(7)),
    Number(ne.lon.toFixed(7)),
    Number(se.lat.toFixed(7)),
    Number(se.lon.toFixed(7)),
  ];

  const lpts: [number, number, number, number, number, number, number, number] = [
    0, 0, 0, 1, 1, 1, 1, 0,
  ];

  const minX = lonToMercatorNormX(west);
  const maxX = lonToMercatorNormX(east);
  const minY = latToMercatorNormY(north);
  const maxY = latToMercatorNormY(south);

  return {
    north,
    south,
    east,
    west,
    leafletBounds: [
      [south, west],
      [north, east],
    ],
    corners: { sw, nw, ne, se },
    gpts,
    lpts,
    mercatorNorm: {
      minX,
      maxX,
      minY,
      maxY,
      spanX: Math.max(1e-12, maxX - minX),
      spanY: Math.max(1e-12, maxY - minY),
    },
  };
}

/**
 * Projects a geographic `(lat, lon)` coordinate into normalized `[0..1] x [0..1]` print neatline space
 * matching the active canvas/GeoPDF projection (`EPSG:3857` Web Mercator or linear `UTM`).
 */
export function projectLatLonToPrintNeatlineNorm(
  lat: number,
  lon: number,
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  canvasGeoBounds: PrintCanvasGeodeticBounds,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84',
  projectionMode: 'EPSG:3857' | 'UTM' = 'EPSG:3857'
): [number, number] {
  if (projectionMode === 'EPSG:3857') {
    const nx =
      (lonToMercatorNormX(lon) - canvasGeoBounds.mercatorNorm.minX) /
      Math.max(1e-12, canvasGeoBounds.mercatorNorm.spanX);
    const ny =
      (latToMercatorNormY(lat) - canvasGeoBounds.mercatorNorm.minY) /
      Math.max(1e-12, canvasGeoBounds.mercatorNorm.spanY);
    return [nx, ny];
  }
  const [easting, northing] = latLonToUtm(lat, lon, zone, isSouthHemi, datum);
  const minE = Math.min(boundsUtm.minE, boundsUtm.maxE);
  const maxE = Math.max(boundsUtm.minE, boundsUtm.maxE);
  const minN = Math.min(boundsUtm.minN, boundsUtm.maxN);
  const maxN = Math.max(boundsUtm.minN, boundsUtm.maxN);
  const w = Math.max(1e-6, maxE - minE);
  const h = Math.max(1e-6, maxN - minN);
  return [(easting - minE) / w, (maxN - northing) / h];
}

/**
 * Projects a UTM `(easting, northing)` coordinate into normalized `[0..1] x [0..1]` print neatline space
 * matching the active canvas/GeoPDF projection (`EPSG:3857` via `utmToLatLon -> mercatorNorm`, or linear `UTM`).
 */
export function projectUtmToPrintNeatlineNorm(
  easting: number,
  northing: number,
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  canvasGeoBounds: PrintCanvasGeodeticBounds,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84',
  projectionMode: 'EPSG:3857' | 'UTM' = 'EPSG:3857'
): [number, number] {
  if (projectionMode === 'EPSG:3857') {
    const { lat, lon } = utmToLatLon(easting, northing, zone, isSouthHemi, datum);
    return projectLatLonToPrintNeatlineNorm(
      lat,
      lon,
      boundsUtm,
      canvasGeoBounds,
      zone,
      isSouthHemi,
      datum,
      'EPSG:3857'
    );
  }
  const minE = Math.min(boundsUtm.minE, boundsUtm.maxE);
  const maxE = Math.max(boundsUtm.minE, boundsUtm.maxE);
  const minN = Math.min(boundsUtm.minN, boundsUtm.maxN);
  const maxN = Math.max(boundsUtm.minN, boundsUtm.maxN);
  const w = Math.max(1e-6, maxE - minE);
  const h = Math.max(1e-6, maxN - minN);
  return [(easting - minE) / w, (maxN - northing) / h];
}

/**
 * Liang-Barsky segment clipper to `[0, 1] x [0, 1]` normalized neatline space.
 */
export function clipNormSegmentToUnitSquare(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): [number, number, number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const checks: [number, number][] = [
    [-dx, x0],
    [dx, 1 - x0],
    [-dy, y0],
    [dy, 1 - y0],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  if (t0 > t1) return null;
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

export function computeUtmEnvelopeForCanvasGeoBounds(
  canvasGeoBounds: PrintCanvasGeodeticBounds,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84'
): { minE: number; maxE: number; minN: number; maxN: number } {
  const pts = [
    canvasGeoBounds.corners.nw,
    canvasGeoBounds.corners.ne,
    canvasGeoBounds.corners.sw,
    canvasGeoBounds.corners.se,
  ].map((c) => latLonToUtm(c.lat, c.lon, zone, isSouthHemi, datum));
  return {
    minE: Math.min(...pts.map((p) => p[0])),
    maxE: Math.max(...pts.map((p) => p[0])),
    minN: Math.min(...pts.map((p) => p[1])),
    maxN: Math.max(...pts.map((p) => p[1])),
  };
}

export interface PrintNeatlineGridLine {
  value: number;
  segments: Array<[number, number, number, number]>;
  topEdgeNormX: number | null;
  bottomEdgeNormX: number | null;
  leftEdgeNormY: number | null;
  rightEdgeNormY: number | null;
}

/**
 * Computes true projected UTM Easting & Northing grid lines clipped to `[0..1] x [0..1]`
 * along with exact edge intersections on Top/Bottom/Left/Right neatlines for collar ticks & labels.
 */
export function computeUtmGridLineSegmentsInNeatline(params: {
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number };
  canvasGeoBounds: PrintCanvasGeodeticBounds;
  utmStep: number;
  zone: number;
  isSouthHemi: boolean;
  datum: GeodeticDatum;
  projectionMode: 'EPSG:3857' | 'UTM';
}): {
  eastingLines: PrintNeatlineGridLine[];
  northingLines: PrintNeatlineGridLine[];
} {
  const {
    boundsUtm,
    canvasGeoBounds,
    utmStep,
    zone,
    isSouthHemi,
    datum,
    projectionMode,
  } = params;

  const env =
    projectionMode === 'EPSG:3857'
      ? computeUtmEnvelopeForCanvasGeoBounds(canvasGeoBounds, zone, isSouthHemi, datum)
      : {
          minE: Math.min(boundsUtm.minE, boundsUtm.maxE),
          maxE: Math.max(boundsUtm.minE, boundsUtm.maxE),
          minN: Math.min(boundsUtm.minN, boundsUtm.maxN),
          maxN: Math.max(boundsUtm.minN, boundsUtm.maxN),
        };

  const padE = Math.max(utmStep * 0.25, (env.maxE - env.minE) * 0.15);
  const padN = Math.max(utmStep * 0.25, (env.maxN - env.minN) * 0.15);
  const subDiv = projectionMode === 'EPSG:3857' ? 4 : 1;
  const edgeEps = 1e-5;

  const projectClipLine = (
    sampleCount: number,
    getUtm: (t: number) => [number, number]
  ): Omit<PrintNeatlineGridLine, 'value'> => {
    const segments: Array<[number, number, number, number]> = [];
    let topEdgeNormX: number | null = null;
    let bottomEdgeNormX: number | null = null;
    let leftEdgeNormY: number | null = null;
    let rightEdgeNormY: number | null = null;

    let prev = projectUtmToPrintNeatlineNorm(
      ...getUtm(0),
      boundsUtm,
      canvasGeoBounds,
      zone,
      isSouthHemi,
      datum,
      projectionMode
    );
    for (let i = 1; i <= sampleCount; i++) {
      const curr = projectUtmToPrintNeatlineNorm(
        ...getUtm(i / sampleCount),
        boundsUtm,
        canvasGeoBounds,
        zone,
        isSouthHemi,
        datum,
        projectionMode
      );
      const clipped = clipNormSegmentToUnitSquare(prev[0], prev[1], curr[0], curr[1]);
      if (clipped) {
        segments.push(clipped);
        const [x0, y0, x1, y1] = clipped;
        for (const [px, py] of [
          [x0, y0],
          [x1, y1],
        ]) {
          if (Math.abs(py) <= edgeEps && px >= 0 && px <= 1) topEdgeNormX = px;
          if (Math.abs(py - 1) <= edgeEps && px >= 0 && px <= 1) bottomEdgeNormX = px;
          if (Math.abs(px) <= edgeEps && py >= 0 && py <= 1) leftEdgeNormY = py;
          if (Math.abs(px - 1) <= edgeEps && py >= 0 && py <= 1) rightEdgeNormY = py;
        }
      }
      prev = curr;
    }

    return { segments, topEdgeNormX, bottomEdgeNormX, leftEdgeNormY, rightEdgeNormY };
  };

  const eastingLines: PrintNeatlineGridLine[] = [];
  const startE = Math.ceil((env.minE - utmStep * 0.05) / utmStep) * utmStep;
  const maxE = Math.min(env.maxE + utmStep * 0.05, startE + utmStep * 200);
  for (let e = startE; e <= maxE; e += utmStep) {
    const res = projectClipLine(subDiv, (t) => [
      e,
      env.minN - padN + t * (env.maxN - env.minN + 2 * padN),
    ]);
    if (res.segments.length > 0) {
      eastingLines.push({ value: e, ...res });
    }
  }

  const northingLines: PrintNeatlineGridLine[] = [];
  const startN = Math.ceil((env.minN - utmStep * 0.05) / utmStep) * utmStep;
  const maxN = Math.min(env.maxN + utmStep * 0.05, startN + utmStep * 200);
  for (let n = startN; n <= maxN; n += utmStep) {
    const res = projectClipLine(subDiv, (t) => [
      env.minE - padE + t * (env.maxE - env.minE + 2 * padE),
      n,
    ]);
    if (res.segments.length > 0) {
      northingLines.push({ value: n, ...res });
    }
  }

  return { eastingLines, northingLines };
}

/**
 * Computes true projected Geographic DMS graticule lines clipped to `[0..1] x [0..1]`
 * along with exact edge intersections on Top/Bottom/Left/Right neatlines.
 */
export function computeGeoGraticuleLineSegmentsInNeatline(params: {
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number };
  canvasGeoBounds: PrintCanvasGeodeticBounds;
  stepSec: number;
  zone: number;
  isSouthHemi: boolean;
  datum: GeodeticDatum;
  projectionMode: 'EPSG:3857' | 'UTM';
}): {
  lonLines: PrintNeatlineGridLine[];
  latLines: PrintNeatlineGridLine[];
} {
  const {
    boundsUtm,
    canvasGeoBounds,
    stepSec,
    zone,
    isSouthHemi,
    datum,
    projectionMode,
  } = params;

  const minLat = canvasGeoBounds.south;
  const maxLat = canvasGeoBounds.north;
  const minLon = canvasGeoBounds.west;
  const maxLon = canvasGeoBounds.east;
  const padLat = Math.max(stepSec / 3600, (maxLat - minLat) * 0.15);
  const padLon = Math.max(stepSec / 3600, (maxLon - minLon) * 0.15);
  const subDiv = projectionMode === 'UTM' ? 4 : 1;
  const edgeEps = 1e-5;

  const projectClipGeo = (
    sampleCount: number,
    getLatLon: (t: number) => [number, number]
  ): Omit<PrintNeatlineGridLine, 'value'> => {
    const segments: Array<[number, number, number, number]> = [];
    let topEdgeNormX: number | null = null;
    let bottomEdgeNormX: number | null = null;
    let leftEdgeNormY: number | null = null;
    let rightEdgeNormY: number | null = null;

    let prev = projectLatLonToPrintNeatlineNorm(
      ...getLatLon(0),
      boundsUtm,
      canvasGeoBounds,
      zone,
      isSouthHemi,
      datum,
      projectionMode
    );
    for (let i = 1; i <= sampleCount; i++) {
      const curr = projectLatLonToPrintNeatlineNorm(
        ...getLatLon(i / sampleCount),
        boundsUtm,
        canvasGeoBounds,
        zone,
        isSouthHemi,
        datum,
        projectionMode
      );
      const clipped = clipNormSegmentToUnitSquare(prev[0], prev[1], curr[0], curr[1]);
      if (clipped) {
        segments.push(clipped);
        const [x0, y0, x1, y1] = clipped;
        for (const [px, py] of [
          [x0, y0],
          [x1, y1],
        ]) {
          if (Math.abs(py) <= edgeEps && px >= 0 && px <= 1) topEdgeNormX = px;
          if (Math.abs(py - 1) <= edgeEps && px >= 0 && px <= 1) bottomEdgeNormX = px;
          if (Math.abs(px) <= edgeEps && py >= 0 && py <= 1) leftEdgeNormY = py;
          if (Math.abs(px - 1) <= edgeEps && py >= 0 && py <= 1) rightEdgeNormY = py;
        }
      }
      prev = curr;
    }

    return { segments, topEdgeNormX, bottomEdgeNormX, leftEdgeNormY, rightEdgeNormY };
  };

  const startLonSec = Math.ceil((minLon * 3600) / stepSec) * stepSec;
  const endLonSec = Math.min(
    Math.floor((maxLon * 3600) / stepSec) * stepSec,
    startLonSec + stepSec * 120
  );
  const startLatSec = Math.ceil((minLat * 3600) / stepSec) * stepSec;
  const endLatSec = Math.min(
    Math.floor((maxLat * 3600) / stepSec) * stepSec,
    startLatSec + stepSec * 120
  );

  const lonLines: PrintNeatlineGridLine[] = [];
  for (let lonSec = startLonSec; lonSec <= endLonSec; lonSec += stepSec) {
    const lonDeg = lonSec / 3600;
    const res = projectClipGeo(subDiv, (t) => [
      minLat - padLat + t * (maxLat - minLat + 2 * padLat),
      lonDeg,
    ]);
    if (res.segments.length > 0) {
      lonLines.push({ value: lonSec, ...res });
    }
  }

  const latLines: PrintNeatlineGridLine[] = [];
  for (let latSec = startLatSec; latSec <= endLatSec; latSec += stepSec) {
    const latDeg = latSec / 3600;
    const res = projectClipGeo(subDiv, (t) => [
      latDeg,
      minLon - padLon + t * (maxLon - minLon + 2 * padLon),
    ]);
    if (res.segments.length > 0) {
      latLines.push({ value: latSec, ...res });
    }
  }

  return { lonLines, latLines };
}

export const WEB_MERCATOR_EPSG3857_WKT =
  'PROJCS["WGS_1984_Web_Mercator_Auxiliary_Sphere",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Mercator_Auxiliary_Sphere"],PARAMETER["False_Easting",0.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",0.0],PARAMETER["Standard_Parallel_1",0.0],PARAMETER["Auxiliary_Sphere_Type",0.0],UNIT["Meter",1.0]]';

export function buildUtmZoneWkt(
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): { epsgCode: number; wkt: string } {
  const centralMeridian = (zone - 1) * 6 - 180 + 3;
  const falseNorthing = isSouthHemi ? 10000000.0 : 0.0;
  const hemiChar = isSouthHemi ? 'S' : 'N';
  const epsgCode =
    datum === 'DGN95'
      ? 23800 + zone
      : (isSouthHemi ? 32700 : 32600) + zone;

  const projName =
    datum === 'DGN95'
      ? `DGN_1995_UTM_Zone_${zone}${hemiChar}`
      : `WGS_1984_UTM_Zone_${zone}${hemiChar}`;
  const geogName = datum === 'DGN95' ? 'GCS_DGN_1995' : 'GCS_WGS_1984';
  const datumName = datum === 'DGN95' ? 'D_Datum_Geodesi_Nasional_1995' : 'D_WGS_1984';

  const wkt = `PROJCS["${projName}",GEOGCS["${geogName}",DATUM["${datumName}",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",${falseNorthing.toFixed(1)}],PARAMETER["Central_Meridian",${centralMeridian.toFixed(1)}],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`;

  return { epsgCode, wkt };
}

export interface IsoGeoPdfMetadata {
  gpts: number[];
  lpts: number[];
  bbox: [number, number, number, number];
  mediaBox: [number, number, number, number];
  epsgCode: number;
  wkt: string;
  projectionMode: 'EPSG:3857' | 'UTM';
  canvasBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  viewportPdfDict: string;
}

/**
 * Derives ISO 32000-1 GeoPDF `/BBox [x1 y1 x2 y2]` in bottom-up PDF points strictly from
 * the exact pixel rectangle `(mapX, mapY, mapW, mapH)` on the export canvas `(canvasW, canvasH)`
 * mapped to the exact PDF page size `(pageWidthPt, pageHeightPt)` (`1 mm = 72 / 25.4 pt`).
 */
export function computeExactGeoPdfBBoxFromCanvasRect(params: {
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
  canvasW: number;
  canvasH: number;
  pageWidthPt: number;
  pageHeightPt: number;
}): [number, number, number, number] {
  const safeCanvasW = Math.max(1e-9, params.canvasW);
  const safeCanvasH = Math.max(1e-9, params.canvasH);
  const x1 = Number(((params.mapX / safeCanvasW) * params.pageWidthPt).toFixed(4));
  const y1 = Number(
    (((safeCanvasH - (params.mapY + params.mapH)) / safeCanvasH) * params.pageHeightPt).toFixed(4)
  );
  const x2 = Number((((params.mapX + params.mapW) / safeCanvasW) * params.pageWidthPt).toFixed(4));
  const y2 = Number((((safeCanvasH - params.mapY) / safeCanvasH) * params.pageHeightPt).toFixed(4));
  return [x1, y1, x2, y2];
}

export interface UnifiedPrintGeometry {
  paperSize: PrintPaperSize;
  orientation: 'landscape' | 'portrait';
  pageW_mm: number;
  pageH_mm: number;
  pageWidthPt: number;
  pageHeightPt: number;
  neatX_mm: number;
  neatY_mm: number;
  neatW_mm: number;
  neatH_mm: number;
  effectivePxPerMm: number;
  pageCanvasW: number;
  pageCanvasH: number;
  neatCanvasW: number;
  neatCanvasH: number;
  aspectDiff: number;
  bboxPt: [number, number, number, number];
  mercMinX: number;
  mercMaxX: number;
  mercMinY: number;
  mercMaxY: number;
  mercSpanX: number;
  mercSpanY: number;
  geoBounds: PrintCanvasGeodeticBounds;
}

/**
 * Computes ONE unified single-source-of-truth `UnifiedPrintGeometry` object for both A4 and A3
 * (portrait & landscape) directly from the actual `jsPDF` page size (`pageW_mm`, `pageH_mm`),
 * with uniform `effectivePxPerMm` canvas scaling (never single-axis clamped), exact Web Mercator
 * (`EPSG:3857`) bounding box, and matching ISO 32000-1 GeoPDF `/BBox` points (`MM_TO_PT = 72 / 25.4`).
 */
export function buildUnifiedPrintGeometry(params: {
  pageW_mm: number;
  pageH_mm: number;
  printDims: HighDpiPrintDimensions;
  coverage: A4PrintCoverage;
  mapZone: number;
  isSouthHemi: boolean;
  datum: GeodeticDatum;
  projectionMode: 'EPSG:3857' | 'UTM';
  targetDpi: number;
  maxSafePx?: number;
}): UnifiedPrintGeometry {
  const {
    pageW_mm,
    pageH_mm,
    printDims,
    coverage,
    mapZone,
    isSouthHemi,
    datum,
    projectionMode,
    targetDpi,
  } = params;

  const safePageW = Math.max(1e-6, pageW_mm);
  const safePageH = Math.max(1e-6, pageH_mm);
  const maxSafePx = Math.max(1024, params.maxSafePx ?? 6144);

  const neatX_mm = (printDims.mapFrameLogical.left / printDims.baseWidthPx) * safePageW;
  const neatY_mm = (printDims.mapFrameLogical.top / printDims.baseHeightPx) * safePageH;
  const neatW_mm = (printDims.mapFrameLogical.width / printDims.baseWidthPx) * safePageW;
  const neatH_mm = (printDims.mapFrameLogical.height / printDims.baseHeightPx) * safePageH;

  // Enforce ONE uniform pixel-per-mm scale across both X and Y axes (never single-axis clamped on A3)
  const targetPxPerMm = Math.max(1, targetDpi / 25.4);
  const effectivePxPerMm = Math.min(targetPxPerMm, maxSafePx / Math.max(safePageW, safePageH));

  const pageCanvasW = Math.max(1, Math.round(safePageW * effectivePxPerMm));
  const pageCanvasH = Math.max(1, Math.round(safePageH * effectivePxPerMm));
  const neatCanvasW = Math.max(1, Math.round(neatW_mm * effectivePxPerMm));
  const neatCanvasH = Math.max(1, Math.round(neatH_mm * effectivePxPerMm));
  const aspectDiff = Math.abs(
    neatCanvasW / Math.max(1, neatCanvasH) - neatW_mm / Math.max(1e-6, neatH_mm)
  );

  const pageWidthPt = safePageW * MM_TO_PT;
  const pageHeightPt = safePageH * MM_TO_PT;

  const llx = Number((neatX_mm * MM_TO_PT).toFixed(4));
  const lly = Number(((safePageH - (neatY_mm + neatH_mm)) * MM_TO_PT).toFixed(4));
  const urx = Number(((neatX_mm + neatW_mm) * MM_TO_PT).toFixed(4));
  const ury = Number(((safePageH - neatY_mm) * MM_TO_PT).toFixed(4));

  const geoBounds = resolvePrintCanvasGeodeticBounds(
    coverage.boundsUtm,
    mapZone,
    isSouthHemi,
    datum,
    projectionMode
  );

  return {
    paperSize: printDims.paperSize,
    orientation: coverage.orientation,
    pageW_mm: safePageW,
    pageH_mm: safePageH,
    pageWidthPt,
    pageHeightPt,
    neatX_mm,
    neatY_mm,
    neatW_mm,
    neatH_mm,
    effectivePxPerMm,
    pageCanvasW,
    pageCanvasH,
    neatCanvasW,
    neatCanvasH,
    aspectDiff,
    bboxPt: [llx, lly, urx, ury],
    mercMinX: geoBounds.mercatorNorm.minX,
    mercMaxX: geoBounds.mercatorNorm.maxX,
    mercMinY: geoBounds.mercatorNorm.minY,
    mercMaxY: geoBounds.mercatorNorm.maxY,
    mercSpanX: geoBounds.mercatorNorm.spanX,
    mercSpanY: geoBounds.mercatorNorm.spanY,
    geoBounds,
  };
}

/**
 * Builds ISO 32000-1 / OGC GeoPDF geospatial `/VP` (Viewport) and `/Measure` dictionary
 * for an A4 or A3 printed sheet so GIS software (Global Mapper Pro v25.1, Esri ArcMap/ArcGIS Pro, QGIS, Avenza, GDAL)
 * and our own GeoPDF reader recognize the exact geodetic coordinates and projection with zero offset shift.
 */
export function buildIsoGeoPdfMetadata(
  coverage: A4PrintCoverage,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84',
  dpi: number = 300,
  paperSize?: PrintPaperSize,
  options?: {
    projectionMode?: 'EPSG:3857' | 'UTM';
    canvasBounds?: { north: number; south: number; east: number; west: number };
    canvasViewport?: {
      mapX: number;
      mapY: number;
      mapW: number;
      mapH: number;
      canvasW: number;
      canvasH: number;
      pageWidthPt?: number;
      pageHeightPt?: number;
    };
  }
): IsoGeoPdfMetadata {
  const effectivePaper = paperSize || coverage.paperSize || 'A4';
  const dims = calculateHighDpiPrintDimensions(coverage.orientation, dpi, effectivePaper);
  const projectionMode = options?.projectionMode ?? 'EPSG:3857';

  const geoBounds = resolvePrintCanvasGeodeticBounds(
    coverage.boundsUtm,
    zone,
    isSouthHemi,
    datum,
    projectionMode,
    options?.canvasBounds
  );

  const gpts = [...geoBounds.gpts];
  const lpts = [...geoBounds.lpts];
  const exactPageWidthPt = options?.canvasViewport?.pageWidthPt ?? dims.paperWidthMm * MM_TO_PT;
  const exactPageHeightPt = options?.canvasViewport?.pageHeightPt ?? dims.paperHeightMm * MM_TO_PT;
  const bbox: [number, number, number, number] = options?.canvasViewport
    ? computeExactGeoPdfBBoxFromCanvasRect({
        mapX: options.canvasViewport.mapX,
        mapY: options.canvasViewport.mapY,
        mapW: options.canvasViewport.mapW,
        mapH: options.canvasViewport.mapH,
        canvasW: options.canvasViewport.canvasW,
        canvasH: options.canvasViewport.canvasH,
        pageWidthPt: exactPageWidthPt,
        pageHeightPt: exactPageHeightPt,
      })
    : dims.mapFramePdfBBox;
  const mediaBox: [number, number, number, number] = [
    0,
    0,
    Number(exactPageWidthPt.toFixed(3)),
    Number(exactPageHeightPt.toFixed(3)),
  ];

  const hemiChar = isSouthHemi ? 'S' : 'N';
  let epsgCode = 3857;
  let wkt = WEB_MERCATOR_EPSG3857_WKT;

  if (projectionMode === 'UTM') {
    const utmCrs = buildUtmZoneWkt(zone, isSouthHemi, datum);
    epsgCode = utmCrs.epsgCode;
    wkt = utmCrs.wkt;
  }

  const gptsStr = gpts.map((n) => n.toFixed(7)).join(' ');
  const bboxStr = bbox.map((n) => n.toFixed(4)).join(' ');

  const viewportPdfDict = `/VP [ << /Type /Viewport /Name (Peta_${effectivePaper}_1_${coverage.scaleRatio}_UTM_${zone}${hemiChar}) /BBox [${bboxStr}] /Measure << /Type /Measure /Subtype /GEO /Bounds [0 0 0 1 1 1 1 0] /GPTS [${gptsStr}] /LPTS [0 0 0 1 1 1 1 0] /GCS << /Type /PROJCS /EPSG ${epsgCode} /WKT (${wkt}) >> >> >> ]`;

  return {
    gpts,
    lpts,
    bbox,
    mediaBox,
    epsgCode,
    wkt,
    projectionMode,
    canvasBounds: {
      north: geoBounds.north,
      south: geoBounds.south,
      east: geoBounds.east,
      west: geoBounds.west,
    },
    viewportPdfDict,
  };
}

/**
 * Builds ISO 32000-1 / OGC GeoPDF geospatial `/VP` (Viewport) and `/Measure` dictionary
 * for a full-page georeferenced raster image (e.g. exported directly from RasterGeoreferencerModal).
 */
export function buildRasterGeoPdfMetadata(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  pageWidthPt: number,
  pageHeightPt: number,
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84',
  layerName: string = 'Georeferenced_Map_Sheet',
  options?: {
    projectionMode?: 'EPSG:3857' | 'UTM';
    canvasBounds?: { north: number; south: number; east: number; west: number };
  }
): IsoGeoPdfMetadata {
  const projectionMode = options?.projectionMode ?? 'UTM';
  const geoBounds = resolvePrintCanvasGeodeticBounds(
    boundsUtm,
    zone,
    isSouthHemi,
    datum,
    projectionMode,
    options?.canvasBounds
  );

  const gpts = [...geoBounds.gpts];
  const lpts = [...geoBounds.lpts];
  const bbox: [number, number, number, number] = [
    0,
    0,
    Number(pageWidthPt.toFixed(4)),
    Number(pageHeightPt.toFixed(4)),
  ];
  const mediaBox: [number, number, number, number] = [0, 0, pageWidthPt, pageHeightPt];

  let epsgCode = 3857;
  let wkt = WEB_MERCATOR_EPSG3857_WKT;
  if (projectionMode === 'UTM') {
    const utmCrs = buildUtmZoneWkt(zone, isSouthHemi, datum);
    epsgCode = utmCrs.epsgCode;
    wkt = utmCrs.wkt;
  }

  const gptsStr = gpts.map((n) => n.toFixed(7)).join(' ');
  const bboxStr = bbox.map((n) => n.toFixed(4)).join(' ');
  const safeName = layerName.replace(/[^A-Za-z0-9_-]/g, '_');

  const viewportPdfDict = `/VP [ << /Type /Viewport /Name (${safeName}) /BBox [${bboxStr}] /Measure << /Type /Measure /Subtype /GEO /Bounds [0 0 0 1 1 1 1 0] /GPTS [${gptsStr}] /LPTS [0 0 0 1 1 1 1 0] /GCS << /Type /PROJCS /EPSG ${epsgCode} /WKT (${wkt}) >> >> >> ]`;

  return {
    gpts,
    lpts,
    bbox,
    mediaBox,
    epsgCode,
    wkt,
    projectionMode,
    canvasBounds: {
      north: geoBounds.north,
      south: geoBounds.south,
      east: geoBounds.east,
      west: geoBounds.west,
    },
    viewportPdfDict,
  };
}

/**
 * Injects an ISO 32000-1 GeoPDF `/VP` dictionary into raw PDF bytes so the resulting
 * PDF file contains embedded geospatial tags (`/VP`, `/BBox`, `/GPTS`, `/LPTS`, `/WKT`, `/MediaBox`)
 * and updates all subsequent `xref` byte offsets and `startxref` so strict PDF readers
 * (Global Mapper, Adobe Acrobat, GDAL/Poppler) parse the PDF structure with zero offset shift.
 */
export function injectGeoPdfViewportIntoPdfBytes(
  pdfBytes: Uint8Array,
  meta: IsoGeoPdfMetadata
): Uint8Array {
  // Convert bytes to latin1 string (1:1 byte preservation)
  let latin1 = '';
  const chunkSize = 32768;
  for (let i = 0; i < pdfBytes.length; i += chunkSize) {
    latin1 += String.fromCharCode(...pdfBytes.subarray(i, i + chunkSize));
  }

  const pageMatch = latin1.match(/\/Type\s*\/Page\b(?!s)/);
  let modifiedStr = latin1;

  if (pageMatch && pageMatch.index !== undefined) {
    const insertPos = pageMatch.index + pageMatch[0].length;
    const insertion = '\n' + meta.viewportPdfDict;
    const deltaLen = insertion.length;

    let beforeXref =
      latin1.slice(0, insertPos) + insertion + latin1.slice(insertPos);

    // Update xref byte offsets for all objects located after insertPos
    const xrefIdx = beforeXref.lastIndexOf('\nxref\n');
    if (xrefIdx !== -1) {
      const preXref = beforeXref.slice(0, xrefIdx);
      let postXref = beforeXref.slice(xrefIdx);

      postXref = postXref.replace(
        /^(\d{10}) (\d{5}) ([nf])([ \t]*\r?\n)/gm,
        (full, offStr, genStr, flag, eol) => {
          if (flag === 'n') {
            const origOffset = parseInt(offStr, 10);
            if (origOffset > insertPos) {
              const newOffset = origOffset + deltaLen;
              return `${String(newOffset).padStart(10, '0')} ${genStr} n${eol}`;
            }
          }
          return full;
        }
      );

      postXref = postXref.replace(
        /startxref\r?\n(\d+)/,
        (_full, startOffStr) => {
          const origStart = parseInt(startOffStr, 10);
          return `startxref\n${origStart > insertPos ? origStart + deltaLen : origStart}`;
        }
      );

      modifiedStr = preXref + postXref;
    } else {
      modifiedStr = beforeXref;
    }
  } else {
    const mediaStr = `/MediaBox [0 0 ${meta.mediaBox[2].toFixed(2)} ${meta.mediaBox[3].toFixed(2)}]`;
    modifiedStr = latin1 + `\n%ISO32000-GeoPDF\n${mediaStr}\n${meta.viewportPdfDict}\n`;
  }

  const out = new Uint8Array(modifiedStr.length);
  for (let i = 0; i < modifiedStr.length; i++) {
    out[i] = modifiedStr.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Extracts georeferenced MapCalibration from GeoTIFF IFD tags:
 * - ModelPixelScaleTag (33550 / t33550): [scaleX, scaleY, scaleZ]
 * - ModelTiepointTag (33922 / t33922): [i, j, k, x, y, z, ...]
 * - ModelTransformationTag (34264 / t34264): 16-element matrix
 * - GeoKeyDirectoryTag (34735 / t34735): EPSG code (e.g. 32749, 23849, 4326)
 * - GeoAsciiParamsTag (34737 / t34737): Projection description string
 */
export function extractGeoTiffCalibrationFromTags(
  tags: Record<string, any>,
  imgW: number,
  imgH: number,
  fileName: string = 'Peta GeoTIFF Resolusi Tinggi'
): { isGeoTiff: boolean; calibration: MapCalibration } {
  const safeW = Math.max(1, imgW);
  const safeH = Math.max(1, imgH);

  const pixelScale: number[] | undefined =
    tags.t33550 || tags[33550] || tags.ModelPixelScale || tags.ModelPixelScaleTag;
  const tiepoints: number[] | undefined =
    tags.t33922 || tags[33922] || tags.ModelTiepoint || tags.ModelTiepointTag;
  const transform: number[] | undefined =
    tags.t34264 || tags[34264] || tags.ModelTransformation || tags.ModelTransformationTag;
  const geoKeys: number[] | undefined =
    tags.t34735 || tags[34735] || tags.GeoKeyDirectory || tags.GeoKeyDirectoryTag;
  const geoAsciiRaw: string | string[] | undefined =
    tags.t34737 || tags[34737] || tags.GeoAsciiParams || tags.GeoAsciiParamsTag;

  const geoAscii = Array.isArray(geoAsciiRaw)
    ? geoAsciiRaw.join(' ').replace(/\0/g, '').trim()
    : typeof geoAsciiRaw === 'string'
    ? geoAsciiRaw.replace(/\0/g, '').trim()
    : '';

  // Detect EPSG & Zone from GeoKeyDirectoryTag
  let epsg = 32749;
  let zone = 49;
  let hemisphere: 'N' | 'S' = 'S';
  let projDatum = 'WGS84';

  if (Array.isArray(geoKeys) && geoKeys.length >= 4) {
    for (let i = 4; i + 3 < geoKeys.length; i += 4) {
      const keyId = geoKeys[i];
      const tiffTagLoc = geoKeys[i + 1];
      const valOffset = geoKeys[i + 3];
      // 3072 = ProjectedCSTypeGeoKey, 2048 = GeographicTypeGeoKey
      if ((keyId === 3072 || keyId === 2048) && tiffTagLoc === 0 && valOffset > 1000) {
        epsg = valOffset;
      }
    }
  }

  if (epsg >= 32701 && epsg <= 32760) {
    zone = epsg - 32700;
    hemisphere = 'S';
    projDatum = 'WGS84';
  } else if (epsg >= 32601 && epsg <= 32660) {
    zone = epsg - 32600;
    hemisphere = 'N';
    projDatum = 'WGS84';
  } else if (epsg >= 23830 && epsg <= 23894) {
    // Indonesia DGN95 / ID74 UTM zones
    zone = (epsg % 100 >= 46 && epsg % 100 <= 54) ? epsg % 100 : 49;
    hemisphere = 'S';
    projDatum = 'DGN95';
  } else if (/dgn\s*95/i.test(geoAscii) || /dgn\s*95/i.test(fileName)) {
    projDatum = 'DGN95';
  }

  let ulE: number | null = null;
  let ulN: number | null = null;
  let lrE: number | null = null;
  let lrN: number | null = null;
  let isGeoTiff = false;

  if (
    Array.isArray(pixelScale) &&
    pixelScale.length >= 2 &&
    Array.isArray(tiepoints) &&
    tiepoints.length >= 6
  ) {
    const scaleX = Number(pixelScale[0]);
    const scaleY = Math.abs(Number(pixelScale[1]));
    const tpI = Number(tiepoints[0]);
    const tpJ = Number(tiepoints[1]);
    const tpX = Number(tiepoints[3]);
    const tpY = Number(tiepoints[4]);

    if (scaleX > 0 && scaleY > 0 && !isNaN(tpX) && !isNaN(tpY)) {
      const rawUlX = tpX - tpI * scaleX;
      const rawUlY = tpY + tpJ * scaleY;
      const rawLrX = rawUlX + safeW * scaleX;
      const rawLrY = rawUlY - safeH * scaleY;

      // Check if coordinates are Geographic (lon/lat degrees) vs Projected UTM (meters)
      if (Math.abs(rawUlX) <= 180 && Math.abs(rawUlY) <= 90 && scaleX < 1) {
        const autoZone = Math.max(1, Math.min(60, Math.floor((rawUlX + 180) / 6) + 1));
        zone = autoZone;
        hemisphere = rawUlY < 0 ? 'S' : 'N';
        epsg = (hemisphere === 'S' ? 32700 : 32600) + zone;
        const [uE, uN] = latLonToUtm(rawUlY, rawUlX, zone, hemisphere === 'S');
        const [lE, lN] = latLonToUtm(rawLrY, rawLrX, zone, hemisphere === 'S');
        ulE = uE;
        ulN = uN;
        lrE = lE;
        lrN = lN;
      } else {
        ulE = rawUlX;
        ulN = rawUlY;
        lrE = rawLrX;
        lrN = rawLrY;
      }
      isGeoTiff = true;
    }
  } else if (Array.isArray(transform) && transform.length >= 16) {
    const a = Number(transform[0]);
    const b = Number(transform[1]);
    const c = Number(transform[3]);
    const d = Number(transform[4]);
    const e = Number(transform[5]);
    const f = Number(transform[7]);
    if (!isNaN(a) && !isNaN(c) && !isNaN(e) && !isNaN(f) && Math.abs(a) > 0) {
      const rawUlX = c;
      const rawUlY = f;
      const rawLrX = a * safeW + b * safeH + c;
      const rawLrY = d * safeW + e * safeH + f;
      if (Math.abs(rawUlX) <= 180 && Math.abs(rawUlY) <= 90 && Math.abs(a) < 1) {
        const autoZone = Math.max(1, Math.min(60, Math.floor((rawUlX + 180) / 6) + 1));
        zone = autoZone;
        hemisphere = rawUlY < 0 ? 'S' : 'N';
        const [uE, uN] = latLonToUtm(rawUlY, rawUlX, zone, hemisphere === 'S');
        const [lE, lN] = latLonToUtm(rawLrY, rawLrX, zone, hemisphere === 'S');
        ulE = uE;
        ulN = uN;
        lrE = lE;
        lrN = lN;
      } else {
        ulE = rawUlX;
        ulN = rawUlY;
        lrE = rawLrX;
        lrN = rawLrY;
      }
      isGeoTiff = true;
    }
  }

  // Fallback to standard 1:25.000 calibration centered around East Java if no GeoTIFF tags present
  if (ulE === null || ulN === null || lrE === null || lrN === null) {
    const nominalPxPerKm = 314.82;
    const kmW = safeW / nominalPxPerKm;
    const kmH = safeH / nominalPxPerKm;
    const centerE = 673594;
    const centerN = 9147452;
    ulE = centerE - (kmW * 1000) / 2;
    ulN = centerN + (kmH * 1000) / 2;
    lrE = centerE + (kmW * 1000) / 2;
    lrN = centerN - (kmH * 1000) / 2;
  }

  const deltaMetersX = Math.abs(lrE - ulE);
  const deltaMetersY = Math.abs(ulN - lrN);
  const metersPerPx = (deltaMetersX / safeW + deltaMetersY / safeH) / 2;
  const pixelsPerKm = metersPerPx > 0 ? Number((1000 / metersPerPx).toFixed(2)) : 314.82;

  const isSouth = hemisphere === 'S';
  const ulCoord = utmToLatLon(ulE, ulN, zone, isSouth);
  const lrCoord = utmToLatLon(lrE, lrN, zone, isSouth);
  const urCoord = utmToLatLon(lrE, ulN, zone, isSouth);
  const llCoord = utmToLatLon(ulE, lrN, zone, isSouth);

  const projDesc =
    geoAscii || `UTM Zone ${zone}${hemisphere} ${projDatum} (Uncompressed GeoTIFF)`;

  return {
    isGeoTiff,
    calibration: {
      name: fileName,
      description: isGeoTiff
        ? `GeoTIFF Tergeoreferensi (${safeW}×${safeH} px Tanpa Kompresi)`
        : `Citra TIFF Resolusi Tinggi (${safeW}×${safeH} px Tanpa Kompresi)`,
      upperLeftX: Number(ulE.toFixed(3)),
      upperLeftY: Number(ulN.toFixed(3)),
      lowerRightX: Number(lrE.toFixed(3)),
      lowerRightY: Number(lrN.toFixed(3)),
      widthPixels: safeW,
      heightPixels: safeH,
      westLongitude: formatDMS(ulCoord.lon, false),
      northLatitude: formatDMS(ulCoord.lat, true),
      eastLongitude: formatDMS(lrCoord.lon, false),
      southLatitude: formatDMS(lrCoord.lat, true),
      ulCornerLongitude: formatDMS(ulCoord.lon, false),
      ulCornerLatitude: formatDMS(ulCoord.lat, true),
      urCornerLongitude: formatDMS(urCoord.lon, false),
      urCornerLatitude: formatDMS(urCoord.lat, true),
      lrCornerLongitude: formatDMS(lrCoord.lon, false),
      lrCornerLatitude: formatDMS(lrCoord.lat, true),
      llCornerLongitude: formatDMS(llCoord.lon, false),
      llCornerLatitude: formatDMS(llCoord.lat, true),
      projDesc,
      projDatum,
      projUnits: 'meter',
      epsgCode: `EPSG:${epsg}`,
      bboxAreaSqKm: Number(((deltaMetersX * deltaMetersY) / 1e6).toFixed(3)),
      zone,
      hemisphere,
      magneticDeclinationDeg: 0.7833,
      pixelRef0: [0, 0],
      pixelRef1: [safeW, safeH],
      utmRef0: [ulE, ulN],
      utmRef1: [lrE, lrN],
      pixelsPerKm,
    },
  };
}

// ==========================================
// 7. TACTICAL ROUTE / TRACKLOG & AREA GEOMETRY
// ==========================================

export interface RouteSegmentMetric {
  index: number;
  fromEasting: number;
  fromNorthing: number;
  toEasting: number;
  toNorthing: number;
  distanceMeters: number;
  cumulativeDistanceMeters: number;
  azimuthDeg: number;
  azimuthMils: number;
  backAzimuthDeg: number;
}

export interface RouteMetricsResult {
  totalDistanceMeters: number;
  totalDistanceKm: number;
  segments: RouteSegmentMetric[];
}

/**
 * Computes total length and per-segment distance & azimuth for a polyline in UTM meters.
 */
export function calculateRouteMetrics(
  points: { easting: number; northing: number }[]
): RouteMetricsResult {
  if (!points || points.length < 2) {
    return { totalDistanceMeters: 0, totalDistanceKm: 0, segments: [] };
  }

  const segments: RouteSegmentMetric[] = [];
  let cumulative = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const dist = calculateUtmDistance(p1.easting, p1.northing, p2.easting, p2.northing);
    const az = calculateAzimuth(p1.easting, p1.northing, p2.easting, p2.northing);
    cumulative += dist;
    segments.push({
      index: i,
      fromEasting: p1.easting,
      fromNorthing: p1.northing,
      toEasting: p2.easting,
      toNorthing: p2.northing,
      distanceMeters: Number(dist.toFixed(2)),
      cumulativeDistanceMeters: Number(cumulative.toFixed(2)),
      azimuthDeg: az.degrees,
      azimuthMils: az.mils,
      backAzimuthDeg: az.backDegrees,
    });
  }

  return {
    totalDistanceMeters: Number(cumulative.toFixed(2)),
    totalDistanceKm: Number((cumulative / 1000).toFixed(4)),
    segments,
  };
}

/**
 * Splits a route at an interior vertex index (0 < splitIndex < points.length - 1)
 * into two contiguous routes [part1, part2] sharing the split vertex.
 */
export function splitRouteAtVertex<T extends { easting: number; northing: number }>(
  points: T[],
  splitIndex: number
): [T[], T[]] | null {
  if (!points || points.length < 3) return null;
  if (splitIndex <= 0 || splitIndex >= points.length - 1) return null;
  const part1 = points.slice(0, splitIndex + 1);
  const part2 = points.slice(splitIndex);
  return [part1, part2];
}

/**
 * Projects a target UTM coordinate onto the closest segment of a route and splits
 * the route into two contiguous routes at that exact projected point.
 */
export function splitRouteAtPoint<T extends { easting: number; northing: number }>(
  points: T[],
  targetEasting: number,
  targetNorthing: number,
  createMidPoint: (easting: number, northing: number, segmentIndex: number) => T
): {
  part1: T[];
  part2: T[];
  splitPoint: T;
  segmentIndex: number;
  distanceFromRouteMeters: number;
} | null {
  if (!points || points.length < 2) return null;

  let bestSegIdx = 0;
  let bestT = 0.5;
  let bestProjE = points[0].easting;
  let bestProjN = points[0].northing;
  let minDistSq = Infinity;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.easting - a.easting;
    const dy = b.northing - a.northing;
    const lenSq = dx * dx + dy * dy;

    let t = 0.5;
    if (lenSq > 1e-6) {
      t = ((targetEasting - a.easting) * dx + (targetNorthing - a.northing) * dy) / lenSq;
      // Clamp slightly away from endpoints if single segment so split always produces 2 valid segments
      const minClamp = points.length === 2 ? 0.05 : 0.0;
      const maxClamp = points.length === 2 ? 0.95 : 1.0;
      t = Math.max(minClamp, Math.min(maxClamp, t));
    }

    const projE = a.easting + t * dx;
    const projN = a.northing + t * dy;
    const distSq =
      (targetEasting - projE) * (targetEasting - projE) +
      (targetNorthing - projN) * (targetNorthing - projN);

    if (distSq < minDistSq) {
      minDistSq = distSq;
      bestSegIdx = i;
      bestT = t;
      bestProjE = projE;
      bestProjN = projN;
    }
  }

  // If projected very close to an existing interior vertex, split directly at that vertex
  if (bestT <= 0.02 && bestSegIdx > 0) {
    const vSplit = splitRouteAtVertex(points, bestSegIdx);
    if (vSplit) {
      return {
        part1: vSplit[0],
        part2: vSplit[1],
        splitPoint: points[bestSegIdx],
        segmentIndex: bestSegIdx,
        distanceFromRouteMeters: Number(Math.sqrt(minDistSq).toFixed(2)),
      };
    }
  }
  if (bestT >= 0.98 && bestSegIdx + 1 < points.length - 1) {
    const vSplit = splitRouteAtVertex(points, bestSegIdx + 1);
    if (vSplit) {
      return {
        part1: vSplit[0],
        part2: vSplit[1],
        splitPoint: points[bestSegIdx + 1],
        segmentIndex: bestSegIdx,
        distanceFromRouteMeters: Number(Math.sqrt(minDistSq).toFixed(2)),
      };
    }
  }

  const splitPt = createMidPoint(
    Number(bestProjE.toFixed(2)),
    Number(bestProjN.toFixed(2)),
    bestSegIdx
  );
  const part1 = [...points.slice(0, bestSegIdx + 1), splitPt];
  const part2 = [splitPt, ...points.slice(bestSegIdx + 1)];

  return {
    part1,
    part2,
    splitPoint: splitPt,
    segmentIndex: bestSegIdx,
    distanceFromRouteMeters: Number(Math.sqrt(minDistSq).toFixed(2)),
  };
}

/**
 * Cuts a route between vertex indexA and indexB.
 * - 'remove_inside': Removes the segment(s) between indexA and indexB, returning remaining piece(s).
 * - 'keep_inside': Trims the route to keep only the sub-route from indexA to indexB.
 */
export function cutRouteSegment<T extends { easting: number; northing: number }>(
  points: T[],
  indexA: number,
  indexB: number,
  mode: 'keep_inside' | 'remove_inside' = 'remove_inside'
): T[][] {
  if (!points || points.length < 2) return [];
  const s = Math.max(0, Math.min(points.length - 1, Math.min(indexA, indexB)));
  const e = Math.max(0, Math.min(points.length - 1, Math.max(indexA, indexB)));
  if (s === e) return [points];

  if (mode === 'keep_inside') {
    const sub = points.slice(s, e + 1);
    return sub.length >= 2 ? [sub] : [];
  }

  const result: T[][] = [];
  const leftPart = points.slice(0, s + 1);
  const rightPart = points.slice(e);
  if (leftPart.length >= 2) result.push(leftPart);
  if (rightPart.length >= 2) result.push(rightPart);
  return result;
}

export interface DividedRoutePoint {
  easting: number;
  northing: number;
  distanceFromStartMeters: number;
  segmentIndex: number;
  azimuthDeg: number;
  label: string;
}

/**
 * Divides a route by either:
 * - 'count': N equal-length segments (returns N + 1 station points from 0m to totalLength)
 * - 'distance': Fixed interval in meters (e.g., every 100m, 250m, 500m) along the polyline
 */
export function divideRouteByInterval(
  points: { easting: number; northing: number }[],
  mode: 'count' | 'distance',
  value: number
): DividedRoutePoint[] {
  const metrics = calculateRouteMetrics(points);
  if (metrics.totalDistanceMeters <= 0 || points.length < 2) return [];

  const totalLen = metrics.totalDistanceMeters;
  const targetDistances: number[] = [];

  if (mode === 'count') {
    const n = Math.max(2, Math.min(200, Math.round(value)));
    const step = totalLen / n;
    for (let i = 0; i <= n; i++) {
      targetDistances.push(i === n ? totalLen : i * step);
    }
  } else {
    const step = Math.max(5, value);
    for (let d = 0; d < totalLen; d += step) {
      targetDistances.push(d);
    }
    if (
      targetDistances.length === 0 ||
      Math.abs(targetDistances[targetDistances.length - 1] - totalLen) > 0.01
    ) {
      targetDistances.push(totalLen);
    }
  }

  // Interpolate each target distance along segments
  const result: DividedRoutePoint[] = [];
  let segIdx = 0;
  let segStartDist = 0;

  for (let k = 0; k < targetDistances.length; k++) {
    const d = targetDistances[k];
    while (
      segIdx < metrics.segments.length - 1 &&
      segStartDist + metrics.segments[segIdx].distanceMeters < d - 1e-6
    ) {
      segStartDist += metrics.segments[segIdx].distanceMeters;
      segIdx++;
    }

    const seg = metrics.segments[segIdx];
    const localDist = Math.max(0, d - segStartDist);
    const ratio = seg.distanceMeters > 0 ? Math.min(1, localDist / seg.distanceMeters) : 0;
    const easting = Number((seg.fromEasting + (seg.toEasting - seg.fromEasting) * ratio).toFixed(2));
    const northing = Number(
      (seg.fromNorthing + (seg.toNorthing - seg.fromNorthing) * ratio).toFixed(2)
    );

    result.push({
      easting,
      northing,
      distanceFromStartMeters: Number(d.toFixed(1)),
      segmentIndex: segIdx,
      azimuthDeg: seg.azimuthDeg,
      label: k === 0 ? 'START (0m)' : `STA ${k} (${Math.round(d)}m)`,
    });
  }

  return result;
}

/**
 * Inserts division interval boundaries directly into the polyline's vertices (`isSegmentNode: true`, `segmentIndex`)
 * without generating dot/waypoint labels, so divided segments remain a continuous line that is easy to Split or Cut.
 */
export function subdivideRouteIntoMarkedSegments<
  T extends {
    id: string;
    easting: number;
    northing: number;
    label?: string;
    segmentIndex?: number;
    isSegmentNode?: boolean;
  }
>(
  points: T[],
  mode: 'count' | 'distance',
  value: number
): {
  points: T[];
  divisionMarkers: DividedRoutePoint[];
} {
  const divisionMarkers = divideRouteByInterval(points, mode, value).map((mk) => ({
    ...mk,
    label: '',
  }));
  if (divisionMarkers.length < 2 || points.length < 2) {
    return { points, divisionMarkers };
  }

  const metrics = calculateRouteMetrics(points);
  const newPoints: T[] = [];
  let divPtr = 1; // internal division stations: 1 .. divisionMarkers.length - 2

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const currentSegIdx = Math.max(1, divPtr);
    newPoints.push({
      ...pt,
      label: undefined,
      segmentIndex: currentSegIdx,
      isSegmentNode: true,
    });

    if (i < metrics.segments.length) {
      const seg = metrics.segments[i];
      const segEndDist = seg.cumulativeDistanceMeters;
      while (
        divPtr < divisionMarkers.length - 1 &&
        divisionMarkers[divPtr].distanceFromStartMeters <= segEndDist + 1e-4
      ) {
        const dm = divisionMarkers[divPtr];
        const distToStart = Math.hypot(dm.easting - pt.easting, dm.northing - pt.northing);
        const nextPt = points[i + 1];
        const distToEnd = Math.hypot(dm.easting - nextPt.easting, dm.northing - nextPt.northing);

        if (distToStart > 0.5 && distToEnd > 0.5) {
          newPoints.push({
            ...pt,
            id: `${pt.id}-div-${divPtr}`,
            easting: dm.easting,
            northing: dm.northing,
            label: undefined,
            segmentIndex: divPtr + 1,
            isSegmentNode: true,
          });
        }
        divPtr++;
      }
    }
  }

  return { points: newPoints, divisionMarkers };
}

/**
 * Erases a vertex at vertexIndex from a route or polygon.
 */
export function eraseRouteVertex<T extends { easting: number; northing: number }>(
  points: T[],
  vertexIndex: number
): T[] {
  if (!points || vertexIndex < 0 || vertexIndex >= points.length) return points || [];
  return points.filter((_, idx) => idx !== vertexIndex);
}

export interface PolygonAreaResult {
  areaSqMeters: number;
  areaAre: number;
  areaHectares: number;
  areaSqKm: number;
  perimeterMeters: number;
  perimeterKm: number;
  centroid: { easting: number; northing: number };
  vertexCount: number;
  formattedSummary: string;
}

/**
 * Calculates planar UTM polygon area (using Gauss's Shoelace formula),
 * perimeter, and geometric centroid.
 */
export function calculatePolygonAreaAndPerimeter(
  points: { easting: number; northing: number }[]
): PolygonAreaResult {
  if (!points || points.length < 3) {
    const first = points?.[0] || { easting: 0, northing: 0 };
    return {
      areaSqMeters: 0,
      areaAre: 0,
      areaHectares: 0,
      areaSqKm: 0,
      perimeterMeters: 0,
      perimeterKm: 0,
      centroid: { easting: first.easting, northing: first.northing },
      vertexCount: points ? points.length : 0,
      formattedSummary: '0 m² (0.00 ha)',
    };
  }

  const n = points.length;
  let signedDoubleArea = 0;
  let perimeter = 0;
  let cx = 0;
  let cy = 0;

  // Use first vertex as local origin to avoid floating-point cancellation on large UTM coordinates
  const originE = points[0].easting;
  const originN = points[0].northing;

  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];

    const x1 = p1.easting - originE;
    const y1 = p1.northing - originN;
    const x2 = p2.easting - originE;
    const y2 = p2.northing - originN;

    const cross = x1 * y2 - x2 * y1;
    signedDoubleArea += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;

    perimeter += calculateUtmDistance(p1.easting, p1.northing, p2.easting, p2.northing);
  }

  const areaSqMeters = Math.abs(signedDoubleArea) / 2;
  const areaAre = areaSqMeters / 100;
  const areaHectares = areaSqMeters / 10000;
  const areaSqKm = areaSqMeters / 1000000;

  let centroidE = 0;
  let centroidN = 0;
  if (Math.abs(signedDoubleArea) > 1e-6) {
    centroidE = originE + cx / (3 * signedDoubleArea);
    centroidN = originN + cy / (3 * signedDoubleArea);
  } else {
    for (const p of points) {
      centroidE += p.easting;
      centroidN += p.northing;
    }
    centroidE /= n;
    centroidN /= n;
  }

  const primaryUnit =
    areaSqKm >= 1
      ? `${areaSqKm.toFixed(3)} km² (${areaHectares.toFixed(2)} ha)`
      : areaHectares >= 0.5
      ? `${areaHectares.toFixed(2)} ha (${Math.round(areaSqMeters).toLocaleString('id-ID')} m²)`
      : `${Math.round(areaSqMeters).toLocaleString('id-ID')} m² (${areaHectares.toFixed(4)} ha)`;

  return {
    areaSqMeters: Number(areaSqMeters.toFixed(2)),
    areaAre: Number(areaAre.toFixed(2)),
    areaHectares: Number(areaHectares.toFixed(4)),
    areaSqKm: Number(areaSqKm.toFixed(6)),
    perimeterMeters: Number(perimeter.toFixed(2)),
    perimeterKm: Number((perimeter / 1000).toFixed(4)),
    centroid: {
      easting: Number(centroidE.toFixed(2)),
      northing: Number(centroidN.toFixed(2)),
    },
    vertexCount: n,
    formattedSummary: primaryUnit,
  };
}

// ============================================================================
// 6. MAGNETIC GRATICULE SNAPPING FOR DUAL-SCREEN GEOREFERENCING (LAYAR 1 & 2)
// ============================================================================

export interface GraticuleSnapResult {
  /** Whether the cursor magnetically snapped to a graticule intersection or graticule line */
  snapped: boolean;
  /** Type of graticule geometry snapped to: 'intersection' (4-way cross), 'line_x' (Easting/Lon), 'line_y' (Northing/Lat), or 'none' */
  snapType: 'intersection' | 'line_x' | 'line_y' | 'none';
  /** Snapped raster image pixel X (or raw cursorImgX if not snapped) */
  imgX: number;
  /** Snapped raster image pixel Y (or raw cursorImgY if not snapped) */
  imgY: number;
  /** Raw unsnapped raster image pixel X */
  rawImgX: number;
  /** Raw unsnapped raster image pixel Y */
  rawImgY: number;
  /** Snapped UTM Easting (meters) */
  utmEasting: number;
  /** Snapped UTM Northing (meters) */
  utmNorthing: number;
  /** Snapped Latitude (decimal degrees) */
  lat: number;
  /** Snapped Longitude (decimal degrees) */
  lon: number;
  /** Screen-space pixel distance from the raw cursor to the snapped graticule point */
  distanceScreenPx: number;
  /** Human-readable magnetic snap label for HUD / cursor badge */
  snapLabel: string;
  /** Nearest Easting or Longitude graticule line value */
  nearestGridXValue: number;
  /** Nearest Northing or Latitude graticule line value */
  nearestGridYValue: number;
}

/**
 * Computes magnetic graticule snapping for a cursor on Layar 1 or Layar 2 during Georeferencing.
 * Supports both:
 * - 'UTM': Snaps to 1,000m (or custom interval) Easting & Northing graticule intersections and lines
 * - 'DMS': Snaps to 30" (or custom arc-second interval) Geographic Latitude & Longitude graticule intersections and lines
 */
export function computeMagneticGraticuleSnap(
  cursorImgX: number,
  cursorImgY: number,
  affineModel: AffineModel,
  gridMode: 'UTM' | 'DMS',
  canvasScale: number = 1,
  snapRadiusScreenPx: number = 24,
  options?: {
    utmIntervalMeters?: number;
    dmsIntervalArcSec?: number;
    utmZone?: number;
    isSouthHemi?: boolean;
    datum?: 'WGS84' | 'DGN95';
  }
): GraticuleSnapResult {
  const safeScale = Math.max(0.05, canvasScale);
  const zone = options?.utmZone ?? 49;
  const isSouthHemi = options?.isSouthHemi ?? true;
  const datum = options?.datum ?? 'WGS84';

  const [curE, curN] = pixelToUtmFromAffine(cursorImgX, cursorImgY, affineModel);
  const curLatLon = utmToLatLon(curE, curN, zone, isSouthHemi, datum);

  if (gridMode === 'UTM') {
    const interval = Math.max(10, options?.utmIntervalMeters ?? 1000);
    const snapE = Math.round(curE / interval) * interval;
    const snapN = Math.round(curN / interval) * interval;

    // 1. 4-Way Graticule Intersection (Simpang Easting & Northing)
    const [interPx, interPy] = utmToPixelFromAffine(snapE, snapN, affineModel);
    const distInterScreen = Math.hypot(
      (interPx - cursorImgX) * safeScale,
      (interPy - cursorImgY) * safeScale
    );

    if (distInterScreen <= snapRadiusScreenPx) {
      const interLL = utmToLatLon(snapE, snapN, zone, isSouthHemi, datum);
      return {
        snapped: true,
        snapType: 'intersection',
        imgX: Number(interPx.toFixed(1)),
        imgY: Number(interPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: snapE,
        utmNorthing: snapN,
        lat: interLL.lat,
        lon: interLL.lon,
        distanceScreenPx: Number(distInterScreen.toFixed(1)),
        snapLabel: `SNAP SIMPANG UTM: ${snapE}mE, ${snapN}mN`,
        nearestGridXValue: snapE,
        nearestGridYValue: snapN,
      };
    }

    // 2. Single Graticule Line Snap (Easting line or Northing line)
    const [lineEPx, lineEPy] = utmToPixelFromAffine(snapE, curN, affineModel);
    const distLineEScreen = Math.hypot(
      (lineEPx - cursorImgX) * safeScale,
      (lineEPy - cursorImgY) * safeScale
    );

    const [lineNPx, lineNPy] = utmToPixelFromAffine(curE, snapN, affineModel);
    const distLineNScreen = Math.hypot(
      (lineNPx - cursorImgX) * safeScale,
      (lineNPy - cursorImgY) * safeScale
    );

    const lineThreshold = snapRadiusScreenPx * 0.75;
    if (distLineEScreen <= lineThreshold && distLineEScreen <= distLineNScreen) {
      const roundedN = Math.round(curN);
      const lineELL = utmToLatLon(snapE, roundedN, zone, isSouthHemi, datum);
      return {
        snapped: true,
        snapType: 'line_x',
        imgX: Number(lineEPx.toFixed(1)),
        imgY: Number(lineEPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: snapE,
        utmNorthing: roundedN,
        lat: lineELL.lat,
        lon: lineELL.lon,
        distanceScreenPx: Number(distLineEScreen.toFixed(1)),
        snapLabel: `SNAP GARIS EASTING: ${snapE}mE (${roundedN}mN)`,
        nearestGridXValue: snapE,
        nearestGridYValue: snapN,
      };
    }

    if (distLineNScreen <= lineThreshold) {
      const roundedE = Math.round(curE);
      const lineNLL = utmToLatLon(roundedE, snapN, zone, isSouthHemi, datum);
      return {
        snapped: true,
        snapType: 'line_y',
        imgX: Number(lineNPx.toFixed(1)),
        imgY: Number(lineNPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: roundedE,
        utmNorthing: snapN,
        lat: lineNLL.lat,
        lon: lineNLL.lon,
        distanceScreenPx: Number(distLineNScreen.toFixed(1)),
        snapLabel: `SNAP GARIS NORTHING: ${snapN}mN (${roundedE}mE)`,
        nearestGridXValue: snapE,
        nearestGridYValue: snapN,
      };
    }

    return {
      snapped: false,
      snapType: 'none',
      imgX: cursorImgX,
      imgY: cursorImgY,
      rawImgX: cursorImgX,
      rawImgY: cursorImgY,
      utmEasting: Math.round(curE),
      utmNorthing: Math.round(curN),
      lat: curLatLon.lat,
      lon: curLatLon.lon,
      distanceScreenPx: Number(distInterScreen.toFixed(1)),
      snapLabel: '',
      nearestGridXValue: snapE,
      nearestGridYValue: snapN,
    };
  } else {
    // DMS (Geographic Latitude / Longitude Graticule Mode)
    const stepSec = Math.max(1, options?.dmsIntervalArcSec ?? 30);
    const snapLonSec = Math.round((curLatLon.lon * 3600) / stepSec) * stepSec;
    const snapLatSec = Math.round((curLatLon.lat * 3600) / stepSec) * stepSec;
    const snapLon = snapLonSec / 3600;
    const snapLat = snapLatSec / 3600;

    // 1. 4-Way Geographic Graticule Intersection (Simpang Lat/Long)
    const [interE, interN] = latLonToUtm(snapLat, snapLon, zone, isSouthHemi, datum);
    const [interPx, interPy] = utmToPixelFromAffine(interE, interN, affineModel);
    const distInterScreen = Math.hypot(
      (interPx - cursorImgX) * safeScale,
      (interPy - cursorImgY) * safeScale
    );

    if (distInterScreen <= snapRadiusScreenPx) {
      return {
        snapped: true,
        snapType: 'intersection',
        imgX: Number(interPx.toFixed(1)),
        imgY: Number(interPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: Number(interE.toFixed(2)),
        utmNorthing: Number(interN.toFixed(2)),
        lat: snapLat,
        lon: snapLon,
        distanceScreenPx: Number(distInterScreen.toFixed(1)),
        snapLabel: `SNAP SIMPANG GRATIKULE: ${formatDMS(snapLat, true)}, ${formatDMS(snapLon, false)}`,
        nearestGridXValue: snapLon,
        nearestGridYValue: snapLat,
      };
    }

    // 2. Single Geographic Graticule Line Snap (Longitude or Latitude line)
    const [lineLonE, lineLonN] = latLonToUtm(curLatLon.lat, snapLon, zone, isSouthHemi, datum);
    const [lineLonPx, lineLonPy] = utmToPixelFromAffine(lineLonE, lineLonN, affineModel);
    const distLineLonScreen = Math.hypot(
      (lineLonPx - cursorImgX) * safeScale,
      (lineLonPy - cursorImgY) * safeScale
    );

    const [lineLatE, lineLatN] = latLonToUtm(snapLat, curLatLon.lon, zone, isSouthHemi, datum);
    const [lineLatPx, lineLatPy] = utmToPixelFromAffine(lineLatE, lineLatN, affineModel);
    const distLineLatScreen = Math.hypot(
      (lineLatPx - cursorImgX) * safeScale,
      (lineLatPy - cursorImgY) * safeScale
    );

    const lineThreshold = snapRadiusScreenPx * 0.75;
    if (distLineLonScreen <= lineThreshold && distLineLonScreen <= distLineLatScreen) {
      return {
        snapped: true,
        snapType: 'line_x',
        imgX: Number(lineLonPx.toFixed(1)),
        imgY: Number(lineLonPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: Number(lineLonE.toFixed(2)),
        utmNorthing: Number(lineLonN.toFixed(2)),
        lat: curLatLon.lat,
        lon: snapLon,
        distanceScreenPx: Number(distLineLonScreen.toFixed(1)),
        snapLabel: `SNAP GARIS BUJUR: ${formatDMS(snapLon, false)}`,
        nearestGridXValue: snapLon,
        nearestGridYValue: snapLat,
      };
    }

    if (distLineLatScreen <= lineThreshold) {
      return {
        snapped: true,
        snapType: 'line_y',
        imgX: Number(lineLatPx.toFixed(1)),
        imgY: Number(lineLatPy.toFixed(1)),
        rawImgX: cursorImgX,
        rawImgY: cursorImgY,
        utmEasting: Number(lineLatE.toFixed(2)),
        utmNorthing: Number(lineLatN.toFixed(2)),
        lat: snapLat,
        lon: curLatLon.lon,
        distanceScreenPx: Number(distLineLatScreen.toFixed(1)),
        snapLabel: `SNAP GARIS LINTANG: ${formatDMS(snapLat, true)}`,
        nearestGridXValue: snapLon,
        nearestGridYValue: snapLat,
      };
    }

    return {
      snapped: false,
      snapType: 'none',
      imgX: cursorImgX,
      imgY: cursorImgY,
      rawImgX: cursorImgX,
      rawImgY: cursorImgY,
      utmEasting: Math.round(curE),
      utmNorthing: Math.round(curN),
      lat: curLatLon.lat,
      lon: curLatLon.lon,
      distanceScreenPx: Number(distInterScreen.toFixed(1)),
      snapLabel: '',
      nearestGridXValue: snapLon,
      nearestGridYValue: snapLat,
    };
  }
}

// ============================================================================
// ONLINE OPENTOPOMAP SLIPPY TILE & CALIBRATION UTILITIES
// ============================================================================

export interface OpenTopoTileSpec {
  key: string;
  z: number;
  x: number;
  y: number;
  url: string;
  fallbackUrl: string;
  hillshadeKey?: string;
  hillshadeUrl?: string;
  pxLeft: number;
  pyTop: number;
  pxWidth: number;
  pyHeight: number;
}

/**
 * Converts Geographic Latitude/Longitude (WGS84) to fractional Web Mercator Slippy Tile (X, Y)
 */
export function latLonToTileXY(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const n = Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * n;
  const latRad = (clampedLat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

/**
 * Converts Web Mercator Slippy Tile (X, Y) corner back to Geographic Latitude/Longitude (WGS84)
 */
export function tileXYToLatLon(tileX: number, tileY: number, zoom: number): { lat: number; lon: number } {
  const n = Math.pow(2, zoom);
  const lon = (tileX / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * tileY) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lon };
}

/**
 * Computes the visible OpenTopoMap / Esri World Imagery slippy tiles and their exact calibrated pixel bounds on the map canvas
 */
export function getVisibleOpenTopoTiles(
  calibration: MapCalibration,
  viewportMapBounds: { minPx: number; maxPx: number; minPy: number; maxPy: number },
  canvasScale: number = 0.5,
  provider: OnlineTileProvider = 'opentopomap'
): OpenTopoTileSpec[] {
  const w = calibration.widthPixels || 2519;
  const h = calibration.heightPixels || 3779;

  // Clamp visible pixel bounds to a wide margin around the calibrated sheet so surrounding online basemap tiles render smoothly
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

  // Determine optimal slippy tile zoom level (2..providerMaxNativeZoom) based on canvas zoom scale
  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  let zoom = 14;
  if (canvasScale >= 1.2) zoom = 16;
  else if (canvasScale >= 0.55) zoom = 15;
  else if (canvasScale >= 0.25) zoom = 14;
  else if (canvasScale >= 0.1) zoom = 12;
  else if (canvasScale >= 0.03) zoom = 9;
  else zoom = 6;
  zoom = Math.min(maxNativeZoom, zoom);

  const tlTile = latLonToTileXY(northLat, westLon, zoom);
  const brTile = latLonToTileXY(southLat, eastLon, zoom);

  let startX = Math.floor(Math.min(tlTile.x, brTile.x));
  let endX = Math.floor(Math.max(tlTile.x, brTile.x));
  let startY = Math.floor(Math.min(tlTile.y, brTile.y));
  let endY = Math.floor(Math.max(tlTile.y, brTile.y));

  // Cap tile count to at most 7x7 = 49 tiles by stepping down zoom if viewport is huge
  while ((endX - startX + 1) * (endY - startY + 1) > 49 && zoom > 2) {
    zoom -= 1;
    const tl = latLonToTileXY(northLat, westLon, zoom);
    const br = latLonToTileXY(southLat, eastLon, zoom);
    startX = Math.floor(Math.min(tl.x, br.x));
    endX = Math.floor(Math.max(tl.x, br.x));
    startY = Math.floor(Math.min(tl.y, br.y));
    endY = Math.floor(Math.max(tl.y, br.y));
  }

  const subdomains = ['a', 'b', 'c'];
  const tiles: OpenTopoTileSpec[] = [];
  const maxTileIdx = Math.pow(2, zoom);
  const clampedStartY = Math.max(0, Math.min(maxTileIdx - 1, startY));
  const clampedEndY = Math.max(0, Math.min(maxTileIdx - 1, endY));

  for (let tx = startX; tx <= endX; tx++) {
    const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
    for (let ty = clampedStartY; ty <= clampedEndY; ty++) {
      const nw = tileXYToLatLon(tx, ty, zoom);
      const se = tileXYToLatLon(tx + 1, ty + 1, zoom);

      const [nwE, nwN] = latLonToUtm(nw.lat, nw.lon, calibration.zone, isSouth);
      const [seE, seN] = latLonToUtm(se.lat, se.lon, calibration.zone, isSouth);

      const [px1, py1] = utmToPixel(nwE, nwN, calibration);
      const [px2, py2] = utmToPixel(seE, seN, calibration);

      const sub = subdomains[Math.abs(wrappedTx + ty) % subdomains.length];
      const topoUrl = `https://${sub}.tile.opentopomap.org/${zoom}/${wrappedTx}/${ty}.png`;
      // Esri World Imagery (Satellite), World Topo Map, World Hillshade, & BIG RBI use /{z}/{y}/{x} order
      const esriImageryUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const esriTopoUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const esriHillshadeUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const rbiBigUrl = buildBigRbiTileUrl(zoom, wrappedTx, ty);

      const primaryUrl =
        provider === 'esri_world_imagery'
          ? esriImageryUrl
          : provider === 'terrain_hillshade'
          ? esriTopoUrl
          : provider === 'rbi_big'
          ? rbiBigUrl
          : topoUrl;

      tiles.push({
        key: `${provider}-${zoom}-${wrappedTx}-${ty}`,
        z: zoom,
        x: wrappedTx,
        y: ty,
        url: primaryUrl,
        fallbackUrl: primaryUrl,
        ...(provider === 'terrain_hillshade'
          ? {
              hillshadeKey: `terrain_hillshade_relief-${zoom}-${tx}-${ty}`,
              hillshadeUrl: esriHillshadeUrl,
            }
          : {}),
        pxLeft: Math.min(px1, px2),
        pyTop: Math.min(py1, py2),
        pxWidth: Math.abs(px2 - px1) + 0.75, // slight overlap prevents 1px seam
        pyHeight: Math.abs(py2 - py1) + 0.75,
      });
    }
  }

  return tiles;
}

export interface OpenTopoPrintTileSpec {
  key: string;
  z: number;
  x: number;
  y: number;
  url: string;
  fallbackUrl: string;
  hillshadeKey?: string;
  hillshadeUrl?: string;
  /** Normalized [0..1] X position within the target UTM bounding box */
  normLeft: number;
  /** Normalized [0..1] Y position within the target UTM bounding box (0 = maxN top, 1 = minN bottom) */
  normTop: number;
  /** Normalized width relative to target UTM width */
  normWidth: number;
  /** Normalized height relative to target UTM height */
  normHeight: number;
}

/**
 * Computes the OpenTopoMap slippy tiles covering an arbitrary UTM bounding box
 * (such as an A4 1:25.000 print neatline) along with their normalized [0..1]
 * coordinates inside the target rectangle for direct high-DPI print rendering.
 */
export function getOpenTopoTilesForUtmBounds(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  zone: number,
  isSouthHemi: boolean,
  preferredZoom: number = 15,
  provider: OnlineTileProvider = 'opentopomap',
  maxTiles: number = 49,
  minZoom?: number,
  datum: GeodeticDatum = 'WGS84'
): OpenTopoPrintTileSpec[] {
  const geoBounds = resolvePrintCanvasGeodeticBounds(
    boundsUtm,
    zone,
    isSouthHemi,
    datum,
    'EPSG:3857'
  );
  const {
    north: northLat,
    south: southLat,
    west: westLon,
    east: eastLon,
    mercatorNorm,
  } = geoBounds;

  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  let zoom = Math.max(2, Math.min(maxNativeZoom, Math.round(preferredZoom)));
  let tlTile = latLonToTileXY(northLat, westLon, zoom);
  let brTile = latLonToTileXY(southLat, eastLon, zoom);

  let startX = Math.floor(Math.min(tlTile.x, brTile.x));
  let endX = Math.floor(Math.max(tlTile.x, brTile.x));
  let startY = Math.floor(Math.min(tlTile.y, brTile.y));
  let endY = Math.floor(Math.max(tlTile.y, brTile.y));

  // Cap tile count to at most maxTiles (49 for quick preview, up to 300 for high-res print export),
  // but never drop below minZoom when specified (e.g. minZoom = 15 for Dynamic Zoom Forcing),
  // while also respecting provider maxNativeZoom (e.g. 16 for BIG RBI)
  const effectiveMinZoom = minZoom !== undefined ? Math.max(2, Math.min(maxNativeZoom, minZoom)) : 2;
  while ((endX - startX + 1) * (endY - startY + 1) > maxTiles && zoom > effectiveMinZoom) {
    zoom -= 1;
    tlTile = latLonToTileXY(northLat, westLon, zoom);
    brTile = latLonToTileXY(southLat, eastLon, zoom);
    startX = Math.floor(Math.min(tlTile.x, brTile.x));
    endX = Math.floor(Math.max(tlTile.x, brTile.x));
    startY = Math.floor(Math.min(tlTile.y, brTile.y));
    endY = Math.floor(Math.max(tlTile.y, brTile.y));
  }

  const subdomains = ['a', 'b', 'c'];
  const tiles: OpenTopoPrintTileSpec[] = [];
  const maxTileIdx = Math.pow(2, zoom);
  const clampedStartY = Math.max(0, Math.min(maxTileIdx - 1, startY));
  const clampedEndY = Math.max(0, Math.min(maxTileIdx - 1, endY));

  for (let tx = startX; tx <= endX; tx++) {
    const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
    for (let ty = clampedStartY; ty <= clampedEndY; ty++) {
      const nw = tileXYToLatLon(tx, ty, zoom);
      const se = tileXYToLatLon(tx + 1, ty + 1, zoom);

      const tileMinMercX = lonToMercatorNormX(nw.lon);
      const tileMaxMercX = lonToMercatorNormX(se.lon);
      const tileMinMercY = latToMercatorNormY(nw.lat);
      const tileMaxMercY = latToMercatorNormY(se.lat);

      const normLeft = (tileMinMercX - mercatorNorm.minX) / mercatorNorm.spanX;
      const normTop = (tileMinMercY - mercatorNorm.minY) / mercatorNorm.spanY;
      const normWidth = (tileMaxMercX - tileMinMercX) / mercatorNorm.spanX;
      const normHeight = (tileMaxMercY - tileMinMercY) / mercatorNorm.spanY;

      const sub = subdomains[Math.abs(wrappedTx + ty) % subdomains.length];
      const topoUrl = `https://${sub}.tile.opentopomap.org/${zoom}/${wrappedTx}/${ty}.png`;
      const esriImageryUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const esriTopoUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const esriHillshadeUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      const rbiBigUrl = buildBigRbiTileUrl(zoom, wrappedTx, ty);

      const primaryUrl =
        provider === 'esri_world_imagery'
          ? esriImageryUrl
          : provider === 'terrain_hillshade'
          ? esriTopoUrl
          : provider === 'rbi_big'
          ? rbiBigUrl
          : topoUrl;

      tiles.push({
        key: `${provider}-${zoom}-${wrappedTx}-${ty}`,
        z: zoom,
        x: wrappedTx,
        y: ty,
        url: primaryUrl,
        fallbackUrl: primaryUrl,
        ...(provider === 'terrain_hillshade'
          ? {
              hillshadeKey: `terrain_hillshade_relief-${zoom}-${tx}-${ty}`,
              hillshadeUrl: esriHillshadeUrl,
            }
          : {}),
        normLeft,
        normTop,
        normWidth,
        normHeight,
      });
    }
  }

  return tiles;
}

export interface ResolvedPrintTileEntry<TEntry> {
  kind: 'exact' | 'parent';
  entry: TEntry;
  sourceZ: number;
  sourceX: number;
  sourceY: number;
  sxNorm: number;
  syNorm: number;
  swNorm: number;
  shNorm: number;
}

/**
 * Resolves a print tile entry from an in-memory tile cache, automatically falling back to
 * already-cached parent zoom tiles (e.g. Z14/Z13 tiles visible on the active map view when
 * Z15/Z16 RBI/online tiles time out or fail) and computing the exact normalized source crop rect.
 */
export function resolvePrintTileWithParentFallback<TEntry>(
  tile: { key: string; z: number; x: number; y: number },
  keyPrefix: string,
  lookup: (key: string) => TEntry | undefined,
  isUsable: (entry: TEntry) => boolean,
  maxParentLevels: number = 8
): ResolvedPrintTileEntry<TEntry> | null {
  const exact = lookup(tile.key);
  if (exact && isUsable(exact)) {
    return {
      kind: 'exact',
      entry: exact,
      sourceZ: tile.z,
      sourceX: tile.x,
      sourceY: tile.y,
      sxNorm: 0,
      syNorm: 0,
      swNorm: 1,
      shNorm: 1,
    };
  }

  const maxDz = Math.min(maxParentLevels, Math.max(0, tile.z - 2));
  for (let dz = 1; dz <= maxDz; dz++) {
    const pZ = tile.z - dz;
    const scaleFactor = Math.pow(2, dz);
    const maxIdx = Math.pow(2, pZ);
    const rawPTx = Math.floor(tile.x / scaleFactor);
    const pTx = ((rawPTx % maxIdx) + maxIdx) % maxIdx;
    const pTy = Math.max(0, Math.min(maxIdx - 1, Math.floor(tile.y / scaleFactor)));
    const pKey = `${keyPrefix}-${pZ}-${pTx}-${pTy}`;
    const pEntry = lookup(pKey);
    if (pEntry && isUsable(pEntry)) {
      const subSize = 1 / scaleFactor;
      const rawWrappedX = ((tile.x % Math.pow(2, tile.z)) + Math.pow(2, tile.z)) % Math.pow(2, tile.z);
      const sxNorm = (rawWrappedX - Math.floor(rawWrappedX / scaleFactor) * scaleFactor) / scaleFactor;
      const syNorm = (tile.y - pTy * scaleFactor) / scaleFactor;
      return {
        kind: 'parent',
        entry: pEntry,
        sourceZ: pZ,
        sourceX: pTx,
        sourceY: pTy,
        sxNorm: Math.max(0, Math.min(1 - subSize, sxNorm)),
        syNorm: Math.max(0, Math.min(1 - subSize, syNorm)),
        swNorm: subSize,
        shNorm: subSize,
      };
    }
  }

  return null;
}

/**
 * Extracts `{ provider, z, x, y }` from standard basemap tile cache keys (`${provider}-${z}-${x}-${y}`).
 */
export function parseTileProviderFromKey(key: string): OnlineTileProvider {
  if (key.startsWith('rbi_big-')) return 'rbi_big';
  if (key.startsWith('esri_world_imagery-')) return 'esri_world_imagery';
  if (key.startsWith('terrain_hillshade-')) return 'terrain_hillshade';
  return 'opentopomap';
}

/**
 * Generates deduplicated coarser parent tile specs (`z - dz`) for any print tiles that failed or
 * timed out at high resolution so print exports still have a real basemap fallback.
 */
export function buildFallbackParentTileSpecsForPrint(
  missingTiles: Array<{ key: string; z: number; x: number; y: number }>,
  zoomStepBack: number = 2
): Array<{ key: string; url: string; fallbackUrl?: string; hillshadeKey?: string; hillshadeUrl?: string }> {
  const dedup = new Map<
    string,
    { key: string; url: string; fallbackUrl?: string; hillshadeKey?: string; hillshadeUrl?: string }
  >();
  for (const t of missingTiles) {
    const targetZ = Math.max(10, t.z - Math.max(1, zoomStepBack));
    if (targetZ >= t.z) continue;
    const dz = t.z - targetZ;
    const scaleFactor = Math.pow(2, dz);
    const pTx = Math.floor(t.x / scaleFactor);
    const pTy = Math.floor(t.y / scaleFactor);
    const provider = parseTileProviderFromKey(t.key);
    const built = buildTileUrlAndFallbacks(targetZ, pTx, pTy, provider);
    if (!dedup.has(built.cacheKey)) {
      dedup.set(built.cacheKey, {
        key: built.cacheKey,
        url: built.primaryUrl,
        fallbackUrl: built.fallbackUrl,
        ...(built.hillshadeKey && built.hillshadeUrl
          ? { hillshadeKey: built.hillshadeKey, hillshadeUrl: built.hillshadeUrl }
          : {}),
      });
    }
  }
  return Array.from(dedup.values());
}

/**
 * Creates a 1:25.000 calibrated MapCalibration centered at any Geographic Lat/Lon
 * for adding a new Online OpenTopoMap tactical sheet.
 */
export function createCustomOpenTopoMapCalibration(
  title: string,
  centerLat: number,
  centerLon: number,
  widthMeters: number = 8000,
  heightMeters: number = 12000
): MapCalibration {
  const autoZone = detectUtmZoneFromLatLon(centerLat, centerLon);
  const isSouth = autoZone.hemisphere === 'S';
  const [centerE, centerN] = latLonToUtm(centerLat, centerLon, autoZone.zone, isSouth);

  const upperLeftX = Math.round((centerE - widthMeters / 2) / 100) * 100;
  const lowerRightX = Math.round((centerE + widthMeters / 2) / 100) * 100;
  const upperLeftY = Math.round((centerN + heightMeters / 2) / 100) * 100;
  const lowerRightY = Math.round((centerN - heightMeters / 2) / 100) * 100;

  const pixelsPerKm = 314.88; // Standard 200 DPI 1:25.000 scale
  const widthPixels = Math.round(((lowerRightX - upperLeftX) / 1000) * pixelsPerKm);
  const heightPixels = Math.round(((upperLeftY - lowerRightY) / 1000) * pixelsPerKm);

  const ulLL = utmToLatLon(upperLeftX, upperLeftY, autoZone.zone, isSouth);
  const lrLL = utmToLatLon(lowerRightX, lowerRightY, autoZone.zone, isSouth);
  const bboxAreaSqKm = Number(
    (((lowerRightX - upperLeftX) / 1000) * ((upperLeftY - lowerRightY) / 1000)).toFixed(3)
  );

  return {
    name: title,
    description: `Peta Topografi Online OpenTopoMap 1:25.000 (${autoZone.zone}${autoZone.hemisphere})`,
    upperLeftX,
    upperLeftY,
    lowerRightX,
    lowerRightY,
    widthPixels,
    heightPixels,
    westLongitude: formatDMS(ulLL.lon, false),
    northLatitude: formatDMS(ulLL.lat, true),
    eastLongitude: formatDMS(lrLL.lon, false),
    southLatitude: formatDMS(lrLL.lat, true),
    ulCornerLongitude: formatDMS(ulLL.lon, false),
    ulCornerLatitude: formatDMS(ulLL.lat, true),
    urCornerLongitude: formatDMS(lrLL.lon, false),
    urCornerLatitude: formatDMS(ulLL.lat, true),
    lrCornerLongitude: formatDMS(lrLL.lon, false),
    lrCornerLatitude: formatDMS(lrLL.lat, true),
    llCornerLongitude: formatDMS(ulLL.lon, false),
    llCornerLatitude: formatDMS(lrLL.lat, true),
    projDesc: `UTM Zone ${autoZone.zone}${autoZone.hemisphere} / WGS84`,
    projDatum: 'WGS84',
    projUnits: 'meters',
    epsgCode: autoZone.epsgWGS84,
    bboxAreaSqKm,
    zone: autoZone.zone,
    hemisphere: autoZone.hemisphere,
    magneticDeclinationDeg: 0.7833,
    pixelRef0: [0, 0],
    pixelRef1: [widthPixels, heightPixels],
    utmRef0: [upperLeftX, upperLeftY],
    utmRef1: [lowerRightX, lowerRightY],
    pixelsPerKm,
  };
}

export interface OpenTopoPrintAttribution {
  active: boolean;
  mode: 'opentopo_only' | 'raster_overlay_opentopo' | 'raster_only';
  provider: OnlineTileProvider;
  watermarkText: string;
  footerCreditText: string;
  licenseSummary: string;
}

/**
 * Computes the official cartographic origin & usage license attribution/watermark
 * when OpenTopoMap, Esri World Imagery, or Terrain Hillshade (Clean Topo) is used for printing.
 * Designed for compact, non-intrusive placement along the bottom-right inner neatline edge and Box 3 footer.
 */
export function getOpenTopoPrintAttribution(options: {
  useOpenTopoForPrint: boolean;
  printMapSourceMode: 'raster_overlay_opentopo' | 'opentopo_only' | 'raster_only';
  provider?: OnlineTileProvider;
  hasRasterOverlay?: boolean;
}): OpenTopoPrintAttribution {
  const provider = options.provider || 'opentopomap';
  if (!options.useOpenTopoForPrint) {
    return {
      active: false,
      mode: options.printMapSourceMode,
      provider,
      watermarkText: '',
      footerCreditText: '',
      licenseSummary: '',
    };
  }

  const isOverlay =
    options.printMapSourceMode === 'raster_overlay_opentopo' && Boolean(options.hasRasterOverlay);

  if (provider === 'esri_world_imagery') {
    return {
      active: true,
      mode: options.printMapSourceMode,
      provider: 'esri_world_imagery',
      watermarkText: isOverlay
        ? 'Peta Satelit & Izin: © Esri, Maxar, Earthstar Geographics, and the GIS User Community + Overlay Peta Raster'
        : 'Sumber & Izin Peta: © Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      footerCreditText: '• IZIN PETA: © Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      licenseSummary: '© Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    };
  }

  if (provider === 'terrain_hillshade') {
    return {
      active: true,
      mode: options.printMapSourceMode,
      provider: 'terrain_hillshade',
      watermarkText: isOverlay
        ? 'Peta Dasar & Izin: © Esri — World Hillshade & World Topo Map + Overlay Peta Raster'
        : 'Sumber & Izin Peta: © Esri — World Hillshade & World Topo Map (Esri, USGS, NOAA)',
      footerCreditText: '• IZIN PETA: © Esri — World Hillshade & World Topo Map',
      licenseSummary: '© Esri — World Hillshade & World Topographic Map (Esri, HERE, Garmin, USGS, NOAA)',
    };
  }

  if (provider === 'rbi_big') {
    return {
      active: true,
      mode: options.printMapSourceMode,
      provider: 'rbi_big',
      watermarkText: isOverlay
        ? 'Peta Dasar & Izin: © Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia + Overlay Peta Raster'
        : 'Sumber & Izin Peta: © Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia',
      footerCreditText: '• IZIN PETA: © Badan Informasi Geospasial (BIG) — RBI',
      licenseSummary: '© Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia (LOD 0–16, EPSG:3857)',
    };
  }

  return {
    active: true,
    mode: options.printMapSourceMode,
    provider: 'opentopomap',
    watermarkText: isOverlay
      ? 'Peta Dasar & Izin: © OpenTopoMap (CC-BY-SA) | Data: © OpenStreetMap contributors, SRTM'
      : 'Sumber & Izin Peta: © OpenTopoMap (CC-BY-SA) | Data: © OpenStreetMap contributors, SRTM',
    footerCreditText: '• IZIN PETA: © OpenTopoMap (CC-BY-SA) / OSM, SRTM',
    licenseSummary:
      'Peta: © OpenTopoMap (CC-BY-SA 3.0) • Data: © OpenStreetMap contributors (ODbL), SRTM',
  };
}

export interface PrintCornerCoordinateItem {
  cornerId: 'NW' | 'NE' | 'SW' | 'SE';
  cornerNameId: string;
  easting: number;
  northing: number;
  lat: number;
  lon: number;
  eastingText: string;
  northingText: string;
  latDms: string;
  lonDms: string;
  utmText: string;
  dmsText: string;
  primaryText: string;
  secondaryText: string;
  /** Vertical text lines (Easting & Longitude) placed vertically inside the map corner */
  verticalTexts: string[];
  /** Horizontal text lines (Northing & Latitude) placed horizontally inside the map corner */
  horizontalTexts: string[];
  /** Font scale ratio relative to main graticule font (< 1.0 so corner font is smaller than main graticule) */
  fontScaleRatio: number;
  /** Main graticule reference font size in print layout pixels */
  mainGraticuleFontPx: number;
  /** Corner coordinate font size in print layout pixels (strictly smaller than mainGraticuleFontPx) */
  cornerFontPx: number;
  /** High-legibility font weight ('800' extra-bold) */
  fontWeight: '800';
  /** High-contrast white halo stroke width in pixels */
  haloStrokeWidthPx: number;
  /** Drop shadow blur radius for clear readability without zooming */
  shadowBlurPx: number;
  /** Visibility flags: hidden on main navigation canvas, visible only in Print Mode & exported PDF/Image */
  visibleOnMainCanvas: false;
  visibleInPrintModeOnly: true;
  /** Placement location: inner corner of map neatline */
  placement: 'inner_corner';
}

export interface PrintFourCornerCoordinates {
  nw: PrintCornerCoordinateItem;
  ne: PrintCornerCoordinateItem;
  sw: PrintCornerCoordinateItem;
  se: PrintCornerCoordinateItem;
  fontScaleRatio: number;
  mainGraticuleFontPx: number;
  cornerFontPx: number;
  fontWeight: '800';
  haloStrokeWidthPx: number;
  shadowBlurPx: number;
  visibleOnMainCanvas: false;
  visibleInPrintModeOnly: true;
  placement: 'inner_corner';
  all: [
    PrintCornerCoordinateItem,
    PrintCornerCoordinateItem,
    PrintCornerCoordinateItem,
    PrintCornerCoordinateItem,
  ];
}

/**
 * Computes exact boundary coordinates for all 4 inner corners of the printed map neatline:
 * - NW (Pojok Kiri Atas / Barat Laut): (minE, maxN)
 * - NE (Pojok Kanan Atas / Timur Laut): (maxE, maxN)
 * - SW (Pojok Kiri Bawah / Barat Daya): (minE, minN)
 * - SE (Pojok Kanan Bawah / Tenggara): (maxE, minN)
 *
 * Visibility & Styling Rules:
 * 1. Hidden from the main navigation canvas (`visibleOnMainCanvas: false`).
 * 2. Rendered ONLY in the Print Menu preview (`MapCropPrintModal`) and final exported PDF/Image (`visibleInPrintModeOnly: true`).
 * 3. Font size is smaller than the main Graticule font (`fontScaleRatio = 0.8`, `cornerFontPx = 10` vs `mainGraticuleFontPx = 12.5`),
 *    paired with extra-bold weight (`800`), thick white halo casing (`4.5px`), and contrast shadow (`2.5px`) for instant legibility without zooming.
 */
export function getPrintCornerCoordinates(
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: 'WGS84' | 'DGN95' = 'WGS84',
  coordDisplayMode: 'UTM' | 'GEO' | 'BOTH' | 'NONE' = 'UTM',
  overrideCornerLatLons?: {
    nw: { lat: number; lon: number };
    ne: { lat: number; lon: number };
    sw: { lat: number; lon: number };
    se: { lat: number; lon: number };
  }
): PrintFourCornerCoordinates {
  const minE = Math.min(boundsUtm.minE, boundsUtm.maxE);
  const maxE = Math.max(boundsUtm.minE, boundsUtm.maxE);
  const minN = Math.min(boundsUtm.minN, boundsUtm.maxN);
  const maxN = Math.max(boundsUtm.minN, boundsUtm.maxN);

  const mainGraticuleFontPx = 12.5;
  const fontScaleRatio = 0.8; // 80% of main graticule font size (strictly smaller than main graticule)
  const cornerFontPx = Number((mainGraticuleFontPx * fontScaleRatio).toFixed(2)); // 10px (< 11.5px..12.5px main graticule)
  const fontWeight = '800' as const;
  const haloStrokeWidthPx = 4.5;
  const shadowBlurPx = 2.5;

  const buildCorner = (
    cornerId: 'NW' | 'NE' | 'SW' | 'SE',
    cornerNameId: string,
    defaultE: number,
    defaultN: number,
    overrideLL?: { lat: number; lon: number }
  ): PrintCornerCoordinateItem => {
    const latLon = overrideLL
      ? { lat: overrideLL.lat, lon: overrideLL.lon }
      : utmToLatLon(defaultE, defaultN, zone, isSouthHemi, datum);
    const [rawE, rawN] = overrideLL
      ? latLonToUtm(overrideLL.lat, overrideLL.lon, zone, isSouthHemi, datum)
      : [defaultE, defaultN];
    const easting = Math.round(rawE);
    const northing = Math.round(rawN);
    const { lat, lon } = latLon;
    const eastingText = `${easting} mE`;
    const northingText = `${northing} mN`;
    const latDms = formatDMS(lat, true);
    const lonDms = formatDMS(lon, false);
    const utmText = `${eastingText}, ${northingText}`;
    const dmsText = `${latDms}, ${lonDms}`;

    let primaryText = '';
    let secondaryText = '';
    const verticalTexts: string[] = [];
    const horizontalTexts: string[] = [];

    if (coordDisplayMode === 'UTM') {
      primaryText = utmText;
      verticalTexts.push(eastingText);
      horizontalTexts.push(northingText);
    } else if (coordDisplayMode === 'GEO') {
      primaryText = dmsText;
      verticalTexts.push(lonDms);
      horizontalTexts.push(latDms);
    } else if (coordDisplayMode === 'BOTH') {
      primaryText = utmText;
      secondaryText = dmsText;
      verticalTexts.push(eastingText, lonDms);
      horizontalTexts.push(northingText, latDms);
    }

    return {
      cornerId,
      cornerNameId,
      easting,
      northing,
      lat,
      lon,
      eastingText,
      northingText,
      latDms,
      lonDms,
      utmText,
      dmsText,
      primaryText,
      secondaryText,
      verticalTexts,
      horizontalTexts,
      fontScaleRatio,
      mainGraticuleFontPx,
      cornerFontPx,
      fontWeight,
      haloStrokeWidthPx,
      shadowBlurPx,
      visibleOnMainCanvas: false,
      visibleInPrintModeOnly: true,
      placement: 'inner_corner',
    };
  };

  const nw = buildCorner('NW', 'Kiri Atas (BL)', minE, maxN, overrideCornerLatLons?.nw);
  const ne = buildCorner('NE', 'Kanan Atas (TL)', maxE, maxN, overrideCornerLatLons?.ne);
  const sw = buildCorner('SW', 'Kiri Bawah (BD)', minE, minN, overrideCornerLatLons?.sw);
  const se = buildCorner('SE', 'Kanan Bawah (TG)', maxE, minN, overrideCornerLatLons?.se);

  return {
    nw,
    ne,
    sw,
    se,
    fontScaleRatio,
    mainGraticuleFontPx,
    cornerFontPx,
    fontWeight,
    haloStrokeWidthPx,
    shadowBlurPx,
    visibleOnMainCanvas: false,
    visibleInPrintModeOnly: true,
    placement: 'inner_corner',
    all: [nw, ne, sw, se],
  };
}

export type SpatialManagementFilter =
  | 'all'
  | 'waypoint'
  | 'landmark'
  | 'line_track_route'
  | 'area';

export interface SpatialManagementRowItem {
  id: string;
  objectKind: 'waypoint' | 'line_track_route' | 'area';
  categoryGroupLabel: 'WAYPOINT & LANDMARK' | 'LINE / TRACK / ROUTE' | 'AREA (POLIGON)';
  badgeLabel: string;
  subBadgeLabel: string;
  name: string;
  color: string;
  visible: boolean;
  isLandmark?: boolean;
  isImported?: boolean;
  primaryCoordOrMetric: string;
  secondaryDetail: string;
  tertiaryDetail: string;
  focusUtm: [number, number];
  pointCount: number;
}

export function buildSpatialManagementRows(params: {
  builtinWaypoints: {
    id: string;
    name: string;
    category: string;
    utmEasting: number;
    utmNorthing: number;
    elevationMeters?: number;
    description?: string;
    color?: string;
    isCustom?: boolean;
    visible?: boolean;
  }[];
  customWaypoints: {
    id: string;
    name: string;
    category: string;
    utmEasting: number;
    utmNorthing: number;
    elevationMeters?: number;
    description?: string;
    color?: string;
    isCustom?: boolean;
    visible?: boolean;
  }[];
  routes: {
    id: string;
    name: string;
    lineType?: string;
    color: string;
    visible: boolean;
    points: { easting: number; northing: number }[];
    totalDistanceMeters: number;
    description?: string;
  }[];
  areas: {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    points: { easting: number; northing: number }[];
    areaSqMeters: number;
    areaHectares: number;
    areaSqKm: number;
    perimeterMeters: number;
    centroidUtm: [number, number];
    description?: string;
  }[];
  filter?: SpatialManagementFilter;
  searchQuery?: string;
  zone?: number;
  isSouthHemi?: boolean;
}): SpatialManagementRowItem[] {
  const {
    builtinWaypoints,
    customWaypoints,
    routes,
    areas,
    filter = 'all',
    searchQuery = '',
    zone = 49,
    isSouthHemi = true,
  } = params;

  const q = searchQuery.trim().toLowerCase();
  const rows: SpatialManagementRowItem[] = [];

  // 1. Waypoints & Landmarks (Custom Waypoints first so newly added/imported waypoints appear at the top)
  if (filter === 'all' || filter === 'waypoint' || filter === 'landmark') {
    const wpEntries = [
      ...customWaypoints.map((w) => ({ wp: w, isLandmark: false })),
      ...builtinWaypoints.map((w) => ({ wp: w, isLandmark: true })),
    ];

    for (const { wp, isLandmark } of wpEntries) {
      if (filter === 'landmark' && !isLandmark) continue;
      if (filter === 'waypoint' && isLandmark) continue;

      const romer = computeRomerReading(wp.utmEasting, wp.utmNorthing);
      const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouthHemi);
      const dmsStr = `${formatDMS(ll.lat, true)}, ${formatDMS(ll.lon, false)}`;
      const isImported =
        wp.id.includes('-gpx-') ||
        wp.id.includes('-kml-') ||
        /gpx|kml|kmz/i.test(wp.description || '');

      const searchable = `${wp.name} ${wp.category} ${wp.utmEasting} ${wp.utmNorthing} ${romer.eightFigure} ${wp.description || ''} ${isLandmark ? 'landmark' : 'waypoint'}`.toLowerCase();
      if (q && !searchable.includes(q)) continue;

      rows.push({
        id: wp.id,
        objectKind: 'waypoint',
        categoryGroupLabel: 'WAYPOINT & LANDMARK',
        badgeLabel: isLandmark ? 'LANDMARK' : isImported ? 'WAYPOINT (IMPOR)' : 'WAYPOINT',
        subBadgeLabel: wp.category.toUpperCase(),
        name: wp.name,
        color:
          wp.color ||
          (wp.category === 'summit'
            ? '#ef4444'
            : wp.category === 'waterfall'
            ? '#06b6d4'
            : wp.category === 'camp'
            ? '#f59e0b'
            : isLandmark
            ? '#10b981'
            : '#f59e0b'),
        visible: wp.visible !== false,
        isLandmark,
        isImported,
        primaryCoordOrMetric: `${Math.round(wp.utmEasting)}mE, ${Math.round(wp.utmNorthing)}mN`,
        secondaryDetail: `Karvak: ${romer.eightFigure}${wp.elevationMeters !== undefined && wp.elevationMeters !== null ? ` • ${wp.elevationMeters} mdpl` : ''}`,
        tertiaryDetail: dmsStr,
        focusUtm: [Math.round(wp.utmEasting), Math.round(wp.utmNorthing)],
        pointCount: 1,
      });
    }
  }

  // 2. Line / Track / Route
  if (filter === 'all' || filter === 'line_track_route') {
    for (const rt of routes) {
      const lType = (rt.lineType || 'route').toUpperCase();
      const firstPt = rt.points[0];
      const lastPt = rt.points[rt.points.length - 1];
      const distStr =
        rt.totalDistanceMeters >= 1000
          ? `${(rt.totalDistanceMeters / 1000).toFixed(2)} km (${Math.round(rt.totalDistanceMeters)} m)`
          : `${Math.round(rt.totalDistanceMeters)} m`;
      const startEndStr =
        firstPt && lastPt
          ? `${Math.round(firstPt.easting)}E,${Math.round(firstPt.northing)}N → ${Math.round(lastPt.easting)}E,${Math.round(lastPt.northing)}N`
          : '-';

      const searchable = `${rt.name} ${lType} line track route tracklog jalur ${distStr} ${startEndStr} ${rt.description || ''}`.toLowerCase();
      if (q && !searchable.includes(q)) continue;

      rows.push({
        id: rt.id,
        objectKind: 'line_track_route',
        categoryGroupLabel: 'LINE / TRACK / ROUTE',
        badgeLabel: 'LINE / TRACK / ROUTE',
        subBadgeLabel: lType,
        name: rt.name,
        color: rt.color || '#06b6d4',
        visible: rt.visible !== false,
        primaryCoordOrMetric: `Panjang: ${distStr}`,
        secondaryDetail: `${rt.points.length} titik segmen garis (${Math.max(1, rt.points.length - 1)} segmen)`,
        tertiaryDetail: startEndStr,
        focusUtm: firstPt ? [Math.round(firstPt.easting), Math.round(firstPt.northing)] : [673000, 9148000],
        pointCount: rt.points.length,
      });
    }
  }

  // 3. Area (Poligon)
  if (filter === 'all' || filter === 'area') {
    for (const ar of areas) {
      const calc = calculatePolygonAreaAndPerimeter(ar.points);
      const areaHaStr = `${calc.areaHectares.toFixed(2)} ha (${Math.round(calc.areaSqMeters).toLocaleString('id-ID')} m²)`;
      const kelilingStr = `Keliling: ${Math.round(calc.perimeterMeters).toLocaleString('id-ID')} m • ${ar.points.length} titik sudut`;
      const centroidStr = `Centroid: ${Math.round(ar.centroidUtm[0])}mE, ${Math.round(ar.centroidUtm[1])}mN`;

      const searchable = `${ar.name} area poligon polygon zona ${areaHaStr} ${kelilingStr} ${centroidStr} ${ar.description || ''}`.toLowerCase();
      if (q && !searchable.includes(q)) continue;

      rows.push({
        id: ar.id,
        objectKind: 'area',
        categoryGroupLabel: 'AREA (POLIGON)',
        badgeLabel: 'AREA (POLIGON)',
        subBadgeLabel: `${ar.points.length} SUDUT`,
        name: ar.name,
        color: ar.color || '#10b981',
        visible: ar.visible !== false,
        primaryCoordOrMetric: `Luas: ${areaHaStr}`,
        secondaryDetail: kelilingStr,
        tertiaryDetail: centroidStr,
        focusUtm: [Math.round(ar.centroidUtm[0]), Math.round(ar.centroidUtm[1])],
        pointCount: ar.points.length,
      });
    }
  }

  return rows;
}

export const DEFAULT_LINE_SIZE = 1;
export const DEFAULT_WAYPOINT_SIZE = 24;
export const DEFAULT_WAYPOINT_RADIUS = 8;

export const LINE_SIZE_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '1px', value: 1 },
  { label: '2px', value: 2 },
  { label: '3px', value: 3 },
  { label: '5px', value: 5 },
];

export const WAYPOINT_SIZE_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: 'Small (16px)', value: 16 },
  { label: 'Medium (24px)', value: 24 },
  { label: 'Large (32px)', value: 32 },
];

export interface WaypointSizeSpec {
  sizePx: number;
  iconSize: [number, number];
  iconAnchor: [number, number];
  radius: number;
  scaleFactor: number;
}

/**
 * Resolves the effective stroke weight / line width for a Polyline or Polygon border.
 * Defaults to 1 (for 1px tactical lines).
 */
export function resolveLineWeight(
  feature?: { size?: number; weight?: number } | null
): number {
  if (feature && typeof feature.size === 'number' && Number.isFinite(feature.size) && feature.size > 0) {
    return feature.size;
  }
  if (feature && typeof feature.weight === 'number' && Number.isFinite(feature.weight) && feature.weight > 0) {
    return feature.weight;
  }
  return DEFAULT_LINE_SIZE;
}

/**
 * Resolves the marker size specification for Waypoints across L.divIcon (iconSize),
 * L.circleMarker (radius), and HTML5 2D Canvas rendering.
 * Default size is 24px (or radius 8).
 */
export function resolveWaypointSizeSpec(
  wp?: { size?: number } | null
): WaypointSizeSpec {
  const raw = wp?.size;
  let sizePx = DEFAULT_WAYPOINT_SIZE;
  let radius = DEFAULT_WAYPOINT_RADIUS;

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    if (raw <= 11) {
      // Interpreted as CircleMarker radius (e.g. radius 8 -> 24px iconSize)
      radius = Math.max(2, raw);
      sizePx = Math.max(8, Math.round(raw * 3));
    } else {
      // Interpreted as Marker iconSize in pixels (e.g. 16px Small, 24px Medium, 32px Large)
      sizePx = Math.max(10, Math.min(96, Math.round(raw)));
      radius = Math.max(3, Math.round((sizePx / DEFAULT_WAYPOINT_SIZE) * DEFAULT_WAYPOINT_RADIUS * 10) / 10);
    }
  }

  const scaleFactor = sizePx / DEFAULT_WAYPOINT_SIZE;
  const half = Math.round((sizePx / 2) * 10) / 10;

  return {
    sizePx,
    iconSize: [sizePx, sizePx],
    iconAnchor: [half, half],
    radius,
    scaleFactor,
  };
}

export interface WaypointCanvasMarkerSpec {
  id: string;
  name: string;
  isAdditionalOrImported: boolean;
  isImportedFromFile: boolean;
  pinColor: string;
  accentColor: string;
  symbolGlyph: 'summit' | 'camp' | 'waterfall' | 'resort' | 'post';
  sizePx: number;
  iconSize: [number, number];
  radius: number;
  pinHeadRadiusMapPx: number;
  pinHeightMapPx: number;
  outerRingRadiusMapPx: number;
  anchorDotRadiusMapPx: number;
  badgeTag: 'WP' | 'GPX/KML' | 'LM';
}

/**
 * Computes the visual icon marking specification for rendering a Waypoint on the Canvas.
 * Ensures every additional waypoint (both manual click/touch and GPX/KML/KMZ imported)
 * displays a prominent tactical pin icon, category glyph, target ring, and badge label.
 */
export function computeWaypointCanvasMarkerSpec(
  wp: {
    id: string;
    name: string;
    category?: string;
    color?: string;
    size?: number;
    isCustom?: boolean;
    description?: string;
  },
  mapScale: number
): WaypointCanvasMarkerSpec {
  const safeScale = Math.max(0.08, mapScale);
  const sizeSpec = resolveWaypointSizeSpec(wp);
  const isImportedFromFile =
    wp.id.includes('-gpx-') ||
    wp.id.includes('-kml-') ||
    /diimpor dari (gpx|kml|kmz)/i.test(wp.description || '');
  const isAdditionalOrImported = Boolean(wp.isCustom) || isImportedFromFile;

  const category = (wp.category || 'post') as WaypointCanvasMarkerSpec['symbolGlyph'];
  const symbolGlyph: WaypointCanvasMarkerSpec['symbolGlyph'] =
    category === 'summit' ||
    category === 'camp' ||
    category === 'waterfall' ||
    category === 'resort'
      ? category
      : 'post';

  const pinColor =
    wp.color ||
    (symbolGlyph === 'summit'
      ? '#ef4444'
      : symbolGlyph === 'waterfall'
      ? '#06b6d4'
      : symbolGlyph === 'camp'
      ? '#f59e0b'
      : symbolGlyph === 'resort'
      ? '#8b5cf6'
      : isAdditionalOrImported
      ? '#f59e0b'
      : '#10b981');

  const accentColor = isImportedFromFile
    ? '#38bdf8'
    : isAdditionalOrImported
    ? '#fde047'
    : '#ffffff';

  const pinHeadRadiusScreenPx = (isAdditionalOrImported ? 10.5 : 8.5) * sizeSpec.scaleFactor;
  const pinHeightScreenPx = (isAdditionalOrImported ? 26 : 21) * sizeSpec.scaleFactor;
  const outerRingRadiusScreenPx = (isAdditionalOrImported ? 14 : 9) * sizeSpec.scaleFactor;
  const anchorDotRadiusScreenPx = (isAdditionalOrImported ? 3.5 : 2.8) * sizeSpec.scaleFactor;

  return {
    id: wp.id,
    name: wp.name,
    isAdditionalOrImported,
    isImportedFromFile,
    pinColor,
    accentColor,
    symbolGlyph,
    sizePx: sizeSpec.sizePx,
    iconSize: sizeSpec.iconSize,
    radius: sizeSpec.radius,
    pinHeadRadiusMapPx: pinHeadRadiusScreenPx / safeScale,
    pinHeightMapPx: pinHeightScreenPx / safeScale,
    outerRingRadiusMapPx: outerRingRadiusScreenPx / safeScale,
    anchorDotRadiusMapPx: anchorDotRadiusScreenPx / safeScale,
    badgeTag: isImportedFromFile ? 'GPX/KML' : isAdditionalOrImported ? 'WP' : 'LM',
  };
}

/**
 * Determines whether the "Cut / Divide / Split" edit mode is currently active.
 * Segment nodes (vertices / patahan garis) MUST remain hidden in normal state
 * and ONLY appear and become interactive when this returns true.
 */
export function isCutDivideSplitModeActive(modeOrTool?: string | null): boolean {
  if (!modeOrTool) return false;
  return (
    modeOrTool === 'route_cut' ||
    modeOrTool === 'route_divide' ||
    modeOrTool === 'route_split' ||
    modeOrTool === 'split_vertex' ||
    modeOrTool === 'split_point' ||
    modeOrTool === 'cut_segment' ||
    modeOrTool === 'divide'
  );
}

/**
 * Generates smooth Cardinal / Catmull-Rom spline curve points for rendering
 * vector lines (Line / Track / Route / KML LineString) and polygons (Area / KML Polygon)
 * smoothly on the Canvas without jagged sharp corners.
 */
export function computeSmoothCurvePoints(
  points: { x: number; y: number }[],
  options?: {
    closed?: boolean;
    tension?: number;
    segmentsPerSpan?: number;
  }
): { x: number; y: number }[] {
  const closed = Boolean(options?.closed);
  const tension = Math.max(0.05, Math.min(0.95, options?.tension ?? 0.45));
  const segmentsPerSpan = Math.max(2, Math.min(24, Math.round(options?.segmentsPerSpan ?? 8)));

  if (!points || points.length === 0) return [];
  if (points.length === 1) return [{ x: points[0].x, y: points[0].y }];
  if (!closed && points.length === 2) {
    return [
      { x: points[0].x, y: points[0].y },
      { x: points[1].x, y: points[1].y },
    ];
  }
  if (closed && points.length < 3) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }

  const n = points.length;
  const result: { x: number; y: number }[] = [];
  const spanCount = closed ? n : n - 1;

  for (let i = 0; i < spanCount; i++) {
    const p0 = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = closed ? points[(i + 2) % n] : points[Math.min(n - 1, i + 2)];

    if (i === 0) {
      result.push({ x: p1.x, y: p1.y });
    }

    // Tangents scaled by tension
    const m1x = tension * (p2.x - p0.x);
    const m1y = tension * (p2.y - p0.y);
    const m2x = tension * (p3.x - p1.x);
    const m2y = tension * (p3.y - p1.y);

    for (let step = 1; step <= segmentsPerSpan; step++) {
      const t = step / segmentsPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;

      // Cubic Hermite basis functions
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      const x = h00 * p1.x + h10 * m1x + h01 * p2.x + h11 * m2x;
      const y = h00 * p1.y + h10 * m1y + h01 * p2.y + h11 * m2y;
      result.push({ x, y });
    }
  }

  return result;
}

export interface WholeVectorHitResult {
  kind: 'route' | 'area';
  id: string;
  name: string;
  distanceMeters: number;
  distanceScreenPx: number;
}

/**
 * Performs whole-object hit-detection for vector objects (Line/Track/Route and Area) on the Canvas.
 * Clicking or touching any part of a Line/Track/Route or Area selects the 1 entire object
 * bound to its single full ID (`id`), NOT an individual segment.
 */
export function hitTestWholeVectorObject(params: {
  clickUtm: [number, number];
  routes: {
    id: string;
    name: string;
    visible: boolean;
    points: { easting: number; northing: number }[];
  }[];
  areas: {
    id: string;
    name: string;
    visible: boolean;
    points: { easting: number; northing: number }[];
    centroidUtm: [number, number];
  }[];
  calibration: MapCalibration;
  mapScale: number;
  toleranceScreenPx?: number;
}): WholeVectorHitResult | null {
  const {
    clickUtm,
    routes,
    areas,
    calibration,
    mapScale,
    toleranceScreenPx = 22,
  } = params;

  const [clickE, clickN] = clickUtm;
  const safeScale = Math.max(0.08, mapScale);
  const pxPerMeter = (calibration.pixelsPerKm || 314.88) / 1000;
  const screenPxPerMeter = pxPerMeter * safeScale;
  const maxHitMeters = Math.max(40, toleranceScreenPx / Math.max(1e-6, screenPxPerMeter));

  // Helper: shortest distance from (clickE, clickN) to segment (p1 -> p2) in meters
  const pointToSegmentDistMeters = (
    p1: { easting: number; northing: number },
    p2: { easting: number; northing: number }
  ): number => {
    const dx = p2.easting - p1.easting;
    const dy = p2.northing - p1.northing;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) {
      return Math.hypot(clickE - p1.easting, clickN - p1.northing);
    }
    const t = Math.max(
      0,
      Math.min(1, ((clickE - p1.easting) * dx + (clickN - p1.northing) * dy) / lenSq)
    );
    const projE = p1.easting + t * dx;
    const projN = p1.northing + t * dy;
    return Math.hypot(clickE - projE, clickN - projN);
  };

  // 1. Check all visible Line / Track / Route objects as whole entities (1 full ID per route)
  let bestRouteHit: WholeVectorHitResult | null = null;
  for (const r of routes) {
    if (!r.visible || !r.points || r.points.length === 0) continue;

    let minDistMeters = Infinity;
    if (r.points.length === 1) {
      minDistMeters = Math.hypot(clickE - r.points[0].easting, clickN - r.points[0].northing);
    } else {
      for (let i = 0; i < r.points.length - 1; i++) {
        const d = pointToSegmentDistMeters(r.points[i], r.points[i + 1]);
        if (d < minDistMeters) {
          minDistMeters = d;
        }
      }
    }

    if (minDistMeters <= maxHitMeters) {
      if (!bestRouteHit || minDistMeters < bestRouteHit.distanceMeters) {
        bestRouteHit = {
          kind: 'route',
          id: r.id,
          name: r.name,
          distanceMeters: Number(minDistMeters.toFixed(2)),
          distanceScreenPx: Number((minDistMeters * screenPxPerMeter).toFixed(2)),
        };
      }
    }
  }

  if (bestRouteHit) {
    return bestRouteHit;
  }

  // 2. Check all visible Area (Polygon) objects as whole entities (1 full ID per area)
  let bestAreaHit: WholeVectorHitResult | null = null;
  for (const ar of areas) {
    if (!ar.visible || !ar.points || ar.points.length < 3) continue;

    // Check boundary segments distance first
    let minBoundaryDistMeters = Infinity;
    for (let i = 0; i < ar.points.length; i++) {
      const p1 = ar.points[i];
      const p2 = ar.points[(i + 1) % ar.points.length];
      const d = pointToSegmentDistMeters(p1, p2);
      if (d < minBoundaryDistMeters) {
        minBoundaryDistMeters = d;
      }
    }

    // Ray-casting point-in-polygon check
    let inside = false;
    for (let i = 0, j = ar.points.length - 1; i < ar.points.length; j = i++) {
      const xi = ar.points[i].easting;
      const yi = ar.points[i].northing;
      const xj = ar.points[j].easting;
      const yj = ar.points[j].northing;
      const intersect =
        yi > clickN !== yj > clickN &&
        clickE < ((xj - xi) * (clickN - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }

    const centroidDistMeters = Math.hypot(
      clickE - ar.centroidUtm[0],
      clickN - ar.centroidUtm[1]
    );

    if (inside || minBoundaryDistMeters <= maxHitMeters || centroidDistMeters <= maxHitMeters) {
      const effectiveDist = inside ? 0 : Math.min(minBoundaryDistMeters, centroidDistMeters);
      if (!bestAreaHit || effectiveDist < bestAreaHit.distanceMeters) {
        bestAreaHit = {
          kind: 'area',
          id: ar.id,
          name: ar.name,
          distanceMeters: Number(effectiveDist.toFixed(2)),
          distanceScreenPx: Number((effectiveDist * screenPxPerMeter).toFixed(2)),
        };
      }
    }
  }

  return bestAreaHit;
}

// ============================================================================
// GLOBAL MAPPER-INSPIRED GEOREFERENCING, AUTO-DETECT ROUTING, DUAL GCP & 300 DPI OFFSCREEN ENGINE
// ============================================================================

export interface AutoDetectMapRoutingResult {
  fileName: string;
  fileType: 'geopdf' | 'pdf_plain' | 'geotiff' | 'tiff_plain' | 'raster_plain' | 'vector_gpx_kml';
  isGeoreferenced: boolean;
  routingTarget: 'main_map' | 'rectify_modal' | 'vector_layer';
  warningPopupTitle: string | null;
  warningPopupMessage: string | null;
}

/**
 * Evaluates an uploaded map file's format and spatial metadata to route either:
 * - Directly to the Main Map Canvas (if GeoTIFF or GeoPDF has embedded spatial coordinates)
 * - To the Dual-Window Rectify Modal with warning "Peta belum memiliki koordinat spasial" (if plain JPG/PNG/TIFF/PDF without georeference)
 */
export function evaluateMapAutoDetectRouting(params: {
  fileName: string;
  isGeoPdf?: boolean;
  isGeoTiff?: boolean;
}): AutoDetectMapRoutingResult {
  const lower = (params.fileName || '').toLowerCase().trim();

  if (lower.endsWith('.gpx') || lower.endsWith('.kml') || lower.endsWith('.kmz')) {
    return {
      fileName: params.fileName,
      fileType: 'vector_gpx_kml',
      isGeoreferenced: true,
      routingTarget: 'vector_layer',
      warningPopupTitle: null,
      warningPopupMessage: null,
    };
  }

  if (lower.endsWith('.pdf')) {
    if (params.isGeoPdf) {
      return {
        fileName: params.fileName,
        fileType: 'geopdf',
        isGeoreferenced: true,
        routingTarget: 'main_map',
        warningPopupTitle: null,
        warningPopupMessage: null,
      };
    }
    return {
      fileName: params.fileName,
      fileType: 'pdf_plain',
      isGeoreferenced: false,
      routingTarget: 'rectify_modal',
      warningPopupTitle: 'Georeference data not found in this file.',
      warningPopupMessage:
        'Data georeferensi tidak ditemukan pada file ini. File PDF ini tidak memiliki header georeferensi (/GPTS & /BBox). Silakan gunakan Studio Georeferensi untuk mengikat titik kontrol medan (GCP).',
    };
  }

  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) {
    if (params.isGeoTiff) {
      return {
        fileName: params.fileName,
        fileType: 'geotiff',
        isGeoreferenced: true,
        routingTarget: 'main_map',
        warningPopupTitle: null,
        warningPopupMessage: null,
      };
    }
    return {
      fileName: params.fileName,
      fileType: 'tiff_plain',
      isGeoreferenced: false,
      routingTarget: 'rectify_modal',
      warningPopupTitle: 'Georeference data not found in this file.',
      warningPopupMessage:
        'Data georeferensi tidak ditemukan pada file ini. File TIFF ini tidak memiliki tag GeoTIFF (ModelTiepoint / ModelPixelScale). Silakan gunakan Studio Georeferensi untuk mengikat titik kontrol medan (GCP).',
    };
  }

  return {
    fileName: params.fileName,
    fileType: 'raster_plain',
    isGeoreferenced: false,
    routingTarget: 'rectify_modal',
    warningPopupTitle: 'Georeference data not found in this file.',
    warningPopupMessage:
      'Data georeferensi tidak ditemukan pada file ini. Citra raster (PNG/JPG/JPEG) tidak memiliki metadata georeferensi. Silakan buka di Studio Georeferensi untuk mengikat Ground Control Point (GCP).',
  };
}

export interface RectifyGcpItem {
  id: string;
  label: string;
  active: boolean;
  inputMethod: 'visual_sync' | 'manual';
  pixelX: number;
  pixelY: number;
  lat: number;
  lon: number;
  utmEasting: number;
  utmNorthing: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  residualMeters?: number;
  residualPixels?: number;
}

/**
 * Returns the next sequential GCP label ("1", "2", "3", etc.) based on existing GCP count.
 */
export function getNextSequentialGcpLabel(existingGcps: { label?: string }[]): string {
  return String((existingGcps?.length || 0) + 1);
}

/**
 * Creates a paired GCP from Dual-Window Visual Click-to-Sync:
 * Point 1 clicked in Left Window (Source Raster: pixelX, pixelY) <=> Point 2 clicked in Right Window (Reference Basemap: lat, lon)
 */
export function createVisualSyncGcp(params: {
  index: number;
  pixelX: number;
  pixelY: number;
  lat: number;
  lon: number;
  datum?: 'WGS84' | 'DGN95';
}): RectifyGcpItem {
  const zoneInfo = detectUtmZoneFromLatLon(params.lat, params.lon);
  const isSouth = zoneInfo.hemisphere === 'S';
  const [easting, northing] = latLonToUtm(
    params.lat,
    params.lon,
    zoneInfo.zone,
    isSouth,
    params.datum || 'WGS84'
  );

  return {
    id: `gcp-sync-${Date.now()}-${params.index}`,
    label: String(params.index),
    active: true,
    inputMethod: 'visual_sync',
    pixelX: Number(params.pixelX.toFixed(1)),
    pixelY: Number(params.pixelY.toFixed(1)),
    lat: Number(params.lat.toFixed(6)),
    lon: Number(params.lon.toFixed(6)),
    utmEasting: Number(easting.toFixed(2)),
    utmNorthing: Number(northing.toFixed(2)),
    utmZone: zoneInfo.zone,
    hemisphere: zoneInfo.hemisphere,
  };
}

/**
 * Creates a GCP from Left Window Click + Manual Coordinate Input (Geographic Lat/Lon or UTM Easting/Northing)
 */
export function createManualCoordGcp(params: {
  index: number;
  pixelX: number;
  pixelY: number;
  coordMode: 'GEO' | 'UTM';
  lat?: number;
  lon?: number;
  utmEasting?: number;
  utmNorthing?: number;
  utmZone?: number;
  hemisphere?: 'N' | 'S';
  datum?: 'WGS84' | 'DGN95';
}): RectifyGcpItem {
  const datum = params.datum || 'WGS84';
  if (params.coordMode === 'GEO' && params.lat !== undefined && params.lon !== undefined) {
    const zoneInfo = detectUtmZoneFromLatLon(params.lat, params.lon);
    const isSouth = zoneInfo.hemisphere === 'S';
    const [easting, northing] = latLonToUtm(
      params.lat,
      params.lon,
      zoneInfo.zone,
      isSouth,
      datum
    );
    return {
      id: `gcp-manual-${Date.now()}-${params.index}`,
      label: String(params.index),
      active: true,
      inputMethod: 'manual',
      pixelX: Number(params.pixelX.toFixed(1)),
      pixelY: Number(params.pixelY.toFixed(1)),
      lat: Number(params.lat.toFixed(6)),
      lon: Number(params.lon.toFixed(6)),
      utmEasting: Number(easting.toFixed(2)),
      utmNorthing: Number(northing.toFixed(2)),
      utmZone: zoneInfo.zone,
      hemisphere: zoneInfo.hemisphere,
    };
  }

  const zone = params.utmZone || 49;
  const hemi = params.hemisphere || 'S';
  const easting = params.utmEasting ?? 673000;
  const northing = params.utmNorthing ?? 9148000;
  const ll = utmToLatLon(easting, northing, zone, hemi === 'S', datum);

  return {
    id: `gcp-manual-${Date.now()}-${params.index}`,
    label: String(params.index),
    active: true,
    inputMethod: 'manual',
    pixelX: Number(params.pixelX.toFixed(1)),
    pixelY: Number(params.pixelY.toFixed(1)),
    lat: Number(ll.lat.toFixed(6)),
    lon: Number(ll.lon.toFixed(6)),
    utmEasting: Number(easting.toFixed(2)),
    utmNorthing: Number(northing.toFixed(2)),
    utmZone: zone,
    hemisphere: hemi,
  };
}

export interface AffineRmseEvaluation {
  activePointCount: number;
  hasMinimum3Gcps: boolean;
  rmseMeters: number | null;
  rmsePixels: number | null;
  colorIndicator: 'green' | 'amber' | 'red' | 'insufficient';
  statusText: string;
  residualsMeters: number[];
  residualsPixels: number[];
  toleranceMeters: number;
  overToleranceFlags: boolean[];
  formattedErrorsPxAndM: string[];
}

export interface MagnifierLoupeSpec {
  zoomFactor: number;
  loupeSizePx: number;
  cursorCanvasX: number;
  cursorCanvasY: number;
  cursorPixelX: number;
  cursorPixelY: number;
  loupeBoxX: number;
  loupeBoxY: number;
  srcCropX: number;
  srcCropY: number;
  srcCropW: number;
  srcCropH: number;
  /** High-resolution 1:1 native pixel crop dimensions from the unscaled source image */
  nativeCropX: number;
  nativeCropY: number;
  nativeCropW: number;
  nativeCropH: number;
  imageRendering: 'pixelated';
  imageSmoothingEnabled: false;
  cursorStyle: 'crosshair';
}

/**
 * Computes the geometry and source crop rectangle for the 3x Magnifier / Loupe
 * that follows the cursor over the Left Window (Source Raster).
 * Also computes `nativeCropW` and `nativeCropH` so the Loupe canvas internal width/height
 * match the exact 1:1 high-res native crop with `image-rendering: pixelated`.
 */
export function computeMagnifierLoupeSpec(params: {
  cursorCanvasX: number;
  cursorCanvasY: number;
  cursorPixelX: number;
  cursorPixelY: number;
  viewportW: number;
  viewportH: number;
  leftScale: number;
  zoomFactor?: number;
  loupeSizePx?: number;
}): MagnifierLoupeSpec {
  const zoomFactor = params.zoomFactor ?? 3;
  const loupeSizePx = params.loupeSizePx ?? 138;
  const safeScale = Math.max(0.01, params.leftScale);
  const effectiveScale = safeScale * zoomFactor;

  const srcCropW = Number((loupeSizePx / effectiveScale).toFixed(2));
  const srcCropH = Number((loupeSizePx / effectiveScale).toFixed(2));
  const srcCropX = Number((params.cursorPixelX - srcCropW / 2).toFixed(2));
  const srcCropY = Number((params.cursorPixelY - srcCropH / 2).toFixed(2));

  // High-res 1:1 native pixel crop from the unscaled original Image object:
  // Extracts a crisp native pixel patch (e.g. 46x46 native pixels for 3x magnification of original pixels)
  const nativeZoom = zoomFactor * Math.max(1, safeScale);
  const nativeCropW = Math.max(16, Math.round(loupeSizePx / nativeZoom));
  const nativeCropH = Math.max(16, Math.round(loupeSizePx / nativeZoom));
  const nativeCropX = Math.round(params.cursorPixelX - nativeCropW / 2);
  const nativeCropY = Math.round(params.cursorPixelY - nativeCropH / 2);

  // Position loupe offset from cursor, flipping if near right or top edges of viewport
  const margin = 10;
  let loupeBoxX = params.cursorCanvasX + 20;
  if (loupeBoxX + loupeSizePx + margin > params.viewportW) {
    loupeBoxX = params.cursorCanvasX - loupeSizePx - 20;
  }
  loupeBoxX = Math.max(margin, Math.min(Math.max(margin, params.viewportW - loupeSizePx - margin), loupeBoxX));

  let loupeBoxY = params.cursorCanvasY - loupeSizePx - 18;
  if (loupeBoxY < margin) {
    loupeBoxY = params.cursorCanvasY + 20;
  }
  loupeBoxY = Math.max(margin, Math.min(Math.max(margin, params.viewportH - loupeSizePx - margin), loupeBoxY));

  return {
    zoomFactor,
    loupeSizePx,
    cursorCanvasX: Math.round(params.cursorCanvasX),
    cursorCanvasY: Math.round(params.cursorCanvasY),
    cursorPixelX: params.cursorPixelX,
    cursorPixelY: params.cursorPixelY,
    loupeBoxX: Math.round(loupeBoxX),
    loupeBoxY: Math.round(loupeBoxY),
    srcCropX,
    srcCropY,
    srcCropW,
    srcCropH,
    nativeCropX,
    nativeCropY,
    nativeCropW,
    nativeCropH,
    imageRendering: 'pixelated',
    imageSmoothingEnabled: false,
    cursorStyle: 'crosshair',
  };
}

/**
 * Evaluates real-time Root Mean Square Error (RMSE) once >= 3 active GCPs are registered.
 * Returns color indicator:
 * - 'green': High precision / low error (RMSE <= 15m)
 * - 'amber': Moderate error (15m < RMSE <= 35m)
 * - 'red': Large error (RMSE > 35m)
 * - 'insufficient': Fewer than 3 active GCPs
 */
export function evaluateAffineRmseQuality(
  affineModel: AffineModel | null,
  activePointCount: number,
  toleranceMeters: number = 25
): AffineRmseEvaluation {
  if (!affineModel || activePointCount < 3) {
    return {
      activePointCount,
      hasMinimum3Gcps: false,
      rmseMeters: null,
      rmsePixels: null,
      colorIndicator: 'insufficient',
      statusText: `Butuh minimal 3 titik GCP untuk kalkulasi RMSE (${activePointCount}/3 titik aktif)`,
      residualsMeters: [],
      residualsPixels: [],
      toleranceMeters,
      overToleranceFlags: [],
      formattedErrorsPxAndM: [],
    };
  }

  const pxPerMeter = (affineModel.pixelsPerKm || 314.82) / 1000;
  const rmseMeters = Number(affineModel.rmse.toFixed(2));
  const rmsePixels = Number((affineModel.rmse * pxPerMeter).toFixed(2));
  const residualsMeters = affineModel.residuals.map((r) => Number(r.toFixed(2)));
  const residualsPixels = affineModel.residuals.map((r) => Number((r * pxPerMeter).toFixed(2)));
  const overToleranceFlags = residualsMeters.map((r) => r > toleranceMeters);
  const formattedErrorsPxAndM = residualsPixels.map(
    (px, idx) => `${px.toFixed(2)} px / ${(residualsMeters[idx] ?? 0).toFixed(2)} m`
  );

  if (rmseMeters <= 15) {
    return {
      activePointCount,
      hasMinimum3Gcps: true,
      rmseMeters,
      rmsePixels,
      colorIndicator: 'green',
      statusText: `Presisi Tinggi (Error Kecil: ${rmseMeters} m / ${rmsePixels} px)`,
      residualsMeters,
      residualsPixels,
      toleranceMeters,
      overToleranceFlags,
      formattedErrorsPxAndM,
    };
  }

  if (rmseMeters <= 35) {
    return {
      activePointCount,
      hasMinimum3Gcps: true,
      rmseMeters,
      rmsePixels,
      colorIndicator: 'amber',
      statusText: `Presisi Sedang (${rmseMeters} m / ${rmsePixels} px)`,
      residualsMeters,
      residualsPixels,
      toleranceMeters,
      overToleranceFlags,
      formattedErrorsPxAndM,
    };
  }

  return {
    activePointCount,
    hasMinimum3Gcps: true,
    rmseMeters,
    rmsePixels,
    colorIndicator: 'red',
    statusText: `Error Besar (${rmseMeters} m / ${rmsePixels} px) — Periksa kecocokan titik GCP!`,
    residualsMeters,
    residualsPixels,
    toleranceMeters,
    overToleranceFlags,
    formattedErrorsPxAndM,
  };
}

export interface HighRes300DpiRectifySpec {
  originalWidthPx: number;
  originalHeightPx: number;
  targetDpi: 300;
  physicalPrintWidthMm: number;
  physicalPrintHeightMm: number;
  usedOffscreenCanvas: boolean;
  calibration: MapCalibration;
}

/**
 * Builds the 300 DPI High-Res MapCalibration using the source image's ORIGINAL pixel dimensions
 * (`originalWidthPx`, `originalHeightPx`) and the solved Affine Transformation (`affineModel`).
 */
export function buildHighRes300DpiRectifyCalibration(params: {
  mapName: string;
  originalWidthPx: number;
  originalHeightPx: number;
  affineModel: AffineModel;
  utmZone: number;
  hemisphere: 'N' | 'S';
  datum: 'WGS84' | 'DGN95';
  gcpPoints: RectifyGcpItem[];
  usedOffscreenCanvas?: boolean;
  isPreWarped?: boolean;
}): HighRes300DpiRectifySpec {
  const w = Math.max(1, Math.round(params.originalWidthPx));
  const h = Math.max(1, Math.round(params.originalHeightPx));
  const isSouth = params.hemisphere === 'S';

  const warpSpec = computeCanvasWarpTransformMatrix({
    originalWidthPx: w,
    originalHeightPx: h,
    targetWidthPx: w,
    targetHeightPx: h,
    affineModel: params.affineModel,
  });

  const [ulE, ulN] = pixelToUtmFromAffine(0, 0, params.affineModel);
  const [urE, urN] = pixelToUtmFromAffine(w, 0, params.affineModel);
  const [lrE, lrN] = pixelToUtmFromAffine(w, h, params.affineModel);
  const [llE, llN] = pixelToUtmFromAffine(0, h, params.affineModel);

  const upperLeftX = Number(warpSpec.boundsUtm.minE.toFixed(3));
  const lowerRightX = Number(warpSpec.boundsUtm.maxE.toFixed(3));
  const upperLeftY = Number(warpSpec.boundsUtm.maxN.toFixed(3));
  const lowerRightY = Number(warpSpec.boundsUtm.minN.toFixed(3));

  const ulLL = pixelToLatLonFromAffine(0, 0, params.affineModel, params.utmZone, isSouth, params.datum);
  const urLL = pixelToLatLonFromAffine(w, 0, params.affineModel, params.utmZone, isSouth, params.datum);
  const lrLL = pixelToLatLonFromAffine(w, h, params.affineModel, params.utmZone, isSouth, params.datum);
  const llLL = pixelToLatLonFromAffine(0, h, params.affineModel, params.utmZone, isSouth, params.datum);

  const widthKm = Math.max(0.01, Math.abs(lowerRightX - upperLeftX) / 1000);
  const heightKm = Math.max(0.01, Math.abs(upperLeftY - lowerRightY) / 1000);
  const bboxAreaSqKm = Number((widthKm * heightKm).toFixed(2));

  // Physical print size at 300 DPI (1 inch = 25.4 mm) based on original image pixel dimensions
  const physicalPrintWidthMm = Number(((w / 300) * 25.4).toFixed(1));
  const physicalPrintHeightMm = Number(((h / 300) * 25.4).toFixed(1));

  const zoneStr = String(params.utmZone).padStart(2, '0');
  const epsgCode =
    params.datum === 'DGN95' && params.utmZone >= 46 && params.utmZone <= 54
      ? `EPSG:238${params.hemisphere === 'N' ? params.utmZone - 16 : params.utmZone + 20}`
      : params.hemisphere === 'S'
      ? `EPSG:327${zoneStr}`
      : `EPSG:326${zoneStr}`;

  const canvasTransform: AffineMatrix2D = {
    a: warpSpec.a,
    b: warpSpec.b,
    c: warpSpec.c,
    d: warpSpec.d,
    e: warpSpec.e,
    f: warpSpec.f,
  };

  const enrichedAffine: AffineModel = {
    ...params.affineModel,
    canvasTransform,
  };

  const calibration: MapCalibration = {
    name: params.mapName,
    description: `Hasil Rectify Affine 300 DPI (${w}×${h} px Asli • RMSE: ${params.affineModel.rmse.toFixed(2)}m • ${params.gcpPoints.length} GCP)`,
    upperLeftX,
    upperLeftY,
    lowerRightX,
    lowerRightY,
    widthPixels: w,
    heightPixels: h,
    westLongitude: formatDMS(Math.min(ulLL.lon, urLL.lon, lrLL.lon, llLL.lon), false),
    northLatitude: formatDMS(Math.max(ulLL.lat, urLL.lat, lrLL.lat, llLL.lat), true),
    eastLongitude: formatDMS(Math.max(ulLL.lon, urLL.lon, lrLL.lon, llLL.lon), false),
    southLatitude: formatDMS(Math.min(ulLL.lat, urLL.lat, lrLL.lat, llLL.lat), true),
    ulCornerLongitude: formatDMS(ulLL.lon, false),
    ulCornerLatitude: formatDMS(ulLL.lat, true),
    urCornerLongitude: formatDMS(urLL.lon, false),
    urCornerLatitude: formatDMS(urLL.lat, true),
    lrCornerLongitude: formatDMS(lrLL.lon, false),
    lrCornerLatitude: formatDMS(lrLL.lat, true),
    llCornerLongitude: formatDMS(llLL.lon, false),
    llCornerLatitude: formatDMS(llLL.lat, true),
    projDesc: `UTM Zone ${params.utmZone}${params.hemisphere} / ${params.datum} (Affine Rectified 300 DPI)`,
    projDatum: params.datum,
    projUnits: 'meters',
    epsgCode,
    bboxAreaSqKm,
    zone: params.utmZone,
    hemisphere: params.hemisphere,
    magneticDeclinationDeg: 0.7833,
    pixelRef0: [0, 0],
    pixelRef1: [w, h],
    utmRef0: [Number(ulE.toFixed(3)), Number(ulN.toFixed(3))],
    utmRef1: [Number(lrE.toFixed(3)), Number(lrN.toFixed(3))],
    pixelsPerKm: params.affineModel.pixelsPerKm,
    affineModel: enrichedAffine,
    isPreWarped: params.isPreWarped ?? false,
    canvasTransform,
    gcpList: params.gcpPoints.map((g) => ({
      id: g.id,
      label: g.label,
      pixelX: g.pixelX,
      pixelY: g.pixelY,
      utmEasting: g.utmEasting,
      utmNorthing: g.utmNorthing,
      lat: g.lat,
      lon: g.lon,
      active: g.active,
      inputMethod: g.inputMethod,
      utmZone: g.utmZone,
      hemisphere: g.hemisphere,
      residualErrorMeters: g.residualMeters,
    })),
  };

  return {
    originalWidthPx: w,
    originalHeightPx: h,
    targetDpi: 300,
    physicalPrintWidthMm,
    physicalPrintHeightMm,
    usedOffscreenCanvas: params.usedOffscreenCanvas ?? true,
    calibration,
  };
}

// ============================================================================
// INITIAL MAP STATE (NO DEFAULT MAP) & OPENTOPOMAP INDONESIA CAMERA FOCUS
// ============================================================================

/**
 * Default camera view for OpenTopoMap focusing on the entire Indonesian archipelago
 * from Sumatera to Papua:
 * - Center Latitude: -0.7893
 * - Center Longitude: 113.9213
 * - Default Zoom Level: 5
 */
export const INDONESIA_DEFAULT_VIEW = {
  centerLat: -0.7893,
  centerLon: 113.9213,
  zoom: 5,
} as const;

/**
 * Neutral global default camera view on first app launch when no saved last position exists.
 */
export const GLOBAL_DEFAULT_VIEW = {
  centerLat: 0,
  centerLon: 0,
  zoom: 2,
} as const;

export const LANDNAV_LAST_CAMERA_STORAGE_KEY = 'landnav_last_camera_v1';

export interface PersistedOnlineCamera {
  centerLat: number;
  centerLon: number;
  zoom: number;
  hasSavedCamera?: boolean;
}

/**
 * Loads the user's last saved map camera position from `localStorage` (`landnav_last_camera_v1`),
 * or falls back to a clean neutral global view (`0°, 0°, zoom 2`) on first launch.
 */
export function loadInitialAppCamera(
  storageKey: string = LANDNAV_LAST_CAMERA_STORAGE_KEY
): PersistedOnlineCamera {
  try {
    const storage =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : typeof globalThis !== 'undefined' && 'localStorage' in globalThis
        ? globalThis.localStorage
        : null;
    const raw = storage?.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedOnlineCamera>;
      if (
        typeof parsed.centerLat === 'number' &&
        Number.isFinite(parsed.centerLat) &&
        typeof parsed.centerLon === 'number' &&
        Number.isFinite(parsed.centerLon) &&
        typeof parsed.zoom === 'number' &&
        Number.isFinite(parsed.zoom)
      ) {
        return {
          centerLat: Math.max(-85, Math.min(85, parsed.centerLat)),
          centerLon: Math.max(-180, Math.min(180, parsed.centerLon)),
          zoom: Math.max(1, Math.min(20, parsed.zoom)),
          hasSavedCamera: true,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    centerLat: GLOBAL_DEFAULT_VIEW.centerLat,
    centerLon: GLOBAL_DEFAULT_VIEW.centerLon,
    zoom: GLOBAL_DEFAULT_VIEW.zoom,
    hasSavedCamera: false,
  };
}

/**
 * Persists the user's active camera position to `localStorage` (`landnav_last_camera_v1`).
 */
export function saveLastAppCamera(
  camera: { centerLat: number; centerLon: number; zoom: number },
  storageKey: string = LANDNAV_LAST_CAMERA_STORAGE_KEY
): void {
  if (
    !camera ||
    !Number.isFinite(camera.centerLat) ||
    !Number.isFinite(camera.centerLon) ||
    !Number.isFinite(camera.zoom)
  ) {
    return;
  }
  try {
    const storage =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : typeof globalThis !== 'undefined' && 'localStorage' in globalThis
        ? globalThis.localStorage
        : null;
    storage?.setItem(
      storageKey,
      JSON.stringify({
        centerLat: Number(camera.centerLat.toFixed(6)),
        centerLon: Number(camera.centerLon.toFixed(6)),
        zoom: Number(camera.zoom.toFixed(2)),
      })
    );
  } catch {
    // Ignore storage write errors
  }
}

export interface InitialAppMapState<T = unknown> {
  activeMapItem: T | null;
  activeOnlineMap: T | null;
  activeRasterMap: T | null;
  rasterOpacity: number;
  isMapLoaded: boolean;
  mapImageSrc: string;
  mapTitle: string;
}

export interface DualMapLayerState<T = unknown> {
  /** Mutually exclusive online basemap (OSM, Esri, OpenTopoMap) at lowest z-index (zIndex: 10), or null */
  activeOnlineMap: T | null;
  /** Raster map overlay (GeoPDF, GeoTIFF, Image) at higher z-index (zIndex: 20) above online map, or null */
  activeRasterMap: T | null;
  /** Real-time opacity (0.0 to 1.0) for the active raster map overlay */
  rasterOpacity: number;
}

/**
 * Clamps raster overlay opacity to [0.0, 1.0] (0% to 100%).
 */
export function clampRasterOpacity(value: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 1.0;
  return Math.max(0, Math.min(1, Number(value.toFixed(2))));
}

/**
 * Returns the clean initial dual-layer map state when the application first opens:
 * - `activeOnlineMap` is `null`
 * - `activeRasterMap` is `null`
 * - `rasterOpacity` is `1.0` (100%)
 */
export function getInitialDualMapState<T = unknown>(): DualMapLayerState<T> {
  return {
    activeOnlineMap: null,
    activeRasterMap: null,
    rasterOpacity: 1.0,
  };
}

/**
 * Evaluates whether the Landing Page (Empty State with "KLIK Peta aktif" and logo) should be rendered.
 * Rule 4: Landing Page is ONLY rendered if BOTH `activeOnlineMap === null` AND `activeRasterMap === null`.
 * If either one or both are active, returns `false` (hide Landing Page and render map container).
 */
export function isLandingPageEmptyState<T = unknown>(
  activeOnlineMap: T | null | undefined,
  activeRasterMap: T | null | undefined
): boolean {
  return (activeOnlineMap ?? null) === null && (activeRasterMap ?? null) === null;
}

/**
 * Applies a map selection or deselection to the separated Basemap (`activeOnlineMap`) and Overlay (`activeRasterMap`) state:
 * - Rule 1: Both `activeOnlineMap` and `activeRasterMap` can be active simultaneously or individually.
 * - Rule 2: Online maps (`isOnlineTopo === true` or `role === 'online'`) are mutually exclusive basemaps:
 *   selecting a new online map replaces the previous `activeOnlineMap` so they never stack.
 *   Setting `selectedMap = null` with `role = 'online'` removes the online basemap while keeping `activeRasterMap` active.
 * - Rule 3: Raster maps (`!isOnlineTopo` or `role === 'raster'`) act as the higher z-index overlay above `activeOnlineMap`.
 */
export function applyMapSelectionToDualState<
  T extends { id?: string; isOnlineTopo?: boolean }
>(
  currentState: DualMapLayerState<T>,
  selectedMap: T | null,
  roleOverride?: 'online' | 'raster'
): DualMapLayerState<T> {
  const role: 'online' | 'raster' =
    roleOverride ?? (selectedMap?.isOnlineTopo ? 'online' : 'raster');

  if (role === 'online') {
    return {
      ...currentState,
      activeOnlineMap: selectedMap,
    };
  }

  return {
    ...currentState,
    activeRasterMap: selectedMap,
  };
}

export interface MapLayerStackSpec<T = unknown> {
  isEmptyState: boolean;
  shouldRenderMapContainer: boolean;
  renderEmptyLandingPage: boolean;
  renderMapContainer: boolean;
  renderOnlineBasemap: boolean;
  renderRasterOverlay: boolean;
  onlineBasemapZIndex: number;
  rasterOverlayZIndex: number;
  vectorOverlayZIndex: number;
  rasterOpacity: number;
  onlineBasemapLayer: {
    map: T;
    id: string;
    provider: OnlineTileProvider;
    zIndex: number;
  } | null;
  rasterOverlayLayer: {
    map: T;
    id: string;
    opacity: number;
    opacityPercent: number;
    zIndex: number;
  } | null;
}

/**
 * Computes the complete z-index & opacity layer stack for the map container:
 * - `onlineBasemapLayer`: zIndex 10 (lowest layer, mutually exclusive — at most 1 online map)
 * - `rasterOverlayLayer`: zIndex 20 (higher layer on top of online basemap, with real-time `opacity` 0.0..1.0)
 * - `vectorOverlayZIndex`: zIndex 30 (top vector & grid layer)
 */
export function computeMapLayerStackSpec<
  T extends {
    id: string;
    title?: string;
    isOnlineTopo?: boolean;
    onlineTileProvider?: OnlineTileProvider;
  }
>(
  stateOrOnlineMap: DualMapLayerState<T> | T | null | undefined,
  activeRasterMapArg?: T | null,
  rasterOpacityArg?: number
): MapLayerStackSpec<T> {
  let onlineMap: T | null = null;
  let rasterMap: T | null = null;
  let rawOpacity = 1.0;

  if (
    stateOrOnlineMap &&
    typeof stateOrOnlineMap === 'object' &&
    ('activeOnlineMap' in stateOrOnlineMap || 'activeRasterMap' in stateOrOnlineMap)
  ) {
    const st = stateOrOnlineMap as DualMapLayerState<T>;
    onlineMap = st.activeOnlineMap ?? null;
    rasterMap = st.activeRasterMap ?? null;
    rawOpacity = typeof st.rasterOpacity === 'number' ? st.rasterOpacity : 1.0;
  } else {
    onlineMap = (stateOrOnlineMap as T | null | undefined) ?? null;
    rasterMap = activeRasterMapArg ?? null;
    rawOpacity = typeof rasterOpacityArg === 'number' ? rasterOpacityArg : 1.0;
  }

  const isEmpty = isLandingPageEmptyState(onlineMap, rasterMap);
  const clampedOpacity = clampRasterOpacity(rawOpacity);

  return {
    isEmptyState: isEmpty,
    shouldRenderMapContainer: !isEmpty,
    renderEmptyLandingPage: isEmpty,
    renderMapContainer: !isEmpty,
    renderOnlineBasemap: onlineMap !== null,
    renderRasterOverlay: rasterMap !== null,
    onlineBasemapZIndex: 10,
    rasterOverlayZIndex: 20,
    vectorOverlayZIndex: 30,
    rasterOpacity: clampedOpacity,
    onlineBasemapLayer: onlineMap
      ? {
          map: onlineMap,
          id: onlineMap.id,
          provider: onlineMap.onlineTileProvider || 'opentopomap',
          zIndex: 10,
        }
      : null,
    rasterOverlayLayer: rasterMap
      ? {
          map: rasterMap,
          id: rasterMap.id,
          opacity: clampedOpacity,
          opacityPercent: Math.round(clampedOpacity * 100),
          zIndex: 20,
        }
      : null,
  };
}

/**
 * Returns the clean initial state when the application first opens:
 * - `activeMapItem`, `activeOnlineMap`, and `activeRasterMap` are strictly `null` (no default map is preloaded).
 * - `isMapLoaded` is `false` so ONLY the Empty State / Landing Page is rendered
 *   until the user explicitly selects or uploads a map from the menu.
 */
export function getInitialActiveMapState<T = unknown>(): InitialAppMapState<T> {
  return {
    activeMapItem: null,
    activeOnlineMap: null,
    activeRasterMap: null,
    rasterOpacity: 1.0,
    isMapLoaded: false,
    mapImageSrc: '',
    mapTitle: '',
  };
}

/**
 * Default initial layer visibility configuration:
 * Tactical vector layers (`showWaypoints`, `showKmlVectors`, `showGpxLayer`) are enabled (`true`)
 * by default on startup, while grid/graticule and map overlay layers remain unchecked (`false`).
 */
export const DEFAULT_INITIAL_LAYER_CONFIG = {
  showNeatlineGrid: false,
  showGraticule: false,
  showWaypoints: true,
  showKmlVectors: true,
  showGpxLayer: true,
  showContourOverlay: false,
  showRasterMap: false,
  rasterOverlayOpacity: 1.0,
  showOnlineTopoOverlay: false,
  onlineTopoOpacity: 1.0,
  showTerrainHillshadeOverlay: false,
  showWaymarkedTrailsOverlay: false,
};

export function getInitialLayerConfig() {
  return { ...DEFAULT_INITIAL_LAYER_CONFIG };
}

export interface OpenTopoCameraState {
  centerLat: number;
  centerLon: number;
  zoom: number;
  isIndonesiaWideView: boolean;
}

/**
 * Computes the target camera position (Center Lat, Center Lon, Zoom Level)
 * when the user selects an OpenTopoMap map item.
 * Defaults to Indonesia's geographic center (`Lat: -0.7893, Lon: 113.9213, Zoom: 5`).
 */
export function computeOpenTopoInitialCamera(
  mapItem?: {
    id?: string;
    isOnlineTopo?: boolean;
    onlineTileProvider?: string;
    initialCenterLat?: number;
    initialCenterLon?: number;
    initialZoom?: number;
  } | null
): OpenTopoCameraState {
  const lat =
    typeof mapItem?.initialCenterLat === 'number'
      ? mapItem.initialCenterLat
      : INDONESIA_DEFAULT_VIEW.centerLat;
  const lon =
    typeof mapItem?.initialCenterLon === 'number'
      ? mapItem.initialCenterLon
      : INDONESIA_DEFAULT_VIEW.centerLon;
  const zoom =
    typeof mapItem?.initialZoom === 'number'
      ? mapItem.initialZoom
      : INDONESIA_DEFAULT_VIEW.zoom;

  const isIndonesiaWideView =
    Math.abs(lat - INDONESIA_DEFAULT_VIEW.centerLat) < 0.01 &&
    Math.abs(lon - INDONESIA_DEFAULT_VIEW.centerLon) < 0.01 &&
    zoom === INDONESIA_DEFAULT_VIEW.zoom;

  return {
    centerLat: lat,
    centerLon: lon,
    zoom,
    isIndonesiaWideView,
  };
}

/**
 * Smoothly interpolates camera state (`centerLat`, `centerLon`, `zoom`) for `flyTo` transitions
 * using cubic ease-out (`1 - (1 - t)^3`).
 */
export function interpolateFlyToCamera(
  fromCam: { centerLat: number; centerLon: number; zoom: number },
  toCam: { centerLat: number; centerLon: number; zoom: number },
  progress0to1: number
): { centerLat: number; centerLon: number; zoom: number; easedProgress: number } {
  const t = Math.max(0, Math.min(1, progress0to1));
  const eased = 1 - Math.pow(1 - t, 3);
  return {
    centerLat: Number((fromCam.centerLat + (toCam.centerLat - fromCam.centerLat) * eased).toFixed(6)),
    centerLon: Number((fromCam.centerLon + (toCam.centerLon - fromCam.centerLon) * eased).toFixed(6)),
    zoom: Number((fromCam.zoom + (toCam.zoom - fromCam.zoom) * eased).toFixed(4)),
    easedProgress: Number(eased.toFixed(4)),
  };
}

export interface TileUrlAndFallbacks {
  key: string;
  cacheKey: string;
  z: number;
  x: number;
  y: number;
  primaryUrl: string;
  fallbackUrl: string;
  hillshadeKey?: string;
  hillshadeUrl?: string;
  esriWorldImageryUrl?: string;
}

/**
 * Builds the primary tile URL for OpenTopoMap, Esri World Imagery (Satellite),
 * Terrain Hillshade (Clean Topo), or RBI Indonesia (BIG)
 * for a given `(z, x, y)` slippy tile coordinate, clamping zoom to `getProviderMaxNativeZoom(provider)`.
 */
export function buildTileUrlAndFallbacks(
  z: number,
  x: number,
  y: number,
  provider: OnlineTileProvider = 'opentopomap'
): TileUrlAndFallbacks {
  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  const rawZ = Math.max(0, Math.round(z));
  const rawMaxIdx = Math.pow(2, rawZ);
  const rawWrappedX = ((x % rawMaxIdx) + rawMaxIdx) % rawMaxIdx;
  const rawClampedY = Math.max(0, Math.min(rawMaxIdx - 1, y));

  const effectiveZ = Math.min(maxNativeZoom, rawZ);
  const zoomDiff = rawZ - effectiveZ;
  const scale = zoomDiff > 0 ? Math.pow(2, zoomDiff) : 1;
  const effMaxIdx = Math.pow(2, effectiveZ);
  const wrappedX = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawWrappedX / scale)));
  const clampedY = Math.max(0, Math.min(effMaxIdx - 1, Math.floor(rawClampedY / scale)));

  const subdomains = ['a', 'b', 'c'];
  const sub = subdomains[Math.abs(wrappedX + clampedY) % subdomains.length];

  const openTopoUrl = `https://${sub}.tile.opentopomap.org/${effectiveZ}/${wrappedX}/${clampedY}.png`;
  // Esri World Imagery (Satellite), World Topo Map, World Hillshade, & BIG RBI use /{z}/{y}/{x}
  const esriWorldImageryUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${effectiveZ}/${clampedY}/${wrappedX}`;
  const esriWorldTopoUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${effectiveZ}/${clampedY}/${wrappedX}`;
  const esriWorldHillshadeUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/${effectiveZ}/${clampedY}/${wrappedX}`;
  const rbiProxyUrl = buildBigRbiProxyTileUrl(effectiveZ, wrappedX, clampedY);
  const rbiDirectUrl = buildBigRbiTileUrl(effectiveZ, wrappedX, clampedY);

  const primaryUrl =
    provider === 'esri_world_imagery'
      ? esriWorldImageryUrl
      : provider === 'terrain_hillshade'
      ? esriWorldTopoUrl
      : provider === 'rbi_big'
      ? rbiProxyUrl
      : openTopoUrl;
  const fallbackUrl =
    provider === 'rbi_big'
      ? rbiDirectUrl
      : primaryUrl;
  const key = `${provider}-${effectiveZ}-${wrappedX}-${clampedY}`;

  return {
    key,
    cacheKey: key,
    z: effectiveZ,
    x: wrappedX,
    y: clampedY,
    primaryUrl,
    fallbackUrl,
    ...(provider === 'terrain_hillshade'
      ? {
          hillshadeKey: `terrain_hillshade_relief-${effectiveZ}-${wrappedX}-${clampedY}`,
          hillshadeUrl: esriWorldHillshadeUrl,
        }
      : {}),
    esriWorldImageryUrl,
  };
}

/**
 * Strict Mobile Memory (RAM) Safety Hardcap for Online Map to KMZ exports (120 tiles, within 100-150 tiles).
 * Prevents mobile browsers from crashing with Out-Of-Memory (OOM) errors during HTML5 Canvas stitching.
 */
export const DEFAULT_KMZ_MAX_TILE_LIMIT = 120;

/**
 * Formats the exact Indonesian memory safety warning message when a BBox + Zoom exceeds the safe tile hardcap.
 */
export function formatKmzTileMemoryWarning(
  totalTiles: number,
  maxLimit: number = DEFAULT_KMZ_MAX_TILE_LIMIT
): string {
  return `⚠️ Peringatan Memori: Area BBox terlalu luas atau level Zoom terlalu tinggi (Total: ${totalTiles} tile). Batas aman maksimal adalah ${maxLimit} tile untuk mencegah HP crash. Silakan perkecil area atau turunkan level Zoom.`;
}

export interface LeafletProjectorLike {
  project: (
    latLng: { lat: number; lng: number } | [number, number],
    zoom: number
  ) => { x: number; y: number };
}

/**
 * Projects a geographic coordinate (`{ lat, lng }` or `[lat, lng]`) into exact Web Mercator
 * (EPSG:3857) world pixel coordinates at the specified `zoom` level (256px tile size),
 * matching Leaflet's `map.project(latLng, zoom)` / `L.CRS.EPSG3857.latLngToPoint(latLng, zoom)`.
 */
export function projectLatLngToWebMercatorPixel(
  latLng: { lat: number; lng: number } | [number, number],
  zoom: number
): { x: number; y: number } {
  const lat = Array.isArray(latLng) ? latLng[0] : latLng.lat;
  const lng = Array.isArray(latLng) ? latLng[1] : latLng.lng;
  const tileCoord = latLonToTileXY(lat, lng, zoom);
  return {
    x: tileCoord.x * 256,
    y: tileCoord.y * 256,
  };
}

/**
 * Wraps an optional Leaflet `map` instance or returns a standard EPSG:3857 Web Mercator projector
 * exposing `map.project(latLng, zoom)`.
 */
export function createWebMercatorMapProjector(
  mapInstance?: LeafletProjectorLike | null
): LeafletProjectorLike {
  return {
    project: (latLng, zoom) => {
      if (mapInstance && typeof mapInstance.project === 'function') {
        return mapInstance.project(latLng, zoom);
      }
      return projectLatLngToWebMercatorPixel(latLng, zoom);
    },
  };
}

export const ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS = [13, 14, 15, 16] as const;
export type DesktopKmzExportZoom = (typeof ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS)[number];

export const DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD = 200;
export const DESKTOP_KMZ_MAX_TILE_HARDCAP = 600;
export const GARMIN_KMZ_SLICE_MAX_PX = 1024;

/**
 * Clamps any input zoom level strictly into the Desktop KMZ Export range `[13, 16]` (`Z13 | Z14 | Z15 | Z16`).
 */
export function clampDesktopKmzZoom(zoom: number): DesktopKmzExportZoom {
  const rounded = Math.round(Number(zoom) || 14);
  if (rounded <= 13) return 13;
  if (rounded === 14) return 14;
  if (rounded === 15) return 15;
  return 16;
}

/**
 * Formats the dynamic XYZ tile count label for the Desktop KMZ Export UI (e.g., `"Mengekspor 45 Tile"`).
 */
export function formatDesktopKmzDynamicTileLabel(totalTiles: number): string {
  const safeCount = Math.max(0, Math.round(Number(totalTiles) || 0));
  return `Mengekspor ${safeCount} Tile`;
}

/**
 * Formats the Desktop PC RAM warning message when the selected BBox and Zoom (e.g. Z16)
 * exceed the 200-tile heavy memory threshold (`> 200 tiles`).
 */
export function formatDesktopKmzHeavyRamWarning(
  totalTiles: number,
  zoom: number,
  threshold: number = DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD
): string {
  return `⚠️ Peringatan Memori PC (RAM Berat): Area BBox pada resolusi Z${zoom} membutuhkan ${totalTiles} tile (melebihi ambang ${threshold} tile). Proses jahitan kanvas resolusi tinggi, koreksi De-Mercator (EPSG:4326), dan pemotongan grid JPEG 1024×1024 Garmin akan membebani RAM PC/Laptop.`;
}

export interface GarminKmz1024SliceSpec {
  row: number;
  col: number;
  index: number;
  sx: number;
  sy: number;
  widthPx: number;
  heightPx: number;
  north: number;
  south: number;
  east: number;
  west: number;
  imageHref: string;
  name: string;
}

export interface GarminKmz1024GridCalculation {
  maxSlicePx: number;
  cols: number;
  rows: number;
  totalSlices: number;
  sourceWidthPx: number;
  sourceHeightPx: number;
  slices: GarminKmz1024SliceSpec[];
}

/**
 * Slices a De-Mercatorized (`EPSG:4326` Plate Carrée) high-resolution canvas (`finalWidthPx × finalHeightPx`)
 * into a Garmin-compatible grid of `<= 1024 × 1024` JPEG tiles with exact interpolated `<LatLonBox>` coordinates.
 */
export function calculateGarmin1024GridSpec(
  finalWidthPx: number,
  finalHeightPx: number,
  exactBounds: { north: number; south: number; east: number; west: number },
  maxSlicePx: number = GARMIN_KMZ_SLICE_MAX_PX
): GarminKmz1024GridCalculation {
  const safeMaxPx = Math.max(256, Math.round(maxSlicePx));
  const safeW = Math.max(1, Math.round(finalWidthPx));
  const safeH = Math.max(1, Math.round(finalHeightPx));

  const cols = Math.max(1, Math.ceil(safeW / safeMaxPx));
  const rows = Math.max(1, Math.ceil(safeH / safeMaxPx));
  const totalSlices = cols * rows;

  const north = Math.max(exactBounds.north, exactBounds.south);
  const south = Math.min(exactBounds.north, exactBounds.south);
  const east = Math.max(exactBounds.east, exactBounds.west);
  const west = Math.min(exactBounds.east, exactBounds.west);

  const lonSpan = east - west;
  const latSpan = north - south;

  const slices: GarminKmz1024SliceSpec[] = [];
  let idx = 0;
  for (let row = 0; row < rows; row++) {
    const sy = row * safeMaxPx;
    const heightPx = Math.max(1, Math.min(safeMaxPx, safeH - sy));
    const sliceNorth = row === 0 ? north : north - (sy / safeH) * latSpan;
    const sliceSouth = row === rows - 1 ? south : north - ((sy + heightPx) / safeH) * latSpan;

    for (let col = 0; col < cols; col++) {
      const sx = col * safeMaxPx;
      const widthPx = Math.max(1, Math.min(safeMaxPx, safeW - sx));
      const sliceWest = col === 0 ? west : west + (sx / safeW) * lonSpan;
      const sliceEast = col === cols - 1 ? east : west + ((sx + widthPx) / safeW) * lonSpan;

      slices.push({
        row,
        col,
        index: idx,
        sx,
        sy,
        widthPx,
        heightPx,
        north: sliceNorth,
        south: sliceSouth,
        east: sliceEast,
        west: sliceWest,
        imageHref: `files/tile_r${row}_c${col}.jpg`,
        name: `Garmin Slice R${row + 1}C${col + 1} (${widthPx}x${heightPx}px)`,
      });
      idx++;
    }
  }

  return {
    maxSlicePx: safeMaxPx,
    cols,
    rows,
    totalSlices,
    sourceWidthPx: safeW,
    sourceHeightPx: safeH,
    slices,
  };
}

export interface KmzWebMercatorCropBounds {
  nwPixel: { x: number; y: number };
  sePixel: { x: number; y: number };
  originWorldX: number;
  originWorldY: number;
  cropX: number;
  cropY: number;
  cropWidthPx: number;
  cropHeightPx: number;
  croppedWidthPx: number;
  croppedHeightPx: number;
}

export interface KmzDeMercatorAspectRatioSpec {
  north: number;
  south: number;
  east: number;
  west: number;
  geoWidth: number;
  geoHeight: number;
  geoAspectRatio: number;
  croppedMercatorWidthPx: number;
  croppedMercatorHeightPx: number;
  mercatorAspectRatio: number;
  finalWidthPx: number;
  finalHeightPx: number;
  finalAspectRatio: number;
  mercatorStretchFactor: number;
}

export interface BBoxTileGridSpec extends TileUrlAndFallbacks {
  gridCol: number;
  gridRow: number;
  drawX: number;
  drawY: number;
}

export interface BBoxTileGridCalculation {
  zoom: number;
  minTx: number;
  maxTx: number;
  minTy: number;
  maxTy: number;
  cols: number;
  rows: number;
  totalTiles: number;
  canvasWidthPx: number;
  canvasHeightPx: number;
  estimatedRamBytes: number;
  exactBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  outerTileBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  stitchedBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  cropBounds: KmzWebMercatorCropBounds;
  deMercatorSpec: KmzDeMercatorAspectRatioSpec;
  garminGrid: GarminKmz1024GridCalculation;
  tiles: BBoxTileGridSpec[];
}

/**
 * Calculates the exact Web Mercator pixel crop bounds (`map.project(nwLatLng, zoom)` & `map.project(seLatLng, zoom)`)
 * and the De-Mercatorized (EPSG:4326 / Plate Carrée) final canvas dimensions matching `geoAspectRatio = geoWidth / geoHeight`.
 */
export function calculateKmzDeMercatorProjectionSpec(
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number },
  zoom: number,
  mapInstance?: LeafletProjectorLike | null
): {
  exactBounds: { north: number; south: number; east: number; west: number };
  minTx: number;
  maxTx: number;
  minTy: number;
  maxTy: number;
  cropBounds: KmzWebMercatorCropBounds;
  deMercatorSpec: KmzDeMercatorAspectRatioSpec;
} {
  const north = Math.max(bbox.northLat, bbox.southLat);
  const south = Math.min(bbox.northLat, bbox.southLat);
  const west = Math.min(bbox.westLon, bbox.eastLon);
  const east = Math.max(bbox.westLon, bbox.eastLon);
  const safeZoom = Math.max(4, Math.min(18, Math.round(zoom)));

  // Step 1: Exact Web Mercator pixel bounds via map.project(nwLatLng, zoom) and map.project(seLatLng, zoom)
  const map = createWebMercatorMapProjector(mapInstance);
  const nwLatLng = { lat: north, lng: west };
  const seLatLng = { lat: south, lng: east };
  const nwPixel = map.project(nwLatLng, safeZoom);
  const sePixel = map.project(seLatLng, safeZoom);

  const minPixelX = Math.min(nwPixel.x, sePixel.x);
  const maxPixelX = Math.max(nwPixel.x, sePixel.x);
  const minPixelY = Math.min(nwPixel.y, sePixel.y);
  const maxPixelY = Math.max(nwPixel.y, sePixel.y);

  const minTx = Math.floor(minPixelX / 256);
  const maxTx = Math.floor(maxPixelX / 256);
  const minTy = Math.floor(minPixelY / 256);
  const maxTy = Math.floor(maxPixelY / 256);

  const originWorldX = minTx * 256;
  const originWorldY = minTy * 256;

  const cropX = Math.max(0, minPixelX - originWorldX);
  const cropY = Math.max(0, minPixelY - originWorldY);
  const cropWidthPx = Math.max(1, Math.abs(sePixel.x - nwPixel.x));
  const cropHeightPx = Math.max(1, Math.abs(sePixel.y - nwPixel.y));
  const croppedWidthPx = Math.max(1, Math.round(cropWidthPx));
  const croppedHeightPx = Math.max(1, Math.round(cropHeightPx));

  // Step 2: Aspect Ratio Correction (De-Mercator -> EPSG:4326 Plate Carrée)
  const geoWidth = Math.max(1e-9, Math.abs(east - west));
  const geoHeight = Math.max(1e-9, Math.abs(north - south));
  const geoAspectRatio = geoWidth / geoHeight;

  const finalWidthPx = croppedWidthPx;
  const finalHeightPx = Math.max(1, Math.round(finalWidthPx / geoAspectRatio));
  const finalAspectRatio = finalWidthPx / finalHeightPx;
  const mercatorAspectRatio = croppedWidthPx / croppedHeightPx;
  const mercatorStretchFactor = cropHeightPx / finalHeightPx;

  return {
    exactBounds: {
      north,
      south,
      east,
      west,
    },
    minTx,
    maxTx,
    minTy,
    maxTy,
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
      mercatorAspectRatio,
      finalWidthPx,
      finalHeightPx,
      finalAspectRatio,
      mercatorStretchFactor,
    },
  };
}

/**
 * Calculates the exact number of slippy map tiles, stitched canvas dimensions,
 * exact Web Mercator crop bounds (`map.project(nwLatLng, zoom)` / `map.project(seLatLng, zoom)`),
 * De-Mercatorized EPSG:4326 output dimensions, and 1024x1024 Garmin JPEG slices for a drawn geographic BBox at a chosen zoom level.
 */
export function calculateBBoxTileGridForZoom(
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number },
  zoom: number,
  provider: OnlineTileProvider = 'opentopomap',
  maxTilesLimit: number = DEFAULT_KMZ_MAX_TILE_LIMIT,
  mapInstance?: LeafletProjectorLike | null
): BBoxTileGridCalculation {
  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  const safeZoom = Math.max(4, Math.min(maxNativeZoom, Math.round(zoom)));
  const proj = calculateKmzDeMercatorProjectionSpec(bbox, safeZoom, mapInstance);
  const { exactBounds, minTx, maxTx, minTy, maxTy, cropBounds, deMercatorSpec } = proj;
  const garminGrid = calculateGarmin1024GridSpec(
    deMercatorSpec.finalWidthPx,
    deMercatorSpec.finalHeightPx,
    exactBounds,
    GARMIN_KMZ_SLICE_MAX_PX
  );

  const cols = Math.max(1, maxTx - minTx + 1);
  const rows = Math.max(1, maxTy - minTy + 1);
  const totalTiles = cols * rows;
  const canvasWidthPx = cols * 256;
  const canvasHeightPx = rows * 256;
  const estimatedRamBytes = canvasWidthPx * canvasHeightPx * 4;

  const nwGeo = tileXYToLatLon(minTx, minTy, safeZoom);
  const seGeo = tileXYToLatLon(maxTx + 1, maxTy + 1, safeZoom);

  const tiles: BBoxTileGridSpec[] = [];
  // Only allocate individual tile objects when within the safe hardcap to avoid memory waste
  if (totalTiles <= maxTilesLimit) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const gridCol = tx - minTx;
        const gridRow = ty - minTy;
        tiles.push({
          ...buildTileUrlAndFallbacks(safeZoom, tx, ty, provider),
          gridCol,
          gridRow,
          drawX: gridCol * 256,
          drawY: gridRow * 256,
        });
      }
    }
  }

  return {
    zoom: safeZoom,
    minTx,
    maxTx,
    minTy,
    maxTy,
    cols,
    rows,
    totalTiles,
    canvasWidthPx,
    canvasHeightPx,
    estimatedRamBytes,
    exactBounds,
    outerTileBounds: {
      north: Number(nwGeo.lat.toFixed(6)),
      south: Number(seGeo.lat.toFixed(6)),
      east: Number(seGeo.lon.toFixed(6)),
      west: Number(nwGeo.lon.toFixed(6)),
    },
    // Step 3: Exact BBox decimal degrees wrap the cropped & de-Mercatorized GroundOverlay image with zero drift
    stitchedBounds: {
      north: exactBounds.north,
      south: exactBounds.south,
      east: exactBounds.east,
      west: exactBounds.west,
    },
    cropBounds,
    deMercatorSpec,
    garminGrid,
    tiles,
  };
}

export interface KmzTileSafetyValidationResult {
  allowed: boolean;
  blocked: boolean;
  totalTiles: number;
  singleZoomTiles: number;
  maxTilesLimit: number;
  cols: number;
  rows: number;
  canvasWidthPx: number;
  canvasHeightPx: number;
  estimatedRamMB: number;
  warningMessage: string | null;
  stitchedBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  grid: BBoxTileGridCalculation;
}

/**
 * Validates whether a drawn BBox and chosen zoom level(s) are within the strict mobile RAM hardcap
 * BEFORE beginning any tile downloads or HTML5 canvas stitching.
 */
export function validateKmzExportTileSafety(params: {
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number };
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  maxTilesLimit?: number;
  provider?: OnlineTileProvider;
  mapInstance?: LeafletProjectorLike | null;
}): KmzTileSafetyValidationResult {
  const maxTilesLimit = params.maxTilesLimit ?? DEFAULT_KMZ_MAX_TILE_LIMIT;
  const provider = params.provider || 'opentopomap';
  const targetZoom = params.maxZoom !== undefined ? params.maxZoom : params.zoom;

  const grid = calculateBBoxTileGridForZoom(
    params.bbox,
    targetZoom,
    provider,
    maxTilesLimit,
    params.mapInstance
  );

  let totalTiles = grid.totalTiles;
  if (
    params.minZoom !== undefined &&
    params.maxZoom !== undefined &&
    params.minZoom !== params.maxZoom
  ) {
    const plan = enumerateOfflineTilesForBounds({
      northLat: params.bbox.northLat,
      southLat: params.bbox.southLat,
      westLon: params.bbox.westLon,
      eastLon: params.bbox.eastLon,
      minZoom: params.minZoom,
      maxZoom: params.maxZoom,
      provider,
      maxTilesCap: maxTilesLimit,
    });
    totalTiles = plan.totalUncappedCount;
  }

  const blocked = totalTiles > maxTilesLimit;
  const warningMessage = blocked ? formatKmzTileMemoryWarning(totalTiles, maxTilesLimit) : null;
  const estimatedRamMB = Number((grid.estimatedRamBytes / (1024 * 1024)).toFixed(2));

  return {
    allowed: !blocked,
    blocked,
    totalTiles,
    singleZoomTiles: grid.totalTiles,
    maxTilesLimit,
    cols: grid.cols,
    rows: grid.rows,
    canvasWidthPx: grid.canvasWidthPx,
    canvasHeightPx: grid.canvasHeightPx,
    estimatedRamMB,
    warningMessage,
    stitchedBounds: grid.stitchedBounds,
    grid,
  };
}

export interface DesktopKmzZoomResolutionStatus {
  zoom: DesktopKmzExportZoom;
  totalTiles: number;
  dynamicTileLabel: string;
  isHeavyOnPcRam: boolean;
  heavyRamThreshold: number;
  pcRamWarningMessage: string | null;
  garminGrid: GarminKmz1024GridCalculation;
  safety: KmzTileSafetyValidationResult;
}

/**
 * Evaluates a Desktop KMZ Export selection (strictly Z13–Z16), computing the exact `{z}/{x}/{y}` tile count,
 * dynamic `"Mengekspor X Tile"` UI label, `>200` tile PC RAM warning, De-Mercator dimensions, and Garmin 1024×1024 JPEG slice plan.
 */
export function evaluateDesktopKmzZoomAndTileStatus(params: {
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number };
  zoom: number;
  provider?: OnlineTileProvider;
  heavyRamThreshold?: number;
  maxTilesLimit?: number;
  mapInstance?: LeafletProjectorLike | null;
}): DesktopKmzZoomResolutionStatus {
  const clampedZoom = clampDesktopKmzZoom(params.zoom);
  const heavyRamThreshold = params.heavyRamThreshold ?? DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD;
  const maxTilesLimit = params.maxTilesLimit ?? DESKTOP_KMZ_MAX_TILE_HARDCAP;

  const safety = validateKmzExportTileSafety({
    bbox: params.bbox,
    zoom: clampedZoom,
    minZoom: clampedZoom,
    maxZoom: clampedZoom,
    maxTilesLimit,
    provider: params.provider,
    mapInstance: params.mapInstance,
  });

  const totalTiles = safety.totalTiles;
  const dynamicTileLabel = formatDesktopKmzDynamicTileLabel(totalTiles);
  const isHeavyOnPcRam = totalTiles > heavyRamThreshold;
  const pcRamWarningMessage = isHeavyOnPcRam
    ? formatDesktopKmzHeavyRamWarning(totalTiles, clampedZoom, heavyRamThreshold)
    : null;

  return {
    zoom: clampedZoom,
    totalTiles,
    dynamicTileLabel,
    isHeavyOnPcRam,
    heavyRamThreshold,
    pcRamWarningMessage,
    garminGrid: safety.grid.garminGrid,
    safety,
  };
}

/**
 * Enumerates all slippy map tiles inside a geographic Bounding Box (`northLat, southLat, westLon, eastLon`)
 * across a zoom range (`minZoom..maxZoom`) for pre-fetching into Cache Storage / IndexedDB in Offline Manager.
 */
export function enumerateOfflineTilesForBounds(params: {
  northLat: number;
  southLat: number;
  westLon: number;
  eastLon: number;
  minZoom: number;
  maxZoom: number;
  provider?: OnlineTileProvider;
  maxTilesCap?: number;
}): {
  tiles: TileUrlAndFallbacks[];
  totalUncappedCount: number;
  capped: boolean;
} {
  const provider = params.provider || 'opentopomap';
  const maxTilesCap = params.maxTilesCap ?? DEFAULT_KMZ_MAX_TILE_LIMIT;
  const north = Math.max(params.northLat, params.southLat);
  const south = Math.min(params.northLat, params.southLat);
  const west = Math.min(params.westLon, params.eastLon);
  const east = Math.max(params.westLon, params.eastLon);
  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  const zStart = Math.max(4, Math.min(maxNativeZoom, Math.round(Math.min(params.minZoom, params.maxZoom))));
  const zEnd = Math.max(zStart, Math.min(maxNativeZoom, Math.round(Math.max(params.minZoom, params.maxZoom))));

  const tiles: TileUrlAndFallbacks[] = [];
  let totalUncappedCount = 0;

  for (let z = zStart; z <= zEnd; z++) {
    const tl = latLonToTileXY(north, west, z);
    const br = latLonToTileXY(south, east, z);
    const minTx = Math.floor(Math.min(tl.x, br.x));
    const maxTx = Math.floor(Math.max(tl.x, br.x));
    const minTy = Math.floor(Math.min(tl.y, br.y));
    const maxTy = Math.floor(Math.max(tl.y, br.y));

    for (let tx = minTx; tx <= maxTx; tx++) {
      for (let ty = minTy; ty <= maxTy; ty++) {
        totalUncappedCount++;
        if (tiles.length < maxTilesCap) {
          tiles.push(buildTileUrlAndFallbacks(z, tx, ty, provider));
        }
      }
    }
  }

  return {
    tiles,
    totalUncappedCount,
    capped: totalUncappedCount > maxTilesCap,
  };
}

// ============================================================================
// 11. ONLINE MAP INTERACTION CONFIG & WEB MERCATOR CAMERA PAN / ZOOM HELPERS
// ============================================================================

export interface MapInteractionOptions {
  scrollWheelZoom: boolean;
  touchZoom: boolean;
  dragging: boolean;
  doubleClickZoom: boolean;
  boxZoom: boolean;
  keyboard: boolean;
  preferCanvas: boolean;
}

/**
 * Global viewport meta content string to strictly prevent mobile browsers from scaling the UI.
 */
export const LOCKED_VIEWPORT_META_CONTENT =
  'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';

/**
 * Default map interaction options ensuring scrollWheelZoom, touchZoom,
 * dragging, doubleClickZoom, and preferCanvas (hardware-accelerated Canvas renderer)
 * are all enabled (true) when basemaps load.
 */
export const DEFAULT_MAP_INTERACTION_OPTIONS: MapInteractionOptions = {
  scrollWheelZoom: true,
  touchZoom: true,
  dragging: true,
  doubleClickZoom: true,
  boxZoom: true,
  keyboard: true,
  preferCanvas: true,
};

export function createMapInteractionConfig(
  overrides?: Partial<MapInteractionOptions>
): MapInteractionOptions {
  return {
    scrollWheelZoom: overrides?.scrollWheelZoom ?? true,
    touchZoom: overrides?.touchZoom ?? true,
    dragging: overrides?.dragging ?? true,
    doubleClickZoom: overrides?.doubleClickZoom ?? true,
    boxZoom: overrides?.boxZoom ?? true,
    keyboard: overrides?.keyboard ?? true,
    preferCanvas: overrides?.preferCanvas ?? true,
  };
}

export const CROSSHAIR_MOVE_THROTTLE_MS = 100;

export interface CrosshairMoveCoordinatePayload {
  utm: [number, number];
  latLon: { lat: number; lon: number };
}

/**
 * Creates a ~100ms leading + trailing throttled handler for map `move` center crosshair
 * coordinate updates so 60fps panning never floods parent React component re-renders.
 */
export function createThrottledCrosshairMoveHandler(
  onUpdate: (utm: [number, number], latLon: { lat: number; lon: number }) => void,
  throttleMs: number = CROSSHAIR_MOVE_THROTTLE_MS
) {
  let lastInvokeMs = -Infinity;
  let pendingPayload: CrosshairMoveCoordinatePayload | null = null;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const invoke = (payload: CrosshairMoveCoordinatePayload, nowMs: number) => {
    lastInvokeMs = nowMs;
    pendingPayload = null;
    onUpdate(payload.utm, payload.latLon);
  };

  const trigger = (
    utm: [number, number],
    latLon: { lat: number; lon: number },
    nowMs: number = Date.now()
  ) => {
    const elapsed = nowMs - lastInvokeMs;
    if (elapsed >= throttleMs) {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      invoke({ utm, latLon }, nowMs);
      return;
    }

    pendingPayload = { utm, latLon };
    if (timerId === null) {
      const remainingMs = Math.max(1, throttleMs - elapsed);
      timerId = setTimeout(() => {
        timerId = null;
        if (pendingPayload) {
          invoke(pendingPayload, Date.now());
        }
      }, remainingMs);
    }
  };

  const flush = (nowMs: number = Date.now()) => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (pendingPayload) {
      invoke(pendingPayload, nowMs);
    }
  };

  const cancel = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    pendingPayload = null;
  };

  return {
    trigger,
    flush,
    cancel,
  };
}

/**
 * Computes the next map transform `{ x, y, scale }` and online camera zoom delta
 * for wheel scrolling, trackpad pinch-to-zoom (`ctrlKey === true`), or double-click zoom,
 * anchored at `(cursorX, cursorY)` inside the map container.
 */
export function computeWheelAndPinchMapZoom(params: {
  prevTransform: { x: number; y: number; scale: number };
  cursorX: number;
  cursorY: number;
  deltaY: number;
  ctrlKey?: boolean;
  isDoubleClick?: boolean;
  minScale?: number;
  maxScale?: number;
}): {
  nextTransform: { x: number; y: number; scale: number };
  onlineZoomDelta: number;
  scaleFactor: number;
} {
  const minScale = params.minScale ?? 0.15;
  const maxScale = params.maxScale ?? 6.0;
  const prev = params.prevTransform;

  let factor = 1;
  let onlineZoomDelta = 0;

  if (params.isDoubleClick) {
    factor = 1.35;
    onlineZoomDelta = 1;
  } else if (params.ctrlKey) {
    // Trackpad pinch-to-zoom sends wheel events with ctrlKey = true and fine deltaY
    const clampedDelta = Math.max(-60, Math.min(60, params.deltaY));
    factor = Math.exp(-clampedDelta * 0.012);
    onlineZoomDelta = Number((-clampedDelta * 0.025).toFixed(3));
  } else if (params.deltaY !== 0) {
    const zoomSpeed = 0.12;
    factor = params.deltaY < 0 ? 1 + zoomSpeed : 1 / (1 + zoomSpeed);
    onlineZoomDelta = params.deltaY < 0 ? 0.5 : -0.5;
  }

  const newScale = Math.max(minScale, Math.min(maxScale, prev.scale * factor));
  const effectiveRatio = prev.scale > 0 ? newScale / prev.scale : 1;
  const newX = params.cursorX - (params.cursorX - prev.x) * effectiveRatio;
  const newY = params.cursorY - (params.cursorY - prev.y) * effectiveRatio;

  return {
    nextTransform: {
      x: newX,
      y: newY,
      scale: newScale,
    },
    onlineZoomDelta,
    scaleFactor: effectiveRatio,
  };
}

export function latToMercatorNormY(lat: number): number {
  const safeLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (safeLat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2;
}

export function mercatorNormYToLat(normY: number): number {
  const clampedY = Math.max(1e-9, Math.min(1 - 1e-9, normY));
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - 2 * clampedY)));
  return Math.max(-85.05112878, Math.min(85.05112878, (latRad * 180) / Math.PI));
}

export function lonToMercatorNormX(lon: number): number {
  return (lon + 180) / 360;
}

function mercatorNormXToLon(normX: number): number {
  const wrapped = ((normX % 1) + 1) % 1;
  const lon = wrapped * 360 - 180;
  return Math.max(-180, Math.min(180, lon));
}

/**
 * Pans an online slippy map camera (`centerLat`, `centerLon`, `zoom`) by screen pixel deltas
 * (`deltaScreenX`, `deltaScreenY`) using exact Web Mercator projection math without precision loss.
 * Positive `deltaScreenX` (dragging cursor right) moves the camera West (decreases centerLon).
 * Positive `deltaScreenY` (dragging cursor down) moves the camera North (increases centerLat).
 */
export function panOnlineCameraByPixels(
  startCamera: { centerLat: number; centerLon: number; zoom: number },
  deltaScreenX: number,
  deltaScreenY: number
): { centerLat: number; centerLon: number; zoom: number } {
  const safeZoom = Math.max(3, Math.min(18, startCamera.zoom));
  const worldSizePx = 256 * Math.pow(2, safeZoom);
  const startNormX = lonToMercatorNormX(startCamera.centerLon);
  const startNormY = latToMercatorNormY(startCamera.centerLat);

  const nextNormX = startNormX - deltaScreenX / worldSizePx;
  const nextNormY = startNormY - deltaScreenY / worldSizePx;

  return {
    centerLat: Number(mercatorNormYToLat(nextNormY).toFixed(6)),
    centerLon: Number(mercatorNormXToLon(nextNormX).toFixed(6)),
    zoom: safeZoom,
  };
}

/**
 * Zooms an online slippy map camera (`centerLat`, `centerLon`, `zoom`) by `zoomDelta`
 * while keeping the geographic coordinate under the cursor offset
 * (`cursorOffsetXFromCenter`, `cursorOffsetYFromCenter`) anchored at the same screen point.
 */
export function zoomOnlineCameraAtPoint(
  camera: { centerLat: number; centerLon: number; zoom: number },
  zoomDelta: number,
  cursorOffsetXFromCenter: number = 0,
  cursorOffsetYFromCenter: number = 0,
  minZoom: number = 3,
  maxZoom: number = 18
): { centerLat: number; centerLon: number; zoom: number } {
  const prevZoom = Math.max(minZoom, Math.min(maxZoom, camera.zoom));
  const nextZoom = Math.max(
    minZoom,
    Math.min(maxZoom, Number((prevZoom + zoomDelta).toFixed(2)))
  );
  if (Math.abs(nextZoom - prevZoom) < 1e-6) {
    return {
      centerLat: camera.centerLat,
      centerLon: camera.centerLon,
      zoom: prevZoom,
    };
  }

  const oldWorldSize = 256 * Math.pow(2, prevZoom);
  const newWorldSize = 256 * Math.pow(2, nextZoom);

  const centerNormX = lonToMercatorNormX(camera.centerLon);
  const centerNormY = latToMercatorNormY(camera.centerLat);

  // Geographic point under the cursor before zoom
  const anchorNormX = centerNormX + cursorOffsetXFromCenter / oldWorldSize;
  const anchorNormY = centerNormY + cursorOffsetYFromCenter / oldWorldSize;

  // New center so that anchor remains at cursorOffsetFromCenter after zoom
  const nextCenterNormX = anchorNormX - cursorOffsetXFromCenter / newWorldSize;
  const nextCenterNormY = anchorNormY - cursorOffsetYFromCenter / newWorldSize;

  return {
    centerLat: Number(mercatorNormYToLat(nextCenterNormY).toFixed(6)),
    centerLon: Number(mercatorNormXToLon(nextCenterNormX).toFixed(6)),
    zoom: nextZoom,
  };
}

/**
 * Converts a geographic coordinate (`lat`, `lon`) to viewport screen pixels (`x`, `y`)
 * for an active online slippy map camera.
 */
export function onlineCameraLatLonToScreen(
  lat: number,
  lon: number,
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  const worldSizePx = 256 * Math.pow(2, Math.max(3, Math.min(18, camera.zoom)));
  const dNormX = lonToMercatorNormX(lon) - lonToMercatorNormX(camera.centerLon);
  const dNormY = latToMercatorNormY(lat) - latToMercatorNormY(camera.centerLat);
  return {
    x: viewportWidth / 2 + dNormX * worldSizePx,
    y: viewportHeight / 2 + dNormY * worldSizePx,
  };
}

/**
 * Converts viewport screen pixels (`screenX`, `screenY`) to geographic coordinates (`lat`, `lon`)
 * for an active online slippy map camera.
 */
export function onlineCameraScreenToLatLon(
  screenX: number,
  screenY: number,
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number
): { lat: number; lon: number } {
  const worldSizePx = 256 * Math.pow(2, Math.max(3, Math.min(18, camera.zoom)));
  const normX =
    lonToMercatorNormX(camera.centerLon) + (screenX - viewportWidth / 2) / worldSizePx;
  const normY =
    latToMercatorNormY(camera.centerLat) + (screenY - viewportHeight / 2) / worldSizePx;
  return {
    lat: Number(mercatorNormYToLat(normY).toFixed(6)),
    lon: Number(mercatorNormXToLon(normX).toFixed(6)),
  };
}

// ============================================================================
// 12. DYNAMIC GEOGRAPHIC GRATICULE (LAT/LON) BOUNDING-BOX CALCULATOR
// ============================================================================

export interface GraticuleLineSpec {
  deg: number;
  arcSeconds: number;
  label: string;
  isEquator?: boolean;
  isMajorDegree?: boolean;
}

export interface DynamicGraticuleResult {
  stepArcSeconds: number;
  stepDegrees: number;
  latLines: GraticuleLineSpec[];
  lonLines: GraticuleLineSpec[];
  bounds: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
}

/**
 * Formats an integer arc-second coordinate into a concise, high-contrast DMS label
 * suitable for map graticule lines across any zoom scale (degrees, minutes, or seconds).
 */
export function formatGraticuleDmsLabel(
  totalArcSeconds: number,
  isLat: boolean,
  stepArcSeconds: number = 30
): string {
  if (isLat && Math.abs(totalArcSeconds) === 0) {
    return '0°00\' (Khatulistiwa)';
  }
  const dir = isLat
    ? totalArcSeconds >= 0
      ? 'N'
      : 'S'
    : totalArcSeconds >= 0
    ? 'E'
    : 'W';
  const absSec = Math.round(Math.abs(totalArcSeconds));
  const deg = Math.floor(absSec / 3600);
  const remSec = absSec % 3600;
  const min = Math.floor(remSec / 60);
  const sec = remSec % 60;

  if (stepArcSeconds >= 3600 && min === 0 && sec === 0) {
    return `${deg}°00'${dir}`;
  }
  if (sec === 0 && stepArcSeconds >= 60) {
    return `${deg}°${String(min).padStart(2, '0')}'${dir}`;
  }
  return `${deg}°${String(min).padStart(2, '0')}'${String(sec).padStart(2, '0')}"${dir}`;
}

/**
 * Dynamically calculates geographic Graticule (Latitude & Longitude) grid lines
 * for a given visible viewport bounding box (`minLat, maxLat, minLon, maxLon`).
 * Automatically adapts interval step from 10° (continental view) down to 5" (street/tactical zoom)
 * whenever the user pans or zooms the map.
 */
export function computeDynamicGraticuleLines(
  bounds: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  },
  targetLineCount: number = 6
): DynamicGraticuleResult {
  const minLat = Math.max(-85, Math.min(85, Math.min(bounds.minLat, bounds.maxLat)));
  const maxLat = Math.max(-85, Math.min(85, Math.max(bounds.minLat, bounds.maxLat)));
  const minLon = Math.max(-180, Math.min(180, Math.min(bounds.minLon, bounds.maxLon)));
  const maxLon = Math.max(-180, Math.min(180, Math.max(bounds.minLon, bounds.maxLon)));

  const latSpanSec = Math.max(10, (maxLat - minLat) * 3600);
  const lonSpanSec = Math.max(10, (maxLon - minLon) * 3600);
  const refSpanSec = Math.max(latSpanSec, lonSpanSec * 0.85);
  const idealStepSec = refSpanSec / Math.max(2, targetLineCount);

  // Standard cartographic DMS intervals in arc-seconds:
  // 5", 10", 15", 30", 1', 2', 5', 10', 15', 30', 1°, 2°, 5°, 10°, 15°, 30°
  const CANDIDATE_STEPS_SEC = [
    5,
    10,
    15,
    30,
    60,
    120,
    300,
    600,
    900,
    1800,
    3600,
    7200,
    18000,
    36000,
    54000,
    108000,
  ];

  let stepArcSeconds = CANDIDATE_STEPS_SEC[CANDIDATE_STEPS_SEC.length - 1];
  for (const step of CANDIDATE_STEPS_SEC) {
    if (step >= idealStepSec * 0.72) {
      stepArcSeconds = step;
      break;
    }
  }

  const startLatSec = Math.ceil((minLat * 3600) / stepArcSeconds) * stepArcSeconds;
  const endLatSec = Math.floor((maxLat * 3600) / stepArcSeconds) * stepArcSeconds;
  const startLonSec = Math.ceil((minLon * 3600) / stepArcSeconds) * stepArcSeconds;
  const endLonSec = Math.floor((maxLon * 3600) / stepArcSeconds) * stepArcSeconds;

  const latLines: GraticuleLineSpec[] = [];
  for (let latSec = startLatSec; latSec <= endLatSec; latSec += stepArcSeconds) {
    if (latLines.length > 40) break;
    const deg = Number((latSec / 3600).toFixed(6));
    latLines.push({
      deg,
      arcSeconds: latSec,
      label: formatGraticuleDmsLabel(latSec, true, stepArcSeconds),
      isEquator: latSec === 0,
      isMajorDegree: latSec % 3600 === 0,
    });
  }

  const lonLines: GraticuleLineSpec[] = [];
  for (let lonSec = startLonSec; lonSec <= endLonSec; lonSec += stepArcSeconds) {
    if (lonLines.length > 40) break;
    const deg = Number((lonSec / 3600).toFixed(6));
    lonLines.push({
      deg,
      arcSeconds: lonSec,
      label: formatGraticuleDmsLabel(lonSec, false, stepArcSeconds),
      isMajorDegree: lonSec % 3600 === 0,
    });
  }

  return {
    stepArcSeconds,
    stepDegrees: Number((stepArcSeconds / 3600).toFixed(6)),
    latLines,
    lonLines,
    bounds: { minLat, maxLat, minLon, maxLon },
  };
}

// ============================================================================
// 13. DYNAMIC UTM GRID (EASTING / NORTHING) BOUNDING-BOX CALCULATOR
// ============================================================================

export interface UtmGridLineSpec {
  meters: number;
  axis: 'E' | 'N';
  shortLabel: string;
  fullLabel: string;
  isMajorKm: boolean;
}

export interface DynamicUtmGridResult {
  stepMeters: number;
  eastingLines: UtmGridLineSpec[];
  northingLines: UtmGridLineSpec[];
  boundsUtm: {
    minE: number;
    maxE: number;
    minN: number;
    maxN: number;
  };
}

/**
 * Formats a UTM Easting or Northing meter value into a concise tactical grid label
 * (e.g., "0672" / "672000 mE" or "9148" / "9148000 mN").
 */
export function formatUtmGridLabel(
  valueMeters: number,
  axis: 'E' | 'N',
  stepMeters: number = 1000
): { shortLabel: string; fullLabel: string } {
  const rounded = Math.round(valueMeters);
  const fullLabel = `${rounded} m${axis}`;
  if (stepMeters >= 1000 && rounded % 1000 === 0) {
    const km = Math.round(rounded / 1000);
    return {
      shortLabel: `${km} (${rounded} m${axis})`,
      fullLabel,
    };
  }
  return {
    shortLabel: `${rounded} m${axis}`,
    fullLabel,
  };
}

/**
 * Dynamically calculates main UTM Grid lines (Easting & Northing) for a visible UTM bounding box.
 * Automatically adapts interval step (500m, 1km, 2km, 5km, 10km, 20km, 50km, 100km, 200km, 500km)
 * whenever the user zooms or pans the map. (100m sub-grid is intentionally excluded).
 */
export function computeDynamicUtmGridLines(
  boundsUtm: {
    minE: number;
    maxE: number;
    minN: number;
    maxN: number;
  },
  targetLineCount: number = 7
): DynamicUtmGridResult {
  const minE = Math.min(boundsUtm.minE, boundsUtm.maxE);
  const maxE = Math.max(boundsUtm.minE, boundsUtm.maxE);
  const minN = Math.min(boundsUtm.minN, boundsUtm.maxN);
  const maxN = Math.max(boundsUtm.minN, boundsUtm.maxN);

  const spanE = Math.max(200, maxE - minE);
  const spanN = Math.max(200, maxN - minN);
  const refSpan = Math.min(spanE, spanN) > 0 ? (spanE + spanN) * 0.5 : Math.max(spanE, spanN);
  const idealStep = refSpan / Math.max(2, targetLineCount);

  // Main UTM Grid candidate intervals in meters (no 100m sub-grid):
  const CANDIDATE_STEPS_METERS = [
    500,
    1000,
    2000,
    5000,
    10000,
    20000,
    50000,
    100000,
    200000,
    500000,
    1000000,
  ];

  let stepMeters = CANDIDATE_STEPS_METERS[CANDIDATE_STEPS_METERS.length - 1];
  for (const step of CANDIDATE_STEPS_METERS) {
    if (step >= idealStep * 0.68) {
      stepMeters = step;
      break;
    }
  }

  const startE = Math.ceil(minE / stepMeters) * stepMeters;
  const endE = Math.floor(maxE / stepMeters) * stepMeters;
  const startN = Math.ceil(minN / stepMeters) * stepMeters;
  const endN = Math.floor(maxN / stepMeters) * stepMeters;

  const eastingLines: UtmGridLineSpec[] = [];
  for (let e = startE; e <= endE; e += stepMeters) {
    if (eastingLines.length > 48) break;
    const labels = formatUtmGridLabel(e, 'E', stepMeters);
    eastingLines.push({
      meters: e,
      axis: 'E',
      shortLabel: labels.shortLabel,
      fullLabel: labels.fullLabel,
      isMajorKm: e % 1000 === 0,
    });
  }

  const northingLines: UtmGridLineSpec[] = [];
  for (let n = startN; n <= endN; n += stepMeters) {
    if (northingLines.length > 48) break;
    const labels = formatUtmGridLabel(n, 'N', stepMeters);
    northingLines.push({
      meters: n,
      axis: 'N',
      shortLabel: labels.shortLabel,
      fullLabel: labels.fullLabel,
      isMajorKm: n % 1000 === 0,
    });
  }

  return {
    stepMeters,
    eastingLines,
    northingLines,
    boundsUtm: { minE, maxE, minN, maxN },
  };
}

/**
 * Computes the visible UTM bounding box and reference UTM Zone for an Online Map camera
 * across both wide-area views (e.g. Zoom 5 Indonesia) and tactical views (Zoom 10-18).
 */
export function onlineCameraScreenBoundsToUtm(
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number
): {
  zone: number;
  isSouth: boolean;
  zoneLabel: string;
  centerE: number;
  centerN: number;
  metersPerDegLon: number;
  metersPerDegLat: number;
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number };
} {
  const zoneInfo = detectUtmZoneFromLatLon(camera.centerLat, camera.centerLon);
  const zone = zoneInfo.zone;
  const isSouth = zoneInfo.hemisphere === 'S';
  const [centerE, centerN] = latLonToUtm(camera.centerLat, camera.centerLon, zone, isSouth);

  const topLeftGeo = onlineCameraScreenToLatLon(0, 0, camera, viewportWidth, viewportHeight);
  const bottomRightGeo = onlineCameraScreenToLatLon(
    viewportWidth,
    viewportHeight,
    camera,
    viewportWidth,
    viewportHeight
  );

  const cosLat = Math.max(0.15, Math.cos((camera.centerLat * Math.PI) / 180));
  const metersPerDegLon = 111319.49 * 0.9996 * cosLat;
  const metersPerDegLat = 110574.0 * 0.9996;

  const lonSpan = Math.abs(bottomRightGeo.lon - topLeftGeo.lon);
  if (lonSpan <= 8) {
    const [ulE, ulN] = latLonToUtm(topLeftGeo.lat, topLeftGeo.lon, zone, isSouth);
    const [lrE, lrN] = latLonToUtm(bottomRightGeo.lat, bottomRightGeo.lon, zone, isSouth);
    return {
      zone,
      isSouth,
      zoneLabel: zoneInfo.zoneLabel,
      centerE,
      centerN,
      metersPerDegLon,
      metersPerDegLat,
      boundsUtm: {
        minE: Math.min(ulE, lrE),
        maxE: Math.max(ulE, lrE),
        minN: Math.min(ulN, lrN),
        maxN: Math.max(ulN, lrN),
      },
    };
  }

  // Wide-area projection fallback (e.g. Zoom 5 Indonesia overview spanning multiple zones)
  const minE = centerE + (Math.min(topLeftGeo.lon, bottomRightGeo.lon) - camera.centerLon) * metersPerDegLon;
  const maxE = centerE + (Math.max(topLeftGeo.lon, bottomRightGeo.lon) - camera.centerLon) * metersPerDegLon;
  const minN = centerN + (Math.min(topLeftGeo.lat, bottomRightGeo.lat) - camera.centerLat) * metersPerDegLat;
  const maxN = centerN + (Math.max(topLeftGeo.lat, bottomRightGeo.lat) - camera.centerLat) * metersPerDegLat;

  return {
    zone,
    isSouth,
    zoneLabel: zoneInfo.zoneLabel,
    centerE,
    centerN,
    metersPerDegLon,
    metersPerDegLat,
    boundsUtm: { minE, maxE, minN, maxN },
  };
}

/**
 * Projects a UTM (easting, northing) coordinate onto the Online Map screen canvas (x, y)
 * consistently with onlineCameraScreenBoundsToUtm.
 */
export function onlineCameraUtmToScreen(
  easting: number,
  northing: number,
  camera: { centerLat: number; centerLon: number; zoom: number },
  utmRef: {
    zone: number;
    isSouth: boolean;
    centerE: number;
    centerN: number;
    metersPerDegLon: number;
    metersPerDegLat: number;
  },
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  if (Math.abs(easting - 500000) <= 450000) {
    const { lat, lon } = utmToLatLon(easting, northing, utmRef.zone, utmRef.isSouth);
    return onlineCameraLatLonToScreen(lat, lon, camera, viewportWidth, viewportHeight);
  }
  const lon = camera.centerLon + (easting - utmRef.centerE) / utmRef.metersPerDegLon;
  const lat = camera.centerLat + (northing - utmRef.centerN) / utmRef.metersPerDegLat;
  return onlineCameraLatLonToScreen(lat, lon, camera, viewportWidth, viewportHeight);
}

// ============================================================================
// 14. OFFLINE MANAGER MINI-MAP STATE SYNC & GEOGRAPHIC BBOX PROJECTION HELPERS
// ============================================================================

export interface GeographicBBox {
  northLat: number;
  southLat: number;
  westLon: number;
  eastLon: number;
}

export interface MiniMapScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
  northWest: { x: number; y: number };
  southEast: { x: number; y: number };
}

/**
 * Converts a drawn pixel rectangle `{ x1, y1, x2, y2 }` on the Offline Manager Mini-Map
 * overlay canvas (z-20) into exact geographic Bounding Box coordinates (`northLat, southLat, westLon, eastLon`)
 * based on the mini-map's current Web Mercator camera (`centerLat`, `centerLon`, `zoom`).
 */
export function computeBBoxFromMiniMapScreenRect(
  screenRect: { x1: number; y1: number; x2: number; y2: number },
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number
): GeographicBBox {
  const minX = Math.max(0, Math.min(viewportWidth, Math.min(screenRect.x1, screenRect.x2)));
  const maxX = Math.max(0, Math.min(viewportWidth, Math.max(screenRect.x1, screenRect.x2)));
  const minY = Math.max(0, Math.min(viewportHeight, Math.min(screenRect.y1, screenRect.y2)));
  const maxY = Math.max(0, Math.min(viewportHeight, Math.max(screenRect.y1, screenRect.y2)));

  const nw = onlineCameraScreenToLatLon(minX, minY, camera, viewportWidth, viewportHeight);
  const se = onlineCameraScreenToLatLon(maxX, maxY, camera, viewportWidth, viewportHeight);

  return {
    northLat: Number(Math.max(nw.lat, se.lat).toFixed(5)),
    southLat: Number(Math.min(nw.lat, se.lat).toFixed(5)),
    westLon: Number(Math.min(nw.lon, se.lon).toFixed(5)),
    eastLon: Number(Math.max(nw.lon, se.lon).toFixed(5)),
  };
}

/**
 * Projects a geographic Bounding Box (`northLat, southLat, westLon, eastLon`) onto the
 * Offline Manager Mini-Map overlay canvas (`x, y, width, height`) for the given Web Mercator camera.
 */
export function projectBBoxToMiniMapScreenRect(
  bbox: GeographicBBox,
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number
): MiniMapScreenRect {
  const north = Math.max(bbox.northLat, bbox.southLat);
  const south = Math.min(bbox.northLat, bbox.southLat);
  const west = Math.min(bbox.westLon, bbox.eastLon);
  const east = Math.max(bbox.westLon, bbox.eastLon);

  const nw = onlineCameraLatLonToScreen(north, west, camera, viewportWidth, viewportHeight);
  const se = onlineCameraLatLonToScreen(south, east, camera, viewportWidth, viewportHeight);

  const x = Math.min(nw.x, se.x);
  const y = Math.min(nw.y, se.y);
  const width = Math.max(6, Math.abs(se.x - nw.x));
  const height = Math.max(6, Math.abs(se.y - nw.y));

  return {
    x,
    y,
    width,
    height,
    northWest: { x, y },
    southEast: { x: x + width, y: y + height },
  };
}

export interface OfflineMiniMapSyncInput {
  isOnlineOnlyMode?: boolean;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  activeOnlineMap?: { onlineTileProvider?: OnlineTileProvider } | null;
  activeRasterMap?: {
    id?: string;
    title?: string;
    calibration?: MapCalibration;
  } | null;
  activeCalibration?: MapCalibration | null;
  mapTransform?: { x: number; y: number; scale: number } | null;
  viewportWidth?: number;
  viewportHeight?: number;
  miniMapWidth?: number;
  miniMapHeight?: number;
}

export interface OfflineMiniMapSyncResult {
  centerLat: number;
  centerLon: number;
  zoom: number;
  activeProvider: OnlineTileProvider;
  sourceMode: 'online_camera' | 'raster_viewport' | 'default_claket';
  defaultBBox: GeographicBBox;
}

/**
 * Synchronizes the Offline Manager Mini-Map camera (`centerLat`, `centerLon`, `zoom`),
 * active basemap provider (`opentopomap` | `esri_world_imagery` | `terrain_hillshade` | `rbi_big`), and initial geographic BBox
 * directly from the main map's state.
 */
export function computeOfflineMiniMapSyncState(
  input: OfflineMiniMapSyncInput
): OfflineMiniMapSyncResult {
  const activeProvider: OnlineTileProvider =
    input.activeOnlineMap?.onlineTileProvider === 'esri_world_imagery'
      ? 'esri_world_imagery'
      : input.activeOnlineMap?.onlineTileProvider === 'terrain_hillshade'
      ? 'terrain_hillshade'
      : input.activeOnlineMap?.onlineTileProvider === 'rbi_big'
      ? 'rbi_big'
      : 'opentopomap';

  const miniW = input.miniMapWidth || 320;
  const miniH = input.miniMapHeight || 200;

  let centerLat = -7.6742;
  let centerLon = 112.5615;
  let zoom = 13;
  let sourceMode: 'online_camera' | 'raster_viewport' | 'default_claket' = 'default_claket';

  if (input.isOnlineOnlyMode && input.onlineCamera) {
    centerLat = Number(input.onlineCamera.centerLat.toFixed(6));
    centerLon = Number(input.onlineCamera.centerLon.toFixed(6));
    zoom = Math.max(4, Math.min(getProviderMaxNativeZoom(activeProvider), Math.round(input.onlineCamera.zoom)));
    sourceMode = 'online_camera';
  } else if ((input.activeRasterMap || input.activeCalibration) && input.mapTransform) {
    const cal = input.activeRasterMap?.calibration || input.activeCalibration || CLAKET_CALIBRATION;
    const vw = input.viewportWidth || 1200;
    const vh = input.viewportHeight || 800;
    const safeScale = Math.max(0.05, input.mapTransform.scale);

    const centerPx = (vw / 2 - input.mapTransform.x) / safeScale;
    const centerPy = (vh / 2 - input.mapTransform.y) / safeScale;
    const [easting, northing] = pixelToUtm(centerPx, centerPy, cal);
    const zoneNum = typeof cal.zone === 'number' ? cal.zone : 49;
    const isSouth = cal.hemisphere !== 'N';
    const geo = utmToLatLon(easting, northing, zoneNum, isSouth);

    if (Number.isFinite(geo.lat) && Number.isFinite(geo.lon)) {
      centerLat = Number(geo.lat.toFixed(6));
      centerLon = Number(geo.lon.toFixed(6));
    }

    const innerW = Math.max(100, cal.widthPixels || 2519);
    const utmSpanX = Math.max(100, Math.abs((cal.lowerRightX || 677594.685) - (cal.upperLeftX || 669593.295)));
    const metersPerRasterPx =
      typeof cal.pixelsPerKm === 'number' && cal.pixelsPerKm > 0
        ? 1000 / cal.pixelsPerKm
        : utmSpanX / innerW;
    const metersPerScreenPx = metersPerRasterPx / safeScale;
    const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180));
    const estZoom = Math.log2((156543.03392 * cosLat) / Math.max(0.1, metersPerScreenPx));
    zoom = Math.max(5, Math.min(16, Math.round(estZoom)));
    sourceMode = 'raster_viewport';
  } else if (input.onlineCamera) {
    centerLat = Number(input.onlineCamera.centerLat.toFixed(6));
    centerLon = Number(input.onlineCamera.centerLon.toFixed(6));
    zoom = Math.max(4, Math.min(17, Math.round(input.onlineCamera.zoom)));
    sourceMode = 'online_camera';
  }

  const camera = { centerLat, centerLon, zoom };
  const padX = Math.round(miniW * 0.2);
  const padY = Math.round(miniH * 0.2);
  const defaultBBox = computeBBoxFromMiniMapScreenRect(
    {
      x1: padX,
      y1: padY,
      x2: miniW - padX,
      y2: miniH - padY,
    },
    camera,
    miniW,
    miniH
  );

  return {
    centerLat,
    centerLon,
    zoom,
    activeProvider,
    sourceMode,
    defaultBBox,
  };
}

/**
 * Pans the Offline Manager Mini-Map camera by `(deltaScreenX, deltaScreenY)` pixels
 * and either keeps the BBox locked to its geographic coordinates (`geo_lock`) OR
 * dynamically updates the BBox geographic coordinates to follow the panned view (`follow_pan`).
 */
export function panMiniMapAndBBox(params: {
  startCamera: { centerLat: number; centerLon: number; zoom: number };
  startBBox: GeographicBBox;
  deltaScreenX: number;
  deltaScreenY: number;
  viewportWidth: number;
  viewportHeight: number;
  bboxMode?: 'geo_lock' | 'follow_pan';
}): {
  camera: { centerLat: number; centerLon: number; zoom: number };
  bbox: GeographicBBox;
} {
  const nextCamera = panOnlineCameraByPixels(
    params.startCamera,
    params.deltaScreenX,
    params.deltaScreenY
  );

  if (params.bboxMode === 'follow_pan') {
    const startRect = projectBBoxToMiniMapScreenRect(
      params.startBBox,
      params.startCamera,
      params.viewportWidth,
      params.viewportHeight
    );
    const nextBBox = computeBBoxFromMiniMapScreenRect(
      {
        x1: startRect.northWest.x,
        y1: startRect.northWest.y,
        x2: startRect.southEast.x,
        y2: startRect.southEast.y,
      },
      nextCamera,
      params.viewportWidth,
      params.viewportHeight
    );
    return {
      camera: nextCamera,
      bbox: nextBBox,
    };
  }

  return {
    camera: nextCamera,
    bbox: params.startBBox,
  };
}

export interface MiniMapSlippyTileSpec {
  key: string;
  cacheKey: string;
  z: number;
  x: number;
  y: number;
  drawX: number;
  drawY: number;
  tilePxSize: number;
  primaryUrl: string;
  fallbackUrl: string;
  hillshadeKey?: string;
  hillshadeUrl?: string;
}

/**
 * Computes all visible slippy map tiles for the Offline Manager Mini-Map viewport (`width`, `height`)
 * at `camera: { centerLat, centerLon, zoom }` for `'opentopomap'`, `'esri_world_imagery'`, `'terrain_hillshade'`, or `'rbi_big'`.
 */
export function getVisibleMiniMapSlippyTiles(
  camera: { centerLat: number; centerLon: number; zoom: number },
  viewportWidth: number,
  viewportHeight: number,
  provider: OnlineTileProvider = 'opentopomap'
): MiniMapSlippyTileSpec[] {
  const maxNativeZoom = getProviderMaxNativeZoom(provider);
  const safeZoom = Math.max(3, Math.min(18, camera.zoom));
  const zInt = Math.max(3, Math.min(maxNativeZoom, Math.round(safeZoom)));
  const n = Math.pow(2, zInt);
  const safeLat = Math.max(-85, Math.min(85, camera.centerLat));
  const latRad = (safeLat * Math.PI) / 180;
  const centerTileX = ((camera.centerLon + 180) / 360) * n;
  const centerTileY =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tilePxSize = 256 * Math.pow(2, safeZoom - zInt);
  const halfTilesX = Math.ceil(viewportWidth / 2 / tilePxSize) + 1;
  const halfTilesY = Math.ceil(viewportHeight / 2 / tilePxSize) + 1;

  const minTx = Math.floor(centerTileX) - halfTilesX;
  const maxTx = Math.floor(centerTileX) + halfTilesX;
  const minTy = Math.max(0, Math.floor(centerTileY) - halfTilesY);
  const maxTy = Math.min(n - 1, Math.floor(centerTileY) + halfTilesY);

  const tiles: MiniMapSlippyTileSpec[] = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    const wrappedTx = ((tx % n) + n) % n;
    for (let ty = minTy; ty <= maxTy; ty++) {
      const urls = buildTileUrlAndFallbacks(zInt, wrappedTx, ty, provider);
      const drawX = viewportWidth / 2 + (tx - centerTileX) * tilePxSize;
      const drawY = viewportHeight / 2 + (ty - centerTileY) * tilePxSize;
      tiles.push({
        key: urls.cacheKey,
        cacheKey: urls.cacheKey,
        z: zInt,
        x: wrappedTx,
        y: ty,
        drawX,
        drawY,
        tilePxSize,
        primaryUrl: urls.primaryUrl,
        fallbackUrl: urls.fallbackUrl,
        ...(urls.hillshadeUrl
          ? { hillshadeKey: urls.hillshadeKey, hillshadeUrl: urls.hillshadeUrl }
          : {}),
      });
    }
  }
  return tiles;
}

// ============================================================================
// 15. ON-MAP PRINT BOUNDING BOX (A4 / A3 PROPORTION & FIXED TACTICAL SCALE)
// ============================================================================

export type FixedTacticalPrintScale = 10000 | 25000 | 50000;

export const FIXED_TACTICAL_PRINT_SCALES: readonly FixedTacticalPrintScale[] = [
  10000,
  25000,
  50000,
] as const;

export function normalizeFixedTacticalPrintScale(
  scale?: number | null
): FixedTacticalPrintScale {
  if (scale === 10000 || scale === 25000 || scale === 50000) {
    return scale;
  }
  if (typeof scale === 'number' && Number.isFinite(scale)) {
    if (scale <= 17500) return 10000;
    if (scale >= 37500) return 50000;
  }
  return 25000;
}

export interface OnMapPrintBoundingBoxInput {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  viewportWidth: number;
  viewportHeight: number;
  scaleRatio?: number;
  centerUtm?: [number, number] | null;
  isOnlineOnlyMode?: boolean;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  mapTransform?: { x: number; y: number; scale: number } | null;
  calibration?: MapCalibration | null;
  utmZone?: number;
  hemisphere?: 'N' | 'S';
  datum?: GeodeticDatum;
}

export interface OnMapPrintBoundingBoxSpec {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  scaleRatio: FixedTacticalPrintScale;
  paperWidthMm: number;
  paperHeightMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  aspectRatio: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  groundWidthMeters: number;
  groundHeightMeters: number;
}

/**
 * Computes the on-map Print Bounding Box screen geometry and locked ground coverage
 * with exact ISO A4 (297x210 mm) or A3 (420x297 mm) dimensions multiplied by Fixed Tactical Scale
 * (1:10.000, 1:25.000, or 1:50.000).
 * Example: A4 (297mm x 210mm) at 1:25.000 strictly covers 7.425 m x 5.250 m.
 */
export function computeOnMapPrintBoundingBoxSpec(
  input: OnMapPrintBoundingBoxInput
): OnMapPrintBoundingBoxSpec {
  const isA3 = input.paperSize === 'A3';
  const isLandscape = input.orientation === 'landscape';
  const scaleRatio = normalizeFixedTacticalPrintScale(input.scaleRatio);

  const basePaperW = isA3 ? 420 : 297;
  const basePaperH = isA3 ? 297 : 210;
  const basePrintW = isA3 ? 355 : 247;
  const basePrintH = isA3 ? 247 : 165;

  const paperWidthMm = isLandscape ? basePaperW : basePaperH;
  const paperHeightMm = isLandscape ? basePaperH : basePaperW;
  const printableWidthMm = isLandscape ? basePrintW : basePrintH;
  const printableHeightMm = isLandscape ? basePrintH : basePrintW;

  const aspectRatio = Number((paperWidthMm / paperHeightMm).toFixed(4));

  // Absolute mathematical ground coverage: Paper Dimensions (mm) * Fixed Scale Ratio
  // e.g. A4 (297mm x 210mm) at 1:25.000 => 7425m x 5250m
  const groundWidthMeters = Math.round((paperWidthMm / 1000) * scaleRatio);
  const groundHeightMeters = Math.round((paperHeightMm / 1000) * scaleRatio);

  const vw = Math.max(320, input.viewportWidth || 1280);
  const vh = Math.max(240, input.viewportHeight || 800);

  // If a geographic centerUtm and active map camera are provided, project the locked geographic bounds
  // directly onto screen coordinates so the box is locked in geographic meters on the map
  if (input.centerUtm) {
    const cE = input.centerUtm[0];
    const cN = input.centerUtm[1];
    const minE = cE - groundWidthMeters / 2;
    const maxE = cE + groundWidthMeters / 2;
    const minN = cN - groundHeightMeters / 2;
    const maxN = cN + groundHeightMeters / 2;
    const datum = input.datum || 'WGS84';

    if (input.isOnlineOnlyMode && input.onlineCamera) {
      const cam = input.onlineCamera;
      const autoZ = detectUtmZoneFromLatLon(cam.centerLat, cam.centerLon);
      const zone = input.utmZone || autoZ.zone;
      const isSouth = (input.hemisphere || autoZ.hemisphere) === 'S';

      const centerGeo = utmToLatLon(cE, cN, zone, isSouth, datum);
      const nwGeo = utmToLatLon(minE, maxN, zone, isSouth, datum);
      const seGeo = utmToLatLon(maxE, minN, zone, isSouth, datum);

      const centerScreen = onlineCameraLatLonToScreen(
        centerGeo.lat,
        centerGeo.lon,
        cam,
        vw,
        vh
      );
      const nwScreen = onlineCameraLatLonToScreen(nwGeo.lat, nwGeo.lon, cam, vw, vh);
      const seScreen = onlineCameraLatLonToScreen(seGeo.lat, seGeo.lon, cam, vw, vh);

      const rawWidth = Math.max(48, Math.abs(seScreen.x - nwScreen.x));
      const boxWidth = Math.round(rawWidth);
      const boxHeight = Math.round(rawWidth / aspectRatio);
      const boxX = Math.round(centerScreen.x - boxWidth / 2);
      const boxY = Math.round(centerScreen.y - boxHeight / 2);

      return {
        paperSize: input.paperSize,
        orientation: input.orientation,
        scaleRatio,
        paperWidthMm,
        paperHeightMm,
        printableWidthMm,
        printableHeightMm,
        aspectRatio,
        boxX,
        boxY,
        boxWidth,
        boxHeight,
        groundWidthMeters,
        groundHeightMeters,
      };
    }

    if (input.mapTransform && input.calibration) {
      const cal = input.calibration;
      const safeScale = Math.max(0.02, input.mapTransform.scale || 1);
      const cPx = utmToPixel(cE, cN, cal);
      const nwPx = utmToPixel(minE, maxN, cal);
      const sePx = utmToPixel(maxE, minN, cal);

      const centerScreenX = cPx[0] * safeScale + input.mapTransform.x;
      const centerScreenY = cPx[1] * safeScale + input.mapTransform.y;
      const rawWidth = Math.max(48, Math.abs(sePx[0] - nwPx[0]) * safeScale);

      const boxWidth = Math.round(rawWidth);
      const boxHeight = Math.round(rawWidth / aspectRatio);
      const boxX = Math.round(centerScreenX - boxWidth / 2);
      const boxY = Math.round(centerScreenY - boxHeight / 2);

      return {
        paperSize: input.paperSize,
        orientation: input.orientation,
        scaleRatio,
        paperWidthMm,
        paperHeightMm,
        printableWidthMm,
        printableHeightMm,
        aspectRatio,
        boxX,
        boxY,
        boxWidth,
        boxHeight,
        groundWidthMeters,
        groundHeightMeters,
      };
    }
  }

  const sizeFactor = isA3 ? 0.72 : 0.6;
  const maxW = Math.max(180, vw * sizeFactor);
  const maxH = Math.max(140, Math.max(180, vh - 96) * sizeFactor);

  let boxWidth = maxW;
  let boxHeight = boxWidth / aspectRatio;
  if (boxHeight > maxH) {
    boxHeight = maxH;
    boxWidth = boxHeight * aspectRatio;
  }

  boxWidth = Math.round(boxWidth);
  boxHeight = Math.round(boxHeight);
  const boxX = Math.round((vw - boxWidth) / 2);
  const boxY = Math.round((vh - boxHeight) / 2 + 14);

  return {
    paperSize: input.paperSize,
    orientation: input.orientation,
    scaleRatio,
    paperWidthMm,
    paperHeightMm,
    printableWidthMm,
    printableHeightMm,
    aspectRatio,
    boxX,
    boxY,
    boxWidth,
    boxHeight,
    groundWidthMeters,
    groundHeightMeters,
  };
}

export interface FitMapViewportToPrintBoxInput {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  scaleRatio: number;
  centerUtm: [number, number];
  viewportWidth: number;
  viewportHeight: number;
  isOnlineOnlyMode: boolean;
  calibration: MapCalibration;
  utmZone?: number;
  hemisphere?: 'N' | 'S';
  datum?: GeodeticDatum;
}

export interface FitMapViewportToPrintBoxResult {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  scaleRatio: FixedTacticalPrintScale;
  groundWidthMeters: number;
  groundHeightMeters: number;
  centerUtm: [number, number];
  centerLatLon: { lat: number; lon: number };
  boundsUtm: {
    minE: number;
    maxE: number;
    minN: number;
    maxN: number;
  };
  boundsLatLon: {
    northLat: number;
    southLat: number;
    westLon: number;
    eastLon: number;
  };
  onlineCamera: {
    centerLat: number;
    centerLon: number;
    zoom: number;
  };
  mapTransform: {
    x: number;
    y: number;
    scale: number;
  };
}

/**
 * Automatically computes the fitted map camera (`onlineCamera` zoom/center and `mapTransform` scale/x/y)
 * so that the locked Print Bounding Box (Paper Size x Fixed Tactical Scale) fits clearly inside
 * the desktop monitor or smartphone viewport (`map.fitBounds`).
 */
export function fitMapViewportToPrintBoundingBox(
  input: FitMapViewportToPrintBoxInput
): FitMapViewportToPrintBoxResult {
  const scaleRatio = normalizeFixedTacticalPrintScale(input.scaleRatio);
  const isA3 = input.paperSize === 'A3';
  const isLandscape = input.orientation === 'landscape';

  const paperWidthMm = isA3 ? (isLandscape ? 420 : 297) : isLandscape ? 297 : 210;
  const paperHeightMm = isA3 ? (isLandscape ? 297 : 420) : isLandscape ? 210 : 297;

  const groundWidthMeters = Math.round((paperWidthMm / 1000) * scaleRatio);
  const groundHeightMeters = Math.round((paperHeightMm / 1000) * scaleRatio);

  const cE = Math.round(input.centerUtm[0]);
  const cN = Math.round(input.centerUtm[1]);

  const boundsUtm = {
    minE: cE - groundWidthMeters / 2,
    maxE: cE + groundWidthMeters / 2,
    minN: cN - groundHeightMeters / 2,
    maxN: cN + groundHeightMeters / 2,
  };

  const zone = input.utmZone || input.calibration.zone || 49;
  const hemisphere: 'N' | 'S' =
    (input.hemisphere || input.calibration.hemisphere || 'S') === 'N' ? 'N' : 'S';
  const isSouth = hemisphere === 'S';
  const datum = input.datum || 'WGS84';

  const centerGeo = utmToLatLon(cE, cN, zone, isSouth, datum);
  const nwGeo = utmToLatLon(boundsUtm.minE, boundsUtm.maxN, zone, isSouth, datum);
  const seGeo = utmToLatLon(boundsUtm.maxE, boundsUtm.minN, zone, isSouth, datum);

  const vw = Math.max(320, input.viewportWidth || 1280);
  const vh = Math.max(240, input.viewportHeight || 800);
  const topReservePx = vw < 640 ? 116 : 84;
  const bottomReservePx = 44;

  const availW = Math.max(180, vw * 0.72);
  const availH = Math.max(150, Math.max(180, vh - topReservePx - bottomReservePx) * 0.76);

  // 1. Online Camera fitBounds calculation (Web Mercator)
  const dNormX = Math.max(1e-9, Math.abs(lonToMercatorNormX(seGeo.lon) - lonToMercatorNormX(nwGeo.lon)));
  const dNormY = Math.max(1e-9, Math.abs(latToMercatorNormY(seGeo.lat) - latToMercatorNormY(nwGeo.lat)));
  const zoomX = Math.log2(availW / (256 * dNormX));
  const zoomY = Math.log2(availH / (256 * dNormY));
  const fittedZoom = Number(Math.max(3, Math.min(18, Math.min(zoomX, zoomY))).toFixed(3));

  // 2. Raster Map Transform fitBounds calculation
  const cPx = utmToPixel(cE, cN, input.calibration);
  const nwPx = utmToPixel(boundsUtm.minE, boundsUtm.maxN, input.calibration);
  const sePx = utmToPixel(boundsUtm.maxE, boundsUtm.minN, input.calibration);
  const spanPxX = Math.max(1, Math.abs(sePx[0] - nwPx[0]));
  const spanPxY = Math.max(1, Math.abs(sePx[1] - nwPx[1]));
  const scaleX = availW / spanPxX;
  const scaleY = availH / spanPxY;
  const fittedScale = Number(Math.max(0.02, Math.min(6, Math.min(scaleX, scaleY))).toFixed(4));
  const targetScreenCenterX = vw / 2;
  const targetScreenCenterY = vh / 2 + 12;

  return {
    paperSize: input.paperSize,
    orientation: input.orientation,
    scaleRatio,
    groundWidthMeters,
    groundHeightMeters,
    centerUtm: [cE, cN],
    centerLatLon: {
      lat: Number(centerGeo.lat.toFixed(6)),
      lon: Number(centerGeo.lon.toFixed(6)),
    },
    boundsUtm,
    boundsLatLon: {
      northLat: Number(Math.max(nwGeo.lat, seGeo.lat).toFixed(6)),
      southLat: Number(Math.min(nwGeo.lat, seGeo.lat).toFixed(6)),
      westLon: Number(Math.min(nwGeo.lon, seGeo.lon).toFixed(6)),
      eastLon: Number(Math.max(nwGeo.lon, seGeo.lon).toFixed(6)),
    },
    onlineCamera: {
      centerLat: Number(centerGeo.lat.toFixed(6)),
      centerLon: Number(centerGeo.lon.toFixed(6)),
      zoom: fittedZoom,
    },
    mapTransform: {
      x: Math.round(targetScreenCenterX - cPx[0] * fittedScale),
      y: Math.round(targetScreenCenterY - cPx[1] * fittedScale),
      scale: fittedScale,
    },
  };
}

// ============================================================================
// 16. UNIFIED LAYER MANAGER STATE SUMMARY HELPER
// ============================================================================

export interface UnifiedLayerManagerSummaryInput {
  activeOnlineMapTitle: string | null;
  activeOnlineProvider: OnlineTileProvider | null;
  activeRasterMapTitle: string | null;
  rasterOpacity: number;
}

export interface UnifiedLayerManagerSummary {
  modeBadge: 'DUAL LAYER' | 'BASEMAP ONLINE' | 'RASTER MANDIRI' | 'KOSONG';
  modeSubtitle: string;
  onlineShortLabel: string;
  rasterShortLabel: string;
  opacityPercent: number;
}

/**
 * Computes the unified status badge, subtitle, and layer labels for the
 * consolidated Layer Manager dropdown (merging "Pengaturan Layer & Opacity Peta"
 * and "Layering Peta (Basemap & Overlay)" into a single panel).
 */
export function computeUnifiedLayerManagerSummary(
  input: UnifiedLayerManagerSummaryInput
): UnifiedLayerManagerSummary {
  const hasOnline = Boolean(input.activeOnlineMapTitle);
  const hasRaster = Boolean(input.activeRasterMapTitle);
  const clampedOpacity = clampRasterOpacity(input.rasterOpacity);
  const opacityPercent = Math.round(clampedOpacity * 100);

  const onlineShortLabel = hasOnline
    ? input.activeOnlineProvider === 'esri_world_imagery'
      ? 'Esri Satelit'
      : input.activeOnlineProvider === 'terrain_hillshade'
      ? 'Terrain Relief'
      : input.activeOnlineProvider === 'rbi_big'
      ? 'RBI (BIG)'
      : 'OpenTopoMap'
    : 'Tidak Ada (Null)';

  const rasterShortLabel = hasRaster
    ? input.activeRasterMapTitle!.split('(')[0].trim()
    : 'Tidak Ada (Null)';

  if (hasRaster && hasOnline) {
    return {
      modeBadge: 'DUAL LAYER',
      modeSubtitle: `Overlay: ${rasterShortLabel} (${opacityPercent}%) • Basemap: ${onlineShortLabel}`,
      onlineShortLabel,
      rasterShortLabel,
      opacityPercent,
    };
  }

  if (hasOnline) {
    return {
      modeBadge: 'BASEMAP ONLINE',
      modeSubtitle: `Basemap Online: ${input.activeOnlineMapTitle}`,
      onlineShortLabel,
      rasterShortLabel,
      opacityPercent,
    };
  }

  if (hasRaster) {
    return {
      modeBadge: 'RASTER MANDIRI',
      modeSubtitle: `Peta Raster: ${rasterShortLabel} (Tanpa Basemap Online)`,
      onlineShortLabel,
      rasterShortLabel,
      opacityPercent,
    };
  }

  return {
    modeBadge: 'KOSONG',
    modeSubtitle: 'Belum ada Basemap Online maupun Peta Raster yang aktif',
    onlineShortLabel,
    rasterShortLabel,
    opacityPercent,
  };
}

// ============================================================================
// 17. MAIN MAP -> PRINT MODAL BOUNDING BOX SYNCHRONIZATION ENGINE
// ============================================================================

export interface MainMapPrintBoxSyncInput {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  scaleRatio?: number;
  boxCenterUtm?: [number, number] | null;
  viewportWidth: number;
  viewportHeight: number;
  isOnlineOnlyMode: boolean;
  onlineCamera: { centerLat: number; centerLon: number; zoom: number } | null;
  mapTransform: { x: number; y: number; scale: number };
  calibration: MapCalibration;
  datum?: GeodeticDatum;
  onlineProvider?: OnlineTileProvider | null;
  hasOnlineBasemap?: boolean;
  hasRasterOverlay?: boolean;
  rasterOpacity?: number;
}

export interface MainMapPrintBoxSyncState {
  paperSize: 'A4' | 'A3';
  orientation: 'landscape' | 'portrait';
  centerUtm: [number, number];
  centerLatLon: { lat: number; lon: number };
  zoom: number;
  scaleRatio: FixedTacticalPrintScale;
  boundsUtm: {
    minE: number;
    maxE: number;
    minN: number;
    maxN: number;
  };
  boundsLatLon: {
    northLat: number;
    southLat: number;
    westLon: number;
    eastLon: number;
  };
  utmZone: number;
  hemisphere: 'N' | 'S';
  onlineProvider: OnlineTileProvider | null;
  hasOnlineBasemap: boolean;
  hasRasterOverlay: boolean;
  rasterOpacity: number;
  capturedAt: number;
}

/**
 * Captures the exact center coordinate (UTM & Lat/Lon), zoom level, locked Fixed Tactical Scale
 * (1:10.000, 1:25.000, or 1:50.000), and actual Bounding Box from the yellow On-Map Print Area Box
 * (`on-map-print-bounding-box`) on the Main Map so that both preview canvases inside `MapCropPrintModal`
 * lock 1:1 onto the exact same geographic location and coverage.
 */
export function captureMainMapPrintBoxSyncState(
  input: MainMapPrintBoxSyncInput
): MainMapPrintBoxSyncState {
  const vpW = Math.max(320, input.viewportWidth || 1280);
  const vpH = Math.max(240, input.viewportHeight || 800);
  const datum = input.datum || 'WGS84';
  const scaleRatio = normalizeFixedTacticalPrintScale(input.scaleRatio);

  const printSpec = computeOnMapPrintBoundingBoxSpec({
    paperSize: input.paperSize,
    orientation: input.orientation,
    viewportWidth: vpW,
    viewportHeight: vpH,
    scaleRatio,
  });

  const boxCenterX = printSpec.boxX + printSpec.boxWidth / 2;
  const boxCenterY = printSpec.boxY + printSpec.boxHeight / 2;

  if (input.isOnlineOnlyMode && input.onlineCamera) {
    const cam = input.onlineCamera;
    const screenCenterGeo = onlineCameraScreenToLatLon(boxCenterX, boxCenterY, cam, vpW, vpH);
    const autoZone = detectUtmZoneFromLatLon(screenCenterGeo.lat, screenCenterGeo.lon);
    let isSouth = autoZone.hemisphere === 'S';

    let cE: number;
    let cN: number;
    if (input.boxCenterUtm) {
      cE = Math.round(input.boxCenterUtm[0]);
      cN = Math.round(input.boxCenterUtm[1]);
      // Near the Equator (|lat| < 10°), Northern Hemisphere Northing is near 0 (< 2,000,000)
      // whereas Southern Hemisphere Northing is near 10,000,000 (> 8,000,000).
      if (Math.abs(screenCenterGeo.lat) < 10) {
        isSouth = cN >= 5000000;
        autoZone.hemisphere = isSouth ? 'S' : 'N';
      }
    } else {
      const [centerE, centerN] = latLonToUtm(
        screenCenterGeo.lat,
        screenCenterGeo.lon,
        autoZone.zone,
        isSouth,
        datum
      );
      cE = Math.round(centerE);
      cN = Math.round(centerN);
    }

    const centerGeo = utmToLatLon(cE, cN, autoZone.zone, isSouth, datum);
    const exactCov = calculateA4PrintCoverage(
      [cE, cN],
      scaleRatio,
      input.orientation,
      false,
      input.paperSize
    );
    const nwGeo = utmToLatLon(
      exactCov.boundsUtm.minE,
      exactCov.boundsUtm.maxN,
      autoZone.zone,
      isSouth,
      datum
    );
    const seGeo = utmToLatLon(
      exactCov.boundsUtm.maxE,
      exactCov.boundsUtm.minN,
      autoZone.zone,
      isSouth,
      datum
    );

    return {
      paperSize: input.paperSize,
      orientation: input.orientation,
      centerUtm: [cE, cN],
      centerLatLon: {
        lat: Number(centerGeo.lat.toFixed(6)),
        lon: Number(centerGeo.lon.toFixed(6)),
      },
      zoom: Math.max(3, Math.min(18, Math.round(cam.zoom))),
      scaleRatio,
      boundsUtm: exactCov.boundsUtm,
      boundsLatLon: {
        northLat: Number(Math.max(nwGeo.lat, seGeo.lat).toFixed(6)),
        southLat: Number(Math.min(nwGeo.lat, seGeo.lat).toFixed(6)),
        westLon: Number(Math.min(nwGeo.lon, seGeo.lon).toFixed(6)),
        eastLon: Number(Math.max(nwGeo.lon, seGeo.lon).toFixed(6)),
      },
      utmZone: autoZone.zone,
      hemisphere: autoZone.hemisphere,
      onlineProvider: input.onlineProvider ?? 'opentopomap',
      hasOnlineBasemap: input.hasOnlineBasemap ?? true,
      hasRasterOverlay: Boolean(input.hasRasterOverlay),
      rasterOpacity: clampRasterOpacity(input.rasterOpacity ?? 1),
      capturedAt: Date.now(),
    };
  }

  // Raster or Dual-Layer Mode
  const cal = input.calibration;
  const safeScale = Math.max(0.05, input.mapTransform.scale || 1);
  const toMapPx = (sx: number, sy: number): [number, number] => [
    (sx - input.mapTransform.x) / safeScale,
    (sy - input.mapTransform.y) / safeScale,
  ];

  let cE: number;
  let cN: number;
  if (input.boxCenterUtm) {
    cE = Math.round(input.boxCenterUtm[0]);
    cN = Math.round(input.boxCenterUtm[1]);
  } else {
    const [cMx, cMy] = toMapPx(boxCenterX, boxCenterY);
    const [rawCE, rawCN] = pixelToUtm(cMx, cMy, cal);
    cE = Math.round(rawCE);
    cN = Math.round(rawCN);
  }

  const exactCov = calculateA4PrintCoverage(
    [cE, cN],
    scaleRatio,
    input.orientation,
    false,
    input.paperSize
  );

  const zone = cal.zone || 49;
  const hemisphere: 'N' | 'S' = (cal.hemisphere || 'S') === 'N' ? 'N' : 'S';
  const isSouth = hemisphere === 'S';

  const centerGeo = utmToLatLon(cE, cN, zone, isSouth, datum);
  const nwGeo = utmToLatLon(
    exactCov.boundsUtm.minE,
    exactCov.boundsUtm.maxN,
    zone,
    isSouth,
    datum
  );
  const seGeo = utmToLatLon(
    exactCov.boundsUtm.maxE,
    exactCov.boundsUtm.minN,
    zone,
    isSouth,
    datum
  );

  const metersPerScreenPx = Math.max(
    0.1,
    printSpec.groundWidthMeters / Math.max(1, printSpec.boxWidth)
  );
  const latRad = (centerGeo.lat * Math.PI) / 180;
  const estZoom = Math.round(
    Math.log2((156543.03392 * Math.cos(latRad)) / metersPerScreenPx)
  );
  const zoom = Math.max(3, Math.min(18, Number.isFinite(estZoom) ? estZoom : 14));

  return {
    paperSize: input.paperSize,
    orientation: input.orientation,
    centerUtm: [cE, cN],
    centerLatLon: {
      lat: Number(centerGeo.lat.toFixed(6)),
      lon: Number(centerGeo.lon.toFixed(6)),
    },
    zoom,
    scaleRatio,
    boundsUtm: exactCov.boundsUtm,
    boundsLatLon: {
      northLat: Number(Math.max(nwGeo.lat, seGeo.lat).toFixed(6)),
      southLat: Number(Math.min(nwGeo.lat, seGeo.lat).toFixed(6)),
      westLon: Number(Math.min(nwGeo.lon, seGeo.lon).toFixed(6)),
      eastLon: Number(Math.max(nwGeo.lon, seGeo.lon).toFixed(6)),
    },
    utmZone: zone,
    hemisphere,
    onlineProvider: input.onlineProvider ?? null,
    hasOnlineBasemap: Boolean(input.hasOnlineBasemap),
    hasRasterOverlay: input.hasRasterOverlay ?? true,
    rasterOpacity: clampRasterOpacity(input.rasterOpacity ?? 1),
    capturedAt: Date.now(),
  };
}

// ============================================================================
// CUSTOM RIGHT-CLICK CONTEXT MENU, INTERNAL CLIPBOARD (CUT/COPY/PASTE) & IN-PLACE RENAME
// ============================================================================

export type SpatialFeatureKind = 'waypoint' | 'route' | 'area' | 'kml';

export interface RightClickedSpatialFeature {
  kind: SpatialFeatureKind;
  id: string;
  name: string;
  source: 'manual' | 'imported' | 'landmark';
  anchorUtm: [number, number];
  anchorLatLon: { lat: number; lon: number };
  waypoint?: import('../types/map').MapWaypoint;
  route?: import('../types/map').TacticalRoute;
  area?: import('../types/map').TacticalArea;
  kmlFeature?: import('../types/map').KmlFeature;
}

export interface SpatialGeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Point' | 'LineString' | 'Polygon';
    coordinates: [number, number] | [number, number][] | [number, number][][];
  };
  properties: {
    id: string;
    name: string;
    kind: SpatialFeatureKind;
    color?: string;
    category?: string;
    lineType?: string;
    description?: string;
  };
}

export interface SpatialClipboardData {
  operation: 'cut' | 'copy';
  featureKind: SpatialFeatureKind;
  originalId: string;
  name: string;
  geoJson: SpatialGeoJsonFeature;
  referenceUtm: [number, number];
  referenceLatLon: { lat: number; lon: number };
  waypointData?: import('../types/map').MapWaypoint;
  routeData?: import('../types/map').TacticalRoute;
  areaData?: import('../types/map').TacticalArea;
  kmlData?: import('../types/map').KmlFeature;
  copiedAt: number;
}

export interface PastedSpatialFeatureResult {
  kind: 'waypoint' | 'route' | 'area';
  waypoint?: import('../types/map').MapWaypoint;
  route?: import('../types/map').TacticalRoute;
  area?: import('../types/map').TacticalArea;
  summaryText: string;
}

/**
 * Builds a RightClickedSpatialFeature descriptor from a Waypoint, Route/Track, Area/Polygon, or KML feature.
 */
export function buildRightClickedSpatialFeature(
  item:
    | { kind: 'waypoint'; data: import('../types/map').MapWaypoint }
    | { kind: 'route'; data: import('../types/map').TacticalRoute }
    | { kind: 'area'; data: import('../types/map').TacticalArea }
    | { kind: 'kml'; data: import('../types/map').KmlFeature },
  zone: number = 49,
  isSouth: boolean = true
): RightClickedSpatialFeature {
  if (item.kind === 'waypoint') {
    const wp = item.data;
    const { lat, lon } = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouth);
    const isImported =
      wp.id.startsWith('kml-') ||
      wp.id.startsWith('gpx-') ||
      (wp.description || '').toLowerCase().includes('impor');
    return {
      kind: 'waypoint',
      id: wp.id,
      name: wp.name,
      source: isImported ? 'imported' : wp.isCustom ? 'manual' : 'landmark',
      anchorUtm: [Math.round(wp.utmEasting), Math.round(wp.utmNorthing)],
      anchorLatLon: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) },
      waypoint: { ...wp },
    };
  }

  if (item.kind === 'route') {
    const rt = item.data;
    const pts = rt.points || [];
    const midPt = pts[Math.floor(pts.length / 2)] || pts[0] || { easting: 675000, northing: 9146000 };
    const { lat, lon } = utmToLatLon(midPt.easting, midPt.northing, zone, isSouth);
    const isImported =
      rt.id.startsWith('kml-') ||
      rt.id.startsWith('gpx-') ||
      rt.lineType === 'track' ||
      rt.lineType === 'tracklog';
    return {
      kind: 'route',
      id: rt.id,
      name: rt.name,
      source: isImported ? 'imported' : 'manual',
      anchorUtm: [Math.round(midPt.easting), Math.round(midPt.northing)],
      anchorLatLon: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) },
      route: { ...rt, points: pts.map((p) => ({ ...p })) },
    };
  }

  if (item.kind === 'area') {
    const ar = item.data;
    const [cE, cN] = ar.centroidUtm || [675000, 9146000];
    const { lat, lon } = utmToLatLon(cE, cN, zone, isSouth);
    const isImported = ar.id.startsWith('kml-') || ar.id.startsWith('gpx-');
    return {
      kind: 'area',
      id: ar.id,
      name: ar.name,
      source: isImported ? 'imported' : 'manual',
      anchorUtm: [Math.round(cE), Math.round(cN)],
      anchorLatLon: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) },
      area: { ...ar, points: (ar.points || []).map((p) => ({ ...p })) },
    };
  }

  // KML feature (Point, LineString, Polygon)
  const kf = item.data;
  const coords = kf.coordinates || [];
  const firstLonLat = coords[0] || [112.58, -7.72];
  const [e0, n0] = latLonToUtm(firstLonLat[1], firstLonLat[0], zone, isSouth);
  return {
    kind: 'kml',
    id: kf.id,
    name: kf.name || 'Objek KML',
    source: 'imported',
    anchorUtm: [Math.round(e0), Math.round(n0)],
    anchorLatLon: {
      lat: Number(firstLonLat[1].toFixed(6)),
      lon: Number(firstLonLat[0].toFixed(6)),
    },
    kmlFeature: {
      ...kf,
      coordinates: coords.map((c) => [c[0], c[1]] as [number, number]),
    },
  };
}

/**
 * Creates an internal clipboard entry (GeoJSON + native spatial object) when user clicks Cut or Copy.
 */
export function createSpatialClipboardItem(
  feature: RightClickedSpatialFeature,
  operation: 'cut' | 'copy',
  zone: number = 49,
  isSouth: boolean = true
): SpatialClipboardData {
  if (feature.kind === 'waypoint' && feature.waypoint) {
    const wp = feature.waypoint;
    const { lat, lon } = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouth);
    return {
      operation,
      featureKind: 'waypoint',
      originalId: wp.id,
      name: wp.name,
      geoJson: {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [Number(lon.toFixed(6)), Number(lat.toFixed(6))],
        },
        properties: {
          id: wp.id,
          name: wp.name,
          kind: 'waypoint',
          color: wp.color,
          category: wp.category,
          description: wp.description,
        },
      },
      referenceUtm: [Math.round(wp.utmEasting), Math.round(wp.utmNorthing)],
      referenceLatLon: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) },
      waypointData: { ...wp },
      copiedAt: Date.now(),
    };
  }

  if (feature.kind === 'route' && feature.route) {
    const rt = feature.route;
    const coords: [number, number][] = rt.points.map((pt) => {
      const { lat, lon } = utmToLatLon(pt.easting, pt.northing, zone, isSouth);
      return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
    });
    return {
      operation,
      featureKind: 'route',
      originalId: rt.id,
      name: rt.name,
      geoJson: {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
        properties: {
          id: rt.id,
          name: rt.name,
          kind: 'route',
          color: rt.color,
          lineType: rt.lineType,
          description: rt.description,
        },
      },
      referenceUtm: [...feature.anchorUtm],
      referenceLatLon: { ...feature.anchorLatLon },
      routeData: { ...rt, points: rt.points.map((p) => ({ ...p })) },
      copiedAt: Date.now(),
    };
  }

  if (feature.kind === 'area' && feature.area) {
    const ar = feature.area;
    const ring: [number, number][] = ar.points.map((pt) => {
      const { lat, lon } = utmToLatLon(pt.easting, pt.northing, zone, isSouth);
      return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
    });
    if (ring.length > 0 && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
      ring.push([ring[0][0], ring[0][1]]);
    }
    return {
      operation,
      featureKind: 'area',
      originalId: ar.id,
      name: ar.name,
      geoJson: {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
        properties: {
          id: ar.id,
          name: ar.name,
          kind: 'area',
          color: ar.color,
          description: ar.description,
        },
      },
      referenceUtm: [...feature.anchorUtm],
      referenceLatLon: { ...feature.anchorLatLon },
      areaData: { ...ar, points: ar.points.map((p) => ({ ...p })) },
      copiedAt: Date.now(),
    };
  }

  // KML feature fallback converted to native clipboard item
  const kf = feature.kmlFeature!;
  const coords = kf.coordinates || [];
  return {
    operation,
    featureKind: 'kml',
    originalId: kf.id,
    name: kf.name,
    geoJson: {
      type: 'Feature',
      geometry: {
        type: kf.type,
        coordinates: kf.type === 'Point' ? (coords[0] || [0, 0]) : kf.type === 'Polygon' ? [coords] : coords,
      },
      properties: {
        id: kf.id,
        name: kf.name,
        kind: 'kml',
        color: kf.color,
        description: kf.description,
      },
    },
    referenceUtm: [...feature.anchorUtm],
    referenceLatLon: { ...feature.anchorLatLon },
    kmlData: { ...kf, coordinates: coords.map((c) => [c[0], c[1]] as [number, number]) },
    copiedAt: Date.now(),
  };
}

/**
 * Pastes a SpatialClipboardData object at the target cursor coordinate:
 * - Waypoint: pasted directly at the cursor's exact Lat/Lon & UTM coordinate.
 * - Line/Route/Track: pasted with relative offset to the cursor coordinate (or original coordinates if offset is 0).
 * - Area/Polygon: pasted with relative offset to the cursor coordinate and recalculated area/perimeter/centroid.
 */
export function pasteSpatialClipboardItem(
  clipboard: SpatialClipboardData,
  targetCursor: { easting: number; northing: number; lat: number; lon: number },
  options?: {
    zone?: number;
    isSouth?: boolean;
    idSuffix?: string;
    preserveOriginalCoordinates?: boolean;
  }
): PastedSpatialFeatureResult {
  const zone = options?.zone ?? 49;
  const isSouth = options?.isSouth ?? true;
  const suffix = options?.idSuffix ?? `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const nameTag = clipboard.operation === 'copy' ? `${clipboard.name} (Copy)` : clipboard.name;

  // 1. WAYPOINT (or KML Point) -> Paste directly at cursor Lat/Lon & UTM coordinate
  if (
    clipboard.featureKind === 'waypoint' ||
    (clipboard.featureKind === 'kml' && clipboard.kmlData?.type === 'Point')
  ) {
    const baseWp = clipboard.waypointData;
    const targetE = Math.round(targetCursor.easting);
    const targetN = Math.round(targetCursor.northing);
    const pastedWp: import('../types/map').MapWaypoint = {
      id: `wp-paste-${suffix}`,
      name: nameTag,
      category: baseWp?.category || 'post',
      utmEasting: targetE,
      utmNorthing: targetN,
      elevationMeters: baseWp?.elevationMeters ?? null,
      description:
        baseWp?.description ||
        `Ditempel di Lat ${targetCursor.lat.toFixed(5)}, Lon ${targetCursor.lon.toFixed(5)}`,
      color: baseWp?.color || '#f59e0b',
      size: baseWp?.size ?? DEFAULT_WAYPOINT_SIZE,
      isCustom: true,
      visible: true,
    };
    return {
      kind: 'waypoint',
      waypoint: pastedWp,
      summaryText: `Waypoint "${pastedWp.name}" ditempel di (${targetE}mE, ${targetN}mN).`,
    };
  }

  const deltaE = options?.preserveOriginalCoordinates
    ? 0
    : Math.round(targetCursor.easting - clipboard.referenceUtm[0]);
  const deltaN = options?.preserveOriginalCoordinates
    ? 0
    : Math.round(targetCursor.northing - clipboard.referenceUtm[1]);

  // 2. LINE / TRACK / ROUTE (or KML LineString) -> Paste with relative offset to cursor
  if (
    clipboard.featureKind === 'route' ||
    (clipboard.featureKind === 'kml' && clipboard.kmlData?.type === 'LineString')
  ) {
    const basePoints: import('../types/map').RouteVertex[] = clipboard.routeData
      ? clipboard.routeData.points
      : (clipboard.kmlData?.coordinates || []).map(([lon, lat], idx) => {
          const [e, n] = latLonToUtm(lat, lon, zone, isSouth);
          return {
            id: `kml-rv-${idx}`,
            easting: Math.round(e),
            northing: Math.round(n),
            lat,
            lon,
          };
        });

    const shiftedPoints: import('../types/map').RouteVertex[] = basePoints.map((pt, idx) => {
      const nextE = Math.round(pt.easting + deltaE);
      const nextN = Math.round(pt.northing + deltaN);
      const geo = utmToLatLon(nextE, nextN, zone, isSouth);
      return {
        ...pt,
        id: `rv-paste-${suffix}-${idx}`,
        easting: nextE,
        northing: nextN,
        lat: Number(geo.lat.toFixed(6)),
        lon: Number(geo.lon.toFixed(6)),
      };
    });

    const metrics = calculateRouteMetrics(shiftedPoints);
    const resolvedWeight = resolveLineWeight(clipboard.routeData || clipboard.kmlData);
    const pastedRoute: import('../types/map').TacticalRoute = {
      id: `route-paste-${suffix}`,
      name: nameTag,
      lineType: clipboard.routeData?.lineType || 'route',
      color: clipboard.routeData?.color || clipboard.kmlData?.color || '#06b6d4',
      size: resolvedWeight,
      weight: resolvedWeight,
      visible: true,
      hideSegmentDotsAndLabels: true,
      points: shiftedPoints,
      totalDistanceMeters: metrics.totalDistanceMeters,
      description: clipboard.routeData?.description || clipboard.kmlData?.description,
      createdAt: new Date().toISOString(),
    };

    return {
      kind: 'route',
      route: pastedRoute,
      summaryText: `Jalur "${pastedRoute.name}" ditempel (${shiftedPoints.length} titik • ${Math.round(
        metrics.totalDistanceMeters
      )}m).`,
    };
  }

  // 3. AREA / POLYGON (or KML Polygon) -> Paste with relative offset to cursor
  const baseAreaPoints: import('../types/map').RouteVertex[] = clipboard.areaData
    ? clipboard.areaData.points
    : (clipboard.kmlData?.coordinates || []).map(([lon, lat], idx) => {
        const [e, n] = latLonToUtm(lat, lon, zone, isSouth);
        return {
          id: `kml-av-${idx}`,
          easting: Math.round(e),
          northing: Math.round(n),
          lat,
          lon,
          label: `P${idx + 1}`,
        };
      });

  const shiftedAreaPoints: import('../types/map').RouteVertex[] = baseAreaPoints.map((pt, idx) => {
    const nextE = Math.round(pt.easting + deltaE);
    const nextN = Math.round(pt.northing + deltaN);
    const geo = utmToLatLon(nextE, nextN, zone, isSouth);
    return {
      ...pt,
      id: `av-paste-${suffix}-${idx}`,
      easting: nextE,
      northing: nextN,
      lat: Number(geo.lat.toFixed(6)),
      lon: Number(geo.lon.toFixed(6)),
      label: pt.label || `P${idx + 1}`,
    };
  });

  const calc = calculatePolygonAreaAndPerimeter(shiftedAreaPoints);
  const resolvedAreaWeight = resolveLineWeight(clipboard.areaData || clipboard.kmlData);
  const pastedArea: import('../types/map').TacticalArea = {
    id: `area-paste-${suffix}`,
    name: nameTag,
    color: clipboard.areaData?.color || clipboard.kmlData?.color || '#10b981',
    size: resolvedAreaWeight,
    weight: resolvedAreaWeight,
    visible: true,
    points: shiftedAreaPoints,
    areaSqMeters: calc.areaSqMeters,
    areaHectares: calc.areaHectares,
    areaSqKm: calc.areaSqKm,
    perimeterMeters: calc.perimeterMeters,
    centroidUtm: [calc.centroid.easting, calc.centroid.northing],
    description: clipboard.areaData?.description || clipboard.kmlData?.description,
    createdAt: new Date().toISOString(),
  };

  return {
    kind: 'area',
    area: pastedArea,
    summaryText: `Area "${pastedArea.name}" ditempel (${calc.areaHectares.toFixed(2)} Ha).`,
  };
}

export interface Pane2MarkerStyleSpec {
  position: 'absolute';
  left: number;
  top: number;
  zIndex: number;
  dotClassName: string;
}

export function extractLocalImagePixelFromOffset(params: {
  offsetX: number;
  offsetY: number;
  imageWidth: number;
  imageHeight: number;
}): { pixelX: number; pixelY: number } {
  const w = Math.max(1, params.imageWidth);
  const h = Math.max(1, params.imageHeight);
  const pixelX = Math.max(0, Math.min(w, Math.round(params.offsetX)));
  const pixelY = Math.max(0, Math.min(h, Math.round(params.offsetY)));
  return { pixelX, pixelY };
}

export function buildPane2GcpMarkerStyle(gcp: {
  pixelX: number;
  pixelY: number;
}): Pane2MarkerStyleSpec {
  return {
    position: 'absolute',
    left: gcp.pixelX,
    top: gcp.pixelY,
    zIndex: 50,
    dotClassName: 'w-[1px] h-[1px] bg-red-500 rounded-full',
  };
}

export interface WaypointViewJumpState {
  lat: number;
  lon: number;
  onlineCamera: {
    centerLat: number;
    centerLon: number;
    zoom: number;
  };
  mapTransform: {
    x: number;
    y: number;
    scale: number;
  };
  pixelX: number;
  pixelY: number;
  activatesProtractor: false;
  activatesLearningMode: false;
}

export function computeWaypointViewJumpState(params: {
  utmEasting: number;
  utmNorthing: number;
  calibration: MapCalibration;
  currentOnlineZoom: number;
  currentMapScale: number;
  availableWidth: number;
  availableHeight: number;
}): WaypointViewJumpState {
  const { lat, lon } = utmToLatLon(
    params.utmEasting,
    params.utmNorthing,
    params.calibration.zone || 49,
    params.calibration.hemisphere !== 'N'
  );
  const [pixelX, pixelY] = utmToPixel(
    params.utmEasting,
    params.utmNorthing,
    params.calibration
  );
  const targetScale = Math.max(0.45, params.currentMapScale);
  const targetX = params.availableWidth / 2 - pixelX * targetScale;
  const targetY = params.availableHeight / 2 - pixelY * targetScale;

  return {
    lat,
    lon,
    onlineCamera: {
      centerLat: lat,
      centerLon: lon,
      zoom: Math.max(params.currentOnlineZoom, 15),
    },
    mapTransform: {
      x: targetX,
      y: targetY,
      scale: targetScale,
    },
    pixelX,
    pixelY,
    activatesProtractor: false,
    activatesLearningMode: false,
  };
}

// ============================================================================
// GEOREFERENCED MAPS CATALOG CACHE VALIDATION, GARBAGE COLLECTION & CANCEL LOGIC
// ============================================================================

export interface MapImageValidationOptions {
  /**
   * Set of `blob:` URLs created during the current active browser runtime session.
   * If provided, any `blob:` URL not in this set is treated as an expired/orphaned
   * Blob URL from a prior session and rejected.
   */
  activeSessionBlobUrls?: ReadonlySet<string>;
  /**
   * Set of imageSrc strings that failed runtime `<img onError>` loading.
   */
  brokenImageSources?: ReadonlySet<string>;
}

/**
 * Validates whether a map's image source (Blob URL, static file reference, or Base64 data URI)
 * is present, non-null, and structurally valid.
 */
export function isValidMapImageSource(
  src: unknown,
  options?: MapImageValidationOptions
): boolean {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'about:blank' ||
    lower === 'javascript:void(0)'
  ) {
    return false;
  }

  if (options?.brokenImageSources?.has(trimmed)) {
    return false;
  }

  // 1. Blob URL validation
  if (lower.startsWith('blob:')) {
    // Must have an origin/UUID payload after `blob:`
    if (trimmed.length < 16 || !/^blob:(https?:\/\/|null\/).+/i.test(trimmed)) {
      return false;
    }
    if (options?.activeSessionBlobUrls) {
      return options.activeSessionBlobUrls.has(trimmed);
    }
    return true;
  }

  // 2. Base64 / Data URI validation
  if (lower.startsWith('data:')) {
    if (lower.startsWith('data:image/svg+xml')) {
      const commaIdx = trimmed.indexOf(',');
      return commaIdx > 0 && trimmed.slice(commaIdx + 1).trim().length > 10;
    }
    const base64Match = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
    if (!base64Match) return false;
    const payload = base64Match[1].replace(/\s+/g, '');
    // Reject empty or truncated Base64 headers
    if (payload.length < 16) return false;
    return true;
  }

  // 3. File path or HTTP(S) URL reference validation
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://')
  ) {
    if (trimmed === '/' || lower === 'http://' || lower === 'https://') {
      return false;
    }
    return true;
  }

  return false;
}

export interface MapCatalogValidationOptions extends MapImageValidationOptions {
  brokenImageIds?: ReadonlySet<string>;
}

export interface MapCatalogValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates a `MapCatalogItem` entry loaded from `localStorage`, IndexedDB, or state.
 * Rejects ghost/blank entries with missing titles, broken/missing imageSrc, or corrupted calibration.
 */
export function validateMapCatalogEntry(
  entry: unknown,
  options?: MapCatalogValidationOptions
): MapCatalogValidationResult {
  if (!entry || typeof entry !== 'object') {
    return { valid: false, reason: 'not_an_object' };
  }

  const item = entry as Partial<import('../types/map').MapCatalogItem>;

  if (typeof item.id !== 'string' || item.id.trim().length === 0) {
    return { valid: false, reason: 'missing_id' };
  }

  if (options?.brokenImageIds?.has(item.id)) {
    return { valid: false, reason: 'broken_runtime_image' };
  }

  if (typeof item.title !== 'string' || item.title.trim().length === 0) {
    return { valid: false, reason: 'missing_title' };
  }

  if (
    !item.dimensions ||
    typeof item.dimensions.w !== 'number' ||
    typeof item.dimensions.h !== 'number' ||
    !Number.isFinite(item.dimensions.w) ||
    !Number.isFinite(item.dimensions.h) ||
    item.dimensions.w <= 0 ||
    item.dimensions.h <= 0
  ) {
    return { valid: false, reason: 'invalid_dimensions' };
  }

  const cal = item.calibration;
  if (
    !cal ||
    typeof cal !== 'object' ||
    !Number.isFinite(cal.upperLeftX) ||
    !Number.isFinite(cal.upperLeftY) ||
    !Number.isFinite(cal.lowerRightX) ||
    !Number.isFinite(cal.lowerRightY) ||
    !Number.isFinite(cal.pixelsPerKm) ||
    cal.pixelsPerKm <= 0 ||
    Math.abs(cal.lowerRightX - cal.upperLeftX) < 1e-3 ||
    Math.abs(cal.upperLeftY - cal.lowerRightY) < 1e-3
  ) {
    return { valid: false, reason: 'corrupted_calibration' };
  }

  // Online tile basemaps may use SVG data URI or tile preview; raster maps MUST have a valid imageSrc
  if (!item.isOnlineTopo) {
    if (!isValidMapImageSource(item.imageSrc, options)) {
      return { valid: false, reason: 'missing_or_broken_image_src' };
    }
  } else if (item.imageSrc !== undefined && item.imageSrc !== null && item.imageSrc !== '') {
    if (!isValidMapImageSource(item.imageSrc, options)) {
      return { valid: false, reason: 'broken_online_thumbnail_src' };
    }
  }

  return { valid: true };
}

export interface GarbageCollectionScanResult {
  validMaps: import('../types/map').MapCatalogItem[];
  purgedMaps: Partial<import('../types/map').MapCatalogItem>[];
  purgedIds: string[];
  blobUrlsToRevoke: string[];
}

/**
 * Scans an array of map entries, filters out ghost/blank/corrupted entries, deduplicates IDs,
 * and collects all expired or orphaned `blob:` URLs to be revoked via `URL.revokeObjectURL()`.
 */
export function filterAndCollectGarbageMaps(
  maps: unknown[],
  options?: MapCatalogValidationOptions & {
    trackedBlobUrls?: Iterable<string>;
  }
): GarbageCollectionScanResult {
  const validMaps: import('../types/map').MapCatalogItem[] = [];
  const purgedMaps: Partial<import('../types/map').MapCatalogItem>[] = [];
  const purgedIds: string[] = [];
  const seenIds = new Set<string>();
  const retainedBlobUrls = new Set<string>();
  const candidateBlobUrlsToRevoke = new Set<string>();

  if (options?.trackedBlobUrls) {
    for (const u of options.trackedBlobUrls) {
      if (typeof u === 'string' && u.trim().toLowerCase().startsWith('blob:')) {
        candidateBlobUrlsToRevoke.add(u.trim());
      }
    }
  }

  if (!Array.isArray(maps)) {
    return {
      validMaps,
      purgedMaps,
      purgedIds,
      blobUrlsToRevoke: Array.from(candidateBlobUrlsToRevoke),
    };
  }

  for (const raw of maps) {
    const check = validateMapCatalogEntry(raw, options);
    const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<
      import('../types/map').MapCatalogItem
    >;

    if (!check.valid) {
      purgedMaps.push(item);
      if (typeof item.id === 'string' && item.id.trim().length > 0 && !seenIds.has(item.id)) {
        purgedIds.push(item.id);
      }
      if (typeof item.imageSrc === 'string' && item.imageSrc.trim().toLowerCase().startsWith('blob:')) {
        candidateBlobUrlsToRevoke.add(item.imageSrc.trim());
      }
      if (
        typeof item.thumbnailSrc === 'string' &&
        item.thumbnailSrc.trim().toLowerCase().startsWith('blob:')
      ) {
        candidateBlobUrlsToRevoke.add(item.thumbnailSrc.trim());
      }
      continue;
    }

    if (item.id && seenIds.has(item.id)) {
      // Valid entry already seen when merging memory + localStorage + IndexedDB
      continue;
    }

    const validItem = item as import('../types/map').MapCatalogItem;
    // Normalize thumbnailSrc if it was missing/broken while imageSrc is valid
    const normalizedThumbnail = isValidMapImageSource(validItem.thumbnailSrc, options)
      ? validItem.thumbnailSrc
      : validItem.imageSrc;

    const normalizedItem: import('../types/map').MapCatalogItem = {
      ...validItem,
      thumbnailSrc: normalizedThumbnail,
    };

    seenIds.add(normalizedItem.id);
    validMaps.push(normalizedItem);

    if (normalizedItem.imageSrc.trim().toLowerCase().startsWith('blob:')) {
      retainedBlobUrls.add(normalizedItem.imageSrc.trim());
    }
    if (normalizedItem.thumbnailSrc.trim().toLowerCase().startsWith('blob:')) {
      retainedBlobUrls.add(normalizedItem.thumbnailSrc.trim());
    }
    if (
      typeof normalizedItem.sourceImageSrc === 'string' &&
      normalizedItem.sourceImageSrc.trim().toLowerCase().startsWith('blob:')
    ) {
      retainedBlobUrls.add(normalizedItem.sourceImageSrc.trim());
    }
  }

  const blobUrlsToRevoke = Array.from(candidateBlobUrlsToRevoke).filter(
    (url) => !retainedBlobUrls.has(url)
  );

  return {
    validMaps,
    purgedMaps,
    purgedIds,
    blobUrlsToRevoke,
  };
}

export interface SanitizedSpatialDataResult {
  waypoints: import('../types/map').MapWaypoint[];
  routes: import('../types/map').TacticalRoute[];
  areas: import('../types/map').TacticalArea[];
  landmarksByMapId: Record<string, import('../types/map').MapWaypoint[]>;
  removedCount: number;
}

/**
 * Scans and cleans any corrupted spatial records (waypoints with NaN/infinite coordinates,
 * routes with < 2 valid vertices, areas with < 3 valid vertices, or orphaned landmark maps).
 */
export function sanitizeCorruptedSpatialData(input: {
  waypoints?: unknown[];
  routes?: unknown[];
  areas?: unknown[];
  landmarksByMapId?: Record<string, unknown[]> | null;
  validMapIds?: ReadonlySet<string>;
}): SanitizedSpatialDataResult {
  let removedCount = 0;

  const isValidWaypoint = (w: unknown): w is import('../types/map').MapWaypoint => {
    if (!w || typeof w !== 'object') return false;
    const wp = w as Partial<import('../types/map').MapWaypoint>;
    return (
      typeof wp.id === 'string' &&
      wp.id.trim().length > 0 &&
      typeof wp.name === 'string' &&
      wp.name.trim().length > 0 &&
      typeof wp.utmEasting === 'number' &&
      Number.isFinite(wp.utmEasting) &&
      wp.utmEasting > 0 &&
      typeof wp.utmNorthing === 'number' &&
      Number.isFinite(wp.utmNorthing) &&
      wp.utmNorthing > 0
    );
  };

  const waypoints: import('../types/map').MapWaypoint[] = [];
  if (Array.isArray(input.waypoints)) {
    for (const w of input.waypoints) {
      if (isValidWaypoint(w)) {
        waypoints.push(w);
      } else {
        removedCount++;
      }
    }
  }

  const routes: import('../types/map').TacticalRoute[] = [];
  if (Array.isArray(input.routes)) {
    for (const r of input.routes) {
      if (!r || typeof r !== 'object') {
        removedCount++;
        continue;
      }
      const rt = r as Partial<import('../types/map').TacticalRoute>;
      if (
        typeof rt.id !== 'string' ||
        rt.id.trim().length === 0 ||
        typeof rt.name !== 'string' ||
        rt.name.trim().length === 0 ||
        !Array.isArray(rt.points)
      ) {
        removedCount++;
        continue;
      }
      const validPts = rt.points.filter(
        (pt) =>
          pt &&
          typeof pt === 'object' &&
          typeof pt.easting === 'number' &&
          Number.isFinite(pt.easting) &&
          typeof pt.northing === 'number' &&
          Number.isFinite(pt.northing)
      );
      if (validPts.length < 2) {
        removedCount++;
        continue;
      }
      routes.push({
        ...(rt as import('../types/map').TacticalRoute),
        points: validPts,
      });
    }
  }

  const areas: import('../types/map').TacticalArea[] = [];
  if (Array.isArray(input.areas)) {
    for (const a of input.areas) {
      if (!a || typeof a !== 'object') {
        removedCount++;
        continue;
      }
      const ar = a as Partial<import('../types/map').TacticalArea>;
      if (
        typeof ar.id !== 'string' ||
        ar.id.trim().length === 0 ||
        typeof ar.name !== 'string' ||
        ar.name.trim().length === 0 ||
        !Array.isArray(ar.points)
      ) {
        removedCount++;
        continue;
      }
      const validPts = ar.points.filter(
        (pt) =>
          pt &&
          typeof pt === 'object' &&
          typeof pt.easting === 'number' &&
          Number.isFinite(pt.easting) &&
          typeof pt.northing === 'number' &&
          Number.isFinite(pt.northing)
      );
      if (validPts.length < 3) {
        removedCount++;
        continue;
      }
      areas.push({
        ...(ar as import('../types/map').TacticalArea),
        points: validPts,
      });
    }
  }

  const landmarksByMapId: Record<string, import('../types/map').MapWaypoint[]> = {};
  if (input.landmarksByMapId && typeof input.landmarksByMapId === 'object') {
    for (const [mapId, list] of Object.entries(input.landmarksByMapId)) {
      if (input.validMapIds && !input.validMapIds.has(mapId)) {
        removedCount++;
        continue;
      }
      if (!Array.isArray(list)) {
        removedCount++;
        continue;
      }
      const validLandmarks: import('../types/map').MapWaypoint[] = [];
      for (const lm of list) {
        if (isValidWaypoint(lm)) {
          validLandmarks.push(lm);
        } else {
          removedCount++;
        }
      }
      landmarksByMapId[mapId] = validLandmarks;
    }
  }

  return {
    waypoints,
    routes,
    areas,
    landmarksByMapId,
    removedCount,
  };
}

export interface GeoreferencingCancelAbortResult {
  blobUrlsToRevoke: string[];
  catalogMapsAfterCancel: import('../types/map').MapCatalogItem[];
  resetGcpCount: 0;
  committedToCatalog: false;
}

/**
 * Pure state transition helper for canceling/aborting the Georeferencing Studio before completion.
 * Ensures zero partial metadata is committed to the main map catalog state and collects any temporary
 * staged `blob:` URLs to revoke via `URL.revokeObjectURL()`.
 */
export function computeGeoreferencingCancelState(params: {
  stagedImageSources?: (string | null | undefined)[];
  activeCatalogMaps: import('../types/map').MapCatalogItem[];
}): GeoreferencingCancelAbortResult {
  const catalogBlobUrls = new Set<string>();
  for (const m of params.activeCatalogMaps) {
    if (typeof m.imageSrc === 'string' && m.imageSrc.startsWith('blob:')) {
      catalogBlobUrls.add(m.imageSrc);
    }
    if (typeof m.thumbnailSrc === 'string' && m.thumbnailSrc.startsWith('blob:')) {
      catalogBlobUrls.add(m.thumbnailSrc);
    }
    if (typeof m.sourceImageSrc === 'string' && m.sourceImageSrc.startsWith('blob:')) {
      catalogBlobUrls.add(m.sourceImageSrc);
    }
  }

  const blobUrlsToRevoke: string[] = [];
  for (const src of params.stagedImageSources || []) {
    if (typeof src === 'string' && src.trim().toLowerCase().startsWith('blob:')) {
      const clean = src.trim();
      if (!catalogBlobUrls.has(clean) && !blobUrlsToRevoke.includes(clean)) {
        blobUrlsToRevoke.push(clean);
      }
    }
  }

  return {
    blobUrlsToRevoke,
    catalogMapsAfterCancel: [...params.activeCatalogMaps],
    resetGcpCount: 0,
    committedToCatalog: false,
  };
}

// ============================================================================
// EDIT GEOREFERENCE / RE-RECTIFY: STATE HYDRATION & IN-PLACE OVERWRITE LOGIC
// ============================================================================

export interface HydratedRectifyStudioState {
  mapId: string;
  mapTitle: string;
  imageSrc: string;
  originalDimensions: { w: number; h: number };
  utmZone: number;
  hemisphere: 'N' | 'S';
  datum: GeodeticDatum;
  gcpList: RectifyGcpItem[];
  refCenterLatLon: { lat: number; lon: number };
  isSynthesizedFromBounds: boolean;
}

/**
 * Hydrates the Georeferencing Studio state from an already saved `MapCatalogItem`:
 * 1. Reloads the original unwarped map image (`sourceImageSrc` if stored, otherwise `imageSrc`).
 * 2. Restores the original pixel dimensions (`sourceDimensions` if stored, otherwise `dimensions`).
 * 3. Repopulates Ground Control Points (`gcpList`) and their real-world coordinates from `mapItem.gcpPoints`
 *    or `mapItem.calibration.gcpList`. If the saved map was calibrated via bounding box / GeoPDF without an
 *    explicit GCP array, synthesizes 4 corner GCPs from `mapItem.calibration` so every raster map can be re-rectified.
 * 4. Computes `refCenterLatLon` from the GCP centroid for centering the Reference Map (Pane 3).
 */
export function hydrateRectifyStudioStateFromMap(
  mapItem: import('../types/map').MapCatalogItem
): HydratedRectifyStudioState {
  const imageSrc =
    typeof mapItem.sourceImageSrc === 'string' && isValidMapImageSource(mapItem.sourceImageSrc)
      ? mapItem.sourceImageSrc
      : mapItem.imageSrc;

  const origW =
    mapItem.sourceDimensions &&
    typeof mapItem.sourceDimensions.w === 'number' &&
    Number.isFinite(mapItem.sourceDimensions.w) &&
    mapItem.sourceDimensions.w > 0
      ? Math.round(mapItem.sourceDimensions.w)
      : Math.max(1, Math.round(mapItem.dimensions?.w || mapItem.calibration?.widthPixels || 2519));

  const origH =
    mapItem.sourceDimensions &&
    typeof mapItem.sourceDimensions.h === 'number' &&
    Number.isFinite(mapItem.sourceDimensions.h) &&
    mapItem.sourceDimensions.h > 0
      ? Math.round(mapItem.sourceDimensions.h)
      : Math.max(1, Math.round(mapItem.dimensions?.h || mapItem.calibration?.heightPixels || 3779));

  const cal = mapItem.calibration;
  const utmZone =
    typeof cal?.zone === 'number' && cal.zone >= 1 && cal.zone <= 60 ? cal.zone : 49;
  const hemisphere: 'N' | 'S' = cal?.hemisphere === 'N' ? 'N' : 'S';
  const datum: GeodeticDatum =
    mapItem.datum === 'DGN95' || cal?.projDatum === 'DGN95' || cal?.datum === 'DGN95'
      ? 'DGN95'
      : 'WGS84';

  const rawSavedGcps =
    Array.isArray(mapItem.gcpPoints) && mapItem.gcpPoints.length > 0
      ? mapItem.gcpPoints
      : Array.isArray(cal?.gcpList) && cal.gcpList.length > 0
      ? cal.gcpList
      : null;

  let gcpList: RectifyGcpItem[] = [];
  let isSynthesizedFromBounds = false;

  if (rawSavedGcps && rawSavedGcps.length > 0) {
    gcpList = rawSavedGcps.map((g, idx) => {
      const px = Number.isFinite(g.pixelX) ? Number(g.pixelX.toFixed(1)) : 0;
      const py = Number.isFinite(g.pixelY) ? Number(g.pixelY.toFixed(1)) : 0;
      const gZone =
        typeof (g as Partial<RectifyGcpItem>).utmZone === 'number'
          ? (g as Partial<RectifyGcpItem>).utmZone!
          : utmZone;
      const gHemi: 'N' | 'S' =
        (g as Partial<RectifyGcpItem>).hemisphere === 'N'
          ? 'N'
          : (g as Partial<RectifyGcpItem>).hemisphere === 'S'
          ? 'S'
          : hemisphere;

      let easting = Number.isFinite(g.utmEasting) ? Number(g.utmEasting) : NaN;
      let northing = Number.isFinite(g.utmNorthing) ? Number(g.utmNorthing) : NaN;
      let lat = Number.isFinite(g.lat) ? Number(g.lat) : NaN;
      let lon = Number.isFinite(g.lon) ? Number(g.lon) : NaN;

      if ((!Number.isFinite(lat) || !Number.isFinite(lon)) && Number.isFinite(easting) && Number.isFinite(northing)) {
        const ll = utmToLatLon(easting, northing, gZone, gHemi === 'S', datum);
        lat = ll.lat;
        lon = ll.lon;
      } else if ((!Number.isFinite(easting) || !Number.isFinite(northing)) && Number.isFinite(lat) && Number.isFinite(lon)) {
        const [e, n] = latLonToUtm(lat, lon, gZone, gHemi === 'S', datum);
        easting = e;
        northing = n;
      }

      const method: 'visual_sync' | 'manual' =
        (g as Partial<RectifyGcpItem>).inputMethod === 'manual' ? 'manual' : 'visual_sync';

      return {
        id: typeof g.id === 'string' && g.id.trim().length > 0 ? g.id : `gcp-hydrated-${idx + 1}`,
        label: typeof g.label === 'string' && g.label.trim().length > 0 ? g.label : String(idx + 1),
        active: typeof g.active === 'boolean' ? g.active : true,
        inputMethod: method,
        pixelX: px,
        pixelY: py,
        lat: Number((Number.isFinite(lat) ? lat : -7.7015).toFixed(6)),
        lon: Number((Number.isFinite(lon) ? lon : 112.5735).toFixed(6)),
        utmEasting: Number((Number.isFinite(easting) ? easting : 673000).toFixed(2)),
        utmNorthing: Number((Number.isFinite(northing) ? northing : 9148000).toFixed(2)),
        utmZone: gZone,
        hemisphere: gHemi,
      };
    });
  } else {
    isSynthesizedFromBounds = true;
    const ulE = cal?.upperLeftX ?? 669593.295;
    const ulN = cal?.upperLeftY ?? 9153450.684;
    const lrE = cal?.lowerRightX ?? 677594.685;
    const lrN = cal?.lowerRightY ?? 9141453.482;

    const cornerPixels = [
      { idx: 1, px: 0, py: 0, fallbackE: ulE, fallbackN: ulN },
      { idx: 2, px: origW, py: 0, fallbackE: lrE, fallbackN: ulN },
      { idx: 3, px: origW, py: origH, fallbackE: lrE, fallbackN: lrN },
      { idx: 4, px: 0, py: origH, fallbackE: ulE, fallbackN: lrN },
    ];

    gcpList = cornerPixels.map((c) => {
      let e = c.fallbackE;
      let n = c.fallbackN;
      if (cal?.affineModel) {
        const [affE, affN] = pixelToUtmFromAffine(c.px, c.py, cal.affineModel);
        if (Number.isFinite(affE) && Number.isFinite(affN)) {
          e = affE;
          n = affN;
        }
      }
      return createManualCoordGcp({
        index: c.idx,
        pixelX: c.px,
        pixelY: c.py,
        coordMode: 'UTM',
        utmEasting: Number(e.toFixed(2)),
        utmNorthing: Number(n.toFixed(2)),
        utmZone,
        hemisphere,
        datum,
      });
    });
  }

  const activeOrAll = gcpList.filter((g) => g.active);
  const ptsForCenter = activeOrAll.length > 0 ? activeOrAll : gcpList;
  const avgLat =
    ptsForCenter.reduce((acc, g) => acc + g.lat, 0) / Math.max(1, ptsForCenter.length);
  const avgLon =
    ptsForCenter.reduce((acc, g) => acc + g.lon, 0) / Math.max(1, ptsForCenter.length);

  return {
    mapId: mapItem.id,
    mapTitle: mapItem.title,
    imageSrc,
    originalDimensions: { w: origW, h: origH },
    utmZone,
    hemisphere,
    datum,
    gcpList,
    refCenterLatLon: {
      lat: Number(avgLat.toFixed(6)),
      lon: Number(avgLon.toFixed(6)),
    },
    isSynthesizedFromBounds,
  };
}

/**
 * Updates an existing map entry in-place when `mapToSave.id` already exists in `existingMaps`,
 * or prepends `mapToSave` when it is a brand new map. Strictly guarantees zero duplicate IDs.
 */
export function upsertCatalogMapById(
  existingMaps: import('../types/map').MapCatalogItem[],
  mapToSave: import('../types/map').MapCatalogItem
): {
  updatedMaps: import('../types/map').MapCatalogItem[];
  wasOverwritten: boolean;
} {
  const safeList = Array.isArray(existingMaps) ? existingMaps : [];
  const exists = safeList.some((m) => m && m.id === mapToSave.id);

  if (!exists) {
    return {
      updatedMaps: [mapToSave, ...safeList],
      wasOverwritten: false,
    };
  }

  let replacedFirst = false;
  const updatedMaps: import('../types/map').MapCatalogItem[] = [];
  for (const item of safeList) {
    if (!item) continue;
    if (item.id === mapToSave.id) {
      if (!replacedFirst) {
        updatedMaps.push(mapToSave);
        replacedFirst = true;
      }
      // Skip any duplicate occurrences of the same ID
    } else {
      updatedMaps.push(item);
    }
  }

  return {
    updatedMaps,
    wasOverwritten: true,
  };
}

/**
 * Builds a complete `MapCatalogItem` when saving or re-rectifying a map in the Georeferencing Studio.
 * When `existingMap` is provided (Edit / Re-Rectify mode), preserves `existingMap.id` and metadata
 * so the existing catalog entry is overwritten in-place instead of creating a duplicate.
 */
export function buildRectifiedMapCatalogItem(params: {
  existingMap?: import('../types/map').MapCatalogItem | null;
  generatedId?: string;
  mapTitle: string;
  sourceImageSrc: string;
  sourceDimensions: { w: number; h: number };
  renderedImageSrc: string;
  renderedDimensions: { w: number; h: number };
  calibration: MapCalibration;
  gcpPoints: RectifyGcpItem[];
  rmseMeters: number | null;
  utmZone: number;
  hemisphere: 'N' | 'S';
  datum: GeodeticDatum;
  nowIso?: string;
}): import('../types/map').MapCatalogItem {
  const prev = params.existingMap || null;
  const id = prev?.id || params.generatedId || `rectified-${Date.now()}`;
  const activeCount = params.gcpPoints.filter((g) => g.active).length || params.gcpPoints.length;
  const rmseLabel =
    typeof params.rmseMeters === 'number' && Number.isFinite(params.rmseMeters)
      ? params.rmseMeters.toFixed(2)
      : '0.00';

  const w = Math.max(1, Math.round(params.renderedDimensions.w));
  const h = Math.max(1, Math.round(params.renderedDimensions.h));
  const srcW = Math.max(1, Math.round(params.sourceDimensions.w || w));
  const srcH = Math.max(1, Math.round(params.sourceDimensions.h || h));

  const enrichedCalibration: MapCalibration = {
    ...params.calibration,
    gcpList: params.gcpPoints.map((g) => ({
      id: g.id,
      label: g.label,
      pixelX: g.pixelX,
      pixelY: g.pixelY,
      utmEasting: g.utmEasting,
      utmNorthing: g.utmNorthing,
      lat: g.lat,
      lon: g.lon,
      active: g.active,
      inputMethod: g.inputMethod,
      utmZone: g.utmZone,
      hemisphere: g.hemisphere,
      residualErrorMeters: g.residualMeters,
    })),
  };

  return {
    id,
    title: params.mapTitle.trim() || prev?.title || 'Peta Raster Tergeoreferensi (300 DPI)',
    subtitle: `Studio Georeferensi (300 DPI • RMSE ${rmseLabel}m • ${activeCount} GCP)`,
    category: prev?.category || 'custom',
    scaleLabel: prev?.scaleLabel || '1:25.000',
    scaleRatio: prev?.scaleRatio || 25000,
    contourIntervalMeters: prev?.contourIntervalMeters || 12.5,
    declinationText: prev?.declinationText || "0° 47' E",
    declinationDeg: prev?.declinationDeg ?? 0.7833,
    zoneText: `UTM Zone ${params.utmZone}${params.hemisphere}`,
    areaRegion: prev?.areaRegion || 'Jawa Timur',
    imageSrc: params.renderedImageSrc || params.sourceImageSrc,
    thumbnailSrc: params.renderedImageSrc || params.sourceImageSrc,
    sourceImageSrc: params.sourceImageSrc,
    sourceDimensions: { w: srcW, h: srcH },
    gcpPoints: params.gcpPoints.map((g) => ({ ...g })),
    pdfSrc: prev?.pdfSrc,
    fileSizeLabel: `${((w * h * 4) / (1024 * 1024)).toFixed(1)} MB`,
    dimensions: { w, h },
    calibration: enrichedCalibration,
    landmarks: prev?.landmarks ? [...prev.landmarks] : [],
    isDefault: prev?.isDefault,
    isCustom: true,
    datum: params.datum,
    uploadedAt: params.nowIso || new Date().toISOString(),
  };
}

/**
 * Maximum texture dimension allowed for Leaflet ImageOverlay rendering to prevent GPU crash & context loss.
 * High-resolution GeoTIFF files exceeding this threshold are downsampled proportionally.
 */
export const MAX_GEO_TEXTURE_DIMENSION = 4096;

/**
 * Computes downsampled raster dimensions for Leaflet canvas and ImageOverlay.
 * Preserves the exact aspect ratio while guaranteeing neither dimension exceeds maxDimension (4096px).
 */
export function computeGeoRasterDownsampleDimensions(
  origW: number,
  origH: number,
  maxDimension: number = MAX_GEO_TEXTURE_DIMENSION
): { targetW: number; targetH: number; downsampled: boolean; scaleFactor: number } {
  const safeW = Math.max(1, origW);
  const safeH = Math.max(1, origH);
  if (safeW <= maxDimension && safeH <= maxDimension) {
    return { targetW: safeW, targetH: safeH, downsampled: false, scaleFactor: 1.0 };
  }
  const scale = Math.min(maxDimension / safeW, maxDimension / safeH);
  return {
    targetW: Math.max(1, Math.round(safeW * scale)),
    targetH: Math.max(1, Math.round(safeH * scale)),
    downsampled: true,
    scaleFactor: scale,
  };
}

/**
 * Standard CSS screen DPI used for baseline interactive web map rendering.
 */
export const STANDARD_SCREEN_DPI = 96;

/**
 * Calculates a proportional stroke scale multiplier based on the print target resolution
 * versus the screen resolution (default 96 DPI).
 * Examples:
 * - 300 DPI / 96 DPI = 3.125
 * - 150 DPI / 96 DPI = 1.5625
 * - 600 DPI / 96 DPI = 6.25
 */
export function calculatePrintStrokeScaleFactor(
  targetDpi: number = 300,
  screenDpi: number = STANDARD_SCREEN_DPI
): number {
  const sDpi = Math.max(1, screenDpi);
  const tDpi = Math.max(1, targetDpi);
  return Number((tDpi / sDpi).toFixed(4));
}

/**
 * Computes the scaled stroke weight for GPX/GeoJSON tracks and vector lines
 * so that they scale proportionally to match the higher DPI of the print canvas.
 */
export function computeProportionalGpxStrokeWeight(
  baseWeight: number,
  targetDpi: number = 300,
  screenDpi: number = STANDARD_SCREEN_DPI
): number {
  const safeWeight = Math.max(0.5, baseWeight);
  const scale = calculatePrintStrokeScaleFactor(targetDpi, screenDpi);
  return Number((safeWeight * scale).toFixed(2));
}

/**
 * Adjusts SVG path and polyline elements to receive explicit inline `stroke-width` attributes
 * scaled to the target print dimensions before high-res rendering/exporting executes.
 * Returns a cleanup function that restores all modified elements to their original state.
 */
export function adjustSvgPathStrokeWidthsForExport(
  container: { querySelectorAll: (selector: string) => NodeListOf<any> } = (typeof document !== 'undefined' ? document : { querySelectorAll: () => [] as any }),
  scaleFactor: number = 3.125
): () => void {
  if (!container || typeof container.querySelectorAll !== 'function') {
    return () => {};
  }

  const elements: any[] = Array.from(
    container.querySelectorAll('svg path, svg polyline, svg polygon, .leaflet-overlay-pane svg path, [data-gpx-track]')
  );
  const backup = new Map<any, { attr: string | null; style: string }>();

  elements.forEach((el) => {
    const origAttr = el.getAttribute ? el.getAttribute('stroke-width') : null;
    const origStyle = el.style ? el.style.strokeWidth : '';
    backup.set(el, { attr: origAttr, style: origStyle });

    let baseWeight = 1;
    if (origAttr) {
      const parsed = parseFloat(origAttr);
      if (!isNaN(parsed) && parsed > 0) baseWeight = parsed;
    } else if (origStyle) {
      const parsed = parseFloat(origStyle);
      if (!isNaN(parsed) && parsed > 0) baseWeight = parsed;
    }

    const targetWidth = Number((baseWeight * scaleFactor).toFixed(2));
    if (el.setAttribute) {
      el.setAttribute('stroke-width', `${targetWidth}px`);
    }
    if (el.style) {
      el.style.strokeWidth = `${targetWidth}px`;
    }
  });

  return () => {
    backup.forEach(({ attr, style }, el) => {
      if (attr !== null) {
        el.setAttribute?.('stroke-width', attr);
      } else {
        el.removeAttribute?.('stroke-width');
      }
      if (style) {
        if (el.style) el.style.strokeWidth = style;
      } else {
        if (el.style) el.style.removeProperty?.('stroke-width');
      }
    });
  };
}

/**
 * Strictly resolves the intrinsic pixel dimensions (`naturalWidth` and `naturalHeight`)
 * of an image element for off-screen rectification/warping `<canvas>` allocation,
 * ignoring scaled-down CSS UI dimensions (`width` / `height` client bounding box).
 */
export function resolveIntrinsicCanvasDimensions(
  image:
    | {
        naturalWidth?: number;
        naturalHeight?: number;
        width?: number;
        height?: number;
      }
    | null
    | undefined,
  fallbackW: number = 2519,
  fallbackH: number = 3779
): { width: number; height: number; isIntrinsic: boolean } {
  const natW = Number(image?.naturalWidth || 0);
  const natH = Number(image?.naturalHeight || 0);
  if (Number.isFinite(natW) && natW > 0 && Number.isFinite(natH) && natH > 0) {
    return {
      width: Math.max(1, Math.round(natW)),
      height: Math.max(1, Math.round(natH)),
      isIntrinsic: true,
    };
  }
  const fbW = Number(fallbackW) > 0 ? Math.round(fallbackW) : 2519;
  const fbH = Number(fallbackH) > 0 ? Math.round(fallbackH) : 3779;
  return {
    width: Math.max(1, fbW),
    height: Math.max(1, fbH),
    isIntrinsic: false,
  };
}

/**
 * Default raster/GeoPDF import DPI for Desktop Web/PWA (150 DPI) and Mobile PWA / Capacitor Android APK (120 DPI).
 */
export const DESKTOP_DEFAULT_IMPORT_DPI = 150;
export const MOBILE_DEFAULT_IMPORT_DPI = 120;

/**
 * Maximum longest-side pixel dimension caps for imported GeoPDF, GeoTIFF, and raster images
 * before allocating a rendering <canvas>:
 * - Mobile PWA / Capacitor Android APK: 4096 px
 * - Desktop Web / PWA: 6144 px
 */
export const MOBILE_MAX_RASTER_DIMENSION = 4096;
export const DESKTOP_MAX_RASTER_DIMENSION = 6144;

/**
 * Optimized storage format & quality for imported raster overlays saved to IndexedDB/Catalog.
 */
export const RASTER_IMPORT_WEBP_MIME = 'image/webp';
export const RASTER_IMPORT_JPEG_FALLBACK_MIME = 'image/jpeg';
export const RASTER_IMPORT_EXPORT_QUALITY = 0.82;

export interface RasterPlatformDetectionOptions {
  isNativePlatform?: boolean;
  viewportWidth?: number;
  userAgent?: string;
}

/**
 * Detects whether the current runtime is a Capacitor Android/iOS native APK or a Mobile PWA/Web viewport.
 */
export function isMobileOrNativeRasterPlatform(
  options?: RasterPlatformDetectionOptions
): boolean {
  if (typeof options?.isNativePlatform === 'boolean') {
    if (options.isNativePlatform) return true;
  } else {
    try {
      const cap = (globalThis as any)?.Capacitor;
      if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
        return true;
      }
    } catch {
      // Ignore if Capacitor global is unavailable
    }
  }

  const ua =
    options?.userAgent !== undefined
      ? options.userAgent
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
      ? navigator.userAgent
      : '';
  if (/Android|iPhone|iPad|iPod|Mobile|wv/i.test(ua)) {
    return true;
  }

  const vw =
    options?.viewportWidth !== undefined
      ? options.viewportWidth
      : typeof window !== 'undefined' && typeof window.innerWidth === 'number'
      ? window.innerWidth
      : 0;
  if (vw > 0 && vw <= 1024) {
    return true;
  }

  return false;
}

/**
 * Resolves the default PDF/raster import rendering resolution:
 * - 120 DPI on Mobile PWA / Capacitor Android APK
 * - 150 DPI on Desktop Web/PWA
 */
export function resolveDefaultRasterImportDpi(
  options?: RasterPlatformDetectionOptions
): number {
  return isMobileOrNativeRasterPlatform(options)
    ? MOBILE_DEFAULT_IMPORT_DPI
    : DESKTOP_DEFAULT_IMPORT_DPI;
}

/**
 * Resolves the strict maximum longest-side pixel dimension cap (MAX_DIM) for raster import canvas allocation:
 * - 4096 px on Mobile PWA / Capacitor Android APK
 * - 6144 px on Desktop Web/PWA
 */
export function resolveMaxRasterImportDimension(
  options?: RasterPlatformDetectionOptions
): number {
  return isMobileOrNativeRasterPlatform(options)
    ? MOBILE_MAX_RASTER_DIMENSION
    : DESKTOP_MAX_RASTER_DIMENSION;
}

/**
 * Before allocating a <canvas> for rendering imported GeoPDF, GeoTIFF, or large raster images,
 * calculates target pixel dimensions and enforces a strict maximum longest-side cap (MAX_DIM).
 * If the calculated size exceeds MAX_DIM (4096 on Mobile/APK, 6144 on Desktop), scales it down
 * proportionally so it never exceeds the Android WebView / browser canvas memory limit.
 */
export function computeCappedRasterImportDimensions(
  targetWidth: number,
  targetHeight: number,
  maxDim: number = resolveMaxRasterImportDimension()
): {
  width: number;
  height: number;
  scaleFactor: number;
  wasCapped: boolean;
  maxDim: number;
} {
  const safeW = Math.max(1, Math.round(Number(targetWidth) || 1));
  const safeH = Math.max(1, Math.round(Number(targetHeight) || 1));
  const effectiveMaxDim = Math.max(1, Math.round(Number(maxDim) || MOBILE_MAX_RASTER_DIMENSION));
  const longestSide = Math.max(safeW, safeH);

  if (longestSide <= effectiveMaxDim) {
    return {
      width: safeW,
      height: safeH,
      scaleFactor: 1.0,
      wasCapped: false,
      maxDim: effectiveMaxDim,
    };
  }

  const scaleFactor = effectiveMaxDim / longestSide;
  return {
    width: Math.max(1, Math.round(safeW * scaleFactor)),
    height: Math.max(1, Math.round(safeH * scaleFactor)),
    scaleFactor,
    wasCapped: true,
    maxDim: effectiveMaxDim,
  };
}

/**
 * Explicitly releases temporary canvas backing store memory (`canvas.width = 0; canvas.height = 0;`)
 * immediately after raster import / blob export completes so RAM stays low on Mobile PWA and Android APK.
 */
export function releaseCanvasMemory(
  canvas: { width?: number; height?: number } | null | undefined
): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore if properties are read-only in a mock object
  }
}

/**
 * Exports a rendered `<canvas>` or `OffscreenCanvas` to a `Blob` and returns a `blob:` Object URL
 * via `URL.createObjectURL(blob)` instead of a memory-heavy Base64 `canvas.toDataURL()` string.
 */
export async function canvasToBlobUrl(
  canvas: {
    width?: number;
    height?: number;
    toBlob?: (callback: (blob: Blob | null) => void, type?: string, quality?: any) => void;
    convertToBlob?: (options?: { type?: string; quality?: number }) => Promise<Blob>;
    toDataURL?: (type?: string, quality?: any) => string;
  },
  mimeType: string = 'image/png',
  quality?: number
): Promise<string> {
  if (canvas && typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob!((b) => resolve(b), mimeType, quality);
    });
    if (blob) {
      return URL.createObjectURL(blob);
    }
  }
  if (canvas && typeof canvas.convertToBlob === 'function') {
    const blob = await canvas.convertToBlob({ type: mimeType, quality });
    if (blob) {
      return URL.createObjectURL(blob);
    }
  }
  if (canvas && typeof canvas.toDataURL === 'function') {
    const dataUrl = canvas.toDataURL(mimeType, quality);
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && dataUrl.startsWith('data:')) {
      const parts = dataUrl.split(',');
      const byteString = typeof atob === 'function' ? atob(parts[1] || '') : '';
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeType });
      return URL.createObjectURL(blob);
    }
    return dataUrl;
  }
  throw new Error('Canvas does not support toBlob or convertToBlob');
}

/**
 * Exports a processed raster import `<canvas>` or `OffscreenCanvas` to `image/webp`
 * (with automatic fallback to `image/jpeg`) at `0.82` quality instead of uncompressed PNG,
 * and immediately zeroes `canvas.width = 0; canvas.height = 0;` to free backing store RAM.
 */
export async function exportRasterCanvasToOptimizedUrl(
  canvas: {
    width?: number;
    height?: number;
    toBlob?: (callback: (blob: Blob | null) => void, type?: string, quality?: any) => void;
    convertToBlob?: (options?: { type?: string; quality?: number }) => Promise<Blob>;
    toDataURL?: (type?: string, quality?: any) => string;
  },
  quality: number = RASTER_IMPORT_EXPORT_QUALITY,
  releaseMemory: boolean = true
): Promise<{ url: string; mimeType: string; quality: number }> {
  const safeQuality = Number.isFinite(quality) && quality > 0 && quality <= 1 ? quality : RASTER_IMPORT_EXPORT_QUALITY;
  try {
    if (canvas && typeof canvas.toBlob === 'function') {
      const webpBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob!((b) => resolve(b), RASTER_IMPORT_WEBP_MIME, safeQuality);
      });
      if (webpBlob && (!webpBlob.type || webpBlob.type === RASTER_IMPORT_WEBP_MIME)) {
        return {
          url: URL.createObjectURL(webpBlob),
          mimeType: RASTER_IMPORT_WEBP_MIME,
          quality: safeQuality,
        };
      }
      const jpegBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob!((b) => resolve(b), RASTER_IMPORT_JPEG_FALLBACK_MIME, safeQuality);
      });
      if (jpegBlob) {
        return {
          url: URL.createObjectURL(jpegBlob),
          mimeType: RASTER_IMPORT_JPEG_FALLBACK_MIME,
          quality: safeQuality,
        };
      }
    }

    if (canvas && typeof canvas.convertToBlob === 'function') {
      try {
        const webpBlob = await canvas.convertToBlob({
          type: RASTER_IMPORT_WEBP_MIME,
          quality: safeQuality,
        });
        if (webpBlob && (!webpBlob.type || webpBlob.type === RASTER_IMPORT_WEBP_MIME)) {
          return {
            url: URL.createObjectURL(webpBlob),
            mimeType: RASTER_IMPORT_WEBP_MIME,
            quality: safeQuality,
          };
        }
      } catch {
        // Fallback to image/jpeg below
      }
      const jpegBlob = await canvas.convertToBlob({
        type: RASTER_IMPORT_JPEG_FALLBACK_MIME,
        quality: safeQuality,
      });
      if (jpegBlob) {
        return {
          url: URL.createObjectURL(jpegBlob),
          mimeType: RASTER_IMPORT_JPEG_FALLBACK_MIME,
          quality: safeQuality,
        };
      }
    }

    if (canvas && typeof canvas.toDataURL === 'function') {
      let dataUrl = canvas.toDataURL(RASTER_IMPORT_WEBP_MIME, safeQuality);
      let usedMime = RASTER_IMPORT_WEBP_MIME;
      if (!dataUrl || !dataUrl.startsWith(`data:${RASTER_IMPORT_WEBP_MIME}`)) {
        dataUrl = canvas.toDataURL(RASTER_IMPORT_JPEG_FALLBACK_MIME, safeQuality);
        usedMime = RASTER_IMPORT_JPEG_FALLBACK_MIME;
      }
      if (
        typeof Blob !== 'undefined' &&
        typeof URL !== 'undefined' &&
        typeof URL.createObjectURL === 'function' &&
        dataUrl.startsWith('data:')
      ) {
        const parts = dataUrl.split(',');
        const byteString = typeof atob === 'function' ? atob(parts[1] || '') : '';
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: usedMime });
        return {
          url: URL.createObjectURL(blob),
          mimeType: usedMime,
          quality: safeQuality,
        };
      }
      return {
        url: dataUrl,
        mimeType: usedMime,
        quality: safeQuality,
      };
    }

    throw new Error('Canvas does not support toBlob, convertToBlob, or toDataURL');
  } finally {
    if (releaseMemory) {
      releaseCanvasMemory(canvas);
    }
  }
}

/**
 * Builds Leaflet `ImageOverlay` and high-resolution raster overlay options that prohibit
 * artificial down-scaling and allow the browser to handle native zoom rendering at full intrinsic resolution.
 */
export function buildCrispImageOverlayOptions(options?: {
  opacity?: number;
  zIndex?: number;
  interactive?: boolean;
  className?: string;
}): {
  opacity: number;
  zIndex: number;
  interactive: boolean;
  crossOrigin: 'anonymous';
  className: string;
  preserveNativeResolution: true;
  downscale: false;
  nativeZoomRendering: true;
} {
  return {
    opacity: typeof options?.opacity === 'number' ? Math.max(0, Math.min(1, options.opacity)) : 1,
    zIndex: typeof options?.zIndex === 'number' ? options.zIndex : 20,
    interactive: Boolean(options?.interactive ?? false),
    crossOrigin: 'anonymous',
    className: options?.className
      ? `${options.className} leaflet-crisp-highres-overlay`
      : 'leaflet-crisp-highres-overlay',
    preserveNativeResolution: true,
    downscale: false,
    nativeZoomRendering: true,
  };
}

export type RectifyMobileTabId = 'pane1' | 'pane2' | 'pane3';

export interface RectifyMobilePaneVisibility {
  showPane1: boolean;
  showPane2: boolean;
  showPane3: boolean;
  showBottomGcpTable: boolean;
  isDesktop: boolean;
  activeMobileTab: RectifyMobileTabId;
}

/**
 * Pure function computing whether each pane and the GCP table are visible
 * based on whether the screen is desktop (>= md breakpoint, 768px) or mobile (< md breakpoint).
 * On desktop: all 3 panes and the bottom GCP table are simultaneously visible side-by-side.
 * On mobile (< md): strictly one active tab pane fills the available container at a time.
 */
export function resolveRectifyMobilePaneVisibility(
  activeMobileTab: RectifyMobileTabId,
  isDesktop: boolean
): RectifyMobilePaneVisibility {
  if (isDesktop) {
    return {
      showPane1: true,
      showPane2: true,
      showPane3: true,
      showBottomGcpTable: true,
      isDesktop: true,
      activeMobileTab,
    };
  }

  return {
    showPane1: activeMobileTab === 'pane1',
    showPane2: activeMobileTab === 'pane2',
    showPane3: activeMobileTab === 'pane3',
    showBottomGcpTable: activeMobileTab === 'pane2',
    isDesktop: false,
    activeMobileTab,
  };
}

export interface RectifyMobileTabMeta {
  id: RectifyMobileTabId;
  label: string;
  shortLabel: string;
  testId: string;
  badgeText: string;
  description: string;
}

/**
 * Returns metadata for the 3 tabs in the Georeferencing Studio mobile tab navigation.
 */
export function getRectifyMobileTabList(): RectifyMobileTabMeta[] {
  return [
    {
      id: 'pane1',
      label: 'Pane 1 (Raster Map)',
      shortLabel: '1. Peta Raster',
      testId: 'rectify-mobile-tab-pane-1',
      badgeText: 'PANE 1',
      description: 'Ikhtisar & navigasi citra raster sumber',
    },
    {
      id: 'pane2',
      label: 'Pane 2 (GCP List/Inputs)',
      shortLabel: '2. Titik GCP',
      testId: 'rectify-mobile-tab-pane-2',
      badgeText: 'PANE 2',
      description: 'Daftar GCP, koordinat manual, dan zoom entry',
    },
    {
      id: 'pane3',
      label: 'Pane 3 (Reference Map)',
      shortLabel: '3. Peta Referensi',
      testId: 'rectify-mobile-tab-pane-3',
      badgeText: 'PANE 3',
      description: 'Peta referensi Leaflet & warped overlay preview',
    },
  ];
}

/**
 * Determines whether Leaflet map instances (Pane 1 and Pane 3) require map.invalidateSize()
 * when switching between mobile tabs.
 */
export function isLeafletMapResizeRequired(
  prevTab: RectifyMobileTabId | null,
  nextTab: RectifyMobileTabId
): boolean {
  if (!prevTab) return true;
  return prevTab !== nextTab;
}

export interface RectifyPane2LayoutSpec {
  isScrollableOnMobile: boolean;
  mobileWrapperClasses: string;
  parentFlexContainerClasses: string;
  footerOverlapStyle: 'sticky' | 'fixed' | 'normal';
}

/**
 * Computes layout and scrolling specifications for Pane 2 (GCP List/Inputs) on mobile.
 * Ensures:
 * 1. Main wrapper has overflow-y-auto, flex-1, min-h-0 so content scrolls natively.
 * 2. Parent container holding tabs & panes has constrained height (e.g. h-[calc(100vh-80px)]).
 * 3. Bottom section uses sticky bottom-0 bg-slate-900 z-10 / normal flow to eliminate overlaps.
 */
export function computeRectifyPane2LayoutSpec(
  activeMobileTab: RectifyMobileTabId,
  isDesktop: boolean
): RectifyPane2LayoutSpec {
  if (isDesktop) {
    return {
      isScrollableOnMobile: false,
      mobileWrapperClasses: 'flex-1 min-h-0 flex flex-col md:overflow-y-auto md:overflow-hidden',
      parentFlexContainerClasses: 'flex-1 min-h-0 flex flex-col md:h-auto overflow-hidden md:overflow-y-auto',
      footerOverlapStyle: 'normal',
    };
  }

  const isPane2 = activeMobileTab === 'pane2';
  return {
    isScrollableOnMobile: isPane2,
    mobileWrapperClasses: isPane2
      ? 'flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-y-auto'
      : 'flex-1 min-h-0 flex flex-col overflow-hidden md:overflow-y-auto',
    parentFlexContainerClasses: 'flex-1 min-h-0 flex flex-col h-[calc(100vh-80px)] md:h-auto overflow-hidden md:overflow-y-auto',
    footerOverlapStyle: isPane2 ? 'sticky' : 'normal',
  };
}

export interface RectifyGcpTableLayoutSpec {
  isGcpTableVisible: boolean;
  tableContainerClasses: string;
  isTrappedByParentOverflowHidden: boolean;
  scrollCapability: 'vertical_scroll' | 'none';
  wrapperClasses: string;
}

/**
 * Computes layout and visibility specifications for the GCP Table in the Georeferencing Studio.
 * Enforces:
 * 1. RESTORE VISIBILITY: Not trapped by overflow-hidden on parent without scroll capabilities.
 * 2. DESKTOP LAYOUT: Positioned in scrollable max-h-64 container directly below 3 map panes and input bar.
 * 3. MOBILE LAYOUT: Integrated inside Pane 2 tab scrollable area below coordinate inputs.
 */
export function resolveRectifyGcpTableLayoutSpec(
  activeMobileTab: RectifyMobileTabId,
  isDesktop: boolean
): RectifyGcpTableLayoutSpec {
  const isVisible = isDesktop || activeMobileTab === 'pane2';
  return {
    isGcpTableVisible: isVisible,
    tableContainerClasses: 'overflow-x-auto overflow-y-auto max-h-64 shrink-0',
    isTrappedByParentOverflowHidden: false,
    scrollCapability: 'vertical_scroll',
    wrapperClasses: isDesktop
      ? 'flex-1 min-h-0 flex flex-col md:overflow-y-auto'
      : activeMobileTab === 'pane2'
      ? 'flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-y-auto'
      : 'flex-1 min-h-0 flex flex-col overflow-hidden md:overflow-y-auto',
  };
}

export interface Pane2TouchInteractionSpec {
  isPanEvent: boolean;
  deltaX: number;
  deltaY: number;
  shouldPreventDefault: boolean;
  newPanX: number;
  newPanY: number;
}

/**
 * Computes Pan 2 touch panning parameters while strictly preventing scroll hijacking.
 */
export function computePane2TouchPan(params: {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  startPanX: number;
  startPanY: number;
  dragThresholdPx?: number;
}): Pane2TouchInteractionSpec {
  const deltaX = params.currentX - params.startX;
  const deltaY = params.currentY - params.startY;
  const dist = Math.hypot(deltaX, deltaY);
  const threshold = params.dragThresholdPx ?? 4;
  const isPanEvent = dist >= threshold;
  return {
    isPanEvent,
    deltaX,
    deltaY,
    shouldPreventDefault: true,
    newPanX: Math.round(params.startPanX + deltaX),
    newPanY: Math.round(params.startPanY + deltaY),
  };
}

/**
 * Validates that targeting crosshair overlay has pointer-events-none class
 * so touch/click events are not swallowed.
 */
export function evaluatePane2CrosshairPointerEvents(elementClassNames: string): boolean {
  return elementClassNames.split(/\s+/).includes('pointer-events-none');
}

/**
 * Determines whether Pane 2 map instance requires immediate map.invalidateSize()
 * when the mobile tab for Pane 2 is selected.
 */
export function isPane2MapInvalidateRequired(
  activeTab: RectifyMobileTabId,
  isMobile: boolean = true
): boolean {
  return isMobile && activeTab === 'pane2';
}

export interface LayerManagerResponsiveLayoutSpec {
  containerClassName: string;
  hasResponsiveWidth: boolean;
  hasViewportPositioning: boolean;
  hasVerticalScrolling: boolean;
}

/**
 * Computes and validates the responsive layout specification for the Layer Manager panel:
 * 1. RESPONSIVE WIDTH: Removes hardcoded fixed widths on mobile, replacing with responsive width (w-auto md:w-96 max-w-[95vw]).
 * 2. VIEWPORT POSITIONING: Uses fixed right-2 left-2 md:left-auto md:right-4 to fit inside screen bounds on mobile while remaining on the right on desktop.
 * 3. VERTICAL SCROLLING: Applies max-h-[75vh] and overflow-y-auto so users can scroll through all layers.
 */
export function computeLayerManagerResponsiveLayoutSpec(): LayerManagerResponsiveLayoutSpec {
  const containerClassName =
    'fixed top-14 right-2 left-2 md:left-auto md:right-4 w-auto md:w-96 max-w-[95vw] max-h-[75vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl p-3 shadow-2xl z-[60] text-xs text-slate-700 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150';

  const classList = containerClassName.split(/\s+/);
  return {
    containerClassName,
    hasResponsiveWidth:
      (classList.includes('w-auto') || classList.includes('w-[95vw]') || classList.includes('w-full')) &&
      classList.includes('md:w-96') &&
      classList.includes('max-w-[95vw]'),
    hasViewportPositioning:
      classList.includes('fixed') &&
      classList.includes('right-2') &&
      classList.includes('left-2') &&
      classList.includes('md:left-auto') &&
      classList.includes('md:right-4'),
    hasVerticalScrolling:
      classList.includes('max-h-[75vh]') && classList.includes('overflow-y-auto'),
  };
}

export function evaluateLayerManagerPanelLayout(classListStr: string): {
  isLeftAlignedWithinViewport: boolean;
  hasMaxHeightAndScroll: boolean;
  hasResponsiveDesktopWidth: boolean;
} {
  const tokens = classListStr.split(/\s+/);
  return {
    isLeftAlignedWithinViewport:
      tokens.includes('left-2') && tokens.includes('right-2') && tokens.includes('fixed'),
    hasMaxHeightAndScroll:
      tokens.includes('max-h-[75vh]') && tokens.includes('overflow-y-auto'),
    hasResponsiveDesktopWidth:
      tokens.includes('md:w-96') && (tokens.includes('w-auto') || tokens.includes('max-w-[95vw]')),
  };
}

// ============================================================================
// LOCAL PROJECT MANAGEMENT SYSTEM (INDEXEDDB SCHEMA & PURE HELPERS)
// ============================================================================

export interface ProjectVectorState<
  TWaypoint = unknown,
  TRoute = unknown,
  TArea = unknown,
  TKmlFeature = unknown
> {
  kmlFeatures: TKmlFeature[];
  customWaypoints: TWaypoint[];
  routes: TRoute[];
  areas: TArea[];
  mapLandmarksByMapId: Record<string, TWaypoint[]>;
}

export interface LandnavProjectSchema<
  TMapItem = unknown,
  TWaypoint = unknown,
  TRoute = unknown,
  TArea = unknown,
  TKmlFeature = unknown
> {
  id: string;
  name: string;
  timestamp: number;
  updatedAtIso: string;
  vectors: ProjectVectorState<TWaypoint, TRoute, TArea, TKmlFeature>;
  gcpCoordinates: RectifyGcpItem[];
  gcpByMapId: Record<string, RectifyGcpItem[]>;
  activeOnlineMap: TMapItem | null;
  activeRasterMap: TMapItem | null;
  rasterOpacity: number;
  currentDatum: 'WGS84' | 'DGN95';
  customMaps: TMapItem[];
  mapImageBlobs: Record<string, Blob>;
  sourceMapImageBlobs?: Record<string, Blob>;
}

export interface ProjectMetadataSummary {
  id: string;
  name: string;
  timestamp: number;
  updatedAtIso: string;
  totalVectorCount: number;
  waypointCount: number;
  routeCount: number;
  areaCount: number;
  kmlFeatureCount: number;
  gcpCount: number;
  blobCount: number;
  totalBlobBytes: number;
  hasActiveRasterMap: boolean;
  hasActiveOnlineMap: boolean;
}

/**
 * Collects deduplicated georeferencing GCP coordinates across the active raster map and custom maps.
 */
export function collectProjectGcpCoordinates(
  activeRasterMap: { id?: string; gcpPoints?: RectifyGcpItem[] } | null | undefined,
  customMaps: Array<{ id?: string; gcpPoints?: RectifyGcpItem[] }> = [],
  explicitGcpPoints: RectifyGcpItem[] = []
): {
  gcpCoordinates: RectifyGcpItem[];
  gcpByMapId: Record<string, RectifyGcpItem[]>;
} {
  const gcpByMapId: Record<string, RectifyGcpItem[]> = {};
  const allGcps: RectifyGcpItem[] = [];
  const seenKeys = new Set<string>();

  const appendPoints = (mapId: string | undefined, pts: RectifyGcpItem[] | undefined) => {
    if (!Array.isArray(pts) || pts.length === 0) return;
    const validPts = pts.filter(
      (p) =>
        p &&
        typeof p === 'object' &&
        Number.isFinite(p.pixelX) &&
        Number.isFinite(p.pixelY) &&
        Number.isFinite(p.utmEasting) &&
        Number.isFinite(p.utmNorthing)
    );
    if (validPts.length === 0) return;
    if (mapId) {
      gcpByMapId[mapId] = validPts.map((p) => ({ ...p }));
    }
    for (const pt of validPts) {
      const key = `${pt.id}:${pt.pixelX.toFixed(2)}:${pt.pixelY.toFixed(2)}:${pt.utmEasting.toFixed(2)}:${pt.utmNorthing.toFixed(2)}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allGcps.push({ ...pt });
      }
    }
  };

  if (activeRasterMap && Array.isArray(activeRasterMap.gcpPoints)) {
    appendPoints(activeRasterMap.id || 'active-raster', activeRasterMap.gcpPoints);
  }
  for (const m of customMaps) {
    if (m && Array.isArray(m.gcpPoints)) {
      appendPoints(m.id || 'custom-map', m.gcpPoints);
    }
  }
  if (Array.isArray(explicitGcpPoints) && explicitGcpPoints.length > 0) {
    appendPoints('explicit-gcp', explicitGcpPoints);
  }

  return { gcpCoordinates: allGcps, gcpByMapId };
}

/**
 * Builds a complete, validated LandnavProjectSchema object ready for IndexedDB persistence.
 */
export function buildLandnavProjectRecord<
  TMapItem extends { id?: string; gcpPoints?: RectifyGcpItem[] } = { id?: string; gcpPoints?: RectifyGcpItem[] },
  TWaypoint = unknown,
  TRoute = unknown,
  TArea = unknown,
  TKmlFeature = unknown
>(params: {
  id?: string;
  name: string;
  timestamp?: number;
  vectors: Partial<ProjectVectorState<TWaypoint, TRoute, TArea, TKmlFeature>>;
  gcpCoordinates?: RectifyGcpItem[];
  activeOnlineMap?: TMapItem | null;
  activeRasterMap?: TMapItem | null;
  rasterOpacity?: number;
  currentDatum?: 'WGS84' | 'DGN95';
  customMaps?: TMapItem[];
  mapImageBlobs?: Record<string, Blob>;
  sourceMapImageBlobs?: Record<string, Blob>;
}): LandnavProjectSchema<TMapItem, TWaypoint, TRoute, TArea, TKmlFeature> {
  const now =
    typeof params.timestamp === 'number' && Number.isFinite(params.timestamp)
      ? params.timestamp
      : Date.now();
  const cleanName =
    typeof params.name === 'string' && params.name.trim().length > 0
      ? params.name.trim()
      : `Proyek Navigasi ${new Date(now).toLocaleDateString('id-ID')}`;
  const cleanId =
    typeof params.id === 'string' && params.id.trim().length > 0
      ? params.id.trim()
      : `proj-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const customMaps = Array.isArray(params.customMaps) ? params.customMaps : [];
  const { gcpCoordinates, gcpByMapId } = collectProjectGcpCoordinates(
    params.activeRasterMap,
    customMaps,
    params.gcpCoordinates
  );

  return {
    id: cleanId,
    name: cleanName,
    timestamp: now,
    updatedAtIso: new Date(now).toISOString(),
    vectors: {
      kmlFeatures: Array.isArray(params.vectors?.kmlFeatures) ? params.vectors.kmlFeatures : [],
      customWaypoints: Array.isArray(params.vectors?.customWaypoints)
        ? params.vectors.customWaypoints
        : [],
      routes: Array.isArray(params.vectors?.routes) ? params.vectors.routes : [],
      areas: Array.isArray(params.vectors?.areas) ? params.vectors.areas : [],
      mapLandmarksByMapId:
        params.vectors?.mapLandmarksByMapId &&
        typeof params.vectors.mapLandmarksByMapId === 'object'
          ? params.vectors.mapLandmarksByMapId
          : {},
    },
    gcpCoordinates,
    gcpByMapId,
    activeOnlineMap: params.activeOnlineMap ?? null,
    activeRasterMap: params.activeRasterMap ?? null,
    rasterOpacity: clampRasterOpacity(params.rasterOpacity ?? 1.0),
    currentDatum: params.currentDatum === 'DGN95' ? 'DGN95' : 'WGS84',
    customMaps,
    mapImageBlobs:
      params.mapImageBlobs && typeof params.mapImageBlobs === 'object'
        ? params.mapImageBlobs
        : {},
    sourceMapImageBlobs:
      params.sourceMapImageBlobs && typeof params.sourceMapImageBlobs === 'object'
        ? params.sourceMapImageBlobs
        : {},
  };
}

/**
 * Validates whether an unknown object conforms to LandnavProjectSchema.
 */
export function validateLandnavProjectRecord(candidate: unknown): {
  valid: boolean;
  reason?: string;
} {
  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, reason: 'not_an_object' };
  }
  const obj = candidate as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) {
    return { valid: false, reason: 'missing_project_id' };
  }
  if (typeof obj.name !== 'string' || obj.name.trim().length === 0) {
    return { valid: false, reason: 'missing_project_name' };
  }
  if (typeof obj.timestamp !== 'number' || !Number.isFinite(obj.timestamp) || obj.timestamp <= 0) {
    return { valid: false, reason: 'invalid_timestamp' };
  }
  if (!obj.vectors || typeof obj.vectors !== 'object') {
    return { valid: false, reason: 'missing_vectors' };
  }
  if (!Array.isArray(obj.gcpCoordinates)) {
    return { valid: false, reason: 'missing_gcp_coordinates' };
  }
  if (!obj.mapImageBlobs || typeof obj.mapImageBlobs !== 'object') {
    return { valid: false, reason: 'missing_map_image_blobs' };
  }
  return { valid: true };
}

/**
 * Computes a summary of a project record for display in the Project Manager list.
 */
export function summarizeLandnavProject(
  project: LandnavProjectSchema
): ProjectMetadataSummary {
  const waypointCount = Array.isArray(project.vectors?.customWaypoints)
    ? project.vectors.customWaypoints.length
    : 0;
  const routeCount = Array.isArray(project.vectors?.routes)
    ? project.vectors.routes.length
    : 0;
  const areaCount = Array.isArray(project.vectors?.areas)
    ? project.vectors.areas.length
    : 0;
  const kmlFeatureCount = Array.isArray(project.vectors?.kmlFeatures)
    ? project.vectors.kmlFeatures.length
    : 0;
  const gcpCount = Array.isArray(project.gcpCoordinates)
    ? project.gcpCoordinates.length
    : 0;

  const blobs = project.mapImageBlobs ? Object.values(project.mapImageBlobs) : [];
  const sourceBlobs = project.sourceMapImageBlobs
    ? Object.values(project.sourceMapImageBlobs)
    : [];
  const allBlobs = [...blobs, ...sourceBlobs].filter(
    (b): b is Blob => Boolean(b && typeof (b as Blob).size === 'number')
  );
  const totalBlobBytes = allBlobs.reduce((acc, b) => acc + (b.size || 0), 0);

  return {
    id: project.id,
    name: project.name,
    timestamp: project.timestamp,
    updatedAtIso: project.updatedAtIso,
    totalVectorCount: waypointCount + routeCount + areaCount + kmlFeatureCount,
    waypointCount,
    routeCount,
    areaCount,
    kmlFeatureCount,
    gcpCount,
    blobCount: Object.keys(project.mapImageBlobs || {}).length,
    totalBlobBytes,
    hasActiveRasterMap: Boolean(project.activeRasterMap),
    hasActiveOnlineMap: Boolean(project.activeOnlineMap),
  };
}

/**
 * Computes the clean canvas state when the user clicks "New Project".
 */
export function computeNewProjectBlankState<
  TMapItem = unknown,
  TWaypoint = unknown,
  TRoute = unknown,
  TArea = unknown,
  TKmlFeature = unknown
>(): {
  activeProjectId: null;
  activeProjectName: string;
  activeOnlineMap: TMapItem | null;
  activeRasterMap: TMapItem | null;
  rasterOpacity: number;
  vectors: ProjectVectorState<TWaypoint, TRoute, TArea, TKmlFeature>;
  gcpCoordinates: RectifyGcpItem[];
  isMapLoaded: boolean;
} {
  return {
    activeProjectId: null,
    activeProjectName: '',
    activeOnlineMap: null,
    activeRasterMap: null,
    rasterOpacity: 1.0,
    vectors: {
      kmlFeatures: [],
      customWaypoints: [],
      routes: [],
      areas: [],
      mapLandmarksByMapId: {},
    },
    gcpCoordinates: [],
    isMapLoaded: false,
  };
}

/**
 * Parses a manual waypoint elevation input (from a form field or inline table input).
 * Returns `null` when empty, whitespace-only, null, or undefined (never defaults to a magic number).
 * Returns a rounded finite number when valid numeric text or number is provided.
 */
export function parseManualElevationInput(
  raw: string | number | null | undefined
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : null;
  }
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

/**
 * Queries free Digital Elevation Model (DEM) APIs (Open-Elevation, Open-Meteo DEM, OpenTopoData SRTM)
 * to automatically fetch the real-world terrain altitude (in meters above sea level) for a clicked Lat/Lon coordinate.
 * If offline or no elevation data is returned, safely returns `null` (never a hardcoded magic number).
 */
export async function fetchDemElevationMeters(
  lat: number,
  lon: number,
  options?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  }
): Promise<number | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return null;
  }

  // Always check local offline-capable AWS Terrarium DEM cache / reader first when no custom test fetchImpl is injected
  if (!options?.fetchImpl) {
    try {
      const terrariumElev = await getElevationAt(lat, lon);
      if (terrariumElev !== null && Number.isFinite(terrariumElev)) {
        return Math.round(terrariumElev);
      }
    } catch {
      // Fall back cleanly
    }
  }

  const fetchFn = options?.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchFn) return null;

  const timeoutMs = options?.timeoutMs ?? 3500;
  const latFixed = lat.toFixed(6);
  const lonFixed = lon.toFixed(6);

  const endpoints = [
    {
      url: `https://api.open-meteo.com/v1/elevation?latitude=${latFixed}&longitude=${lonFixed}`,
      extract: (data: any): number | null => {
        const raw = Array.isArray(data?.elevation) ? data.elevation[0] : data?.elevation;
        return typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : null;
      },
    },
    {
      url: `https://api.open-elevation.com/api/v1/lookup?locations=${latFixed},${lonFixed}`,
      extract: (data: any): number | null => {
        const val = data?.results?.[0]?.elevation;
        return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : null;
      },
    },
    {
      url: `https://api.opentopodata.org/v1/srtm90m?locations=${latFixed},${lonFixed}`,
      extract: (data: any): number | null => {
        const val = data?.results?.[0]?.elevation;
        return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : null;
      },
    },
  ];

  for (const endpoint of endpoints) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetchFn(
        endpoint.url,
        controller ? { signal: controller.signal } : undefined
      );
      if (timer) clearTimeout(timer);
      if (!response || !response.ok) continue;
      const json = await response.json();
      const elevation = endpoint.extract(json);
      if (elevation !== null && Number.isFinite(elevation)) {
        return elevation;
      }
    } catch {
      if (timer) clearTimeout(timer);
      // Try next DEM provider fallback or return null when offline
    }
  }

  return null;
}

export const PERMANENT_ONLINE_MAP_IDS = [
  'opentopomap-online-live',
  'esri-world-imagery-online',
] as const;

/**
 * Determines whether a map item in the catalog can be deleted.
 * - Raster / Overlay maps (built-in raster GeoPDFs and user-added GeoPDF, GeoTIFF, and Georeferenced result maps) ARE deletable (`true`).
 * - Online / Basemap maps (`isOnlineTopo: true`, OpenTopoMap Online Live, and Esri World Imagery Satellite) are PERMANENT (`false`).
 */
export function isDeletableCatalogMap(
  mapItem:
    | {
        id?: string;
        isOnlineTopo?: boolean;
        onlineTileProvider?: string;
      }
    | null
    | undefined
): boolean {
  if (!mapItem || typeof mapItem.id !== 'string' || !mapItem.id.trim()) {
    return false;
  }
  const cleanId = mapItem.id.trim();
  if ((PERMANENT_ONLINE_MAP_IDS as readonly string[]).includes(cleanId)) {
    return false;
  }
  if (mapItem.isOnlineTopo === true) {
    return false;
  }
  return true;
}

export interface CatalogDeleteResult<TMapItem> {
  deleted: boolean;
  deletedMap: TMapItem | null;
  wasBuiltin: boolean;
  nextCustomMaps: TMapItem[];
  nextDeletedBuiltinIds: string[];
  nextAllMaps: TMapItem[];
  nextActiveOnlineMap: TMapItem | null;
  nextActiveRasterMap: TMapItem | null;
  nextSelectedDetailMap: TMapItem | null;
  isMapStillLoaded: boolean;
  blobUrlsToRevoke: string[];
}

/**
 * Merges built-in maps and custom maps while filtering out any deleted built-in raster maps or deleted custom map IDs.
 * Permanent online basemaps (`isOnlineTopo: true` / OpenTopoMap / Esri World Imagery) are never filtered out.
 */
export function mergeCatalogMapsWithDeletions<
  TMapItem extends { id: string; isOnlineTopo?: boolean; onlineTileProvider?: string }
>(params: {
  builtinMaps: TMapItem[];
  customMaps: TMapItem[];
  deletedBuiltinIds?: Iterable<string>;
  deletedCustomIds?: Iterable<string>;
}): TMapItem[] {
  const deletedBuiltins = new Set<string>(params.deletedBuiltinIds || []);
  const deletedCustoms = new Set<string>(params.deletedCustomIds || []);

  const validCustoms = (params.customMaps || []).filter(
    (m) => m && typeof m.id === 'string' && (!deletedCustoms.has(m.id) || !isDeletableCatalogMap(m))
  );
  const customById = new Map<string, TMapItem>();
  for (const m of validCustoms) {
    customById.set(m.id, m);
  }

  const builtinIds = new Set<string>();
  const mergedBuiltins: TMapItem[] = [];
  for (const b of params.builtinMaps || []) {
    if (!b || typeof b.id !== 'string') continue;
    builtinIds.add(b.id);
    if (deletedBuiltins.has(b.id) && isDeletableCatalogMap(b)) continue;
    mergedBuiltins.push(customById.get(b.id) || b);
  }

  const strictlyCustom = validCustoms.filter((m) => !builtinIds.has(m.id));
  return [...mergedBuiltins, ...strictlyCustom];
}

/**
 * Pure state transition helper for deleting a map item from the Map Management & Catalog.
 * - Only allows deleting raster/overlay maps and user-added GeoPDF/GeoTIFF/Georeferenced maps (`isDeletableCatalogMap === true`).
 * - Permanent online basemaps (`OpenTopoMap Online (Live)` and `Esri World Imagery (Peta Satelit)`) cannot be deleted.
 * - Works without window.confirm() (which is blocked in sandboxed iframes).
 * - Cleanly clears activeRasterMap and selectedDetailMap if the deleted raster map was active.
 */
export function computeCatalogAfterDeleteMap<
  TMapItem extends {
    id: string;
    isCustom?: boolean;
    isOnlineTopo?: boolean;
    onlineTileProvider?: string;
    imageSrc?: string;
    thumbnailSrc?: string;
    sourceImageSrc?: string;
  }
>(params: {
  mapIdToDelete: string;
  builtinMaps: TMapItem[];
  customMaps: TMapItem[];
  deletedBuiltinIds?: Iterable<string>;
  activeOnlineMap?: TMapItem | null;
  activeRasterMap?: TMapItem | null;
  selectedDetailMap?: TMapItem | null;
}): CatalogDeleteResult<TMapItem> {
  const cleanId = typeof params.mapIdToDelete === 'string' ? params.mapIdToDelete.trim() : '';
  const deletedBuiltinsSet = new Set<string>(params.deletedBuiltinIds || []);
  const safeCustomMaps = Array.isArray(params.customMaps) ? params.customMaps : [];
  const safeBuiltinMaps = Array.isArray(params.builtinMaps) ? params.builtinMaps : [];

  const targetCustom = cleanId ? safeCustomMaps.find((m) => m && m.id === cleanId) || null : null;
  const targetBuiltin = cleanId ? safeBuiltinMaps.find((b) => b && b.id === cleanId) || null : null;
  const candidateMap = targetCustom || targetBuiltin;

  // Reject deletion if cleanId is empty or if target map is a permanent online basemap
  if (!cleanId || !candidateMap || !isDeletableCatalogMap(candidateMap)) {
    const nextAllMaps = mergeCatalogMapsWithDeletions({
      builtinMaps: safeBuiltinMaps,
      customMaps: safeCustomMaps,
      deletedBuiltinIds: deletedBuiltinsSet,
    });
    const nextOnline = params.activeOnlineMap ?? null;
    const nextRaster = params.activeRasterMap ?? null;
    return {
      deleted: false,
      deletedMap: null,
      wasBuiltin: false,
      nextCustomMaps: [...safeCustomMaps],
      nextDeletedBuiltinIds: Array.from(deletedBuiltinsSet),
      nextAllMaps,
      nextActiveOnlineMap: nextOnline,
      nextActiveRasterMap: nextRaster,
      nextSelectedDetailMap: params.selectedDetailMap ?? null,
      isMapStillLoaded: Boolean(nextOnline || nextRaster),
      blobUrlsToRevoke: [],
    };
  }

  const deletedMap = candidateMap;
  const wasBuiltin = Boolean(targetBuiltin);

  const blobUrlsToRevoke: string[] = [];
  if (targetCustom) {
    for (const src of [
      targetCustom.imageSrc,
      targetCustom.thumbnailSrc,
      targetCustom.sourceImageSrc,
    ]) {
      if (
        typeof src === 'string' &&
        src.trim().toLowerCase().startsWith('blob:') &&
        !blobUrlsToRevoke.includes(src.trim())
      ) {
        blobUrlsToRevoke.push(src.trim());
      }
    }
  }

  const nextCustomMaps = safeCustomMaps.filter((m) => m && m.id !== cleanId);
  if (wasBuiltin) {
    deletedBuiltinsSet.add(cleanId);
  }
  const nextDeletedBuiltinIds = Array.from(deletedBuiltinsSet);

  const nextAllMaps = mergeCatalogMapsWithDeletions({
    builtinMaps: safeBuiltinMaps,
    customMaps: nextCustomMaps,
    deletedBuiltinIds: deletedBuiltinsSet,
  });

  const nextActiveOnlineMap =
    params.activeOnlineMap && params.activeOnlineMap.id === cleanId
      ? null
      : params.activeOnlineMap ?? null;

  const nextActiveRasterMap =
    params.activeRasterMap && params.activeRasterMap.id === cleanId
      ? null
      : params.activeRasterMap ?? null;

  const nextSelectedDetailMap =
    params.selectedDetailMap && params.selectedDetailMap.id === cleanId
      ? null
      : params.selectedDetailMap ?? null;

  return {
    deleted: Boolean(deletedMap),
    deletedMap,
    wasBuiltin,
    nextCustomMaps,
    nextDeletedBuiltinIds,
    nextAllMaps,
    nextActiveOnlineMap,
    nextActiveRasterMap,
    nextSelectedDetailMap,
    isMapStillLoaded: Boolean(nextActiveOnlineMap || nextActiveRasterMap),
    blobUrlsToRevoke,
  };
}

export const LANDNAV_DISCLAIMER_STORAGE_KEY = 'landnav_disclaimer_accepted';

export interface StartupDisclaimerBulletItem {
  lead: string;
  body: string;
  fullText: string;
}

export interface StartupDisclaimerContentSpec {
  storageKey: string;
  backdropClassName: string;
  title: string;
  bullets: StartupDisclaimerBulletItem[];
  footerText: string;
  buttonText: string;
}

export const STARTUP_DISCLAIMER_CONTENT: StartupDisclaimerContentSpec = {
  storageKey: LANDNAV_DISCLAIMER_STORAGE_KEY,
  backdropClassName: 'fixed inset-0 z-50 bg-black/85',
  title: '🚨 CATATAN PENTING SEBELUM MULAI 🚨',
  bullets: [
    {
      lead: 'Data Gampang Hilang:',
      body: 'Aplikasi ini nyimpen proyekmu murni di memori browser. Kalau kamu iseng bersihin cache/history, atau memori HP kepenuhan dan dibersihin otomatis sama sistem, semua editan petamu bakal lenyap permanen.',
      fullText:
        'Data Gampang Hilang: Aplikasi ini nyimpen proyekmu murni di memori browser. Kalau kamu iseng bersihin cache/history, atau memori HP kepenuhan dan dibersihin otomatis sama sistem, semua editan petamu bakal lenyap permanen.',
    },
    {
      lead: 'Bikin HP Ngos-ngosan:',
      body: 'Buka file GeoTIFF raksasa atau nyetak peta resolusi tajam (150-300 DPI) itu nyedot RAM banget. Kalau maksain pakai HP, browser rawan crash. Mending pakai PC/Laptop aja buat kalibrasi dan ekspor peta.',
      fullText:
        'Bikin HP Ngos-ngosan: Buka file GeoTIFF raksasa atau nyetak peta resolusi tajam (150-300 DPI) itu nyedot RAM banget. Kalau maksain pakai HP, browser rawan crash. Mending pakai PC/Laptop aja buat kalibrasi dan ekspor peta.',
    },
    {
      lead: 'Akurasi di Tanganmu:',
      body: 'Mesin kalibrasinya cukup sensitif. Salah nitik koordinat (GCP) dikit aja, petamu bakal mleyot dan skala romer di hasil cetaknya jadi ngaco. Harus ekstra teliti waktu ngepasin titik referensi.',
      fullText:
        'Akurasi di Tanganmu: Mesin kalibrasinya cukup sensitif. Salah nitik koordinat (GCP) dikit aja, petamu bakal mleyot dan skala romer di hasil cetaknya jadi ngaco. Harus ekstra teliti waktu ngepasin titik referensi.',
    },
    {
      lead: 'Cuma Buat Persiapan:',
      body: 'Ini cuma workspace digital buat siap-siap, bukan pengganti instrumen lapangan. Peta fisik hasil cetakan sama kompas bidik tetep jadi senjata mutlak yang wajib kamu bawa masuk ke hutan.',
      fullText:
        'Cuma Buat Persiapan: Ini cuma workspace digital buat siap-siap, bukan pengganti instrumen lapangan. Peta fisik hasil cetakan sama kompas bidik tetep jadi senjata mutlak yang wajib kamu bawa masuk ke hutan.',
    },
  ],
  footerText:
    'Dengan ngeklik tombol di bawah, berarti kamu udah paham risiko teknisnya dan setuju buat nggak nyalahin pembuat aplikasi kalau datamu hilang atau nyasar pas navigasi.',
  buttonText: 'Oke, Saya Paham!',
};

/**
 * Pure helper to determine whether the one-time startup disclaimer modal should be shown
 * based on the current value of `localStorage.getItem('landnav_disclaimer_accepted')`.
 */
export function shouldShowStartupDisclaimer(
  storedValue: string | null | undefined
): boolean {
  if (storedValue === null || storedValue === undefined) {
    return true;
  }
  return storedValue.trim() === '';
}

export interface HeaderMobileToolbarSpec {
  scrollableToolsClassName: string;
  pinnedPrintContainerClassName: string;
  pinnedPrintButtonClassName: string;
  scrollableToolIds: string[];
  pinnedRightToolId: string;
  hasOverflowXAuto: boolean;
  hasWhitespaceNowrap: boolean;
  hasHideScrollbar: boolean;
  hasFlex1: boolean;
  hasPinnedFlexShrink0: boolean;
}

/**
 * Pure layout specification for the top navigation toolbar on mobile and desktop screens:
 * 1. Secondary map tools are wrapped in a horizontal scrollable container (`flex overflow-x-auto whitespace-nowrap hide-scrollbar flex-1`).
 * 2. The high-priority "Print" (`Cetak Peta`) button is extracted from the scrollable list and pinned on the right side (`flex-shrink-0`).
 */
export function computeHeaderMobileToolbarSpec(
  isPrintModeActive: boolean = false
): HeaderMobileToolbarSpec {
  const scrollableToolsClassName =
    'flex overflow-x-auto whitespace-nowrap hide-scrollbar flex-1 items-center gap-1 sm:gap-1.5 min-w-0 md:justify-end px-0.5';
  const pinnedPrintContainerClassName = 'flex-shrink-0 shrink-0 flex items-center pl-0.5';
  const pinnedPrintButtonClassName = `flex-shrink-0 shrink-0 px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all shadow-2xs whitespace-nowrap cursor-pointer ${
    isPrintModeActive
      ? 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-400 shadow-amber-900/30'
      : 'bg-amber-500 hover:bg-amber-600 border-amber-600 text-white'
  }`;

  const scrollableToolIds = [
    'header-data-gpx-kml-btn',
    'header-tab-protractor',
    'header-tab-layers',
    'header-offline-manager-btn',
    'header-projects-btn',
    'header-tab-more',
  ];
  const pinnedRightToolId = 'header-tab-print';

  return {
    scrollableToolsClassName,
    pinnedPrintContainerClassName,
    pinnedPrintButtonClassName,
    scrollableToolIds,
    pinnedRightToolId,
    hasOverflowXAuto: scrollableToolsClassName.includes('overflow-x-auto'),
    hasWhitespaceNowrap: scrollableToolsClassName.includes('whitespace-nowrap'),
    hasHideScrollbar: scrollableToolsClassName.includes('hide-scrollbar'),
    hasFlex1: scrollableToolsClassName.includes('flex-1'),
    hasPinnedFlexShrink0:
      pinnedPrintContainerClassName.includes('flex-shrink-0') &&
      pinnedPrintButtonClassName.includes('flex-shrink-0'),
  };
}

// ============================================================================
// UNIVERSAL SEARCH: PLACE NAMES (NOMINATIM), 5 GLOBAL WGS84 COORDINATE FORMATS
// (DD, DMS, DDM, MGRS/USNG, AND UTM)
// ============================================================================

export type UniversalSearchInputType =
  | 'utm'
  | 'mgrs'
  | 'geographic_dd'
  | 'geographic_dms'
  | 'geographic_ddm'
  | 'place_name';

export interface UniversalSearchParsedCoordinate {
  inputType: 'utm' | 'mgrs' | 'geographic_dd' | 'geographic_dms' | 'geographic_ddm';
  lat: number;
  lon: number;
  utmEasting: number;
  utmNorthing: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  utmBandLetter?: string;
  mgrsString?: string;
  displayLabel: string;
  subtitle: string;
  rawQuery: string;
}

export interface NominatimSearchResultItem {
  place_id: number | string;
  display_name: string;
  lat: number;
  lon: number;
  type?: string;
  class?: string;
  utmEasting: number;
  utmNorthing: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
}

export interface UniversalSearchDestinationTarget {
  id: string;
  label: string;
  subtitle: string;
  sourceType: 'utm' | 'mgrs' | 'geographic_dd' | 'geographic_dms' | 'geographic_ddm' | 'nominatim';
  lat: number;
  lon: number;
  utmEasting: number;
  utmNorthing: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  zoom: number;
  createdAt: number;
}

export const UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM = 15;

export const MGRS_LAT_BANDS = 'CDEFGHJKLMNPQRSTUVWX';
export const MGRS_ROW_LETTERS = 'ABCDEFGHJKLMNPQRSTUV';
export const MGRS_COL_ALL_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Returns the standard UTM / MGRS latitude band letter ('C'..'X', omitting 'I' and 'O')
 * for a given latitude in degrees (-80°..+84°).
 */
export function getUtmLatitudeBandLetter(lat: number): string {
  if (!Number.isFinite(lat)) return 'N';
  const clamped = Math.max(-80, Math.min(84, lat));
  if (clamped >= 72) return 'X';
  const idx = Math.max(0, Math.min(18, Math.floor((clamped + 80) / 8)));
  return MGRS_LAT_BANDS[idx] || (clamped < 0 ? 'M' : 'N');
}

/**
 * Computes global UTM zone (1–60) including Norway (32V) and Svalbard (31X–37X) exceptions.
 */
export function computeWgs84UtmZone(lat: number, lon: number): number {
  const normLon = ((lon + 180) % 360 + 360) % 360 - 180;
  let zone = Math.floor((normLon + 180) / 6) + 1;
  zone = Math.max(1, Math.min(60, zone));

  if (lat >= 56.0 && lat < 64.0 && normLon >= 3.0 && normLon < 12.0) {
    zone = 32;
  }
  if (lat >= 72.0 && lat < 84.0) {
    if (normLon >= 0.0 && normLon < 9.0) zone = 31;
    else if (normLon >= 9.0 && normLon < 21.0) zone = 33;
    else if (normLon >= 21.0 && normLon < 33.0) zone = 35;
    else if (normLon >= 33.0 && normLon < 42.0) zone = 37;
  }
  return zone;
}

/**
 * Formats a single latitude or longitude coordinate in Avenza-style Degrees Minutes Seconds (DMS):
 * e.g. `7°32'15.8" S` or `112°52'49.2" E`
 */
export function formatAvenzaDMS(coord: number, isLat: boolean): string {
  if (!Number.isFinite(coord)) return '-';
  const dir = isLat ? (coord >= 0 ? 'N' : 'S') : coord >= 0 ? 'E' : 'W';
  const abs = Math.abs(coord);
  let deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = Math.round((minFloat - min) * 60 * 10) / 10;
  if (sec >= 60) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  return `${deg}°${min}'${sec.toFixed(1)}" ${dir}`;
}

/**
 * Formats a single latitude or longitude coordinate in Degrees Decimal Minutes (DDM):
 * e.g. `7°32.263' S` or `112°52.821' E`
 */
export function formatDDM(coord: number, isLat: boolean): string {
  if (!Number.isFinite(coord)) return '-';
  const dir = isLat ? (coord >= 0 ? 'N' : 'S') : coord >= 0 ? 'E' : 'W';
  const abs = Math.abs(coord);
  let deg = Math.floor(abs);
  let min = Math.round((abs - deg) * 60 * 1000) / 1000;
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  return `${deg}°${min.toFixed(3)}' ${dir}`;
}

/**
 * Converts a WGS84 `(lat, lon)` coordinate into an MGRS / USNG string:
 * e.g. `49M FM 93142 66248` or `49M GM 07452 66248`
 */
export function latLonToMgrs(
  lat: number,
  lon: number,
  precision: 1 | 2 | 3 | 4 | 5 = 5
): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '-';
  const clampedLat = Math.max(-90, Math.min(90, lat));
  const normLon = ((lon + 180) % 360 + 360) % 360 - 180;

  if (clampedLat < -80 || clampedLat > 84) {
    const poleLabel = clampedLat > 84 ? 'POLAR-N' : 'POLAR-S';
    return `${poleLabel} ${clampedLat.toFixed(5)}°, ${normLon.toFixed(5)}°`;
  }

  const zone = computeWgs84UtmZone(clampedLat, normLon);
  const bandLetter = getUtmLatitudeBandLetter(clampedLat);
  const isSouth = clampedLat < 0;
  const [easting, northing] = latLonToUtm(clampedLat, normLon, zone, isSouth, 'WGS84');

  if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
    return `${clampedLat.toFixed(5)}, ${normLon.toFixed(5)}`;
  }

  const eMeters = Math.max(100000, Math.min(899999, Math.round(easting)));
  const nMeters = Math.max(0, Math.min(9999999, Math.round(northing)));

  const colSet =
    zone % 3 === 1 ? 'ABCDEFGH' : zone % 3 === 2 ? 'JKLMNPQR' : 'STUVWXYZ';
  const colIdx = Math.max(1, Math.min(8, Math.floor(eMeters / 100000))) - 1;
  const colLetter = colSet[colIdx] || 'A';

  const rowOffset = zone % 2 === 0 ? 5 : 0;
  const rowIdx = ((Math.floor(nMeters / 100000) + rowOffset) % 20 + 20) % 20;
  const rowLetter = MGRS_ROW_LETTERS[rowIdx] || 'A';

  const divisor = Math.pow(10, 5 - precision);
  const eRemainder = Math.floor((eMeters % 100000) / divisor);
  const nRemainder = Math.floor((nMeters % 100000) / divisor);

  const eStr = String(eRemainder).padStart(precision, '0');
  const nStr = String(nRemainder).padStart(precision, '0');

  return `${zone}${bandLetter} ${colLetter}${rowLetter} ${eStr} ${nStr}`;
}

/**
 * Inverse MGRS / USNG parser: converts an MGRS string (e.g. `"49M FM 93142 66248"`)
 * back to WGS84 `{ lat, lon, utmZone, hemisphere, utmBandLetter, gridSquare, utmEasting, utmNorthing }`.
 */
export function mgrsToLatLon(
  mgrsQuery: string,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): {
  lat: number;
  lon: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  utmBandLetter: string;
  gridSquare: string;
  utmEasting: number;
  utmNorthing: number;
  normalizedMgrs: string;
} | null {
  if (!mgrsQuery || !mgrsQuery.trim()) return null;
  const cleaned = mgrsQuery.trim();

  const mgrsRegex =
    /^(?:MGRS\s*|USNG\s*)?(\d{1,2})\s*([C-HJ-NP-X])\s*([A-HJ-NP-Z])([A-HJ-NP-V])(?:\s+(\d{1,5})\s+(\d{1,5})|\s*(\d{2}|\d{4}|\d{6}|\d{8}|\d{10}))$/i;
  const match = cleaned.match(mgrsRegex);
  if (!match) return null;

  const zone = parseInt(match[1], 10);
  if (!Number.isFinite(zone) || zone < 1 || zone > 60) return null;

  const bandLetter = match[2].toUpperCase();
  const colLetter = match[3].toUpperCase();
  const rowLetter = match[4].toUpperCase();

  let eStr = '';
  let nStr = '';
  if (match[5] && match[6]) {
    if (match[5].length !== match[6].length) return null;
    eStr = match[5];
    nStr = match[6];
  } else if (match[7]) {
    const half = match[7].length / 2;
    eStr = match[7].slice(0, half);
    nStr = match[7].slice(half);
  } else {
    return null;
  }

  const precision = eStr.length;
  if (precision < 1 || precision > 5) return null;

  const scale = Math.pow(10, 5 - precision);
  const eWithin = parseInt(eStr, 10) * scale;
  const nWithin = parseInt(nStr, 10) * scale;
  if (!Number.isFinite(eWithin) || !Number.isFinite(nWithin)) return null;

  const colSet =
    zone % 3 === 1 ? 'ABCDEFGH' : zone % 3 === 2 ? 'JKLMNPQR' : 'STUVWXYZ';
  const setIdx = colSet.indexOf(colLetter);
  const allIdx = MGRS_COL_ALL_LETTERS.indexOf(colLetter);
  if (allIdx < 0) return null;
  const col100k = ((setIdx >= 0 ? setIdx : allIdx % 8) + 1) * 100000;
  const easting = col100k + eWithin;

  const rowIdx = MGRS_ROW_LETTERS.indexOf(rowLetter);
  if (rowIdx < 0) return null;
  const rowOffset = zone % 2 === 0 ? 5 : 0;
  const baseRow = ((rowIdx - rowOffset) % 20 + 20) % 20;
  const n100kBase = baseRow * 100000;

  const bandIdx = MGRS_LAT_BANDS.indexOf(bandLetter);
  if (bandIdx < 0) return null;
  const hemisphere: 'N' | 'S' = bandIdx < 10 ? 'S' : 'N';
  const minBandLat = -80 + bandIdx * 8;
  const maxBandLat = bandIdx === 19 ? 84 : minBandLat + 8;
  const midBandLat = (minBandLat + maxBandLat) / 2;
  const centralMeridian = (zone - 1) * 6 - 180 + 3;
  const [, approxMidNorthing] = latLonToUtm(
    midBandLat,
    centralMeridian,
    zone,
    hemisphere === 'S',
    datum
  );

  let bestNorthing = n100kBase + nWithin;
  let bestDelta = Infinity;
  for (let k = 0; k <= 5; k++) {
    const candidateN = k * 2000000 + n100kBase + nWithin;
    if (candidateN < 0 || candidateN > 10000000) continue;
    const delta = Math.abs(candidateN - approxMidNorthing);
    if (delta < bestDelta) {
      bestDelta = delta;
      bestNorthing = candidateN;
    }
  }

  const { lat, lon } = utmToLatLon(
    easting,
    bestNorthing,
    zone,
    hemisphere === 'S',
    datum
  );

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return null;
  }

  const e5 = String(Math.round(eWithin)).padStart(5, '0');
  const n5 = String(Math.round(nWithin)).padStart(5, '0');

  return {
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    utmZone: zone,
    hemisphere,
    utmBandLetter: bandLetter,
    gridSquare: `${colLetter}${rowLetter}`,
    utmEasting: Math.round(easting),
    utmNorthing: Math.round(bestNorthing),
    normalizedMgrs: `${zone}${bandLetter} ${colLetter}${rowLetter} ${e5} ${n5}`,
  };
}

/**
 * Parses an MGRS / USNG search query string (e.g. `"49M FM 93142 66248"`).
 */
export function parseMgrsCoordinateQuery(
  query: string,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): UniversalSearchParsedCoordinate | null {
  const parsed = mgrsToLatLon(query, datum);
  if (!parsed) return null;

  return {
    inputType: 'mgrs',
    lat: parsed.lat,
    lon: parsed.lon,
    utmEasting: parsed.utmEasting,
    utmNorthing: parsed.utmNorthing,
    utmZone: parsed.utmZone,
    hemisphere: parsed.hemisphere,
    utmBandLetter: parsed.utmBandLetter,
    mgrsString: parsed.normalizedMgrs,
    displayLabel: `MGRS ${parsed.normalizedMgrs}`,
    subtitle: `Lat/Lon: ${parsed.lat.toFixed(6)}, ${parsed.lon.toFixed(6)} • UTM ${parsed.utmZone}${parsed.utmBandLetter} ${parsed.utmEasting} E ${parsed.utmNorthing} N`,
    rawQuery: query.trim(),
  };
}

/**
 * Resolves UTM hemisphere ('N' | 'S') from a UTM zone band letter (C..X) or hemisphere indicator (N/S)
 * and the Northing coordinate.
 * - MGRS southern bands: C, D, E, F, G, H, J, K, L, M -> 'S'
 * - MGRS northern bands: N, P, Q, R, T, U, V, W, X -> 'N'
 * - Letter 'S': in standard hemisphere notation (e.g. "49S") and when Northing >= 5,000,000 -> 'S'
 */
export function resolveUtmHemisphereFromBand(
  bandOrHemisphere: string | undefined,
  northing: number,
  fallbackHemisphere: 'N' | 'S' = 'S'
): 'N' | 'S' {
  if (!bandOrHemisphere) {
    return northing >= 5000000 ? 'S' : fallbackHemisphere;
  }
  const upper = bandOrHemisphere.trim().toUpperCase();
  if ('CDEFGHJKLM'.includes(upper)) {
    return 'S';
  }
  if ('NPQRTUVWX'.includes(upper)) {
    return 'N';
  }
  if (upper === 'S') {
    return 'S';
  }
  return fallbackHemisphere;
}

/**
 * Detects and parses UTM coordinate inputs such as:
 * - "49M 707452 E 9166248 N"
 * - "49M 677452 9153313"
 * - "49S 677452 9153313"
 * - "49 M 677452 9153313"
 * - "Zone 49M 677452mE 9153313mN"
 * - "677452 9153313" (uses defaultZone/defaultHemisphere)
 */
export function parseUtmCoordinateQuery(
  query: string,
  defaultZone: number = 49,
  defaultHemisphere: 'N' | 'S' = 'S',
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): UniversalSearchParsedCoordinate | null {
  if (!query || !query.trim()) return null;
  const cleaned = query.trim();

  // Pattern 1: With explicit UTM zone (1..60) and optional band/hemisphere letter (C..X, N, S)
  // e.g. "49M 707452 E 9166248 N", "49M 677452 9153313", "49S 677452mE, 9153313mN"
  const utmWithZoneRegex =
    /^(?:UTM\s*|ZONE\s*|ZONA\s*)?(\d{1,2})\s*([C-HJ-NP-X]|N|S)?[\s,;:/|-]+(\d{5,7}(?:\.\d+)?)\s*(?:m?E|E)?[\s,;:/|-]+(\d{5,8}(?:\.\d+)?)\s*(?:m?N|N)?$/i;
  const matchZone = cleaned.match(utmWithZoneRegex);

  let zone = defaultZone;
  let bandLetter: string | undefined;
  let easting = NaN;
  let northing = NaN;

  if (matchZone) {
    zone = parseInt(matchZone[1], 10);
    bandLetter = matchZone[2]?.toUpperCase();
    easting = parseFloat(matchZone[3]);
    northing = parseFloat(matchZone[4]);
  } else {
    // Pattern 2: Bare Easting & Northing (6-digit Easting 100000..900000 and 6-7 digit Northing)
    // e.g. "677452 9153313" or "677452mE 9153313mN"
    const bareUtmRegex =
      /^(\d{6}(?:\.\d+)?)\s*(?:m?E|E)?[\s,;:/|-]+(\d{6,7}(?:\.\d+)?)\s*(?:m?N|N)?$/i;
    const matchBare = cleaned.match(bareUtmRegex);
    if (matchBare) {
      easting = parseFloat(matchBare[1]);
      northing = parseFloat(matchBare[2]);
    }
  }

  if (
    !Number.isFinite(zone) ||
    zone < 1 ||
    zone > 60 ||
    !Number.isFinite(easting) ||
    !Number.isFinite(northing) ||
    easting < 100000 ||
    easting > 900000 ||
    northing < 0 ||
    northing > 10000000
  ) {
    return null;
  }

  const hemisphere = resolveUtmHemisphereFromBand(bandLetter, northing, defaultHemisphere);
  const { lat, lon } = utmToLatLon(
    easting,
    northing,
    zone,
    hemisphere === 'S',
    datum
  );

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return null;
  }

  const resolvedBand = bandLetter || getUtmLatitudeBandLetter(lat);
  const zoneDisplay = `${zone}${resolvedBand}`;
  const eRound = Math.round(easting);
  const nRound = Math.round(northing);

  return {
    inputType: 'utm',
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    utmEasting: eRound,
    utmNorthing: nRound,
    utmZone: zone,
    hemisphere,
    utmBandLetter: resolvedBand,
    displayLabel: `UTM ${zoneDisplay} ${eRound} mE, ${nRound} mN`,
    subtitle: `Lat/Lon: ${lat.toFixed(6)}°, ${lon.toFixed(6)}° (${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)})`,
    rawQuery: cleaned,
  };
}

/**
 * Detects and parses Geographic Coordinates in any of:
 * 1. Decimal Degrees (DD): e.g. "-7.537712, 112.880345", "-7.5, 112.5", "7.5S, 112.5E"
 * 2. Degrees Minutes Seconds (DMS): e.g. '7°32\'15.8" S, 112°52\'49.2" E', '07°45\'08.6"S, 112°37\'34.7"E'
 * 3. Degrees Decimal Minutes (DDM): e.g. "7°32.263' S, 112°52.821' E"
 */
export function parseGeographicCoordinateQuery(
  query: string,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): UniversalSearchParsedCoordinate | null {
  if (!query || !query.trim()) return null;
  const cleaned = query.trim();

  // 1. Check DMS (DD°MM'SS") or DDM (DD°MM.MMM') pair first
  const hasDmsOrDdmSymbols = /[°'"′″]|(?:\b(?:deg|min|sec)\b)/i.test(cleaned);
  if (hasDmsOrDdmSymbols) {
    const dmsTokenRegex =
      /([NSEWnsew])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*(?:°|deg|d|\s)\s*(\d{1,2}(?:\.\d+)?)\s*(?:'|′|’|min|m|\s)?\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|”|''|sec|s)?)?\s*([NSEWnsew])?/gi;
    const matches = Array.from(cleaned.matchAll(dmsTokenRegex));
    if (matches.length >= 2) {
      const m1 = matches[0];
      const m2 = matches[1];

      const buildDmsValue = (m: RegExpExecArray, isLatFallback: boolean): number | null => {
        const prefixDir = m[1]?.toUpperCase();
        const deg = parseFloat(m[2]);
        const min = parseFloat(m[3] || '0');
        const sec = parseFloat(m[4] || '0');
        const suffixDir = m[5]?.toUpperCase();
        const dir = (suffixDir || prefixDir) as 'N' | 'S' | 'E' | 'W' | undefined;

        if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;
        if (min < 0 || min >= 60 || sec < 0 || sec >= 60) return null;

        let sign = deg < 0 ? -1 : 1;
        if (dir === 'S' || dir === 'W') sign = -1;
        if (dir === 'N' || dir === 'E') sign = 1;
        if (!dir && isLatFallback && deg < 0) sign = -1;

        return sign * (Math.abs(deg) + min / 60 + sec / 3600);
      };

      const lat = buildDmsValue(m1, true);
      const lon = buildDmsValue(m2, false);

      if (
        lat !== null &&
        lon !== null &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180
      ) {
        const hasSecondsToken = Boolean(m1[4] !== undefined || m2[4] !== undefined);
        const hasSecondsQuote = /(?:"|″|”|''|\bsec\b)/i.test(cleaned);
        const hasDecimalMinutes = Boolean(
          (m1[3] && m1[3].includes('.')) || (m2[3] && m2[3].includes('.'))
        );
        const isDdmFormat = (!hasSecondsToken && !hasSecondsQuote) || hasDecimalMinutes;

        const zoneInfo = detectUtmZoneFromLatLon(lat, lon);
        const [easting, northing] = latLonToUtm(
          lat,
          lon,
          zoneInfo.zone,
          zoneInfo.hemisphere === 'S',
          datum
        );
        const bandLetter = getUtmLatitudeBandLetter(lat);

        if (isDdmFormat) {
          return {
            inputType: 'geographic_ddm',
            lat: Number(lat.toFixed(6)),
            lon: Number(lon.toFixed(6)),
            utmEasting: Math.round(easting),
            utmNorthing: Math.round(northing),
            utmZone: zoneInfo.zone,
            hemisphere: zoneInfo.hemisphere,
            utmBandLetter: bandLetter,
            displayLabel: `${formatDDM(lat, true)}, ${formatDDM(lon, false)}`,
            subtitle: `Decimal: ${lat.toFixed(6)}, ${lon.toFixed(6)} • UTM ${zoneInfo.zone}${bandLetter}: ${Math.round(easting)} E ${Math.round(northing)} N`,
            rawQuery: cleaned,
          };
        }

        return {
          inputType: 'geographic_dms',
          lat: Number(lat.toFixed(6)),
          lon: Number(lon.toFixed(6)),
          utmEasting: Math.round(easting),
          utmNorthing: Math.round(northing),
          utmZone: zoneInfo.zone,
          hemisphere: zoneInfo.hemisphere,
          utmBandLetter: bandLetter,
          displayLabel: `${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}`,
          subtitle: `Decimal: ${lat.toFixed(6)}, ${lon.toFixed(6)} • UTM ${zoneInfo.zone}${zoneInfo.hemisphere}: ${Math.round(easting)} mE, ${Math.round(northing)} mN`,
          rawQuery: cleaned,
        };
      }
    }
  }

  // 2. Check Decimal Degrees (DD) format: e.g. "-7.537712, 112.880345", "-7.5, 112.5", "7.5S, 112.5E"
  const ddRegex =
    /^(?:lat(?:itude)?\s*[:=]?\s*)?([NSns])?\s*([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([NSns])?[\s,;:/|]+(?:lon(?:gitude)?\s*[:=]?\s*)?([EWew])?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWew])?$/;
  const ddMatch = cleaned.match(ddRegex);
  if (ddMatch) {
    const latDir = (ddMatch[3] || ddMatch[1])?.toUpperCase();
    let lat = parseFloat(ddMatch[2]);
    if (latDir === 'S') lat = -Math.abs(lat);
    if (latDir === 'N') lat = Math.abs(lat);

    const lonDir = (ddMatch[6] || ddMatch[4])?.toUpperCase();
    let lon = parseFloat(ddMatch[5]);
    if (lonDir === 'W') lon = -Math.abs(lon);
    if (lonDir === 'E') lon = Math.abs(lon);

    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180
    ) {
      const zoneInfo = detectUtmZoneFromLatLon(lat, lon);
      const [easting, northing] = latLonToUtm(
        lat,
        lon,
        zoneInfo.zone,
        zoneInfo.hemisphere === 'S',
        datum
      );
      return {
        inputType: 'geographic_dd',
        lat: Number(lat.toFixed(6)),
        lon: Number(lon.toFixed(6)),
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        utmZone: zoneInfo.zone,
        hemisphere: zoneInfo.hemisphere,
        utmBandLetter: getUtmLatitudeBandLetter(lat),
        displayLabel: `${lat.toFixed(6)}°, ${lon.toFixed(6)}°`,
        subtitle: `DMS: ${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)} • UTM ${zoneInfo.zone}${zoneInfo.hemisphere}: ${Math.round(easting)} mE, ${Math.round(northing)} mN`,
        rawQuery: cleaned,
      };
    }
  }

  return null;
}

/**
 * Classifies and parses any Universal Search input string into either:
 * - A direct coordinate match across all 5 global WGS84 formats ('mgrs', 'utm', 'geographic_dd', 'geographic_dms', 'geographic_ddm'), OR
 * - A place name query ('place_name') to be geocoded via OpenStreetMap Nominatim.
 */
export function parseUniversalSearchInput(
  query: string,
  defaultZone: number = 49,
  defaultHemisphere: 'N' | 'S' = 'S',
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): {
  type: UniversalSearchInputType;
  coordinate: UniversalSearchParsedCoordinate | null;
  trimmedQuery: string;
} {
  const trimmedQuery = (query || '').trim();
  if (!trimmedQuery) {
    return { type: 'place_name', coordinate: null, trimmedQuery: '' };
  }

  // 1. Check MGRS / USNG Coordinates first (e.g. "49M FM 93142 66248")
  const mgrsMatch = parseMgrsCoordinateQuery(trimmedQuery, datum);
  if (mgrsMatch) {
    return {
      type: 'mgrs',
      coordinate: mgrsMatch,
      trimmedQuery,
    };
  }

  // 2. Check UTM Coordinates (e.g. "49M 707452 E 9166248 N" or "49M 677452 9153313")
  const utmMatch = parseUtmCoordinateQuery(trimmedQuery, defaultZone, defaultHemisphere, datum);
  if (utmMatch) {
    return {
      type: 'utm',
      coordinate: utmMatch,
      trimmedQuery,
    };
  }

  // 3. Check Geographic Coordinates (DD "-7.537712, 112.880345", DMS "7°32'15.8\" S, 112°52'49.2\" E", or DDM "7°32.263' S, 112°52.821' E")
  const geoMatch = parseGeographicCoordinateQuery(trimmedQuery, datum);
  if (geoMatch) {
    return {
      type: geoMatch.inputType,
      coordinate: geoMatch,
      trimmedQuery,
    };
  }

  // 4. Otherwise treat as Place Name for OpenStreetMap Nominatim Geocoding
  return {
    type: 'place_name',
    coordinate: null,
    trimmedQuery,
  };
}

/**
 * Computes the strict anti-overlap Tailwind bottom positioning class for the floating "Recenter" button
 * so it NEVER collides with the Avenza bottom-center coordinate bar (`bottom-0`) or the Elevation Profile panel.
 */
export function resolveRecenterButtonBottomClass(params: {
  hasActiveElevationProfile: boolean;
  isElevationSheetExpanded: boolean;
}): string {
  if (params.hasActiveElevationProfile) {
    return params.isElevationSheetExpanded ? 'bottom-52' : 'bottom-24';
  }
  return 'bottom-14';
}

/**
 * Computes the strict anti-overlap Tailwind positioning class for the compact circular
 * Show/Hide Sidebars button (`w-10 h-10 rounded-full`) so it stays positioned at `bottom-16 right-3`
 * above the bottom-center coordinate bar, and shifts up automatically when the Elevation Profile panel is open.
 */
export function resolveToggleSidebarsButtonPositionClass(params: {
  hasActiveElevationProfile: boolean;
  isElevationSheetExpanded: boolean;
}): string {
  if (params.hasActiveElevationProfile) {
    return params.isElevationSheetExpanded ? 'bottom-52 right-3' : 'bottom-24 right-3';
  }
  return 'bottom-16 right-3';
}

/**
 * Builds the OpenStreetMap Nominatim geocoding API URL for a place name query.
 */
export function buildNominatimSearchUrl(query: string): string {
  const encoded = encodeURIComponent((query || '').trim());
  return `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json`;
}

/**
 * Fetches and normalizes place name geocoding results from OpenStreetMap Nominatim API.
 */
export async function searchNominatimPlaces(
  query: string,
  options?: {
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
    datum?: 'WGS84' | 'DGN95';
  }
): Promise<NominatimSearchResultItem[]> {
  const trimmed = (query || '').trim();
  if (!trimmed) return [];

  const fetchFn = options?.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  if (!fetchFn) return [];

  const url = buildNominatimSearchUrl(trimmed);
  const response = await fetchFn(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new Error(`Nominatim API error: ${response.status}`);
  }

  const rawData = await response.json();
  if (!Array.isArray(rawData)) return [];

  const results: NominatimSearchResultItem[] = [];
  for (const item of rawData) {
    if (!item || typeof item !== 'object') continue;
    const lat = parseFloat(String(item.lat));
    const lon = parseFloat(String(item.lon));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      continue;
    }

    const zoneInfo = detectUtmZoneFromLatLon(lat, lon);
    const [easting, northing] = latLonToUtm(
      lat,
      lon,
      zoneInfo.zone,
      zoneInfo.hemisphere === 'S',
      options?.datum || 'WGS84'
    );

    results.push({
      place_id: item.place_id ?? `${lat},${lon}`,
      display_name: String(item.display_name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`),
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      type: item.type ? String(item.type) : undefined,
      class: item.class ? String(item.class) : undefined,
      utmEasting: Math.round(easting),
      utmNorthing: Math.round(northing),
      utmZone: zoneInfo.zone,
      hemisphere: zoneInfo.hemisphere,
    });
  }

  return results;
}

// ============================================================================
// GPS "LOCATE ME" GEOLOCATION API & LEAFLET LOCATIONFOUND / LOCATIONERROR
// ============================================================================

export interface GpsLocateOptions {
  setView: boolean | 'once';
  maxZoom: number;
  enableHighAccuracy: boolean;
  timeout?: number;
  maximumAge?: number;
  watch?: boolean;
}

export const DEFAULT_GPS_LOCATE_OPTIONS: GpsLocateOptions = {
  setView: true,
  maxZoom: 16,
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
  watch: true,
};

/**
 * Embedded tactical GPS crosshair & pulsing dot SVG icon as a Base64 data URI.
 * Ensures the GPS marker renders 100% offline instantaneously without any external HTTP or icon file requests.
 */
export const GPS_TACTICAL_MARKER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44" fill="none">' +
  '<circle cx="22" cy="22" r="16" fill="rgba(59,130,246,0.22)" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3"/>' +
  '<line x1="4" y1="22" x2="40" y2="22" stroke="#2563eb" stroke-width="1.75" stroke-linecap="round"/>' +
  '<line x1="22" y1="4" x2="22" y2="40" stroke="#2563eb" stroke-width="1.75" stroke-linecap="round"/>' +
  '<circle cx="22" cy="22" r="7" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>' +
  '<circle cx="22" cy="22" r="2.2" fill="#ffffff"/>' +
  '</svg>';

export const GPS_TACTICAL_MARKER_BASE64_DATA_URI =
  'data:image/svg+xml;base64,' +
  (typeof btoa === 'function'
    ? btoa(GPS_TACTICAL_MARKER_SVG)
    : Buffer.from(GPS_TACTICAL_MARKER_SVG, 'utf-8').toString('base64'));

/**
 * Persistent Pop-up Toggle State Controller for GPS Telemetry Pop-up & Toast.
 * - When the user clicks 'X' or 'Selesai' on the GPS telemetry pop-up/toast, it remains closed and hidden.
 * - Subsequent `locationfound` updates (when `watch: true` is active) NEVER automatically reopen the pop-up or toast.
 * - The pop-up ONLY reappears if the user explicitly clicks the main "Locate Me" (Crosshair) button on the map UI again.
 */
export interface GpsPopupToggleController {
  isPopupOpen: () => boolean;
  onTriggerLocateMe: () => void;
  onLocationFound: () => { isPopupOpen: boolean; shouldShowToast: boolean };
  onClosePopup: () => void;
}

export function createGpsPopupToggleController(): GpsPopupToggleController {
  let popupOpen = false;
  let toastPendingForCurrentLocate = false;

  return {
    isPopupOpen: () => popupOpen,
    onTriggerLocateMe() {
      popupOpen = true;
      toastPendingForCurrentLocate = true;
    },
    onLocationFound() {
      const shouldShowToast = popupOpen && toastPendingForCurrentLocate;
      // Consume the one-time toast flag on the first fix so continuous watch updates do not re-trigger toasts
      toastPendingForCurrentLocate = false;
      return {
        isPopupOpen: popupOpen,
        shouldShowToast,
      };
    },
    onClosePopup() {
      popupOpen = false;
      toastPendingForCurrentLocate = false;
    },
  };
}

export const GPS_PRE_MISSION_OFFLINE_PROMPT_TEXT =
  '📍 Posisi Terkunci! Persiapan Pra-Misi: Sebelum masuk hutan/blank spot, pastikan Anda [Mendownload Area Peta] ini via Offline Manager, atau [Unggah Peta Raster] (GeoTIFF/GeoPDF) agar ruang kerja siap beroperasi 100% offline.';

export const GPS_PRE_MISSION_STORAGE_KEY = 'landnav_gps_pre_mission_prompt_shown_v1';

export function shouldShowGpsPreMissionPrompt(storage?: Storage): boolean {
  try {
    const s =
      storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (!s) return true;
    return s.getItem(GPS_PRE_MISSION_STORAGE_KEY) !== 'true';
  } catch {
    return true;
  }
}

export function markGpsPreMissionPromptShown(storage?: Storage): void {
  try {
    const s =
      storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (s) {
      s.setItem(GPS_PRE_MISSION_STORAGE_KEY, 'true');
    }
  } catch {
    // ignore
  }
}

export interface GpsMarkerIconSpec {
  iconUrl: string;
  html: string;
  iconSize: [number, number];
  iconAnchor: [number, number];
  popupAnchor: [number, number];
  className: string;
}

/**
 * Builds the Leaflet custom GPS marker icon configuration (`L.icon` / `L.divIcon`)
 * with an explicit `iconAnchor` so the marker never scales or positions from top-left (0, 0):
 * - For center-aligned icons (tactical crosshair / pulsing circle): `iconAnchor: [width / 2, height / 2]`
 * - For pin icons: `iconAnchor: [width / 2, height]`
 */
export function buildGpsMarkerIconSpec(
  width: number = 44,
  height: number = 44,
  anchorMode: 'center' | 'pin' = 'center'
): GpsMarkerIconSpec {
  const safeW = Math.max(8, Math.round(width));
  const safeH = Math.max(8, Math.round(height));
  const iconAnchor: [number, number] =
    anchorMode === 'pin' ? [safeW / 2, safeH] : [safeW / 2, safeH / 2];
  const popupAnchor: [number, number] =
    anchorMode === 'pin' ? [0, -safeH] : [0, -(safeH / 2)];
  return {
    iconUrl: GPS_TACTICAL_MARKER_BASE64_DATA_URI,
    html: GPS_TACTICAL_MARKER_SVG,
    iconSize: [safeW, safeH],
    iconAnchor,
    popupAnchor,
    className: 'landnav-gps-tactical-div-icon',
  };
}

export interface GpsAccuracyCircleSpec {
  layerType: 'L.circle';
  radiusUnit: 'meters';
  center: [number, number];
  radius: number; // accuracy radius in geographic meters (for L.circle, NEVER L.circleMarker)
  color: string;
  fillColor: string;
  fillOpacity: number;
  weight: number;
  dashArray?: string;
}

export interface GpsLocationFoundEvent {
  latlng: { lat: number; lng: number };
  latitude: number;
  longitude: number;
  accuracy: number; // accuracy radius in meters
  altitude?: number | null;
  altitudeAccuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  timestamp: number;
  utmEasting: number;
  utmNorthing: number;
  utmZone: number;
  hemisphere: 'N' | 'S';
  targetZoom: number;
  setView: boolean;
  iconSpec: GpsMarkerIconSpec;
  circleSpec: GpsAccuracyCircleSpec;
  leafletMarker?: unknown;
  leafletCircle?: unknown;
  // Detailed GPS Telemetry & Signal Quality
  hdop: number;
  satelliteCount: number;
  satelliteCountEstimated: boolean;
  // Embedded offline Base64 SVG marker asset (zero network requests)
  markerIconDataUri?: string;
}

export interface GpsLocationErrorEvent {
  code: number;
  message: string;
  rawMessage?: string;
}

/**
 * Calculates or normalizes Horizontal Dilution of Precision (HDOP).
 * If raw HDOP is provided (e.g. from GPS receiver / NMEA stream), it is used directly.
 * Otherwise, in standard GNSS with a typical pseudo-range error sigma = 4.5m, HDOP is computed as accuracy / 4.5.
 */
export function computeGpsHdop(accuracyMeters: number, rawHdop?: number | null): number {
  if (typeof rawHdop === 'number' && Number.isFinite(rawHdop) && rawHdop > 0) {
    return Math.round(rawHdop * 10) / 10;
  }
  const safeAcc = Math.max(0.5, Number.isFinite(accuracyMeters) ? accuracyMeters : 15);
  const estimatedHdop = safeAcc / 4.5;
  return Math.max(0.6, Math.min(50, Math.round(estimatedHdop * 10) / 10));
}

/**
 * Evaluates the quality and reliability rating of a GPS fix based on HDOP and horizontal accuracy.
 * Strictly requires BOTH horizontal accuracy and HDOP to meet thresholds so coarse IP/Cell-tower
 * locations (±34m to 100m+) are never falsely reported as 'excellent' or 'ideal'.
 */
export function evaluateGpsSignalQuality(
  accuracyMeters: number,
  hdop: number
): {
  rating: 'ideal' | 'excellent' | 'good' | 'moderate' | 'poor';
  label: string;
  badgeClass: string;
  dotColor: string;
  description: string;
} {
  const safeAcc = Number.isFinite(accuracyMeters) && accuracyMeters > 0 ? accuracyMeters : 999;
  const safeHdop = Number.isFinite(hdop) && hdop > 0 ? hdop : 99;

  if (safeAcc <= 5 && safeHdop <= 1.5) {
    return {
      rating: 'ideal',
      label: 'Ideal / Sangat Kuat',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      dotColor: 'bg-emerald-400',
      description: 'Presisi tingkat militer/navigasi terbaik. Deviasi posisi sangat minim.',
    };
  }
  if (safeAcc <= 12 && safeHdop <= 2.8) {
    return {
      rating: 'excellent',
      label: 'Sangat Baik (Excellent)',
      badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
      dotColor: 'bg-teal-400',
      description: 'Sinyal satelit kuat dan stabil untuk plotting rute & romer taktis.',
    };
  }
  if (safeAcc <= 25 && safeHdop <= 6.0) {
    return {
      rating: 'good',
      label: 'Baik / Stabil (Good)',
      badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      dotColor: 'bg-blue-400',
      description: 'Akurasi memadai untuk navigasi darat standar dan penentuan karvak.',
    };
  }
  if (safeAcc <= 50 && safeHdop <= 11.5) {
    return {
      rating: 'moderate',
      label: 'Cukup / Sedang (Moderate)',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      dotColor: 'bg-amber-400',
      description:
        'Akurasi menengah (±26m–50m). Sinyal terhalang kanopi atau masih transisi ke satelit GNSS.',
    };
  }
  return {
    rating: 'poor',
    label: 'Lemah / Rendah (Poor)',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    dotColor: 'bg-rose-400',
    description:
      'Deviasi tinggi (>50m, indikasi lokasi jaringan/seluler atau multipath). Pindah ke area terbuka untuk mengunci chip satelit GNSS.',
  };
}

/**
 * Returns reported satellite count if available or an estimated active tracking count
 * based on satellite 3D triangulation geometry.
 */
export function resolveGpsSatelliteCount(
  accuracyMeters: number,
  rawSatellites?: number | null
): { count: number; isEstimated: boolean; note: string } {
  if (typeof rawSatellites === 'number' && Number.isFinite(rawSatellites) && rawSatellites > 0) {
    return {
      count: Math.round(rawSatellites),
      isEstimated: false,
      note: 'Diterima langsung dari data sensor GNSS / NMEA.',
    };
  }
  let count = 4;
  if (accuracyMeters <= 5) count = 12;
  else if (accuracyMeters <= 10) count = 10;
  else if (accuracyMeters <= 20) count = 8;
  else if (accuracyMeters <= 35) count = 6;
  else if (accuracyMeters <= 60) count = 5;
  else count = 4;

  return {
    count,
    isEstimated: true,
    note: 'Estimasi geometri konstelasi satelit aktif (GPS/GLONASS/Galileo/BeiDou).',
  };
}

/**
 * Formats the timestamp of the last successful GPS fix into full local date-time
 * and relative time elapsed since the fix.
 */
export function formatGpsFixTimestamp(
  timestamp: number,
  nowTimestamp: number = Date.now()
): {
  timeStr: string;
  dateStr: string;
  fullStr: string;
  relativeStr: string;
  ageSeconds: number;
} {
  const d = new Date(timestamp);
  const timeStr = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateStr = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const fullStr = `${dateStr}, ${timeStr}`;

  const diffMs = Math.max(0, nowTimestamp - timestamp);
  const ageSeconds = Math.floor(diffMs / 1000);

  let relativeStr = 'Baru saja';
  if (ageSeconds >= 60) {
    const mins = Math.floor(ageSeconds / 60);
    const secs = ageSeconds % 60;
    relativeStr = `${mins}m ${secs}s yang lalu`;
  } else if (ageSeconds > 2) {
    relativeStr = `${ageSeconds} detik yang lalu`;
  }

  return { timeStr, dateStr, fullStr, relativeStr, ageSeconds };
}

/**
 * Builds the Leaflet `L.circle([lat, lon], { radius: accuracyInMeters })` configuration
 * for a user's GPS location and accuracy radius in geographic meters.
 * Explicitly uses `L.circle` (NEVER `L.circleMarker`) so the radius scales geographically on zoom.
 */
export function buildGpsAccuracyCircleSpec(
  lat: number,
  lon: number,
  accuracyMeters: number
): GpsAccuracyCircleSpec {
  const safeAccuracy = Math.max(1, Number.isFinite(accuracyMeters) ? accuracyMeters : 15);
  return {
    layerType: 'L.circle',
    radiusUnit: 'meters',
    center: [Number(lat.toFixed(6)), Number(lon.toFixed(6))],
    radius: Math.round(safeAccuracy * 10) / 10,
    color: '#2563eb',
    fillColor: '#3b82f6',
    fillOpacity: 0.18,
    weight: 2,
    dashArray: '6 4',
  };
}

/**
 * Converts a ground accuracy radius in meters into screen pixels for rendering the `L.circle`
 * accuracy ring on both Online Web Mercator maps and calibrated Raster maps.
 * Scales strictly by geographic ground resolution (meters per pixel) without artificial lower pixel clamping
 * so zooming out from Z16 shrinks the circle geographically (unlike `L.circleMarker`).
 */
export function computeGpsAccuracyRadiusPixels(
  lat: number,
  accuracyMeters: number,
  options: {
    isOnlineTopoMap: boolean;
    onlineZoom?: number;
    calibration?: MapCalibration;
    rasterScale?: number;
  }
): number {
  const safeMeters = Math.max(0.5, Number.isFinite(accuracyMeters) ? accuracyMeters : 15);
  if (options.isOnlineTopoMap) {
    const zoom = Number.isFinite(options.onlineZoom) ? (options.onlineZoom as number) : 16;
    const clampedLat = Math.max(-85, Math.min(85, lat));
    const latRad = (clampedLat * Math.PI) / 180;
    // Web Mercator ground resolution (meters per pixel at given latitude and zoom)
    const metersPerPixel = Math.max(
      0.001,
      (156543.03392804097 * Math.cos(latRad)) / Math.pow(2, zoom)
    );
    const rawPx = safeMeters / metersPerPixel;
    return Math.max(0, Math.min(4000, rawPx));
  }

  // Calibrated Raster map mode: compute meters per map pixel from calibration bounds
  const cal = options.calibration || CLAKET_CALIBRATION;
  const spanEasting = Math.abs((cal.lowerRightX || 674000) - (cal.upperLeftX || 671000));
  const widthPx = Math.max(1, cal.widthPixels || 2519);
  const metersPerMapPixel = Math.max(0.05, spanEasting / widthPx);
  const scale = Math.max(0.05, options.rasterScale || 1);
  const rawPx = (safeMeters / metersPerMapPixel) * scale;
  return Math.max(0, Math.min(4000, rawPx));
}

/**
 * Formats a clear, bilingual tactical toast/alert message when `locationerror` fires
 * (e.g., user denies permission or GPS signal is weak / drops).
 */
export function formatGpsLocationErrorMessage(code?: number, rawMessage?: string): string {
  if (code === 1) {
    return 'Akses GPS ditolak (Permission Denied): Izin akses lokasi diperlukan (GPS access is required). Silakan aktifkan izin lokasi di browser/perangkat Anda.';
  }
  if (code === 2) {
    return 'Sinyal GPS lemah atau posisi tidak ditemukan (GPS signal is weak / Position Unavailable). Pastikan GPS aktif dan Anda berada di area terbuka.';
  }
  if (code === 3) {
    return 'Waktu pencarian GPS habis (GPS signal is weak / Timeout). Sinyal satelit lemah, silakan coba kembali.';
  }
  const detail = rawMessage ? ` (${rawMessage})` : '';
  return `Gagal mendeteksi lokasi GPS: Akses lokasi diperlukan atau sinyal GPS sedang lemah (GPS access is required or signal is weak)${detail}.`;
}

export interface LeafletMapClickEvent {
  clientX: number;
  clientY: number;
  latlng?: { lat: number; lng: number };
}

export interface LeafletMapMoveEvent {
  center: { lat: number; lng: number };
  utm: [number, number];
}

export interface LeafletGeolocationController {
  locate: (options?: Partial<GpsLocateOptions>) => LeafletGeolocationController;
  stopLocate: () => LeafletGeolocationController;
  on: (
    event: 'locationfound' | 'locationerror' | 'dragstart' | 'click' | 'move',
    handler:
      | ((ev: GpsLocationFoundEvent) => void)
      | ((ev: GpsLocationErrorEvent) => void)
      | ((ev: LeafletMapClickEvent) => void)
      | ((ev: LeafletMapMoveEvent) => void)
      | (() => void)
  ) => LeafletGeolocationController;
  off: (
    event: 'locationfound' | 'locationerror' | 'dragstart' | 'click' | 'move',
    handler?:
      | ((ev: GpsLocationFoundEvent) => void)
      | ((ev: GpsLocationErrorEvent) => void)
      | ((ev: LeafletMapClickEvent) => void)
      | ((ev: LeafletMapMoveEvent) => void)
      | (() => void)
  ) => LeafletGeolocationController;
  fireLocationFound: (event: GpsLocationFoundEvent) => void;
  fireLocationError: (event: GpsLocationErrorEvent) => void;
  fireDragStart: () => void;
  fireClick: (event: LeafletMapClickEvent) => void;
  fireMove: (event: LeafletMapMoveEvent) => void;
  getLastLocateOptions: () => GpsLocateOptions | null;
  getActiveMarker: () => unknown;
  getActiveCircle: () => unknown;
}

/**
 * Creates a Leaflet-compatible Geolocation API controller supporting:
 * - `map.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })`
 * - `map.stopLocate()` to immediately stop hardware GNSS polling and clear active marker/circle
 * - `map.on('locationfound', callback)` with center-anchored `L.marker` (`iconAnchor: [width/2, height/2]`)
 *   and `L.circle([lat, lon], { radius: accuracyInMeters })` (never `L.circleMarker`)
 * - `map.on('locationerror', callback)` when permission is denied or GPS signal is weak
 * - `map.on('dragstart', callback)` when the user manually drags/pans the map
 * - `map.on('move', callback)` when the map camera/center moves
 */
export function createLeafletGeolocationController(config?: {
  geolocation?: Geolocation | null;
  datum?: 'WGS84' | 'DGN95';
  onSetView?: (lat: number, lon: number, maxZoom: number) => void;
  onStopLocate?: () => void;
  createLeafletMarker?: (center: [number, number], iconSpec: GpsMarkerIconSpec) => unknown;
  createLeafletCircle?: (center: [number, number], options: GpsAccuracyCircleSpec) => unknown;
}): LeafletGeolocationController {
  const foundListeners = new Set<(ev: GpsLocationFoundEvent) => void>();
  const errorListeners = new Set<(ev: GpsLocationErrorEvent) => void>();
  const dragStartListeners = new Set<() => void>();
  const clickListeners = new Set<(ev: LeafletMapClickEvent) => void>();
  const moveListeners = new Set<(ev: LeafletMapMoveEvent) => void>();
  let lastOptions: GpsLocateOptions | null = null;
  let activeWatchId: number | null = null;
  let hasAutoCentered = false;
  let activeMarker: unknown = null;
  let activeCircle: unknown = null;

  const fireLocationFound = (ev: GpsLocationFoundEvent) => {
    foundListeners.forEach((fn) => {
      try {
        fn(ev);
      } catch {
        // ignore listener error
      }
    });
  };

  const fireLocationError = (ev: GpsLocationErrorEvent) => {
    errorListeners.forEach((fn) => {
      try {
        fn(ev);
      } catch {
        // ignore listener error
      }
    });
  };

  const controller: LeafletGeolocationController = {
    locate(options?: Partial<GpsLocateOptions>) {
      const merged: GpsLocateOptions = {
        setView: options?.setView ?? DEFAULT_GPS_LOCATE_OPTIONS.setView,
        maxZoom: options?.maxZoom ?? DEFAULT_GPS_LOCATE_OPTIONS.maxZoom,
        enableHighAccuracy:
          options?.enableHighAccuracy ?? DEFAULT_GPS_LOCATE_OPTIONS.enableHighAccuracy,
        timeout: options?.timeout ?? 15000,
        maximumAge: options?.maximumAge ?? 0,
        watch: options?.watch ?? DEFAULT_GPS_LOCATE_OPTIONS.watch ?? true,
      };
      lastOptions = merged;
      // Reset auto-centering on explicit locate() call so this user click pans once
      hasAutoCentered = false;

      const geoProvider =
        config?.geolocation !== undefined
          ? config.geolocation
          : typeof navigator !== 'undefined' && navigator.geolocation
            ? navigator.geolocation
            : null;

      if (!geoProvider || typeof geoProvider.getCurrentPosition !== 'function') {
        fireLocationError({
          code: 0,
          message: formatGpsLocationErrorMessage(0, 'Geolocation API tidak tersedia di perangkat ini'),
          rawMessage: 'Geolocation API not supported',
        });
        return controller;
      }

      // Clear any prior watch before re-initiating
      if (activeWatchId !== null && typeof geoProvider.clearWatch === 'function') {
        geoProvider.clearWatch(activeWatchId);
        activeWatchId = null;
      }

      const handleSuccess: PositionCallback = (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));
        const accuracy = Math.max(
          1,
          Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy * 10) / 10 : 15
        );
        const zoneInfo = detectUtmZoneFromLatLon(lat, lon);
        const [easting, northing] = latLonToUtm(
          lat,
          lon,
          zoneInfo.zone,
          zoneInfo.hemisphere === 'S',
          config?.datum || 'WGS84'
        );
        const targetZoom = Math.min(merged.maxZoom || 16, 16);
        const iconSpec = buildGpsMarkerIconSpec(44, 44, 'center');
        const circleSpec = buildGpsAccuracyCircleSpec(lat, lon, accuracy);
        const leafletMarker = config?.createLeafletMarker
          ? config.createLeafletMarker([lat, lon], iconSpec)
          : undefined;
        const leafletCircle = config?.createLeafletCircle
          ? config.createLeafletCircle([lat, lon], circleSpec)
          : undefined;
        activeMarker = leafletMarker ?? activeMarker;
        activeCircle = leafletCircle ?? activeCircle;

        // Requirement 1 & 2: Smoothly pan and zoom on the FIRST successful locationfound.
        // Subsequent watch movement updates MUST NOT force the map camera back to the user location!
        let shouldAutoPanThisFix = false;
        if (!hasAutoCentered && merged.setView !== false) {
          shouldAutoPanThisFix = true;
          hasAutoCentered = true;
          if (config?.onSetView) {
            config.onSetView(lat, lon, targetZoom);
          }
        }

        const coordsAny = pos.coords as unknown as {
          altitudeAccuracy?: number | null;
          hdop?: number;
          satellites?: number;
          satelliteCount?: number;
        };
        const rawHdop = typeof coordsAny.hdop === 'number' ? coordsAny.hdop : null;
        const rawSats =
          typeof coordsAny.satellites === 'number'
            ? coordsAny.satellites
            : typeof coordsAny.satelliteCount === 'number'
            ? coordsAny.satelliteCount
            : null;
        const calculatedHdop = computeGpsHdop(accuracy, rawHdop);
        const satResolution = resolveGpsSatelliteCount(accuracy, rawSats);

        fireLocationFound({
          latlng: { lat, lng: lon },
          latitude: lat,
          longitude: lon,
          accuracy,
          altitude: pos.coords.altitude ?? null,
          altitudeAccuracy: pos.coords.altitudeAccuracy ?? null,
          heading: pos.coords.heading ?? null,
          speed: pos.coords.speed ?? null,
          timestamp: pos.timestamp || Date.now(),
          utmEasting: Math.round(easting),
          utmNorthing: Math.round(northing),
          utmZone: zoneInfo.zone,
          hemisphere: zoneInfo.hemisphere,
          targetZoom,
          setView: shouldAutoPanThisFix,
          iconSpec,
          circleSpec,
          leafletMarker,
          leafletCircle,
          hdop: calculatedHdop,
          satelliteCount: satResolution.count,
          satelliteCountEstimated: satResolution.isEstimated,
          markerIconDataUri: GPS_TACTICAL_MARKER_BASE64_DATA_URI,
        });
      };

      const handleError: PositionErrorCallback = (err) => {
        const code = typeof err?.code === 'number' ? err.code : 0;
        const rawMsg = err?.message || '';
        fireLocationError({
          code,
          message: formatGpsLocationErrorMessage(code, rawMsg),
          rawMessage: rawMsg,
        });
      };

      const posOptions: PositionOptions = {
        enableHighAccuracy: merged.enableHighAccuracy,
        timeout: merged.timeout ?? 15000,
        maximumAge: merged.maximumAge ?? 0,
      };

      if (merged.watch && typeof geoProvider.watchPosition === 'function') {
        activeWatchId = geoProvider.watchPosition(handleSuccess, handleError, posOptions);
      } else {
        geoProvider.getCurrentPosition(handleSuccess, handleError, posOptions);
      }

      return controller;
    },
      stopLocate() {
      if (activeWatchId !== null) {
        const geoProvider =
          config?.geolocation !== undefined
            ? config.geolocation
            : typeof navigator !== 'undefined' && navigator.geolocation
              ? navigator.geolocation
              : null;
        if (geoProvider && typeof geoProvider.clearWatch === 'function') {
          geoProvider.clearWatch(activeWatchId);
        }
        activeWatchId = null;
      }
      hasAutoCentered = false;
      activeMarker = null;
      activeCircle = null;
      config?.onStopLocate?.();
      return controller;
    },
    on(event, handler) {
      if (event === 'locationfound') {
        foundListeners.add(handler as (ev: GpsLocationFoundEvent) => void);
      } else if (event === 'locationerror') {
        errorListeners.add(handler as (ev: GpsLocationErrorEvent) => void);
      } else if (event === 'dragstart') {
        dragStartListeners.add(handler as () => void);
      } else if (event === 'click') {
        clickListeners.add(handler as (ev: LeafletMapClickEvent) => void);
      } else if (event === 'move') {
        moveListeners.add(handler as (ev: LeafletMapMoveEvent) => void);
      }
      return controller;
    },
    off(event, handler) {
      if (event === 'locationfound') {
        if (handler) {
          foundListeners.delete(handler as (ev: GpsLocationFoundEvent) => void);
        } else {
          foundListeners.clear();
        }
      } else if (event === 'locationerror') {
        if (handler) {
          errorListeners.delete(handler as (ev: GpsLocationErrorEvent) => void);
        } else {
          errorListeners.clear();
        }
      } else if (event === 'dragstart') {
        if (handler) {
          dragStartListeners.delete(handler as () => void);
        } else {
          dragStartListeners.clear();
        }
      } else if (event === 'click') {
        if (handler) {
          clickListeners.delete(handler as (ev: LeafletMapClickEvent) => void);
        } else {
          clickListeners.clear();
        }
      } else if (event === 'move') {
        if (handler) {
          moveListeners.delete(handler as (ev: LeafletMapMoveEvent) => void);
        } else {
          moveListeners.clear();
        }
      }
      return controller;
    },
    fireLocationFound,
    fireLocationError,
    fireDragStart() {
      dragStartListeners.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore listener error
        }
      });
    },
    fireClick(ev: LeafletMapClickEvent) {
      clickListeners.forEach((fn) => {
        try {
          fn(ev);
        } catch {
          // ignore listener error
        }
      });
    },
    fireMove(ev: LeafletMapMoveEvent) {
      moveListeners.forEach((fn) => {
        try {
          fn(ev);
        } catch {
          // ignore listener error
        }
      });
    },
    getLastLocateOptions: () => lastOptions,
    getActiveMarker: () => activeMarker,
    getActiveCircle: () => activeCircle,
  };

  return controller;
}

export const SYMMETRICAL_SIDEBAR_SPEC = {
  widthPx: 46,
  widthClass: 'w-[46px]',
  buttonWidthPx: 38,
  borderRadiusClass: 'rounded-2xl',
  paddingClass: 'p-1',
  verticalAlignClass: 'top-[54%] -translate-y-1/2',
  transitionClass: 'transition-all duration-200',
  leftHiddenClasses: '-translate-x-[150%] opacity-0 pointer-events-none',
  rightHiddenClasses: 'translate-x-[150%] opacity-0 pointer-events-none',
} as const;

/**
 * Pure guard for Smart Tap-on-Map to reveal/toggle Left and Right sidebars.
 * Returns `true` ONLY when `activeTool === 'pan'`, no modal/popup is open, and
 * the gesture was a clean single tap on empty map surface (not dragging, pinching,
 * long-pressing, or clicking a marker/vector feature).
 */
export function shouldToggleSidebarsOnMapTap(params: {
  activeTool: string;
  hasOpenModalOrPopup: boolean;
  wasLongPress?: boolean;
  wasDraggingOrPinching?: boolean;
  hitInteractiveMarkerOrObject?: boolean;
  dismissedOverlayOnDown?: boolean;
  moveDistancePx?: number;
  maxTapMovePx?: number;
}): boolean {
  if (params.activeTool !== 'pan') return false;
  if (params.hasOpenModalOrPopup) return false;
  if (params.wasLongPress) return false;
  if (params.wasDraggingOrPinching) return false;
  if (params.hitInteractiveMarkerOrObject) return false;
  if (params.dismissedOverlayOnDown) return false;
  const maxMove = params.maxTapMovePx ?? 6;
  const moved = params.moveDistancePx ?? 0;
  if (!Number.isFinite(moved) || moved >= maxMove) return false;
  return true;
}

export interface ReactiveLeafletGpsMarker {
  setLatLng: (latlng: { lat: number; lng: number } | [number, number]) => ReactiveLeafletGpsMarker;
  getLatLng: () => { lat: number; lng: number };
}

export interface ReactiveLeafletGpsCircle {
  setLatLng: (latlng: { lat: number; lng: number } | [number, number]) => ReactiveLeafletGpsCircle;
  setRadius: (radiusMeters: number) => ReactiveLeafletGpsCircle;
  getLatLng: () => { lat: number; lng: number };
  getRadius: () => number;
}

export function applyReactiveGpsLocationUpdate(
  state: {
    marker: ReactiveLeafletGpsMarker | null;
    circle: ReactiveLeafletGpsCircle | null;
  },
  event: Pick<GpsLocationFoundEvent, 'latlng' | 'accuracy'>
): {
  marker: ReactiveLeafletGpsMarker;
  circle: ReactiveLeafletGpsCircle;
} {
  const normalizeLatLng = (ll: { lat: number; lng: number } | [number, number]) =>
    Array.isArray(ll) ? { lat: ll[0], lng: ll[1] } : { lat: ll.lat, lng: ll.lng };

  if (state.marker && state.circle) {
    state.marker.setLatLng(event.latlng);
    state.circle.setLatLng(event.latlng).setRadius(event.accuracy);
    return { marker: state.marker, circle: state.circle };
  }

  let markerLatLng = normalizeLatLng(event.latlng);
  let circleLatLng = normalizeLatLng(event.latlng);
  let circleRadius = event.accuracy;

  const marker: ReactiveLeafletGpsMarker = state.marker ?? {
    setLatLng(ll) {
      markerLatLng = normalizeLatLng(ll);
      return marker;
    },
    getLatLng() {
      return markerLatLng;
    },
  };

  const circle: ReactiveLeafletGpsCircle = state.circle ?? {
    setLatLng(ll) {
      circleLatLng = normalizeLatLng(ll);
      return circle;
    },
    setRadius(r) {
      circleRadius = r;
      return circle;
    },
    getLatLng() {
      return circleLatLng;
    },
    getRadius() {
      return circleRadius;
    },
  };

  marker.setLatLng(event.latlng);
  circle.setLatLng(event.latlng).setRadius(event.accuracy);
  return { marker, circle };
}

export const DEFAULT_COMPASS_LOW_PASS_ALPHA = 0.15;
export const DEFAULT_COMPASS_DEADBAND_DEG = 2;
export const DEFAULT_COMPASS_UI_THROTTLE_MS = 300;

export function resolveCompassHeadingFromOrientation(event: {
  alpha?: number | null;
  beta?: number | null;
  gamma?: number | null;
  webkitCompassHeading?: number;
  absolute?: boolean;
}): number | null {
  if (!event) return null;
  if (
    typeof event.webkitCompassHeading === 'number' &&
    Number.isFinite(event.webkitCompassHeading)
  ) {
    return ((event.webkitCompassHeading % 360) + 360) % 360;
  }
  if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
    return (((360 - event.alpha) % 360) + 360) % 360;
  }
  return null;
}

/**
 * Shortest-path angular delta in [-180, 180) using:
 * ((newAngle - currentAngle + 540) % 360) - 180
 * Prevents wild 356° backward spins when crossing 360° / 0° North.
 */
export function computeShortestAngleDelta(currentAngle: number, newAngle: number): number {
  if (!Number.isFinite(currentAngle) || !Number.isFinite(newAngle)) return 0;
  if (currentAngle >= 0 && currentAngle < 360 && newAngle >= 0 && newAngle < 360) {
    return ((newAngle - currentAngle + 540) % 360) - 180;
  }
  const currentNorm = ((currentAngle % 360) + 360) % 360;
  const newNorm = ((newAngle % 360) + 360) % 360;
  return ((((newNorm - currentNorm + 540) % 360) + 360) % 360) - 180;
}

/**
 * Circular Exponential Moving Average (low-pass filter, default alpha = 0.15)
 * with deadband threshold (default 2°) and continuous cumulative shortest-path angle accumulation.
 */
export function smoothCompassHeading(
  previousHeading: number | null,
  nextHeading: number,
  smoothingFactor: number = DEFAULT_COMPASS_LOW_PASS_ALPHA,
  deadbandDeg: number = DEFAULT_COMPASS_DEADBAND_DEG
): number {
  if (!Number.isFinite(nextHeading)) {
    return previousHeading !== null && Number.isFinite(previousHeading) ? previousHeading : 0;
  }
  const normalizedNext = ((nextHeading % 360) + 360) % 360;
  if (previousHeading === null || !Number.isFinite(previousHeading)) {
    return normalizedNext;
  }
  const delta = computeShortestAngleDelta(previousHeading, normalizedNext);
  const safeDeadband = Math.max(0, Number.isFinite(deadbandDeg) ? deadbandDeg : DEFAULT_COMPASS_DEADBAND_DEG);
  if (Math.abs(delta) < safeDeadband) {
    return previousHeading;
  }
  const alpha = Math.max(0.01, Math.min(1, smoothingFactor));
  return previousHeading + delta * alpha;
}

export interface CompassHeadingFilterTickResult {
  updated: boolean;
  ignoredByDeadband: boolean;
  shouldUpdateUiState: boolean;
  cumulativeHeadingDeg: number;
  normalizedHeadingDeg: number;
  rotationDeg: number;
  deltaDeg: number;
  uiText: string;
}

export interface CompassHeadingFilterController {
  processSensorTick: (rawHeadingDeg: number, timestampMs?: number) => CompassHeadingFilterTickResult;
  getState: () => {
    cumulativeHeadingDeg: number | null;
    normalizedHeadingDeg: number | null;
    rotationDeg: number;
    lastUiUpdateTimestampMs: number;
  };
  reset: () => void;
}

export function createCompassHeadingFilterController(options?: {
  alpha?: number;
  deadbandDeg?: number;
  uiThrottleMs?: number;
}): CompassHeadingFilterController {
  const alpha = Math.max(0.01, Math.min(1, options?.alpha ?? DEFAULT_COMPASS_LOW_PASS_ALPHA));
  const deadbandDeg = Math.max(0, options?.deadbandDeg ?? DEFAULT_COMPASS_DEADBAND_DEG);
  const uiThrottleMs = Math.max(250, Math.min(500, options?.uiThrottleMs ?? DEFAULT_COMPASS_UI_THROTTLE_MS));

  let cumulativeHeadingDeg: number | null = null;
  let normalizedHeadingDeg: number | null = null;
  let lastUiUpdateTimestampMs = -Infinity;

  return {
    processSensorTick(rawHeadingDeg: number, timestampMs: number = Date.now()): CompassHeadingFilterTickResult {
      const normalizedRaw = ((rawHeadingDeg % 360) + 360) % 360;
      if (cumulativeHeadingDeg === null || !Number.isFinite(cumulativeHeadingDeg)) {
        cumulativeHeadingDeg = normalizedRaw;
        normalizedHeadingDeg = normalizedRaw;
        lastUiUpdateTimestampMs = timestampMs;
        return {
          updated: true,
          ignoredByDeadband: false,
          shouldUpdateUiState: true,
          cumulativeHeadingDeg,
          normalizedHeadingDeg,
          rotationDeg: -cumulativeHeadingDeg,
          deltaDeg: 0,
          uiText: `${Math.round(normalizedHeadingDeg) % 360}°`,
        };
      }

      const delta = computeShortestAngleDelta(cumulativeHeadingDeg, normalizedRaw);
      if (Math.abs(delta) < deadbandDeg) {
        const norm = normalizedHeadingDeg ?? (((cumulativeHeadingDeg % 360) + 360) % 360);
        return {
          updated: false,
          ignoredByDeadband: true,
          shouldUpdateUiState: false,
          cumulativeHeadingDeg,
          normalizedHeadingDeg: norm,
          rotationDeg: -cumulativeHeadingDeg,
          deltaDeg: delta,
          uiText: `${Math.round(norm) % 360}°`,
        };
      }

      cumulativeHeadingDeg = cumulativeHeadingDeg + delta * alpha;
      normalizedHeadingDeg = ((cumulativeHeadingDeg % 360) + 360) % 360;

      const shouldUpdateUiState = timestampMs - lastUiUpdateTimestampMs >= uiThrottleMs;
      if (shouldUpdateUiState) {
        lastUiUpdateTimestampMs = timestampMs;
      }

      return {
        updated: true,
        ignoredByDeadband: false,
        shouldUpdateUiState,
        cumulativeHeadingDeg,
        normalizedHeadingDeg,
        rotationDeg: -cumulativeHeadingDeg,
        deltaDeg: delta,
        uiText: `${Math.round(normalizedHeadingDeg) % 360}°`,
      };
    },
    getState() {
      return {
        cumulativeHeadingDeg,
        normalizedHeadingDeg,
        rotationDeg: cumulativeHeadingDeg !== null ? -cumulativeHeadingDeg : 0,
        lastUiUpdateTimestampMs,
      };
    },
    reset() {
      cumulativeHeadingDeg = null;
      normalizedHeadingDeg = null;
      lastUiUpdateTimestampMs = -Infinity;
    },
  };
}

export async function requestDeviceOrientationPermission(): Promise<
  'granted' | 'denied' | 'not_required'
> {
  if (typeof window === 'undefined') return 'not_required';
  const DeviceOrientationEventAny = (
    window as unknown as {
      DeviceOrientationEvent?: {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
    }
  ).DeviceOrientationEvent;

  if (
    DeviceOrientationEventAny &&
    typeof DeviceOrientationEventAny.requestPermission === 'function'
  ) {
    try {
      const res = await DeviceOrientationEventAny.requestPermission();
      if (res === 'granted') return 'granted';
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      const isIos = /iPad|iPhone|iPod/i.test(ua);
      return isIos && res === 'denied' ? 'denied' : 'not_required';
    } catch {
      return 'not_required';
    }
  }
  return 'not_required';
}

export interface HeadingUpTransformSpec {
  mode: 'north_up' | 'heading_up';
  rotationDeg: number;
  bearingDeg: number;
  cumulativeHeadingDeg: number;
  transform: string;
  leafletMapPaneTransform: 'none';
  outerWrapperSizeCss: '150vmax' | '100%';
  transformOrigin: string;
  paneTransformOrigin: string;
  transition: string;
  transitionClassName: string;
  oversizePx: number;
  diagonalPx: number;
  padX: number;
  padY: number;
  widthCss: string;
  heightCss: string;
  marginLeft: string;
  marginTop: string;
  keepBuffer: number;
  mapPaneZIndex: number;
  controlContainerZIndex: number;
  pivotX: number;
  pivotY: number;
  interceptedMapSize: { x: number; y: number };
}

export function computeHeadingUpTransformSpec(
  mode: 'north_up' | 'heading_up' = 'north_up',
  headingDeg: number | null = null,
  _gpsScreenPoint: { x: number; y: number } | null = null,
  viewportSize: { width: number; height: number } = { width: 1280, height: 720 }
): HeadingUpTransformSpec {
  const w = Math.max(320, viewportSize.width || 1280);
  const h = Math.max(320, viewportSize.height || 720);
  const diagonalPx = Math.ceil(Math.hypot(w, h));
  const isHeadingUp = mode === 'heading_up';
  // Ensure oversizePx has the exact same even/odd parity as both w and h (or use exact half-pixel padX/padY)
  // so (w / 2 + padX, h / 2 + padY) === (oversizePx / 2, oversizePx / 2) with 0.000px center drift.
  const rawOversize = Math.ceil(Math.max(diagonalPx, Math.max(w, h) * 1.5) / 2) * 2;
  const oversizePx = isHeadingUp ? rawOversize : Math.max(w, h);
  const padX = isHeadingUp ? (oversizePx - w) / 2 : 0;
  const padY = isHeadingUp ? (oversizePx - h) / 2 : 0;

  const continuousHeading =
    headingDeg !== null && Number.isFinite(headingDeg) ? headingDeg : 0;
  const normalizedHeading = ((continuousHeading % 360) + 360) % 360;
  const rotationDeg = isHeadingUp ? -continuousHeading : 0;

  // Always rotate strictly around the exact viewport center (w / 2, h / 2) / transform-origin: center center
  // so the GPS marker and map tiles share the exact same center pivot and never drift off the road.
  const pivotX = w / 2;
  const pivotY = h / 2;

  return {
    mode,
    rotationDeg,
    bearingDeg: normalizedHeading,
    cumulativeHeadingDeg: continuousHeading,
    transform: isHeadingUp ? `rotate(${rotationDeg.toFixed(2)}deg)` : 'rotate(0deg)',
    leafletMapPaneTransform: 'none',
    outerWrapperSizeCss: isHeadingUp ? '150vmax' : '100%',
    transformOrigin: 'center center',
    paneTransformOrigin: 'center center',
    transition: 'none',
    transitionClassName: '',
    oversizePx,
    diagonalPx,
    padX,
    padY,
    widthCss: isHeadingUp ? '150vmax' : '100%',
    heightCss: isHeadingUp ? '150vmax' : '100%',
    marginLeft: isHeadingUp ? `${-padX}px` : '0px',
    marginTop: isHeadingUp ? `${-padY}px` : '0px',
    keepBuffer: isHeadingUp ? 4 : 2,
    mapPaneZIndex: 10,
    controlContainerZIndex: 1000,
    pivotX,
    pivotY,
    interceptedMapSize: { x: oversizePx, y: oversizePx },
  };
}

export function inverseRotateScreenPointForHeadingUp(
  screenX: number,
  screenY: number,
  spec: HeadingUpTransformSpec
): { x: number; y: number } {
  if (spec.mode !== 'heading_up' || Math.abs(spec.rotationDeg) < 1e-6) {
    return { x: screenX, y: screenY };
  }
  const rad = (-spec.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = screenX - spec.pivotX;
  const dy = screenY - spec.pivotY;
  return {
    x: spec.pivotX + dx * cos - dy * sin,
    y: spec.pivotY + dx * sin + dy * cos,
  };
}

export function inverseRotateScreenDeltaForHeadingUp(
  dx: number,
  dy: number,
  spec: HeadingUpTransformSpec
): { dx: number; dy: number } {
  if (spec.mode !== 'heading_up' || Math.abs(spec.rotationDeg) < 1e-6) {
    return { dx, dy };
  }
  const rad = (-spec.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    dx: dx * cos - dy * sin,
    dy: dx * sin + dy * cos,
  };
}

export function formatCompassHeadingDisplay(headingDeg: number | null): string {
  if (headingDeg === null || !Number.isFinite(headingDeg)) {
    return '---°';
  }
  const norm = Math.round(((headingDeg % 360) + 360) % 360) % 360;
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const dir = dirs[Math.round(norm / 45) % 8];
  return `${String(norm).padStart(3, '0')}° ${dir}`;
}

export interface OfflineMiniMapOriginalEvent {
  touches?: ArrayLike<{ clientX: number; clientY: number }>;
  changedTouches?: ArrayLike<{ clientX: number; clientY: number }>;
  clientX?: number;
  clientY?: number;
  shiftKey?: boolean;
  button?: number;
  cancelable?: boolean;
  preventDefault?: () => void;
  stopPropagation?: () => void;
}

export interface OfflineMiniMapLeafletEvent {
  type: string;
  originalEvent: OfflineMiniMapOriginalEvent;
}

/**
 * Extracts clientX / clientY coordinates from a cross-device mouse or touch Leaflet event.
 * Checks `e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent`
 * with fallback to `changedTouches[0]` on touchend.
 */
export function extractOfflineMiniMapClientPoint(
  e: OfflineMiniMapLeafletEvent
): { clientX: number; clientY: number } | null {
  if (!e || !e.originalEvent) return null;
  const pointer = e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent;
  const resolved =
    pointer && typeof pointer.clientX === 'number' && typeof pointer.clientY === 'number'
      ? pointer
      : e.originalEvent.changedTouches?.[0];
  if (!resolved || typeof resolved.clientX !== 'number' || typeof resolved.clientY !== 'number') {
    return null;
  }
  return {
    clientX: resolved.clientX,
    clientY: resolved.clientY,
  };
}

export interface OfflineMiniMapLeafletController {
  dragging: {
    enable: () => void;
    disable: () => void;
    enabled: () => boolean;
  };
  touchZoom: {
    enable: () => void;
    disable: () => void;
    enabled: () => boolean;
  };
  on: (
    types: string,
    handler: (e: OfflineMiniMapLeafletEvent) => void
  ) => OfflineMiniMapLeafletController;
  off: (
    types?: string,
    handler?: (e: OfflineMiniMapLeafletEvent) => void
  ) => OfflineMiniMapLeafletController;
  fire: (type: string, e: OfflineMiniMapLeafletEvent) => OfflineMiniMapLeafletController;
  hasEventListener: (
    type: string,
    handler?: (e: OfflineMiniMapLeafletEvent) => void
  ) => boolean;
  applyInteractionMode: (
    mode: 'draw_bbox' | 'pan_map',
    handlers: {
      startDraw: (e: OfflineMiniMapLeafletEvent) => void;
      drawBBox: (e: OfflineMiniMapLeafletEvent) => void;
      endDraw: (e: OfflineMiniMapLeafletEvent) => void;
    }
  ) => void;
}

/**
 * Creates a Leaflet-compatible Mini-Map interaction controller supporting:
 * - `map.dragging.enable()` / `map.dragging.disable()`
 * - `map.touchZoom.enable()` / `map.touchZoom.disable()`
 * - `map.on('mousedown touchstart', startDraw)`
 * - `map.on('mousemove touchmove', drawBBox)`
 * - `map.on('mouseup touchend', endDraw)`
 * - `map.off(...)`
 */
export function createOfflineMiniMapLeafletController(): OfflineMiniMapLeafletController {
  let isDraggingEnabled = false;
  let isTouchZoomEnabled = true;
  const listeners = new Map<string, Set<(e: OfflineMiniMapLeafletEvent) => void>>();

  const parseTypes = (types: string): string[] =>
    types
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);

  const controller: OfflineMiniMapLeafletController = {
    dragging: {
      enable() {
        isDraggingEnabled = true;
      },
      disable() {
        isDraggingEnabled = false;
      },
      enabled() {
        return isDraggingEnabled;
      },
    },
    touchZoom: {
      enable() {
        isTouchZoomEnabled = true;
      },
      disable() {
        isTouchZoomEnabled = false;
      },
      enabled() {
        return isTouchZoomEnabled;
      },
    },
    on(types, handler) {
      for (const t of parseTypes(types)) {
        let set = listeners.get(t);
        if (!set) {
          set = new Set();
          listeners.set(t, set);
        }
        set.add(handler);
      }
      return controller;
    },
    off(types, handler) {
      if (!types) {
        listeners.clear();
        return controller;
      }
      for (const t of parseTypes(types)) {
        const set = listeners.get(t);
        if (!set) continue;
        if (handler) {
          set.delete(handler);
        } else {
          set.clear();
        }
      }
      return controller;
    },
    fire(type, e) {
      const set = listeners.get(type);
      if (set) {
        Array.from(set).forEach((fn) => {
          try {
            fn(e);
          } catch {
            // ignore listener error
          }
        });
      }
      return controller;
    },
    hasEventListener(type, handler) {
      const set = listeners.get(type);
      if (!set || set.size === 0) return false;
      if (!handler) return true;
      return set.has(handler);
    },
    applyInteractionMode(mode, handlers) {
      if (mode === 'pan_map') {
        controller.dragging.enable();
        controller.touchZoom.enable();
        controller.off('mousedown touchstart', handlers.startDraw);
        controller.off('mousemove touchmove', handlers.drawBBox);
        controller.off('mouseup touchend', handlers.endDraw);
      } else {
        controller.dragging.disable();
        controller.touchZoom.enable();
        controller.off('mousedown touchstart', handlers.startDraw);
        controller.off('mousemove touchmove', handlers.drawBBox);
        controller.off('mouseup touchend', handlers.endDraw);
        controller.on('mousedown touchstart', handlers.startDraw);
        controller.on('mousemove touchmove', handlers.drawBBox);
        controller.on('mouseup touchend', handlers.endDraw);
      }
    },
  };

  return controller;
}

export type KmzFootprintPreset =
  | 'manual_bbox'
  | 'center_5x5_km'
  | 'center_2x2_km'
  | 'center_10x10_km';

/**
 * Calculates a centered geographic Bounding Box (`North, South, East, West`) for a fixed tactical
 * footprint (e.g., `"Center 5x5 km Grid"`) around `(centerLat, centerLon)`.
 * Does not use physical paper sizes (A4/A3) since KML/KMZ GroundOverlays are scaleless digital coordinates.
 */
export function computeTacticalFootprintBBox(
  centerLat: number,
  centerLon: number,
  widthKm: number = 5,
  heightKm: number = widthKm
): GeographicBBox {
  const safeLat = Math.max(-85, Math.min(85, Number(centerLat) || -7.7055));
  const safeLon = Math.max(-180, Math.min(180, Number(centerLon) || 112.5675));
  const wMeters = Math.max(100, (Number(widthKm) || 5) * 1000);
  const hMeters = Math.max(100, (Number(heightKm) || 5) * 1000);

  const halfHeightMeters = hMeters / 2;
  const halfWidthMeters = wMeters / 2;

  const metersPerDegLat = 111320;
  const cosLat = Math.max(0.1, Math.cos((safeLat * Math.PI) / 180));
  const metersPerDegLon = 111320 * cosLat;

  const deltaLat = halfHeightMeters / metersPerDegLat;
  const deltaLon = halfWidthMeters / metersPerDegLon;

  return {
    northLat: Number(Math.min(85.05, safeLat + deltaLat).toFixed(6)),
    southLat: Number(Math.max(-85.05, safeLat - deltaLat).toFixed(6)),
    westLon: Number(Math.max(-180, safeLon - deltaLon).toFixed(6)),
    eastLon: Number(Math.min(180, safeLon + deltaLon).toFixed(6)),
  };
}

/**
 * Calculates the real-world East-West width (km), North-South height (km), and area (km²)
 * of a geographic Bounding Box (`North, South, East, West`).
 */
export function calculateBBoxDimensionsKm(bbox: GeographicBBox): {
  widthKm: number;
  heightKm: number;
  areaSqKm: number;
} {
  const north = Math.max(bbox.northLat, bbox.southLat);
  const south = Math.min(bbox.northLat, bbox.southLat);
  const east = Math.max(bbox.eastLon, bbox.westLon);
  const west = Math.min(bbox.eastLon, bbox.westLon);

  const midLat = (north + south) / 2;
  const cosLat = Math.max(0.1, Math.cos((midLat * Math.PI) / 180));
  const heightMeters = Math.abs(north - south) * 111320;
  const widthMeters = Math.abs(east - west) * 111320 * cosLat;

  const widthKm = Number((widthMeters / 1000).toFixed(2));
  const heightKm = Number((heightMeters / 1000).toFixed(2));
  const areaSqKm = Number(((widthMeters * heightMeters) / 1_000_000).toFixed(2));

  return {
    widthKm,
    heightKm,
    areaSqKm,
  };
}

// ============================================================================
// MULTI-LAYER RASTER MERGING & BBOX VECTOR INTERSECTION MATH FOR KMZ EXPORT
// ============================================================================

export interface KmzGeographicBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface KmzActiveRasterLayerDescriptor {
  id: string;
  title: string;
  kind: 'tile_layer' | 'image_overlay';
  zIndex: number;
  opacity: number;
  provider?: OnlineTileProvider;
  bounds?: KmzGeographicBounds;
  imageSrc?: string;
  imageElement?: any;
}

export interface DeMercatorImageOverlayPlacement {
  intersects: boolean;
  destX: number;
  destY: number;
  destWidth: number;
  destHeight: number;
  intersectionBounds: KmzGeographicBounds | null;
}

/**
 * Converts a georeferenced raster map's UTM `MapCalibration` into geographic `north, south, east, west`
 * bounds (EPSG:4326 decimal degrees).
 */
export function computeCalibrationLatLonBounds(
  calibration: MapCalibration,
  datum: 'WGS84' | 'DGN95' = 'WGS84'
): KmzGeographicBounds {
  const isSouthHemi = calibration.hemisphere !== 'N';
  const minEasting = Math.min(calibration.upperLeftX, calibration.lowerRightX);
  const maxEasting = Math.max(calibration.upperLeftX, calibration.lowerRightX);
  const minNorthing = Math.min(calibration.upperLeftY, calibration.lowerRightY);
  const maxNorthing = Math.max(calibration.upperLeftY, calibration.lowerRightY);

  const nw = utmToLatLon(minEasting, maxNorthing, calibration.zone, isSouthHemi, datum);
  const ne = utmToLatLon(maxEasting, maxNorthing, calibration.zone, isSouthHemi, datum);
  const sw = utmToLatLon(minEasting, minNorthing, calibration.zone, isSouthHemi, datum);
  const se = utmToLatLon(maxEasting, minNorthing, calibration.zone, isSouthHemi, datum);

  const north = Math.max(nw.lat, ne.lat, sw.lat, se.lat);
  const south = Math.min(nw.lat, ne.lat, sw.lat, se.lat);
  const east = Math.max(nw.lon, ne.lon, sw.lon, se.lon);
  const west = Math.min(nw.lon, ne.lon, sw.lon, se.lon);

  return { north, south, east, west };
}

/**
 * Calculates the exact pixel destination rectangle `(destX, destY, destWidth, destHeight)` for drawing
 * a georeferenced `ImageOverlay` (GeoTIFF / GeoPDF / Offline Raster) onto the De-Mercatorized (`EPSG:4326`)
 * export canvas covering `exportBBox`.
 */
export function computeDeMercatorImageOverlayPlacement(
  exportBBox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds,
  overlayBounds: KmzGeographicBounds,
  finalWidthPx: number,
  finalHeightPx: number
): DeMercatorImageOverlayPlacement {
  const expNorth = 'northLat' in exportBBox ? Math.max(exportBBox.northLat, exportBBox.southLat) : Math.max(exportBBox.north, exportBBox.south);
  const expSouth = 'northLat' in exportBBox ? Math.min(exportBBox.northLat, exportBBox.southLat) : Math.min(exportBBox.north, exportBBox.south);
  const expEast = 'westLon' in exportBBox ? Math.max(exportBBox.westLon, exportBBox.eastLon) : Math.max(exportBBox.west, exportBBox.east);
  const expWest = 'westLon' in exportBBox ? Math.min(exportBBox.westLon, exportBBox.eastLon) : Math.min(exportBBox.west, exportBBox.east);

  const ovNorth = Math.max(overlayBounds.north, overlayBounds.south);
  const ovSouth = Math.min(overlayBounds.north, overlayBounds.south);
  const ovEast = Math.max(overlayBounds.east, overlayBounds.west);
  const ovWest = Math.min(overlayBounds.east, overlayBounds.west);

  const intNorth = Math.min(expNorth, ovNorth);
  const intSouth = Math.max(expSouth, ovSouth);
  const intEast = Math.min(expEast, ovEast);
  const intWest = Math.max(expWest, ovWest);

  const intersects = intNorth > intSouth && intEast > intWest;
  const expGeoW = Math.max(1e-9, expEast - expWest);
  const expGeoH = Math.max(1e-9, expNorth - expSouth);

  const destX = ((ovWest - expWest) / expGeoW) * finalWidthPx;
  const destY = ((expNorth - ovNorth) / expGeoH) * finalHeightPx;
  const destWidth = ((ovEast - ovWest) / expGeoW) * finalWidthPx;
  const destHeight = ((ovNorth - ovSouth) / expGeoH) * finalHeightPx;

  return {
    intersects,
    destX,
    destY,
    destWidth,
    destHeight,
    intersectionBounds: intersects
      ? {
          north: intNorth,
          south: intSouth,
          east: intEast,
          west: intWest,
        }
      : null,
  };
}

/**
 * Builds an ordered list of active raster layers (Online `TileLayer` + Georeferenced GeoTIFF/GeoPDF `ImageOverlay`
 * + any Leaflet raster layers) sorted strictly by ascending `zIndex` order (`10`, `20`, ...).
 */
export function buildOrderedActiveKmzRasterLayers(params: {
  provider?: OnlineTileProvider;
  onlineTitle?: string;
  onlineZIndex?: number;
  onlineOpacity?: number;
  includeOnlineTileLayer?: boolean;
  activeRasterMap?: {
    id: string;
    title: string;
    imageSrc?: string;
    calibration?: MapCalibration;
    isOnlineTopo?: boolean;
  } | null;
  rasterOpacity?: number;
  rasterZIndex?: number;
  additionalRasterLayers?: KmzActiveRasterLayerDescriptor[];
  datum?: 'WGS84' | 'DGN95';
}): KmzActiveRasterLayerDescriptor[] {
  const layers: KmzActiveRasterLayerDescriptor[] = [];
  const includeOnline = params.includeOnlineTileLayer !== false;

  if (includeOnline) {
    const prov = params.provider || 'opentopomap';
    layers.push({
      id: `online-tile-${prov}`,
      title:
        params.onlineTitle ||
        (prov === 'esri_world_imagery'
          ? 'Esri World Imagery (TileLayer)'
          : prov === 'terrain_hillshade'
          ? 'Terrain Hillshade (TileLayer)'
          : prov === 'rbi_big'
          ? 'RBI Indonesia (BIG) (TileLayer)'
          : 'OpenTopoMap (TileLayer)'),
      kind: 'tile_layer',
      zIndex: params.onlineZIndex ?? 10,
      opacity: clampRasterOpacity(params.onlineOpacity ?? 1.0),
      provider: prov,
    });
  }

  if (params.activeRasterMap && !params.activeRasterMap.isOnlineTopo) {
    const bounds = params.activeRasterMap.calibration
      ? computeCalibrationLatLonBounds(params.activeRasterMap.calibration, params.datum || 'WGS84')
      : undefined;
    layers.push({
      id: params.activeRasterMap.id || 'georef-raster-overlay',
      title: params.activeRasterMap.title || 'Georeferenced Raster Overlay',
      kind: 'image_overlay',
      zIndex: params.rasterZIndex ?? 20,
      opacity: clampRasterOpacity(params.rasterOpacity ?? 1.0),
      bounds,
      imageSrc: params.activeRasterMap.imageSrc,
    });
  }

  if (Array.isArray(params.additionalRasterLayers)) {
    for (const extra of params.additionalRasterLayers) {
      if (!extra) continue;
      layers.push({
        ...extra,
        opacity: clampRasterOpacity(extra.opacity ?? 1.0),
        zIndex: Number.isFinite(extra.zIndex) ? extra.zIndex : 25,
      });
    }
  }

  return layers.sort((a, b) => a.zIndex - b.zIndex);
}

function normalizeKmzBounds(
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds
): KmzGeographicBounds {
  if ('northLat' in bbox) {
    return {
      north: Math.max(bbox.northLat, bbox.southLat),
      south: Math.min(bbox.northLat, bbox.southLat),
      east: Math.max(bbox.westLon, bbox.eastLon),
      west: Math.min(bbox.westLon, bbox.eastLon),
    };
  }
  return {
    north: Math.max(bbox.north, bbox.south),
    south: Math.min(bbox.north, bbox.south),
    east: Math.max(bbox.east, bbox.west),
    west: Math.min(bbox.east, bbox.west),
  };
}

/**
 * Checks whether a geographic Point `(lat, lon)` falls inside or on the boundary of `bbox`.
 */
export function doesPointIntersectBBox(
  lat: number,
  lon: number,
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds
): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  const b = normalizeKmzBounds(bbox);
  return lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east;
}

/**
 * Liang-Barsky 2D segment-rectangle intersection check for a geographic segment `(lat1, lon1) -> (lat2, lon2)`
 * against `bbox`.
 */
export function doesSegmentIntersectBBox(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds
): boolean {
  const b = normalizeKmzBounds(bbox);
  const dx = lon2 - lon1;
  const dy = lat2 - lat1;
  const p = [-dx, dx, -dy, dy];
  const q = [lon1 - b.west, b.east - lon1, lat1 - b.south, b.north - lat1];

  let u1 = 0;
  let u2 = 1;

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > u2) return false;
        if (t > u1) u1 = t;
      } else {
        if (t < u1) return false;
        if (t < u2) u2 = t;
      }
    }
  }
  return u1 <= u2;
}

/**
 * Checks whether a Leaflet Polyline `[[lat, lng], ...]` intersects `bbox`
 * (either via a vertex inside the BBox or a line segment crossing the BBox).
 */
export function doesLineStringIntersectBBox(
  latLngs: [number, number][],
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds
): boolean {
  if (!Array.isArray(latLngs) || latLngs.length === 0) return false;
  for (let i = 0; i < latLngs.length; i++) {
    const [lat, lon] = latLngs[i];
    if (doesPointIntersectBBox(lat, lon, bbox)) return true;
    if (i > 0) {
      const [prevLat, prevLon] = latLngs[i - 1];
      if (doesSegmentIntersectBBox(prevLat, prevLon, lat, lon, bbox)) return true;
    }
  }
  return false;
}

function isLatLonInsidePolygonRing(lat: number, lon: number, ringLatLngs: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ringLatLngs.length - 1; i < ringLatLngs.length; j = i++) {
    const yi = ringLatLngs[i][0];
    const xi = ringLatLngs[i][1];
    const yj = ringLatLngs[j][0];
    const xj = ringLatLngs[j][1];

    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Checks whether a Leaflet Polygon `[[lat, lng], ...]` intersects `bbox`
 * (vertex inside BBox, polygon edge crosses BBox, or BBox lies inside the polygon).
 */
export function doesPolygonIntersectBBox(
  latLngs: [number, number][],
  bbox: { northLat: number; southLat: number; westLon: number; eastLon: number } | KmzGeographicBounds
): boolean {
  if (!Array.isArray(latLngs) || latLngs.length < 3) return false;
  const b = normalizeKmzBounds(bbox);

  // 1. Check any vertex or closed ring edge intersecting BBox
  for (let i = 0; i < latLngs.length; i++) {
    const [lat, lon] = latLngs[i];
    if (doesPointIntersectBBox(lat, lon, b)) return true;
    const next = latLngs[(i + 1) % latLngs.length];
    if (doesSegmentIntersectBBox(lat, lon, next[0], next[1], b)) return true;
  }

  // 2. Check if the BBox center or corners lie inside the polygon (for large polygons enclosing the BBox)
  const centerLat = (b.north + b.south) / 2;
  const centerLon = (b.east + b.west) / 2;
  if (isLatLonInsidePolygonRing(centerLat, centerLon, latLngs)) return true;
  if (isLatLonInsidePolygonRing(b.north, b.west, latLngs)) return true;

  return false;
}

// ============================================================================
// DIRECT 1024x1024 GARMIN CHUNK TILE PLACEMENT MATH (AVOID GIANT CANVAS)
// ============================================================================

export interface GarminChunkTilePlacement {
  tile: BBoxTileGridSpec;
  tileBounds: KmzGeographicBounds;
  intersects: boolean;
  destX: number;
  destY: number;
  destWidth: number;
  destHeight: number;
}

/**
 * Calculates the exact geographic bounds (`north, south, east, west` in EPSG:4326 decimal degrees)
 * of a single slippy map XYZ tile `(z, x, y)`.
 */
export function computeTileLatLonBounds(z: number, x: number, y: number): KmzGeographicBounds {
  const nw = tileXYToLatLon(x, y, z);
  const se = tileXYToLatLon(x + 1, y + 1, z);
  return {
    north: Math.max(nw.lat, se.lat),
    south: Math.min(nw.lat, se.lat),
    east: Math.max(nw.lon, se.lon),
    west: Math.min(nw.lon, se.lon),
  };
}

/**
 * Calculates whether a single XYZ `tile` intersects a specific `1024×1024` Garmin chunk (`chunkSlice`)
 * and computes its exact De-Mercatorized (`EPSG:4326` Plate Carrée) destination rectangle
 * `(destX, destY, destWidth, destHeight)` on the small `chunkSlice.widthPx × chunkSlice.heightPx` canvas.
 */
export function computeTilePlacementOnGarminChunk(
  tile: BBoxTileGridSpec,
  chunkSlice: GarminKmz1024SliceSpec
): GarminChunkTilePlacement {
  const tileBounds = computeTileLatLonBounds(tile.z, tile.x, tile.y);
  const chunkNorth = Math.max(chunkSlice.north, chunkSlice.south);
  const chunkSouth = Math.min(chunkSlice.north, chunkSlice.south);
  const chunkEast = Math.max(chunkSlice.east, chunkSlice.west);
  const chunkWest = Math.min(chunkSlice.east, chunkSlice.west);

  const intNorth = Math.min(chunkNorth, tileBounds.north);
  const intSouth = Math.max(chunkSouth, tileBounds.south);
  const intEast = Math.min(chunkEast, tileBounds.east);
  const intWest = Math.max(chunkWest, tileBounds.west);

  const intersects = intNorth > intSouth && intEast > intWest;
  const chunkGeoW = Math.max(1e-9, chunkEast - chunkWest);
  const chunkGeoH = Math.max(1e-9, chunkNorth - chunkSouth);

  const destX = ((tileBounds.west - chunkWest) / chunkGeoW) * chunkSlice.widthPx;
  const destY = ((chunkNorth - tileBounds.north) / chunkGeoH) * chunkSlice.heightPx;
  const destWidth = ((tileBounds.east - tileBounds.west) / chunkGeoW) * chunkSlice.widthPx;
  const destHeight = ((tileBounds.north - tileBounds.south) / chunkGeoH) * chunkSlice.heightPx;

  return {
    tile,
    tileBounds,
    intersects,
    destX,
    destY,
    destWidth,
    destHeight,
  };
}

/**
 * Returns ONLY the XYZ tiles from `tiles` that geographically intersect `chunkSlice`,
 * along with their pre-computed destination rectangles on the `1024×1024` chunk canvas.
 */
export function getIntersectingTilesForGarminChunk(
  chunkSlice: GarminKmz1024SliceSpec,
  tiles: BBoxTileGridSpec[]
): GarminChunkTilePlacement[] {
  if (!Array.isArray(tiles) || tiles.length === 0) return [];
  const placements: GarminChunkTilePlacement[] = [];
  for (const tile of tiles) {
    const placement = computeTilePlacementOnGarminChunk(tile, chunkSlice);
    if (placement.intersects && placement.destWidth > 0 && placement.destHeight > 0) {
      placements.push(placement);
    }
  }
  return placements;
}

export interface GpsOnOffRecenterMapAdapter {
  locate?: (options: {
    watch: boolean;
    enableHighAccuracy: boolean;
    maximumAge: number;
    setView?: boolean;
    maxZoom?: number;
    timeout?: number;
  }) => unknown;
  stopLocate?: () => unknown;
  flyTo?: (latlng: { lat: number; lng: number } | [number, number], zoom: number) => unknown;
  getZoom?: () => number;
}

export interface GpsOnOffRecenterState {
  isGpsActive: boolean;
  isOffCenter: boolean;
  currentGpsLatLng: { lat: number; lng: number } | null;
  hasCenteredFirstFix: boolean;
  shouldShowRecenterButton: boolean;
}

/**
 * Pure state machine controller for the strict GPS "Lokasi" ON/OFF toggle (Battery Saver),
 * conditional "Recenter" button on map `dragstart`, and no-forced-auto-center behavior.
 */
export function createGpsOnOffRecenterController() {
  let isGpsActive = false;
  let isOffCenter = false;
  let currentGpsLatLng: { lat: number; lng: number } | null = null;
  let hasCenteredFirstFix = false;

  const getState = (): GpsOnOffRecenterState => ({
    isGpsActive,
    isOffCenter,
    currentGpsLatLng: currentGpsLatLng ? { ...currentGpsLatLng } : null,
    hasCenteredFirstFix,
    shouldShowRecenterButton: Boolean(isGpsActive && isOffCenter),
  });

  return {
    getState,
    toggleGps(map?: GpsOnOffRecenterMapAdapter | null) {
      if (!isGpsActive) {
        isGpsActive = true;
        isOffCenter = false;
        hasCenteredFirstFix = false;
        map?.locate?.({
          watch: true,
          enableHighAccuracy: true,
          maximumAge: 0,
        });
        return {
          ...getState(),
          action: 'turned_on' as const,
        };
      } else {
        isGpsActive = false;
        isOffCenter = false;
        currentGpsLatLng = null;
        hasCenteredFirstFix = false;
        map?.stopLocate?.();
        return {
          ...getState(),
          action: 'turned_off' as const,
        };
      }
    },
    turnOn(map?: GpsOnOffRecenterMapAdapter | null) {
      isGpsActive = true;
      isOffCenter = false;
      hasCenteredFirstFix = false;
      map?.locate?.({
        watch: true,
        enableHighAccuracy: true,
        maximumAge: 0,
      });
      return getState();
    },
    turnOff(map?: GpsOnOffRecenterMapAdapter | null) {
      isGpsActive = false;
      isOffCenter = false;
      currentGpsLatLng = null;
      hasCenteredFirstFix = false;
      map?.stopLocate?.();
      return getState();
    },
    onDragStart() {
      if (isGpsActive) {
        isOffCenter = true;
      }
      return getState();
    },
    onLocationFound(
      latlng: { lat: number; lng: number },
      map?: GpsOnOffRecenterMapAdapter | null
    ) {
      if (!isGpsActive) {
        return {
          ...getState(),
          shouldFlyTo: false,
          targetZoom: 16,
        };
      }
      currentGpsLatLng = { lat: latlng.lat, lng: latlng.lng };
      const currentZoom = typeof map?.getZoom === 'function' ? map.getZoom() : 16;
      const targetZoom = Math.max(currentZoom, 16);

      if (!hasCenteredFirstFix && !isOffCenter) {
        hasCenteredFirstFix = true;
        map?.flyTo?.(currentGpsLatLng, targetZoom);
        return {
          ...getState(),
          shouldFlyTo: true,
          targetZoom,
        };
      }

      // Requirement 3: NO FORCED AUTO-CENTER on subsequent locationfound updates or while isOffCenter is true
      return {
        ...getState(),
        shouldFlyTo: false,
        targetZoom,
      };
    },
    recenter(map?: GpsOnOffRecenterMapAdapter | null) {
      if (!isGpsActive || !currentGpsLatLng) {
        return {
          ...getState(),
          recentered: false,
          targetZoom: 16,
        };
      }
      const currentZoom = typeof map?.getZoom === 'function' ? map.getZoom() : 16;
      const targetZoom = Math.max(currentZoom, 16);
      isOffCenter = false;
      map?.flyTo?.(currentGpsLatLng, targetZoom);
      return {
        ...getState(),
        recentered: true,
        targetZoom,
      };
    },
  };
}

export type UniversalUploadRouteTarget =
  | 'kml_kmz_parser'
  | 'geopdf_parser'
  | 'geotiff_parser'
  | 'unsupported';

export interface UniversalUploadRouteDecision {
  fileName: string;
  extension: string;
  isSupported: boolean;
  target: UniversalUploadRouteTarget;
  errorMessage: string | null;
}

export const UNIVERSAL_UPLOAD_ACCEPT_ATTR = '.pdf,.tif,.tiff,.kml,.kmz';
export const UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR = 'Format fail tidak didukung';

/**
 * Pure auto-router for the single Universal Upload button in MapManagerModal:
 * - `.kml` or `.kmz` -> pass directly to the KML/KMZ vector parser (`kml_kmz_parser`)
 * - `.pdf` -> pass directly to the GeoPDF raster parser (`geopdf_parser`)
 * - `.tif` or `.tiff` -> pass directly to the GeoTIFF raster parser (`geotiff_parser`)
 * - Any other file -> reject and return `"Format fail tidak didukung"` (`unsupported`)
 */
export function resolveUniversalMapUploadRoute(
  fileName: string
): UniversalUploadRouteDecision {
  const trimmed = (fileName || '').trim();
  const dotIdx = trimmed.lastIndexOf('.');
  const ext = dotIdx >= 0 ? trimmed.slice(dotIdx).toLowerCase() : '';

  if (ext === '.kml' || ext === '.kmz') {
    return {
      fileName: trimmed,
      extension: ext,
      isSupported: true,
      target: 'kml_kmz_parser',
      errorMessage: null,
    };
  }

  if (ext === '.pdf') {
    return {
      fileName: trimmed,
      extension: ext,
      isSupported: true,
      target: 'geopdf_parser',
      errorMessage: null,
    };
  }

  if (ext === '.tif' || ext === '.tiff') {
    return {
      fileName: trimmed,
      extension: ext,
      isSupported: true,
      target: 'geotiff_parser',
      errorMessage: null,
    };
  }

  return {
    fileName: trimmed,
    extension: ext,
    isSupported: false,
    target: 'unsupported',
    errorMessage: UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR,
  };
}

export interface DesktopLearningEnvironmentInput {
  viewportWidth: number;
  viewportHeight?: number;
  isCapacitorNative?: boolean;
  userAgent?: string;
  isCoarsePointer?: boolean;
}

/**
 * Evaluates whether the "Belajar" (Learning/Education) feature is allowed to render:
 * - Strictly Desktop-Only (Web/PWA on PC/Laptop with viewportWidth >= 1024px).
 * - Completely hidden/disabled on Smartphones (both mobile browsers and Capacitor Android/iOS native APK),
 *   even when a smartphone is rotated to landscape mode.
 */
export function isDesktopLearningEnvironment(
  input: DesktopLearningEnvironmentInput
): boolean {
  if (input.isCapacitorNative) {
    return false;
  }

  if (!Number.isFinite(input.viewportWidth) || input.viewportWidth < 1024) {
    return false;
  }

  const ua = (input.userAgent || '').toLowerCase();
  const isMobileUa =
    /android|webos|iphone|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
  if (isMobileUa) {
    return false;
  }

  if (input.isCoarsePointer) {
    return false;
  }

  return true;
}

export interface RightSidebarMapToolOption {
  id: 'pan' | 'ruler' | 'add_waypoint' | 'draw_route' | 'draw_area' | 'erase_feature';
  shortLabel: string;
  fullTitle: string;
  isDanger?: boolean;
}

export const RIGHT_SIDEBAR_MAP_TOOLS: readonly RightSidebarMapToolOption[] = [
  {
    id: 'pan',
    shortLabel: 'Geser',
    fullTitle: 'Navigasi / Geser Peta (Pan & Zoom)',
  },
  {
    id: 'ruler',
    shortLabel: 'Ukur',
    fullTitle: 'Penggaris Ukur Jarak & Azimuth (Measure)',
  },
  {
    id: 'add_waypoint',
    shortLabel: '+WP',
    fullTitle: '+ Tambah Waypoint / Landmark',
  },
  {
    id: 'draw_route',
    shortLabel: 'Jalur',
    fullTitle: 'Gambar Jalur / Rute / Track / Line',
  },
  {
    id: 'draw_area',
    shortLabel: 'Area',
    fullTitle: 'Gambar Poligon & Luas Area',
  },
] as const;

export interface RightSidebarToolsMenuState {
  isToolsMenuOpen: boolean;
  toggleIcon: 'plus' | 'x';
  hasActiveNonPanTool: boolean;
  showActiveIndicatorDot: boolean;
  isDangerToolActive: boolean;
  activeToolId: string;
}

/**
 * Computes the Gaia GPS-style Right Side Menu `+` / `X` toggle state and active tool badge visibility.
 */
export function computeRightSidebarToolsMenuState(
  activeTool: string,
  isToolsMenuOpen: boolean
): RightSidebarToolsMenuState {
  const normalizedTool = (activeTool || 'pan').trim();
  const hasActiveNonPanTool = normalizedTool !== 'pan';
  const isDangerToolActive = normalizedTool === 'erase_feature';
  return {
    isToolsMenuOpen: Boolean(isToolsMenuOpen),
    toggleIcon: isToolsMenuOpen ? 'x' : 'plus',
    hasActiveNonPanTool,
    showActiveIndicatorDot: !isToolsMenuOpen && hasActiveNonPanTool,
    isDangerToolActive,
    activeToolId: normalizedTool,
  };
}

export type GaiaDataFilterCategory = 'all' | 'point' | 'line' | 'area';

export interface GaiaDataFilterOption {
  id: GaiaDataFilterCategory;
  label: string;
}

export const GAIA_DATA_FILTER_OPTIONS: readonly GaiaDataFilterOption[] = [
  { id: 'all', label: 'Semua' },
  { id: 'point', label: 'Titik' },
  { id: 'line', label: 'Garis' },
  { id: 'area', label: 'Area' },
] as const;

const INDONESIAN_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const INDONESIAN_SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Resolves a valid ISO `createdAt` timestamp for any geospatial item.
 * If `createdAt` is missing, attempts to extract a 13-digit epoch ms timestamp from `id`
 * or falls back to `fallbackIso` (default `'2026-11-01T08:00:00.000Z'`).
 */
export function resolveGeospatialItemCreatedAt(
  createdAt?: string | null,
  itemId?: string,
  fallbackIso: string = '2026-11-01T08:00:00.000Z'
): string {
  if (createdAt && typeof createdAt === 'string') {
    const parsed = Date.parse(createdAt);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  if (itemId && typeof itemId === 'string') {
    const m = itemId.match(/(\d{13})/);
    if (m) {
      const ts = Number(m[1]);
      if (Number.isFinite(ts) && ts > 946684800000 && ts < 4102444800000) {
        return new Date(ts).toISOString();
      }
    }
  }
  const fbParsed = Date.parse(fallbackIso);
  return Number.isFinite(fbParsed) ? new Date(fbParsed).toISOString() : '2026-11-01T08:00:00.000Z';
}

/**
 * Formats an ISO timestamp into deterministic Indonesian Month-Year (`Desember 2026`, `November 2026`)
 * and short date (`30 Nov 2026`) using UTC components so tests & browsers match across timezones.
 */
export function formatIndonesianMonthYearLabel(isoOrDate?: string | number | Date | null): {
  monthYearKey: string;
  monthYearLabel: string;
  shortDateLabel: string;
  timestampMs: number;
} {
  let ts = typeof isoOrDate === 'number' ? isoOrDate : isoOrDate instanceof Date ? isoOrDate.getTime() : Date.parse(String(isoOrDate || ''));
  if (!Number.isFinite(ts)) {
    ts = Date.parse('2026-11-01T08:00:00.000Z');
  }
  const d = new Date(ts);
  const year = d.getUTCFullYear();
  const monthIdx = d.getUTCMonth(); // 0..11
  const day = d.getUTCDate();
  const monthName = INDONESIAN_MONTH_NAMES[monthIdx] || 'November';
  const shortMonth = INDONESIAN_SHORT_MONTH_NAMES[monthIdx] || 'Nov';
  const paddedMonth = String(monthIdx + 1).padStart(2, '0');

  return {
    monthYearKey: `${year}-${paddedMonth}`,
    monthYearLabel: `${monthName} ${year}`,
    shortDateLabel: `${day} ${shortMonth} ${year}`,
    timestampMs: ts,
  };
}

export interface GaiaDataChronologicalItem<
  TWaypoint = any,
  TRoute = any,
  TArea = any
> {
  id: string;
  kind: 'point' | 'line' | 'area';
  name: string;
  createdAt: string;
  timestampMs: number;
  monthYearKey: string;
  monthYearLabel: string;
  shortDateLabel: string;
  metadataText: string;
  visible: boolean;
  iconColorHex: string;
  isLandmark?: boolean;
  waypoint?: TWaypoint;
  route?: TRoute;
  area?: TArea;
}

export interface GaiaDataMonthGroup<
  TWaypoint = any,
  TRoute = any,
  TArea = any
> {
  monthYearKey: string;
  monthYearLabel: string;
  items: GaiaDataChronologicalItem<TWaypoint, TRoute, TArea>[];
}

export interface BuildGaiaChronologicalDataInput<
  TWaypoint extends {
    id: string;
    name: string;
    utmEasting: number;
    utmNorthing: number;
    elevationMeters?: number | null;
    color?: string;
    isCustom?: boolean;
    visible?: boolean;
    createdAt?: string;
  },
  TRoute extends {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    totalDistanceMeters: number;
    createdAt?: string;
    points?: Array<{ easting: number; northing: number }>;
    slopeSummary?: {
      totalDistance3DMeters?: number;
      elevationGainMeters?: number;
      maxSlopeAngleDeg?: number | null;
      hasDangerSlope?: boolean;
    } | null;
  },
  TArea extends {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    areaHectares: number;
    areaSqKm: number;
    areaSqMeters: number;
    createdAt?: string;
  }
> {
  customWaypoints: TWaypoint[];
  builtinWaypoints?: TWaypoint[];
  routes: TRoute[];
  areas: TArea[];
  filter?: GaiaDataFilterCategory;
  gpsLocation?: { lat: number; lon: number } | null;
  referenceUtm?: [number, number] | null;
  zone?: number;
  isSouthHemi?: boolean;
}

/**
 * Formats a compact distance string (`840 m` or `1.42 km`).
 */
export function formatGaiaItemDistanceMeters(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return '0 m';
  if (distanceMeters >= 1000) {
    return `${(distanceMeters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(distanceMeters)} m`;
}

/**
 * Builds the chronological, newest-first list of saved items grouped by Indonesian Month & Year
 * for the Gaia GPS-style "Data" screen.
 */
export function buildGaiaChronologicalDataGroups<
  TWaypoint extends {
    id: string;
    name: string;
    utmEasting: number;
    utmNorthing: number;
    elevationMeters?: number | null;
    color?: string;
    isCustom?: boolean;
    visible?: boolean;
    createdAt?: string;
  },
  TRoute extends {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    totalDistanceMeters: number;
    createdAt?: string;
    points?: Array<{ easting: number; northing: number }>;
    slopeSummary?: {
      totalDistance3DMeters?: number;
      elevationGainMeters?: number;
      maxSlopeAngleDeg?: number | null;
      hasDangerSlope?: boolean;
    } | null;
  },
  TArea extends {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    areaHectares: number;
    areaSqKm: number;
    areaSqMeters: number;
    createdAt?: string;
  }
>(
  input: BuildGaiaChronologicalDataInput<TWaypoint, TRoute, TArea>
): {
  allItems: GaiaDataChronologicalItem<TWaypoint, TRoute, TArea>[];
  filteredItems: GaiaDataChronologicalItem<TWaypoint, TRoute, TArea>[];
  groups: GaiaDataMonthGroup<TWaypoint, TRoute, TArea>[];
  counts: { all: number; point: number; line: number; area: number };
} {
  const zone = input.zone || 49;
  const isSouthHemi = input.isSouthHemi !== undefined ? input.isSouthHemi : true;
  const filter: GaiaDataFilterCategory = input.filter || 'all';

  let refUtm: [number, number] | null = input.referenceUtm ?? null;
  if (input.gpsLocation && Number.isFinite(input.gpsLocation.lat) && Number.isFinite(input.gpsLocation.lon)) {
    refUtm = latLonToUtm(input.gpsLocation.lat, input.gpsLocation.lon, zone, isSouthHemi);
  }

  const allItems: GaiaDataChronologicalItem<TWaypoint, TRoute, TArea>[] = [];

  const processWaypoint = (wp: TWaypoint, isLandmark: boolean, fallbackIso: string) => {
    const resolvedIso = resolveGeospatialItemCreatedAt(wp.createdAt, wp.id, fallbackIso);
    const dt = formatIndonesianMonthYearLabel(resolvedIso);
    let telemetryPart = `${Math.round(wp.utmEasting)}mE, ${Math.round(wp.utmNorthing)}mN`;
    if (refUtm) {
      const dx = wp.utmEasting - refUtm[0];
      const dy = wp.utmNorthing - refUtm[1];
      const distM = Math.hypot(dx, dy);
      let azDeg = Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
      if (azDeg < 0) azDeg += 360;
      const azPadded = String(azDeg % 360).padStart(3, '0');
      telemetryPart = `${formatGaiaItemDistanceMeters(distM)} • Az ${azPadded}°`;
    }
    const elevPart =
      wp.elevationMeters !== undefined && wp.elevationMeters !== null && Number.isFinite(wp.elevationMeters)
        ? ` • ${Math.round(wp.elevationMeters)} mdpl`
        : '';

    allItems.push({
      id: wp.id,
      kind: 'point',
      name: wp.name,
      createdAt: resolvedIso,
      timestampMs: dt.timestampMs,
      monthYearKey: dt.monthYearKey,
      monthYearLabel: dt.monthYearLabel,
      shortDateLabel: dt.shortDateLabel,
      metadataText: `${dt.shortDateLabel} • ${telemetryPart}${elevPart}`,
      visible: wp.visible !== false,
      iconColorHex: '#ef4444', // Red pin for Titik/Waypoint
      isLandmark,
      waypoint: wp,
    });
  };

  for (const wp of input.customWaypoints || []) {
    processWaypoint(wp, false, '2026-11-15T08:00:00.000Z');
  }
  for (const lm of input.builtinWaypoints || []) {
    if ((input.customWaypoints || []).some((c) => c.id === lm.id)) continue;
    processWaypoint(lm, true, '2025-02-01T08:00:00.000Z');
  }

  for (const rt of input.routes || []) {
    const resolvedIso = resolveGeospatialItemCreatedAt(rt.createdAt, rt.id, '2025-02-01T08:00:00.000Z');
    const dt = formatIndonesianMonthYearLabel(resolvedIso);
    const distM =
      rt.slopeSummary?.totalDistance3DMeters && rt.slopeSummary.totalDistance3DMeters > 0
        ? rt.slopeSummary.totalDistance3DMeters
        : rt.totalDistanceMeters;
    const distPart = formatGaiaItemDistanceMeters(distM);
    const gainM = rt.slopeSummary?.elevationGainMeters;
    const gainPart =
      typeof gainM === 'number' && Number.isFinite(gainM) && gainM >= 0
        ? ` • +${Math.round(gainM)} m`
        : rt.points && rt.points.length > 0
        ? ` • ${rt.points.length} ttk`
        : '';

    allItems.push({
      id: rt.id,
      kind: 'line',
      name: rt.name,
      createdAt: resolvedIso,
      timestampMs: dt.timestampMs,
      monthYearKey: dt.monthYearKey,
      monthYearLabel: dt.monthYearLabel,
      shortDateLabel: dt.shortDateLabel,
      metadataText: `${dt.shortDateLabel} • ${distPart}${gainPart}`,
      visible: rt.visible !== false,
      iconColorHex: '#10b981', // Cyan/Green route silhouette for Garis/Route/Tracklog
      route: rt,
    });
  }

  for (const ar of input.areas || []) {
    const resolvedIso = resolveGeospatialItemCreatedAt(ar.createdAt, ar.id, '2025-02-01T08:00:00.000Z');
    const dt = formatIndonesianMonthYearLabel(resolvedIso);
    const areaPart =
      ar.areaHectares >= 100
        ? `${ar.areaSqKm.toFixed(2)} km² (${ar.areaHectares.toFixed(1)} ha)`
        : `${ar.areaHectares.toFixed(2)} ha (${ar.areaSqKm.toFixed(2)} km²)`;

    allItems.push({
      id: ar.id,
      kind: 'area',
      name: ar.name,
      createdAt: resolvedIso,
      timestampMs: dt.timestampMs,
      monthYearKey: dt.monthYearKey,
      monthYearLabel: dt.monthYearLabel,
      shortDateLabel: dt.shortDateLabel,
      metadataText: `${dt.shortDateLabel} • ${areaPart}`,
      visible: ar.visible !== false,
      iconColorHex: '#f59e0b', // Amber polygon icon for Area
      area: ar,
    });
  }

  // Sort all items newest first (descending timestampMs)
  allItems.sort((a, b) => b.timestampMs - a.timestampMs);

  const counts = {
    all: allItems.length,
    point: allItems.filter((i) => i.kind === 'point').length,
    line: allItems.filter((i) => i.kind === 'line').length,
    area: allItems.filter((i) => i.kind === 'area').length,
  };

  const filteredItems =
    filter === 'all' ? allItems : allItems.filter((item) => item.kind === filter);

  const groupMap = new Map<string, GaiaDataMonthGroup<TWaypoint, TRoute, TArea>>();
  for (const item of filteredItems) {
    let grp = groupMap.get(item.monthYearKey);
    if (!grp) {
      grp = {
        monthYearKey: item.monthYearKey,
        monthYearLabel: item.monthYearLabel,
        items: [],
      };
      groupMap.set(item.monthYearKey, grp);
    }
    grp.items.push(item);
  }

  const groups = Array.from(groupMap.values());
  return {
    allItems,
    filteredItems,
    groups,
    counts,
  };
}

// ============================================================================
// EXACT WEB MERCATOR (EPSG:3857) STITCH / CROP & ZERO-OFFSET RASTER ALIGNMENT
// ============================================================================

export type WebMercatorStitchCropMode = 'exact_crop' | 'tile_grid_bounds';

export interface WebMercatorStitchCropSpec {
  mode: WebMercatorStitchCropMode;
  zoom: number;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
  cols: number;
  rows: number;
  tileOriginPx: { x: number; y: number };
  nwPx: { x: number; y: number };
  sePx: { x: number; y: number };
  stitchedGridWidthPx: number;
  stitchedGridHeightPx: number;
  /** Exact source crop rectangle inside the stitched tile canvas (in Web Mercator EPSG:3857 pixels) */
  cropRect: {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
  };
  /** Final exported image pixel dimensions (after optional maxDimension safety cap) */
  outputWidthPx: number;
  outputHeightPx: number;
  /** Exact geographic bounds guaranteed to match the output canvas pixel edges 1:1 */
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  /** Outer geographic edges of the full downloaded tile grid (xMin, yMin) -> (xMax + 1, yMax + 1) */
  tileGridBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  /** Leaflet L.imageOverlay bounds tuple: [[south, west], [north, east]] */
  leafletBounds: [[number, number], [number, number]];
  /** Calibrated EPSG:3857 MapCalibration locked to the exact saved bounds & pixel dimensions */
  calibration: MapCalibration;
}

/**
 * Computes exact Web Mercator (EPSG:3857) pixel coordinates for stitching and cropping
 * basemap tiles at zoom `z` so saved raster bounds align 100% (0.0m drift) with GPS,
 * tracklogs, online tiles, and GeoPDFs:
 *
 * - `'exact_crop'` (default): Crops the stitched tile canvas precisely to
 *   `(nwPx.x - tileOriginPx.x, nwPx.y - tileOriginPx.y, sePx.x - nwPx.x, sePx.y - nwPx.y)`
 *   and pairs it with the exact requested `[[south, west], [north, east]]` bounds.
 * - `'tile_grid_bounds'`: Keeps the uncropped stitched tile grid and computes exact
 *   outer tile-grid bounds from `tileXYToLatLon(xMin, yMin, z)` and
 *   `tileXYToLatLon(xMax + 1, yMax + 1, z)`.
 *
 * Never mixes uncropped tile-grid pixels with requested bounding-box coordinates,
 * and never uses linear latitude interpolation to crop Web Mercator tiles.
 */
export function computeWebMercatorStitchCropSpec(
  bbox: {
    north?: number;
    south?: number;
    east?: number;
    west?: number;
    northLat?: number;
    southLat?: number;
    eastLon?: number;
    westLon?: number;
  },
  zoom: number,
  options?: {
    mode?: WebMercatorStitchCropMode;
    maxDimension?: number;
    name?: string;
    description?: string;
  }
): WebMercatorStitchCropSpec {
  const mode: WebMercatorStitchCropMode = options?.mode || 'exact_crop';
  const z = Math.max(0, Math.min(20, Math.round(zoom)));
  const maxTileIdx = Math.pow(2, z) - 1;

  const rawN = bbox.north ?? bbox.northLat ?? -7.65;
  const rawS = bbox.south ?? bbox.southLat ?? -7.75;
  const rawE = bbox.east ?? bbox.eastLon ?? 112.62;
  const rawW = bbox.west ?? bbox.westLon ?? 112.52;

  const reqNorth = Math.max(rawN, rawS);
  const reqSouth = Math.min(rawN, rawS);
  const reqEast = Math.max(rawE, rawW);
  const reqWest = Math.min(rawE, rawW);

  const nwPx = projectLatLngToWebMercatorPixel({ lat: reqNorth, lng: reqWest }, z);
  const sePx = projectLatLngToWebMercatorPixel({ lat: reqSouth, lng: reqEast }, z);

  const xMin = Math.max(0, Math.min(maxTileIdx, Math.floor(Math.min(nwPx.x, sePx.x) / 256)));
  const yMin = Math.max(0, Math.min(maxTileIdx, Math.floor(Math.min(nwPx.y, sePx.y) / 256)));
  const xMax = Math.max(
    xMin,
    Math.min(maxTileIdx, Math.floor((Math.max(nwPx.x, sePx.x) - 1e-9) / 256))
  );
  const yMax = Math.max(
    yMin,
    Math.min(maxTileIdx, Math.floor((Math.max(nwPx.y, sePx.y) - 1e-9) / 256))
  );

  const cols = xMax - xMin + 1;
  const rows = yMax - yMin + 1;
  const tileOriginPx = { x: xMin * 256, y: yMin * 256 };
  const stitchedGridWidthPx = cols * 256;
  const stitchedGridHeightPx = rows * 256;

  const gridNw = tileXYToLatLon(xMin, yMin, z);
  const gridSe = tileXYToLatLon(xMax + 1, yMax + 1, z);
  const tileGridBounds = {
    north: Math.max(gridNw.lat, gridSe.lat),
    south: Math.min(gridNw.lat, gridSe.lat),
    east: Math.max(gridNw.lon, gridSe.lon),
    west: Math.min(gridNw.lon, gridSe.lon),
  };

  let sx: number;
  let sy: number;
  let sw: number;
  let sh: number;
  let matchedBounds: { north: number; south: number; east: number; west: number };

  if (mode === 'tile_grid_bounds') {
    sx = 0;
    sy = 0;
    sw = stitchedGridWidthPx;
    sh = stitchedGridHeightPx;
    matchedBounds = { ...tileGridBounds };
  } else {
    sx = Math.max(0, nwPx.x - tileOriginPx.x);
    sy = Math.max(0, nwPx.y - tileOriginPx.y);
    sw = Math.max(1, sePx.x - nwPx.x);
    sh = Math.max(1, sePx.y - nwPx.y);
    matchedBounds = {
      north: reqNorth,
      south: reqSouth,
      east: reqEast,
      west: reqWest,
    };
  }

  const rawOutW = Math.max(1, Math.round(sw));
  const rawOutH = Math.max(1, Math.round(sh));
  const capped = options?.maxDimension
    ? computeCappedRasterImportDimensions(rawOutW, rawOutH, options.maxDimension)
    : { width: rawOutW, height: rawOutH };

  const centerLat = (matchedBounds.north + matchedBounds.south) / 2;
  const centerLon = (matchedBounds.east + matchedBounds.west) / 2;
  const zone = Math.max(1, Math.min(60, Math.floor((centerLon + 180) / 6) + 1));
  const isSouthHemi = centerLat < 0;

  const [ulE, ulN] = latLonToUtm(matchedBounds.north, matchedBounds.west, zone, isSouthHemi);
  const [urE, urN] = latLonToUtm(matchedBounds.north, matchedBounds.east, zone, isSouthHemi);
  const [llE, llN] = latLonToUtm(matchedBounds.south, matchedBounds.west, zone, isSouthHemi);
  const [lrE, lrN] = latLonToUtm(matchedBounds.south, matchedBounds.east, zone, isSouthHemi);

  const minE = Math.min(ulE, urE, llE, lrE);
  const maxE = Math.max(ulE, urE, llE, lrE);
  const minN = Math.min(ulN, urN, llN, lrN);
  const maxN = Math.max(ulN, urN, llN, lrN);

  const widthMeters = Math.max(1, maxE - minE);
  const heightMeters = Math.max(1, maxN - minN);
  const pixelsPerKm = Number(
    ((((capped.width / widthMeters) + (capped.height / heightMeters)) / 2) * 1000).toFixed(3)
  );
  const bboxAreaSqKm = Number(((widthMeters * heightMeters) / 1_000_000).toFixed(4));

  const calibration: MapCalibration = {
    name: options?.name || `Offline Stitched Raster (Z${z})`,
    description:
      options?.description ||
      `Web Mercator EPSG:3857 Stitched Raster (${mode}) Z${z}`,
    upperLeftX: minE,
    upperLeftY: maxN,
    lowerRightX: maxE,
    lowerRightY: minN,
    widthPixels: capped.width,
    heightPixels: capped.height,
    westLongitude: formatDMS(matchedBounds.west, false),
    northLatitude: formatDMS(matchedBounds.north, true),
    eastLongitude: formatDMS(matchedBounds.east, false),
    southLatitude: formatDMS(matchedBounds.south, true),
    ulCornerLongitude: formatDMS(matchedBounds.west, false),
    ulCornerLatitude: formatDMS(matchedBounds.north, true),
    urCornerLongitude: formatDMS(matchedBounds.east, false),
    urCornerLatitude: formatDMS(matchedBounds.north, true),
    lrCornerLongitude: formatDMS(matchedBounds.east, false),
    lrCornerLatitude: formatDMS(matchedBounds.south, true),
    llCornerLongitude: formatDMS(matchedBounds.west, false),
    llCornerLatitude: formatDMS(matchedBounds.south, true),
    projDesc: `WGS 84 / Pseudo-Mercator (EPSG:3857) • UTM ${zone}${isSouthHemi ? 'S' : 'N'}`,
    projDatum: 'WGS84',
    projUnits: 'meters',
    epsgCode: 'EPSG:3857',
    bboxAreaSqKm,
    zone,
    hemisphere: isSouthHemi ? 'S' : 'N',
    magneticDeclinationDeg: 0.7833,
    pixelRef0: [0, 0],
    pixelRef1: [capped.width, capped.height],
    utmRef0: [minE, maxN],
    utmRef1: [maxE, minN],
    pixelsPerKm,
    datum: 'WGS84',
    geoBounds: { ...matchedBounds },
    projectionMode: 'EPSG:3857',
  };

  return {
    mode,
    zoom: z,
    xMin,
    yMin,
    xMax,
    yMax,
    cols,
    rows,
    tileOriginPx,
    nwPx,
    sePx,
    stitchedGridWidthPx,
    stitchedGridHeightPx,
    cropRect: { sx, sy, sw, sh },
    outputWidthPx: capped.width,
    outputHeightPx: capped.height,
    bounds: matchedBounds,
    tileGridBounds,
    leafletBounds: [
      [matchedBounds.south, matchedBounds.west],
      [matchedBounds.north, matchedBounds.east],
    ],
    calibration,
  };
}

export interface PrintStudioPureViewportCropSpec {
  /** Exact pixel crop rectangle inside the Print Studio export canvas covering ONLY the map viewport (excluding margins, header, collar & legend) */
  cropRect: {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
  };
  /** Exact 4-corner geographic bounds matching the pure map viewport */
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  /** Exact Web Mercator (EPSG:3857) world pixel coordinates of the viewport corners at zoom `zoom` */
  webMercatorPixels: {
    zoom: number;
    nwPx: { x: number; y: number };
    sePx: { x: number; y: number };
  };
  /** Leaflet L.imageOverlay bounds tuple [[south, west], [north, east]] */
  leafletBounds: [[number, number], [number, number]];
  /** Calibration patch for the saved Catalog Raster locked 1:1 to the pure cropped viewport */
  calibrationPatch: {
    upperLeftX: number;
    upperLeftY: number;
    lowerRightX: number;
    lowerRightY: number;
    widthPixels: number;
    heightPixels: number;
    pixelRef0: [number, number];
    pixelRef1: [number, number];
    utmRef0: [number, number];
    utmRef1: [number, number];
    pixelsPerKm: number;
    zone: number;
    hemisphere: 'N' | 'S';
    datum: GeodeticDatum;
    geoBounds: {
      north: number;
      south: number;
      east: number;
      west: number;
    };
    projectionMode: 'UTM';
    isPreWarped: true;
    affineModel: undefined;
    canvasTransform: undefined;
  };
}

/**
 * Computes the exact pure map viewport crop rectangle inside a Print Studio A4/A3 canvas
 * (excluding paper margins, top title header, coordinate collar, and bottom legend) paired with
 * exact 4-corner geographic `LatLngBounds` (`[[south, west], [north, east]]`), Web Mercator
 * corner pixel projections, and UTM calibration so auto-saved catalog maps align with 0.0m drift
 * against GPS, tracklogs, and online basemaps.
 */
export function computePrintStudioPureViewportCropSpec(
  printDims: Pick<HighDpiPrintDimensions, 'dpiScale' | 'widthPx' | 'heightPx' | 'mapFrameLogical'>,
  boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
  zone: number = 49,
  isSouthHemi: boolean = true,
  datum: GeodeticDatum = 'WGS84',
  referenceZoom: number = 15
): PrintStudioPureViewportCropSpec {
  const sx = Math.max(0, Math.round(printDims.mapFrameLogical.left * printDims.dpiScale));
  const sy = Math.max(0, Math.round(printDims.mapFrameLogical.top * printDims.dpiScale));
  const sw = Math.max(
    1,
    Math.min(
      printDims.widthPx - sx,
      Math.round(printDims.mapFrameLogical.width * printDims.dpiScale)
    )
  );
  const sh = Math.max(
    1,
    Math.min(
      printDims.heightPx - sy,
      Math.round(printDims.mapFrameLogical.height * printDims.dpiScale)
    )
  );

  const z = Math.max(0, Math.min(20, Math.round(referenceZoom)));
  const geoBounds = resolvePrintCanvasGeodeticBounds(
    boundsUtm,
    zone,
    isSouthHemi,
    datum,
    'EPSG:3857'
  );
  const north = geoBounds.north;
  const south = geoBounds.south;
  const east = geoBounds.east;
  const west = geoBounds.west;
  const nwPx = projectLatLngToWebMercatorPixel({ lat: north, lng: west }, z);
  const sePx = projectLatLngToWebMercatorPixel({ lat: south, lng: east }, z);
  const minWmX = nwPx.x;
  const maxWmX = sePx.x;
  const minWmY = nwPx.y;
  const maxWmY = sePx.y;

  const widthMeters = Math.max(1, boundsUtm.maxE - boundsUtm.minE);
  const heightMeters = Math.max(1, boundsUtm.maxN - boundsUtm.minN);
  const pixelsPerKm = Number(
    ((((sw / widthMeters) + (sh / heightMeters)) / 2) * 1000).toFixed(3)
  );

  return {
    cropRect: { sx, sy, sw, sh },
    bounds: { north, south, east, west },
    webMercatorPixels: {
      zoom: z,
      nwPx: { x: minWmX, y: minWmY },
      sePx: { x: maxWmX, y: maxWmY },
    },
    leafletBounds: [
      [south, west],
      [north, east],
    ],
    calibrationPatch: {
      upperLeftX: boundsUtm.minE,
      upperLeftY: boundsUtm.maxN,
      lowerRightX: boundsUtm.maxE,
      lowerRightY: boundsUtm.minN,
      widthPixels: sw,
      heightPixels: sh,
      pixelRef0: [0, 0],
      pixelRef1: [sw, sh],
      utmRef0: [boundsUtm.minE, boundsUtm.maxN],
      utmRef1: [boundsUtm.maxE, boundsUtm.minN],
      pixelsPerKm,
      zone,
      hemisphere: isSouthHemi ? 'S' : 'N',
      datum,
      geoBounds: { north, south, east, west },
      projectionMode: 'UTM',
      isPreWarped: true,
      affineModel: undefined,
      canvasTransform: undefined,
    },
  };
}

export interface ZeroOffsetLeafletImageOverlaySpec {
  url: string;
  leafletBounds: [[number, number], [number, number]];
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  options: ReturnType<typeof buildCrispImageOverlayOptions>;
  cssStyle: {
    padding: number;
    margin: number;
    border: number;
    outline: 'none';
    boxSizing: 'content-box';
    left: number;
    top: number;
  };
}

/**
 * Builds an exact `L.imageOverlay(url, [[south, west], [north, east]], options)` specification
 * with strictly zero CSS padding, margin, or border offset so toggling between Online Basemap,
 * GeoPDF, and Offline Cached Map keeps GPS markers and tracklogs locked on the exact same road pixel.
 */
export function buildZeroOffsetLeafletImageOverlaySpec(
  url: string,
  bounds:
    | { north: number; south: number; east: number; west: number }
    | [[number, number], [number, number]],
  options?: {
    opacity?: number;
    zIndex?: number;
    interactive?: boolean;
    className?: string;
  }
): ZeroOffsetLeafletImageOverlaySpec {
  let north: number;
  let south: number;
  let east: number;
  let west: number;

  if (Array.isArray(bounds)) {
    south = Math.min(bounds[0][0], bounds[1][0]);
    north = Math.max(bounds[0][0], bounds[1][0]);
    west = Math.min(bounds[0][1], bounds[1][1]);
    east = Math.max(bounds[0][1], bounds[1][1]);
  } else {
    north = Math.max(bounds.north, bounds.south);
    south = Math.min(bounds.north, bounds.south);
    east = Math.max(bounds.east, bounds.west);
    west = Math.min(bounds.east, bounds.west);
  }

  return {
    url,
    leafletBounds: [
      [south, west],
      [north, east],
    ],
    bounds: { north, south, east, west },
    options: buildCrispImageOverlayOptions(options),
    cssStyle: {
      padding: 0,
      margin: 0,
      border: 0,
      outline: 'none',
      boxSizing: 'content-box',
      left: 0,
      top: 0,
    },
  };
}

/**
 * Extracts ONLY the specified crop rectangle `(sx, sy, sw, sh)` from a source `<canvas>`
 * onto an isolated temporary canvas (respecting `maxDimension` safety cap), exports to
 * `image/webp` (fallback `image/jpeg` / `image/png`) at `0.82` quality, and immediately
 * releases temporary canvas RAM (`canvas.width = 0; canvas.height = 0;`).
 */
export function extractPureCroppedCanvasDataUrl(
  sourceCanvas: HTMLCanvasElement,
  cropRect: { sx: number; sy: number; sw: number; sh: number },
  options?: {
    maxDimension?: number;
    quality?: number;
  }
): {
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
} {
  const maxDim = options?.maxDimension ?? resolveMaxRasterImportDimension();
  const quality = options?.quality ?? RASTER_IMPORT_EXPORT_QUALITY;
  const capped = computeCappedRasterImportDimensions(
    Math.max(1, Math.round(cropRect.sw)),
    Math.max(1, Math.round(cropRect.sh)),
    maxDim
  );

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = capped.width;
  tempCanvas.height = capped.height;

  try {
    const ctx = tempCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        sourceCanvas,
        cropRect.sx,
        cropRect.sy,
        cropRect.sw,
        cropRect.sh,
        0,
        0,
        capped.width,
        capped.height
      );
    }

    let dataUrl = '';
    let mimeType = 'image/webp';
    try {
      dataUrl = tempCanvas.toDataURL('image/webp', quality);
    } catch {
      dataUrl = '';
    }
    if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
      mimeType = 'image/jpeg';
      try {
        dataUrl = tempCanvas.toDataURL('image/jpeg', quality);
      } catch {
        mimeType = 'image/png';
        dataUrl = tempCanvas.toDataURL('image/png');
      }
    }

    return {
      dataUrl,
      width: capped.width,
      height: capped.height,
      mimeType,
    };
  } finally {
    releaseCanvasMemory(tempCanvas);
  }
}

export interface PrintSupersamplingSafetyInput {
  forcedZoom: number;
  multiplier: number;
  supersampledWidthPx: number;
  supersampledHeightPx: number;
  targetWidthPx: number;
  targetHeightPx: number;
  isNativeCapacitor?: boolean;
  isMobileViewport?: boolean;
  deviceMemoryGb?: number | null;
}

export interface PrintSupersamplingSafetyResult {
  multiplier: number;
  supersampledWidthPx: number;
  supersampledHeightPx: number;
  bypassSupersampling: boolean;
  reason: 'mobile_low_ram_safe' | 'desktop_full_supersampling';
}

/**
 * Caps Print Studio supersampling on Capacitor Android/iOS, mobile browsers,
 * or low-memory devices (<= 4 GB RAM) so 200 DPI A3/A4 exports never allocate
 * multi-hundred-megabyte supersampled offscreen canvases that trigger WebView OOM.
 */
export function resolvePrintSupersamplingConfig(
  input: PrintSupersamplingSafetyInput
): PrintSupersamplingSafetyResult {
  const isNative = Boolean(input.isNativeCapacitor);
  const isMobile = Boolean(input.isMobileViewport);
  const isLowRam =
    typeof input.deviceMemoryGb === 'number' &&
    Number.isFinite(input.deviceMemoryGb) &&
    input.deviceMemoryGb > 0 &&
    input.deviceMemoryGb <= 4;

  const targetW = Math.max(1, Math.round(input.targetWidthPx));
  const targetH = Math.max(1, Math.round(input.targetHeightPx));

  if (isNative || isMobile || isLowRam) {
    return {
      multiplier: 1,
      supersampledWidthPx: targetW,
      supersampledHeightPx: targetH,
      bypassSupersampling: true,
      reason: 'mobile_low_ram_safe',
    };
  }

  return {
    multiplier: Math.max(1, Number.isFinite(input.multiplier) ? input.multiplier : 1),
    supersampledWidthPx: Math.max(targetW, Math.round(input.supersampledWidthPx)),
    supersampledHeightPx: Math.max(targetH, Math.round(input.supersampledHeightPx)),
    bypassSupersampling: false,
    reason: 'desktop_full_supersampling',
  };
}

export const PAPER_PRINT_CLARITY_DEFAULT_CONTRAST = 1.1;
export const PAPER_PRINT_CLARITY_DEFAULT_SHARPEN = 0.28;
export const PDF_BASEMAP_JPEG_QUALITY = 0.95;
export const PRINT_STUDIO_DPI_OPTIONS = [75, 150, 200, 300] as const;

/**
 * Applies a subtle paper-print clarity pass (contrast boost ~1.10 + mild 3x3 unsharp mask filter)
 * in-place to an ImageData buffer so thin OpenTopoMap contour lines and elevation labels print
 * crisply even on standard printer settings and plain HVS paper.
 */
export function applyPaperPrintClarityToImageData(
  imageData: { data: Uint8ClampedArray; width: number; height: number },
  options?: {
    contrast?: number;
    sharpenAmount?: number;
  }
): void {
  const { data, width, height } = imageData;
  if (!data || width < 3 || height < 3 || data.length < width * height * 4) {
    return;
  }
  const contrast =
    typeof options?.contrast === 'number' && Number.isFinite(options.contrast)
      ? Math.max(1.0, Math.min(1.5, options.contrast))
      : PAPER_PRINT_CLARITY_DEFAULT_CONTRAST;
  const sharpen =
    typeof options?.sharpenAmount === 'number' && Number.isFinite(options.sharpenAmount)
      ? Math.max(0, Math.min(1.0, options.sharpenAmount))
      : PAPER_PRINT_CLARITY_DEFAULT_SHARPEN;

  const src = new Uint8ClampedArray(data);
  const stride = width * 4;
  const centerWeight = 1 + 4 * sharpen;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * stride;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x * 4;
      for (let c = 0; c < 3; c++) {
        const i = idx + c;
        const center = src[i];
        const neighbors =
          src[i - 4] + src[i + 4] + src[i - stride] + src[i + stride];
        const sharpened = center * centerWeight - sharpen * neighbors;
        const contrasted = (sharpened - 128) * contrast + 128;
        data[i] = contrasted <= 0 ? 0 : contrasted >= 255 ? 255 : Math.round(contrasted);
      }
    }
  }
}

/**
 * Applies the paper-print clarity pass (contrast ~1.10 + mild 3x3 unsharp mask)
 * to a specific rectangle `(x, y, width, height)` of a 2D canvas context.
 */
export function applyPaperPrintClarityToCanvasRegion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  options?: {
    contrast?: number;
    sharpenAmount?: number;
  }
): boolean {
  const sx = Math.max(0, Math.round(x));
  const sy = Math.max(0, Math.round(y));
  const sw = Math.max(0, Math.round(width));
  const sh = Math.max(0, Math.round(height));
  if (sw < 3 || sh < 3) return false;
  try {
    const imgData = ctx.getImageData(sx, sy, sw, sh);
    applyPaperPrintClarityToImageData(imgData, options);
    ctx.putImageData(imgData, sx, sy);
    return true;
  } catch {
    return false;
  }
}

/**
 * Extracts ONLY the pure stitched basemap region `(sx, sy, sw, sh)` for embedding into `jsPDF`
 * at `(mapX, mapY, mapW, mapH)` using high-quality JPEG (`0.95`) or PNG, while keeping
 * `ctx.imageSmoothingEnabled = true` and `ctx.imageSmoothingQuality = 'high'`.
 */
export function extractHighQualityPdfBasemapCanvasDataUrl(
  sourceCanvas: HTMLCanvasElement,
  cropRect: { sx: number; sy: number; sw: number; sh: number },
  options?: {
    format?: 'JPEG' | 'PNG';
    jpegQuality?: number;
  }
): {
  dataUrl: string;
  jsPdfFormat: 'JPEG' | 'PNG';
  width: number;
  height: number;
} {
  const sw = Math.max(1, Math.round(cropRect.sw));
  const sh = Math.max(1, Math.round(cropRect.sh));
  const preferredFormat = options?.format ?? 'JPEG';
  const jpegQuality = options?.jpegQuality ?? PDF_BASEMAP_JPEG_QUALITY;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = sw;
  tempCanvas.height = sh;

  try {
    const ctx = tempCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);
      ctx.drawImage(
        sourceCanvas,
        cropRect.sx,
        cropRect.sy,
        cropRect.sw,
        cropRect.sh,
        0,
        0,
        sw,
        sh
      );
    }

    if (preferredFormat === 'JPEG') {
      try {
        const jpegUrl = tempCanvas.toDataURL('image/jpeg', jpegQuality);
        if (jpegUrl && jpegUrl.startsWith('data:image/jpeg')) {
          return {
            dataUrl: jpegUrl,
            jsPdfFormat: 'JPEG',
            width: sw,
            height: sh,
          };
        }
      } catch {
        // fallback to PNG below
      }
    }

    return {
      dataUrl: tempCanvas.toDataURL('image/png'),
      jsPdfFormat: 'PNG',
      width: sw,
      height: sh,
    };
  } finally {
    releaseCanvasMemory(tempCanvas);
  }
}

