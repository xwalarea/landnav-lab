import { fromArrayBuffer } from 'geotiff';
// @ts-ignore - utif is a pure JS module without bundled d.ts
import UTIF from 'utif';

export interface GeoTiffWorkerRequest {
  id: string;
  arrayBuffer: ArrayBuffer;
  fileName: string;
  maxDimension?: number;
}

export interface GeoTiffWorkerSuccessResponse {
  id: string;
  success: true;
  dataUrl?: string | null;
  rgba?: ArrayBuffer;
  origW: number;
  origH: number;
  targetW: number;
  targetH: number;
  tags: Record<string, any>;
  isGeoTiff: boolean;
}

export interface GeoTiffWorkerErrorResponse {
  id: string;
  success: false;
  error: string;
}

export type GeoTiffWorkerResponse = GeoTiffWorkerSuccessResponse | GeoTiffWorkerErrorResponse;

const DEFAULT_MAX_TEXTURE_DIMENSION = 4096;

function computeTargetDimensions(
  origW: number,
  origH: number,
  maxDimension: number = DEFAULT_MAX_TEXTURE_DIMENSION
): { targetW: number; targetH: number } {
  const safeMax = Math.max(1, Math.round(maxDimension || DEFAULT_MAX_TEXTURE_DIMENSION));
  const longestSide = Math.max(origW, origH);
  if (longestSide <= safeMax) {
    return { targetW: origW, targetH: origH };
  }
  const scale = safeMax / longestSide;
  return {
    targetW: Math.max(1, Math.round(origW * scale)),
    targetH: Math.max(1, Math.round(origH * scale)),
  };
}

async function processWithGeoTiffJs(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  maxDimension: number = DEFAULT_MAX_TEXTURE_DIMENSION
): Promise<{
  dataUrl?: string | null;
  rgba: Uint8ClampedArray;
  origW: number;
  origH: number;
  targetW: number;
  targetH: number;
  tags: Record<string, any>;
  isGeoTiff: boolean;
}> {
  const tiff = await fromArrayBuffer(arrayBuffer.slice(0));
  const image = await tiff.getImage(0);
  const origW = image.getWidth();
  const origH = image.getHeight();

  if (origW <= 0 || origH <= 0) {
    throw new Error('Dimensi piksel GeoTIFF tidak valid (width/height <= 0).');
  }

  const { targetW, targetH } = computeTargetDimensions(origW, origH, maxDimension);

  // Extract spatial metadata tags
  const fileDir = image.getFileDirectory() as any;
  const actualized = fileDir?.actualizedFields;
  const getTagValue = (code: number, name: string) => {
    if (actualized && typeof actualized.get === 'function') {
      const v = actualized.get(code);
      if (v !== undefined) {
        return Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v as any) : v;
      }
    }
    const direct = fileDir?.[name] || fileDir?.[code];
    if (direct !== undefined) {
      return Array.isArray(direct) || ArrayBuffer.isView(direct) ? Array.from(direct as any) : direct;
    }
    return undefined;
  };

  const pixelScale = getTagValue(33550, 'ModelPixelScale');
  const tiepoint = getTagValue(33922, 'ModelTiepoint');
  const transform = getTagValue(34264, 'ModelTransformation');
  const geoKeys = getTagValue(34735, 'GeoKeyDirectory');
  const geoAscii = getTagValue(34737, 'GeoAsciiParams');

  let isGeoTiff = false;
  const tags: Record<string, any> = {};

  if (
    (Array.isArray(pixelScale) && pixelScale.length >= 2 && Array.isArray(tiepoint) && tiepoint.length >= 6) ||
    (Array.isArray(transform) && transform.length >= 12) ||
    (Array.isArray(geoKeys) && geoKeys.length >= 4)
  ) {
    isGeoTiff = true;
    tags.t33550 = pixelScale;
    tags.t33922 = tiepoint;
    tags.t34264 = transform;
    tags.t34735 = geoKeys;
    tags.t34737 = geoAscii;
  }

  // Read raster with downsampling to targetW x targetH
  let rgb: any;
  try {
    rgb = await image.readRGB({
      width: targetW,
      height: targetH,
      interleave: true,
    });
  } catch (rgbErr) {
    // If readRGB fails (e.g. 1-band DEM, elevation, or multi-band float), fallback to readRasters
    try {
      const rasters = await image.readRasters({
        width: targetW,
        height: targetH,
        interleave: false,
      });
      if (Array.isArray(rasters) && rasters.length >= 3) {
        const r = rasters[0] as any;
        const g = rasters[1] as any;
        const b = rasters[2] as any;
        const a = rasters[3] as any;
        const interleaved = new Uint8ClampedArray(targetW * targetH * 4);
        for (let i = 0; i < targetW * targetH; i++) {
          interleaved[i * 4] = r[i] ?? 0;
          interleaved[i * 4 + 1] = g[i] ?? 0;
          interleaved[i * 4 + 2] = b[i] ?? 0;
          interleaved[i * 4 + 3] = a ? (a[i] ?? 255) : 255;
        }
        rgb = interleaved;
      } else if (Array.isArray(rasters) && rasters.length >= 1) {
        const band = rasters[0] as any;
        const interleaved = new Uint8ClampedArray(targetW * targetH * 4);
        for (let i = 0; i < targetW * targetH; i++) {
          const val = band[i] ?? 0;
          interleaved[i * 4] = val;
          interleaved[i * 4 + 1] = val;
          interleaved[i * 4 + 2] = val;
          interleaved[i * 4 + 3] = 255;
        }
        rgb = interleaved;
      } else {
        throw rgbErr;
      }
    } catch {
      throw rgbErr;
    }
  }

  const totalPixels = targetW * targetH;
  const rgba = new Uint8ClampedArray(totalPixels * 4);

  if (rgb.length === totalPixels * 4) {
    rgba.set(rgb);
  } else if (rgb.length === totalPixels * 3) {
    let s = 0;
    let d = 0;
    for (let i = 0; i < totalPixels; i++) {
      rgba[d] = rgb[s];
      rgba[d + 1] = rgb[s + 1];
      rgba[d + 2] = rgb[s + 2];
      rgba[d + 3] = 255;
      s += 3;
      d += 4;
    }
  } else {
    // 1-band grayscale or irregular sample count
    let s = 0;
    let d = 0;
    for (let i = 0; i < totalPixels; i++) {
      const v = rgb[s] ?? 0;
      rgba[d] = v;
      rgba[d + 1] = v;
      rgba[d + 2] = v;
      rgba[d + 3] = 255;
      s += Math.max(1, Math.floor(rgb.length / totalPixels));
      d += 4;
    }
  }

  return {
    dataUrl: null,
    rgba,
    origW,
    origH,
    targetW,
    targetH,
    tags,
    isGeoTiff,
  };
}

async function processWithUtifFallback(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  maxDimension: number = DEFAULT_MAX_TEXTURE_DIMENSION
): Promise<{
  dataUrl?: string | null;
  rgba: Uint8ClampedArray;
  origW: number;
  origH: number;
  targetW: number;
  targetH: number;
  tags: Record<string, any>;
  isGeoTiff: boolean;
}> {
  const ifds = UTIF.decode(arrayBuffer);
  if (!ifds || ifds.length === 0) {
    throw new Error('Struktur IFD TIFF tidak valid.');
  }

  let bestIfd = ifds[0];
  for (const candidate of ifds) {
    const cw = Number(candidate.width || candidate.t256?.[0] || 0);
    const ch = Number(candidate.height || candidate.t257?.[0] || 0);
    const bw = Number(bestIfd.width || bestIfd.t256?.[0] || 0);
    const bh = Number(bestIfd.height || bestIfd.t257?.[0] || 0);
    if (cw * ch > bw * bh) {
      bestIfd = candidate;
    }
  }

  UTIF.decodeImage(arrayBuffer, bestIfd);
  const origW = Math.round(Number(bestIfd.width || bestIfd.t256?.[0] || 0));
  const origH = Math.round(Number(bestIfd.height || bestIfd.t257?.[0] || 0));
  if (origW <= 0 || origH <= 0) {
    throw new Error('Dimensi piksel TIFF tidak valid.');
  }

  const { targetW, targetH } = computeTargetDimensions(origW, origH, maxDimension);
  const fullRgba = UTIF.toRGBA8(bestIfd);

  let targetRgba: Uint8ClampedArray;
  if (targetW === origW && targetH === origH) {
    targetRgba = new Uint8ClampedArray(fullRgba.buffer, fullRgba.byteOffset, fullRgba.byteLength);
  } else {
    // Nearest-neighbor downsampling to targetW x targetH
    targetRgba = new Uint8ClampedArray(targetW * targetH * 4);
    const scaleX = origW / targetW;
    const scaleY = origH / targetH;
    for (let y = 0; y < targetH; y++) {
      const srcY = Math.min(origH - 1, Math.floor(y * scaleY));
      for (let x = 0; x < targetW; x++) {
        const srcX = Math.min(origW - 1, Math.floor(x * scaleX));
        const srcIdx = (srcY * origW + srcX) * 4;
        const dstIdx = (y * targetW + x) * 4;
        targetRgba[dstIdx] = fullRgba[srcIdx];
        targetRgba[dstIdx + 1] = fullRgba[srcIdx + 1];
        targetRgba[dstIdx + 2] = fullRgba[srcIdx + 2];
        targetRgba[dstIdx + 3] = fullRgba[srcIdx + 3];
      }
    }
  }

  const pixelScale = bestIfd.t33550 || bestIfd[33550];
  const tiepoint = bestIfd.t33922 || bestIfd[33922];
  const isGeoTiff = Boolean(pixelScale && tiepoint);

  return {
    dataUrl: null,
    rgba: targetRgba,
    origW,
    origH,
    targetW,
    targetH,
    tags: { ...bestIfd },
    isGeoTiff,
  };
}

// Worker message listener
self.onmessage = async (e: MessageEvent<GeoTiffWorkerRequest>) => {
  const { id, arrayBuffer, fileName, maxDimension } = e.data;
  const effectiveMaxDim = maxDimension || DEFAULT_MAX_TEXTURE_DIMENSION;
  try {
    let result: Awaited<ReturnType<typeof processWithGeoTiffJs>>;
    try {
      result = await processWithGeoTiffJs(arrayBuffer, fileName, effectiveMaxDim);
    } catch (primaryErr) {
      // Fallback to UTIF
      result = await processWithUtifFallback(arrayBuffer, fileName, effectiveMaxDim);
    }

    const rawBuf =
      result.rgba.byteOffset === 0 && result.rgba.byteLength === result.rgba.buffer.byteLength
        ? result.rgba.buffer
        : result.rgba.slice().buffer;
    const transferBuf: ArrayBuffer = rawBuf as ArrayBuffer;

    const response: GeoTiffWorkerSuccessResponse = {
      id,
      success: true,
      dataUrl: null,
      rgba: transferBuf,
      origW: result.origW,
      origH: result.origH,
      targetW: result.targetW,
      targetH: result.targetH,
      tags: result.tags,
      isGeoTiff: result.isGeoTiff,
    };
    (self as unknown as { postMessage: (msg: any, transfer: Transferable[]) => void }).postMessage(
      response,
      [transferBuf]
    );
  } catch (err: any) {
    const errorResponse: GeoTiffWorkerErrorResponse = {
      id,
      success: false,
      error: err?.message || 'Gagal memproses file GeoTIFF pada Web Worker.',
    };
    (self as unknown as { postMessage: (msg: any) => void }).postMessage(errorResponse);
  }
};


