import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function syncPdfWorkerPlugin() {
  const syncWorker = () => {
    try {
      const rootDir = import.meta.dirname;
      const srcMjs = path.resolve(rootDir, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs');
      const srcFullMjs = path.resolve(rootDir, 'node_modules/pdfjs-dist/build/pdf.worker.mjs');
      const sourcePath = fs.existsSync(srcMjs) ? srcMjs : fs.existsSync(srcFullMjs) ? srcFullMjs : null;
      if (sourcePath) {
        const destMjs = path.resolve(rootDir, 'public/pdf.worker.min.mjs');
        const destJs = path.resolve(rootDir, 'public/pdf.worker.min.js');
        fs.copyFileSync(sourcePath, destMjs);
        fs.copyFileSync(sourcePath, destJs);
      }
      if (fs.existsSync(srcFullMjs)) {
        const content = fs.readFileSync(srcFullMjs, 'utf8');
        if (!content.includes('export default')) {
          fs.appendFileSync(srcFullMjs, '\nexport default "/pdf.worker.min.mjs";\n');
        }
      }
      const maplibreWorkerSrc = path.resolve(
        rootDir,
        'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'
      );
      if (fs.existsSync(maplibreWorkerSrc)) {
        const maplibreWorkerDest = path.resolve(rootDir, 'public/maplibre-gl-worker.mjs');
        fs.copyFileSync(maplibreWorkerSrc, maplibreWorkerDest);
      }
    } catch {
      // Ignore if read-only filesystem
    }
  };
  return {
    name: 'sync-pdfjs-worker',
    buildStart() {
      syncWorker();
    },
    configureServer() {
      syncWorker();
    },
  };
}

const pkg = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')
) as {version: string};

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      syncPdfWorkerPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        manifestFilename: 'manifest.json',
        includeManifestIcons: false,
        // Critical local assets (Gumandar.jpg, social media icons, Leaflet UI images, landnav.png, protractor_1600.png)
        // are copied from public/ into dist/ and automatically indexed with MD5 revisions via workbox.globPatterns below.
        includeAssets: [],
        manifest: {
          id: '/',
          name: 'LANDNAV LAB - Tactical Map & Romer Scale Workstation',
          short_name: 'LANDNAV LAB',
          description:
            'LANDNAV LAB: Laboratorium navigasi darat dan aplikasi GIS taktis offline-first untuk membuka GeoPDF, GeoTIFF, KML, KMZ dengan penggaris digital, protraktor sudut peta, simulasi romer scale militer, dan pembacaan koordinat UTM serta geografis.',
          theme_color: '#0f172a',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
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
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webp,woff,woff2,mjs,wasm}'],
          globIgnores: [
            '**/Screenshot_*',
            '**/Protractor_bf550592.png',
            '**/Saweria_74e2c9fd.png',
            '**/*.pdf',
            '**/claket_map.png',
            '**/penanggungan_map.png',
            '**/sw.js',
          ],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MB to include Gumandar.jpg, saweria.png, and all bundles
          navigateFallback: '/index.html',
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/([a-c]\.)?tile\.opentopomap\.org\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'landnav-map-tiles-cache-v1',
                expiration: {
                  maxEntries: 5000,
                  maxAgeSeconds: 60 * 60 * 24 * 90, // 90 days
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern:
                /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'landnav-map-tiles-cache-v1',
                expiration: {
                  maxEntries: 5000,
                  maxAgeSeconds: 60 * 60 * 24 * 90, // 90 days
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\/assets\/aistudio\/.*\.(png|jpg|jpeg|pdf)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'landnav-local-maps-cache-v1',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'leaflet',
        'leaflet-rotate',
        'maplibre-gl',
        'geotiff',
        'idb',
        'jspdf',
        'jszip',
        'localforage',
        'pdfjs-dist',
        'utif',
        '@capacitor/app',
        '@capacitor/core',
        '@capacitor/filesystem',
        '@capacitor/share',
      ],
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

