import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type ExportStorageLocation =
  | 'web'
  | 'mediastore_downloads'
  | 'documents'
  | 'app_data'
  | 'app_cache';

export type ExportFailureStage =
  | 'prepare'
  | 'render'
  | 'encode'
  | 'mediastore'
  | 'documents'
  | 'app_data'
  | 'app_cache'
  | 'web_download'
  | 'save_picker';

export interface ExportAttemptError {
  stage: ExportFailureStage;
  code: string;
  message: string;
}

export class ExportSaveError extends Error {
  public readonly stage: ExportFailureStage;
  public readonly code: string;
  public readonly sizeBytes: number;
  public readonly sizeMbLabel: string;
  public readonly attempts: ExportAttemptError[];

  constructor(params: {
    message: string;
    stage: ExportFailureStage;
    code: string;
    sizeBytes: number;
    attempts?: ExportAttemptError[];
    cause?: unknown;
  }) {
    super(params.message);
    this.name = 'ExportSaveError';
    this.stage = params.stage;
    this.code = params.code;
    this.sizeBytes = Math.max(0, Number.isFinite(params.sizeBytes) ? params.sizeBytes : 0);
    this.sizeMbLabel = formatFileSizeMb(this.sizeBytes);
    this.attempts = params.attempts || [];
    if (params.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = params.cause;
    }
  }
}

export interface SaveExportFileResult {
  success: boolean;
  filename: string;
  folderPath: string;
  fullDisplayPath: string;
  storageLocation: ExportStorageLocation;
  uri?: string;
  blob: Blob;
  blobUrl?: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  sizeMbLabel: string;
}

export interface MediaStoreDownloadPluginLike {
  saveToDownloads: (options: {
    filename: string;
    mimeType: string;
    base64Data: string;
    subfolder?: string;
    relativePath?: string;
  }) => Promise<{ uri?: string; relativePath?: string }>;
  cleanupPending?: (options: {
    filename: string;
    subfolder: string;
    relativePath: string;
  }) => Promise<void>;
  deleteByUri?: (options: { uri: string }) => Promise<void>;
}

const BASE64_CHUNK_BYTES = 32768;
const BASE64_ENCODE_BLOCK_BYTES = 30720; // Divisible by 3 -> seamless base64 concatenation without mid-stream padding
const WEB_ANCHOR_REMOVE_DELAY_MS = 2000;
const WEB_BLOB_REVOKE_DELAY_MS = 120000;

let exportFilenameSequence = 0;

export function resetExportFilenameSequenceForTests(): void {
  exportFilenameSequence = 0;
}

export function formatFileSizeMb(sizeBytes: number): string {
  const safe = Math.max(0, Number.isFinite(sizeBytes) ? sizeBytes : 0);
  const mb = safe / (1024 * 1024);
  if (mb >= 10) return `${mb.toFixed(1)} MB`;
  return `${mb.toFixed(2)} MB`;
}

export function extractExportErrorCode(err: unknown): string {
  if (!err) return 'UNKNOWN';
  if (typeof err === 'object') {
    const rec = err as { code?: unknown; name?: unknown; message?: unknown };
    if (typeof rec.code === 'string' && rec.code.trim()) {
      return rec.code.trim();
    }
    if (typeof rec.code === 'number') {
      return `ERR_${rec.code}`;
    }
    const msg = typeof rec.message === 'string' ? rec.message : '';
    const match = msg.match(
      /\b(EACCES|ENOSPC|EPERM|ENOENT|EBUSY|EROFS|EINVAL|EEXIST|QuotaExceededError|SecurityError|NotAllowedError|AbortError)\b/i
    );
    if (match) return match[1];
    if (typeof rec.name === 'string' && rec.name.trim() && rec.name !== 'Error') {
      return rec.name.trim();
    }
  }
  const text = String(err);
  const match = text.match(
    /\b(EACCES|ENOSPC|EPERM|ENOENT|EBUSY|EROFS|EINVAL|EEXIST|QuotaExceededError|SecurityError|NotAllowedError|AbortError)\b/i
  );
  return match ? match[1] : 'UNKNOWN';
}

export function sanitizeExportFilenameToken(
  raw: string,
  fallback: string = 'PETA',
  maxLen: number = 32
): string {
  const cleaned = String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen).replace(/_+$/g, '') || fallback;
}

export function sanitizeExportFilename(rawName: string): string {
  const trimmed = (rawName || 'LANDNAV_PETA.pdf').trim();
  const lastDot = trimmed.lastIndexOf('.');
  const base = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const ext = lastDot > 0 ? trimmed.slice(lastDot + 1).toLowerCase() : 'pdf';
  const cleanBase = base
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  const cleanExt = ext.replace(/[^a-z0-9]/g, '') || 'pdf';
  return `${cleanBase || 'LANDNAV_PETA'}.${cleanExt}`;
}

export function formatBasemapToken(rawBasemap?: string | null): string {
  const val = String(rawBasemap || '').trim().toLowerCase();
  if (!val) return 'CUSTOM';
  if (val === 'rbi_big' || val.includes('rbi')) return 'RBI_BIG';
  if (val === 'opentopomap' || val.includes('opentopo')) return 'OPENTOPO';
  if (val === 'esri_world_imagery' || val.includes('esri') || val.includes('imagery')) {
    return 'ESRI_IMG';
  }
  if (val === 'terrain_hillshade' || val.includes('hillshade') || val.includes('terrain')) {
    return 'TERRAIN';
  }
  return sanitizeExportFilenameToken(rawBasemap || 'CUSTOM', 'CUSTOM', 24);
}

export function formatCoordSystemToken(coordSystem: string): string {
  const upper = String(coordSystem || 'UTM').trim().toUpperCase();
  if (upper === 'GEO') return 'GEO_DMS';
  if (upper === 'GEO_DD') return 'GEO_DD';
  if (upper === 'BOTH') return 'UTM_GEO';
  if (upper === 'NONE') return 'POLOS';
  return 'UTM';
}

export function formatTimestampForFilename(now: Date = new Date()): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const yyyy = now.getFullYear();
  const mm = pad2(now.getMonth() + 1);
  const dd = pad2(now.getDate());
  const hh = pad2(now.getHours());
  const mi = pad2(now.getMinutes());
  const ss = pad2(now.getSeconds());
  return `${yyyy}-${mm}-${dd}_${hh}-${mi}-${ss}`;
}

function generateUniqueExportSuffix(now: Date): string {
  exportFilenameSequence = (exportFilenameSequence + 1) % 10000;
  const seqStr = String(exportFilenameSequence).padStart(2, '0');
  const msStr = String(now.getMilliseconds()).padStart(3, '0');
  const randStr = Math.floor(Math.random() * 1296)
    .toString(36)
    .padStart(2, '0')
    .slice(0, 2);
  return `${seqStr}_${msStr}${randStr}`;
}

/**
 * Standardized unique filename across all print/export variations:
 * - Deterministic when caller supplies an explicit `now` without `includeUniqueSuffix` / `uniqueSuffix`
 * - Guaranteed unique (sequence + ms + random) for every live export (`now` omitted or `includeUniqueSuffix: true`)
 *
 * Example: `LANDNAV_RBI_BIG_A4_UTM_300dpi_2026-12-18_07-58-00_01_423k9.pdf`
 */
export function formatStandardizedExportFilename(params: {
  basemap?: string | null;
  paperSize: string;
  coordSystem: string;
  dpi: number;
  extension: 'pdf' | 'png' | 'jpg' | 'tfw';
  now?: Date;
  uniqueSuffix?: string;
  includeUniqueSuffix?: boolean;
}): string {
  const basemapTok = formatBasemapToken(params.basemap);
  const paperTok = sanitizeExportFilenameToken(params.paperSize, 'A4', 10);
  const coordTok = formatCoordSystemToken(params.coordSystem);
  const dpiNum = Number.isFinite(params.dpi) ? Math.max(72, Math.round(params.dpi)) : 150;
  const effectiveNow = params.now ?? new Date();
  const ts = formatTimestampForFilename(effectiveNow);
  const ext = String(params.extension || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');

  const explicitSuffix = params.uniqueSuffix
    ? params.uniqueSuffix.replace(/[^a-zA-Z0-9_-]+/g, '')
    : '';
  const shouldAppendUnique =
    Boolean(explicitSuffix) || params.includeUniqueSuffix === true || params.now === undefined;
  const suffix = shouldAppendUnique
    ? `_${explicitSuffix || generateUniqueExportSuffix(effectiveNow)}`
    : '';

  return sanitizeExportFilename(
    `LANDNAV_${basemapTok}_${paperTok}_${coordTok}_${dpiNum}dpi_${ts}${suffix}.${ext}`
  );
}

export function formatFileSizeLabel(sizeBytes: number): string {
  const safe = Math.max(0, Number.isFinite(sizeBytes) ? sizeBytes : 0);
  if (safe < 1024) return `${safe} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

export function encodeUint8ArrayToBase64Chunked(bytes: Uint8Array): string {
  if (!bytes || bytes.byteLength === 0) return '';
  if (typeof btoa === 'function') {
    const outParts: string[] = [];
    for (let offset = 0; offset < bytes.byteLength; offset += BASE64_ENCODE_BLOCK_BYTES) {
      const slice = bytes.subarray(
        offset,
        Math.min(bytes.byteLength, offset + BASE64_ENCODE_BLOCK_BYTES)
      );
      let binary = '';
      for (let i = 0; i < slice.length; i += BASE64_CHUNK_BYTES) {
        const sub = slice.subarray(i, Math.min(slice.length, i + BASE64_CHUNK_BYTES));
        binary += String.fromCharCode(...sub);
      }
      outParts.push(btoa(binary));
    }
    return outParts.join('');
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  throw new Error('Base64 encoder is unavailable in this environment.');
}

function toBlobOnly(
  data: Blob | Uint8Array | string,
  mimeType: string
): { blob: Blob; isText: boolean; textContent?: string } {
  if (typeof data === 'string') {
    const blob = new Blob([data], { type: mimeType });
    return { blob, isText: true, textContent: data };
  }
  if (data instanceof Uint8Array) {
    const blob = new Blob([data as unknown as BlobPart], { type: mimeType });
    return { blob, isText: false };
  }
  const blob = data.type === mimeType ? data : new Blob([data], { type: mimeType });
  return { blob, isText: false };
}

export async function dataToBlobAndBase64(
  data: Blob | Uint8Array | string,
  mimeType: string
): Promise<{ blob: Blob; isText: boolean; textContent?: string; base64Data?: string }> {
  if (typeof data === 'string') {
    const blob = new Blob([data], { type: mimeType });
    return { blob, isText: true, textContent: data };
  }

  let bytes: Uint8Array | null = null;
  let blob: Blob;

  if (data instanceof Uint8Array) {
    bytes = data;
    blob = new Blob([data as unknown as BlobPart], { type: mimeType });
  } else {
    blob = data.type === mimeType ? data : new Blob([data], { type: mimeType });
    if (typeof blob.arrayBuffer === 'function') {
      const buf = await blob.arrayBuffer();
      bytes = new Uint8Array(buf);
    } else if (typeof FileReader !== 'undefined') {
      const base64DataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('Gagal membaca data blob.'));
        reader.readAsDataURL(blob);
      });
      const commaIdx = base64DataUrl.indexOf(',');
      return {
        blob,
        isText: false,
        base64Data: commaIdx >= 0 ? base64DataUrl.slice(commaIdx + 1) : base64DataUrl,
      };
    } else {
      throw new Error('Tidak dapat mengonversi Blob di lingkungan ini.');
    }
  }

  const base64Data = encodeUint8ArrayToBase64Chunked(bytes);
  bytes = null;
  return {
    blob,
    isText: false,
    base64Data,
  };
}

export function formatExportErrorWithMemoryHint(err: unknown, fallbackLabel: string): string {
  if (err instanceof ExportSaveError) {
    const detail = err.message || fallbackLabel;
    if (/memory|oom|out of memory|allocation|quota|canvas|size/i.test(detail)) {
      return `${fallbackLabel} [tahap: ${err.stage}, kode: ${err.code}, ukuran: ${err.sizeMbLabel}]: Memori perangkat tidak cukup untuk resolusi tinggi. Coba turunkan resolusi ke 150 DPI atau 200 DPI.`;
    }
    return `${fallbackLabel} [tahap: ${err.stage}, kode: ${err.code}, ukuran: ${err.sizeMbLabel}]: ${detail}`;
  }
  const msg = err instanceof Error ? err.message : String(err || fallbackLabel);
  const code = extractExportErrorCode(err);
  if (/memory|oom|out of memory|allocation|quota|canvas|size/i.test(msg)) {
    return `${fallbackLabel} [kode: ${code}]: Memori perangkat tidak cukup untuk resolusi tinggi. Coba turunkan resolusi ke 150 DPI atau 200 DPI.`;
  }
  return `${fallbackLabel} [kode: ${code}]: ${msg || fallbackLabel}`;
}

export function isSaveFilePickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (
    typeof Capacitor !== 'undefined' &&
    typeof Capacitor.isNativePlatform === 'function' &&
    Capacitor.isNativePlatform()
  ) {
    return false;
  }
  const fn = (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  return typeof fn === 'function';
}

export async function saveBlobWithFilePicker(params: {
  blob: Blob;
  filename: string;
  mimeType: string;
  description?: string;
}): Promise<'saved' | 'cancelled' | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';
  const pickerFn = (
    window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName?: string;
        types?: Array<{ description?: string; accept: Record<string, string[]> }>;
      }) => Promise<{
        createWritable: () => Promise<{
          write: (data: Blob) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    }
  ).showSaveFilePicker;

  if (typeof pickerFn !== 'function') return 'unsupported';

  const cleanFilename = sanitizeExportFilename(params.filename);
  const dotIdx = cleanFilename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? cleanFilename.slice(dotIdx).toLowerCase() : '.pdf';
  try {
    const handle = await pickerFn({
      suggestedName: cleanFilename,
      types: [
        {
          description:
            params.description ||
            (ext === '.png'
              ? 'Gambar Peta PNG'
              : ext === '.jpg' || ext === '.jpeg'
              ? 'Gambar Peta JPG'
              : 'Dokumen GeoPDF'),
          accept: { [params.mimeType]: [ext] },
        },
      ],
    });
    const writable = await handle.createWritable();
    await writable.write(params.blob);
    await writable.close();
    return 'saved';
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    throw new ExportSaveError({
      message: err instanceof Error ? err.message : String(err || 'Gagal membuka dialog Simpan Sebagai'),
      stage: 'save_picker',
      code: extractExportErrorCode(err),
      sizeBytes: params.blob.size,
      cause: err,
    });
  }
}

/**
 * Single direct-save pipeline used by ALL export formats (GeoPDF, PNG, JPG, TFW) across
 * Web/PWA and Android Capacitor.
 *
 * CRITICAL GUARANTEES:
 * 1. NEVER opens Share.share() / navigator.share() or window.open() automatically.
 * 2. Web/PWA: SKIPS Base64 encoding completely to prevent 2x-3x smartphone RAM spikes.
 *    Always allocates a fresh Blob Object URL per export and revokes after a long safe delay (120s).
 * 3. Android Capacitor:
 *    - Never uses `<a download>` blob URLs in Android WebView.
 *    - Tier 1: Optional native MediaStore plugin (`LandnavMediaStore.saveToDownloads`) with
 *      `relativePath: "Download/<subfolder>/"` (trailing slash). On failure, runs `cleanupPending` /
 *      `deleteByUri` in `catch` so no stale `IS_PENDING` entry blocks subsequent saves.
 *    - Tier 2: `Directory.Documents` (`LANDNAV_LAB/<filename>`) with pure chunked Base64 (NO `encoding` for binary).
 *    - Tier 3: `Directory.Data` (`LANDNAV_LAB/<filename>`).
 *    - Tier 4: `Directory.Cache` (`LANDNAV_LAB/<filename>`).
 *    - Releases giant `base64Data` string immediately in `finally`.
 *    - If all tiers fail, throws structured `ExportSaveError` with stage, code, file size (MB), and attempts.
 */
export async function saveExportFile(params: {
  data: Blob | Uint8Array | string;
  filename: string;
  mimeType: string;
  subfolder?: string;
  keepBlobUrlAlive?: boolean;
  isNativeOverride?: boolean;
  filesystemOverride?: Pick<typeof Filesystem, 'writeFile'>;
  mediaStoreOverride?: MediaStoreDownloadPluginLike | null;
}): Promise<SaveExportFileResult> {
  const {
    data,
    filename,
    mimeType,
    subfolder = 'LANDNAV_LAB',
    keepBlobUrlAlive = false,
    isNativeOverride,
    filesystemOverride,
    mediaStoreOverride,
  } = params;

  const cleanFilename = sanitizeExportFilename(filename);
  const cleanSubfolder =
    String(subfolder || 'LANDNAV_LAB')
      .replace(/[\\:*?"<>|]+/g, '_')
      .replace(/^\/+|\/+$/g, '') || 'LANDNAV_LAB';

  const isNative =
    typeof isNativeOverride === 'boolean'
      ? isNativeOverride
      : typeof Capacitor !== 'undefined' &&
        typeof Capacitor.isNativePlatform === 'function' &&
        Capacitor.isNativePlatform();

  // Lightweight Blob creation without Base64 overhead on Web/PWA!
  const webPrepared = toBlobOnly(data, mimeType);
  const sizeBytes = webPrepared.blob.size;
  if (sizeBytes <= 0) {
    throw new ExportSaveError({
      message: `File ${cleanFilename} kosong (0 byte) dan gagal disimpan.`,
      stage: 'prepare',
      code: 'EMPTY_FILE',
      sizeBytes: 0,
    });
  }
  const sizeLabel = formatFileSizeLabel(sizeBytes);
  const sizeMbLabel = formatFileSizeMb(sizeBytes);

  if (isNative) {
    const relativeSubpath = `${cleanSubfolder}/${cleanFilename}`;
    const mediaStoreRelativePath = `Download/${cleanSubfolder}/`;
    const attempts: ExportAttemptError[] = [];
    const writeFile = (opts: Parameters<typeof Filesystem.writeFile>[0]) =>
      filesystemOverride ? filesystemOverride.writeFile(opts) : Filesystem.writeFile(opts);

    let encodedBase64: string | undefined;
    try {
      if (!webPrepared.isText) {
        try {
          const nativePrepared = await dataToBlobAndBase64(data, mimeType);
          encodedBase64 = nativePrepared.base64Data;
        } catch (encodeErr: unknown) {
          throw new ExportSaveError({
            message:
              encodeErr instanceof Error
                ? encodeErr.message
                : String(encodeErr || 'Gagal mengenkode file biner untuk Android.'),
            stage: 'encode',
            code: extractExportErrorCode(encodeErr),
            sizeBytes,
            cause: encodeErr,
          });
        }
      }

      // Tier 1: Optional native Android MediaStore Downloads plugin (Android 10+ public Download/LANDNAV_LAB/)
      const runtimeMediaStore =
        mediaStoreOverride !== undefined
          ? mediaStoreOverride
          : ((
              Capacitor as unknown as {
                Plugins?: { LandnavMediaStore?: MediaStoreDownloadPluginLike };
              }
            )?.Plugins?.LandnavMediaStore ?? null);

      if (runtimeMediaStore && typeof runtimeMediaStore.saveToDownloads === 'function') {
        let partialUri: string | undefined;
        try {
          const msRes = await runtimeMediaStore.saveToDownloads({
            filename: cleanFilename,
            mimeType,
            base64Data: encodedBase64 || '',
            subfolder: cleanSubfolder,
            relativePath: mediaStoreRelativePath,
          });
          if (msRes && typeof msRes.uri === 'string' && msRes.uri.trim()) {
            return {
              success: true,
              filename: cleanFilename,
              folderPath: `Downloads/${cleanSubfolder}`,
              fullDisplayPath: `Downloads/${cleanSubfolder}/${cleanFilename}`,
              storageLocation: 'mediastore_downloads',
              uri: msRes.uri.trim(),
              blob: webPrepared.blob,
              mimeType,
              sizeBytes,
              sizeLabel,
              sizeMbLabel,
            };
          }
          partialUri = msRes?.uri;
          throw new Error('MediaStore tidak mengembalikan URI yang valid.');
        } catch (msErr: unknown) {
          attempts.push({
            stage: 'mediastore',
            code: extractExportErrorCode(msErr),
            message: msErr instanceof Error ? msErr.message : String(msErr),
          });
          // Clean up any stale IS_PENDING MediaStore entry so subsequent saves are never blocked
          if (typeof runtimeMediaStore.cleanupPending === 'function') {
            try {
              await runtimeMediaStore.cleanupPending({
                filename: cleanFilename,
                subfolder: cleanSubfolder,
                relativePath: mediaStoreRelativePath,
              });
            } catch {
              // Ignore cleanup error so fallback proceeds cleanly
            }
          }
          if (partialUri && typeof runtimeMediaStore.deleteByUri === 'function') {
            try {
              await runtimeMediaStore.deleteByUri({ uri: partialUri });
            } catch {
              // Ignore cleanup error so fallback proceeds cleanly
            }
          }
        }
      }

      const buildWritePayload = (directory: Directory) =>
        webPrepared.isText
          ? {
              path: relativeSubpath,
              data: webPrepared.textContent || '',
              directory,
              encoding: Encoding.UTF8,
              recursive: true,
            }
          : {
              path: relativeSubpath,
              data: encodedBase64 || '',
              directory,
              // CRITICAL: NO `encoding` parameter for pure binary Base64 writes!
              recursive: true,
            };

      // Tier 2: Public Directory.Documents/LANDNAV_LAB
      try {
        const docRes = await writeFile(buildWritePayload(Directory.Documents));
        const uri = typeof docRes?.uri === 'string' ? docRes.uri.trim() : '';
        if (uri) {
          return {
            success: true,
            filename: cleanFilename,
            folderPath: `Documents/${cleanSubfolder}`,
            fullDisplayPath: `Documents/${cleanSubfolder}/${cleanFilename}`,
            storageLocation: 'documents',
            uri,
            blob: webPrepared.blob,
            mimeType,
            sizeBytes,
            sizeLabel,
            sizeMbLabel,
          };
        }
        throw new Error('Directory.Documents tidak mengembalikan URI yang valid.');
      } catch (docErr: unknown) {
        attempts.push({
          stage: 'documents',
          code: extractExportErrorCode(docErr),
          message: docErr instanceof Error ? docErr.message : String(docErr),
        });
      }

      // Tier 3: App-private Directory.Data/LANDNAV_LAB (never hits Scoped Storage EACCES)
      try {
        const dataRes = await writeFile(buildWritePayload(Directory.Data));
        const uri = typeof dataRes?.uri === 'string' ? dataRes.uri.trim() : '';
        if (uri) {
          return {
            success: true,
            filename: cleanFilename,
            folderPath: `Penyimpanan Lokal (${cleanSubfolder})`,
            fullDisplayPath: `Data/${cleanSubfolder}/${cleanFilename}`,
            storageLocation: 'app_data',
            uri,
            blob: webPrepared.blob,
            mimeType,
            sizeBytes,
            sizeLabel,
            sizeMbLabel,
          };
        }
        throw new Error('Directory.Data tidak mengembalikan URI yang valid.');
      } catch (dataErr: unknown) {
        attempts.push({
          stage: 'app_data',
          code: extractExportErrorCode(dataErr),
          message: dataErr instanceof Error ? dataErr.message : String(dataErr),
        });
      }

      // Tier 4: App Cache Directory.Cache/LANDNAV_LAB
      try {
        const cacheRes = await writeFile(buildWritePayload(Directory.Cache));
        const cacheUri = typeof cacheRes?.uri === 'string' ? cacheRes.uri.trim() : '';
        if (!cacheUri) {
          throw new Error('Directory.Cache tidak mengembalikan URI yang valid.');
        }
        return {
          success: true,
          filename: cleanFilename,
          folderPath: `Cache Aplikasi (${cleanSubfolder})`,
          fullDisplayPath: `Cache/${cleanSubfolder}/${cleanFilename}`,
          storageLocation: 'app_cache',
          uri: cacheUri,
          blob: webPrepared.blob,
          mimeType,
          sizeBytes,
          sizeLabel,
          sizeMbLabel,
        };
      } catch (cacheErr: unknown) {
        const cacheCode = extractExportErrorCode(cacheErr);
        const cacheMsg = cacheErr instanceof Error ? cacheErr.message : String(cacheErr);
        attempts.push({
          stage: 'app_cache',
          code: cacheCode,
          message: cacheMsg,
        });
        const summary = attempts.map((a) => `${a.stage}(${a.code}): ${a.message}`).join(' | ');
        throw new ExportSaveError({
          message: `Semua jalur penyimpanan Android gagal untuk ${cleanFilename} — ${summary}`,
          stage: 'app_cache',
          code: cacheCode,
          sizeBytes,
          attempts,
          cause: cacheErr,
        });
      }
    } finally {
      // Immediately release giant Base64 string reference for WebView GC
      encodedBase64 = undefined;
    }
  }

  // Web / PWA direct download without Base64 encoding, without auto-share, and without instant URL revocation
  let blobUrl: string | undefined;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      blobUrl = URL.createObjectURL(webPrepared.blob);
      const link = document.createElement('a');
      link.download = cleanFilename;
      link.href = blobUrl;
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        try {
          link.remove();
        } catch {
          // ignore
        }
      }, WEB_ANCHOR_REMOVE_DELAY_MS);
      if (!keepBlobUrlAlive) {
        const urlToRevoke = blobUrl;
        window.setTimeout(() => {
          try {
            URL.revokeObjectURL(urlToRevoke);
          } catch {
            // ignore
          }
        }, WEB_BLOB_REVOKE_DELAY_MS);
      }
    } catch (webErr: unknown) {
      if (blobUrl) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
        blobUrl = undefined;
      }
      throw new ExportSaveError({
        message: webErr instanceof Error ? webErr.message : String(webErr || 'Unduhan browser gagal.'),
        stage: 'web_download',
        code: extractExportErrorCode(webErr),
        sizeBytes,
        cause: webErr,
      });
    }
  }

  return {
    success: true,
    filename: cleanFilename,
    folderPath: 'Downloads (Browser)',
    fullDisplayPath: `Downloads/${cleanFilename}`,
    storageLocation: 'web',
    blob: webPrepared.blob,
    blobUrl,
    mimeType,
    sizeBytes,
    sizeLabel,
    sizeMbLabel,
  };
}

/**
 * Explicit user-triggered "Bagikan" action ONLY. Never called automatically during Save.
 */
export async function shareSavedExportFile(params: {
  filename: string;
  blob: Blob;
  mimeType: string;
  nativeUri?: string;
  blobUrl?: string;
}): Promise<'shared' | 'cancelled' | 'downloaded'> {
  const { filename, blob, mimeType, nativeUri, blobUrl } = params;
  const cleanFilename = sanitizeExportFilename(filename);
  const isNative =
    typeof Capacitor !== 'undefined' &&
    typeof Capacitor.isNativePlatform === 'function' &&
    Capacitor.isNativePlatform();

  if (isNative) {
    let shareUri = nativeUri || '';
    if (!shareUri || !shareUri.startsWith('file://')) {
      const prepared = await dataToBlobAndBase64(blob, mimeType);
      const b64 = prepared.base64Data || '';
      prepared.base64Data = undefined;
      const cacheRes = await Filesystem.writeFile({
        path: `share_tmp/${cleanFilename}`,
        data: b64,
        directory: Directory.Cache,
        recursive: true,
      });
      shareUri = cacheRes.uri;
    }
    await Share.share({
      title: cleanFilename,
      text: `${cleanFilename} — LANDNAV LAB`,
      url: shareUri,
      dialogTitle: 'Bagikan Peta',
    });
    return 'shared';
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], cleanFilename, { type: mimeType });
      const canShare =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : true;
      if (canShare) {
        await navigator.share({ title: cleanFilename, files: [file] });
        return 'shared';
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const url = blobUrl || URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = cleanFilename;
    link.href = url;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        link.remove();
      } catch {
        // ignore
      }
    }, WEB_ANCHOR_REMOVE_DELAY_MS);
    if (!blobUrl) {
      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      }, WEB_BLOB_REVOKE_DELAY_MS);
    }
  }
  return 'downloaded';
}
