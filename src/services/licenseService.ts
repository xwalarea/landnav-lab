import { useState, useEffect } from 'react';
import localforage from 'localforage';
import type { MapCatalogItem } from '../types/map';
import { getAllMaps } from '../data/mapCatalog';
import { getUnifiedCatalogEntriesSync } from '../utils/mapStorage';

export const PRO_LICENSE_STORAGE_KEY = 'landnav_is_pro_active';
export const PRO_LICENSE_CODE_STORAGE_KEY = 'landnav_pro_license_code';
export const DEV_ACCESS_STORAGE_KEY = 'landnav_dev_access_enabled';
export const LICENSE_CHANGED_EVENT = 'landnav:license-changed';
export const OPEN_LICENSE_SETTINGS_EVENT = 'landnav:open-license-settings';

export const FREE_MAX_WAYPOINT_PHOTOS = 1;
export const FREE_MAX_GEOREFERENCED_RASTERS = 3;

interface PersistedLicensePayload {
  isPro: boolean;
  devAccess: boolean;
  licenseCode: string;
  updatedAt: string;
}

const licenseStore = localforage.createInstance({
  name: 'landnav-lab-license',
  storeName: 'license_state',
});

// In-memory fallback for headless/Node test environments where localStorage is unavailable
const memoryStorageFallback = new Map<string, string>();

function readStorageItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      return localStorage.getItem(key);
    }
  } catch {
    // ignore storage errors
  }
  return memoryStorageFallback.get(key) ?? null;
}

function writeStorageItem(key: string, value: string): void {
  memoryStorageFallback.set(key, value);
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors
  }
}

function getCapacitorPreferencesPlugin(): {
  get?: (opts: { key: string }) => Promise<{ value: string | null }>;
  set?: (opts: { key: string; value: string }) => Promise<void>;
} | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        Plugins?: {
          Preferences?: {
            get?: (opts: { key: string }) => Promise<{ value: string | null }>;
            set?: (opts: { key: string; value: string }) => Promise<void>;
          };
        };
      };
    }
  ).Capacitor;
  return cap?.Plugins?.Preferences ?? null;
}

function persistAsyncBackups(payload: PersistedLicensePayload): void {
  if (typeof window === 'undefined') return;
  try {
    void licenseStore.setItem('license_payload', payload).catch(() => null);
  } catch {
    // ignore IndexedDB unavailability
  }
  try {
    const prefs = getCapacitorPreferencesPlugin();
    if (prefs?.set) {
      void prefs.set({
        key: PRO_LICENSE_STORAGE_KEY,
        value: JSON.stringify(payload),
      }).catch(() => null);
    }
  } catch {
    // ignore Capacitor Preferences errors
  }
}

function emitLicenseChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(LICENSE_CHANGED_EVENT, {
        detail: {
          isPro: isProActiveSync(),
          isDevAccessEnabled: isDevAccessEnabledSync(),
          licenseCode: getStoredLicenseCodeSync(),
        },
      })
    );
  }
}

export function isProActiveSync(): boolean {
  const rawDev = readStorageItem(DEV_ACCESS_STORAGE_KEY);
  if (rawDev === 'true') return true;
  const rawPro = readStorageItem(PRO_LICENSE_STORAGE_KEY);
  if (rawPro === 'true') return true;
  return false;
}

export function isDevAccessEnabledSync(): boolean {
  return readStorageItem(DEV_ACCESS_STORAGE_KEY) === 'true';
}

export function getStoredLicenseCodeSync(): string {
  return readStorageItem(PRO_LICENSE_CODE_STORAGE_KEY) ?? '';
}

export function setProActiveStorage(isActive: boolean, licenseCode?: string): void {
  writeStorageItem(PRO_LICENSE_STORAGE_KEY, isActive ? 'true' : 'false');
  if (typeof licenseCode === 'string') {
    writeStorageItem(PRO_LICENSE_CODE_STORAGE_KEY, licenseCode);
  }
  if (!isActive) {
    writeStorageItem(DEV_ACCESS_STORAGE_KEY, 'false');
    if (typeof licenseCode !== 'string') {
      writeStorageItem(PRO_LICENSE_CODE_STORAGE_KEY, '');
    }
  }
  persistAsyncBackups({
    isPro: isProActiveSync(),
    devAccess: isDevAccessEnabledSync(),
    licenseCode: getStoredLicenseCodeSync(),
    updatedAt: new Date().toISOString(),
  });
  emitLicenseChanged();
}

export function setDevAccessStorage(isEnabled: boolean): void {
  writeStorageItem(DEV_ACCESS_STORAGE_KEY, isEnabled ? 'true' : 'false');
  writeStorageItem(PRO_LICENSE_STORAGE_KEY, isEnabled ? 'true' : 'false');
  if (!isEnabled) {
    writeStorageItem(PRO_LICENSE_CODE_STORAGE_KEY, '');
  }
  persistAsyncBackups({
    isPro: isProActiveSync(),
    devAccess: isEnabled,
    licenseCode: getStoredLicenseCodeSync(),
    updatedAt: new Date().toISOString(),
  });
  emitLicenseChanged();
}

export function validateOfflineLicenseCode(rawCode: string): {
  valid: boolean;
  normalizedCode: string;
  error?: string;
} {
  const normalizedCode = rawCode.trim();
  if (!normalizedCode) {
    return {
      valid: false,
      normalizedCode: '',
      error: 'Masukkan kode lisensi offline terlebih dahulu.',
    };
  }
  if (normalizedCode.length < 4 || /\s/.test(normalizedCode)) {
    return {
      valid: false,
      normalizedCode,
      error: 'Format kode lisensi tidak valid (minimal 4 karakter tanpa spasi).',
    };
  }
  return {
    valid: true,
    normalizedCode,
  };
}

export function activateOfflineLicense(rawCode: string): {
  ok: boolean;
  message: string;
} {
  const check = validateOfflineLicenseCode(rawCode);
  if (!check.valid) {
    return {
      ok: false,
      message: check.error || 'Kode lisensi tidak valid.',
    };
  }
  setProActiveStorage(true, check.normalizedCode);
  return {
    ok: true,
    message: 'Lisensi PRO berhasil diaktifkan secara offline.',
  };
}

export function deactivateToFreeMode(): void {
  setProActiveStorage(false, '');
}

export async function hydrateLicenseStateFromStorage(): Promise<boolean> {
  if (typeof window === 'undefined') return isProActiveSync();

  const currentLocalPro = readStorageItem(PRO_LICENSE_STORAGE_KEY);
  const currentLocalDev = readStorageItem(DEV_ACCESS_STORAGE_KEY);
  if (currentLocalPro !== null || currentLocalDev !== null) {
    return isProActiveSync();
  }

  let restored: PersistedLicensePayload | null = null;

  try {
    const prefs = getCapacitorPreferencesPlugin();
    if (prefs?.get) {
      const res = await prefs.get({ key: PRO_LICENSE_STORAGE_KEY });
      if (res?.value) {
        restored = JSON.parse(res.value) as PersistedLicensePayload;
      }
    }
  } catch {
    // ignore Capacitor Preferences read failure
  }

  if (!restored) {
    try {
      const fromIdb = await licenseStore.getItem<PersistedLicensePayload>('license_payload');
      if (fromIdb && typeof fromIdb === 'object') {
        restored = fromIdb;
      }
    } catch {
      // ignore IndexedDB read failure
    }
  }

  if (restored) {
    writeStorageItem(PRO_LICENSE_STORAGE_KEY, restored.isPro ? 'true' : 'false');
    writeStorageItem(DEV_ACCESS_STORAGE_KEY, restored.devAccess ? 'true' : 'false');
    if (typeof restored.licenseCode === 'string') {
      writeStorageItem(PRO_LICENSE_CODE_STORAGE_KEY, restored.licenseCode);
    }
    emitLicenseChanged();
  }

  return isProActiveSync();
}

export function canAddWaypointPhoto(
  currentPhotoCount: number,
  isPro: boolean = isProActiveSync()
): boolean {
  if (isPro) return true;
  const safeCount = Number.isFinite(currentPhotoCount) ? Math.max(0, currentPhotoCount) : 0;
  return safeCount < FREE_MAX_WAYPOINT_PHOTOS;
}

export const FREE_ALLOWED_PRINT_PAPER_SIZE = 'A4' as const;
export const FREE_ALLOWED_PRINT_PAPER_SIZES = ['A4', 'F4'] as const;

export function canAddGeoreferencedRaster(
  currentRasterCount: number,
  isPro: boolean = isProActiveSync()
): boolean {
  if (isPro) return true;
  const safeCount = Number.isFinite(currentRasterCount) ? Math.max(0, currentRasterCount) : 0;
  return safeCount < FREE_MAX_GEOREFERENCED_RASTERS;
}

export function isPrintPaperSizeAllowed(
  paperSize: string,
  isPro: boolean = isProActiveSync()
): boolean {
  if (isPro) return true;
  const upper = String(paperSize || 'A4').trim().toUpperCase();
  return upper === 'A4' || upper === 'F4' || upper === 'FOLIO';
}

/**
 * Counts all maps currently present in "1. PETA RASTER (OVERLAY)", including
 * GeoPDF Tergeoreferensi, GeoTIFF Tergeoreferensi, georeferenced/rectified rasters,
 * and unified catalog overlay items (deduplicated by ID).
 */
export function countRasterOverlayMapsFromSources(params: {
  catalogMaps: ReadonlyArray<Pick<MapCatalogItem, 'id' | 'isOnlineTopo'>>;
  unifiedEntries?: ReadonlyArray<{
    id?: string;
    type?: string;
    mapCatalogItem?: Pick<MapCatalogItem, 'id' | 'isOnlineTopo'> | null;
  }>;
  offlineTilePackIds?: readonly string[];
}): number {
  const seenIds = new Set<string>();

  if (Array.isArray(params.offlineTilePackIds)) {
    for (const packId of params.offlineTilePackIds) {
      if (typeof packId === 'string' && packId.trim()) {
        seenIds.add(packId.trim());
      }
    }
  }

  for (const m of params.catalogMaps) {
    if (m && !m.isOnlineTopo && typeof m.id === 'string' && m.id.trim()) {
      seenIds.add(m.id.trim());
    }
  }

  if (Array.isArray(params.unifiedEntries)) {
    for (const entry of params.unifiedEntries) {
      if (
        entry?.mapCatalogItem &&
        !entry.mapCatalogItem.isOnlineTopo &&
        typeof entry.mapCatalogItem.id === 'string' &&
        entry.mapCatalogItem.id.trim()
      ) {
        seenIds.add(entry.mapCatalogItem.id.trim());
      }
    }
  }

  return seenIds.size;
}

export function countExistingRasterOverlayMaps(extraOfflineTilePackIds?: readonly string[]): number {
  return countRasterOverlayMapsFromSources({
    catalogMaps: getAllMaps(),
    unifiedEntries: getUnifiedCatalogEntriesSync(),
    offlineTilePackIds: extraOfflineTilePackIds,
  });
}

export function canAddRasterOverlayMap(options?: {
  existingMapId?: string | null;
  extraOfflineTilePackIds?: readonly string[];
  isPro?: boolean;
}): boolean {
  const isPro = options?.isPro ?? isProActiveSync();
  if (isPro) return true;

  const cleanExistingId = options?.existingMapId?.trim();
  if (cleanExistingId) {
    const inAllMaps = getAllMaps().some((m) => !m.isOnlineTopo && m.id === cleanExistingId);
    const inUnified = getUnifiedCatalogEntriesSync().some(
      (e) =>
        e.mapCatalogItem &&
        !e.mapCatalogItem.isOnlineTopo &&
        e.mapCatalogItem.id === cleanExistingId
    );
    if (inAllMaps || inUnified) {
      return true;
    }
  }

  const currentCount = countExistingRasterOverlayMaps(options?.extraOfflineTilePackIds);
  return currentCount < FREE_MAX_GEOREFERENCED_RASTERS;
}

export function openLicenseSettingsPanel(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(OPEN_LICENSE_SETTINGS_EVENT));
  }
}

export interface LicenseStatusSnapshot {
  isProActive: boolean;
  isDevAccessEnabled: boolean;
  licenseCode: string;
}

export function useLicenseStatus(): LicenseStatusSnapshot {
  const [status, setStatus] = useState<LicenseStatusSnapshot>(() => ({
    isProActive: isProActiveSync(),
    isDevAccessEnabled: isDevAccessEnabledSync(),
    licenseCode: getStoredLicenseCodeSync(),
  }));

  useEffect(() => {
    const sync = () => {
      setStatus({
        isProActive: isProActiveSync(),
        isDevAccessEnabled: isDevAccessEnabledSync(),
        licenseCode: getStoredLicenseCodeSync(),
      });
    };
    sync();
    window.addEventListener(LICENSE_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(LICENSE_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return status;
}
