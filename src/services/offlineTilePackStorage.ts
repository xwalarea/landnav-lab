/**
 * Gaia-style Offline Tile Pack Storage Service (`Z/X/Y` raw 256x256 tile blobs in IndexedDB)
 *
 * Object Stores in IndexedDB (`landnav_offline_tile_packs_db_v1`):
 * 1. `tile_packs` (keyPath: `'id'`):
 *    `{ id, name, basemapId, bounds: [[s, w], [n, e]], minZoom, maxZoom, tileCount, sizeBytes, createdAt }`
 * 2. `tiles` (out-of-line key: `${packId}/${z}/${x}/${y}`):
 *    Value: `Blob` (raw 256x256 tile image as fetched — NO canvas stitching).
 */

export const OFFLINE_TILE_PACKS_DB_NAME = 'landnav_offline_tile_packs_db_v1';
export const OFFLINE_TILE_PACKS_DB_VERSION = 1;
export const STORE_TILE_PACKS = 'tile_packs';
export const STORE_TILES = 'tiles';

/**
 * Geographic bounds tuple in `[[south, west], [north, east]]` order.
 */
export type OfflineTilePackBoundsTuple = [[number, number], [number, number]];

/**
 * Metadata stored in Store 1 (`tile_packs`).
 */
export interface OfflineTilePackMeta {
  id: string;
  name: string;
  basemapId: string;
  bounds: OfflineTilePackBoundsTuple; // [[s, w], [n, e]]
  minZoom: number;
  maxZoom: number;
  tileCount: number;
  sizeBytes: number;
  createdAt: number | string;
}

// In-memory fallback/mirror for deterministic Node.js unit tests and instant synchronous lookups
const memoryTilePacks = new Map<string, OfflineTilePackMeta>();
const memoryTileBlobs = new Map<string, Blob>();

/**
 * Builds the canonical Store 2 (`tiles`) key: `${packId}/${z}/${x}/${y}`.
 */
export function buildTilePackKey(
  packId: string,
  z: number,
  x: number,
  y: number
): string {
  const cleanPackId = String(packId).trim();
  return `${cleanPackId}/${Math.trunc(z)}/${Math.trunc(x)}/${Math.trunc(y)}`;
}

/**
 * Opens the dedicated Offline Tile Packs IndexedDB database and ensures both
 * `tile_packs` and `tiles` object stores exist.
 */
function openOfflineTilePacksDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(
        OFFLINE_TILE_PACKS_DB_NAME,
        OFFLINE_TILE_PACKS_DB_VERSION
      );
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TILE_PACKS)) {
          db.createObjectStore(STORE_TILE_PACKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_TILES)) {
          db.createObjectStore(STORE_TILES);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Normalizes and validates `OfflineTilePackMeta` before persistence.
 */
function normalizeTilePackMeta(meta: OfflineTilePackMeta): OfflineTilePackMeta {
  const id = String(meta.id || '').trim();
  if (!id) {
    throw new Error('OfflineTilePackMeta.id is required');
  }
  const s = Number(meta.bounds?.[0]?.[0] ?? 0);
  const w = Number(meta.bounds?.[0]?.[1] ?? 0);
  const n = Number(meta.bounds?.[1]?.[0] ?? 0);
  const e = Number(meta.bounds?.[1]?.[1] ?? 0);

  return {
    id,
    name: String(meta.name || id).trim(),
    basemapId: String(meta.basemapId || 'opentopomap').trim(),
    bounds: [
      [s, w],
      [n, e],
    ],
    minZoom: Math.trunc(Number(meta.minZoom ?? 0)),
    maxZoom: Math.trunc(Number(meta.maxZoom ?? 0)),
    tileCount: Math.max(0, Math.trunc(Number(meta.tileCount ?? 0))),
    sizeBytes: Math.max(0, Math.trunc(Number(meta.sizeBytes ?? 0))),
    createdAt:
      meta.createdAt !== undefined && meta.createdAt !== null
        ? meta.createdAt
        : Date.now(),
  };
}

/**
 * Saves or updates a tile pack metadata record in Store 1 (`tile_packs`).
 */
export async function saveTilePackMeta(
  meta: OfflineTilePackMeta
): Promise<OfflineTilePackMeta> {
  const normalized = normalizeTilePackMeta(meta);
  memoryTilePacks.set(normalized.id, normalized);

  const db = await openOfflineTilePacksDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_TILE_PACKS, 'readwrite');
        tx.objectStore(STORE_TILE_PACKS).put(normalized);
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

  return normalized;
}

/**
 * Retrieves all saved Offline Tile Pack metadata records from Store 1 (`tile_packs`),
 * sorted newest first by `createdAt`.
 */
export async function getAllTilePacks(): Promise<OfflineTilePackMeta[]> {
  const db = await openOfflineTilePacksDb();
  if (db) {
    const idbRecords = await new Promise<OfflineTilePackMeta[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_TILE_PACKS, 'readonly');
        const req = tx.objectStore(STORE_TILE_PACKS).getAll();
        req.onsuccess = () => {
          db.close();
          resolve((req.result as OfflineTilePackMeta[]) || []);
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

    for (const record of idbRecords) {
      if (record && typeof record.id === 'string') {
        memoryTilePacks.set(record.id, normalizeTilePackMeta(record));
      }
    }
  }

  return Array.from(memoryTilePacks.values()).sort((a, b) => {
    const timeA =
      typeof a.createdAt === 'number'
        ? a.createdAt
        : Date.parse(String(a.createdAt)) || 0;
    const timeB =
      typeof b.createdAt === 'number'
        ? b.createdAt
        : Date.parse(String(b.createdAt)) || 0;
    return timeB - timeA;
  });
}

/**
 * Stores a raw 256x256 tile `Blob` in Store 2 (`tiles`) under key `${packId}/${z}/${x}/${y}`.
 */
export async function putTileBlob(
  packId: string,
  z: number,
  x: number,
  y: number,
  blob: Blob
): Promise<string> {
  const key = buildTilePackKey(packId, z, x, y);
  memoryTileBlobs.set(key, blob);

  const db = await openOfflineTilePacksDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_TILES, 'readwrite');
        tx.objectStore(STORE_TILES).put(blob, key);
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

  return key;
}

/**
 * Retrieves a raw 256x256 tile `Blob` from Store 2 (`tiles`) by key `${packId}/${z}/${x}/${y}`.
 * Returns `null` if the tile is not found.
 */
export async function getTileBlob(
  packId: string,
  z: number,
  x: number,
  y: number
): Promise<Blob | null> {
  const key = buildTilePackKey(packId, z, x, y);

  const db = await openOfflineTilePacksDb();
  if (db) {
    const idbBlob = await new Promise<Blob | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_TILES, 'readonly');
        const req = tx.objectStore(STORE_TILES).get(key);
        req.onsuccess = () => {
          db.close();
          const res = req.result;
          if (typeof Blob !== 'undefined' && res instanceof Blob) {
            resolve(res);
          } else if (res instanceof ArrayBuffer || ArrayBuffer.isView(res)) {
            const view =
              res instanceof ArrayBuffer
                ? new Uint8Array(res)
                : new Uint8Array(res.buffer, res.byteOffset, res.byteLength);
            resolve(new Blob([view.slice().buffer as ArrayBuffer]));
          } else {
            resolve(null);
          }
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

    if (idbBlob) {
      memoryTileBlobs.set(key, idbBlob);
      return idbBlob;
    }
  }

  return memoryTileBlobs.get(key) ?? null;
}

/**
 * Deletes a tile pack's metadata from `tile_packs` AND deletes all matching
 * `${packId}/${z}/${x}/${y}` tile blobs from `tiles` without affecting any other packs.
 */
export async function deleteTilePack(
  packId: string
): Promise<{ deletedMeta: boolean; deletedTileCount: number }> {
  const cleanPackId = String(packId || '').trim();
  if (!cleanPackId) {
    return { deletedMeta: false, deletedTileCount: 0 };
  }

  const keyPrefix = `${cleanPackId}/`;
  const hadMemoryMeta = memoryTilePacks.delete(cleanPackId);
  let deletedTileCount = 0;

  for (const key of Array.from(memoryTileBlobs.keys())) {
    if (key.startsWith(keyPrefix)) {
      memoryTileBlobs.delete(key);
      deletedTileCount++;
    }
  }

  const db = await openOfflineTilePacksDb();
  if (db) {
    const idbDeletedCount = await new Promise<number>((resolve) => {
      try {
        const tx = db.transaction([STORE_TILE_PACKS, STORE_TILES], 'readwrite');
        tx.objectStore(STORE_TILE_PACKS).delete(cleanPackId);

        const tilesStore = tx.objectStore(STORE_TILES);
        let removedInIdb = 0;

        if (typeof IDBKeyRange !== 'undefined') {
          const range = IDBKeyRange.bound(keyPrefix, `${keyPrefix}\uffff`);
          const cursorReq = tilesStore.openKeyCursor
            ? tilesStore.openKeyCursor(range)
            : tilesStore.openCursor(range);
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor) {
              const k = String(cursor.key);
              if (k.startsWith(keyPrefix)) {
                tilesStore.delete(cursor.primaryKey);
                removedInIdb++;
              }
              cursor.continue();
            }
          };
        } else if (tilesStore.getAllKeys) {
          const keysReq = tilesStore.getAllKeys();
          keysReq.onsuccess = () => {
            const allKeys = (keysReq.result || []) as IDBValidKey[];
            for (const rawKey of allKeys) {
              if (String(rawKey).startsWith(keyPrefix)) {
                tilesStore.delete(rawKey);
                removedInIdb++;
              }
            }
          };
        }

        tx.oncomplete = () => {
          db.close();
          resolve(removedInIdb);
        };
        tx.onerror = () => {
          db.close();
          resolve(removedInIdb);
        };
      } catch {
        db.close();
        resolve(0);
      }
    });

    if (idbDeletedCount > deletedTileCount) {
      deletedTileCount = idbDeletedCount;
    }
  }

  return {
    deletedMeta: hadMemoryMeta,
    deletedTileCount,
  };
}

/**
 * Clears in-memory mirrors (used for unit test isolation).
 */
export function clearOfflineTilePackMemoryForTests(): void {
  memoryTilePacks.clear();
  memoryTileBlobs.clear();
}
