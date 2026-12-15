import localforage from 'localforage';
import { openDB, IDBPDatabase } from 'idb';
import {
  MapCatalogItem,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  KmlFeature,
  GeodeticDatum,
} from '../types/map';
import {
  RectifyGcpItem,
  LandnavProjectSchema,
  ProjectVectorState,
  buildLandnavProjectRecord,
  validateLandnavProjectRecord,
  summarizeLandnavProject,
  ProjectMetadataSummary,
} from './geo';
import {
  registerSessionBlobUrl,
  saveCustomMapAsync,
  getStoredCustomMaps,
} from '../data/mapCatalog';

export type LandnavProjectRecord = LandnavProjectSchema<
  MapCatalogItem,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  KmlFeature
>;

export const PROJECT_IDB_DATABASE_NAME = 'landnav_projects_indexeddb';
export const PROJECT_IDB_STORE_NAME = 'saved_projects_v1';

// Configure localforage strictly for IndexedDB (never localStorage) to handle large GeoTIFF/GeoPDF Blobs
const localforageProjectStore = localforage.createInstance({
  name: PROJECT_IDB_DATABASE_NAME,
  storeName: PROJECT_IDB_STORE_NAME,
  driver: [localforage.INDEXEDDB],
  description: 'LANDNAV LAB Local Project Storage (IndexedDB for large raster map Blobs)',
});

// Fallback in-memory store strictly for Node.js unit test environments where browser IndexedDB is absent
const nodeMemoryProjectStore = new Map<string, LandnavProjectRecord>();

let idbPromise: Promise<IDBPDatabase> | null = null;

function getIdbConnection(): Promise<IDBPDatabase> | null {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  if (!idbPromise) {
    idbPromise = openDB(PROJECT_IDB_DATABASE_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(PROJECT_IDB_STORE_NAME)) {
          db.createObjectStore(PROJECT_IDB_STORE_NAME);
        }
      },
    });
  }
  return idbPromise;
}

/**
 * Converts a map image source (blob: URL, data: URI, or asset path) into a native binary Blob
 * for direct storage in IndexedDB without Base64 / localStorage size limits.
 */
export async function fetchImageSrcAsBlob(imageSrc: string | undefined | null): Promise<Blob | null> {
  if (!imageSrc || typeof imageSrc !== 'string' || imageSrc.trim().length === 0) {
    return null;
  }
  const cleanSrc = imageSrc.trim();

  // Data URL fast path (works in both browser and Node.js test environments)
  if (cleanSrc.startsWith('data:')) {
    try {
      const commaIdx = cleanSrc.indexOf(',');
      if (commaIdx > 0) {
        const header = cleanSrc.slice(0, commaIdx);
        const dataPart = cleanSrc.slice(commaIdx + 1);
        const mimeMatch = header.match(/^data:([^;]+)/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        const isBase64 = header.includes(';base64');
        if (isBase64) {
          const binaryStr =
            typeof atob === 'function'
              ? atob(dataPart)
              : Buffer.from(dataPart, 'base64').toString('binary');
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          return new Blob([bytes], { type: mimeType });
        }
      }
    } catch {
      // fall through to fetch
    }
  }

  if (typeof fetch === 'function') {
    try {
      const response = await fetch(cleanSrc);
      if (response.ok) {
        const blob = await response.blob();
        if (blob && blob.size > 0) {
          return blob;
        }
      }
    } catch {
      // ignore fetch error in offline or non-browser contexts
    }
  }

  return null;
}

export interface SaveProjectInput {
  id?: string;
  name: string;
  vectors: ProjectVectorState<MapWaypoint, TacticalRoute, TacticalArea, KmlFeature>;
  gcpCoordinates?: RectifyGcpItem[];
  activeOnlineMap: MapCatalogItem | null;
  activeRasterMap: MapCatalogItem | null;
  rasterOpacity: number;
  currentDatum: GeodeticDatum;
  customMaps?: MapCatalogItem[];
  explicitMapBlobs?: Record<string, Blob>;
}

/**
 * Saves a complete LANDNAV LAB project (vectors, GCP coordinates, and cached Map Image Blobs)
 * to IndexedDB via localforage / idb.
 */
export async function saveProjectToIndexedDB(
  input: SaveProjectInput
): Promise<LandnavProjectRecord> {
  const customMaps = input.customMaps ?? getStoredCustomMaps();
  const mapImageBlobs: Record<string, Blob> = { ...(input.explicitMapBlobs || {}) };
  const sourceMapImageBlobs: Record<string, Blob> = {};

  // Cache active raster map image Blob
  if (input.activeRasterMap && !input.activeRasterMap.isOnlineTopo) {
    const mapId = input.activeRasterMap.id;
    if (!mapImageBlobs[mapId] && input.activeRasterMap.imageSrc) {
      const blob = await fetchImageSrcAsBlob(input.activeRasterMap.imageSrc);
      if (blob) {
        mapImageBlobs[mapId] = blob;
      }
    }
    if (input.activeRasterMap.sourceImageSrc) {
      const srcBlob = await fetchImageSrcAsBlob(input.activeRasterMap.sourceImageSrc);
      if (srcBlob) {
        sourceMapImageBlobs[mapId] = srcBlob;
      }
    }
  }

  // Cache custom raster maps' Blobs so georeferenced TIFF/PDF overlays persist across sessions
  for (const customMap of customMaps) {
    if (!customMap || customMap.isOnlineTopo) continue;
    if (!mapImageBlobs[customMap.id] && customMap.imageSrc) {
      const blob = await fetchImageSrcAsBlob(customMap.imageSrc);
      if (blob) {
        mapImageBlobs[customMap.id] = blob;
      }
    }
    if (customMap.sourceImageSrc && !sourceMapImageBlobs[customMap.id]) {
      const srcBlob = await fetchImageSrcAsBlob(customMap.sourceImageSrc);
      if (srcBlob) {
        sourceMapImageBlobs[customMap.id] = srcBlob;
      }
    }
  }

  const record = buildLandnavProjectRecord<
    MapCatalogItem,
    MapWaypoint,
    TacticalRoute,
    TacticalArea,
    KmlFeature
  >({
    id: input.id,
    name: input.name,
    timestamp: Date.now(),
    vectors: input.vectors,
    gcpCoordinates: input.gcpCoordinates,
    activeOnlineMap: input.activeOnlineMap,
    activeRasterMap: input.activeRasterMap,
    rasterOpacity: input.rasterOpacity,
    currentDatum: input.currentDatum,
    customMaps,
    mapImageBlobs,
    sourceMapImageBlobs,
  });

  if (typeof indexedDB !== 'undefined') {
    try {
      await localforageProjectStore.setItem(record.id, record);
    } catch {
      const dbConn = getIdbConnection();
      if (dbConn) {
        const db = await dbConn;
        await db.put(PROJECT_IDB_STORE_NAME, record, record.id);
      }
    }
  } else {
    nodeMemoryProjectStore.set(record.id, record);
  }

  return record;
}

/**
 * Lists all saved projects from IndexedDB, sorted newest first.
 */
export async function listProjectsFromIndexedDB(): Promise<LandnavProjectRecord[]> {
  const records: LandnavProjectRecord[] = [];

  if (typeof indexedDB !== 'undefined') {
    try {
      await localforageProjectStore.iterate<unknown, void>((value) => {
        const check = validateLandnavProjectRecord(value);
        if (check.valid) {
          records.push(value as LandnavProjectRecord);
        }
      });
    } catch {
      const dbConn = getIdbConnection();
      if (dbConn) {
        const db = await dbConn;
        const allValues = await db.getAll(PROJECT_IDB_STORE_NAME);
        for (const val of allValues) {
          if (validateLandnavProjectRecord(val).valid) {
            records.push(val as LandnavProjectRecord);
          }
        }
      }
    }
  } else {
    for (const val of nodeMemoryProjectStore.values()) {
      if (validateLandnavProjectRecord(val).valid) {
        records.push(val);
      }
    }
  }

  return records.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Rehydrates a MapCatalogItem with fresh session `blob:` URLs created from cached IndexedDB Blobs.
 */
function rehydrateMapWithCachedBlobs(
  mapItem: MapCatalogItem,
  mapImageBlobs: Record<string, Blob>,
  sourceMapImageBlobs?: Record<string, Blob>,
  gcpByMapId?: Record<string, RectifyGcpItem[]>
): MapCatalogItem {
  const nextMap: MapCatalogItem = { ...mapItem };

  const cachedBlob = mapImageBlobs?.[mapItem.id];
  if (
    cachedBlob &&
    typeof Blob !== 'undefined' &&
    cachedBlob instanceof Blob &&
    cachedBlob.size > 0 &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    // Only replace with Blob URL if it was a custom map or if original imageSrc was a blob:/data: URL
    if (
      mapItem.isCustom ||
      mapItem.imageSrc.startsWith('blob:') ||
      mapItem.imageSrc.startsWith('data:')
    ) {
      const freshBlobUrl = registerSessionBlobUrl(URL.createObjectURL(cachedBlob));
      nextMap.imageSrc = freshBlobUrl;
      nextMap.thumbnailSrc = freshBlobUrl;
    }
  }

  const cachedSourceBlob = sourceMapImageBlobs?.[mapItem.id];
  if (
    cachedSourceBlob &&
    typeof Blob !== 'undefined' &&
    cachedSourceBlob instanceof Blob &&
    cachedSourceBlob.size > 0 &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    const freshSourceBlobUrl = registerSessionBlobUrl(URL.createObjectURL(cachedSourceBlob));
    nextMap.sourceImageSrc = freshSourceBlobUrl;
  }

  if (gcpByMapId && Array.isArray(gcpByMapId[mapItem.id]) && gcpByMapId[mapItem.id].length > 0) {
    nextMap.gcpPoints = gcpByMapId[mapItem.id].map((pt) => ({ ...pt }));
  }

  return nextMap;
}

/**
 * Loads a specific project by ID from IndexedDB and rehydrates all cached Map Image Blobs
 * into fresh browser Blob URLs.
 */
export async function loadProjectFromIndexedDB(
  projectId: string
): Promise<LandnavProjectRecord | null> {
  if (!projectId || typeof projectId !== 'string') return null;

  let raw: unknown = null;
  if (typeof indexedDB !== 'undefined') {
    try {
      raw = await localforageProjectStore.getItem(projectId);
    } catch {
      const dbConn = getIdbConnection();
      if (dbConn) {
        const db = await dbConn;
        raw = await db.get(PROJECT_IDB_STORE_NAME, projectId);
      }
    }
  } else {
    raw = nodeMemoryProjectStore.get(projectId) ?? null;
  }

  if (!raw || !validateLandnavProjectRecord(raw).valid) {
    return null;
  }

  const project = raw as LandnavProjectRecord;

  const rehydratedCustomMaps: MapCatalogItem[] = [];
  if (Array.isArray(project.customMaps)) {
    for (const cm of project.customMaps) {
      const hydrated = rehydrateMapWithCachedBlobs(
        cm,
        project.mapImageBlobs || {},
        project.sourceMapImageBlobs,
        project.gcpByMapId
      );
      rehydratedCustomMaps.push(hydrated);
      await saveCustomMapAsync(hydrated);
    }
  }

  let rehydratedActiveRasterMap: MapCatalogItem | null = null;
  if (project.activeRasterMap) {
    rehydratedActiveRasterMap = rehydrateMapWithCachedBlobs(
      project.activeRasterMap,
      project.mapImageBlobs || {},
      project.sourceMapImageBlobs,
      project.gcpByMapId
    );
    if (rehydratedActiveRasterMap.isCustom) {
      await saveCustomMapAsync(rehydratedActiveRasterMap);
    }
  }

  return {
    ...project,
    activeRasterMap: rehydratedActiveRasterMap,
    customMaps: rehydratedCustomMaps,
  };
}

/**
 * Deletes a project by ID from IndexedDB.
 */
export async function deleteProjectFromIndexedDB(projectId: string): Promise<boolean> {
  if (!projectId || typeof projectId !== 'string') return false;

  if (typeof indexedDB !== 'undefined') {
    try {
      await localforageProjectStore.removeItem(projectId);
      return true;
    } catch {
      const dbConn = getIdbConnection();
      if (dbConn) {
        const db = await dbConn;
        await db.delete(PROJECT_IDB_STORE_NAME, projectId);
        return true;
      }
    }
  } else {
    return nodeMemoryProjectStore.delete(projectId);
  }
  return false;
}

export { summarizeLandnavProject };
export type { ProjectMetadataSummary };
