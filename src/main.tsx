import {createRoot} from 'react-dom/client';
import L from 'leaflet';
import './utils/leafletRotateSetup';
import {registerSW} from 'virtual:pwa-register';
import App from './App';
import { MapErrorBoundary } from './components/MapErrorBoundary';
import { SettingsProvider } from './services/settingsService';
import './index.css';
import {
  LEAFLET_PRECACHE_ICON_PATHS,
  warmOfflineAppShellCache,
  ensurePdfWorkerCacheSyncedOnLoad,
} from './utils/pwa';

// Expand ResourceTiming buffer so all loaded modules and assets are captured for offline precaching
if (typeof performance !== 'undefined' && typeof performance.setResourceTimingBufferSize === 'function') {
  performance.setResourceTimingBufferSize(1000);
}

// Ensure Leaflet default marker and layer icons resolve from precached local /assets/leaflet/ assets
if (typeof window !== 'undefined') {
  (window as unknown as { L?: typeof L }).L = L;
}
L.Icon.Default.mergeOptions({
  iconUrl: LEAFLET_PRECACHE_ICON_PATHS.iconUrl,
  iconRetinaUrl: LEAFLET_PRECACHE_ICON_PATHS.iconRetinaUrl,
  shadowUrl: LEAFLET_PRECACHE_ICON_PATHS.shadowUrl,
});

// Clear stale Service Workers & Cache Storage on load when worker sync version changes, then register SW
if (typeof window !== 'undefined') {
  void ensurePdfWorkerCacheSyncedOnLoad().finally(() => {
    if (import.meta.env.PROD) {
      try {
        registerSW({
          immediate: true,
          onRegisteredSW(_swUrl, registration) {
            if (registration) {
              void warmOfflineAppShellCache();
            }
          },
        });
      } catch (_err) {
        // Fallback handled below
      }
    } else if ('serviceWorker' in navigator) {
      const registerDevSw = () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then(() => {
            void warmOfflineAppShellCache();
          })
          .catch(() => {
            void warmOfflineAppShellCache();
          });
      };
      if (document.readyState === 'complete') {
        registerDevSw();
      } else {
        window.addEventListener('load', registerDevSw);
      }
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <MapErrorBoundary scope="app">
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </MapErrorBoundary>
);



