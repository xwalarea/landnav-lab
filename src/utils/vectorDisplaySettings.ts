export const VECTOR_DISPLAY_STORAGE_KEY = 'landnav_vector_display_settings_v1';

export interface VectorDisplaySettings {
  showAreaPolygon: boolean;
  showLine: boolean;
  showPointLabels: boolean;
}

const DEFAULT_VECTOR_DISPLAY_SETTINGS: VectorDisplaySettings = {
  showAreaPolygon: true,
  showLine: true,
  showPointLabels: true,
};

let inMemoryVectorDisplayFallback: VectorDisplaySettings | null = null;
const vectorDisplayListeners = new Set<(settings: VectorDisplaySettings) => void>();

export function createDefaultVectorDisplaySettings(): VectorDisplaySettings {
  return { ...DEFAULT_VECTOR_DISPLAY_SETTINGS };
}

export function sanitizeVectorDisplaySettings(
  raw: Partial<VectorDisplaySettings> | null | undefined
): VectorDisplaySettings {
  const defaults = createDefaultVectorDisplaySettings();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  return {
    showAreaPolygon:
      typeof raw.showAreaPolygon === 'boolean'
        ? raw.showAreaPolygon
        : defaults.showAreaPolygon,
    showLine:
      typeof raw.showLine === 'boolean' ? raw.showLine : defaults.showLine,
    showPointLabels:
      typeof raw.showPointLabels === 'boolean'
        ? raw.showPointLabels
        : defaults.showPointLabels,
  };
}

function readRawVectorDisplayStorage(key: string): string | null {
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

function writeRawVectorDisplayStorage(key: string, value: string): void {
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

export function loadVectorDisplaySettings(): VectorDisplaySettings {
  const rawJson = readRawVectorDisplayStorage(VECTOR_DISPLAY_STORAGE_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<VectorDisplaySettings>;
      const clean = sanitizeVectorDisplaySettings(parsed);
      inMemoryVectorDisplayFallback = clean;
      return clean;
    } catch {
      // Fall through to memory/defaults
    }
  }
  if (inMemoryVectorDisplayFallback) {
    return { ...inMemoryVectorDisplayFallback };
  }
  const initial = createDefaultVectorDisplaySettings();
  inMemoryVectorDisplayFallback = initial;
  return { ...initial };
}

export function saveVectorDisplaySettings(
  next: VectorDisplaySettings
): VectorDisplaySettings {
  const clean = sanitizeVectorDisplaySettings(next);
  inMemoryVectorDisplayFallback = clean;
  writeRawVectorDisplayStorage(VECTOR_DISPLAY_STORAGE_KEY, JSON.stringify(clean));
  vectorDisplayListeners.forEach((listener) => {
    try {
      listener(clean);
    } catch {
      // Ignore listener errors
    }
  });
  return { ...clean };
}

export function updateVectorDisplaySettings(
  patch: Partial<VectorDisplaySettings>
): VectorDisplaySettings {
  const current = loadVectorDisplaySettings();
  return saveVectorDisplaySettings({
    ...current,
    ...patch,
  });
}

export function resetVectorDisplaySettings(): VectorDisplaySettings {
  return saveVectorDisplaySettings(createDefaultVectorDisplaySettings());
}

export function subscribeVectorDisplaySettings(
  listener: (settings: VectorDisplaySettings) => void
): () => void {
  vectorDisplayListeners.add(listener);
  return () => {
    vectorDisplayListeners.delete(listener);
  };
}
