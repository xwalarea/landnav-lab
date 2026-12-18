import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import type { MapCatalogItem } from '../types/map';

export type UnifiedMapFormatType = 'geopdf' | 'geotiff' | 'kmz' | 'kml' | 'offline_tiles';

export interface UnifiedCatalogBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface UnifiedCatalogEntry {
  id: string;
  name: string;
  type: UnifiedMapFormatType;
  bounds: UnifiedCatalogBounds;
  sizeBytes: number;
  createdAt: string;
  thumbnailDataUrl: string;
  storagePath: string;
  // Additional operational metadata for seamless map activation
  fileName?: string;
  mimeType?: string;
  minZoom?: number;
  maxZoom?: number;
  provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  tileCount?: number;
  tileUrls?: string[];
  mapCatalogItem?: MapCatalogItem;
}

export interface SaveToUnifiedCatalogInput {
  id?: string;
  name: string;
  type: UnifiedMapFormatType;
  bounds: UnifiedCatalogBounds;
  sizeBytes?: number;
  createdAt?: string;
  thumbnailDataUrl?: string;
  binaryData?: Blob | Uint8Array | ArrayBuffer | string;
  fileName?: string;
  mimeType?: string;
  minZoom?: number;
  maxZoom?: number;
  provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  tileCount?: number;
  tileUrls?: string[];
  mapCatalogItem?: MapCatalogItem;
  autoSaveToCatalog?: boolean;
}

export interface CapacitorFilesystemAdapter {
  writeFile(options: {
    path: string;
    data: string;
    directory: Directory;
    recursive?: boolean;
  }): Promise<{ uri: string }>;
  readFile(options: {
    path: string;
    directory: Directory;
  }): Promise<{ data: string | Blob }>;
  deleteFile(options: {
    path: string;
    directory: Directory;
  }): Promise<void>;
}

const UNIFIED_CATALOG_DB_NAME = 'landnav_unified_map_catalog_db_v1';
const UNIFIED_CATALOG_DB_VERSION = 1;
const STORE_CATALOG_INDEX = 'catalog_index';
const STORE_CATALOG_BLOBS = 'catalog_blobs';
const UNIFIED_CATALOG_LS_KEY = 'landnav_unified_catalog_index_v1';
const TILE_CACHE_NAME = 'landnav-map-tiles-cache-v1';
const OFFLINE_TILE_PACKAGES_STORAGE_KEY = 'landnav_offline_tile_packages_v1';
const CAPACITOR_CATALOG_FOLDER = 'landnav_catalog';

// In-memory mirrors for deterministic synchronous/test environments and immediate UI reactivity
const memoryCatalogIndex = new Map<string, UnifiedCatalogEntry>();
const memoryCatalogBlobs = new Map<string, Uint8Array>();
const MAX_MEMORY_CATALOG_BLOB_BYTES = 16 * 1024 * 1024; // 16 MB soft cap to avoid smartphone OOM on repeated exports

function cacheCatalogBlobInMemory(id: string, bytes: Uint8Array): void {
  if (bytes.byteLength > MAX_MEMORY_CATALOG_BLOB_BYTES) {
    memoryCatalogBlobs.delete(id);
    return;
  }
  let total = 0;
  for (const val of memoryCatalogBlobs.values()) {
    total += val.byteLength;
  }
  if (total + bytes.byteLength > MAX_MEMORY_CATALOG_BLOB_BYTES) {
    for (const key of Array.from(memoryCatalogBlobs.keys())) {
      const removed = memoryCatalogBlobs.get(key);
      memoryCatalogBlobs.delete(key);
      if (removed) total -= removed.byteLength;
      if (total + bytes.byteLength <= MAX_MEMORY_CATALOG_BLOB_BYTES) break;
    }
  }
  memoryCatalogBlobs.set(id, bytes);
}

let platformOverride: boolean | null = null;
let filesystemOverride: CapacitorFilesystemAdapter | null = null;

/**
 * Allows unit tests to deterministically simulate Capacitor APK vs Web/PWA runtime
 * and mock Capacitor Filesystem calls.
 */
export function configureMapStorageTestEnvironment(options: {
  isNativePlatform?: boolean | null;
  filesystemAdapter?: CapacitorFilesystemAdapter | null;
  clearMemory?: boolean;
}): void {
  if (options.isNativePlatform !== undefined) {
    platformOverride = options.isNativePlatform;
  }
  if (options.filesystemAdapter !== undefined) {
    filesystemOverride = options.filesystemAdapter;
  }
  if (options.clearMemory) {
    memoryCatalogIndex.clear();
    memoryCatalogBlobs.clear();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(UNIFIED_CATALOG_LS_KEY);
    }
  }
}

/**
 * Detects whether the current runtime is Capacitor Native APK or Web/PWA.
 */
export function isCapacitorNativeRuntime(): boolean {
  if (platformOverride !== null) {
    return platformOverride;
  }
  try {
    return Boolean(Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

function getActiveFilesystem(): CapacitorFilesystemAdapter {
  if (filesystemOverride) {
    return filesystemOverride;
  }
  return Filesystem as unknown as CapacitorFilesystemAdapter;
}

/**
 * Formats a clean default name for offline tile area downloads:
 * e.g. "Area Offline 29/11/2026 16:45"
 */
export function formatOfflineAreaDefaultName(now: Date = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `Area Offline ${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Formats byte count into a clean human-readable MB / KB label.
 */
export function formatCatalogSizeBytes(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return '0.1 MB';
  }
  const mb = sizeBytes / (1024 * 1024);
  if (mb >= 0.1) {
    return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
  }
  const kb = Math.max(1, Math.round(sizeBytes / 1024));
  return `${kb} KB`;
}

/**
 * Formats format badge label for uniform catalog cards.
 */
export function getUnifiedFormatBadgeMeta(type: UnifiedMapFormatType): {
  label: string;
  badgeClass: string;
  actionLabel: string;
} {
  switch (type) {
    case 'geopdf':
      return {
        label: 'GEOPDF',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
        actionLabel: 'Aktifkan / Jadikan Overlay',
      };
    case 'geotiff':
      return {
        label: 'GEOTIFF',
        badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
        actionLabel: 'Aktifkan / Jadikan Overlay',
      };
    case 'kmz':
      return {
        label: 'KMZ OVERLAY',
        badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50',
        actionLabel: 'Aktifkan / Jadikan Overlay',
      };
    case 'kml':
      return {
        label: 'KML VEKTOR',
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
        actionLabel: 'Aktifkan / Jadikan Overlay',
      };
    case 'offline_tiles':
      return {
        label: 'AREA TILE OFFLINE',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
        actionLabel: 'Aktifkan / Jadikan Overlay',
      };
  }
}

/**
 * Formats geographic bounds summary for uniform catalog cards.
 */
export function formatUnifiedCatalogBoundsInfo(bounds: UnifiedCatalogBounds): string {
  if (
    !bounds ||
    !Number.isFinite(bounds.north) ||
    !Number.isFinite(bounds.south) ||
    !Number.isFinite(bounds.east) ||
    !Number.isFinite(bounds.west)
  ) {
    return 'Bounds: Koordinat Global WGS84';
  }
  // Calculate approximate area in km²
  const latMidRad = (((bounds.north + bounds.south) / 2) * Math.PI) / 180;
  const heightKm = Math.abs(bounds.north - bounds.south) * 111.32;
  const widthKm = Math.abs(bounds.east - bounds.west) * 111.32 * Math.max(0.1, Math.cos(latMidRad));
  const areaKm2 = Math.max(0.01, heightKm * widthKm);
  const areaLabel = areaKm2 >= 1 ? `${areaKm2.toFixed(1)} km²` : `${Math.round(areaKm2 * 100)} ha`;

  return `N ${bounds.north.toFixed(4)}°..S ${bounds.south.toFixed(4)}° | W ${bounds.west.toFixed(4)}°..E ${bounds.east.toFixed(4)}° (~${areaLabel})`;
}

/**
 * Generates a fallback SVG data URL thumbnail when no canvas preview is supplied.
 */
export function buildDefaultCatalogThumbnailDataUrl(
  type: UnifiedMapFormatType,
  title: string
): string {
  const safeTitle = (title || 'Peta Offline')
    .replace(/[<>&"']/g, '')
    .slice(0, 26);
  const badge = getUnifiedFormatBadgeMeta(type).label;
  const accentColor =
    type === 'geopdf'
      ? '#f59e0b'
      : type === 'geotiff'
      ? '#a855f7'
      : type === 'kmz' || type === 'kml'
      ? '#06b6d4'
      : '#10b981';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180">
    <rect width="240" height="180" fill="#09131c"/>
    <g stroke="#1e293b" stroke-width="1">
      <line x1="0" y1="36" x2="240" y2="36"/>
      <line x1="0" y1="72" x2="240" y2="72"/>
      <line x1="0" y1="108" x2="240" y2="108"/>
      <line x1="0" y1="144" x2="240" y2="144"/>
      <line x1="48" y1="0" x2="48" y2="180"/>
      <line x1="96" y1="0" x2="96" y2="180"/>
      <line x1="144" y1="0" x2="144" y2="180"/>
      <line x1="192" y1="0" x2="192" y2="180"/>
    </g>
    <path d="M 20 130 Q 75 75 130 110 T 220 65" fill="none" stroke="${accentColor}" stroke-width="2.5" stroke-opacity="0.7"/>
    <rect x="28" y="28" width="184" height="114" fill="${accentColor}" fill-opacity="0.1" stroke="${accentColor}" stroke-width="1.8" stroke-dasharray="5,3" rx="6"/>
    <rect x="14" y="14" width="96" height="20" rx="4" fill="#020617" stroke="${accentColor}" stroke-width="1"/>
    <text x="62" y="28" fill="${accentColor}" font-family="monospace" font-size="10" font-weight="bold" text-anchor="middle">${badge}</text>
    <text x="120" y="164" fill="#e2e8f0" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${safeTitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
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
  const cleanBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(cleanBase64, 'base64'));
  }
  const binaryString = atob(cleanBase64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function normalizeToUint8Array(
  data?: Blob | Uint8Array | ArrayBuffer | string
): Promise<Uint8Array | null> {
  if (!data) return null;
  if (data instanceof Uint8Array) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    const buf = await data.arrayBuffer();
    return new Uint8Array(buf);
  }
  if (typeof data === 'string') {
    if (data.startsWith('data:')) {
      return base64ToUint8Array(data);
    }
    return new TextEncoder().encode(data);
  }
  return null;
}

function openUnifiedCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(UNIFIED_CATALOG_DB_NAME, UNIFIED_CATALOG_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CATALOG_INDEX)) {
          db.createObjectStore(STORE_CATALOG_INDEX, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CATALOG_BLOBS)) {
          db.createObjectStore(STORE_CATALOG_BLOBS);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function syncIndexToLocalStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const entries = Array.from(memoryCatalogIndex.values()).map((entry) => ({
      ...entry,
      // Keep localStorage mirror lightweight
      thumbnailDataUrl:
        entry.thumbnailDataUrl && entry.thumbnailDataUrl.length > 65000
          ? buildDefaultCatalogThumbnailDataUrl(entry.type, entry.name)
          : entry.thumbnailDataUrl,
    }));
    window.localStorage.setItem(UNIFIED_CATALOG_LS_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors on localStorage mirror; IndexedDB is primary
  }
}

function hydrateIndexFromLocalStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(UNIFIED_CATALOG_LS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (item && typeof item.id === 'string' && !memoryCatalogIndex.has(item.id)) {
        memoryCatalogIndex.set(item.id, item as UnifiedCatalogEntry);
      }
    }
  } catch {
    // ignore
  }
}

function notifyUnifiedCatalogUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('landnav:unified-catalog-updated'));
    } catch {
      // ignore in headless test environments
    }
  }
}

function getExtensionForMapType(type: UnifiedMapFormatType, fileName?: string): string {
  if (fileName && fileName.includes('.')) {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext) return ext;
  }
  switch (type) {
    case 'geopdf':
      return 'pdf';
    case 'geotiff':
      return 'tif';
    case 'kmz':
      return 'kmz';
    case 'kml':
      return 'kml';
    case 'offline_tiles':
      return 'json';
  }
}

function getMimeTypeForMapType(type: UnifiedMapFormatType, mimeType?: string): string {
  if (mimeType) return mimeType;
  switch (type) {
    case 'geopdf':
      return 'application/pdf';
    case 'geotiff':
      return 'image/tiff';
    case 'kmz':
      return 'application/vnd.google-earth.kmz';
    case 'kml':
      return 'application/vnd.google-earth.kml+xml';
    case 'offline_tiles':
      return 'application/json';
  }
}

/**
 * Saves a map file or offline tile area into the Unified Offline Map Catalog.
 * - Checks `autoSaveToCatalog` (defaults to true). If false, skips catalog registration and returns null.
 * - On Capacitor APK (`Capacitor.isNativePlatform() === true`): writes binary files to
 *   `Directory.Data` inside `landnav_catalog/` via `@capacitor/filesystem` and stores the path in `storagePath`.
 * - On Web/PWA (`Capacitor.isNativePlatform() === false`): stores the Blob/Uint8Array directly in IndexedDB
 *   and stores the IndexedDB key in `storagePath`.
 * - Always records the catalog metadata entry in the IndexedDB catalog index.
 */
export async function saveMapToUnifiedCatalog(
  input: SaveToUnifiedCatalogInput
): Promise<UnifiedCatalogEntry | null> {
  if (input.autoSaveToCatalog === false) {
    return null;
  }

  hydrateIndexFromLocalStorage();

  const id =
    input.id ||
    `unified-${input.type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ext = getExtensionForMapType(input.type, input.fileName);
  const safeBaseName = (input.name || `peta_${input.type}`)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || id;
  const cleanFileName = input.fileName || `${safeBaseName}.${ext}`;
  const mimeType = getMimeTypeForMapType(input.type, input.mimeType);

  const normalizedBytes = await normalizeToUint8Array(input.binaryData);
  const computedSizeBytes =
    typeof input.sizeBytes === 'number' && input.sizeBytes > 0
      ? input.sizeBytes
      : normalizedBytes
      ? normalizedBytes.byteLength
      : input.type === 'offline_tiles' && input.tileCount
      ? input.tileCount * 18432
      : 102400;

  const isNative = isCapacitorNativeRuntime();
  let storagePath = '';

  if (input.type === 'offline_tiles') {
    storagePath = `cache://${TILE_CACHE_NAME}/${id}`;
  } else if (isNative && normalizedBytes) {
    const relativePath = `${CAPACITOR_CATALOG_FOLDER}/${id}_${cleanFileName}`;
    const base64Data = uint8ArrayToBase64(normalizedBytes);
    const fs = getActiveFilesystem();
    await fs.writeFile({
      path: relativePath,
      data: base64Data,
      directory: Directory.Data,
      recursive: true,
    });
    storagePath = relativePath;
  } else {
    storagePath = `idb://${STORE_CATALOG_BLOBS}/${id}`;
    if (normalizedBytes) {
      cacheCatalogBlobInMemory(id, normalizedBytes);
      const db = await openUnifiedCatalogDb();
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(STORE_CATALOG_BLOBS, 'readwrite');
            const store = tx.objectStore(STORE_CATALOG_BLOBS);
            const blobToStore =
              typeof Blob !== 'undefined'
                ? new Blob([normalizedBytes.slice().buffer as ArrayBuffer], { type: mimeType })
                : normalizedBytes;
            store.put(blobToStore, id);
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              resolve();
            };
          } catch {
            db.close();
            resolve();
          }
        });
      }
    }
  }

  const entry: UnifiedCatalogEntry = {
    id,
    name: input.name.trim() || cleanFileName,
    type: input.type,
    bounds: {
      north: Number(input.bounds.north.toFixed(6)),
      south: Number(input.bounds.south.toFixed(6)),
      east: Number(input.bounds.east.toFixed(6)),
      west: Number(input.bounds.west.toFixed(6)),
    },
    sizeBytes: computedSizeBytes,
    createdAt: input.createdAt || new Date().toISOString(),
    thumbnailDataUrl:
      input.thumbnailDataUrl || buildDefaultCatalogThumbnailDataUrl(input.type, input.name),
    storagePath,
    fileName: cleanFileName,
    mimeType,
    minZoom: input.minZoom,
    maxZoom: input.maxZoom,
    provider: input.provider,
    tileCount: input.tileCount,
    tileUrls: input.tileUrls,
    mapCatalogItem: input.mapCatalogItem,
  };

  memoryCatalogIndex.set(id, entry);
  syncIndexToLocalStorage();

  const db = await openUnifiedCatalogDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_CATALOG_INDEX, 'readwrite');
        tx.objectStore(STORE_CATALOG_INDEX).put(entry);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  notifyUnifiedCatalogUpdated();
  return entry;
}

/**
 * Returns all catalog entries synchronously from the hydrated in-memory/localStorage index.
 */
export function getUnifiedCatalogEntriesSync(): UnifiedCatalogEntry[] {
  hydrateIndexFromLocalStorage();
  return Array.from(memoryCatalogIndex.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

/**
 * Loads all catalog entries from IndexedDB (and merges with in-memory/localStorage index).
 */
export async function listUnifiedCatalogEntries(): Promise<UnifiedCatalogEntry[]> {
  hydrateIndexFromLocalStorage();
  const db = await openUnifiedCatalogDb();
  if (db) {
    const idbEntries = await new Promise<UnifiedCatalogEntry[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_CATALOG_INDEX, 'readonly');
        const req = tx.objectStore(STORE_CATALOG_INDEX).getAll();
        req.onsuccess = () => {
          db.close();
          resolve((req.result as UnifiedCatalogEntry[]) || []);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    });
    for (const item of idbEntries) {
      if (item && typeof item.id === 'string') {
        memoryCatalogIndex.set(item.id, item);
      }
    }
    syncIndexToLocalStorage();
  }
  return Array.from(memoryCatalogIndex.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

/**
 * Reads back the stored binary file (Uint8Array) for a catalog entry from either
 * Capacitor Filesystem (`Directory.Data` / `landnav_catalog/...`) or IndexedDB.
 */
export async function loadUnifiedCatalogBinary(
  entryOrId: UnifiedCatalogEntry | string
): Promise<Uint8Array | null> {
  hydrateIndexFromLocalStorage();
  const entry =
    typeof entryOrId === 'string' ? memoryCatalogIndex.get(entryOrId) : entryOrId;
  if (!entry) return null;

  if (memoryCatalogBlobs.has(entry.id)) {
    return memoryCatalogBlobs.get(entry.id) || null;
  }

  if (
    entry.storagePath &&
    entry.storagePath.startsWith(`${CAPACITOR_CATALOG_FOLDER}/`)
  ) {
    try {
      const fs = getActiveFilesystem();
      const res = await fs.readFile({
        path: entry.storagePath,
        directory: Directory.Data,
      });
      if (typeof res.data === 'string') {
        const bytes = base64ToUint8Array(res.data);
        cacheCatalogBlobInMemory(entry.id, bytes);
        return bytes;
      }
      if (typeof Blob !== 'undefined' && res.data instanceof Blob) {
        const buf = await res.data.arrayBuffer();
        const bytes = new Uint8Array(buf);
        cacheCatalogBlobInMemory(entry.id, bytes);
        return bytes;
      }
    } catch {
      return null;
    }
  }

  const db = await openUnifiedCatalogDb();
  if (db) {
    const raw = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(STORE_CATALOG_BLOBS, 'readonly');
        const req = tx.objectStore(STORE_CATALOG_BLOBS).get(entry.id);
        req.onsuccess = () => {
          db.close();
          resolve(req.result);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
    const bytes = await normalizeToUint8Array(raw as Blob | Uint8Array | ArrayBuffer);
    if (bytes) {
      cacheCatalogBlobInMemory(entry.id, bytes);
      return bytes;
    }
  }

  return null;
}

/**
 * Deletes a map entry from the Unified Catalog AND deletes its underlying binary file
 * or cached tiles from Capacitor Filesystem, IndexedDB, and CacheStorage to free up storage.
 */
export async function deleteMapFromUnifiedCatalog(id: string): Promise<boolean> {
  hydrateIndexFromLocalStorage();
  const existing = memoryCatalogIndex.get(id);

  memoryCatalogIndex.delete(id);
  memoryCatalogBlobs.delete(id);
  syncIndexToLocalStorage();

  // 1. Delete from Capacitor Filesystem if stored in landnav_catalog/
  if (
    existing?.storagePath &&
    (existing.storagePath.startsWith(`${CAPACITOR_CATALOG_FOLDER}/`) ||
      isCapacitorNativeRuntime())
  ) {
    try {
      if (existing.storagePath.startsWith(`${CAPACITOR_CATALOG_FOLDER}/`)) {
        const fs = getActiveFilesystem();
        await fs.deleteFile({
          path: existing.storagePath,
          directory: Directory.Data,
        });
      }
    } catch {
      // ignore if file already removed
    }
  }

  // 2. Delete from IndexedDB (both catalog_index and catalog_blobs)
  const db = await openUnifiedCatalogDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_CATALOG_INDEX, STORE_CATALOG_BLOBS], 'readwrite');
        tx.objectStore(STORE_CATALOG_INDEX).delete(id);
        tx.objectStore(STORE_CATALOG_BLOBS).delete(id);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  // 3. If offline_tiles, also delete cached tiles from CacheStorage & offline packages localStorage
  if (existing?.type === 'offline_tiles') {
    if (typeof window !== 'undefined' && 'caches' in window && existing.tileUrls?.length) {
      try {
        const cache = await window.caches.open(TILE_CACHE_NAME);
        await Promise.all(existing.tileUrls.map((url) => cache.delete(url).catch(() => false)));
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const rawPkgs = window.localStorage.getItem(OFFLINE_TILE_PACKAGES_STORAGE_KEY);
        if (rawPkgs) {
          const parsed = JSON.parse(rawPkgs);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter(
              (pkg: { id?: string; name?: string }) =>
                pkg.id !== id && pkg.name !== existing.name
            );
            window.localStorage.setItem(
              OFFLINE_TILE_PACKAGES_STORAGE_KEY,
              JSON.stringify(filtered)
            );
          }
        }
      } catch {
        // ignore
      }
    }
  }

  // 4. Also remove any matching Z/X/Y Offline Tile Pack metadata and tile blobs from IndexedDB
  try {
    const { deleteTilePack } = await import('../services/offlineTilePackStorage');
    await deleteTilePack(id);
  } catch {
    // ignore
  }

  notifyUnifiedCatalogUpdated();
  return Boolean(existing);
}

export {
  OFFLINE_TILE_PACKS_DB_NAME,
  OFFLINE_TILE_PACKS_DB_VERSION,
  STORE_TILE_PACKS,
  STORE_TILES,
  buildTilePackKey,
  saveTilePackMeta,
  getAllTilePacks,
  putTileBlob,
  getTileBlob,
  deleteTilePack,
  clearOfflineTilePackMemoryForTests,
  type OfflineTilePackBoundsTuple,
  type OfflineTilePackMeta,
} from '../services/offlineTilePackStorage';

