import { Capacitor, registerPlugin } from '@capacitor/core';

export interface BackgroundGeolocationLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  altitudeAccuracy?: number | null;
  simulated?: boolean;
  bearing?: number | null;
  speed?: number | null;
  time: number | null;
}

export interface BackgroundGeolocationError {
  code?: string | number;
  message?: string;
}

export interface BackgroundGeolocationWatcherOptions {
  backgroundMessage?: string;
  backgroundTitle?: string;
  requestPermissions?: boolean;
  stale?: boolean;
  distanceFilter?: number;
}

export interface BackgroundGeolocationPlugin {
  addWatcher(
    options: BackgroundGeolocationWatcherOptions,
    callback: (
      location?: BackgroundGeolocationLocation,
      error?: BackgroundGeolocationError
    ) => void
  ): Promise<string>;
  removeWatcher(options: { id: string }): Promise<void>;
  openSettings(): Promise<void>;
}

// Register the native plugin as requested
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BackgroundGeolocation = registerPlugin<any>('BackgroundGeolocation');

export interface TracklogLocationFix {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  timestamp: number;
  speed?: number | null;
  heading?: number | null;
}

let activeNativeWatcherId: string | null = null;
let activeWebWatchId: number | null = null;
let isStartingNativeWatcher = false;
let pendingStopRequested = false;

export const NATIVE_BACKGROUND_WATCHER_OPTIONS: BackgroundGeolocationWatcherOptions = {
  backgroundTitle: 'LANDNAV LAB — GPS Aktif',
  backgroundMessage: 'Merekam jalur navigasi (Tracklog aktif)',
  requestPermissions: true,
  stale: false,
  distanceFilter: 5,
};

/**
 * Maps a native BackgroundGeolocation location payload `{ latitude, longitude, accuracy, altitude, time }`
 * to the `TracklogLocationFix` format expected by the Tracklog engine.
 */
export function mapNativeBackgroundLocationToTracklogFix(
  location: BackgroundGeolocationLocation
): TracklogLocationFix {
  return {
    lat: location.latitude,
    lng: location.longitude,
    accuracy: typeof location.accuracy === 'number' ? location.accuracy : 0,
    altitude:
      location.altitude !== null &&
      location.altitude !== undefined &&
      Number.isFinite(location.altitude)
        ? location.altitude
        : null,
    timestamp:
      typeof location.time === 'number' && Number.isFinite(location.time)
        ? location.time
        : Date.now(),
    speed: location.speed ?? null,
    heading: location.bearing ?? null,
  };
}

/**
 * Hybrid Geolocation Service:
 * - Native (Capacitor Android/iOS): uses `BackgroundGeolocation.addWatcher()` with foreground service notification.
 * - Web (PWA/Browser): uses standard `navigator.geolocation.watchPosition({ enableHighAccuracy: true, maximumAge: 0 })`.
 */
export async function startTracking(
  onLocation: (fix: TracklogLocationFix) => void,
  onError?: (error: unknown) => void
): Promise<void> {
  // Always ensure any previous watcher is stopped cleanly before starting a new one
  await stopTracking();
  pendingStopRequested = false;

  if (Capacitor.isNativePlatform()) {
    isStartingNativeWatcher = true;
    try {
      const watcherId: string = await BackgroundGeolocation.addWatcher(
        NATIVE_BACKGROUND_WATCHER_OPTIONS,
        (
          location?: BackgroundGeolocationLocation,
          error?: BackgroundGeolocationError
        ) => {
          if (error) {
            onError?.(error);
            return;
          }
          if (location) {
            onLocation(mapNativeBackgroundLocationToTracklogFix(location));
          }
        }
      );

      if (pendingStopRequested) {
        await BackgroundGeolocation.removeWatcher({ id: watcherId }).catch(() => {});
        activeNativeWatcherId = null;
      } else {
        activeNativeWatcherId = watcherId;
      }
    } catch (err) {
      onError?.(err);
    } finally {
      isStartingNativeWatcher = false;
    }
    return;
  }

  // Web Fallback: standard navigator.geolocation.watchPosition({ enableHighAccuracy: true, maximumAge: 0 })
  if (
    typeof navigator !== 'undefined' &&
    navigator.geolocation &&
    typeof navigator.geolocation.watchPosition === 'function'
  ) {
    try {
      activeWebWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          onLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            altitude:
              pos.coords.altitude !== null && Number.isFinite(pos.coords.altitude)
                ? pos.coords.altitude
                : null,
            timestamp: pos.timestamp || Date.now(),
            speed: pos.coords.speed,
            heading: pos.coords.heading,
          });
        },
        (err) => {
          onError?.(err);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
        }
      );
    } catch (err) {
      onError?.(err);
    }
  } else {
    onError?.(new Error('Geolocation API is not available in this environment.'));
  }
}

/**
 * Stops active geolocation tracking on both Native (BackgroundGeolocation) and Web (navigator.geolocation).
 */
export async function stopTracking(): Promise<void> {
  pendingStopRequested = true;

  if (activeNativeWatcherId !== null) {
    const idToRemove = activeNativeWatcherId;
    activeNativeWatcherId = null;
    try {
      await BackgroundGeolocation.removeWatcher({ id: idToRemove });
    } catch {
      // Ignore removal error if watcher was already cleared
    }
  } else if (isStartingNativeWatcher) {
    // `pendingStopRequested = true` ensures the in-flight `addWatcher` removes itself upon resolution
  }

  if (
    activeWebWatchId !== null &&
    typeof navigator !== 'undefined' &&
    navigator.geolocation &&
    typeof navigator.geolocation.clearWatch === 'function'
  ) {
    const webIdToClear = activeWebWatchId;
    activeWebWatchId = null;
    try {
      navigator.geolocation.clearWatch(webIdToClear);
    } catch {
      // Ignore
    }
  }
}
