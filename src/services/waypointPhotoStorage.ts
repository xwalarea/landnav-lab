import localforage from 'localforage';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

export const WAYPOINT_PHOTO_MAX_LONG_EDGE_PX = 1920;
export const WAYPOINT_PHOTO_JPEG_QUALITY = 0.84;
export const WAYPOINT_PHOTO_DB_NAME = 'landnav-waypoint-photos-v1';
export const WAYPOINT_PHOTO_STORE_NAME = 'waypoint_photos';
export const WAYPOINT_PHOTO_NATIVE_DIR = 'landnav_waypoint_photos';
export const WAYPOINT_PHOTOS_CHANGED_EVENT = 'landnav:waypoint-photos-changed';

export type WaypointPhotoSource = 'camera' | 'file';

export interface WaypointPhotoAttachment {
  id: string;
  waypointId: string;
  fileName: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes?: number;
  capturedAt: string;
  source: WaypointPhotoSource;
  blob?: Blob;
  dataUrl?: string;
}

export interface CompressedWaypointPhotoResult {
  blob: Blob;
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
  mimeType: 'image/jpeg';
  fileName: string;
}

export interface PendingWaypointPhotoDraft {
  tempId: string;
  blob: Blob;
  previewUrl: string;
  fileName: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
  capturedAt: string;
  source: WaypointPhotoSource;
}

interface StoredWaypointPhotoRecord {
  id: string;
  waypointId: string;
  fileName: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes?: number;
  capturedAt: string;
  source: WaypointPhotoSource;
  blob?: Blob;
  dataUrl?: string;
}

interface NativeWaypointPhotoPayload {
  id: string;
  waypointId: string;
  fileName: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes?: number;
  capturedAt: string;
  source: WaypointPhotoSource;
  base64: string;
}

export interface WaypointPhotoFilesystemAdapter {
  writeFile: (opts: {
    path: string;
    data: string;
    directory: Directory;
    encoding?: Encoding;
    recursive?: boolean;
  }) => Promise<unknown>;
  readFile: (opts: {
    path: string;
    directory: Directory;
    encoding?: Encoding;
  }) => Promise<{ data: string | Blob }>;
  readdir: (opts: {
    path: string;
    directory: Directory;
  }) => Promise<{ files: Array<string | { name: string }> }>;
  deleteFile: (opts: { path: string; directory: Directory }) => Promise<unknown>;
  rmdir: (opts: {
    path: string;
    directory: Directory;
    recursive?: boolean;
  }) => Promise<unknown>;
}

const memoryPhotoStore = new Map<string, StoredWaypointPhotoRecord>();
const objectUrlCache = new Map<string, string>();

let testIsNativePlatformOverride: boolean | null = null;
let testFilesystemOverride: WaypointPhotoFilesystemAdapter | null = null;
let photoStoreInstance: LocalForage | null = null;

export function setWaypointPhotoStorageTestHooks(hooks: {
  isNativePlatform?: boolean | null;
  filesystemAdapter?: WaypointPhotoFilesystemAdapter | null;
}): void {
  if ('isNativePlatform' in hooks) {
    testIsNativePlatformOverride = hooks.isNativePlatform ?? null;
  }
  if ('filesystemAdapter' in hooks) {
    testFilesystemOverride = hooks.filesystemAdapter ?? null;
  }
}

function isNativePlatformActive(): boolean {
  if (testIsNativePlatformOverride !== null) {
    return testIsNativePlatformOverride;
  }
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function getActiveFilesystem(): WaypointPhotoFilesystemAdapter {
  if (testFilesystemOverride) {
    return testFilesystemOverride;
  }
  return Filesystem as unknown as WaypointPhotoFilesystemAdapter;
}

function canUseIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

function getPhotoStore(): LocalForage | null {
  if (!canUseIndexedDb()) return null;
  if (!photoStoreInstance) {
    photoStoreInstance = localforage.createInstance({
      name: WAYPOINT_PHOTO_DB_NAME,
      storeName: WAYPOINT_PHOTO_STORE_NAME,
      driver: [localforage.INDEXEDDB],
      description: 'Offline-first HD photo attachments for LANDNAV LAB waypoints',
    });
  }
  return photoStoreInstance;
}

function sanitizePathSegment(raw: string): string {
  return String(raw || 'unknown')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120) || 'unknown';
}

function normalizePhotoFileName(rawName: string | undefined): string {
  const base = (rawName || `foto-wp-${Date.now()}`)
    .trim()
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${base || `foto-wp-${Date.now()}`}.jpg`;
}

function emitWaypointPhotosChanged(waypointId?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ waypointId?: string }>(WAYPOINT_PHOTOS_CHANGED_EVENT, {
      detail: { waypointId },
    })
  );
}

/**
 * Computes proportional HD dimensions capped at `maxLongEdgePx` (1920px by default).
 * Never upscales images that are already within the HD bound.
 */
export function computeHdScaledDimensions(
  width: number,
  height: number,
  maxLongEdgePx: number = WAYPOINT_PHOTO_MAX_LONG_EDGE_PX
): { width: number; height: number } {
  const safeMax = Math.max(64, Math.round(maxLongEdgePx));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 1280, height: 720 };
  }
  const longEdge = Math.max(width, height);
  if (longEdge <= safeMax) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }
  const scale = safeMax / longEdge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatPhotoSizeLabel(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe < 1024) return `${safe} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatPhotoTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dt.toISOString().slice(0, 16).replace('T', ' ');
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca Blob gambar.'));
      reader.readAsDataURL(blob);
    });
  }
  const buf = Buffer.from(await blob.arrayBuffer());
  return buf.toString('base64');
}

function base64ToBlob(base64: string, mimeType: string = 'image/jpeg'): Blob {
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  if (typeof atob === 'function') {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }
  const buf = Buffer.from(clean, 'base64');
  return new Blob([buf], { type: mimeType });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/i.exec(dataUrl);
  const mimeType = match?.[1] || 'image/jpeg';
  const payload = match?.[2] || '';
  return base64ToBlob(payload, mimeType);
}

async function loadImageSourceForCanvas(
  file: Blob
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // Ignore close failures
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak dapat dibaca atau format tidak didukung.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses any camera capture or local image file into a sharp HD JPEG
 * (max 1920px on the longest side, JPEG quality 0.84) using an offscreen canvas.
 */
export async function compressImageFileToHdJpeg(
  file: Blob | File,
  options: {
    maxLongEdgePx?: number;
    quality?: number;
    fileName?: string;
  } = {}
): Promise<CompressedWaypointPhotoResult> {
  const maxLongEdgePx = options.maxLongEdgePx ?? WAYPOINT_PHOTO_MAX_LONG_EDGE_PX;
  const quality = options.quality ?? WAYPOINT_PHOTO_JPEG_QUALITY;
  const rawName = options.fileName ?? ('name' in file ? file.name : undefined);
  const fileName = normalizePhotoFileName(rawName);
  const originalSizeBytes = file.size || 0;

  const decoded = await loadImageSourceForCanvas(file);
  try {
    const target = computeHdScaledDimensions(decoded.width, decoded.height, maxLongEdgePx);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Konteks canvas 2D tidak tersedia untuk kompresi gambar.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, target.width, target.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (outBlob) => {
            if (outBlob) {
              resolve(outBlob);
              return;
            }
            try {
              const fallbackDataUrl = canvas.toDataURL('image/jpeg', quality);
              resolve(dataUrlToBlob(fallbackDataUrl));
            } catch (err) {
              reject(err instanceof Error ? err : new Error('Gagal mengompresi gambar ke JPEG.'));
            }
          },
          'image/jpeg',
          quality
        );
      } else {
        try {
          const fallbackDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrlToBlob(fallbackDataUrl));
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Gagal mengompresi gambar ke JPEG.'));
        }
      }
    });

    return {
      blob,
      width: target.width,
      height: target.height,
      sizeBytes: blob.size,
      originalSizeBytes,
      mimeType: 'image/jpeg',
      fileName,
    };
  } finally {
    decoded.cleanup();
  }
}

export function getWaypointPhotoDisplayUrl(photo: WaypointPhotoAttachment): string | null {
  const cached = objectUrlCache.get(photo.id);
  if (cached) return cached;
  if (photo.blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(photo.blob);
    objectUrlCache.set(photo.id, url);
    return url;
  }
  if (photo.dataUrl) {
    return photo.dataUrl;
  }
  return null;
}

export function revokeWaypointPhotoDisplayUrl(photoId: string): void {
  const existing = objectUrlCache.get(photoId);
  if (existing && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(existing);
    } catch {
      // Ignore revoke errors
    }
  }
  objectUrlCache.delete(photoId);
}

function hydrateRecordToAttachment(rec: StoredWaypointPhotoRecord): WaypointPhotoAttachment {
  let blob = rec.blob;
  if (!blob && rec.dataUrl) {
    try {
      blob = dataUrlToBlob(rec.dataUrl);
    } catch {
      blob = undefined;
    }
  }
  return {
    id: rec.id,
    waypointId: rec.waypointId,
    fileName: rec.fileName,
    mimeType: 'image/jpeg',
    width: rec.width,
    height: rec.height,
    sizeBytes: rec.sizeBytes,
    originalSizeBytes: rec.originalSizeBytes,
    capturedAt: rec.capturedAt,
    source: rec.source,
    blob,
    dataUrl: rec.dataUrl,
  };
}

function buildNativePhotoPath(waypointId: string, photoId: string): string {
  return `${WAYPOINT_PHOTO_NATIVE_DIR}/${sanitizePathSegment(waypointId)}/${sanitizePathSegment(photoId)}.json`;
}

export async function saveWaypointPhoto(params: {
  waypointId: string;
  blob: Blob;
  width: number;
  height: number;
  sizeBytes?: number;
  originalSizeBytes?: number;
  fileName: string;
  source: WaypointPhotoSource;
  capturedAt?: string;
  id?: string;
}): Promise<WaypointPhotoAttachment> {
  const waypointId = String(params.waypointId || '').trim();
  if (!waypointId) {
    throw new Error('waypointId wajib diisi untuk menyimpan foto waypoint.');
  }
  const id =
    params.id ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `wp-photo-${crypto.randomUUID()}`
      : `wp-photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const capturedAt = params.capturedAt || new Date().toISOString();
  const sizeBytes = params.sizeBytes ?? params.blob.size;
  const record: StoredWaypointPhotoRecord = {
    id,
    waypointId,
    fileName: normalizePhotoFileName(params.fileName),
    mimeType: 'image/jpeg',
    width: Math.max(1, Math.round(params.width)),
    height: Math.max(1, Math.round(params.height)),
    sizeBytes,
    originalSizeBytes: params.originalSizeBytes,
    capturedAt,
    source: params.source,
    blob: params.blob,
  };

  memoryPhotoStore.set(id, record);

  const store = getPhotoStore();
  if (store) {
    try {
      await store.setItem(id, record);
    } catch {
      try {
        const base64 = await blobToBase64(params.blob);
        const fallbackRec: StoredWaypointPhotoRecord = {
          ...record,
          blob: undefined,
          dataUrl: `data:image/jpeg;base64,${base64}`,
        };
        memoryPhotoStore.set(id, fallbackRec);
        await store.setItem(id, fallbackRec);
      } catch {
        // Keep in-memory copy if IndexedDB write fails
      }
    }
  }

  if (isNativePlatformActive()) {
    try {
      const base64 = await blobToBase64(params.blob);
      const nativePayload: NativeWaypointPhotoPayload = {
        id: record.id,
        waypointId: record.waypointId,
        fileName: record.fileName,
        mimeType: 'image/jpeg',
        width: record.width,
        height: record.height,
        sizeBytes: record.sizeBytes,
        originalSizeBytes: record.originalSizeBytes,
        capturedAt: record.capturedAt,
        source: record.source,
        base64,
      };
      const fs = getActiveFilesystem();
      await fs.writeFile({
        path: buildNativePhotoPath(waypointId, id),
        data: JSON.stringify(nativePayload),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      });
    } catch (err) {
      console.warn('[LANDNAV] Gagal mencadangkan foto waypoint ke Filesystem native:', err);
    }
  }

  emitWaypointPhotosChanged(waypointId);
  return hydrateRecordToAttachment(memoryPhotoStore.get(id) ?? record);
}

export async function saveCompressedFileAsWaypointPhoto(
  waypointId: string,
  file: File,
  source: WaypointPhotoSource
): Promise<WaypointPhotoAttachment> {
  const compressed = await compressImageFileToHdJpeg(file, {
    fileName: file.name,
  });
  return saveWaypointPhoto({
    waypointId,
    blob: compressed.blob,
    width: compressed.width,
    height: compressed.height,
    sizeBytes: compressed.sizeBytes,
    originalSizeBytes: compressed.originalSizeBytes,
    fileName: compressed.fileName,
    source,
  });
}

async function listAllStoredPhotoRecords(): Promise<StoredWaypointPhotoRecord[]> {
  const byId = new Map<string, StoredWaypointPhotoRecord>(memoryPhotoStore);
  const store = getPhotoStore();
  if (store) {
    try {
      await store.iterate<StoredWaypointPhotoRecord, void>((value, key) => {
        if (value && typeof value === 'object' && value.waypointId) {
          byId.set(value.id || key, { ...value, id: value.id || key });
        }
      });
    } catch {
      // Fallback to memoryPhotoStore entries
    }
  }
  return Array.from(byId.values());
}

export async function getWaypointPhotos(waypointId: string): Promise<WaypointPhotoAttachment[]> {
  const cleanId = String(waypointId || '').trim();
  if (!cleanId) return [];

  const allRecords = await listAllStoredPhotoRecords();
  let matching = allRecords.filter((rec) => rec.waypointId === cleanId);

  if (matching.length === 0 && isNativePlatformActive()) {
    try {
      const fs = getActiveFilesystem();
      const dirPath = `${WAYPOINT_PHOTO_NATIVE_DIR}/${sanitizePathSegment(cleanId)}`;
      const dirRes = await fs.readdir({
        path: dirPath,
        directory: Directory.Data,
      });
      const store = getPhotoStore();
      for (const entry of dirRes.files || []) {
        const entryName = typeof entry === 'string' ? entry : entry.name;
        if (!entryName || !entryName.endsWith('.json')) continue;
        try {
          const readRes = await fs.readFile({
            path: `${dirPath}/${entryName}`,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
          });
          if (typeof readRes.data !== 'string') continue;
          const parsed = JSON.parse(readRes.data) as NativeWaypointPhotoPayload;
          if (!parsed || !parsed.id || !parsed.base64) continue;
          const blob = base64ToBlob(parsed.base64, 'image/jpeg');
          const rec: StoredWaypointPhotoRecord = {
            id: parsed.id,
            waypointId: cleanId,
            fileName: parsed.fileName || `${parsed.id}.jpg`,
            mimeType: 'image/jpeg',
            width: parsed.width || 1280,
            height: parsed.height || 720,
            sizeBytes: parsed.sizeBytes || blob.size,
            originalSizeBytes: parsed.originalSizeBytes,
            capturedAt: parsed.capturedAt || new Date().toISOString(),
            source: parsed.source === 'camera' ? 'camera' : 'file',
            blob,
          };
          memoryPhotoStore.set(rec.id, rec);
          if (store) {
            await store.setItem(rec.id, rec).catch(() => null);
          }
          matching.push(rec);
        } catch {
          // Skip corrupted native entry
        }
      }
    } catch {
      // Directory does not exist yet
    }
  }

  matching.sort(
    (a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime()
  );

  return matching.map(hydrateRecordToAttachment);
}

export async function getWaypointPhotoCountsMap(): Promise<Record<string, number>> {
  const all = await listAllStoredPhotoRecords();
  const counts: Record<string, number> = {};
  for (const rec of all) {
    if (!rec.waypointId) continue;
    counts[rec.waypointId] = (counts[rec.waypointId] || 0) + 1;
  }
  return counts;
}

export async function deleteWaypointPhoto(
  photoId: string,
  waypointIdHint?: string
): Promise<void> {
  const cleanPhotoId = String(photoId || '').trim();
  if (!cleanPhotoId) return;

  let resolvedWaypointId = waypointIdHint;
  const memRec = memoryPhotoStore.get(cleanPhotoId);
  if (memRec) {
    resolvedWaypointId = resolvedWaypointId || memRec.waypointId;
    memoryPhotoStore.delete(cleanPhotoId);
  }

  revokeWaypointPhotoDisplayUrl(cleanPhotoId);

  const store = getPhotoStore();
  if (store) {
    try {
      if (!resolvedWaypointId) {
        const existing = await store.getItem<StoredWaypointPhotoRecord>(cleanPhotoId);
        if (existing?.waypointId) {
          resolvedWaypointId = existing.waypointId;
        }
      }
      await store.removeItem(cleanPhotoId);
    } catch {
      // Ignore store errors
    }
  }

  if (isNativePlatformActive() && resolvedWaypointId) {
    try {
      const fs = getActiveFilesystem();
      await fs.deleteFile({
        path: buildNativePhotoPath(resolvedWaypointId, cleanPhotoId),
        directory: Directory.Data,
      });
    } catch {
      // Ignore missing native file
    }
  }

  emitWaypointPhotosChanged(resolvedWaypointId);
}

export async function deleteWaypointPhotos(waypointId: string): Promise<void> {
  const cleanId = String(waypointId || '').trim();
  if (!cleanId) return;

  const allRecords = await listAllStoredPhotoRecords();
  const targetIds = allRecords
    .filter((rec) => rec.waypointId === cleanId)
    .map((rec) => rec.id);

  const store = getPhotoStore();
  for (const photoId of targetIds) {
    memoryPhotoStore.delete(photoId);
    revokeWaypointPhotoDisplayUrl(photoId);
    if (store) {
      try {
        await store.removeItem(photoId);
      } catch {
        // Ignore single item deletion errors
      }
    }
  }

  if (isNativePlatformActive()) {
    try {
      const fs = getActiveFilesystem();
      await fs.rmdir({
        path: `${WAYPOINT_PHOTO_NATIVE_DIR}/${sanitizePathSegment(cleanId)}`,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Ignore missing native directory
    }
  }

  emitWaypointPhotosChanged(cleanId);
}

export async function deleteWaypointPhotosBatch(
  waypointIds: ReadonlyArray<string>
): Promise<void> {
  for (const wpId of waypointIds) {
    if (wpId) {
      await deleteWaypointPhotos(wpId);
    }
  }
}

export async function clearAllWaypointPhotos(): Promise<void> {
  for (const photoId of Array.from(objectUrlCache.keys())) {
    revokeWaypointPhotoDisplayUrl(photoId);
  }
  memoryPhotoStore.clear();

  const store = getPhotoStore();
  if (store) {
    try {
      await store.clear();
    } catch {
      // Ignore clear failure
    }
  }

  if (isNativePlatformActive()) {
    try {
      const fs = getActiveFilesystem();
      await fs.rmdir({
        path: WAYPOINT_PHOTO_NATIVE_DIR,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Ignore missing native root folder
    }
  }

  emitWaypointPhotosChanged();
}
