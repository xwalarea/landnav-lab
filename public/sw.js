// Offline-First Service Worker for LANDNAV LAB (App Shell, Static Bundles, Critical Assets & Map Tiles)
const TILE_CACHE_NAME = 'landnav-map-tiles-cache-v1';
const APP_SHELL_CACHE_NAME = 'landnav-app-shell-v4';
const ASSETS_CACHE_NAME = 'landnav-critical-assets-v3';

// Strict response guard: only cache valid 2xx non-opaque, non-error, non-206 responses
function isValidCacheableResponse(response) {
  return Boolean(
    response &&
      response.ok &&
      response.status >= 200 &&
      response.status < 300 &&
      response.status !== 206 &&
      response.type !== 'error' &&
      response.type !== 'opaque'
  );
}

// Critical local assets precached on install so the app shell & UI work 100% offline
const PRECACHE_CRITICAL_ASSETS = [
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
];

// Matches OpenTopoMap and Esri World Imagery raster tiles
function isMapTileRequest(urlStr) {
  return (
    urlStr.includes('.tile.opentopomap.org/') ||
    urlStr.includes('server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/')
  );
}

// Matches critical local static image/icon/manifest/worker assets
function isCriticalLocalAsset(pathname) {
  return (
    PRECACHE_CRITICAL_ASSETS.includes(pathname) ||
    /\.(png|jpg|jpeg|svg|webp|ico|woff|woff2|ttf|mjs|wasm)$/i.test(pathname) ||
    pathname.startsWith('/assets/leaflet/') ||
    pathname.startsWith('/images/') ||
    pathname.includes('pdf.worker')
  );
}

// Matches same-origin HTML, CSS, JS/TSX bundles and Vite modules
function isAppShellCodeOrBundle(urlObj, req) {
  const pathname = urlObj.pathname;
  return (
    req.destination === 'script' ||
    req.destination === 'style' ||
    req.destination === 'worker' ||
    /\.(js|mjs|css|ts|tsx|json)$/i.test(pathname) ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/@vite/') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.startsWith('/assets/')
  );
}

async function getVerifiedCachedMatch(cache, requestOrUrl, matchOptions) {
  const cached = await cache.match(requestOrUrl, matchOptions);
  if (!cached) return null;
  if (isValidCacheableResponse(cached)) {
    return cached;
  }
  await cache.delete(requestOrUrl, matchOptions).catch(() => {});
  return null;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    Promise.all([
      caches.open(APP_SHELL_CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          ['/', '/index.html', '/manifest.json'].map(async (shellUrl) => {
            try {
              const resp = await fetch(shellUrl, { cache: 'reload' });
              if (isValidCacheableResponse(resp)) {
                await cache.put(shellUrl, resp);
              }
            } catch (_e) {
              // Ignore individual app shell failure during install
            }
          })
        );
      }),
      caches.open(ASSETS_CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          PRECACHE_CRITICAL_ASSETS.map(async (assetUrl) => {
            try {
              const resp = await fetch(assetUrl, { cache: 'reload' });
              if (isValidCacheableResponse(resp)) {
                await cache.put(assetUrl, resp);
              }
            } catch (_e) {
              // Ignore individual asset failure during install
            }
          })
        );
      }),
    ])
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keepCaches = new Set([TILE_CACHE_NAME, APP_SHELL_CACHE_NAME, ASSETS_CACHE_NAME]);
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (
            key.startsWith('landnav-') &&
            !keepCaches.has(key) &&
            !key.startsWith('workbox-precache')
          ) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
      // Purge any legacy error/opaque responses inside the shared tile cache
      try {
        const tileCache = await caches.open(TILE_CACHE_NAME);
        const cachedTileReqs = await tileCache.keys();
        await Promise.all(
          cachedTileReqs.map(async (req) => {
            const resp = await tileCache.match(req);
            if (!isValidCacheableResponse(resp)) {
              await tileCache.delete(req);
            }
          })
        );
      } catch (_e) {
        // Ignore tile cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'WARM_APP_SHELL' && Array.isArray(event.data.urls)) {
    const urls = event.data.urls;
    event.waitUntil(
      caches.open(APP_SHELL_CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          urls.map(async (u) => {
            try {
              const existing = await getVerifiedCachedMatch(cache, u);
              if (!existing) {
                const resp = await fetch(u);
                if (isValidCacheableResponse(resp)) {
                  await cache.put(u, resp);
                }
              }
            } catch (_e) {
              // Ignore offline warm errors
            }
          })
        );
      })
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const urlObj = new URL(req.url);

  // Never intercept AI Studio internal control plane, preview iframe bridge scripts,
  // or Vite dev server module/pre-bundled dependency URLs (whose ?v= hashes must stay synchronized)
  if (
    urlObj.pathname.startsWith('/_aistudio') ||
    urlObj.pathname.startsWith('/__aistudio') ||
    urlObj.pathname.startsWith('/node_modules/.vite/') ||
    urlObj.pathname.startsWith('/@vite/') ||
    urlObj.pathname.startsWith('/@react-refresh') ||
    urlObj.pathname.startsWith('/@id/') ||
    urlObj.pathname.startsWith('/@fs/')
  ) {
    return;
  }

  // 1. Cache-First strategy for all map tile requests (with cross-subdomain matching for OpenTopoMap)
  if (isMapTileRequest(req.url)) {
    event.respondWith(
      caches.open(TILE_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await getVerifiedCachedMatch(cache, req, { ignoreVary: true });
        if (cachedResponse) {
          return cachedResponse;
        }
        const otmMatch = req.url.match(/^https:\/\/[abc]\.tile\.opentopomap\.org\/(.+)$/);
        if (otmMatch) {
          for (const sub of ['a', 'b', 'c']) {
            const altCached = await getVerifiedCachedMatch(
              cache,
              `https://${sub}.tile.opentopomap.org/${otmMatch[1]}`,
              { ignoreVary: true }
            );
            if (altCached) return altCached;
          }
        }
        try {
          const networkResponse = await fetch(req);
          if (isValidCacheableResponse(networkResponse)) {
            cache.put(req, networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch (err) {
          const fallbackCached = await getVerifiedCachedMatch(cache, req.url);
          if (fallbackCached) return fallbackCached;
          throw err;
        }
      })
    );
    return;
  }

  // 2. Cache-First for Google Fonts (strictly cache only response && response.ok)
  if (
    urlObj.hostname === 'fonts.googleapis.com' ||
    urlObj.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(ASSETS_CACHE_NAME).then(async (cache) => {
        const cached = await getVerifiedCachedMatch(cache, req);
        if (cached) return cached;
        try {
          const resp = await fetch(req);
          if (isValidCacheableResponse(resp)) {
            cache.put(req, resp.clone()).catch(() => {});
          }
          return resp;
        } catch (err) {
          if (cached) return cached;
          throw err;
        }
      })
    );
    return;
  }

  // Only handle same-origin requests below
  if (urlObj.origin !== self.location.origin) return;

  // 3. Navigation requests (HTML App Shell): Network-First with verified Offline Fallback (never cache errors or offline fallback)
  if (
    req.mode === 'navigate' ||
    req.destination === 'document' ||
    urlObj.pathname === '/' ||
    urlObj.pathname === '/index.html'
  ) {
    event.respondWith(
      caches.open(APP_SHELL_CACHE_NAME).then(async (cache) => {
        let nonOkNetworkResp = null;
        try {
          const networkResp = await fetch(req);
          if (isValidCacheableResponse(networkResp)) {
            cache.put('/index.html', networkResp.clone()).catch(() => {});
            cache.put(req, networkResp.clone()).catch(() => {});
            return networkResp;
          }
          nonOkNetworkResp = networkResp;
        } catch (_err) {
          // Device is offline — fall back to verified cached App Shell
        }
        const cachedExact = await getVerifiedCachedMatch(cache, req, { ignoreSearch: true });
        if (cachedExact) return cachedExact;
        const cachedIndex = await getVerifiedCachedMatch(cache, '/index.html', { ignoreSearch: true });
        if (cachedIndex) return cachedIndex;
        const cachedRoot = await getVerifiedCachedMatch(cache, '/', { ignoreSearch: true });
        if (cachedRoot) return cachedRoot;
        if (nonOkNetworkResp) return nonOkNetworkResp;
        return new Response('Offline - LANDNAV LAB App Shell cache unavailable', {
          status: 503,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      })
    );
    return;
  }

  // 4. Critical Local Assets (Leaflet UI images, Gumandar.jpg, Social Icons, Brand Logos): Cache-First
  if (isCriticalLocalAsset(urlObj.pathname)) {
    event.respondWith(
      caches.open(ASSETS_CACHE_NAME).then(async (cache) => {
        const cached =
          (await getVerifiedCachedMatch(cache, req, { ignoreVary: true })) ||
          (await getVerifiedCachedMatch(cache, urlObj.pathname, { ignoreSearch: true }));
        if (cached) {
          return cached;
        }
        try {
          const networkResp = await fetch(req);
          if (isValidCacheableResponse(networkResp)) {
            cache.put(req, networkResp.clone()).catch(() => {});
          }
          return networkResp;
        } catch (err) {
          const shellCache = await caches.open(APP_SHELL_CACHE_NAME);
          const shellCached = await getVerifiedCachedMatch(shellCache, urlObj.pathname, {
            ignoreSearch: true,
          });
          if (shellCached) return shellCached;
          throw err;
        }
      })
    );
    return;
  }

  // 5. Static JS, CSS, and Module Bundles: Network-First with Automatic Cache Fallback for Offline Mode
  if (isAppShellCodeOrBundle(urlObj, req)) {
    event.respondWith(
      caches.open(APP_SHELL_CACHE_NAME).then(async (cache) => {
        let nonOkNetworkResp = null;
        try {
          const networkResp = await fetch(req);
          if (isValidCacheableResponse(networkResp)) {
            cache.put(req, networkResp.clone()).catch(() => {});
            return networkResp;
          }
          nonOkNetworkResp = networkResp;
        } catch (_err) {
          // Offline fallback
        }
        const cached =
          (await getVerifiedCachedMatch(cache, req)) ||
          (await getVerifiedCachedMatch(cache, req, { ignoreSearch: true })) ||
          (await getVerifiedCachedMatch(cache, urlObj.pathname + urlObj.search)) ||
          (await getVerifiedCachedMatch(cache, urlObj.pathname, { ignoreSearch: true }));
        if (cached) return cached;

        const assetsCache = await caches.open(ASSETS_CACHE_NAME);
        const assetCached =
          (await getVerifiedCachedMatch(assetsCache, req, { ignoreSearch: true })) ||
          (await getVerifiedCachedMatch(assetsCache, urlObj.pathname, { ignoreSearch: true }));
        if (assetCached) return assetCached;

        if (nonOkNetworkResp) return nonOkNetworkResp;

        if (urlObj.pathname.startsWith('/@vite/client')) {
          return new Response('export {};', {
            status: 200,
            headers: {
              'Content-Type': 'application/javascript; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          });
        }
        throw new Error(`Offline and not in cache: ${req.url}`);
      })
    );
  }
});
