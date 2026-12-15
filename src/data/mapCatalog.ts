import { MapCatalogItem } from '../types/map';
import {
  CLAKET_CALIBRATION,
  createCustomOpenTopoMapCalibration,
  filterAndCollectGarbageMaps,
  validateMapCatalogEntry,
  isValidMapImageSource,
  sanitizeCorruptedSpatialData,
  computeGeoreferencingCancelState,
  upsertCatalogMapById,
  mergeCatalogMapsWithDeletions,
  computeCatalogAfterDeleteMap,
  isDeletableCatalogMap,
} from '../utils/geo';

export interface OpenTopoRegionalPreset {
  id: string;
  title: string;
  subtitle: string;
  areaRegion: string;
  centerLat: number;
  centerLon: number;
  widthMeters: number;
  heightMeters: number;
}

export const OPENTOPO_REGIONAL_PRESETS: OpenTopoRegionalPreset[] = [
  {
    id: 'topo-claket-welirang',
    title: 'OpenTopoMap: Claket – Gn. Pundak – Welirang',
    subtitle: 'Peta Topografi Online Live 1:25.000 (Kontur & Elevasi)',
    areaRegion: 'Claket, Pacet, Trawas, Gn. Pundak, Gn. Welirang (Jawa Timur)',
    centerLat: -7.7055,
    centerLon: 112.5675,
    widthMeters: 8000,
    heightMeters: 12000,
  },
  {
    id: 'topo-penanggungan',
    title: 'OpenTopoMap: G. Pawitra – Penanggungan',
    subtitle: 'Peta Topografi Online Live 1:25.000 (Kontur & Elevasi)',
    areaRegion: 'Kawasan Gunung Penanggungan, Tamiajeng, Jolotundo (Jawa Timur)',
    centerLat: -7.615,
    centerLon: 112.62,
    widthMeters: 9000,
    heightMeters: 9000,
  },
  {
    id: 'topo-semeru-bromo',
    title: 'OpenTopoMap: Gn. Semeru & Ranu Kumbolo (TNBTS)',
    subtitle: 'Peta Topografi Online Live 1:25.000 (UTM Zona 49S)',
    areaRegion: 'Ranu Pani, Ranu Kumbolo, Kalimati, Puncak Mahameru (Jawa Timur)',
    centerLat: -8.108,
    centerLon: 112.922,
    widthMeters: 10000,
    heightMeters: 12000,
  },
  {
    id: 'topo-merapi-merbabu',
    title: 'OpenTopoMap: Gn. Merapi & Gn. Merbabu',
    subtitle: 'Peta Topografi Online Live 1:25.000 (UTM Zona 49S)',
    areaRegion: 'Selo, Kaliurang, Puncak Merapi & Merbabu (Jateng / DIY)',
    centerLat: -7.502,
    centerLon: 110.445,
    widthMeters: 10000,
    heightMeters: 12000,
  },
  {
    id: 'topo-gede-pangrango',
    title: 'OpenTopoMap: Gn. Gede Pangrango (TNGGP)',
    subtitle: 'Peta Topografi Online Live 1:25.000 (UTM Zona 48S)',
    areaRegion: 'Cibodas, Gunung Putri, Alun-Alun Surya Kencana (Jawa Barat)',
    centerLat: -6.77,
    centerLon: 106.985,
    widthMeters: 10000,
    heightMeters: 12000,
  },
  {
    id: 'topo-rinjani',
    title: 'OpenTopoMap: Gn. Rinjani & Segara Anak',
    subtitle: 'Peta Topografi Online Live 1:25.000 (UTM Zona 50S)',
    areaRegion: 'Sembalun, Senaru, Danau Segara Anak, Puncak Rinjani (NTB)',
    centerLat: -8.411,
    centerLon: 116.457,
    widthMeters: 12000,
    heightMeters: 12000,
  },
];

export function buildOpenTopoCatalogItem(preset: OpenTopoRegionalPreset): MapCatalogItem {
  const cal = createCustomOpenTopoMapCalibration(
    preset.title,
    preset.centerLat,
    preset.centerLon,
    preset.widthMeters,
    preset.heightMeters
  );
  return {
    id: `online-${preset.id}-${Date.now()}`,
    title: preset.title,
    subtitle: preset.subtitle,
    category: 'topographic',
    scaleLabel: '1:25.000',
    scaleRatio: 25000,
    contourIntervalMeters: 10,
    declinationText: "+0°47' E (2026)",
    declinationDeg: 0.7833,
    zoneText: `UTM Zone ${cal.zone}${cal.hemisphere} WGS84 (${cal.epsgCode})`,
    areaRegion: preset.areaRegion,
    imageSrc: '/assets/aistudio/claket_map.png',
    thumbnailSrc: '/assets/aistudio/claket_map.png',
    fileSizeLabel: 'Streaming Tile Online (OpenTopoMap)',
    dimensions: { w: cal.widthPixels, h: cal.heightPixels },
    calibration: cal,
    landmarks: [],
    isDefault: false,
    isCustom: true,
    isOnlineTopo: true,
    onlineTileProvider: 'opentopomap',
    uploadedAt: new Date().toLocaleDateString('id-ID'),
  };
}

/**
 * Factory for a clean, global live online basemap item (OpenTopoMap, Esri World Imagery, Terrain Hillshade, or RBI Indonesia BIG)
 * centered at [0, 0] zoom 2 with zero region-specific hardcoded sample maps.
 */
export function createGlobalOnlineBasemapItem(
  provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big' = 'opentopomap'
): MapCatalogItem {
  if (provider === 'esri_world_imagery') {
    return {
      id: 'esri-world-imagery-online',
      title: 'Esri World Imagery (Peta Satelit)',
      subtitle: 'Citra Satelit Resolusi Tinggi Global (Esri World Imagery)',
      category: 'topographic',
      scaleLabel: '1:25.000',
      scaleRatio: 25000,
      contourIntervalMeters: 10,
      declinationText: "+0°00' E (WGS84)",
      declinationDeg: 0,
      zoneText: 'UTM Global Multi-Zona 1N–60S WGS84',
      areaRegion: 'Global Coverage (High-Resolution Satellite Imagery)',
      imageSrc: '',
      thumbnailSrc: '',
      fileSizeLabel: 'Online Tile Stream (Esri World Imagery Satelit)',
      dimensions: { w: 2519, h: 3779 },
      calibration: CLAKET_CALIBRATION,
      landmarks: [],
      isDefault: false,
      isOnlineTopo: true,
      onlineTileProvider: 'esri_world_imagery',
      initialCenterLat: 0,
      initialCenterLon: 0,
      initialZoom: 2,
      attribution: 'Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      attributionHtml: '&copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    };
  }

  if (provider === 'terrain_hillshade') {
    return {
      id: 'terrain-hillshade-online',
      title: 'Terrain Hillshade (Clean Topo)',
      subtitle: 'Topografi Relief Halus (Esri World Hillshade + World Topo)',
      category: 'topographic',
      scaleLabel: '1:25.000',
      scaleRatio: 25000,
      contourIntervalMeters: 10,
      declinationText: "+0°00' E (WGS84)",
      declinationDeg: 0,
      zoneText: 'UTM Global Multi-Zona 1N–60S WGS84',
      areaRegion: 'Global Coverage (Clean Shaded Relief + Topographic Map)',
      imageSrc: '',
      thumbnailSrc: '',
      fileSizeLabel: 'Online Tile Stream (Esri World Hillshade + World Topo)',
      dimensions: { w: 2519, h: 3779 },
      calibration: CLAKET_CALIBRATION,
      landmarks: [],
      isDefault: false,
      isOnlineTopo: true,
      onlineTileProvider: 'terrain_hillshade',
      initialCenterLat: 0,
      initialCenterLon: 0,
      initialZoom: 2,
      attribution: 'Esri — World Hillshade & World Topographic Map (Esri, HERE, Garmin, USGS, NOAA)',
      attributionHtml: '&copy; Esri — World Hillshade &amp; World Topo Map (USGS, NOAA)',
    };
  }

  if (provider === 'rbi_big') {
    return {
      id: 'rbi-big-online',
      title: 'RBI Indonesia (BIG)',
      subtitle: 'Peta Rupabumi Indonesia Resmi (Badan Informasi Geospasial • Max Z16)',
      category: 'topographic',
      scaleLabel: '1:25.000',
      scaleRatio: 25000,
      contourIntervalMeters: 12.5,
      declinationText: "+0°00' E (WGS84)",
      declinationDeg: 0,
      zoneText: 'EPSG:3857 Web Mercator • UTM Indonesia WGS84',
      areaRegion: 'Indonesia Coverage (Peta Rupabumi Indonesia — BIG Geoservices)',
      imageSrc: '',
      thumbnailSrc: '',
      fileSizeLabel: 'Online Tile Stream (BIG Rupabumi Indonesia)',
      dimensions: { w: 2519, h: 3779 },
      calibration: CLAKET_CALIBRATION,
      landmarks: [],
      isDefault: false,
      isOnlineTopo: true,
      onlineTileProvider: 'rbi_big',
      minNativeZoom: 0,
      maxNativeZoom: 16,
      initialCenterLat: -2.5,
      initialCenterLon: 118.0,
      initialZoom: 5,
      attribution: 'Badan Informasi Geospasial (BIG)',
      attributionHtml: '&copy; Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia',
    };
  }

  return {
    id: 'opentopomap-online-live',
    title: 'OpenTopoMap Online (Live)',
    subtitle: 'Peta Topografi Online Global (OpenTopoMap Tiles)',
    category: 'topographic',
    scaleLabel: '1:25.000',
    scaleRatio: 25000,
    contourIntervalMeters: 10,
    declinationText: "+0°00' E (WGS84)",
    declinationDeg: 0,
    zoneText: 'UTM Global Multi-Zona 1N–60S WGS84',
    areaRegion: 'Global Coverage (OpenTopoMap Topographic Contour & Trail Layer)',
    imageSrc: '',
    thumbnailSrc: '',
    fileSizeLabel: 'Online Tile Stream (OpenTopoMap)',
    dimensions: { w: 2519, h: 3779 },
    calibration: CLAKET_CALIBRATION,
    landmarks: [],
    isDefault: false,
    isOnlineTopo: true,
    onlineTileProvider: 'opentopomap',
    initialCenterLat: 0,
    initialCenterLon: 0,
    initialZoom: 2,
    attribution: 'OpenTopoMap (CC-BY-SA), OpenStreetMap contributors (ODbL), SRTM',
    attributionHtml: '&copy; OpenTopoMap (CC-BY-SA) | &copy; OpenStreetMap contributors, SRTM',
  };
}

// Global v1.4 clean release: zero hardcoded regional/East Java built-in sample maps
export const BUILTIN_MAPS: MapCatalogItem[] = [];

const DB_NAME = 'landnav_maps_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_maps';
export const LOCAL_STORAGE_CUSTOM_MAPS_KEY = 'landnav_custom_maps_v1';
export const LOCAL_STORAGE_DELETED_BUILTINS_KEY = 'landnav_deleted_builtin_maps_v1';
const LEGACY_CUSTOM_MAPS_KEYS = ['landnav_custom_maps_v1', 'landnav_rectified_maps_v1', 'landnav_custom_maps'];

// Session-scoped registries for Blob URLs, deleted map IDs, and runtime broken images
const activeSessionBlobUrls = new Set<string>();
const trackedBlobUrlsPool = new Set<string>();
const brokenRuntimeMapIds = new Set<string>();
const brokenRuntimeImageSources = new Set<string>();
const deletedCustomMapIds = new Set<string>();
const deletedBuiltinMapIds = new Set<string>();
let totalRevokedBlobCount = 0;

// In-memory runtime cache
let inMemoryCustomMaps: MapCatalogItem[] = [];

function loadDeletedBuiltinIdsFromStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_DELETED_BUILTINS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === 'string' && id.trim().length > 0) {
          const cleanId = id.trim();
          const builtinMatch = BUILTIN_MAPS.find((b) => b.id === cleanId);
          if (!builtinMatch || isDeletableCatalogMap(builtinMatch)) {
            deletedBuiltinMapIds.add(cleanId);
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

function saveDeletedBuiltinIdsToStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const arr = Array.from(deletedBuiltinMapIds);
    if (arr.length === 0) {
      window.localStorage.removeItem(LOCAL_STORAGE_DELETED_BUILTINS_KEY);
    } else {
      window.localStorage.setItem(LOCAL_STORAGE_DELETED_BUILTINS_KEY, JSON.stringify(arr));
    }
  } catch {
    // ignore storage errors
  }
}

loadDeletedBuiltinIdsFromStorage();

export function getDeletedBuiltinMapIds(): string[] {
  return Array.from(deletedBuiltinMapIds);
}

export function restoreDeletedBuiltinMaps(): MapCatalogItem[] {
  deletedBuiltinMapIds.clear();
  saveDeletedBuiltinIdsToStorage();
  return getAllMaps();
}

export function undoDeleteCatalogMap(mapItem: MapCatalogItem): MapCatalogItem[] {
  if (!mapItem || typeof mapItem.id !== 'string') return getAllMaps();
  const cleanId = mapItem.id.trim();
  deletedCustomMapIds.delete(cleanId);
  brokenRuntimeMapIds.delete(cleanId);
  if (deletedBuiltinMapIds.has(cleanId)) {
    deletedBuiltinMapIds.delete(cleanId);
    saveDeletedBuiltinIdsToStorage();
  }
  const isPureBuiltin =
    BUILTIN_MAPS.some((b) => b.id === cleanId) && !mapItem.isCustom;
  if (!isPureBuiltin) {
    saveCustomMap(mapItem);
  }
  return getAllMaps();
}

/**
 * Registers a newly created `blob:` URL in the current browser session so automatic validation
 * knows this Blob URL is live during the current page session.
 */
export function registerSessionBlobUrl(url: string): string {
  if (typeof url === 'string' && url.trim().toLowerCase().startsWith('blob:')) {
    const clean = url.trim();
    activeSessionBlobUrls.add(clean);
    trackedBlobUrlsPool.add(clean);
  }
  return url;
}

/**
 * Safely revokes a `blob:` URL via `URL.revokeObjectURL()` and removes it from the active session set.
 */
export function revokeBlobUrlSafely(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const clean = url.trim();
  if (!clean.toLowerCase().startsWith('blob:')) return false;

  activeSessionBlobUrls.delete(clean);
  trackedBlobUrlsPool.delete(clean);
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(clean);
      totalRevokedBlobCount++;
      return true;
    }
  } catch {
    // ignore revocation errors
  }
  return false;
}

/**
 * Marks a map's image source as broken at runtime (e.g. from `<img onError>`) and purges it from storage.
 */
export function markMapImageBroken(mapId: string, imageSrc?: string | null): MapCatalogItem[] {
  if (mapId && !BUILTIN_MAPS.some((b) => b.id === mapId)) {
    brokenRuntimeMapIds.add(mapId);
  }
  if (typeof imageSrc === 'string' && imageSrc.trim().length > 0) {
    brokenRuntimeImageSources.add(imageSrc.trim());
    if (imageSrc.trim().toLowerCase().startsWith('blob:')) {
      revokeBlobUrlSafely(imageSrc.trim());
    }
  }
  if (mapId && !BUILTIN_MAPS.some((b) => b.id === mapId)) {
    deleteCustomMap(mapId);
  }
  return getAllMaps();
}

function readCustomMapsFromLocalStorageRaw(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const collected: unknown[] = [];
  for (const key of LEGACY_CUSTOM_MAPS_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const itemId =
            item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
              ? ((item as { id: string }).id || '').trim()
              : '';
          if (itemId && deletedCustomMapIds.has(itemId)) {
            continue;
          }
          collected.push(item);
        }
      }
    } catch {
      // Corrupted JSON in localStorage key -> remove key immediately
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
  }
  return collected;
}

function writeValidCustomMapsToLocalStorage(validMaps: MapCatalogItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const filtered = validMaps.filter((m) => m && !deletedCustomMapIds.has(m.id));
  for (const legacyKey of LEGACY_CUSTOM_MAPS_KEYS) {
    if (legacyKey !== LOCAL_STORAGE_CUSTOM_MAPS_KEY) {
      try {
        window.localStorage.removeItem(legacyKey);
      } catch {
        // ignore
      }
    }
  }
  try {
    if (filtered.length === 0) {
      window.localStorage.removeItem(LOCAL_STORAGE_CUSTOM_MAPS_KEY);
    } else {
      window.localStorage.setItem(LOCAL_STORAGE_CUSTOM_MAPS_KEY, JSON.stringify(filtered));
    }
  } catch {
    // If quota exceeded due to large lossless dataURI, keep lightweight valid list or clear orphaned keys
    try {
      const compact = filtered.filter(
        (m) => typeof m.imageSrc !== 'string' || m.imageSrc.length < 250000
      );
      window.localStorage.setItem(LOCAL_STORAGE_CUSTOM_MAPS_KEY, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteIdsFromIndexedDB(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of ids) {
        if (typeof id === 'string' && id.trim().length > 0) {
          store.delete(id);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IndexedDB errors
  }
}

/**
 * Probes an image source in the browser to verify that it actually decodes without error.
 */
function probeImageSourceLoadable(src: string, timeoutMs: number = 2500): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(isValidMapImageSource(src, { activeSessionBlobUrls, brokenImageSources: brokenRuntimeImageSources }));
  }
  if (!isValidMapImageSource(src, { activeSessionBlobUrls, brokenImageSources: brokenRuntimeImageSources })) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(true), timeoutMs);
    img.onload = () => finish((img.naturalWidth || img.width || 0) > 0);
    img.onerror = () => finish(false);
    img.src = src;
  });
}

export async function getStoredCustomMapsAsync(): Promise<MapCatalogItem[]> {
  const localRaw = readCustomMapsFromLocalStorageRaw();
  let idbRaw: unknown[] = [];

  try {
    const db = await openDB();
    idbRaw = await new Promise<unknown[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as unknown[]);
      req.onerror = () => resolve([]);
    });
  } catch {
    idbRaw = [];
  }

  const combinedRaw = [...inMemoryCustomMaps, ...idbRaw, ...localRaw].filter((item) => {
    const id =
      item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
        ? ((item as { id: string }).id || '').trim()
        : '';
    return !id || !deletedCustomMapIds.has(id);
  });
  const scan = filterAndCollectGarbageMaps(combinedRaw, {
    activeSessionBlobUrls,
    brokenImageIds: brokenRuntimeMapIds,
    brokenImageSources: brokenRuntimeImageSources,
  });

  // Revoke any expired/orphaned Blob URLs discovered on invalid catalog entries
  for (const blobUrl of scan.blobUrlsToRevoke) {
    revokeBlobUrlSafely(blobUrl);
  }

  // Probe remaining non-online custom maps to catch broken image references or corrupted Base64 payloads
  const verifiedValidMaps: MapCatalogItem[] = [];
  const extraPurgedIds: string[] = [...scan.purgedIds, ...Array.from(deletedCustomMapIds)];

  for (const mapItem of scan.validMaps) {
    if (deletedCustomMapIds.has(mapItem.id)) {
      continue;
    }
    if (mapItem.isOnlineTopo || mapItem.isOfflineTilePack) {
      verifiedValidMaps.push(mapItem);
      continue;
    }
    const loadable = await probeImageSourceLoadable(mapItem.imageSrc);
    if (!loadable) {
      brokenRuntimeMapIds.add(mapItem.id);
      brokenRuntimeImageSources.add(mapItem.imageSrc);
      extraPurgedIds.push(mapItem.id);
      if (mapItem.imageSrc.toLowerCase().startsWith('blob:')) {
        revokeBlobUrlSafely(mapItem.imageSrc);
      }
    } else {
      verifiedValidMaps.push(mapItem);
    }
  }

  inMemoryCustomMaps = verifiedValidMaps;

  // Automatically remove any orphaned/invalid metadata from IndexedDB and localStorage
  if (extraPurgedIds.length > 0 || scan.purgedMaps.length > 0 || localRaw.length !== verifiedValidMaps.length) {
    await deleteIdsFromIndexedDB(extraPurgedIds);
    writeValidCustomMapsToLocalStorage(verifiedValidMaps);
  }

  return verifiedValidMaps;
}

export async function saveCustomMapAsync(mapItem: MapCatalogItem): Promise<void> {
  if (typeof mapItem?.id === 'string' && mapItem.id.trim().length > 0) {
    const cleanId = mapItem.id.trim();
    deletedCustomMapIds.delete(cleanId);
    brokenRuntimeMapIds.delete(cleanId);
    if (deletedBuiltinMapIds.has(cleanId)) {
      deletedBuiltinMapIds.delete(cleanId);
      saveDeletedBuiltinIdsToStorage();
    }
  }
  if (typeof mapItem?.imageSrc === 'string' && mapItem.imageSrc.trim().toLowerCase().startsWith('blob:')) {
    registerSessionBlobUrl(mapItem.imageSrc);
  }
  if (
    typeof mapItem?.thumbnailSrc === 'string' &&
    mapItem.thumbnailSrc.trim().toLowerCase().startsWith('blob:')
  ) {
    registerSessionBlobUrl(mapItem.thumbnailSrc);
  }
  if (
    typeof mapItem?.sourceImageSrc === 'string' &&
    mapItem.sourceImageSrc.trim().toLowerCase().startsWith('blob:')
  ) {
    registerSessionBlobUrl(mapItem.sourceImageSrc);
  }

  const check = validateMapCatalogEntry(mapItem, {
    activeSessionBlobUrls,
    brokenImageIds: brokenRuntimeMapIds,
    brokenImageSources: brokenRuntimeImageSources,
  });
  if (!check.valid) {
    console.warn(`Rejected saving invalid custom map (${check.reason}):`, mapItem?.id);
    return;
  }

  const currentStored = getStoredCustomMaps();
  const { updatedMaps } = upsertCatalogMapById(currentStored, mapItem);
  inMemoryCustomMaps = updatedMaps;
  writeValidCustomMapsToLocalStorage(inMemoryCustomMaps);

  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(mapItem);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB write fallback to memory:', err);
  }
}

export async function deleteCustomMapAsync(mapId: string): Promise<void> {
  const cleanId = typeof mapId === 'string' ? mapId.trim() : '';
  if (!cleanId) return;

  const targetBuiltin = BUILTIN_MAPS.find((b) => b.id === cleanId);
  const targetCustom = inMemoryCustomMaps.find((m) => m.id === cleanId);
  const targetMap = targetCustom || targetBuiltin;
  if (targetMap && !isDeletableCatalogMap(targetMap)) {
    return;
  }

  deletedCustomMapIds.add(cleanId);
  if (targetBuiltin && isDeletableCatalogMap(targetBuiltin)) {
    deletedBuiltinMapIds.add(cleanId);
    saveDeletedBuiltinIdsToStorage();
  }

  const currentMaps = [...inMemoryCustomMaps];
  const delResult = computeCatalogAfterDeleteMap({
    mapIdToDelete: cleanId,
    builtinMaps: BUILTIN_MAPS,
    customMaps: currentMaps,
    deletedBuiltinIds: deletedBuiltinMapIds,
  });

  for (const blobUrl of delResult.blobUrlsToRevoke) {
    revokeBlobUrlSafely(blobUrl);
  }

  inMemoryCustomMaps = delResult.nextCustomMaps;
  writeValidCustomMapsToLocalStorage(inMemoryCustomMaps);

  try {
    const { deleteTilePack } = await import('../services/offlineTilePackStorage');
    await deleteTilePack(cleanId);
  } catch {
    // ignore
  }

  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(cleanId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB delete fallback to memory:', err);
  }
}

// Synchronous getters/setters with automatic validation & orphan filtering
export function getStoredCustomMaps(): MapCatalogItem[] {
  const localRaw = readCustomMapsFromLocalStorageRaw();
  const combinedRaw = [...inMemoryCustomMaps, ...localRaw].filter((item) => {
    const id =
      item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
        ? ((item as { id: string }).id || '').trim()
        : '';
    return !id || !deletedCustomMapIds.has(id);
  });
  const scan = filterAndCollectGarbageMaps(combinedRaw, {
    activeSessionBlobUrls,
    brokenImageIds: brokenRuntimeMapIds,
    brokenImageSources: brokenRuntimeImageSources,
  });

  for (const blobUrl of scan.blobUrlsToRevoke) {
    revokeBlobUrlSafely(blobUrl);
  }

  inMemoryCustomMaps = scan.validMaps.filter((m) => !deletedCustomMapIds.has(m.id));

  if (scan.purgedMaps.length > 0 || scan.purgedIds.length > 0) {
    writeValidCustomMapsToLocalStorage(inMemoryCustomMaps);
    deleteIdsFromIndexedDB(scan.purgedIds).catch(() => {});
  }

  return inMemoryCustomMaps;
}

export function saveCustomMap(mapItem: MapCatalogItem): void {
  saveCustomMapAsync(mapItem);
}

export function deleteCustomMap(mapId: string): void {
  deleteCustomMapAsync(mapId);
}

export function getAllMaps(): MapCatalogItem[] {
  const validCustom = getStoredCustomMaps();
  return mergeCatalogMapsWithDeletions({
    builtinMaps: BUILTIN_MAPS,
    customMaps: validCustom,
    deletedBuiltinIds: deletedBuiltinMapIds,
    deletedCustomIds: deletedCustomMapIds,
  });
}


export interface CacheGarbageCollectionReport {
  validCustomMaps: MapCatalogItem[];
  allMaps: MapCatalogItem[];
  purgedMapIds: string[];
  purgedMapCount: number;
  revokedBlobUrls: string[];
  revokedBlobCount: number;
  cleanedSpatialCount: number;
  summaryMessage: string;
}

/**
 * Synchronous cache cleanup & garbage collection:
 * - Scans `localStorage` and `inMemoryCustomMaps` for ghost/blank/invalid map entries
 * - Purges invalid entries from `localStorage` and IndexedDB
 * - Revokes expired or orphaned `blob:` URLs via `URL.revokeObjectURL()`
 * - Cleans any corrupted spatial data in `localStorage`
 */
export function purgeInvalidMapsAndClearGarbageSync(): CacheGarbageCollectionReport {
  const localRaw = readCustomMapsFromLocalStorageRaw();
  const combinedRaw = [...inMemoryCustomMaps, ...localRaw];

  const scan = filterAndCollectGarbageMaps(combinedRaw, {
    activeSessionBlobUrls,
    brokenImageIds: brokenRuntimeMapIds,
    brokenImageSources: brokenRuntimeImageSources,
    trackedBlobUrls: trackedBlobUrlsPool,
  });

  const revokedBlobUrls: string[] = [];
  for (const blobUrl of scan.blobUrlsToRevoke) {
    if (revokeBlobUrlSafely(blobUrl)) {
      revokedBlobUrls.push(blobUrl);
    }
  }

  inMemoryCustomMaps = scan.validMaps;
  writeValidCustomMapsToLocalStorage(scan.validMaps);
  if (scan.purgedIds.length > 0) {
    deleteIdsFromIndexedDB(scan.purgedIds).catch(() => {});
  }

  // Also clean any corrupted spatial data in localStorage
  let cleanedSpatialCount = 0;
  if (typeof window !== 'undefined' && window.localStorage) {
    const validMapIds = new Set<string>([
      ...BUILTIN_MAPS.map((m) => m.id),
      ...scan.validMaps.map((m) => m.id),
    ]);

    const readJsonSafe = (key: string): unknown => {
      try {
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        cleanedSpatialCount++;
        window.localStorage.removeItem(key);
        return undefined;
      }
    };

    const rawWaypoints = readJsonSafe('landnav_custom_waypoints_v1');
    const rawRoutes = readJsonSafe('landnav_tactical_routes_v1');
    const rawAreas = readJsonSafe('landnav_tactical_areas_v1');
    const rawLandmarks = readJsonSafe('landnav_map_landmarks_v1');

    const sanitized = sanitizeCorruptedSpatialData({
      waypoints: Array.isArray(rawWaypoints) ? rawWaypoints : [],
      routes: Array.isArray(rawRoutes) ? rawRoutes : [],
      areas: Array.isArray(rawAreas) ? rawAreas : [],
      landmarksByMapId:
        rawLandmarks && typeof rawLandmarks === 'object'
          ? (rawLandmarks as Record<string, unknown[]>)
          : {},
      validMapIds,
    });

    cleanedSpatialCount += sanitized.removedCount;
    try {
      if (rawWaypoints !== undefined) {
        window.localStorage.setItem(
          'landnav_custom_waypoints_v1',
          JSON.stringify(sanitized.waypoints)
        );
      }
      if (rawRoutes !== undefined) {
        window.localStorage.setItem('landnav_tactical_routes_v1', JSON.stringify(sanitized.routes));
      }
      if (rawAreas !== undefined) {
        window.localStorage.setItem('landnav_tactical_areas_v1', JSON.stringify(sanitized.areas));
      }
      if (rawLandmarks !== undefined) {
        window.localStorage.setItem(
          'landnav_map_landmarks_v1',
          JSON.stringify(sanitized.landmarksByMapId)
        );
      }
    } catch {
      // ignore storage errors
    }
  }

  const allMaps = [...BUILTIN_MAPS, ...scan.validMaps];
  const purgedMapCount = scan.purgedMaps.length;
  const revokedBlobCount = revokedBlobUrls.length;

  const summaryMessage =
    purgedMapCount > 0 || revokedBlobCount > 0 || cleanedSpatialCount > 0
      ? `✓ Pembersihan selesai: ${purgedMapCount} peta hantu/rusak dihapus, ${revokedBlobCount} Blob URL dibebaskan, ${cleanedSpatialCount} data spasial korup dibersihkan.`
      : `✓ Katalog & Cache bersih (${allMaps.length} peta valid, 0 entri sampah/rusak ditemukan).`;

  return {
    validCustomMaps: scan.validMaps,
    allMaps,
    purgedMapIds: scan.purgedIds,
    purgedMapCount,
    revokedBlobUrls,
    revokedBlobCount,
    cleanedSpatialCount,
    summaryMessage,
  };
}

/**
 * Asynchronous full garbage collection & cache cleanup (scans IndexedDB + localStorage + probes images).
 */
export async function purgeInvalidMapsAndClearGarbageAsync(): Promise<CacheGarbageCollectionReport> {
  const syncReport = purgeInvalidMapsAndClearGarbageSync();
  const verifiedCustomMaps = await getStoredCustomMapsAsync();
  const allMaps = [...BUILTIN_MAPS, ...verifiedCustomMaps];
  const extraPurged = Math.max(0, syncReport.validCustomMaps.length - verifiedCustomMaps.length);
  const totalPurgedMaps = syncReport.purgedMapCount + extraPurged;

  const summaryMessage =
    totalPurgedMaps > 0 || syncReport.revokedBlobCount > 0 || syncReport.cleanedSpatialCount > 0
      ? `✓ Pembersihan Cache selesai: ${totalPurgedMaps} peta hantu/rusak dihapus, ${syncReport.revokedBlobCount} Blob URL dibebaskan, ${syncReport.cleanedSpatialCount} data spasial korup dibersihkan.`
      : `✓ Katalog & Cache bersih (${allMaps.length} peta valid, 0 entri sampah/rusak ditemukan).`;

  return {
    ...syncReport,
    validCustomMaps: verifiedCustomMaps,
    allMaps,
    purgedMapCount: totalPurgedMaps,
    summaryMessage,
  };
}

export { computeGeoreferencingCancelState };

// Auto-initialize and validate on module load in browser
if (typeof window !== 'undefined') {
  getStoredCustomMapsAsync().catch(() => {});
}

