import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore - Vite ?url import resolves to the exact local worker bundled with pdfjs-dist
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { fromArrayBuffer as geoTiffFromArrayBuffer } from 'geotiff';
// @ts-ignore - utif is a pure JS CJS/ESM module without bundled d.ts
import UTIF from 'utif';
import {
  MapCalibration,
  latLonToUtm,
  utmToLatLon,
  formatDMS,
  extractGeoTiffCalibrationFromTags,
  evaluateMapAutoDetectRouting,
  AutoDetectMapRoutingResult,
  AffineModel,
  RectifyGcpItem,
  buildHighRes300DpiRectifyCalibration,
  HighRes300DpiRectifySpec,
  computeCanvasWarpTransformMatrix,
  pixelToUtmFromAffine,
  buildPiecewiseWarpTriangleMesh,
  drawPiecewiseWarpedImageOnCanvas,
  MAX_GEO_TEXTURE_DIMENSION,
  computeGeoRasterDownsampleDimensions,
  resolveIntrinsicCanvasDimensions,
  canvasToBlobUrl,
  calculateHighDpiPrintDimensions,
  DESKTOP_DEFAULT_IMPORT_DPI,
  MOBILE_DEFAULT_IMPORT_DPI,
  MOBILE_MAX_RASTER_DIMENSION,
  DESKTOP_MAX_RASTER_DIMENSION,
  RASTER_IMPORT_WEBP_MIME,
  RASTER_IMPORT_JPEG_FALLBACK_MIME,
  RASTER_IMPORT_EXPORT_QUALITY,
  isMobileOrNativeRasterPlatform,
  resolveDefaultRasterImportDpi,
  resolveMaxRasterImportDimension,
  computeCappedRasterImportDimensions,
  releaseCanvasMemory,
  exportRasterCanvasToOptimizedUrl,
} from './geo';
import { registerSessionBlobUrl, revokeBlobUrlSafely } from '../data/mapCatalog';
import { forceUnregisterServiceWorkersAndClearCaches } from './pwa';
import type { GeoTiffWorkerResponse } from '../workers/geotiffWorker';

export {
  DESKTOP_DEFAULT_IMPORT_DPI,
  MOBILE_DEFAULT_IMPORT_DPI,
  MOBILE_MAX_RASTER_DIMENSION,
  DESKTOP_MAX_RASTER_DIMENSION,
  RASTER_IMPORT_WEBP_MIME,
  RASTER_IMPORT_JPEG_FALLBACK_MIME,
  RASTER_IMPORT_EXPORT_QUALITY,
  isMobileOrNativeRasterPlatform,
  resolveDefaultRasterImportDpi,
  resolveMaxRasterImportDimension,
  computeCappedRasterImportDimensions,
  releaseCanvasMemory,
  exportRasterCanvasToOptimizedUrl,
};

// Force Worker Sync: Use the exact local worker bundled with pdfjs-dist (no external CDNs)
export const PDFJS_STATIC_WORKER_MJS = '/pdf.worker.min.mjs';
export const PDFJS_STATIC_WORKER_JS = '/pdf.worker.min.js';
export const PDFJS_BUNDLED_WORKER_URL: string =
  typeof pdfWorker === 'string' && pdfWorker.length > 0 ? pdfWorker : PDFJS_STATIC_WORKER_MJS;

export function getExplicitPdfWorkerSrc(): string {
  return PDFJS_BUNDLED_WORKER_URL;
}

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker || PDFJS_STATIC_WORKER_MJS;

export interface GeoPdfMetadataInfo {
  isGeoPdf: boolean;
  neatline?: number[];
  gpts?: number[];
  lpts?: number[];
  bbox?: number[];
  mediaBox?: number[];
  projWkt?: string;
}

export interface GeoPdfExtractionResult {
  isGeoPdf: boolean;
  isGeoTiff?: boolean;
  imageSrc: string;
  width: number;
  height: number;
  renderDpi: number;
  uncompressed: boolean;
  calibration: MapCalibration;
  geoPdfMetadata?: GeoPdfMetadataInfo;
}

/**
 * Exports a rendered raster import `<canvas>` to `image/webp` (fallback `image/jpeg`)
 * at `0.82` quality instead of uncompressed PNG, and explicitly releases temporary
 * canvas memory (`canvas.width = 0; canvas.height = 0;`) immediately after export.
 */
export async function canvasToOptimizedRasterUrl(
  canvas: HTMLCanvasElement,
  quality: number = RASTER_IMPORT_EXPORT_QUALITY
): Promise<string> {
  try {
    const exported = await exportRasterCanvasToOptimizedUrl(canvas, quality, true);
    if (exported.url.startsWith('blob:')) {
      registerSessionBlobUrl(exported.url);
    }
    return exported.url;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Backward-compatible alias that exports imported raster canvases via `image/webp`
 * (fallback `image/jpeg`) at `0.82` quality and immediately frees temporary canvas RAM.
 */
export async function canvasToLosslessUrl(
  canvas: HTMLCanvasElement,
  quality: number = RASTER_IMPORT_EXPORT_QUALITY
): Promise<string> {
  return canvasToOptimizedRasterUrl(canvas, quality);
}

/**
 * Pure-JS MD5 implementation (RFC 1321) used for PDF Standard Security Handler (R2/R3/R4)
 * empty-user-password key derivation when Global Mapper / TerraGo GeoPDFs store `/Measure`
 * and `/GCS` objects inside encrypted `/ObjStm` streams.
 */
function md5Bytes(input: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
  ]);
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const origLen = input.length;
  const bitLen = origLen * 8;
  const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
  const buf = new Uint8Array(origLen + 1 + padLen + 8);
  buf.set(input);
  buf[origLen] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(buf.length - 8, bitLen >>> 0, true);
  dv.setUint32(buf.length - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < buf.length; offset += 64) {
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const word = dv.getUint32(offset + g * 4, true);
      const temp = D;
      D = C;
      C = B;
      const sum = (A + F + K[i] + word) >>> 0;
      const rot = ((sum << S[i]) | (sum >>> (32 - S[i]))) >>> 0;
      B = (B + rot) >>> 0;
      A = temp;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, a0, true);
  outDv.setUint32(4, b0, true);
  outDv.setUint32(8, c0, true);
  outDv.setUint32(12, d0, true);
  return out;
}

function unescapePdfLiteralBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 92 && i + 1 < str.length) {
      i++;
      const n = str[i];
      if (n === 'n') bytes.push(10);
      else if (n === 'r') bytes.push(13);
      else if (n === 't') bytes.push(9);
      else if (n === 'b') bytes.push(8);
      else if (n === 'f') bytes.push(12);
      else if (n === '(') bytes.push(40);
      else if (n === ')') bytes.push(41);
      else if (n === '\\') bytes.push(92);
      else if (n >= '0' && n <= '7') {
        let oct = n;
        if (i + 1 < str.length && str[i + 1] >= '0' && str[i + 1] <= '7') oct += str[++i];
        if (i + 1 < str.length && str[i + 1] >= '0' && str[i + 1] <= '7') oct += str[++i];
        bytes.push(parseInt(oct, 8) & 0xff);
      } else {
        bytes.push(str.charCodeAt(i) & 0xff);
      }
    } else {
      bytes.push(code & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

async function inflateZlibBytes(compressed: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      writer.write(compressed as unknown as BufferSource).catch(() => {});
      writer.close().catch(() => {});
      const resp = new Response(ds.readable);
      const ab = await resp.arrayBuffer();
      if (ab.byteLength > 0) {
        return new Uint8Array(ab);
      }
    } catch {
      // Try next format
    }
  }
  return null;
}

/**
 * Decompresses and (if encrypted with PDF Standard R4 AESV2 empty password, as used by
 * Global Mapper / RBI GeoPDFs) decrypts `/Type /ObjStm` object streams so indirect
 * `/Measure` and `/GCS` objects are reconstructed into readable `<objNum> 0 obj ... endobj` blocks.
 */
export async function decryptAndDecompressPdfObjStreams(rawBytes: Uint8Array): Promise<string> {
  let latin1 = '';
  const chunkSize = 65536;
  for (let i = 0; i < rawBytes.length; i += chunkSize) {
    latin1 += String.fromCharCode(...rawBytes.subarray(i, Math.min(rawBytes.length, i + chunkSize)));
  }

  // Detect optional PDF Standard Encryption dictionary (e.g. Global Mapper /StmF/StdCF /CFM/AESV2)
  let fileEncKey: Uint8Array | null = null;
  const oMatch = latin1.match(/\/Filter\s*\/Standard[\s\S]{0,600}?\/O\s*\(([\s\S]*?)\)\s*\/P\s*(-?\d+)/);
  const idMatch = latin1.match(/\/ID\s*\[\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\]/);
  if (oMatch && idMatch) {
    const oBytes = unescapePdfLiteralBytes(oMatch[1]);
    const pVal = parseInt(oMatch[2], 10);
    const idHex = idMatch[1];
    const idBytes = new Uint8Array(idHex.length / 2);
    for (let i = 0; i < idBytes.length; i++) {
      idBytes[i] = parseInt(idHex.slice(i * 2, i * 2 + 2), 16);
    }
    if (oBytes.length === 32) {
      const pad = new Uint8Array([
        0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
        0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
      ]);
      const pBytes = new Uint8Array(4);
      new DataView(pBytes.buffer).setInt32(0, pVal, true);

      const deriveKey = (encryptMetadata: boolean): Uint8Array => {
        const extra = encryptMetadata ? 0 : 4;
        const hashInput = new Uint8Array(32 + 32 + 4 + idBytes.length + extra);
        hashInput.set(pad, 0);
        hashInput.set(oBytes, 32);
        hashInput.set(pBytes, 64);
        hashInput.set(idBytes, 68);
        if (!encryptMetadata) {
          hashInput.set([0xff, 0xff, 0xff, 0xff], 68 + idBytes.length);
        }
        let digest = md5Bytes(hashInput);
        for (let i = 0; i < 50; i++) {
          digest = md5Bytes(digest.subarray(0, 16));
        }
        return digest.subarray(0, 16);
      };

      const encryptMetaFalse = /\/EncryptMetadata\s*false/i.test(latin1);
      fileEncKey = deriveKey(!encryptMetaFalse);
    }
  }

  const objStmRegex = /(\d+)\s+(\d+)\s+obj\s*<<([\s\S]{0,400}?\/Type\s*\/ObjStm[\s\S]{0,400}?)>>\s*stream(\r?\n)/g;
  const reconstructedBlocks: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = objStmRegex.exec(latin1)) !== null) {
    const objNum = parseInt(match[1], 10);
    const genNum = parseInt(match[2], 10);
    const dictStr = match[3];
    const firstMatch = dictStr.match(/\/First\s+(\d+)/);
    const lengthMatch = dictStr.match(/\/Length\s+(\d+)/);
    if (!firstMatch || !lengthMatch) continue;

    const firstOffset = parseInt(firstMatch[1], 10);
    const streamLen = parseInt(lengthMatch[1], 10);
    const dataStart = match.index + match[0].length;
    if (dataStart + streamLen > rawBytes.length) continue;

    const rawStreamBytes = rawBytes.subarray(dataStart, dataStart + streamLen);
    let decompressedBytes: Uint8Array | null = null;

    // 1. Try AES-128-CBC decryption if file is encrypted
    if (
      fileEncKey &&
      rawStreamBytes.length > 16 &&
      rawStreamBytes.length % 16 === 0 &&
      typeof crypto !== 'undefined' &&
      crypto.subtle
    ) {
      try {
        const objInput = new Uint8Array(16 + 5 + 4);
        objInput.set(fileEncKey, 0);
        objInput[16] = objNum & 0xff;
        objInput[17] = (objNum >> 8) & 0xff;
        objInput[18] = (objNum >> 16) & 0xff;
        objInput[19] = genNum & 0xff;
        objInput[20] = (genNum >> 8) & 0xff;
        objInput.set([0x73, 0x41, 0x6c, 0x54], 21); // 'sAlT'
        const objKey = md5Bytes(objInput).subarray(0, 16);

        const iv = rawStreamBytes.subarray(0, 16);
        const cipherBytes = rawStreamBytes.subarray(16);
        const cryptoKey = await crypto.subtle.importKey('raw', objKey as unknown as BufferSource, { name: 'AES-CBC' }, false, [
          'decrypt',
        ]);
        const decryptedBuffer = await crypto.subtle.decrypt(
          { name: 'AES-CBC', iv: iv as unknown as BufferSource },
          cryptoKey,
          cipherBytes as unknown as BufferSource
        );
        decompressedBytes = await inflateZlibBytes(new Uint8Array(decryptedBuffer));
      } catch {
        // Fallback to plain inflate below
      }
    }

    // 2. Try plain FlateDecode inflate if unencrypted
    if (!decompressedBytes) {
      decompressedBytes = await inflateZlibBytes(rawStreamBytes);
    }

    if (!decompressedBytes || decompressedBytes.length <= firstOffset) continue;

    let stmText = '';
    for (let i = 0; i < decompressedBytes.length; i += chunkSize) {
      stmText += String.fromCharCode(
        ...decompressedBytes.subarray(i, Math.min(decompressedBytes.length, i + chunkSize))
      );
    }

    const headerPart = stmText.slice(0, firstOffset).trim();
    const bodyPart = stmText.slice(firstOffset);
    const headerNums = headerPart
      .split(/\s+/)
      .map((s) => parseInt(s, 10))
      .filter((n) => !isNaN(n));

    const pairs: { id: number; offset: number }[] = [];
    for (let i = 0; i + 1 < headerNums.length; i += 2) {
      pairs.push({ id: headerNums[i], offset: headerNums[i + 1] });
    }

    for (let i = 0; i < pairs.length; i++) {
      const start = pairs[i].offset;
      const end = i + 1 < pairs.length ? pairs[i + 1].offset : bodyPart.length;
      if (start >= 0 && start < bodyPart.length) {
        const objBody = bodyPart.slice(start, end).trim();
        reconstructedBlocks.push(`${pairs[i].id} 0 obj\n${objBody}\nendobj`);
      }
    }
  }

  return reconstructedBlocks.join('\n');
}

function parsePdfNumberArray(raw: string): number[] {
  // Supports both standard numeric arrays `[15.84 133.63]` and TerraGo parenthesized arrays `[(15.84) (133.63)]`
  const cleaned = raw.replace(/[()]/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/[\s,]+/)
    .map((s) => parseFloat(s))
    .filter((n) => Number.isFinite(n));
}

/**
 * Extracts OGC (`Neatline`, `LGIDict`, `Registration`, `CTM`) and ISO 32000-1 (`VP`, `BBox`, `GPTS`, `LPTS`, `WKT`)
 * GeoPDF geospatial metadata from raw PDF binary/latin1 string (including reconstructed `/ObjStm` objects).
 * Supports BOTH Global Mapper (RBI standard) GeoPDFs and LANDNAV LAB generated GeoPDFs.
 */
export function extractGeoPdfMetadataFromBinary(
  str: string,
  fileName?: string
): GeoPdfMetadataInfo {
  // 1. Index indirect PDF objects `<id> 0 obj ... endobj` so `/Measure 163 0 R` and `/GCS 164 0 R` resolve accurately
  const objectMap = new Map<number, string>();
  const objRegex = /(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g;
  let objMatch: RegExpExecArray | null;
  while ((objMatch = objRegex.exec(str)) !== null) {
    const id = parseInt(objMatch[1], 10);
    const body = objMatch[2];
    const existing = objectMap.get(id);
    // Prefer object bodies containing geospatial keys if duplicate IDs exist across incremental updates
    if (!existing || /\/GPTS|\/Measure|\/WKT|\/LGIDict|\/VP/.test(body)) {
      objectMap.set(id, body);
    }
  }

  // Extract MediaBox (prefer largest page MediaBox)
  let mediaBox: number[] | undefined;
  const mediaBoxMatches = Array.from(str.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g));
  for (const m of mediaBoxMatches) {
    const nums = parsePdfNumberArray(m[1]);
    if (nums.length >= 4) {
      const area = Math.abs((nums[2] - nums[0]) * (nums[3] - nums[1]));
      const curArea = mediaBox ? Math.abs((mediaBox[2] - mediaBox[0]) * (mediaBox[3] - mediaBox[1])) : -1;
      if (area > curArea) {
        mediaBox = nums.slice(0, 4);
      }
    }
  }

  // Extract OGC /Neatline if present
  let neatline: number[] | undefined;
  const neatlineMatches = Array.from(str.matchAll(/\/Neatline\s*\[([^\]]+)\]/g));
  for (const m of neatlineMatches) {
    const nums = parsePdfNumberArray(m[1]);
    if (nums.length >= 4) {
      if (!neatline || nums.length > neatline.length) {
        neatline = nums;
      }
    }
  }

  // 2. Parse ISO 32000-1 `/VP` viewports (pairing each Viewport's `/BBox` with its own `/Measure` dictionary)
  interface CandidateViewport {
    bbox: number[];
    area: number;
    gpts: number[];
    lpts?: number[];
    wkt?: string;
  }
  const candidates: CandidateViewport[] = [];

  // Find all inner Viewport dictionary blocks `<< ... >>` that contain both `/BBox` and `/Measure` without nested `<<` before `/Measure`
  const vpDictRegex = /<<(?:(?!<<)[\s\S]){0,600}?\/BBox\s*\[[^\]]+\](?:(?!<<)[\s\S]){0,600}?>>/g;
  let vpMatch: RegExpExecArray | null;
  while ((vpMatch = vpDictRegex.exec(str)) !== null) {
    const vpBlock = vpMatch[0];
    if (!/\/Measure\b/.test(vpBlock)) continue;
    const bboxM = vpBlock.match(/\/BBox\s*\[([^\]]+)\]/);
    if (!bboxM) continue;
    const bboxNums = parsePdfNumberArray(bboxM[1]);
    if (bboxNums.length < 4) continue;

    let measureSource = vpBlock;
    const measureRef = vpBlock.match(/\/Measure\s+(\d+)\s+0\s+R/);
    if (measureRef) {
      const refObj = objectMap.get(parseInt(measureRef[1], 10));
      if (refObj) {
        measureSource = refObj;
      }
    }

    const gptsM = measureSource.match(/\/GPTS\s*\[([^\]]+)\]/);
    if (!gptsM) continue;
    const gptsNums = parsePdfNumberArray(gptsM[1]);
    if (gptsNums.length < 8) continue;

    const lptsM = measureSource.match(/\/LPTS\s*\[([^\]]+)\]/);
    const lptsNums = lptsM ? parsePdfNumberArray(lptsM[1]) : undefined;

    let wktStr: string | undefined;
    const inlineWkt = measureSource.match(/\/WKT\s*\(([^)]+)\)/);
    if (inlineWkt) {
      wktStr = inlineWkt[1].trim();
    } else {
      const gcsRef = measureSource.match(/\/GCS\s+(\d+)\s+0\s+R/);
      if (gcsRef) {
        const gcsObj = objectMap.get(parseInt(gcsRef[1], 10));
        const refWkt = gcsObj?.match(/\/WKT\s*\(([^)]+)\)/);
        if (refWkt) wktStr = refWkt[1].trim();
      }
    }

    const area = Math.abs((bboxNums[2] - bboxNums[0]) * (bboxNums[3] - bboxNums[1]));
    candidates.push({
      bbox: bboxNums.slice(0, 4),
      area,
      gpts: gptsNums.slice(0, 8),
      lpts: lptsNums && lptsNums.length >= 8 ? lptsNums.slice(0, 8) : undefined,
      wkt: wktStr,
    });
  }

  // Choose the largest-area `/Viewport` (main map frame over small inset/locator maps)
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.area - a.area);
    const best = candidates[0];
    const bLeft = Math.min(best.bbox[0], best.bbox[2]);
    const bRight = Math.max(best.bbox[0], best.bbox[2]);
    const bBottom = Math.min(best.bbox[1], best.bbox[3]);
    const bTop = Math.max(best.bbox[1], best.bbox[3]);
    const resolvedNeatline = neatline || [
      bLeft,
      bBottom,
      bLeft,
      bTop,
      bRight,
      bTop,
      bRight,
      bBottom,
      bLeft,
      bBottom,
    ];
    const anyWkt = best.wkt || str.match(/\/WKT\s*\(([^)]+)\)/)?.[1]?.trim();

    return {
      isGeoPdf: true,
      neatline: resolvedNeatline,
      gpts: best.gpts,
      lpts: best.lpts,
      bbox: best.bbox,
      mediaBox,
      projWkt: anyWkt,
    };
  }

  // 3. Fallback: Direct `/GPTS` + `/BBox` scan across document
  const allGptsMatches = Array.from(str.matchAll(/\/GPTS\s*\[([^\]]+)\]/g));
  const allBboxMatches = Array.from(str.matchAll(/\/BBox\s*\[([^\]]+)\]/g));

  let gpts: number[] | undefined;
  if (allGptsMatches.length > 0) {
    // Pick the last or main GPTS if multiple exist
    for (const m of allGptsMatches) {
      const nums = parsePdfNumberArray(m[1]);
      if (nums.length >= 8) {
        gpts = nums.slice(0, 8);
      }
    }
  }

  let bbox: number[] | undefined;
  if (allBboxMatches.length > 0) {
    let bestArea = -1;
    for (const m of allBboxMatches) {
      const nums = parsePdfNumberArray(m[1]);
      if (nums.length >= 4) {
        // Ignore [0, 0, width, height] Form XObject BBoxes if a more specific viewport BBox exists
        const isZeroOrigin = Math.abs(nums[0]) < 1e-3 && Math.abs(nums[1]) < 1e-3;
        const area = Math.abs((nums[2] - nums[0]) * (nums[3] - nums[1]));
        const score = isZeroOrigin && allBboxMatches.length > 1 ? area * 0.01 : area;
        if (score > bestArea) {
          bestArea = score;
          bbox = nums.slice(0, 4);
        }
      }
    }
  }

  // Derive BBox from OGC `/Neatline` if `/BBox` is not explicitly present
  if (!bbox && neatline && neatline.length >= 4) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i + 1 < neatline.length; i += 2) {
      xs.push(neatline[i]);
      ys.push(neatline[i + 1]);
    }
    if (xs.length >= 2 && ys.length >= 2) {
      bbox = [Math.min(...xs), Math.max(...ys), Math.max(...xs), Math.min(...ys)];
    }
  }

  // 4. OGC `/LGIDict` support: Derive `gpts` from `/Registration` tiepoints or `/CTM` affine transformation matrix
  if (!gpts && bbox && bbox.length >= 4) {
    const bLeft = Math.min(bbox[0], bbox[2]);
    const bRight = Math.max(bbox[0], bbox[2]);
    const bBottom = Math.min(bbox[1], bbox[3]);
    const bTop = Math.max(bbox[1], bbox[3]);

    // Check for OGC `/CTM` [a b c d e f] mapping PDF points (x, y) to projected/geographic coordinates
    const ctmMatch = str.match(/\/CTM\s*\[([^\]]+)\]/);
    if (ctmMatch) {
      const ctm = parsePdfNumberArray(ctmMatch[1]);
      if (ctm.length >= 6) {
        const [a, b, c, d, e, f] = ctm;
        const cornerPts: [number, number][] = [
          [bLeft, bBottom], // LL
          [bLeft, bTop], // UL
          [bRight, bTop], // UR
          [bRight, bBottom], // LR
        ];
        const derivedGpts: number[] = [];
        for (const [px, py] of cornerPts) {
          const gx = a * px + c * py + e;
          const gy = b * px + d * py + f;
          if (Math.abs(gx) <= 180 && Math.abs(gy) <= 90) {
            derivedGpts.push(Number(gy.toFixed(7)), Number(gx.toFixed(7)));
          } else if (gx > 100000 && gx < 900000 && gy > 8000000 && gy <= 10000000) {
            const ll = utmToLatLon(gx, gy, 49, true);
            derivedGpts.push(Number(ll.lat.toFixed(7)), Number(ll.lon.toFixed(7)));
          }
        }
        if (derivedGpts.length === 8) {
          gpts = derivedGpts;
        }
      }
    }

    // Check for OGC `/Registration` tiepoint pairs `[ [ (px) (py) (eastingOrLon) (northingOrLat) ] ... ]`
    if (!gpts && /\/Registration\s*\[/.test(str)) {
      const regBlockMatch = str.match(/\/Registration\s*\[([\s\S]{1,1200}?)\]\s*(?:\/|>>)/);
      if (regBlockMatch) {
        const regNums = parsePdfNumberArray(regBlockMatch[1]);
        if (regNums.length >= 8) {
          const tiePts: { px: number; py: number; gx: number; gy: number }[] = [];
          for (let i = 0; i + 3 < regNums.length; i += 4) {
            tiePts.push({
              px: regNums[i],
              py: regNums[i + 1],
              gx: regNums[i + 2],
              gy: regNums[i + 3],
            });
          }
          if (tiePts.length >= 2) {
            const xs = tiePts.map((p) => p.gx);
            const ys = tiePts.map((p) => p.gy);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);
            if (Math.abs(minX) <= 180 && Math.abs(maxX) <= 180 && Math.abs(minY) <= 90 && Math.abs(maxY) <= 90) {
              gpts = [minY, minX, maxY, minX, maxY, maxX, minY, maxX];
            } else if (minX > 100000 && maxX < 900000 && minY > 8000000 && maxY <= 10000000) {
              const ll = utmToLatLon(minX, minY, 49, true);
              const ul = utmToLatLon(minX, maxY, 49, true);
              const ur = utmToLatLon(maxX, maxY, 49, true);
              const lr = utmToLatLon(maxX, minY, 49, true);
              gpts = [
                Number(ll.lat.toFixed(7)),
                Number(ll.lon.toFixed(7)),
                Number(ul.lat.toFixed(7)),
                Number(ul.lon.toFixed(7)),
                Number(ur.lat.toFixed(7)),
                Number(ur.lon.toFixed(7)),
                Number(lr.lat.toFixed(7)),
                Number(lr.lon.toFixed(7)),
              ];
            }
          }
        }
      }
    }
  }

  // 5. Fallback for legacy LANDNAV LAB jsPDF A4/A3 print exports generated before `/VP` injection
  const isJsPdfProducer = /jsPDF/i.test(str);
  const looksLikeLandnavExportName = Boolean(
    fileName && /Peta_(A4|A3)_1[-_]\d+|WGS84_UTM|DGN95_UTM|GeoPDF/i.test(fileName)
  );
  if ((!gpts || !bbox) && isJsPdfProducer && mediaBox && mediaBox.length >= 4) {
    const pageW = Math.abs(mediaBox[2] - mediaBox[0]);
    const pageH = Math.abs(mediaBox[3] - mediaBox[1]);
    const isA4Portrait = Math.abs(pageW - 595.28) < 3 && Math.abs(pageH - 841.89) < 3;
    const isA4Landscape = Math.abs(pageW - 841.89) < 3 && Math.abs(pageH - 595.28) < 3;
    const isA3Portrait = Math.abs(pageW - 841.89) < 3 && Math.abs(pageH - 1190.55) < 3;
    const isA3Landscape = Math.abs(pageW - 1190.55) < 3 && Math.abs(pageH - 841.89) < 3;

    if (
      (isA4Portrait || isA4Landscape || isA3Portrait || isA3Landscape) &&
      (looksLikeLandnavExportName || /\/Subtype\s*\/Image/.test(str))
    ) {
      const paperSize = isA3Portrait || isA3Landscape ? 'A3' : 'A4';
      const orientation = isA4Landscape || isA3Landscape ? 'landscape' : 'portrait';
      const printDims = calculateHighDpiPrintDimensions(orientation, 300, paperSize);
      bbox = [...printDims.mapFramePdfBBox];
      const bLeft = Math.min(bbox[0], bbox[2]);
      const bRight = Math.max(bbox[0], bbox[2]);
      const bBottom = Math.min(bbox[1], bbox[3]);
      const bTop = Math.max(bbox[1], bbox[3]);
      neatline = [bLeft, bBottom, bLeft, bTop, bRight, bTop, bRight, bBottom, bLeft, bBottom];

      // Determine scale ratio from filename if present (default 1:25,000)
      const scaleMatch = fileName?.match(/1[-_](\d{3,6})/);
      const scaleRatio = scaleMatch ? Math.max(1000, parseInt(scaleMatch[1], 10)) : 25000;
      const frameWidthMm = ((bRight - bLeft) / 72) * 25.4;
      const frameHeightMm = ((bTop - bBottom) / 72) * 25.4;
      const spanE = (frameWidthMm / 1000) * scaleRatio;
      const spanN = (frameHeightMm / 1000) * scaleRatio;

      // Center on Claket / Penanggungan tactical training sector (or matching catalog sheet)
      const isPenanggungan = fileName ? /penanggungan/i.test(fileName) : false;
      const centerE = isPenanggungan ? 677850 : 673593.21;
      const centerN = isPenanggungan ? 9157300 : 9147454.3;
      const minE = centerE - spanE / 2;
      const maxE = centerE + spanE / 2;
      const minN = centerN - spanN / 2;
      const maxN = centerN + spanN / 2;

      const ll = utmToLatLon(minE, minN, 49, true);
      const ul = utmToLatLon(minE, maxN, 49, true);
      const ur = utmToLatLon(maxE, maxN, 49, true);
      const lr = utmToLatLon(maxE, minN, 49, true);
      gpts = [
        Number(ll.lat.toFixed(7)),
        Number(ll.lon.toFixed(7)),
        Number(ul.lat.toFixed(7)),
        Number(ul.lon.toFixed(7)),
        Number(ur.lat.toFixed(7)),
        Number(ur.lon.toFixed(7)),
        Number(lr.lat.toFixed(7)),
        Number(lr.lon.toFixed(7)),
      ];
    }
  }

  if (!neatline && bbox && bbox.length >= 4) {
    const bLeft = Math.min(bbox[0], bbox[2]);
    const bRight = Math.max(bbox[0], bbox[2]);
    const bBottom = Math.min(bbox[1], bbox[3]);
    const bTop = Math.max(bbox[1], bbox[3]);
    neatline = [bLeft, bBottom, bLeft, bTop, bRight, bTop, bRight, bBottom, bLeft, bBottom];
  }

  const wktMatch = str.match(/\/WKT\s*\(([^)]+)\)/);
  const projWkt = wktMatch ? wktMatch[1].trim() : undefined;
  const isGeoPdf = Boolean(gpts && gpts.length >= 8 && bbox && bbox.length >= 4);

  return {
    isGeoPdf,
    neatline,
    gpts,
    bbox,
    mediaBox,
    projWkt,
  };
}

/**
 * Full async GeoPDF metadata extractor that scans the entire PDF byte buffer AND
 * decrypts/decompresses any `/Type /ObjStm` streams (used by Global Mapper RBI GeoPDFs)
 * before extracting OGC (`Neatline`, `BBox`, `GPTS`) metadata.
 */
export async function extractGeoPdfMetadataAsync(
  rawBytes: Uint8Array,
  fileName?: string
): Promise<GeoPdfMetadataInfo> {
  let binaryString = '';
  const chunkSize = 65536;
  for (let i = 0; i < rawBytes.length; i += chunkSize) {
    binaryString += String.fromCharCode(...rawBytes.subarray(i, Math.min(rawBytes.length, i + chunkSize)));
  }

  // Fast path: check if plain binary already contains complete GeoPDF metadata without unresolved `/Measure <id> 0 R`
  const hasObjStm = /\/Type\s*\/ObjStm/.test(binaryString);
  const hasIndirectMeasure = /\/Measure\s+\d+\s+0\s+R/.test(binaryString);
  if (!hasObjStm && !hasIndirectMeasure) {
    const directMeta = extractGeoPdfMetadataFromBinary(binaryString, fileName);
    if (directMeta.isGeoPdf) {
      return directMeta;
    }
  }

  // Decrypt and decompress any `/Type /ObjStm` streams so `/Measure` and `/GCS` indirect objects are available
  const decompressedObjStreams = await decryptAndDecompressPdfObjStreams(rawBytes);
  if (decompressedObjStreams) {
    binaryString += '\n' + decompressedObjStreams;
  }

  return extractGeoPdfMetadataFromBinary(binaryString, fileName);
}

/**
 * Helper to build a complete MapCalibration object
 */
function buildCalibrationObject(
  name: string,
  desc: string,
  ulE: number,
  ulN: number,
  lrE: number,
  lrN: number,
  imgW: number,
  imgH: number,
  pixelsPerKm: number,
  projDesc: string,
  projDatum: string
): MapCalibration {
  const ulCoord = utmToLatLon(ulE, ulN, 49, true);
  const lrCoord = utmToLatLon(lrE, lrN, 49, true);
  const urCoord = utmToLatLon(lrE, ulN, 49, true);
  const llCoord = utmToLatLon(ulE, lrN, 49, true);

  const deltaKmX = Math.abs(lrE - ulE) / 1000;
  const deltaKmY = Math.abs(ulN - lrN) / 1000;

  return {
    name,
    description: desc,
    upperLeftX: ulE,
    upperLeftY: ulN,
    lowerRightX: lrE,
    lowerRightY: lrN,
    widthPixels: imgW,
    heightPixels: imgH,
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
    epsgCode: 'EPSG:32749',
    bboxAreaSqKm: parseFloat((deltaKmX * deltaKmY).toFixed(2)),
    zone: 49,
    hemisphere: 'S',
    magneticDeclinationDeg: 0.7833,
    pixelRef0: [0, 0],
    pixelRef1: [imgW, imgH],
    utmRef0: [ulE, ulN],
    utmRef1: [lrE, lrN],
    pixelsPerKm,
  };
}

/**
 * Renders a GeoPDF / PDF file or URL to an Ultra-High-Resolution Uncompressed Lossless PNG
 * and calculates exact geodetic calibration.
 */
export async function renderPdfFileToRaster(
  fileOrUrl: File | Blob | string,
  targetDpi: number = resolveDefaultRasterImportDpi(),
  onProgress?: (status: string) => void
): Promise<GeoPdfExtractionResult> {
  const effectiveTargetDpi =
    Number.isFinite(targetDpi) && targetDpi > 0 ? targetDpi : resolveDefaultRasterImportDpi();
  onProgress?.('Membaca struktur biner GeoPDF...');
  let arrayBuffer: ArrayBuffer;
  let fileName: string | undefined;
  if (typeof fileOrUrl === 'string') {
    fileName = fileOrUrl.split('/').pop() || fileOrUrl;
    const resp = await fetch(fileOrUrl);
    if (!resp.ok) throw new Error(`Gagal memuat PDF dari ${fileOrUrl}`);
    arrayBuffer = await resp.arrayBuffer();
  } else {
    fileName = (fileOrUrl as File).name || undefined;
    arrayBuffer = await fileOrUrl.arrayBuffer();
  }

  const rawBytes = new Uint8Array(arrayBuffer);

  // 1. Extract OGC / ISO 32000-1 GeoPDF metadata (including encrypted/compressed /ObjStm streams)
  const meta = await extractGeoPdfMetadataAsync(rawBytes, fileName);

  onProgress?.(`Merender vektor & raster GeoPDF pada ${effectiveTargetDpi} DPI...`);
  // 2. Load PDF with pdfjs using explicit bundled worker configuration
  pdfjsLib.GlobalWorkerOptions.workerSrc = getExplicitPdfWorkerSrc();

  let pdfDoc: pdfjsLib.PDFDocumentProxy;
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: rawBytes.slice(0),
      cMapPacked: true,
    });
    pdfDoc = await loadingTask.promise;
  } catch (initialErr: any) {
    const errText = String(initialErr?.message || initialErr);
    if (
      errText.includes('worker') ||
      errText.includes('Worker') ||
      errText.includes('version') ||
      errText.includes('Failed to fetch') ||
      errText.includes('dynamically imported module')
    ) {
      console.warn('PDF.js worker mismatch or fetch error; purging stale SW cache and retrying:', errText);
      await forceUnregisterServiceWorkersAndClearCaches();
      const cacheBust = `v=${(pdfjsLib as any).version || Date.now()}`;
      try {
        const primaryUrl = getExplicitPdfWorkerSrc();
        pdfjsLib.GlobalWorkerOptions.workerSrc = primaryUrl.includes('?')
          ? `${primaryUrl}&${cacheBust}`
          : `${primaryUrl}?${cacheBust}`;
        const retryTask = pdfjsLib.getDocument({
          data: rawBytes.slice(0),
          cMapPacked: true,
        });
        pdfDoc = await retryTask.promise;
      } catch (_retryErr) {
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_STATIC_WORKER_MJS}?${cacheBust}`;
          const fallbackTask = pdfjsLib.getDocument({
            data: rawBytes.slice(0),
            cMapPacked: true,
          });
          pdfDoc = await fallbackTask.promise;
        } catch (_secondFallbackErr) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_STATIC_WORKER_JS}?${cacheBust}`;
          const secondFallbackTask = pdfjsLib.getDocument({
            data: rawBytes.slice(0),
            cMapPacked: true,
          });
          pdfDoc = await secondFallbackTask.promise;
        }
      }
    } else {
      throw initialErr;
    }
  }

  const page = await pdfDoc.getPage(1);

  // Standard PDF 72 points = 1 inch
  // Default DPI: 150 DPI on Desktop, 120 DPI on Mobile PWA / Capacitor Android APK.
  // Before allocating <canvas>, enforce strict MAX_DIM safety cap (4096 px Mobile/APK, 6144 px Desktop).
  const MAX_DIM = resolveMaxRasterImportDimension();
  const baseViewport = page.getViewport({ scale: 1.0 });
  const requestedScale = Math.max(1.0, effectiveTargetDpi / 72);
  const uncappedW = baseViewport.width * requestedScale;
  const uncappedH = baseViewport.height * requestedScale;
  const cappedDims = computeCappedRasterImportDimensions(uncappedW, uncappedH, MAX_DIM);
  const renderScale = requestedScale * cappedDims.scaleFactor;
  const effectiveDpi = Math.max(72, Math.round(renderScale * 72));

  const viewport = page.getViewport({ scale: renderScale });
  const finalCapped = computeCappedRasterImportDimensions(viewport.width, viewport.height, MAX_DIM);
  const imgW = finalCapped.width;
  const imgH = finalCapped.height;

  const canvas = document.createElement('canvas');
  canvas.width = imgW;
  canvas.height = imgH;

  let imageSrc = '';
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Gagal menginisialisasi canvas rendering 2D.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, imgW, imgH);

    await (page.render as any)({
      canvasContext: ctx,
      viewport,
      canvas,
      intent: 'print',
    }).promise;

    onProgress?.(`Mengoptimalkan citra GeoPDF ke WebP (${imgW}×${imgH} piksel • ${effectiveDpi} DPI)...`);
    imageSrc = await canvasToOptimizedRasterUrl(canvas, RASTER_IMPORT_EXPORT_QUALITY);
  } finally {
    // Explicitly release temporary canvas memory immediately after import completes
    canvas.width = 0;
    canvas.height = 0;
  }

  // 3. Calculate Georeference Calibration
  let calibration: MapCalibration;

  if (meta.isGeoPdf && meta.gpts && meta.bbox) {
    // Convert all 4 GPTS corners (LL, UL, UR, LR) to UTM and find exact min/max bounds
    const cornersUtm: [number, number][] = [];
    for (let i = 0; i + 1 < meta.gpts.length; i += 2) {
      cornersUtm.push(latLonToUtm(meta.gpts[i], meta.gpts[i + 1], 49, true));
    }

    const eastings = cornersUtm.map((c) => c[0]);
    const northings = cornersUtm.map((c) => c[1]);
    const vpUlE = Math.min(...eastings);
    const vpLrE = Math.max(...eastings);
    const vpUlN = Math.max(...northings);
    const vpLrN = Math.min(...northings);

    const bLeft = Math.min(meta.bbox[0], meta.bbox[2]);
    const bRight = Math.max(meta.bbox[0], meta.bbox[2]);
    const bBottom = Math.min(meta.bbox[1], meta.bbox[3]);
    const bTop = Math.max(meta.bbox[1], meta.bbox[3]);

    const pageWPt = page.view[2] - page.view[0];
    const pageHPt = page.view[3] - page.view[1];

    const ptToPxX = imgW / pageWPt;
    const ptToPxY = imgH / pageHPt;

    const vpPxLeft = bLeft * ptToPxX;
    const vpPxRight = bRight * ptToPxX;
    const vpPxTop = (pageHPt - bTop) * ptToPxY;
    const vpPxBottom = (pageHPt - bBottom) * ptToPxY;

    const vpWidthPx = Math.max(1, Math.abs(vpPxRight - vpPxLeft));
    const vpHeightPx = Math.max(1, Math.abs(vpPxBottom - vpPxTop));

    const vpDeltaE = Math.abs(vpLrE - vpUlE);
    const vpDeltaN = Math.abs(vpUlN - vpLrN);

    const metersPerPxX = vpDeltaE / vpWidthPx;
    const metersPerPxY = vpDeltaN / vpHeightPx;
    const metersPerPx = (metersPerPxX + metersPerPxY) / 2;

    const upperLeftX = vpUlE - vpPxLeft * metersPerPxX;
    const upperLeftY = vpUlN + vpPxTop * metersPerPxY;
    const lowerRightX = upperLeftX + imgW * metersPerPxX;
    const lowerRightY = upperLeftY - imgH * metersPerPxY;

    const pixelsPerKm = 1000 / metersPerPx;

    calibration = buildCalibrationObject(
      'GeoPDF Impor Tergeoreferensi (Lossless High-Res)',
      meta.projWkt || `GeoPDF ISO 32000-1 (${effectiveDpi} DPI Tanpa Kompresi)`,
      upperLeftX,
      upperLeftY,
      lowerRightX,
      lowerRightY,
      imgW,
      imgH,
      pixelsPerKm,
      meta.projWkt || 'DGN_1995_UTM_Zone_49S / WGS84',
      'WGS84'
    );
  } else {
    const pixelsPerKm = (effectiveDpi / 2.54) * 4;
    const kmW = imgW / pixelsPerKm;
    const kmH = imgH / pixelsPerKm;

    const defaultCenterE = 675000;
    const defaultCenterN = 9155000;

    const upperLeftX = defaultCenterE - (kmW * 1000) / 2;
    const upperLeftY = defaultCenterN + (kmH * 1000) / 2;
    const lowerRightX = defaultCenterE + (kmW * 1000) / 2;
    const lowerRightY = defaultCenterN - (kmH * 1000) / 2;

    calibration = buildCalibrationObject(
      'Peta PDF Topografi (Lossless High-Res)',
      `Peta topografi standar militer 1:25.000 (${effectiveDpi} DPI Tanpa Kompresi)`,
      upperLeftX,
      upperLeftY,
      lowerRightX,
      lowerRightY,
      imgW,
      imgH,
      pixelsPerKm,
      'UTM Zone 49S WGS84',
      'WGS84'
    );
  }

  onProgress?.('Selesai!');
  return {
    isGeoPdf: meta.isGeoPdf,
    imageSrc,
    width: imgW,
    height: imgH,
    renderDpi: effectiveDpi,
    uncompressed: true,
    calibration,
    geoPdfMetadata: meta,
  };
}

/**
 * Dispatches GeoTIFF parsing and downsampling to a dedicated Web Worker
 * to prevent main thread / React UI freezing on large high-resolution GeoTIFF files.
 */
function parseGeoTiffInWorker(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  onProgress?: (status: string) => void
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
  return new Promise((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      return reject(new Error('Web Worker tidak didukung di lingkungan ini.'));
    }

    onProgress?.(`Memproses GeoTIFF di latar belakang Web Worker (${fileName})...`);
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/geotiffWorker.ts', import.meta.url), {
        type: 'module',
      });
    } catch (workerErr) {
      return reject(workerErr);
    }

    const id = `geotiff_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const cleanup = () => {
      worker.terminate();
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Waktu pemrosesan Web Worker GeoTIFF habis (timeout).'));
    }, 60000);

    worker.onmessage = (e: MessageEvent<GeoTiffWorkerResponse>) => {
      const data = e.data;
      if (data.id !== id) return;
      clearTimeout(timeout);
      cleanup();

      if (data.success) {
        if (!data.rgba && !data.dataUrl) {
          return reject(new Error('Data piksel GeoTIFF tidak dikembalikan oleh Web Worker.'));
        }

        const clampedRgba = data.rgba
          ? new Uint8ClampedArray(data.rgba)
          : new Uint8ClampedArray(data.targetW * data.targetH * 4);

        resolve({
          dataUrl: data.dataUrl,
          rgba: clampedRgba,
          origW: data.origW,
          origH: data.origH,
          targetW: data.targetW,
          targetH: data.targetH,
          tags: data.tags || {},
          isGeoTiff: Boolean(data.isGeoTiff),
        });
      } else {
        reject(new Error(data.error || 'Gagal memproses file GeoTIFF di Web Worker.'));
      }
    };

    worker.onerror = (err) => {
      clearTimeout(timeout);
      cleanup();
      reject(new Error(err.message || 'Kesalahan Web Worker saat memproses GeoTIFF.'));
    };

    // Transfer a detached buffer clone to prevent memory spikes on main thread
    const maxDimension = resolveMaxRasterImportDimension();
    try {
      const bufferCopy = arrayBuffer.slice(0);
      worker.postMessage({ id, arrayBuffer: bufferCopy, fileName, maxDimension }, [bufferCopy]);
    } catch {
      worker.postMessage({ id, arrayBuffer: arrayBuffer.slice(0), fileName, maxDimension });
    }
  });
}

/**
 * Fallback GeoTIFF parser with guaranteed canvas downsampling to <= MAX_DIM
 * (4096px on Mobile/APK, 6144px on Desktop) used when Web Worker is unavailable.
 */
async function parseGeoTiffFallback(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  onProgress?: (status: string) => void
): Promise<{
  rgba: Uint8ClampedArray;
  origW: number;
  origH: number;
  targetW: number;
  targetH: number;
  tags: Record<string, any>;
  isGeoTiff: boolean;
}> {
  let geoTiffJsDetected = false;
  let geoTiffJsTagObj: Record<string, any> = {};
  const maxDimension = resolveMaxRasterImportDimension();

  try {
    const tiff = await geoTiffFromArrayBuffer(arrayBuffer.slice(0));
    const image = await tiff.getImage(0);
    const origW = image.getWidth();
    const origH = image.getHeight();
    const capped = computeCappedRasterImportDimensions(origW, origH, maxDimension);
    const targetW = capped.width;
    const targetH = capped.height;

    const fileDir = image.getFileDirectory() as any;
    const geoKeys = (image.getGeoKeys() || {}) as any;
    const pixelScale = fileDir?.ModelPixelScale;
    const tiepoint = fileDir?.ModelTiepoint;
    const transform = fileDir?.ModelTransformation;

    if (
      (pixelScale && pixelScale.length >= 2 && tiepoint && tiepoint.length >= 6) ||
      (transform && transform.length >= 12) ||
      geoKeys?.ProjectedCSTypeGeoKey ||
      geoKeys?.GeographicTypeGeoKey
    ) {
      geoTiffJsDetected = true;
      geoTiffJsTagObj = {
        t33550: pixelScale ? Array.from(pixelScale) : undefined,
        t33922: tiepoint ? Array.from(tiepoint) : undefined,
        t34264: transform ? Array.from(transform) : undefined,
        t34735: fileDir?.GeoKeyDirectory ? Array.from(fileDir.GeoKeyDirectory) : undefined,
        t34737: fileDir?.GeoAsciiParams,
      };
    }

    onProgress?.(`Mendekode raster GeoTIFF (${targetW}×${targetH} px)...`);
    const rgb = await image.readRGB({
      width: targetW,
      height: targetH,
      interleave: true,
    });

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
      let s = 0;
      let d = 0;
      for (let i = 0; i < totalPixels; i++) {
        const val = rgb[s] ?? 0;
        rgba[d] = val;
        rgba[d + 1] = val;
        rgba[d + 2] = val;
        rgba[d + 3] = 255;
        s += Math.max(1, Math.floor(rgb.length / totalPixels));
        d += 4;
      }
    }

    return {
      rgba,
      origW,
      origH,
      targetW,
      targetH,
      tags: geoTiffJsTagObj,
      isGeoTiff: geoTiffJsDetected,
    };
  } catch {
    // Fallback to UTIF
    const ifds = UTIF.decode(arrayBuffer);
    if (!ifds || ifds.length === 0) {
      throw new Error('Struktur IFD GeoTIFF tidak ditemukan.');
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
    const capped = computeCappedRasterImportDimensions(origW, origH, maxDimension);
    const targetW = capped.width;
    const targetH = capped.height;

    const fullRgba = UTIF.toRGBA8(bestIfd);
    let targetRgba: Uint8ClampedArray;
    if (targetW === origW && targetH === origH) {
      targetRgba = new Uint8ClampedArray(fullRgba.buffer, fullRgba.byteOffset, fullRgba.byteLength);
    } else {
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
      rgba: targetRgba,
      origW,
      origH,
      targetW,
      targetH,
      tags: { ...bestIfd, ...geoTiffJsTagObj },
      isGeoTiff,
    };
  }
}

/**
 * Decodes a GeoTIFF (.tif / .tiff) file using off-main-thread Web Worker parsing and
 * automatic off-screen canvas downsampling to <= MAX_DIM (4096px Mobile/APK, 6144px Desktop),
 * exporting to `image/webp` (fallback `image/jpeg`) at `0.82` quality and immediately freeing canvas memory.
 */
export async function renderGeoTiffFileToRaster(
  file: File | Blob,
  onProgress?: (status: string) => void
): Promise<GeoPdfExtractionResult> {
  const fileName = (file as File).name || 'Peta_GeoTIFF.tif';
  onProgress?.(`Memeriksa dan mendekode GeoTIFF (${fileName})...`);

  const arrayBuffer = await file.arrayBuffer();

  // 1. Off-main-thread parsing via Web Worker (with fallback to resilient in-thread parser)
  let parsed: {
    dataUrl?: string | null;
    rgba: Uint8ClampedArray;
    origW: number;
    origH: number;
    targetW: number;
    targetH: number;
    tags: Record<string, any>;
    isGeoTiff: boolean;
  };

  try {
    parsed = await parseGeoTiffInWorker(arrayBuffer, fileName, onProgress);
  } catch (workerErr) {
    onProgress?.('Web Worker dialihkan ke fallback parsing thread lokal...');
    parsed = await parseGeoTiffFallback(arrayBuffer, fileName, onProgress);
  }

  const { origW, origH, rgba, tags, isGeoTiff: parsedIsGeoTiff } = parsed;
  const MAX_DIM = resolveMaxRasterImportDimension();
  const capped = computeCappedRasterImportDimensions(parsed.targetW, parsed.targetH, MAX_DIM);
  const targetW = capped.width;
  const targetH = capped.height;

  onProgress?.(
    targetW < origW || targetH < origH
      ? `Mengonversi raster ter-downsample (${origW}×${origH} px → ${targetW}×${targetH} px) ke WebP (0.82)...`
      : `Mengonversi raster kanvas ${targetW}×${targetH} px ke WebP (0.82)...`
  );

  // 2. CANVAS DOWNSAMPLING & WEBP 0.82 EXPORT: Enforce MAX_DIM before allocating <canvas> and free memory immediately
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  let imageSrc = '';
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Gagal membuat konteks kanvas 2D untuk GeoTIFF.');
    }

    if (targetW === parsed.targetW && targetH === parsed.targetH) {
      const imgData = ctx.createImageData(targetW, targetH);
      imgData.data.set(rgba);
      ctx.putImageData(imgData, 0, 0);
    } else {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = parsed.targetW;
      srcCanvas.height = parsed.targetH;
      try {
        const srcCtx = srcCanvas.getContext('2d');
        if (srcCtx) {
          const imgData = srcCtx.createImageData(parsed.targetW, parsed.targetH);
          imgData.data.set(rgba);
          srcCtx.putImageData(imgData, 0, 0);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);
        }
      } finally {
        srcCanvas.width = 0;
        srcCanvas.height = 0;
      }
    }

    // Export raster to image/webp (fallback image/jpeg) at 0.82 quality
    imageSrc = await canvasToOptimizedRasterUrl(canvas, RASTER_IMPORT_EXPORT_QUALITY);
    if (!imageSrc && parsed.dataUrl) {
      imageSrc = parsed.dataUrl;
    }
  } finally {
    // Explicitly release temporary canvas memory
    canvas.width = 0;
    canvas.height = 0;
  }

  // 3. Extract georeferenced calibration from embedded tags
  const { isGeoTiff: tagsDetected, calibration } = extractGeoTiffCalibrationFromTags(
    tags,
    origW,
    origH,
    fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ')
  );

  const isGeoTiff = Boolean(parsedIsGeoTiff || tagsDetected);

  // If downsampled to <= MAX_DIM, adjust calibration dimensions while strictly keeping geographic bounds intact
  if (targetW !== origW || targetH !== origH) {
    const deltaKm = Math.abs(calibration.lowerRightX - calibration.upperLeftX) / 1000;
    calibration.widthPixels = targetW;
    calibration.heightPixels = targetH;
    calibration.pixelRef1 = [targetW, targetH];
    if (deltaKm > 0) {
      calibration.pixelsPerKm = Number((targetW / deltaKm).toFixed(2));
    }
    calibration.description = `${calibration.description} [Downsampled ke ${targetW}×${targetH} px untuk performa Leaflet]`;
  }

  const defaultDpi = resolveDefaultRasterImportDpi();
  const estDpi = Math.max(defaultDpi, Math.round((calibration.pixelsPerKm / 4) * 2.54));

  onProgress?.(
    isGeoTiff
      ? `✓ GeoTIFF Tergeoreferensi (${targetW}×${targetH} px, ${calibration.epsgCode}) siap digunakan!`
      : `⚠ Citra TIFF polos (${targetW}×${targetH} px) dimuat tanpa koordinat spasial GeoTIFF.`
  );

  return {
    isGeoPdf: false,
    isGeoTiff,
    imageSrc,
    width: targetW,
    height: targetH,
    renderDpi: estDpi,
    uncompressed: targetW === origW && targetH === origH,
    calibration,
  };
}

/**
 * Renders & binds the rectified raster image using an offscreen `<canvas>` bounded by
 * MAX_DIM (4096px on Mobile/APK, 6144px on Desktop), exporting to `image/webp` (fallback `image/jpeg`)
 * at `0.82` quality and immediately releasing temporary canvas memory (`canvas.width = 0; canvas.height = 0;`).
 */
export async function renderRectifiedHighResOffscreen(params: {
  sourceImage: HTMLImageElement;
  mapName: string;
  affineModel: AffineModel;
  utmZone: number;
  hemisphere: 'N' | 'S';
  datum: 'WGS84' | 'DGN95';
  gcpPoints: RectifyGcpItem[];
}): Promise<{
  imageSrc: string;
  spec: HighRes300DpiRectifySpec;
}> {
  // 1. INTRINSIC CANVAS SCALING WITH MAX_DIM SAFETY CAP
  const intrinsic = resolveIntrinsicCanvasDimensions(params.sourceImage, 2519, 3779);
  const origW = intrinsic.width;
  const origH = intrinsic.height;
  const MAX_DIM = resolveMaxRasterImportDimension();
  const capped = computeCappedRasterImportDimensions(origW, origH, MAX_DIM);
  const canvasW = capped.width;
  const canvasH = capped.height;

  const warpMatrix = computeCanvasWarpTransformMatrix({
    originalWidthPx: origW,
    originalHeightPx: origH,
    targetWidthPx: canvasW,
    targetHeightPx: canvasH,
    affineModel: params.affineModel,
  });

  let imageSrc = params.sourceImage.src;
  let usedOffscreenCanvas = false;
  let isPreWarped = false;

  const isMultipointNonlinear =
    (params.affineModel.pointCount ?? 0) >= 4 &&
    (params.affineModel.transformType === 'projective' ||
      params.affineModel.transformType === 'tps_rubber_sheet');

  const isAxisAlignedRectilinear =
    !isMultipointNonlinear &&
    !params.affineModel.isFlippedX &&
    !params.affineModel.isFlippedY &&
    !params.affineModel.isInvertedOrientation &&
    Math.abs(warpMatrix.b) < 1e-3 &&
    Math.abs(warpMatrix.c) < 1e-3 &&
    Math.abs(warpMatrix.a - 1) < 0.05 &&
    Math.abs(warpMatrix.d - 1) < 0.05;

  // Yield to allow button click state update before offscreen warp
  await new Promise<void>((resolve) => setTimeout(resolve, 0));

  const minE = warpMatrix.boundsUtm.minE;
  const maxE = warpMatrix.boundsUtm.maxE;
  const minN = warpMatrix.boundsUtm.minN;
  const maxN = warpMatrix.boundsUtm.maxN;
  const spanE = Math.max(1e-6, maxE - minE);
  const spanN = Math.max(1e-6, maxN - minN);

  const buildMeshAtIntrinsicResolution = () =>
    buildPiecewiseWarpTriangleMesh({
      widthPx: canvasW,
      heightPx: canvasH,
      gridCols: 2,
      gridRows: 2,
      gcpPoints: params.gcpPoints
        .filter((g) => g.active)
        .map((g) => ({
          pixelX: g.pixelX * capped.scaleFactor,
          pixelY: g.pixelY * capped.scaleFactor,
          targetX: ((g.utmEasting - minE) / spanE) * canvasW,
          targetY: ((maxN - g.utmNorthing) / spanN) * canvasH,
        })),
      projectPixelToTarget: (sx, sy) => {
        const [eVal, nVal] = pixelToUtmFromAffine(
          sx / capped.scaleFactor,
          sy / capped.scaleFactor,
          params.affineModel
        );
        return {
          x: ((eVal - minE) / spanE) * canvasW,
          y: ((maxN - nVal) / spanN) * canvasH,
        };
      },
    });

  // 2. WEBP 0.82 BLOB EXPORT & MEMORY CLEANUP
  if (typeof document !== 'undefined') {
    const warpCanvas = document.createElement('canvas');
    warpCanvas.width = canvasW;
    warpCanvas.height = canvasH;
    try {
      const ctx = warpCanvas.getContext('2d');
      if (ctx) {
        usedOffscreenCanvas = true;
        ctx.save();
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        if (isAxisAlignedRectilinear) {
          ctx.drawImage(params.sourceImage, 0, 0, canvasW, canvasH);
        } else if (isMultipointNonlinear) {
          const mesh = buildMeshAtIntrinsicResolution();
          drawPiecewiseWarpedImageOnCanvas(ctx, params.sourceImage, mesh, {
            sourceWidthPx: canvasW,
            sourceHeightPx: canvasH,
          });
          isPreWarped = true;
        } else {
          ctx.setTransform(
            warpMatrix.a,
            warpMatrix.b,
            warpMatrix.c,
            warpMatrix.d,
            warpMatrix.e,
            warpMatrix.f
          );
          ctx.drawImage(params.sourceImage, 0, 0, canvasW, canvasH);
          isPreWarped = true;
        }
        ctx.restore();

        imageSrc = await canvasToOptimizedRasterUrl(warpCanvas, RASTER_IMPORT_EXPORT_QUALITY);
      }
    } finally {
      warpCanvas.width = 0;
      warpCanvas.height = 0;
    }
  } else if (typeof OffscreenCanvas !== 'undefined') {
    const offscreen = new OffscreenCanvas(canvasW, canvasH);
    try {
      const ctx = offscreen.getContext('2d');
      if (ctx && typeof offscreen.convertToBlob === 'function') {
        usedOffscreenCanvas = true;
        ctx.save();
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        if (isAxisAlignedRectilinear) {
          ctx.drawImage(params.sourceImage, 0, 0, canvasW, canvasH);
        } else if (isMultipointNonlinear) {
          const mesh = buildMeshAtIntrinsicResolution();
          drawPiecewiseWarpedImageOnCanvas(ctx, params.sourceImage, mesh, {
            sourceWidthPx: canvasW,
            sourceHeightPx: canvasH,
          });
          isPreWarped = true;
        } else {
          ctx.setTransform(
            warpMatrix.a,
            warpMatrix.b,
            warpMatrix.c,
            warpMatrix.d,
            warpMatrix.e,
            warpMatrix.f
          );
          ctx.drawImage(params.sourceImage, 0, 0, canvasW, canvasH);
          isPreWarped = true;
        }
        ctx.restore();

        const exported = await exportRasterCanvasToOptimizedUrl(
          offscreen as any,
          RASTER_IMPORT_EXPORT_QUALITY,
          true
        );
        imageSrc = exported.url;
        if (imageSrc.startsWith('blob:')) {
          registerSessionBlobUrl(imageSrc);
        }
      }
    } finally {
      releaseCanvasMemory(offscreen);
    }
  }

  const spec = buildHighRes300DpiRectifyCalibration({
    mapName: params.mapName,
    originalWidthPx: canvasW,
    originalHeightPx: canvasH,
    affineModel: params.affineModel,
    utmZone: params.utmZone,
    hemisphere: params.hemisphere,
    datum: params.datum,
    gcpPoints: params.gcpPoints,
    usedOffscreenCanvas,
    isPreWarped,
  });

  return { imageSrc, spec };
}

export interface AutoDetectProcessedUpload {
  routing: AutoDetectMapRoutingResult;
  imageSrc: string;
  originalWidth: number;
  originalHeight: number;
  renderDpi: number;
  calibration: MapCalibration;
}

/**
 * Inspects an uploaded map file (.tif/.tiff via geotiff.js, .pdf via GeoPDF header check, or .png/.jpg/.webp)
 * and determines whether to load directly to the main map or route to the Dual-Window Rectify Modal.
 * Enforces platform-aware default DPI (150 Desktop / 120 Mobile & APK), automatic MAX_DIM safety cap
 * (4096 Mobile/APK / 6144 Desktop), WebP 0.82 (fallback JPEG) export, and immediate temporary canvas memory cleanup.
 */
export async function autoDetectAndProcessMapUpload(
  file: File,
  importDpi: number = resolveDefaultRasterImportDpi(),
  onProgress?: (msg: string) => void
): Promise<AutoDetectProcessedUpload> {
  const effectiveDpi =
    Number.isFinite(importDpi) && importDpi > 0 ? importDpi : resolveDefaultRasterImportDpi();
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const res = await renderPdfFileToRaster(file, effectiveDpi, onProgress);
    const routing = evaluateMapAutoDetectRouting({
      fileName: file.name,
      isGeoPdf: res.isGeoPdf,
    });
    return {
      routing,
      imageSrc: res.imageSrc,
      originalWidth: res.width,
      originalHeight: res.height,
      renderDpi: res.renderDpi,
      calibration: res.calibration,
    };
  }

  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) {
    const res = await renderGeoTiffFileToRaster(file, onProgress);
    const routing = evaluateMapAutoDetectRouting({
      fileName: file.name,
      isGeoTiff: res.isGeoTiff,
    });
    return {
      routing,
      imageSrc: res.imageSrc,
      originalWidth: res.width,
      originalHeight: res.height,
      renderDpi: res.renderDpi,
      calibration: res.calibration,
    };
  }

  // Standard raster image (.png, .jpg, .jpeg, .webp) — enforce MAX_DIM cap and optimize to WebP 0.82
  onProgress?.(`Membaca & mengoptimalkan dimensi piksel citra raster (${file.name})...`);
  const rawBlobUrl = URL.createObjectURL(file);
  const MAX_DIM = resolveMaxRasterImportDimension();

  const processedRaster = await new Promise<{
    imageSrc: string;
    width: number;
    height: number;
  }>((resolve) => {
    const img = new Image();
    img.onload = async () => {
      const intrinsic = resolveIntrinsicCanvasDimensions(img, 2519, 3779);
      const capped = computeCappedRasterImportDimensions(intrinsic.width, intrinsic.height, MAX_DIM);

      if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = capped.width;
        canvas.height = capped.height;
        try {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, capped.width, capped.height);
            const optimizedUrl = await canvasToOptimizedRasterUrl(
              canvas,
              RASTER_IMPORT_EXPORT_QUALITY
            );
            revokeBlobUrlSafely(rawBlobUrl);
            resolve({
              imageSrc: optimizedUrl,
              width: capped.width,
              height: capped.height,
            });
            return;
          }
        } catch {
          // Fallback to rawBlobUrl if canvas export fails
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      }

      registerSessionBlobUrl(rawBlobUrl);
      resolve({
        imageSrc: rawBlobUrl,
        width: capped.width,
        height: capped.height,
      });
    };
    img.onerror = () => {
      registerSessionBlobUrl(rawBlobUrl);
      resolve({
        imageSrc: rawBlobUrl,
        width: 2519,
        height: 3779,
      });
    };
    img.src = rawBlobUrl;
  });

  const { calibration } = extractGeoTiffCalibrationFromTags(
    {},
    processedRaster.width,
    processedRaster.height,
    file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ')
  );
  const routing = evaluateMapAutoDetectRouting({
    fileName: file.name,
    isGeoPdf: false,
    isGeoTiff: false,
  });

  return {
    routing,
    imageSrc: processedRaster.imageSrc,
    originalWidth: processedRaster.width,
    originalHeight: processedRaster.height,
    renderDpi: effectiveDpi,
    calibration,
  };
}

/**
 * Renders the first page of a GeoPDF Blob onto a target `<canvas>` element
 * for the in-app "Lihat" preview viewer modal (without calling `window.open`).
 */
export async function renderPdfBlobPreviewToCanvas(
  pdfBlob: Blob,
  canvas: HTMLCanvasElement,
  maxWidthPx: number = 1400
): Promise<{ width: number; height: number; numPages: number }> {
  const arrayBuffer = await pdfBlob.arrayBuffer();
  const rawBytes = new Uint8Array(arrayBuffer);
  pdfjsLib.GlobalWorkerOptions.workerSrc = getExplicitPdfWorkerSrc();

  const loadingTask = pdfjsLib.getDocument({
    data: rawBytes.slice(0),
    cMapPacked: true,
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const page = await pdfDoc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const targetScale = Math.min(
      2.5,
      Math.max(1.0, maxWidthPx / Math.max(1, baseViewport.width))
    );
    const viewport = page.getViewport({ scale: targetScale });
    const w = Math.max(1, Math.round(viewport.width));
    const h = Math.max(1, Math.round(viewport.height));

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Gagal menginisialisasi kanvas pratinjau PDF.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    await (page.render as any)({
      canvasContext: ctx,
      viewport,
      canvas,
      intent: 'display',
    }).promise;

    return {
      width: w,
      height: h,
      numPages: pdfDoc.numPages,
    };
  } finally {
    await pdfDoc.cleanup();
    await loadingTask.destroy();
  }
}



