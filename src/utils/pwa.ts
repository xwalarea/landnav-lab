export interface PwaManifestIconSpec {
  src: string;
  sizes: string;
  type: string;
  purpose: 'any' | 'maskable';
}

export interface PwaManifestSpec {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser';
  orientation: string;
  theme_color: string;
  background_color: string;
  categories: string[];
  icons: PwaManifestIconSpec[];
}

export const LANDNAV_APP_SHELL_CACHE_NAME = 'landnav-app-shell-v4';
export const LANDNAV_CRITICAL_ASSETS_CACHE_NAME = 'landnav-critical-assets-v3';
export const LANDNAV_TILE_CACHE_NAME = 'landnav-map-tiles-cache-v1';

export const LEAFLET_PRECACHE_ICON_PATHS = {
  iconUrl: '/assets/leaflet/marker-icon.png',
  iconRetinaUrl: '/assets/leaflet/marker-icon-2x.png',
  shadowUrl: '/assets/leaflet/marker-shadow.png',
  layersUrl: '/assets/leaflet/layers.png',
  layersRetinaUrl: '/assets/leaflet/layers-2x.png',
} as const;

export const LANDNAV_PRECACHE_CRITICAL_ASSETS: readonly string[] = [
  '/',
  '/index.html',
  '/manifest.json',
  '/Gumandar.jpg',
  '/landnav.png',
  '/Facebook_2.jpg',
  '/Facebook.png',
  '/Instagram_2.jpg',
  '/Instagram.png',
  '/Youtube_2.jpg',
  '/Youtube.png',
  '/Saweria.jpg',
  '/Saweria.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
  '/assets/aistudio/landnav.png',
  '/assets/aistudio/Gumandar.jpg',
  '/assets/aistudio/Facebook_2.jpg',
  '/assets/aistudio/Instagram_2.jpg',
  '/assets/aistudio/Youtube_2.jpg',
  '/assets/aistudio/Saweria.jpg',
  '/assets/aistudio/protractor_1600.png',
  '/assets/leaflet/layers.png',
  '/assets/leaflet/layers-2x.png',
  '/assets/leaflet/marker-icon.png',
  '/assets/leaflet/marker-icon-2x.png',
  '/assets/leaflet/marker-shadow.png',
  '/images/layers.png',
  '/images/layers-2x.png',
  '/images/marker-icon.png',
  '/images/marker-icon-2x.png',
  '/images/marker-shadow.png',
  '/pdf.worker.min.mjs',
  '/pdf.worker.min.js',
] as const;

export const LANDNAV_PWA_MANIFEST_SPEC: PwaManifestSpec = {
  id: '/',
  name: 'LANDNAV LAB - Tactical Map & Romer Scale Workstation',
  short_name: 'LANDNAV LAB',
  description:
    'LANDNAV LAB: Laboratorium navigasi darat dan aplikasi GIS taktis offline-first untuk membuka GeoPDF, GeoTIFF, KML, KMZ dengan penggaris digital, protraktor sudut peta, simulasi romer scale militer, dan pembacaan koordinat UTM serta geografis.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'any',
  theme_color: '#0f172a',
  background_color: '#020617',
  categories: ['navigation', 'utilities', 'education'],
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      src: '/landnav.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/icon.svg',
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any',
    },
  ],
};

export interface PwaValidationResult {
  valid: boolean;
  errors: string[];
}

export function validatePwaManifestSpec(manifest: Partial<PwaManifestSpec>): PwaValidationResult {
  const errors: string[] = [];

  if (!manifest.name || manifest.name.trim().length === 0) {
    errors.push('Missing manifest name');
  }
  if (!manifest.short_name || manifest.short_name.trim().length === 0) {
    errors.push('Missing manifest short_name');
  } else if (manifest.short_name.length > 12) {
    errors.push(`short_name "${manifest.short_name}" exceeds 12 characters`);
  }
  if (!manifest.theme_color || !/^#[0-9a-fA-F]{6}$/.test(manifest.theme_color)) {
    errors.push('Invalid or missing theme_color');
  }
  if (!manifest.background_color || !/^#[0-9a-fA-F]{6}$/.test(manifest.background_color)) {
    errors.push('Invalid or missing background_color');
  }
  if (manifest.display !== 'standalone' && manifest.display !== 'fullscreen') {
    errors.push('Manifest display must be standalone or fullscreen');
  }
  if (!manifest.start_url) {
    errors.push('Missing start_url');
  }
  if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
    errors.push('Manifest icons array is empty');
  } else {
    const has192 = manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any');
    const has512 = manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any');
    const hasMaskable = manifest.icons.some((i) => i.purpose === 'maskable');
    const hasCombinedAnyMaskable = manifest.icons.some((i) =>
      String(i.purpose).includes('any maskable')
    );

    if (!has192) errors.push('Missing 192x192 icon with purpose "any"');
    if (!has512) errors.push('Missing 512x512 icon with purpose "any"');
    if (!hasMaskable) errors.push('Missing maskable icon with purpose "maskable"');
    if (hasCombinedAnyMaskable) {
      errors.push('Do not combine "any maskable" on a single icon entry');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Pre-warms Cache Storage with all loaded same-origin scripts, stylesheets, HTML app shell,
 * and critical local assets so that even the very first session works immediately offline.
 */
export async function warmOfflineAppShellCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;

  try {
    const origin = window.location.origin;
    const shellCache = await window.caches.open(LANDNAV_APP_SHELL_CACHE_NAME);
    const assetsCache = await window.caches.open(LANDNAV_CRITICAL_ASSETS_CACHE_NAME);

    // 1. Collect all currently loaded same-origin resources from Performance API + DOM
    const resourceUrls = new Set<string>([
      '/',
      '/index.html',
      '/manifest.json',
    ]);
    if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      for (const entry of entries) {
        if (entry.name && entry.name.startsWith(origin)) {
          const rel = entry.name.slice(origin.length) || '/';
          if (
            !rel.startsWith('/node_modules/.vite/') &&
            !rel.startsWith('/@vite/') &&
            !rel.startsWith('/@react-refresh') &&
            !rel.startsWith('/@id/') &&
            !rel.startsWith('/@fs/')
          ) {
            resourceUrls.add(rel);
          }
        }
      }
    }

    document.querySelectorAll('script[src], link[rel="stylesheet"][href]').forEach((el) => {
      const rawUrl = el.getAttribute('src') || el.getAttribute('href');
      if (rawUrl && (rawUrl.startsWith('/') || rawUrl.startsWith(origin))) {
        resourceUrls.add(rawUrl.startsWith(origin) ? rawUrl.slice(origin.length) : rawUrl);
      }
    });

    // Cache app shell HTML, JS, CSS bundles & modules first
    await Promise.allSettled(
      Array.from(resourceUrls).map(async (url) => {
        const existing = await shellCache.match(url);
        if (!existing || !existing.ok) {
          if (existing && !existing.ok) {
            await shellCache.delete(url).catch(() => {});
          }
          const resp = await fetch(url);
          if (resp && resp.ok && resp.status >= 200 && resp.status < 300 && resp.type !== 'opaque') {
            await shellCache.put(url, resp);
          }
        }
      })
    );

    // 2. Precache critical local assets (Gumandar.jpg, social icons, Leaflet UI images, logos)
    await Promise.allSettled(
      LANDNAV_PRECACHE_CRITICAL_ASSETS.map(async (assetPath) => {
        const existing = await assetsCache.match(assetPath);
        if (!existing || !existing.ok) {
          if (existing && !existing.ok) {
            await assetsCache.delete(assetPath).catch(() => {});
          }
          const resp = await fetch(assetPath);
          if (resp && resp.ok && resp.status >= 200 && resp.status < 300 && resp.type !== 'opaque') {
            await assetsCache.put(assetPath, resp);
          }
        }
      })
    );

    (window as unknown as { __LANDNAV_PWA_CACHE_READY__?: boolean }).__LANDNAV_PWA_CACHE_READY__ =
      true;
  } catch (_err) {
    // Ignore cache warming errors in restricted contexts
  }
}

export const LANDNAV_PDF_WORKER_SYNC_KEY = 'landnav_pdf_worker_sync_version';
export const LANDNAV_PDF_WORKER_SYNC_VERSION = 'pdfjs-worker-sync-6.4.299-r2';

/**
 * Forcefully unregisters all active Service Workers (`navigator.serviceWorker.getRegistrations()`)
 * and clears all browser Cache Storage buckets (`caches.keys()`) so the browser is forced to fetch
 * the aligned local PDF.js worker version.
 */
export async function forceUnregisterServiceWorkersAndClearCaches(): Promise<{
  unregisteredCount: number;
  clearedCachesCount: number;
}> {
  let unregisteredCount = 0;
  let clearedCachesCount = 0;

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        const ok = await reg.unregister();
        if (ok) unregisteredCount++;
      }
    } catch (_err) {
      // Ignore in restricted iframe contexts
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
    try {
      const keys = await window.caches.keys();
      for (const key of keys) {
        const deleted = await window.caches.delete(key);
        if (deleted) clearedCachesCount++;
      }
    } catch (_err) {
      // Ignore in restricted contexts
    }
  }

  return { unregisteredCount, clearedCachesCount };
}

/**
 * Runs on application startup to automatically unregister any stale Service Worker
 * and purge outdated Cache Storage entries (`caches.keys()`) once per worker sync version,
 * ensuring the browser fetches the aligned `pdfjs-dist` worker.
 */
export async function ensurePdfWorkerCacheSyncedOnLoad(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const currentSync = window.localStorage?.getItem(LANDNAV_PDF_WORKER_SYNC_KEY);
    if (currentSync === LANDNAV_PDF_WORKER_SYNC_VERSION) {
      return false;
    }
    await forceUnregisterServiceWorkersAndClearCaches();
    window.localStorage?.setItem(LANDNAV_PDF_WORKER_SYNC_KEY, LANDNAV_PDF_WORKER_SYNC_VERSION);
    return true;
  } catch (_err) {
    return false;
  }
}


