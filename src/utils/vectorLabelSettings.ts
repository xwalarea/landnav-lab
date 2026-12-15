export const VECTOR_LABEL_STORAGE_KEY = 'landnav_vector_label_settings_v1';

export interface VectorLabelVisibilitySettings {
  point: boolean;
  line: boolean;
  polygon: boolean;
}

const DEFAULT_VECTOR_LABEL_SETTINGS: VectorLabelVisibilitySettings = {
  point: true,
  line: false,
  polygon: false,
};

let inMemoryVectorLabelFallback: VectorLabelVisibilitySettings | null = null;
const vectorLabelListeners = new Set<
  (settings: VectorLabelVisibilitySettings) => void
>();

export function createDefaultVectorLabelVisibilitySettings(): VectorLabelVisibilitySettings {
  return { ...DEFAULT_VECTOR_LABEL_SETTINGS };
}

export function sanitizeVectorLabelVisibilitySettings(
  raw: Partial<VectorLabelVisibilitySettings> | null | undefined
): VectorLabelVisibilitySettings {
  const defaults = createDefaultVectorLabelVisibilitySettings();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  return {
    point: typeof raw.point === 'boolean' ? raw.point : defaults.point,
    line: typeof raw.line === 'boolean' ? raw.line : defaults.line,
    polygon: typeof raw.polygon === 'boolean' ? raw.polygon : defaults.polygon,
  };
}

function readRawVectorLabelStorage(key: string): string | null {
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

function writeRawVectorLabelStorage(key: string, value: string): void {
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

export function loadVectorLabelVisibilitySettings(): VectorLabelVisibilitySettings {
  const rawJson = readRawVectorLabelStorage(VECTOR_LABEL_STORAGE_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<VectorLabelVisibilitySettings>;
      const clean = sanitizeVectorLabelVisibilitySettings(parsed);
      inMemoryVectorLabelFallback = clean;
      return clean;
    } catch {
      // Fall through to memory/defaults
    }
  }
  if (inMemoryVectorLabelFallback) {
    return { ...inMemoryVectorLabelFallback };
  }
  const initial = createDefaultVectorLabelVisibilitySettings();
  inMemoryVectorLabelFallback = initial;
  return { ...initial };
}

export function saveVectorLabelVisibilitySettings(
  next: VectorLabelVisibilitySettings
): VectorLabelVisibilitySettings {
  const clean = sanitizeVectorLabelVisibilitySettings(next);
  inMemoryVectorLabelFallback = clean;
  writeRawVectorLabelStorage(VECTOR_LABEL_STORAGE_KEY, JSON.stringify(clean));
  vectorLabelListeners.forEach((listener) => {
    try {
      listener(clean);
    } catch {
      // Ignore listener errors
    }
  });
  return { ...clean };
}

export function updateVectorLabelVisibilitySettings(
  patch: Partial<VectorLabelVisibilitySettings>
): VectorLabelVisibilitySettings {
  const current = loadVectorLabelVisibilitySettings();
  return saveVectorLabelVisibilitySettings({
    ...current,
    ...patch,
  });
}

export function resetVectorLabelVisibilitySettings(): VectorLabelVisibilitySettings {
  return saveVectorLabelVisibilitySettings(createDefaultVectorLabelVisibilitySettings());
}

export function subscribeVectorLabelVisibilitySettings(
  listener: (settings: VectorLabelVisibilitySettings) => void
): () => void {
  vectorLabelListeners.add(listener);
  return () => {
    vectorLabelListeners.delete(listener);
  };
}
