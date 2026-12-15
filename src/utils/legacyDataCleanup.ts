import { MapWaypoint, TacticalArea, TacticalRoute } from '../types/map';

export const LEGACY_PURGE_STORAGE_FLAG = 'landnav_v14_legacy_purged';

const LEGACY_DEMO_WAYPOINT_IDS = new Set<string>([
  'wp-welirang',
  'wp-kembar1',
  'wp-kembar2',
  'wp-pundak',
  'wp-pringgodani',
  'wp-bulak',
  'wp-surodadu',
  'wp-dlundung',
  'wp-pos2gembulu',
  'wp-pos3genjret',
  'wp-campgragal',
  'wp-tarunaloka',
  'wp-royaltrawas',
  'wp-pawitra',
  'wp-sarahkoplo',
  'wp-bayangan',
  'wp-kemuncup',
  'wp-bekel',
  'wp-gajahmungkur',
  'wp-jolotundo',
  'wp-bc-jolotundo',
  'wp-kendalisodo',
  'wp-naga',
  'wp-lurah',
  'wp-curahmas',
]);

const LEGACY_DEMO_WAYPOINT_NAMES = new Set<string>([
  'puncak gunung welirang',
  'gunung kembar satu',
  'gunung kembar dua',
  'gunung pundak',
  'gunung pringgodani',
  'gunung bulak',
  'coban surodadu',
  'air terjun dlundung',
  'pos 2 bukit gembulu',
  'pos 3 alas genjret',
  'camp gragal',
  'tarunaloka (pos ijin)',
  'royal trawas & cottage',
  'puncak pawitra (g. penanggungan)',
  'puncak sarah koplo',
  'puncak bayangan',
  'puncak kemuncup',
  'gunung bekel',
  'gunung gajah mungkur',
  'petirtaan candi jolotundo',
  'basecamp jolotundo',
  'candi kendalisodo',
  'candi naga',
  'candi lurah',
  'curah mas (hutan mahoni)',
]);

const LEGACY_DEMO_ROUTE_IDS = new Set<string>(['route-default-pundak']);

const LEGACY_DEMO_ROUTE_NAMES = new Set<string>([
  'jalur patroli claket – puthuk siwur – gn. pundak',
  'jalur patroli claket - puthuk siwur - gn. pundak',
]);

const LEGACY_DEMO_AREA_IDS = new Set<string>(['area-default-latihan']);

const LEGACY_DEMO_AREA_NAMES = new Set<string>([
  'zona operasi navigasi darat',
  'area taktis',
  'area taktis #1',
]);

export function isLegacyDemoWaypoint(
  wp: Partial<Pick<MapWaypoint, 'id' | 'name'>> | null | undefined
): boolean {
  if (!wp || typeof wp !== 'object') return false;
  const id = typeof wp.id === 'string' ? wp.id.trim().toLowerCase() : '';
  const name = typeof wp.name === 'string' ? wp.name.trim().toLowerCase() : '';
  return LEGACY_DEMO_WAYPOINT_IDS.has(id) || LEGACY_DEMO_WAYPOINT_NAMES.has(name);
}

export function isLegacyDemoRoute(
  route: Partial<Pick<TacticalRoute, 'id' | 'name'>> | null | undefined
): boolean {
  if (!route || typeof route !== 'object') return false;
  const id = typeof route.id === 'string' ? route.id.trim().toLowerCase() : '';
  const name = typeof route.name === 'string' ? route.name.trim().toLowerCase() : '';
  return LEGACY_DEMO_ROUTE_IDS.has(id) || LEGACY_DEMO_ROUTE_NAMES.has(name);
}

export function isLegacyDemoArea(
  area: Partial<Pick<TacticalArea, 'id' | 'name'>> | null | undefined
): boolean {
  if (!area || typeof area !== 'object') return false;
  const id = typeof area.id === 'string' ? area.id.trim().toLowerCase() : '';
  const name = typeof area.name === 'string' ? area.name.trim().toLowerCase() : '';
  return LEGACY_DEMO_AREA_IDS.has(id) || LEGACY_DEMO_AREA_NAMES.has(name);
}

export interface LegacyPurgeResult {
  executed: boolean;
  removedWaypoints: number;
  removedLandmarks: number;
  removedRoutes: number;
  removedAreas: number;
}

interface SimpleStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(override?: SimpleStorageLike): SimpleStorageLike | null {
  if (override) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

/**
 * One-time legacy storage cleanup for existing PWA & Capacitor Android APK installs.
 * Scans stored waypoints, landmarks, routes, and areas in `localStorage` and removes
 * hardcoded/demo items (such as "Gunung Kembar Satu", "Gunung Kembar Dua",
 * "Jalur Patroli Claket", "Zona Operasi Navigasi Darat", etc.) while preserving
 * all genuine user-created data. Sets `landnav_v14_legacy_purged = 'true'` so it runs once.
 */
export function runOneTimeLegacyGeospatialPurge(
  storageOverride?: SimpleStorageLike
): LegacyPurgeResult {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return {
      executed: false,
      removedWaypoints: 0,
      removedLandmarks: 0,
      removedRoutes: 0,
      removedAreas: 0,
    };
  }

  try {
    if (storage.getItem(LEGACY_PURGE_STORAGE_FLAG) === 'true') {
      return {
        executed: false,
        removedWaypoints: 0,
        removedLandmarks: 0,
        removedRoutes: 0,
        removedAreas: 0,
      };
    }
  } catch {
    return {
      executed: false,
      removedWaypoints: 0,
      removedLandmarks: 0,
      removedRoutes: 0,
      removedAreas: 0,
    };
  }

  let removedWaypoints = 0;
  let removedLandmarks = 0;
  let removedRoutes = 0;
  let removedAreas = 0;

  // 1. Clean `landnav_custom_waypoints_v1`
  try {
    const rawWp = storage.getItem('landnav_custom_waypoints_v1');
    if (rawWp) {
      const parsed = JSON.parse(rawWp);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((wp) => !isLegacyDemoWaypoint(wp));
        removedWaypoints = parsed.length - cleaned.length;
        if (removedWaypoints > 0) {
          storage.setItem('landnav_custom_waypoints_v1', JSON.stringify(cleaned));
        }
      }
    }
  } catch {
    // ignore malformed legacy entry
  }

  // 2. Clean `landnav_map_landmarks_v1`
  try {
    const rawLm = storage.getItem('landnav_map_landmarks_v1');
    if (rawLm) {
      const parsed = JSON.parse(rawLm);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const cleanedMap: Record<string, MapWaypoint[]> = {};
        let changed = false;
        for (const [mapId, list] of Object.entries(parsed)) {
          if (Array.isArray(list)) {
            const cleanedList = list.filter((wp) => !isLegacyDemoWaypoint(wp));
            const diff = list.length - cleanedList.length;
            if (diff > 0) {
              removedLandmarks += diff;
              changed = true;
            }
            cleanedMap[mapId] = cleanedList;
          }
        }
        if (changed) {
          storage.setItem('landnav_map_landmarks_v1', JSON.stringify(cleanedMap));
        }
      }
    }
  } catch {
    // ignore malformed legacy entry
  }

  // 3. Clean `landnav_tactical_routes_v1`
  try {
    const rawRoutes = storage.getItem('landnav_tactical_routes_v1');
    if (rawRoutes) {
      const parsed = JSON.parse(rawRoutes);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((r) => !isLegacyDemoRoute(r));
        removedRoutes = parsed.length - cleaned.length;
        if (removedRoutes > 0) {
          storage.setItem('landnav_tactical_routes_v1', JSON.stringify(cleaned));
        }
      }
    }
  } catch {
    // ignore malformed legacy entry
  }

  // 4. Clean `landnav_tactical_areas_v1`
  try {
    const rawAreas = storage.getItem('landnav_tactical_areas_v1');
    if (rawAreas) {
      const parsed = JSON.parse(rawAreas);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((a) => !isLegacyDemoArea(a));
        removedAreas = parsed.length - cleaned.length;
        if (removedAreas > 0) {
          storage.setItem('landnav_tactical_areas_v1', JSON.stringify(cleaned));
        }
      }
    }
  } catch {
    // ignore malformed legacy entry
  }

  // 5. Clean any legacy demo landmarks embedded inside cached custom maps in localStorage
  try {
    const rawMaps = storage.getItem('landnav_custom_maps_v1');
    if (rawMaps) {
      const parsed = JSON.parse(rawMaps);
      if (Array.isArray(parsed)) {
        let changed = false;
        const cleanedMaps = parsed.map((m) => {
          if (m && typeof m === 'object' && Array.isArray(m.landmarks)) {
            const nextLm = m.landmarks.filter((wp: MapWaypoint) => !isLegacyDemoWaypoint(wp));
            if (nextLm.length !== m.landmarks.length) {
              changed = true;
              return { ...m, landmarks: nextLm };
            }
          }
          return m;
        });
        if (changed) {
          storage.setItem('landnav_custom_maps_v1', JSON.stringify(cleanedMaps));
        }
      }
    }
  } catch {
    // ignore
  }

  try {
    storage.setItem(LEGACY_PURGE_STORAGE_FLAG, 'true');
  } catch {
    // ignore
  }

  return {
    executed: true,
    removedWaypoints,
    removedLandmarks,
    removedRoutes,
    removedAreas,
  };
}

/**
 * Asynchronous one-time cleanup for IndexedDB custom maps store (`landnav_maps_db` -> `custom_maps`)
 * so any previously persisted custom map records also strip legacy hardcoded landmarks.
 */
export async function purgeLegacyDemoDataFromIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    await new Promise<void>((resolve) => {
      const req = indexedDB.open('landnav_maps_db', 1);
      req.onerror = () => resolve();
      req.onupgradeneeded = () => {
        // Do not create stores if DB didn't exist yet
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('custom_maps')) {
          db.close();
          resolve();
          return;
        }
        try {
          const tx = db.transaction('custom_maps', 'readwrite');
          const store = tx.objectStore('custom_maps');
          const getAllReq = store.getAll();
          getAllReq.onsuccess = () => {
            const records = Array.isArray(getAllReq.result) ? getAllReq.result : [];
            for (const rec of records) {
              if (rec && typeof rec === 'object' && Array.isArray(rec.landmarks)) {
                const nextLm = rec.landmarks.filter((wp: MapWaypoint) => !isLegacyDemoWaypoint(wp));
                if (nextLm.length !== rec.landmarks.length) {
                  store.put({ ...rec, landmarks: nextLm });
                }
              }
            }
          };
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
      };
    });
  } catch {
    // Ignore IDB errors in restricted environments
  }
}
