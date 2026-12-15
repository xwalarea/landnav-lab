import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  latLonToUtm,
  formatAvenzaDMS,
  formatDDM,
  latLonToMgrs,
  getUtmLatitudeBandLetter,
} from '../utils/geo';
import {
  AppLanguage,
  I18nTranslationKey,
  detectDefaultBrowserLanguage,
  setActiveI18nLanguage,
  t as translateKey,
} from '../utils/i18n';
import { clearTerrariumDemTileCache } from './elevationService';
import { LANDNAV_TILE_CACHE_NAME } from '../utils/pwa';

export type { AppLanguage, I18nTranslationKey };

export type MeasurementUnits = 'metric' | 'imperial';
export type CoordinateDisplayFormat = 'dd' | 'dms' | 'ddm' | 'mgrs' | 'utm';
export type NorthReferenceMode = 'true' | 'magnetic';
export type TracklogRecordingProfile = 'walking' | 'cycling' | 'driving' | 'ultra_saver';

export interface TracklogRecordingProfileConfig {
  id: TracklogRecordingProfile;
  minTimeMs: number;
  minDistanceM: number;
  maxAccuracyM: number;
  batterySaverSkipUnrecordedRerender: boolean;
}

export const TRACKLOG_RECORDING_PROFILE_CONFIG: Record<
  TracklogRecordingProfile,
  TracklogRecordingProfileConfig
> = {
  walking: {
    id: 'walking',
    minTimeMs: 5000,
    minDistanceM: 10,
    maxAccuracyM: 40,
    batterySaverSkipUnrecordedRerender: true,
  },
  cycling: {
    id: 'cycling',
    minTimeMs: 3000,
    minDistanceM: 15,
    maxAccuracyM: 40,
    batterySaverSkipUnrecordedRerender: false,
  },
  driving: {
    id: 'driving',
    minTimeMs: 1000,
    minDistanceM: 25,
    maxAccuracyM: 40,
    batterySaverSkipUnrecordedRerender: false,
  },
  ultra_saver: {
    id: 'ultra_saver',
    minTimeMs: 15000,
    minDistanceM: 30,
    maxAccuracyM: 40,
    batterySaverSkipUnrecordedRerender: true,
  },
};

export function isValidTracklogRecordingProfile(val: unknown): val is TracklogRecordingProfile {
  return val === 'walking' || val === 'cycling' || val === 'driving' || val === 'ultra_saver';
}

export function getTracklogRecordingProfileConfig(
  profile: TracklogRecordingProfile | undefined | null
): TracklogRecordingProfileConfig {
  if (profile && isValidTracklogRecordingProfile(profile)) {
    return TRACKLOG_RECORDING_PROFILE_CONFIG[profile];
  }
  return TRACKLOG_RECORDING_PROFILE_CONFIG.walking;
}

export const COORDINATE_DISPLAY_FORMATS: readonly CoordinateDisplayFormat[] = [
  'dd',
  'dms',
  'ddm',
  'mgrs',
  'utm',
] as const;

export function isValidCoordinateDisplayFormat(val: unknown): val is CoordinateDisplayFormat {
  return (
    val === 'dd' ||
    val === 'dms' ||
    val === 'ddm' ||
    val === 'mgrs' ||
    val === 'utm'
  );
}

export interface LandnavSettings {
  language: AppLanguage;
  units: MeasurementUnits;
  coordFormat: CoordinateDisplayFormat;
  keepScreenOn: boolean;
  northReference: NorthReferenceMode;
  recordingProfile: TracklogRecordingProfile;
}

export const LANDNAV_SETTINGS_STORAGE_KEY = 'landnav_settings';

export const METERS_TO_FEET = 3.280839895013123;
export const METERS_TO_MILES = 1 / 1609.344;

export function createDefaultSettings(navLanguage?: string): LandnavSettings {
  return {
    language: detectDefaultBrowserLanguage(navLanguage),
    units: 'metric',
    coordFormat: 'utm',
    keepScreenOn: true,
    northReference: 'true',
    recordingProfile: 'walking',
  };
}

export function sanitizeSettings(
  raw: Partial<Record<keyof LandnavSettings, unknown>> | null | undefined,
  navLanguage?: string
): LandnavSettings {
  const defaults = createDefaultSettings(navLanguage);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const language: AppLanguage =
    raw.language === 'id' || raw.language === 'en' ? raw.language : defaults.language;
  const units: MeasurementUnits =
    raw.units === 'metric' || raw.units === 'imperial' ? raw.units : defaults.units;
  const coordFormat: CoordinateDisplayFormat = isValidCoordinateDisplayFormat(raw.coordFormat)
    ? raw.coordFormat
    : defaults.coordFormat;
  const keepScreenOn: boolean =
    typeof raw.keepScreenOn === 'boolean' ? raw.keepScreenOn : defaults.keepScreenOn;
  const northReference: NorthReferenceMode =
    raw.northReference === 'true' || raw.northReference === 'magnetic'
      ? raw.northReference
      : defaults.northReference;
  const recordingProfile: TracklogRecordingProfile = isValidTracklogRecordingProfile(
    raw.recordingProfile
  )
    ? raw.recordingProfile
    : defaults.recordingProfile;

  return {
    language,
    units,
    coordFormat,
    keepScreenOn,
    northReference,
    recordingProfile,
  };
}

let inMemorySettingsFallback: LandnavSettings | null = null;
const settingsListeners = new Set<(settings: LandnavSettings) => void>();

function readRawStorage(storageKey: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(storageKey);
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage.getItem(storageKey);
    }
  } catch {
    // Ignore storage access errors in restricted iframes / test environments
  }
  return null;
}

function writeRawStorage(storageKey: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(storageKey, value);
      return;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(storageKey, value);
    }
  } catch {
    // Ignore quota or security errors
  }
}

/**
 * Loads settings from `localStorage` (`landnav_settings`), or initializes and persists
 * default settings (with auto-detected `language` via `navigator.language.startsWith('id') ? 'id' : 'en'`).
 */
export function loadSettings(options?: { navLanguage?: string }): LandnavSettings {
  const rawJson = readRawStorage(LANDNAV_SETTINGS_STORAGE_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<Record<keyof LandnavSettings, unknown>>;
      const clean = sanitizeSettings(parsed, options?.navLanguage);
      inMemorySettingsFallback = clean;
      setActiveI18nLanguage(clean.language);
      return clean;
    } catch {
      // Fall through to default initialization
    }
  }

  if (inMemorySettingsFallback && !options?.navLanguage) {
    setActiveI18nLanguage(inMemorySettingsFallback.language);
    return inMemorySettingsFallback;
  }

  const initial = createDefaultSettings(options?.navLanguage);
  inMemorySettingsFallback = initial;
  setActiveI18nLanguage(initial.language);
  writeRawStorage(LANDNAV_SETTINGS_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

export function getSettings(): LandnavSettings {
  return loadSettings();
}

export function saveSettings(next: LandnavSettings): LandnavSettings {
  const clean = sanitizeSettings(next);
  inMemorySettingsFallback = clean;
  setActiveI18nLanguage(clean.language);
  writeRawStorage(LANDNAV_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  settingsListeners.forEach((listener) => {
    try {
      listener(clean);
    } catch {
      // Ignore listener errors
    }
  });
  return clean;
}

export function updateSettings(patch: Partial<LandnavSettings>): LandnavSettings {
  const current = loadSettings();
  return saveSettings({
    ...current,
    ...patch,
  });
}

export function resetSettings(options?: { navLanguage?: string }): LandnavSettings {
  inMemorySettingsFallback = null;
  const fresh = createDefaultSettings(options?.navLanguage);
  return saveSettings(fresh);
}

export function subscribeSettings(listener: (settings: LandnavSettings) => void): () => void {
  settingsListeners.add(listener);
  return () => {
    settingsListeners.delete(listener);
  };
}

/**
 * Formats distance in meters into metric (`m` / `km`) or imperial (`ft` / `mi`).
 */
export function formatDistance(
  meters: number | null | undefined,
  units: MeasurementUnits = getSettings().units
): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) {
    return '-';
  }

  const sign = meters < 0 ? '-' : '';
  const absMeters = Math.abs(meters);

  if (units === 'imperial') {
    const miles = absMeters * METERS_TO_MILES;
    if (miles >= 0.1) {
      const formattedMi = miles >= 100 ? miles.toFixed(1) : miles.toFixed(2);
      return `${sign}${formattedMi} mi`;
    }
    const feet = Math.round(absMeters * METERS_TO_FEET);
    return `${sign}${feet} ft`;
  }

  if (absMeters >= 1000) {
    const km = absMeters / 1000;
    const formattedKm = km >= 100 ? km.toFixed(1) : km.toFixed(2);
    return `${sign}${formattedKm} km`;
  }

  if (absMeters > 0 && absMeters < 10) {
    const rounded1 = Math.round(absMeters * 10) / 10;
    return `${sign}${Number.isInteger(rounded1) ? rounded1.toFixed(0) : rounded1.toFixed(1)} m`;
  }

  return `${sign}${Math.round(absMeters)} m`;
}

/**
 * Formats elevation in meters into metric (`m`) or imperial (`ft`).
 */
export function formatElevation(
  meters: number | null | undefined,
  units: MeasurementUnits = getSettings().units
): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) {
    return '-';
  }

  if (units === 'imperial') {
    const feet = Math.round(meters * METERS_TO_FEET);
    return `${feet} ft`;
  }

  return `${Math.round(meters)} m`;
}

export function normalizeLongitude180(lng: number): number {
  if (!Number.isFinite(lng)) return 0;
  let norm = ((lng + 180) % 360 + 360) % 360 - 180;
  if (norm === -180 && lng > 0) norm = 180;
  return norm;
}

/**
 * Computes global UTM zone (1–60) including standard Norway (32V) and Svalbard (31X–37X) exceptions.
 */
export function computeGlobalUtmZone(lat: number, lng: number): number {
  const normLng = normalizeLongitude180(lng);
  let zone = Math.floor((normLng + 180) / 6) + 1;
  zone = Math.max(1, Math.min(60, zone));

  // Southwest Norway exception (56°N–64°N, 3°E–12°E -> Zone 32)
  if (lat >= 56.0 && lat < 64.0 && normLng >= 3.0 && normLng < 12.0) {
    zone = 32;
  }

  // Svalbard exceptions (72°N–84°N)
  if (lat >= 72.0 && lat < 84.0) {
    if (normLng >= 0.0 && normLng < 9.0) zone = 31;
    else if (normLng >= 9.0 && normLng < 21.0) zone = 33;
    else if (normLng >= 21.0 && normLng < 33.0) zone = 35;
    else if (normLng >= 33.0 && normLng < 42.0) zone = 37;
  }

  return zone;
}

/**
 * Formats geographic coordinates `(lat, lng)` into any of the 5 global WGS84 formats:
 * - `'dd'`: Decimal Degrees (e.g., `-7.537712, 112.880345`)
 * - `'dms'`: Degrees Minutes Seconds (e.g., `7°32'15.8" S, 112°52'49.2" E`)
 * - `'ddm'`: Degrees Decimal Minutes (e.g., `7°32.263' S, 112°52.821' E`)
 * - `'mgrs'`: MGRS / USNG (e.g., `49M FM 93142 66248`)
 * - `'utm'`: Global UTM Zones 1–60 N/S (e.g., `49M 707452 E 9166248 N`, with safe polar fallback outside -80°..84°)
 */
export function formatCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
  coordFormat: CoordinateDisplayFormat = getSettings().coordFormat
): string {
  if (
    lat === null ||
    lat === undefined ||
    lng === null ||
    lng === undefined ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return '-';
  }

  const clampedLat = Math.max(-90, Math.min(90, lat));
  const normLng = normalizeLongitude180(lng);

  if (coordFormat === 'dd') {
    return `${clampedLat.toFixed(6)}, ${normLng.toFixed(6)}`;
  }

  if (coordFormat === 'dms') {
    return `${formatAvenzaDMS(clampedLat, true)}, ${formatAvenzaDMS(normLng, false)}`;
  }

  if (coordFormat === 'ddm') {
    return `${formatDDM(clampedLat, true)}, ${formatDDM(normLng, false)}`;
  }

  if (coordFormat === 'mgrs') {
    return latLonToMgrs(clampedLat, normLng, 5);
  }

  // UTM format: valid between 80°S (-80) and 84°N (+84). Outside those bounds, return safe polar fallback.
  if (clampedLat < -80 || clampedLat > 84) {
    const poleLabel = clampedLat > 84 ? 'POLAR-N' : 'POLAR-S';
    return `${poleLabel} ${clampedLat.toFixed(5)}°, ${normLng.toFixed(5)}°`;
  }

  const zone = computeGlobalUtmZone(clampedLat, normLng);
  const isSouth = clampedLat < 0;
  const bandLetter = getUtmLatitudeBandLetter(clampedLat);
  const [easting, northing] = latLonToUtm(clampedLat, normLng, zone, isSouth, 'WGS84');

  if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
    return `${clampedLat.toFixed(5)}, ${normLng.toFixed(5)}`;
  }

  return `${zone}${bandLetter} ${Math.round(easting)} E ${Math.round(northing)} N`;
}

export interface AvenzaCoordinateFormatOption {
  format: CoordinateDisplayFormat;
  shortLabel: 'DD' | 'DMS' | 'DDM' | 'MGRS' | 'UTM';
  categoryLabel: 'Latitude, Longitude - WGS84' | 'MGRS/USNG - WGS84' | 'UTM - WGS84';
  datum: 'WGS84';
  livePreview: string;
}

/**
 * Builds the 5 Avenza-style live coordinate format options for the floating coordinate selector pop-up,
 * locked to WGS84 datum.
 */
export function buildAvenzaCoordinateSelectorOptions(
  lat: number | null | undefined,
  lng: number | null | undefined
): AvenzaCoordinateFormatOption[] {
  const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 0;
  const safeLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : 0;

  return [
    {
      format: 'dd',
      shortLabel: 'DD',
      categoryLabel: 'Latitude, Longitude - WGS84',
      datum: 'WGS84',
      livePreview: formatCoordinates(safeLat, safeLng, 'dd'),
    },
    {
      format: 'dms',
      shortLabel: 'DMS',
      categoryLabel: 'Latitude, Longitude - WGS84',
      datum: 'WGS84',
      livePreview: formatCoordinates(safeLat, safeLng, 'dms'),
    },
    {
      format: 'ddm',
      shortLabel: 'DDM',
      categoryLabel: 'Latitude, Longitude - WGS84',
      datum: 'WGS84',
      livePreview: formatCoordinates(safeLat, safeLng, 'ddm'),
    },
    {
      format: 'mgrs',
      shortLabel: 'MGRS',
      categoryLabel: 'MGRS/USNG - WGS84',
      datum: 'WGS84',
      livePreview: formatCoordinates(safeLat, safeLng, 'mgrs'),
    },
    {
      format: 'utm',
      shortLabel: 'UTM',
      categoryLabel: 'UTM - WGS84',
      datum: 'WGS84',
      livePreview: formatCoordinates(safeLat, safeLng, 'utm'),
    },
  ];
}

export interface SettingsContextValue {
  settings: LandnavSettings;
  updateSettings: (patch: Partial<LandnavSettings>) => LandnavSettings;
  resetSettings: () => LandnavSettings;
  t: (key: I18nTranslationKey | string) => string;
  formatDistance: (meters: number | null | undefined) => string;
  formatElevation: (meters: number | null | undefined) => string;
  formatCoordinates: (lat: number | null | undefined, lng: number | null | undefined) => string;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettingsState] = useState<LandnavSettings>(() => loadSettings());

  useEffect(() => {
    return subscribeSettings((updated) => {
      setSettingsState(updated);
    });
  }, []);

  const handleUpdate = useCallback((patch: Partial<LandnavSettings>) => {
    const updated = updateSettings(patch);
    setSettingsState(updated);
    return updated;
  }, []);

  const handleReset = useCallback(() => {
    const fresh = resetSettings();
    setSettingsState(fresh);
    return fresh;
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      updateSettings: handleUpdate,
      resetSettings: handleReset,
      t: (key: I18nTranslationKey | string) => translateKey(key, settings.language),
      formatDistance: (meters: number | null | undefined) => formatDistance(meters, settings.units),
      formatElevation: (meters: number | null | undefined) =>
        formatElevation(meters, settings.units),
      formatCoordinates: (lat: number | null | undefined, lng: number | null | undefined) =>
        formatCoordinates(lat, lng, settings.coordFormat),
    }),
    [settings, handleUpdate, handleReset]
  );

  return React.createElement(SettingsContext.Provider, { value }, children);
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (ctx) {
    return ctx;
  }
  const current = getSettings();
  return {
    settings: current,
    updateSettings,
    resetSettings: () => resetSettings(),
    t: (key: I18nTranslationKey | string) => translateKey(key, current.language),
    formatDistance: (meters: number | null | undefined) => formatDistance(meters, current.units),
    formatElevation: (meters: number | null | undefined) => formatElevation(meters, current.units),
    formatCoordinates: (lat: number | null | undefined, lng: number | null | undefined) =>
      formatCoordinates(lat, lng, current.coordFormat),
  };
}

export interface OfflineStorageEstimate {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  usageMb: number;
  usageText: string;
}

/**
 * Estimates current offline browser/PWA storage usage via `navigator.storage?.estimate()`.
 */
export async function estimateOfflineStorageUsage(): Promise<OfflineStorageEstimate> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.estimate === 'function'
    ) {
      const est = await navigator.storage.estimate();
      const usageBytes = typeof est.usage === 'number' && Number.isFinite(est.usage) ? est.usage : 0;
      const quotaBytes = typeof est.quota === 'number' && Number.isFinite(est.quota) ? est.quota : 0;
      const usageMb = Number((usageBytes / (1024 * 1024)).toFixed(2));
      return {
        supported: true,
        usageBytes,
        quotaBytes,
        usageMb,
        usageText: `${usageMb.toFixed(usageMb >= 10 ? 1 : 2)} MB`,
      };
    }
  } catch {
    // Graceful fallback if storage estimate API is restricted
  }

  return {
    supported: false,
    usageBytes: 0,
    quotaBytes: 0,
    usageMb: 0,
    usageText: '0.00 MB',
  };
}

export interface ClearMapAndDemCachesResult {
  clearedTileCache: boolean;
  clearedDemCache: boolean;
  clearedOfflinePackagesMetadata: boolean;
  estimateAfter: OfflineStorageEstimate;
}

/**
 * Safely clears ONLY cached basemap tiles (`landnav-map-tiles-cache-v1`, offline tile packages)
 * and AWS Terrarium DEM tiles (`landnav_terrarium_dem_cache_db_v1` / native `landnav_dem_tiles`).
 *
 * CRITICAL SAFETY GUARANTEE: NEVER deletes saved user Waypoints, Routes, Tracklogs, Polygons,
 * Custom Maps catalog, Projects, or Settings.
 */
export async function clearMapAndDemCaches(): Promise<ClearMapAndDemCachesResult> {
  let clearedTileCache = false;
  let clearedOfflinePackagesMetadata = false;

  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const deletedPrimary = await window.caches.delete(LANDNAV_TILE_CACHE_NAME);
      const keys = await window.caches.keys();
      let deletedAdditional = false;
      for (const k of keys) {
        if (k.startsWith('landnav-map-tiles-cache')) {
          const ok = await window.caches.delete(k);
          if (ok) deletedAdditional = true;
        }
      }
      clearedTileCache = deletedPrimary || deletedAdditional;
    }
  } catch {
    clearedTileCache = false;
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (window.localStorage.getItem('landnav_offline_tile_packages_v1') !== null) {
        window.localStorage.removeItem('landnav_offline_tile_packages_v1');
        clearedOfflinePackagesMetadata = true;
      }
    } else if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      if (globalThis.localStorage.getItem('landnav_offline_tile_packages_v1') !== null) {
        globalThis.localStorage.removeItem('landnav_offline_tile_packages_v1');
        clearedOfflinePackagesMetadata = true;
      }
    }
  } catch {
    clearedOfflinePackagesMetadata = false;
  }

  let clearedDemCache = false;
  try {
    const demRes = await clearTerrariumDemTileCache();
    clearedDemCache = demRes.clearedMemory || demRes.clearedIdb || demRes.clearedNative;
  } catch {
    clearedDemCache = false;
  }

  const estimateAfter = await estimateOfflineStorageUsage();
  return {
    clearedTileCache,
    clearedDemCache,
    clearedOfflinePackagesMetadata,
    estimateAfter,
  };
}

export function shouldEnableScreenWakeLock(params: {
  keepScreenOn: boolean;
  isRecordingTracklog: boolean;
  isNavigatingToTarget: boolean;
}): boolean {
  return Boolean(
    params.keepScreenOn && (params.isRecordingTracklog || params.isNavigatingToTarget)
  );
}

