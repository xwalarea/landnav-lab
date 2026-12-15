export const COMPASS_CALIBRATION_STORAGE_KEY = 'landnav_compass_calibration_v1';

export type CompassSensorStatus =
  | 'checking'
  | 'active'
  | 'needs_calibration'
  | 'permission_required'
  | 'unavailable';

export interface CompassCalibrationState {
  offsetDeg: number;
  lastCalibratedAt: string | null;
}

export interface ResolvedCompassReading {
  rawHeadingDeg: number;
  isAbsolute: boolean;
  accuracyDeg: number | null;
}

export interface CompassOrientationEventLike {
  type?: string;
  alpha?: number | null;
  beta?: number | null;
  gamma?: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

let inMemoryCompassCalibrationFallback: CompassCalibrationState | null = null;
const compassCalibrationListeners = new Set<(state: CompassCalibrationState) => void>();

export function clampCompassOffsetDeg(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-180, Math.min(180, Math.round(value)));
}

export function normalizeHeadingDeg(headingDeg: number): number {
  if (!Number.isFinite(headingDeg)) return 0;
  const norm = ((headingDeg % 360) + 360) % 360;
  return norm >= 360 ? 0 : norm;
}

export function applyCompassOffsetDeg(
  rawHeadingDeg: number | null | undefined,
  offsetDeg: number
): number | null {
  if (typeof rawHeadingDeg !== 'number' || !Number.isFinite(rawHeadingDeg)) {
    return null;
  }
  const safeOffset = clampCompassOffsetDeg(offsetDeg);
  return normalizeHeadingDeg(rawHeadingDeg + safeOffset);
}

export function formatSignedCompassOffset(offsetDeg: number): string {
  const clamped = clampCompassOffsetDeg(offsetDeg);
  if (clamped > 0) return `+${clamped}°`;
  return `${clamped}°`;
}

export function formatCardinalDirection(
  headingDeg: number | null | undefined,
  lang: 'id' | 'en' = 'en'
): string {
  if (typeof headingDeg !== 'number' || !Number.isFinite(headingDeg)) {
    return '--';
  }
  const norm = normalizeHeadingDeg(headingDeg);
  const dirsEn = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
  const dirsId = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'] as const;
  const idx = Math.round(norm / 45) % 8;
  return lang === 'id' ? dirsId[idx] : dirsEn[idx];
}

export function resolveCompassReadingFromEvent(
  event: CompassOrientationEventLike | null | undefined
): ResolvedCompassReading | null {
  if (!event || typeof event !== 'object') {
    return null;
  }

  if (
    typeof event.webkitCompassHeading === 'number' &&
    Number.isFinite(event.webkitCompassHeading)
  ) {
    const accuracyDeg =
      typeof event.webkitCompassAccuracy === 'number' &&
      Number.isFinite(event.webkitCompassAccuracy)
        ? event.webkitCompassAccuracy
        : null;
    return {
      rawHeadingDeg: normalizeHeadingDeg(event.webkitCompassHeading),
      isAbsolute: true,
      accuracyDeg,
    };
  }

  if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
    const isAbsolute =
      event.type === 'deviceorientationabsolute' || event.absolute === true;
    return {
      rawHeadingDeg: normalizeHeadingDeg(360 - event.alpha),
      isAbsolute,
      accuracyDeg: null,
    };
  }

  return null;
}

export function evaluateCompassSensorStatus(
  reading: ResolvedCompassReading | null
): Exclude<CompassSensorStatus, 'checking' | 'permission_required' | 'unavailable'> {
  if (!reading) {
    return 'needs_calibration';
  }
  if (
    reading.accuracyDeg !== null &&
    (reading.accuracyDeg < 0 || reading.accuracyDeg > 25)
  ) {
    return 'needs_calibration';
  }
  if (!reading.isAbsolute) {
    return 'needs_calibration';
  }
  return 'active';
}

function readRawCompassStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted WebViews
  }
  return null;
}

function writeRawCompassStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      globalThis.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function sanitizeCompassCalibrationState(
  raw: Partial<CompassCalibrationState> | null | undefined
): CompassCalibrationState {
  if (!raw || typeof raw !== 'object') {
    return { offsetDeg: 0, lastCalibratedAt: null };
  }
  const offsetDeg =
    typeof raw.offsetDeg === 'number' ? clampCompassOffsetDeg(raw.offsetDeg) : 0;
  const lastCalibratedAt =
    typeof raw.lastCalibratedAt === 'string' && raw.lastCalibratedAt.trim().length > 0
      ? raw.lastCalibratedAt
      : null;
  return { offsetDeg, lastCalibratedAt };
}

export function loadCompassCalibrationState(): CompassCalibrationState {
  const rawJson = readRawCompassStorage(COMPASS_CALIBRATION_STORAGE_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<CompassCalibrationState>;
      const clean = sanitizeCompassCalibrationState(parsed);
      inMemoryCompassCalibrationFallback = clean;
      return clean;
    } catch {
      // Fall back to default state
    }
  }
  if (inMemoryCompassCalibrationFallback) {
    return inMemoryCompassCalibrationFallback;
  }
  const initial: CompassCalibrationState = {
    offsetDeg: 0,
    lastCalibratedAt: null,
  };
  inMemoryCompassCalibrationFallback = initial;
  return initial;
}

function saveCompassCalibrationState(
  next: CompassCalibrationState
): CompassCalibrationState {
  const clean = sanitizeCompassCalibrationState(next);
  inMemoryCompassCalibrationFallback = clean;
  writeRawCompassStorage(COMPASS_CALIBRATION_STORAGE_KEY, JSON.stringify(clean));
  compassCalibrationListeners.forEach((listener) => {
    try {
      listener(clean);
    } catch {
      // Ignore listener errors
    }
  });
  return clean;
}

export function saveCompassOffsetDeg(offsetDeg: number): CompassCalibrationState {
  const current = loadCompassCalibrationState();
  return saveCompassCalibrationState({
    ...current,
    offsetDeg: clampCompassOffsetDeg(offsetDeg),
  });
}

export function markCompassCalibratedNow(): CompassCalibrationState {
  const current = loadCompassCalibrationState();
  return saveCompassCalibrationState({
    ...current,
    lastCalibratedAt: new Date().toISOString(),
  });
}

export function resetCompassCalibrationState(): CompassCalibrationState {
  return saveCompassCalibrationState({
    offsetDeg: 0,
    lastCalibratedAt: null,
  });
}

export function resetCompassOffsetOnly(): CompassCalibrationState {
  const current = loadCompassCalibrationState();
  return saveCompassCalibrationState({
    ...current,
    offsetDeg: 0,
  });
}

export function subscribeCompassCalibration(
  listener: (state: CompassCalibrationState) => void
): () => void {
  compassCalibrationListeners.add(listener);
  return () => {
    compassCalibrationListeners.delete(listener);
  };
}

export function isDeviceOrientationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'DeviceOrientationEvent' in window ||
    'ondeviceorientation' in window ||
    'ondeviceorientationabsolute' in window
  );
}

export function requiresIosOrientationPermission(): boolean {
  if (typeof window === 'undefined') return false;
  const doe = (
    window as unknown as {
      DeviceOrientationEvent?: {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
    }
  ).DeviceOrientationEvent;
  return Boolean(doe && typeof doe.requestPermission === 'function');
}

export async function requestCompassSensorPermission(): Promise<
  'granted' | 'denied' | 'unsupported'
> {
  if (typeof window === 'undefined') return 'unsupported';
  const doe = (
    window as unknown as {
      DeviceOrientationEvent?: {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
    }
  ).DeviceOrientationEvent;
  if (!doe || typeof doe.requestPermission !== 'function') {
    return isDeviceOrientationSupported() ? 'granted' : 'unsupported';
  }
  try {
    const res = await doe.requestPermission();
    return res === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
