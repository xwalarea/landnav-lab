export type AppLanguage = 'id' | 'en';

export type I18nTranslationKey =
  | 'settings'
  | 'language'
  | 'units'
  | 'coordinateFormat'
  | 'keepScreenOn'
  | 'storageAndCache'
  | 'about'
  | 'data'
  | 'layerManager'
  | 'createRoute'
  | 'elevationProfile'
  | 'direct'
  | 'safePath'
  | 'snapToTrail'
  | 'snapToRoad'
  | 'straightLine'
  | 'cancel'
  | 'save'
  | 'northReference'
  | 'trueNorth'
  | 'magneticNorth'
  | 'metric'
  | 'imperial'
  | 'indonesian'
  | 'english'
  | 'utm'
  | 'dms'
  | 'ddm'
  | 'mgrs'
  | 'decimalDegrees'
  | 'copyCoordinates'
  | 'copied'
  | 'close'
  | 'reset'
  | 'openMap'
  | 'fieldSafetyDisclaimer'
  | 'tracklogRecordingInterval'
  | 'tracklogRecordingHelper'
  | 'recordingProfileWalking'
  | 'recordingProfileCycling'
  | 'recordingProfileDriving'
  | 'recordingProfileUltraSaver'
  | 'backToMap';

export type I18nDictionary = Record<I18nTranslationKey, string>;

export const I18N_DICTIONARIES: Record<AppLanguage, I18nDictionary> = {
  id: {
    settings: 'Pengaturan',
    language: 'Bahasa',
    units: 'Satuan',
    coordinateFormat: 'Format Koordinat',
    keepScreenOn: 'Layar Tetap Menyala',
    storageAndCache: 'Penyimpanan & Cache',
    about: 'Tentang',
    data: 'Data',
    layerManager: 'Layer Manager',
    createRoute: 'Buat Rute',
    elevationProfile: 'Profil Elevasi',
    direct: 'Langsung',
    safePath: 'Jalur Aman',
    snapToTrail: 'Ikuti Jalur Setapak',
    snapToRoad: 'Ikuti Jalan Raya',
    straightLine: 'Garis Lurus',
    cancel: 'Batal',
    save: 'Simpan',
    northReference: 'Referensi Utara',
    trueNorth: 'Utara Sebenarnya (True North)',
    magneticNorth: 'Utara Magnetik (Magnetic North)',
    metric: 'Metrik (m, km)',
    imperial: 'Imperial (ft, mi)',
    indonesian: 'Bahasa Indonesia',
    english: 'English',
    utm: 'UTM (Universal Transverse Mercator)',
    dms: 'DMS (Derajat Menit Detik)',
    ddm: 'DDM (Derajat Menit Desimal)',
    mgrs: 'MGRS / USNG',
    decimalDegrees: 'DD (Derajat Desimal)',
    copyCoordinates: 'Salin koordinat',
    copied: 'Tersalin',
    close: 'Tutup',
    reset: 'Atur Ulang',
    openMap: 'Buka Peta',
    fieldSafetyDisclaimer:
      'Gunakan bersama peta fisik dan kompas manual sebagai redundansi keselamatan di lapangan.',
    tracklogRecordingInterval: 'Interval Perekaman Tracklog',
    tracklogRecordingHelper:
      'Interval lebih lambat menghemat baterai dan mengurangi drift GPS saat berhenti.',
    recordingProfileWalking: '🥾 Jalan Kaki (5s / 10m)',
    recordingProfileCycling: '🚲 Sepeda (3s / 15m)',
    recordingProfileDriving: '🏍️ Kendaraan (1s / 25m)',
    recordingProfileUltraSaver: '🔋 Hemat Ekstrem (15s / 30m)',
    backToMap: '← Kembali ke Peta',
  },
  en: {
    settings: 'Settings',
    language: 'Language',
    units: 'Units',
    coordinateFormat: 'Coordinate Format',
    keepScreenOn: 'Keep Screen On',
    storageAndCache: 'Storage & Cache',
    about: 'About',
    data: 'Data',
    layerManager: 'Layer Manager',
    createRoute: 'Create Route',
    elevationProfile: 'Elevation Profile',
    direct: 'Direct',
    safePath: 'Safe Path',
    snapToTrail: 'Snap to Trail',
    snapToRoad: 'Snap to Road',
    straightLine: 'Straight Line',
    cancel: 'Cancel',
    save: 'Save',
    northReference: 'North Reference',
    trueNorth: 'True North',
    magneticNorth: 'Magnetic North',
    metric: 'Metric (m, km)',
    imperial: 'Imperial (ft, mi)',
    indonesian: 'Bahasa Indonesia',
    english: 'English',
    utm: 'UTM (Universal Transverse Mercator)',
    dms: 'DMS (Degrees Minutes Seconds)',
    ddm: 'DDM (Degrees Decimal Minutes)',
    mgrs: 'MGRS / USNG',
    decimalDegrees: 'DD (Decimal Degrees)',
    copyCoordinates: 'Copy coordinates',
    copied: 'Copied',
    close: 'Close',
    reset: 'Reset',
    openMap: 'Open Map',
    fieldSafetyDisclaimer:
      'Always carry a physical topographic map and manual compass as backup in the field.',
    tracklogRecordingInterval: 'Tracklog Recording Interval',
    tracklogRecordingHelper:
      'Slower intervals reduce battery drain and GPS drift during stops.',
    recordingProfileWalking: '🥾 Walking (5s / 10m)',
    recordingProfileCycling: '🚲 Cycling (3s / 15m)',
    recordingProfileDriving: '🏍️ Driving (1s / 25m)',
    recordingProfileUltraSaver: '🔋 Ultra Saver (15s / 30m)',
    backToMap: '← Back to Map',
  },
};

const ALIAS_KEY_MAP: Record<string, I18nTranslationKey> = {
  Settings: 'settings',
  settings: 'settings',
  Language: 'language',
  language: 'language',
  Units: 'units',
  units: 'units',
  'Coordinate Format': 'coordinateFormat',
  coordinateFormat: 'coordinateFormat',
  coordFormat: 'coordinateFormat',
  coordinate_format: 'coordinateFormat',
  'Keep Screen On': 'keepScreenOn',
  keepScreenOn: 'keepScreenOn',
  keep_screen_on: 'keepScreenOn',
  'Storage & Cache': 'storageAndCache',
  storageAndCache: 'storageAndCache',
  storage_and_cache: 'storageAndCache',
  storageCache: 'storageAndCache',
  About: 'about',
  about: 'about',
  Data: 'data',
  data: 'data',
  'Layer Manager': 'layerManager',
  layerManager: 'layerManager',
  layer_manager: 'layerManager',
  'Create Route': 'createRoute',
  createRoute: 'createRoute',
  create_route: 'createRoute',
  'Elevation Profile': 'elevationProfile',
  elevationProfile: 'elevationProfile',
  elevation_profile: 'elevationProfile',
  Direct: 'direct',
  direct: 'direct',
  'Safe Path': 'safePath',
  safePath: 'safePath',
  safe_path: 'safePath',
  'Snap to Trail': 'snapToTrail',
  snapToTrail: 'snapToTrail',
  snap_to_trail: 'snapToTrail',
  'Snap to Road': 'snapToRoad',
  snapToRoad: 'snapToRoad',
  snap_to_road: 'snapToRoad',
  'Straight Line': 'straightLine',
  straightLine: 'straightLine',
  straight_line: 'straightLine',
  Cancel: 'cancel',
  cancel: 'cancel',
  Save: 'save',
  save: 'save',
  'North Reference': 'northReference',
  northReference: 'northReference',
  north_reference: 'northReference',
  'True North': 'trueNorth',
  trueNorth: 'trueNorth',
  'Magnetic North': 'magneticNorth',
  magneticNorth: 'magneticNorth',
  Metric: 'metric',
  metric: 'metric',
  Imperial: 'imperial',
  imperial: 'imperial',
  'Copy coordinates': 'copyCoordinates',
  copyCoordinates: 'copyCoordinates',
  copy_coordinates: 'copyCoordinates',
  Copied: 'copied',
  copied: 'copied',
  Close: 'close',
  close: 'close',
  Reset: 'reset',
  reset: 'reset',
  'Open Map': 'openMap',
  openMap: 'openMap',
  open_map: 'openMap',
  'Field Safety Disclaimer': 'fieldSafetyDisclaimer',
  fieldSafetyDisclaimer: 'fieldSafetyDisclaimer',
  field_safety_disclaimer: 'fieldSafetyDisclaimer',
  'Tracklog Recording Interval': 'tracklogRecordingInterval',
  tracklogRecordingInterval: 'tracklogRecordingInterval',
  tracklog_recording_interval: 'tracklogRecordingInterval',
  tracklogRecordingHelper: 'tracklogRecordingHelper',
  recordingProfileWalking: 'recordingProfileWalking',
  recordingProfileCycling: 'recordingProfileCycling',
  recordingProfileDriving: 'recordingProfileDriving',
  recordingProfileUltraSaver: 'recordingProfileUltraSaver',
  backToMap: 'backToMap',
  back_to_map: 'backToMap',
  'Back to Map': 'backToMap',
  '← Back to Map': 'backToMap',
  'Kembali ke Peta': 'backToMap',
  '← Kembali ke Peta': 'backToMap',
};

let activeI18nLanguage: AppLanguage = 'id';

export function detectDefaultBrowserLanguage(navLanguage?: string): AppLanguage {
  const candidate =
    typeof navLanguage === 'string'
      ? navLanguage
      : typeof navigator !== 'undefined' && typeof navigator.language === 'string'
      ? navigator.language
      : 'en';
  return candidate.toLowerCase().startsWith('id') ? 'id' : 'en';
}

export function getActiveI18nLanguage(): AppLanguage {
  return activeI18nLanguage;
}

export function setActiveI18nLanguage(lang: AppLanguage): void {
  activeI18nLanguage = lang === 'en' ? 'en' : 'id';
}

export function resolveI18nKey(rawKey: string): I18nTranslationKey | null {
  if (!rawKey) return null;
  if (rawKey in ALIAS_KEY_MAP) {
    return ALIAS_KEY_MAP[rawKey];
  }
  const trimmed = rawKey.trim();
  if (trimmed in ALIAS_KEY_MAP) {
    return ALIAS_KEY_MAP[trimmed];
  }
  if (trimmed in I18N_DICTIONARIES.en) {
    return trimmed as I18nTranslationKey;
  }
  return null;
}

/**
 * Lightweight bilingual translation helper `t(key, lang?)`.
 * Accepts canonical camelCase keys (`'createRoute'`, `'layerManager'`, etc.),
 * snake_case keys (`'create_route'`), or exact English UI labels (`'Create Route'`, `'Storage & Cache'`).
 */
export function t(key: I18nTranslationKey | string, lang?: AppLanguage): string {
  const targetLang: AppLanguage = lang ? (lang === 'en' ? 'en' : 'id') : activeI18nLanguage;
  const resolved = resolveI18nKey(String(key));
  if (!resolved) {
    return String(key);
  }
  return I18N_DICTIONARIES[targetLang][resolved] ?? I18N_DICTIONARIES.en[resolved] ?? String(key);
}
