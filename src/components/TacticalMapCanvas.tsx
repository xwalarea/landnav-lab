import React, { useRef, useState, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { emitLiveCrosshairCoordinateMove } from './AvenzaCoordinateBar';
import { resolveVisualCrosshairContainerPoint } from './MobileCrosshairPlottingBar';
import {
  computeOneFingerZoomDelta,
  ONE_FINGER_ZOOM_ACTIVATE_DRAG_PX,
  ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_DIST_PX,
  ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_MS,
  ONE_FINGER_ZOOM_FIRST_TAP_MAX_MOVE_PX,
  ONE_FINGER_ZOOM_PIXELS_PER_LEVEL,
} from './MobileFloatingZoomHud';
import {
  MapPin,
  Route,
  Pentagon,
  Compass,
  Ruler,
  Globe,
  SlidersHorizontal,
  Copy,
  Check,
  X,
  Trash2,
  Edit3,
  Plus,
  Split,
  Scissors,
  GitCommitHorizontal,
  Crosshair,
  LocateFixed,
  AlertTriangle,
  RefreshCw,
  Radio,
  HelpCircle,
  Wifi,
  WifiOff,
  Printer,
  Layers,
  Download,
  ClipboardPaste,
  Grid,
  EyeOff,
  Navigation2,
} from 'lucide-react';
import '../utils/leafletRotateSetup';
import {
  OfflineIndexedDbTileLayer,
  createOfflineIndexedDbTileLayer,
  getOrLoadOfflinePackTileImage,
  clearOfflinePackTileImageCache,
  OFFLINE_TILE_PACK_MAX_OVERZOOM,
} from '../utils/offlineTileLayer';
import {
  MAX_VISIBLE_DEM_CONTOUR_TILES,
  ProjectedContourLabelCandidate,
  drawDemContourLabels,
  drawDemContourTileToContext,
  getOrLoadDemContourTile,
  getVisibleDemContourTilesForCalibration,
  getVisibleDemContourTilesForCamera,
} from '../utils/contourTileOverlay';
import {
  NavigationTarget,
  DirectNavigationSlopeAnalysis,
  NavigateToPathMode,
  SafePathComputationResult,
  TacticalTurnGuidanceState,
  LONG_PRESS_DURATION_MS,
  LONG_PRESS_MOVE_THRESHOLD_PX,
  shouldCancelLongPressOnMove,
  calculateTrueAzimuthDegrees,
  formatNavigationDistance,
  formatGaiaSegmentDistanceLabel,
  computeReadableSegmentLabelAngleDeg,
} from '../utils/navigateToEngine';
import {
  computeLogicalRouteAnchorSegments,
  MIN_SEGMENT_LABEL_DISTANCE_METERS,
  NavigateToRoutingMode,
} from '../services/routingService';
import {
  isTracklogRoute,
  shouldRenderRouteForLayers,
  shouldRenderAreaForLayers,
  shouldRenderKmlFeatureForLayers,
  TRACKLOG_GAIA_SOLID_RED_HEX,
  TRACKLOG_POLYLINE_WEIGHT,
  TRACK_BASE_CASING_COLOR,
  TRACK_BASE_CASING_WEIGHT,
  TRACK_BASE_CASING_OPACITY,
  TRACK_SELECTED_CASING_COLOR,
  TRACK_SELECTED_CASING_INNER_COLOR,
  TRACK_SELECTED_CASING_WEIGHT,
  TRACK_SELECTED_CASING_OPACITY,
  TRACK_SLOPE_RUN_WEIGHT,
  mergeConsecutiveSlopeColorRuns,
} from '../utils/tracklogEngine';
import { useSettings } from '../services/settingsService';
import {
  VectorLabelVisibilitySettings,
  loadVectorLabelVisibilitySettings,
  subscribeVectorLabelVisibilitySettings,
} from '../utils/vectorLabelSettings';
import {
  ActiveTool,
  MapLayerConfig,
  MapWaypoint,
  RulerMeasurement,
  TacticalPoint,
  KmlFeature,
  TacticalRoute,
  TacticalArea,
  RouteVertex,
  DrawnRouteSlopeSegment,
  DrawnRouteSlopeSummary,
  MapCatalogItem,
  GeodeticDatum,
  MapOrientationMode,
} from '../types/map';
import {
  pixelToUtm,
  utmToPixel,
  utmToLatLon,
  latLonToUtm,
  formatDMS,
  computeCanvasWarpTransformMatrix,
  computeRomerReading,
  calculateUtmDistance,
  calculateAzimuth,
  calculateLeafletDistance,
  calculateGeographicBearing,
  formatRulerDistance,
  formatRulerTooltipLabel,
  computeRulerLiveMeasurement,
  calculateRouteMetrics,
  calculatePolygonAreaAndPerimeter,
  splitRouteAtPoint,
  getVisibleOpenTopoTiles,
  buildTileUrlAndFallbacks,
  getProviderMaxNativeZoom,
  TILE_CACHE_STORAGE_NAME,
  isValidRasterTileBlob,
  fetchTileBlobWithResilience,
  computeWaypointCanvasMarkerSpec,
  computeSmoothCurvePoints,
  hitTestWholeVectorObject,
  isCutDivideSplitModeActive,
  WholeVectorHitResult,
  MapCalibration,
  INDONESIA_DEFAULT_VIEW,
  MapInteractionOptions,
  createMapInteractionConfig,
  CROSSHAIR_MOVE_THROTTLE_MS,
  createThrottledCrosshairMoveHandler,
  computeWheelAndPinchMapZoom,
  panOnlineCameraByPixels,
  zoomOnlineCameraAtPoint,
  onlineCameraLatLonToScreen,
  onlineCameraScreenToLatLon,
  computeDynamicGraticuleLines,
  computeDynamicUtmGridLines,
  onlineCameraScreenBoundsToUtm,
  onlineCameraUtmToScreen,
  clampRasterOpacity,
  computeMapLayerStackSpec,
  computeOnMapPrintBoundingBoxSpec,
  captureMainMapPrintBoxSyncState,
  MainMapPrintBoxSyncState,
  FixedTacticalPrintScale,
  FIXED_TACTICAL_PRINT_SCALES,
  normalizeFixedTacticalPrintScale,
  fitMapViewportToPrintBoundingBox,
  detectUtmZoneFromLatLon,
  RightClickedSpatialFeature,
  SpatialClipboardData,
  buildRightClickedSpatialFeature,
  createSpatialClipboardItem,
  pasteSpatialClipboardItem,
  DEFAULT_LINE_SIZE,
  DEFAULT_WAYPOINT_SIZE,
  LINE_SIZE_PRESETS,
  WAYPOINT_SIZE_PRESETS,
  resolveLineWeight,
  resolveWaypointSizeSpec,
  resolveIntrinsicCanvasDimensions,
  buildCrispImageOverlayOptions,
  buildZeroOffsetLeafletImageOverlaySpec,
  fetchDemElevationMeters,
  parseManualElevationInput,
  UniversalSearchDestinationTarget,
  formatDDMMSS,
  GpsLocateOptions,
  DEFAULT_GPS_LOCATE_OPTIONS,
  GpsLocationFoundEvent,
  GpsLocationErrorEvent,
  computeGpsAccuracyRadiusPixels,
  buildGpsAccuracyCircleSpec,
  buildGpsMarkerIconSpec,
  createLeafletGeolocationController,
  ReactiveLeafletGpsMarker,
  ReactiveLeafletGpsCircle,
  applyReactiveGpsLocationUpdate,
  GPS_TACTICAL_MARKER_BASE64_DATA_URI,
  computeHeadingUpTransformSpec,
  inverseRotateScreenPointForHeadingUp,
  inverseRotateScreenDeltaForHeadingUp,
  formatCompassHeadingDisplay,
} from '../utils/geo';
import { normalizePolygonLatLonCoordinates } from '../utils/kmlParser';
import { FeatureManagerTab } from './TacticalFeatureManagerModal';

export function drawVectorNameBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentColor: string,
  inverseScale = 1
): void {
  const trimmed = label.trim();
  if (!trimmed || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const s = Number.isFinite(inverseScale) && inverseScale > 0 ? inverseScale : 1;
  ctx.save();
  ctx.font = `bold ${10 * s}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(trimmed).width;
  const padX = 6 * s;
  const boxW = tw + padX * 2;
  const boxH = 18 * s;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
  ctx.strokeStyle = accentColor || '#38bdf8';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 4 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(trimmed, x, y + 0.5 * s);
  ctx.restore();
}

const TILE_LOAD_TIMEOUT_MS = 9000;
const TILE_ERROR_RETRY_COOLDOWN_MS = 15000;
const TILE_MAX_AUTO_RETRIES = 2;

// Global in-memory cache for Online OpenTopoMap / RBI / Esri tiles (shared with Print Modal)
export const openTopoTileCache = new Map<
  string,
  {
    status: 'loading' | 'loaded' | 'error';
    img: HTMLImageElement;
    usedFallback?: boolean;
    usedCorsBlobFallback?: boolean;
    usedNonCorsFallback?: boolean;
    blobUrl?: string;
    errorAt?: number;
    retryCount?: number;
    listeners: Set<() => void>;
  }
>();

export function getOrLoadOpenTopoTile(
  tile: { key: string; url: string; fallbackUrl?: string },
  onLoaded: () => void,
  options?: { retryError?: boolean; optionalOverlay?: boolean }
): { status: 'loading' | 'loaded' | 'error'; img: HTMLImageElement; usedFallback?: boolean } {
  let entry = openTopoTileCache.get(tile.key);
  let nextRetryCount = entry?.retryCount ?? 0;
  const canAutoRetryOnCooldown =
    entry?.status === 'error' &&
    !options?.retryError &&
    !options?.optionalOverlay &&
    typeof entry.errorAt === 'number' &&
    Date.now() - entry.errorAt >= TILE_ERROR_RETRY_COOLDOWN_MS &&
    (entry.retryCount ?? 0) < TILE_MAX_AUTO_RETRIES &&
    (typeof navigator === 'undefined' || navigator.onLine !== false);

  if (entry && entry.status === 'error' && (options?.retryError || canAutoRetryOnCooldown)) {
    nextRetryCount = options?.retryError ? 0 : (entry.retryCount ?? 0) + 1;
    if (entry.blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(entry.blobUrl);
      } catch {
        // ignore
      }
    }
    openTopoTileCache.delete(tile.key);
    entry = undefined;
  }

  if (!entry) {
    const tileImg = new Image();
    tileImg.crossOrigin = 'anonymous';
    tileImg.referrerPolicy = 'no-referrer';
    tileImg.decoding = 'async';
    const listeners = new Set<() => void>();
    listeners.add(onLoaded);
    const newEntry: {
      status: 'loading' | 'loaded' | 'error';
      img: HTMLImageElement;
      usedFallback?: boolean;
      usedCorsBlobFallback?: boolean;
      usedNonCorsFallback?: boolean;
      blobUrl?: string;
      errorAt?: number;
      retryCount?: number;
      listeners: Set<() => void>;
    } = {
      status: 'loading',
      img: tileImg,
      usedFallback: false,
      usedCorsBlobFallback: false,
      usedNonCorsFallback: false,
      retryCount: nextRetryCount,
      listeners,
    };
    openTopoTileCache.set(tile.key, newEntry);

    let loadTimer: ReturnType<typeof setTimeout> | null = null;
    let recoveryStarted = false;
    const clearLoadTimer = () => {
      if (loadTimer !== null) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
    };

    const notifyListeners = () => {
      newEntry.listeners.forEach((cb) => cb());
      newEntry.listeners.clear();
    };

    const markError = () => {
      clearLoadTimer();
      newEntry.status = 'error';
      newEntry.errorAt = Date.now();
      notifyListeners();
    };

    const runCacheAndCorsBlobRecovery = async () => {
      if (recoveryStarted) return;
      recoveryStarted = true;
      clearLoadTimer();
      // 1. Offline/local Cache Storage fallback across providers & subdomains
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const cache = await window.caches.open(TILE_CACHE_STORAGE_NAME);
          const candidateUrls = [tile.url];
          if (tile.fallbackUrl && tile.fallbackUrl !== tile.url) {
            candidateUrls.push(tile.fallbackUrl);
          }
          const otmMatch = tile.url.match(/^https:\/\/[abc]\.tile\.opentopomap\.org\/(.+)$/);
          if (otmMatch) {
            candidateUrls.push(
              `https://a.tile.opentopomap.org/${otmMatch[1]}`,
              `https://b.tile.opentopomap.org/${otmMatch[1]}`,
              `https://c.tile.opentopomap.org/${otmMatch[1]}`
            );
          }
          for (const cand of candidateUrls) {
            const cachedResp = await cache.match(cand, { ignoreVary: true });
            if (cachedResp && cachedResp.ok && cachedResp.type !== 'opaque') {
              const blob = await cachedResp.blob();
              if (await isValidRasterTileBlob(blob)) {
                const blobUrl = URL.createObjectURL(blob);
                newEntry.blobUrl = blobUrl;
                tileImg.src = blobUrl;
                return;
              }
            }
          }
        } catch {
          // fall through to live CORS / CapacitorHttp recovery
        }
      }

      // 2. Resilient CORS / CapacitorHttp Blob -> same-origin objectURL recovery
      //    (bypasses stale non-CORS browser cache AND Android WebView CORS/WAF issues on geoservices.big.go.id)
      if (
        !options?.optionalOverlay &&
        !newEntry.usedCorsBlobFallback &&
        (tile.url.startsWith('http://') || tile.url.startsWith('https://'))
      ) {
        newEntry.usedCorsBlobFallback = true;
        const fetchCandidates =
          tile.fallbackUrl && tile.fallbackUrl !== tile.url
            ? [tile.url, tile.fallbackUrl]
            : [tile.url];
        for (const candidateUrl of fetchCandidates) {
          const blob = await fetchTileBlobWithResilience(candidateUrl, {
            bypassCache: true,
            timeoutMs: 6500,
            maxRetries: 0,
            cacheMode: 'reload',
            webFetch:
              typeof fetch === 'function'
                ? (u, init) =>
                    fetch(u, {
                      ...init,
                      mode: 'cors',
                      credentials: 'omit',
                      referrerPolicy: 'no-referrer',
                      cache: 'reload',
                    })
                : undefined,
          });
          if (blob) {
            const blobUrl = URL.createObjectURL(blob);
            newEntry.blobUrl = blobUrl;
            tileImg.src = blobUrl;
            return;
          }
        }
      }

      // 3. Final display-only non-CORS <img> fallback for WebViews where CORS or native Java TLS fails
      //    (onlineBasemapCanvasRef is display-only; Print/PDF export remains protected by isCanvasTileImageClean)
      if (
        !options?.optionalOverlay &&
        !newEntry.usedNonCorsFallback &&
        (tile.url.startsWith('http://') || tile.url.startsWith('https://'))
      ) {
        newEntry.usedNonCorsFallback = true;
        const fallbackImg = new Image();
        fallbackImg.referrerPolicy = 'no-referrer';
        fallbackImg.decoding = 'async';
        let fallbackSettled = false;
        let fallbackTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
          if (!fallbackSettled) {
            fallbackSettled = true;
            fallbackImg.src = '';
            markError();
          }
        }, TILE_LOAD_TIMEOUT_MS);
        const clearFallbackTimer = () => {
          if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
        };
        fallbackImg.onload = () => {
          if (fallbackSettled) return;
          fallbackSettled = true;
          clearFallbackTimer();
          if (fallbackImg.naturalWidth > 0 && fallbackImg.naturalHeight > 0) {
            newEntry.img = fallbackImg;
            newEntry.status = 'loaded';
            notifyListeners();
          } else {
            markError();
          }
        };
        fallbackImg.onerror = () => {
          if (fallbackSettled) return;
          fallbackSettled = true;
          clearFallbackTimer();
          markError();
        };
        fallbackImg.src = tile.url;
        return;
      }

      markError();
    };

    tileImg.onload = () => {
      clearLoadTimer();
      if (tileImg.naturalWidth > 0 && tileImg.naturalHeight > 0) {
        newEntry.status = 'loaded';
        notifyListeners();
      } else if (!tileImg.src.startsWith('blob:')) {
        void runCacheAndCorsBlobRecovery();
      } else {
        markError();
      }
    };
    tileImg.onerror = () => {
      clearLoadTimer();
      if (tileImg.src.startsWith('blob:')) {
        markError();
        return;
      }
      if (!newEntry.usedFallback && tile.fallbackUrl && tile.fallbackUrl !== tile.url) {
        newEntry.usedFallback = true;
        loadTimer = setTimeout(() => {
          void runCacheAndCorsBlobRecovery();
        }, TILE_LOAD_TIMEOUT_MS);
        tileImg.src = tile.fallbackUrl;
        return;
      }
      void runCacheAndCorsBlobRecovery();
    };

    // Load directly inside WebView first on both PWA and Capacitor APK so Chromium handles TLS/HTTP2
    // identically, then cascade cleanly into Cache Storage -> CapacitorHttp/CORS -> non-CORS <img>.
    loadTimer = setTimeout(() => {
      if (newEntry.status === 'loading' && !tileImg.src.startsWith('blob:')) {
        tileImg.src = '';
        void runCacheAndCorsBlobRecovery();
      }
    }, TILE_LOAD_TIMEOUT_MS);
    tileImg.src = tile.url;
    entry = newEntry;
  } else if (entry.status === 'loading') {
    entry.listeners.add(onLoaded);
  }
  return entry;
}

interface CanvasContextMenuState {
  screenX: number;
  screenY: number;
  point: TacticalPoint;
  hitWaypoint: MapWaypoint | null;
  hitRoute: {
    route: TacticalRoute;
    nearestVertexIndex: number;
    distanceMeters: number;
  } | null;
  hitArea: TacticalArea | null;
}

interface TacticalMapCanvasProps {
  activeTool: ActiveTool;
  mapImageSrc: string;
  calibration: MapCalibration;
  layers: MapLayerConfig;
  kmlFeatures: KmlFeature[];
  mapTransform: { x: number; y: number; scale: number };
  setMapTransform: React.Dispatch<
    React.SetStateAction<{ x: number; y: number; scale: number }>
  >;
  onCursorMove: (utm: [number, number], latLon: { lat: number; lon: number }) => void;
  onCenterMove?: (utm: [number, number], latLon: { lat: number; lon: number }) => void;
  onRulerChange: (data: RulerMeasurement | null) => void;
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  selectedRouteId?: string | null;
  selectedTrackId?: string | null;
  selectedWaypointId?: string | null;
  selectedAreaId?: string | null;
  onSelectTrack?: (trackId: string | null) => void;
  onSelectWaypoint?: (waypointId: string | null) => void;
  onSelectArea?: (areaId: string | null) => void;
  onSelectVectorObject?: (selection: WholeVectorHitResult | null) => void;
  draftRoutePoints?: RouteVertex[];
  draftRouteSlopeSegments?: DrawnRouteSlopeSegment[];
  draftRouteSlopeSummary?: DrawnRouteSlopeSummary | null;
  draftAreaPoints?: RouteVertex[];
  cutSelection?: { routeId: string; startVertexIndex: number } | null;
  onMapClickAddWaypoint?: (pt: TacticalPoint) => void;
  onAddDraftRouteVertex?: (pt: TacticalPoint) => void;
  onFinishDraftRoute?: () => void;
  onAddDraftAreaVertex?: (pt: TacticalPoint) => void;
  onFinishDraftArea?: () => void;
  onMapSplitRoute?: (pt: TacticalPoint) => void;
  onMapCutRouteClick?: (pt: TacticalPoint) => void;
  onMapDivideRoute?: (pt: TacticalPoint) => void;
  onMapEraseAtPoint?: (pt: TacticalPoint) => void;
  // Pemisahan State Basemap Online vs Overlay Raster
  activeOnlineMap?: MapCatalogItem | null;
  activeRasterMap?: MapCatalogItem | null;
  rasterOpacity?: number;
  onSelectOnlineMap?: (mapItem: MapCatalogItem | null) => void;
  onSelectRasterMap?: (mapItem: MapCatalogItem | null) => void;
  onChangeRasterOpacity?: (opacity: number) => void;
  allMaps?: MapCatalogItem[];
  // Right-click & Online OpenTopoMap callbacks
  isOnlineTopoMap?: boolean;
  onlineTileProvider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number };
  onChangeOnlineCamera?: React.Dispatch<
    React.SetStateAction<{ centerLat: number; centerLon: number; zoom: number }>
  >;
  isFlyingToCamera?: boolean;
  onCancelFlyTo?: () => void;
  onFlyToIndonesia?: () => void;
  onOpenOfflineManager?: () => void;
  mapOptions?: Partial<MapInteractionOptions>;
  scrollWheelZoom?: boolean;
  doubleClickZoom?: boolean;
  touchZoom?: boolean;
  dragging?: boolean;
  isOnline?: boolean;
  onToggleOnlineTopoOverlay?: () => void;
  onUpdateLayers?: React.Dispatch<React.SetStateAction<MapLayerConfig>>;
  onOpenCropPrintModal?: () => void;
  onOpenFullPrintModal?: (syncState?: MainMapPrintBoxSyncState) => void;
  isPrintModeActive?: boolean;
  printPaperSize?: 'A4' | 'A3';
  printOrientation?: 'landscape' | 'portrait';
  printScaleRatio?: FixedTacticalPrintScale;
  onChangePrintPaperSize?: (size: 'A4' | 'A3') => void;
  onChangePrintOrientation?: (orientation: 'landscape' | 'portrait') => void;
  onChangePrintScaleRatio?: (scale: FixedTacticalPrintScale) => void;
  onClosePrintMode?: () => void;
  currentDatum?: GeodeticDatum;
  onOpenFeatureManagerAtTab?: (
    tab: FeatureManagerTab,
    options?: {
      waypointUtm?: [number, number];
      selectRouteId?: string;
      selectAreaId?: string;
    }
  ) => void;
  onQuickAddWaypointAt?: (pt: TacticalPoint, type: 'waypoint' | 'landmark') => void;
  onQuickCreateCustomWaypoint?: (wp: MapWaypoint) => void;
  onQuickCreateRoute?: (route: TacticalRoute) => void;
  onQuickCreateArea?: (area: TacticalArea) => void;
  onQuickUpdateWaypoint?: (wp: MapWaypoint) => void;
  onQuickUpdateRoute?: (route: TacticalRoute) => void;
  onQuickUpdateArea?: (area: TacticalArea) => void;
  onQuickUpdateKmlFeature?: (feat: KmlFeature) => void;
  onQuickDeleteWaypoint?: (wp: MapWaypoint) => void;
  onQuickDeleteRoute?: (routeId: string) => void;
  onQuickDeleteArea?: (areaId: string) => void;
  onQuickDeleteKmlFeature?: (featId: string) => void;
  onSummonProtractorAt?: (easting: number, northing: number) => void;
  onOpenCoordinateInspectorAt?: (easting: number, northing: number) => void;
  onSetActiveTool?: (tool: ActiveTool) => void;
  onCommitRouteEdits?: () => void;
  onCancelRouteEdits?: () => void;
  searchDestinationTarget?: UniversalSearchDestinationTarget | null;
  onClearSearchDestination?: () => void;
  onSaveSearchDestinationAsWaypoint?: (target: UniversalSearchDestinationTarget) => void;
  onFlyToLatLon?: (lat: number, lon: number, zoom?: number) => void;
  onPanToLatLon?: (lat: number, lon: number, options?: { animate?: boolean; duration?: number }) => void;
  gpsLocation?: GpsLocationFoundEvent | null;
  gpsLocationError?: GpsLocationErrorEvent | null;
  isGpsPopupOpen?: boolean;
  onDismissGpsPopup?: () => void;
  onClearGpsLocation?: () => void;
  onClearGpsLocationError?: () => void;
  onSaveGpsLocationAsWaypoint?: (loc: GpsLocationFoundEvent) => void;
  onLocationFound?: (ev: GpsLocationFoundEvent) => void;
  onLocationError?: (ev: GpsLocationErrorEvent) => void;
  onTriggerLocateMe?: () => void;
  onOpenGpsTelemetry?: () => void;
  isGpsActive?: boolean;
  onMapDragStart?: () => void;
  mapOrientationMode?: MapOrientationMode;
  compassHeading?: number | null;
  onToggleMapOrientation?: () => void;
  activeTracklogPoints?: Array<{
    lat: number;
    lng: number;
    utmEasting: number;
    utmNorthing: number;
    altitude?: number | null;
    accuracy?: number;
  }>;
  activeTracklogWaypoints?: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    utmEasting: number;
    utmNorthing: number;
    altitude?: number | null;
    note?: string;
    category?: MapWaypoint['category'];
  }>;
  navTarget?: NavigationTarget | null;
  navSlopeAnalysis?: DirectNavigationSlopeAnalysis | null;
  navPathMode?: NavigateToPathMode;
  navRoutingMode?: NavigateToRoutingMode;
  navRoutedPoints?: Array<{ lat: number; lng: number }>;
  navRoutedSlopeSegments?: DrawnRouteSlopeSegment[];
  navRoutedIsFallback?: boolean;
  navSafePathResult?: SafePathComputationResult | null;
  navTurnGuidance?: TacticalTurnGuidanceState | null;
  onSelectNavTarget?: (target: NavigationTarget | null) => void;
  elevationScrubPoint?: {
    lat: number;
    lng: number;
    dist3D: number;
    elev: number | null;
    slopeDeg: number | null;
    colorHex: string;
  } | null;
  onMapSingleTap?: (ev: { clientX: number; clientY: number }) => void;
  isTouchOrNative?: boolean;
  onRegisterCrosshairPointResolver?: (resolver: (() => TacticalPoint | null) | null) => void;
  onZoomHudEvent?: (phase: 'zoomstart' | 'zoom' | 'zoomend', zoom: number, latDeg: number) => void;
  printToolbarTopOffsetPx?: number;
  children?: React.ReactNode;
}

const TacticalMapCanvasComponent: React.FC<TacticalMapCanvasProps> = ({
  activeTool,
  mapImageSrc,
  calibration,
  layers,
  kmlFeatures,
  mapTransform,
  setMapTransform,
  onCursorMove,
  onCenterMove,
  onRulerChange,
  waypoints,
  routes = [],
  areas = [],
  selectedRouteId = null,
  selectedTrackId,
  selectedWaypointId = null,
  selectedAreaId = null,
  onSelectTrack,
  onSelectWaypoint,
  onSelectArea,
  onSelectVectorObject,
  draftRoutePoints = [],
  draftRouteSlopeSegments = [],
  draftRouteSlopeSummary = null,
  draftAreaPoints = [],
  cutSelection = null,
  onMapClickAddWaypoint,
  onAddDraftRouteVertex,
  onFinishDraftRoute,
  onAddDraftAreaVertex,
  onFinishDraftArea,
  onMapSplitRoute,
  onMapCutRouteClick,
  onMapDivideRoute,
  onMapEraseAtPoint,
  activeOnlineMap = null,
  activeRasterMap = null,
  rasterOpacity = 1.0,
  onSelectOnlineMap,
  onSelectRasterMap,
  onChangeRasterOpacity,
  allMaps = [],
  isOnlineTopoMap = false,
  onlineTileProvider = 'opentopomap',
  onlineCamera,
  onChangeOnlineCamera,
  isFlyingToCamera = false,
  onCancelFlyTo,
  onFlyToIndonesia,
  onOpenOfflineManager,
  mapOptions,
  scrollWheelZoom = true,
  doubleClickZoom = true,
  touchZoom = true,
  dragging = true,
  isOnline = true,
  onToggleOnlineTopoOverlay,
  onUpdateLayers,
  onOpenCropPrintModal,
  onOpenFullPrintModal,
  isPrintModeActive = false,
  printPaperSize = 'A4',
  printOrientation = 'landscape',
  printScaleRatio = 25000,
  onChangePrintPaperSize,
  onChangePrintOrientation,
  onChangePrintScaleRatio,
  onClosePrintMode,
  currentDatum = 'WGS84',
  onOpenFeatureManagerAtTab,
  onQuickAddWaypointAt,
  onQuickCreateCustomWaypoint,
  onQuickCreateRoute,
  onQuickCreateArea,
  onQuickUpdateWaypoint,
  onQuickUpdateRoute,
  onQuickUpdateArea,
  onQuickUpdateKmlFeature,
  onQuickDeleteWaypoint,
  onQuickDeleteRoute,
  onQuickDeleteArea,
  onQuickDeleteKmlFeature,
  onSummonProtractorAt,
  onOpenCoordinateInspectorAt,
  onSetActiveTool,
  onCommitRouteEdits,
  onCancelRouteEdits,
  searchDestinationTarget = null,
  onClearSearchDestination,
  onSaveSearchDestinationAsWaypoint,
  onFlyToLatLon,
  onPanToLatLon,
  gpsLocation = null,
  gpsLocationError = null,
  isGpsPopupOpen = true,
  onDismissGpsPopup,
  onClearGpsLocation,
  onClearGpsLocationError,
  onSaveGpsLocationAsWaypoint,
  onLocationFound,
  onLocationError,
  onTriggerLocateMe,
  onOpenGpsTelemetry,
  isGpsActive = true,
  onMapDragStart,
  mapOrientationMode = 'north_up',
  compassHeading = null,
  onToggleMapOrientation,
  activeTracklogPoints = [],
  activeTracklogWaypoints = [],
  navTarget = null,
  navSlopeAnalysis = null,
  navPathMode = 'direct',
  navRoutingMode = 'straight',
  navRoutedPoints = [],
  navRoutedSlopeSegments = [],
  navRoutedIsFallback = false,
  navSafePathResult = null,
  navTurnGuidance = null,
  onSelectNavTarget,
  elevationScrubPoint = null,
  onMapSingleTap,
  isTouchOrNative = false,
  onRegisterCrosshairPointResolver,
  onZoomHudEvent,
  printToolbarTopOffsetPx = 100,
  children,
}) => {
  const { settings, t } = useSettings();
  const activeUnits = settings.units;
  const containerRef = useRef<HTMLDivElement>(null);
  const centerCrosshairDomRef = useRef<HTMLDivElement>(null);
  const routeRubberBandSvgRef = useRef<SVGLineElement>(null);
  const areaRubberBandSvgRef = useRef<SVGLineElement>(null);
  const areaClosingGuideSvgRef = useRef<SVGLineElement>(null);
  const previewLineRef = useRef<{
    latlngs: Array<[number, number]>;
    setLatLngs: (pts: Array<[number, number]>) => void;
    getLatLngs: () => Array<[number, number]>;
  }>({
    latlngs: [],
    setLatLngs(pts: Array<[number, number]>) {
      this.latlngs = pts;
    },
    getLatLngs() {
      return this.latlngs;
    },
  });
  const onlineBasemapCanvasRef = useRef<HTMLCanvasElement>(null);
  const rasterOverlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const offlineTileLayerRef = useRef<OfflineIndexedDbTileLayer | null>(null);
  const mouseDownClientPosRef = useRef<{ x: number; y: number } | null>(null);
  const dismissedOverlayOnDownRef = useRef<boolean>(false);
  const lastTouchTapHandledAtRef = useRef<number>(0);
  const lastLongPressHandledAtRef = useRef<number>(0);
  const lastMapClickHandledAtRef = useRef<number>(0);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const triggerLongPressRef = useRef<(clientX: number, clientY: number) => void>(() => {});
  const isValidGeoLatLng = (lat: number, lon: number): boolean =>
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;
  const [longPressPin, setLongPressPin] = useState<{
    screenX: number;
    screenY: number;
    lat: number;
    lon: number;
    easting: number;
    northing: number;
  } | null>(null);
  const [longPressSavedFeedback, setLongPressSavedFeedback] = useState(false);

  const effectiveRasterOpacity = clampRasterOpacity(
    typeof rasterOpacity === 'number' ? rasterOpacity : (layers.rasterOverlayOpacity ?? 1.0)
  );
  const layerStackSpec = computeMapLayerStackSpec(
    activeOnlineMap,
    activeRasterMap,
    effectiveRasterOpacity
  );
  const effectiveOnlineProvider =
    activeOnlineMap?.onlineTileProvider || onlineTileProvider || 'opentopomap';

  const isDesktopPwa =
    typeof window !== 'undefined' &&
    window.innerWidth >= 1024 &&
    !(typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()) &&
    !(typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

  const effectiveShowTerrainHillshade = Boolean(isDesktopPwa && layers?.showTerrainHillshadeOverlay);
  const effectiveShowWaymarkedTrails = Boolean(isDesktopPwa && layers?.showWaymarkedTrailsOverlay);

  // Active Map Interaction Configuration (scrollWheelZoom, touchZoom, dragging, doubleClickZoom all true)
  const interactionConfig = createMapInteractionConfig({
    ...mapOptions,
    scrollWheelZoom: mapOptions?.scrollWheelZoom ?? scrollWheelZoom,
    doubleClickZoom: mapOptions?.doubleClickZoom ?? doubleClickZoom,
    touchZoom: mapOptions?.touchZoom ?? touchZoom,
    dragging: mapOptions?.dragging ?? dragging,
  });

  // Keep synchronous ref to latest onlineCamera so rapid mousemove / wheel events never read stale state
  const latestOnlineCameraRef = useRef(onlineCamera);
  latestOnlineCameraRef.current = onlineCamera;

  const onLocationFoundRef = useRef(onLocationFound);
  onLocationFoundRef.current = onLocationFound;
  const onLocationErrorRef = useRef(onLocationError);
  onLocationErrorRef.current = onLocationError;
  const onFlyToLatLonRef = useRef(onFlyToLatLon);
  onFlyToLatLonRef.current = onFlyToLatLon;
  const onPanToLatLonRef = useRef(onPanToLatLon);
  onPanToLatLonRef.current = onPanToLatLon;
  const onMapDragStartRef = useRef(onMapDragStart);
  onMapDragStartRef.current = onMapDragStart;
  const onMapSingleTapRef = useRef(onMapSingleTap);
  onMapSingleTapRef.current = onMapSingleTap;
  const geoCtrlRef = useRef<ReturnType<typeof createLeafletGeolocationController> | null>(null);

  // Persistent Leaflet marker & circle refs + live DOM element refs for zero-latency
  // reactive updates inside map.on('locationfound', ...) without waiting for React batching or user panning
  const gpsLeafletMarkerRef = useRef<ReactiveLeafletGpsMarker | null>(null);
  const gpsLeafletCircleRef = useRef<ReactiveLeafletGpsCircle | null>(null);
  const gpsOverlayDomRef = useRef<HTMLDivElement | null>(null);
  const gpsMarkerDomRef = useRef<HTMLDivElement | null>(null);
  const gpsAccuracyCircleDomRef = useRef<HTMLDivElement | null>(null);
  const gpsAccuracySvgRef = useRef<SVGSVGElement | null>(null);
  const gpsAccuracySvgCircleRef = useRef<SVGCircleElement | null>(null);
  const headingUpOuterWrapperRef = useRef<HTMLDivElement | null>(null);
  const leafletMapPaneRef = useRef<HTMLDivElement | null>(null);
  const liveContinuousHeadingRef = useRef<number | null>(
    compassHeading !== null && Number.isFinite(compassHeading) ? compassHeading : null
  );

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight - 52 : 720,
  }));

  const [vectorLabels, setVectorLabels] = useState<VectorLabelVisibilitySettings>(() =>
    loadVectorLabelVisibilitySettings()
  );
  useEffect(() => {
    return subscribeVectorLabelVisibilitySettings((nextLabels) => {
      setVectorLabels(nextLabels);
    });
  }, []);

  // Keep synchronous projection context ref so imperative locationfound DOM updates always project accurately
  const latestGpsProjectionContextRef = useRef({
    containerSize,
    activeRasterMap,
    isOnlineTopoMap,
    mapImageSrc,
    onlineCamera,
    calibration,
    currentDatum,
    mapTransform,
    mapOrientationMode,
    compassHeading,
  });
  latestGpsProjectionContextRef.current = {
    containerSize,
    activeRasterMap,
    isOnlineTopoMap,
    mapImageSrc,
    onlineCamera,
    calibration,
    currentDatum,
    mapTransform,
    mapOrientationMode,
    compassHeading,
  };

  const syncGpsMarkerDomImperatively = useCallback((e: GpsLocationFoundEvent | null) => {
    if (!e) return;
    const overlayEl = gpsOverlayDomRef.current;
    if (!overlayEl) return;

    const ctx = latestGpsProjectionContextRef.current;
    const cw = containerRef.current?.clientWidth || ctx.containerSize.width || 1280;
    const ch = containerRef.current?.clientHeight || ctx.containerSize.height || 720;
    const hasRasterOverlayNow = Boolean(
      ctx.activeRasterMap !== null || (!ctx.isOnlineTopoMap && Boolean(ctx.mapImageSrc))
    );
    const liveOnlineCam = latestOnlineCameraRef.current || ctx.onlineCamera;
    const useOnlineCameraProjection = Boolean(
      ctx.isOnlineTopoMap && !hasRasterOverlayNow && liveOnlineCam
    );

    const lat = Number(e.latlng?.lat ?? e.latitude);
    const lon = Number(e.latlng?.lng ?? e.longitude);
    const accuracy = Math.max(1, Number.isFinite(e.accuracy) ? e.accuracy : 15);

    let gpsScreen = { x: cw / 2, y: ch / 2 };
    if (useOnlineCameraProjection && liveOnlineCam) {
      gpsScreen = onlineCameraLatLonToScreen(lat, lon, liveOnlineCam, cw, ch);
    } else {
      const [calEasting, calNorthing] = latLonToUtm(
        lat,
        lon,
        ctx.calibration.zone || 49,
        (ctx.calibration.hemisphere || 'S') !== 'N',
        ctx.currentDatum
      );
      const [px, py] = utmToPixel(calEasting, calNorthing, ctx.calibration);
      gpsScreen = {
        x: ctx.mapTransform.x + px * ctx.mapTransform.scale,
        y: ctx.mapTransform.y + py * ctx.mapTransform.scale,
      };
    }

    const radiusPx = computeGpsAccuracyRadiusPixels(lat, accuracy, {
      isOnlineTopoMap: useOnlineCameraProjection,
      onlineZoom: liveOnlineCam?.zoom ?? 16,
      calibration: ctx.calibration,
      rasterScale: ctx.mapTransform.scale,
    });

    const effHeading =
      ctx.compassHeading !== null && Number.isFinite(ctx.compassHeading)
        ? ctx.compassHeading
        : typeof e.heading === 'number' && Number.isFinite(e.heading)
        ? e.heading
        : null;
    const spec = computeHeadingUpTransformSpec(
      ctx.mapOrientationMode,
      effHeading,
      gpsScreen,
      { width: cw, height: ch }
    );

    overlayEl.style.left = `${gpsScreen.x + spec.padX}px`;
    overlayEl.style.top = `${gpsScreen.y + spec.padY}px`;
    overlayEl.setAttribute('data-lat', String(lat));
    overlayEl.setAttribute('data-lon', String(lon));
    overlayEl.setAttribute('data-accuracy-meters', String(accuracy));
    overlayEl.setAttribute('data-utm-easting', String(e.utmEasting));
    overlayEl.setAttribute('data-utm-northing', String(e.utmNorthing));

    const markerEl = gpsMarkerDomRef.current;
    if (markerEl) {
      markerEl.setAttribute('data-lat', String(lat));
      markerEl.setAttribute('data-lon', String(lon));
    }

    const circleEl = gpsAccuracyCircleDomRef.current;
    const svgDiameter = Math.max(4, Math.ceil(radiusPx * 2 + 8));
    const halfDiameter = svgDiameter / 2;
    if (circleEl) {
      circleEl.setAttribute('data-radius-meters', String(accuracy));
      circleEl.setAttribute('data-radius-pixels', String(Number(radiusPx.toFixed(2))));
      circleEl.style.width = `${svgDiameter}px`;
      circleEl.style.height = `${svgDiameter}px`;
      circleEl.style.marginLeft = `-${halfDiameter}px`;
      circleEl.style.marginTop = `-${halfDiameter}px`;
    }
    const svgEl = gpsAccuracySvgRef.current;
    if (svgEl) {
      svgEl.setAttribute('width', String(svgDiameter));
      svgEl.setAttribute('height', String(svgDiameter));
      svgEl.setAttribute('viewBox', `0 0 ${svgDiameter} ${svgDiameter}`);
    }
    const svgCircleEl = gpsAccuracySvgCircleRef.current;
    if (svgCircleEl) {
      svgCircleEl.setAttribute('cx', String(halfDiameter));
      svgCircleEl.setAttribute('cy', String(halfDiameter));
      svgCircleEl.setAttribute('r', String(Math.max(0.5, radiusPx)));
    }
  }, []);

  const syncGpsMarkerDomRef = useRef(syncGpsMarkerDomImperatively);
  syncGpsMarkerDomRef.current = syncGpsMarkerDomImperatively;

  const applyOuterWrapperBearingImperatively = useCallback(
    (continuousHeadingDeg: number | null, forceMode?: MapOrientationMode) => {
      const mode = forceMode ?? latestGpsProjectionContextRef.current.mapOrientationMode;
      const isHeadingUp = mode === 'heading_up';
      const safeContinuous =
        continuousHeadingDeg !== null && Number.isFinite(continuousHeadingDeg)
          ? continuousHeadingDeg
          : 0;
      const normBearing = ((safeContinuous % 360) + 360) % 360;
      const rotDeg = isHeadingUp ? -safeContinuous : 0;
      const transformStr = isHeadingUp ? `rotate(${rotDeg.toFixed(2)}deg)` : 'rotate(0deg)';

      const outerEl = headingUpOuterWrapperRef.current;
      if (outerEl) {
        outerEl.style.transform = transformStr;
        outerEl.style.transformOrigin = 'center center';
        outerEl.setAttribute('data-rotation-deg', String(rotDeg));
        outerEl.setAttribute('data-bearing-deg', String(normBearing));
        outerEl.setAttribute('data-cumulative-heading-deg', String(safeContinuous));
      }
      const paneEl = leafletMapPaneRef.current;
      if (paneEl) {
        // NEVER apply CSS transform: rotate() directly to .leaflet-map-pane
        paneEl.style.transform = 'none';
        paneEl.setAttribute('data-rotation-deg', String(rotDeg));
        paneEl.setAttribute('data-bearing-deg', String(normBearing));
      }
      const containerEl = containerRef.current;
      if (containerEl && continuousHeadingDeg !== null && Number.isFinite(continuousHeadingDeg)) {
        containerEl.setAttribute('data-compass-heading', String(normBearing));
        containerEl.setAttribute('data-bearing-deg', String(normBearing));
      }
    },
    []
  );
  const applyOuterWrapperBearingRef = useRef(applyOuterWrapperBearingImperatively);
  applyOuterWrapperBearingRef.current = applyOuterWrapperBearingImperatively;

  useLayoutEffect(() => {
    if (!gpsLocation) {
      gpsLeafletMarkerRef.current = null;
      gpsLeafletCircleRef.current = null;
      return;
    }
    if (gpsLeafletMarkerRef.current && gpsLeafletCircleRef.current) {
      gpsLeafletMarkerRef.current.setLatLng(gpsLocation.latlng);
      gpsLeafletCircleRef.current
        .setLatLng(gpsLocation.latlng)
        .setRadius(gpsLocation.accuracy);
    } else {
      const updated = applyReactiveGpsLocationUpdate(
        {
          marker: gpsLeafletMarkerRef.current,
          circle: gpsLeafletCircleRef.current,
        },
        gpsLocation
      );
      gpsLeafletMarkerRef.current = updated.marker;
      gpsLeafletCircleRef.current = updated.circle;
    }
    syncGpsMarkerDomRef.current(gpsLocation);
  }, [gpsLocation, mapOrientationMode, onlineCamera, mapTransform, containerSize]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateDims = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setContainerSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };
    updateDims();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateDims);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, []);

  // Attach Leaflet-compatible Geolocation & FlyTo API onto containerRef.current._leaflet_map
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const geoCtrl = createLeafletGeolocationController({
      datum: currentDatum,
      onSetView: (lat, lon, maxZoom) => {
        const targetZoom = Math.min(maxZoom || 16, 16);
        latestOnlineCameraRef.current = {
          centerLat: lat,
          centerLon: lon,
          zoom: targetZoom,
        };
        if (onFlyToLatLonRef.current) {
          onFlyToLatLonRef.current(lat, lon, targetZoom);
        }
      },
      onStopLocate: () => {
        gpsLeafletMarkerRef.current = null;
        gpsLeafletCircleRef.current = null;
      },
      createLeafletMarker: (center, iconSpec) => {
        try {
          const leafletNs =
            typeof window !== 'undefined'
              ? (window as unknown as { L?: typeof import('leaflet') }).L
              : undefined;
          if (
            leafletNs &&
            typeof leafletNs.marker === 'function' &&
            typeof leafletNs.divIcon === 'function'
          ) {
            const divIcon = leafletNs.divIcon({
              html: iconSpec.html,
              className: iconSpec.className,
              iconSize: iconSpec.iconSize,
              iconAnchor: iconSpec.iconAnchor,
              popupAnchor: iconSpec.popupAnchor,
            });
            return leafletNs.marker(center, { icon: divIcon });
          }
          return { center, iconSpec };
        } catch {
          return { center, iconSpec };
        }
      },
      createLeafletCircle: (center, spec) => {
        try {
          const leafletNs =
            typeof window !== 'undefined'
              ? (window as unknown as { L?: typeof import('leaflet') }).L
              : undefined;
          // Explicitly use L.circle([lat, lon], { radius: accuracyInMeters }) — NEVER L.circleMarker
          if (leafletNs && typeof leafletNs.circle === 'function') {
            return leafletNs.circle(center, {
              radius: spec.radius,
              color: spec.color,
              fillColor: spec.fillColor,
              fillOpacity: spec.fillOpacity,
              weight: spec.weight,
              dashArray: spec.dashArray,
            });
          }
          return spec;
        } catch {
          return spec;
        }
      },
    });

    const handleFound = (e: GpsLocationFoundEvent) => {
      // Fix 2: REACTIVE MARKER RE-RENDER inside map.on('locationfound', ...)
      // If marker & circle already exist, explicitly call marker.setLatLng(e.latlng) and
      // circle.setLatLng(e.latlng).setRadius(e.accuracy) immediately without waiting for React state batching.
      const marker = gpsLeafletMarkerRef.current;
      const circle = gpsLeafletCircleRef.current;
      if (marker && circle) {
        marker.setLatLng(e.latlng);
        circle.setLatLng(e.latlng).setRadius(e.accuracy);
      } else {
        const updated = applyReactiveGpsLocationUpdate(
          {
            marker: gpsLeafletMarkerRef.current,
            circle: gpsLeafletCircleRef.current,
          },
          e
        );
        gpsLeafletMarkerRef.current = updated.marker;
        gpsLeafletCircleRef.current = updated.circle;
      }

      // Synchronously update live DOM marker and accuracy circle coordinates & radius in-place
      // so the marker visually snaps to the accurate coordinate immediately without waiting for user panning.
      syncGpsMarkerDomRef.current(e);

      onLocationFoundRef.current?.({ ...e });
    };
    const handleError = (ev: GpsLocationErrorEvent) => {
      onLocationErrorRef.current?.(ev);
    };

    const handleDragStart = () => {
      onMapDragStartRef.current?.();
    };

    const handleMapClick = (ev: { clientX: number; clientY: number }) => {
      try {
        const now = Date.now();
        if (now - lastMapClickHandledAtRef.current < 120) return;
        if (!ev || !Number.isFinite(ev.clientX) || !Number.isFinite(ev.clientY)) return;
        lastMapClickHandledAtRef.current = now;
        onMapSingleTapRef.current?.(ev);
      } catch (err) {
        console.warn('[LANDNAV] Map click listener error:', err);
      }
    };

    geoCtrl.on('locationfound', handleFound);
    geoCtrl.on('locationerror', handleError);
    geoCtrl.on('dragstart', handleDragStart);
    geoCtrl.on('click', handleMapClick);
    geoCtrlRef.current = geoCtrl;

    const leafletBridge = {
      options: {
        preferCanvas: true,
        rotate: true,
        bearing: 0,
        keepBuffer: 4,
      },
      _preferCanvas: true,
      _rotate: true,
      _bearing: 0,
      _cumulativeBearing: 0,
      locate: (options?: Partial<GpsLocateOptions>) =>
        geoCtrl.locate({
          ...DEFAULT_GPS_LOCATE_OPTIONS,
          ...options,
          watch: options?.watch ?? true,
          enableHighAccuracy: options?.enableHighAccuracy ?? true,
          maximumAge: options?.maximumAge ?? 0,
        }),
      stopLocate: () => {
        gpsLeafletMarkerRef.current = null;
        gpsLeafletCircleRef.current = null;
        return geoCtrl.stopLocate();
      },
      on: geoCtrl.on,
      off: geoCtrl.off,
      fireLocationFound: geoCtrl.fireLocationFound,
      fireLocationError: geoCtrl.fireLocationError,
      fireDragStart: () => geoCtrl.fireDragStart(),
      fireClick: (ev: { clientX: number; clientY: number }) => geoCtrl.fireClick(ev),
      fireMove: geoCtrl.fireMove,
      getLastLocateOptions: geoCtrl.getLastLocateOptions,
      getActiveMarker: () => gpsLeafletMarkerRef.current || geoCtrl.getActiveMarker(),
      getActiveCircle: () => gpsLeafletCircleRef.current || geoCtrl.getActiveCircle(),
      getZoom: () => latestOnlineCameraRef.current?.zoom ?? 16,
      getSize: () => {
        const cw = el.clientWidth || window.innerWidth || 1280;
        const ch = el.clientHeight || window.innerHeight || 720;
        const spec = computeHeadingUpTransformSpec('heading_up', 0, null, {
          width: cw,
          height: ch,
        });
        return spec.interceptedMapSize;
      },
      setBearing: (bearingDeg: number) => {
        const safeBearing = Number.isFinite(bearingDeg) ? bearingDeg : 0;
        liveContinuousHeadingRef.current = safeBearing;
        leafletBridge._cumulativeBearing = safeBearing;
        leafletBridge._bearing = ((safeBearing % 360) + 360) % 360;
        leafletBridge.options.bearing = leafletBridge._bearing;
        applyOuterWrapperBearingRef.current(safeBearing);
      },
      getBearing: () => leafletBridge._bearing,
      getCumulativeBearing: () => leafletBridge._cumulativeBearing,
      resetNorth: () => {
        liveContinuousHeadingRef.current = 0;
        leafletBridge._cumulativeBearing = 0;
        leafletBridge._bearing = 0;
        leafletBridge.options.bearing = 0;
        applyOuterWrapperBearingRef.current(0, 'north_up');
      },
      getCenter: () => ({
        lat: latestOnlineCameraRef.current?.centerLat ?? 0,
        lng: latestOnlineCameraRef.current?.centerLon ?? 0,
      }),
      panTo: (
        latlng: [number, number] | { lat: number; lng: number },
        options?: { animate?: boolean; duration?: number }
      ) => {
        const lat = Array.isArray(latlng) ? latlng[0] : latlng.lat;
        const lon = Array.isArray(latlng) ? latlng[1] : latlng.lng;
        onPanToLatLonRef.current?.(lat, lon, options);
      },
      flyTo: (latlng: [number, number] | { lat: number; lng: number }, zoom?: number) => {
        const lat = Array.isArray(latlng) ? latlng[0] : latlng.lat;
        const lon = Array.isArray(latlng) ? latlng[1] : latlng.lng;
        onFlyToLatLonRef.current?.(lat, lon, zoom ?? Math.max(leafletBridge.getZoom(), 16));
      },
      setView: (latlng: [number, number] | { lat: number; lng: number }, zoom?: number) => {
        const lat = Array.isArray(latlng) ? latlng[0] : latlng.lat;
        const lon = Array.isArray(latlng) ? latlng[1] : latlng.lng;
        onFlyToLatLonRef.current?.(lat, lon, zoom ?? Math.max(leafletBridge.getZoom(), 16));
      },
    };

    (el as unknown as { _leaflet_map?: typeof leafletBridge })._leaflet_map = leafletBridge;
    if (typeof window !== 'undefined') {
      (window as unknown as { __LANDNAV_MAP_INSTANCE__?: typeof leafletBridge }).__LANDNAV_MAP_INSTANCE__ =
        leafletBridge;
    }

    return () => {
      geoCtrl.stopLocate();
      geoCtrl.off('locationfound', handleFound);
      geoCtrl.off('locationerror', handleError);
      geoCtrl.off('dragstart', handleDragStart);
      geoCtrl.off('click', handleMapClick);
      if (geoCtrlRef.current === geoCtrl) {
        geoCtrlRef.current = null;
      }
    };
  }, [currentDatum]);

  // Synchronous drag anchor ref for zero-jitter, 1:1 Web Mercator panning on Online Maps
  const onlinePanOriginRef = useRef<{
    startClientX: number;
    startClientY: number;
    startCamera: { centerLat: number; centerLon: number; zoom: number };
  } | null>(null);
  const rasterPanOriginRef = useRef<{
    startClientX: number;
    startClientY: number;
    startMapX: number;
    startMapY: number;
  } | null>(null);

  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const isCutDivideSplitActive = isCutDivideSplitModeActive(activeTool);

  // Ruler state: startPoint tracked synchronously via useRef to prevent stale closures,
  // paired with functional React state updates for rendering Point A, live/locked Point B, and Tooltip
  const rulerStartPointRef = useRef<TacticalPoint | null>(null);
  const [rulerPoints, setRulerPoints] = useState<TacticalPoint[]>([]);
  const [tempRulerEnd, setTempRulerEnd] = useState<TacticalPoint | null>(null);

  // Hover point for live route/area rubber-band preview
  const [hoverPoint, setHoverPoint] = useState<TacticalPoint | null>(null);

  // Locked Geographic Center for On-Map Print Bounding Box (draggable position, locked dimensions)
  const [printBoxCenterUtm, setPrintBoxCenterUtm] = useState<[number, number] | null>(null);
  const printBoxCenterRef = useRef<[number, number] | null>(null);
  printBoxCenterRef.current = printBoxCenterUtm;

  const resolveCurrentViewportCenterUtm = useCallback((): {
    centerUtm: [number, number];
    zone: number;
    hemisphere: 'N' | 'S';
  } => {
    if (isOnlineTopoMap && !activeRasterMap && latestOnlineCameraRef.current) {
      const cam = latestOnlineCameraRef.current;
      const autoZ = detectUtmZoneFromLatLon(cam.centerLat, cam.centerLon);
      const [e, n] = latLonToUtm(
        cam.centerLat,
        cam.centerLon,
        autoZ.zone,
        autoZ.hemisphere === 'S',
        currentDatum
      );
      return {
        centerUtm: [Math.round(e), Math.round(n)],
        zone: autoZ.zone,
        hemisphere: autoZ.hemisphere,
      };
    }
    const vpW =
      containerRef.current?.clientWidth ||
      (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const vpH =
      containerRef.current?.clientHeight ||
      (typeof window !== 'undefined' ? window.innerHeight - 80 : 760);
    const safeScale = Math.max(0.05, mapTransform.scale || 1);
    const mx = (vpW / 2 - mapTransform.x) / safeScale;
    const my = (vpH / 2 - mapTransform.y) / safeScale;
    const [e, n] = pixelToUtm(mx, my, calibration);
    return {
      centerUtm: [Math.round(e), Math.round(n)],
      zone: calibration.zone || 49,
      hemisphere: (calibration.hemisphere || 'S') === 'N' ? 'N' : 'S',
    };
  }, [isOnlineTopoMap, activeRasterMap, currentDatum, mapTransform, calibration]);

  const applyPrintBoxFitBounds = useCallback(
    (
      targetCenterUtm: [number, number],
      nextPaper: 'A4' | 'A3',
      nextOrient: 'landscape' | 'portrait',
      nextScale: FixedTacticalPrintScale
    ) => {
      const vpW =
        containerRef.current?.clientWidth ||
        (typeof window !== 'undefined' ? window.innerWidth : 1280);
      const vpH =
        containerRef.current?.clientHeight ||
        (typeof window !== 'undefined' ? window.innerHeight - 80 : 760);
      const isOnlineOnly = Boolean(isOnlineTopoMap && !activeRasterMap);
      const vpInfo = resolveCurrentViewportCenterUtm();

      const fitted = fitMapViewportToPrintBoundingBox({
        paperSize: nextPaper,
        orientation: nextOrient,
        scaleRatio: nextScale,
        centerUtm: targetCenterUtm,
        viewportWidth: vpW,
        viewportHeight: vpH,
        isOnlineOnlyMode: isOnlineOnly,
        calibration,
        utmZone: vpInfo.zone,
        hemisphere: vpInfo.hemisphere,
        datum: currentDatum,
      });

      if (isOnlineOnly) {
        onCancelFlyTo?.();
        onChangeOnlineCamera?.(fitted.onlineCamera);
      } else {
        setMapTransform(fitted.mapTransform);
      }
    },
    [
      isOnlineTopoMap,
      activeRasterMap,
      resolveCurrentViewportCenterUtm,
      calibration,
      currentDatum,
      onCancelFlyTo,
      onChangeOnlineCamera,
      setMapTransform,
    ]
  );

  const applyPrintBoxFitBoundsRef = useRef(applyPrintBoxFitBounds);
  applyPrintBoxFitBoundsRef.current = applyPrintBoxFitBounds;

  const resolveCurrentViewportCenterUtmRef = useRef(resolveCurrentViewportCenterUtm);
  resolveCurrentViewportCenterUtmRef.current = resolveCurrentViewportCenterUtm;

  const lastFittedPrintParamsRef = useRef<string | null>(null);

  // Instruction 3: Automatically zoom in/out (map.fitBounds) when Print Mode opens or Paper Size / Orientation / Scale changes
  useEffect(() => {
    if (!isPrintModeActive) {
      if (printBoxCenterRef.current !== null) {
        setPrintBoxCenterUtm(null);
      }
      lastFittedPrintParamsRef.current = null;
      return;
    }

    const normScale = normalizeFixedTacticalPrintScale(printScaleRatio);
    const activeCenter =
      printBoxCenterRef.current || resolveCurrentViewportCenterUtmRef.current().centerUtm;

    if (!printBoxCenterRef.current) {
      setPrintBoxCenterUtm(activeCenter);
    }

    const fitKey = `${printPaperSize}_${printOrientation}_${normScale}_${activeCenter[0]}_${activeCenter[1]}`;
    if (lastFittedPrintParamsRef.current === fitKey) {
      return;
    }
    lastFittedPrintParamsRef.current = fitKey;

    applyPrintBoxFitBoundsRef.current(
      activeCenter,
      printPaperSize,
      printOrientation,
      normScale
    );
  }, [
    isPrintModeActive,
    printPaperSize,
    printOrientation,
    printScaleRatio,
  ]);

  // Right-Click Context Menu state, Spatial Clipboard, & In-Place Editing state
  const [contextMenu, setContextMenu] = useState<CanvasContextMenuState | null>(null);
  const [rightClickedFeature, setRightClickedFeature] = useState<RightClickedSpatialFeature | null>(null);
  const [clipboardData, setClipboardData] = useState<SpatialClipboardData | null>(null);
  const [inPlaceRenameState, setInPlaceRenameState] = useState<{
    feature: RightClickedSpatialFeature;
    draftName: string;
    fallbackScreenX: number;
    fallbackScreenY: number;
  } | null>(null);
  const [showAdvancedContextMenu, setShowAdvancedContextMenu] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const inPlacePopupRef = useRef<HTMLDivElement>(null);
  const inPlaceInputRef = useRef<HTMLInputElement>(null);
  const [copiedCoordFeedback, setCopiedCoordFeedback] = useState(false);
  const [rcInlineTab, setRcInlineTab] = useState<'edit_wp' | 'new_wp' | 'edit_route' | 'edit_area'>('new_wp');
  const [rcSavedFeedback, setRcSavedFeedback] = useState<string | null>(null);

  // Inline Waypoint/Landmark edit draft
  const [rcWpDraft, setRcWpDraft] = useState<{
    id: string;
    name: string;
    category: MapWaypoint['category'];
    utmEasting: number;
    utmNorthing: number;
    elevationMeters: number | null;
    description: string;
    color: string;
    size: number;
    isCustom: boolean;
  } | null>(null);

  // Inline New Waypoint/Landmark draft at right-clicked coordinate
  const [rcNewWpDraft, setRcNewWpDraft] = useState<{
    name: string;
    targetType: 'waypoint' | 'landmark';
    category: MapWaypoint['category'];
    utmEasting: number;
    utmNorthing: number;
    elevationMeters: number | null;
    description: string;
    color: string;
    size: number;
  }>({
    name: 'WP Baru',
    targetType: 'waypoint',
    category: 'post',
    utmEasting: 675000,
    utmNorthing: 9146000,
    elevationMeters: null,
    description: '',
    color: '#f59e0b',
    size: DEFAULT_WAYPOINT_SIZE,
  });

  // Inline Route/Track edit draft
  const [rcRouteDraft, setRcRouteDraft] = useState<{
    id: string;
    name: string;
    lineType: NonNullable<TacticalRoute['lineType']>;
    color: string;
    size: number;
    vertexIndex: number;
    vertexEasting: number;
    vertexNorthing: number;
  } | null>(null);

  // Inline Area edit draft
  const [rcAreaDraft, setRcAreaDraft] = useState<{
    id: string;
    name: string;
    color: string;
    size: number;
  } | null>(null);

  // Trigger re-render when online OpenTopoMap tiles finish loading (coalesced to 100ms)
  const [tileLoadTick, setTileLoadTick] = useState(0);
  const tileTickTimerRef = useRef<number | null>(null);
  const scheduleTileLoadTick = useCallback(() => {
    if (tileTickTimerRef.current !== null) return;
    tileTickTimerRef.current = window.setTimeout(() => {
      tileTickTimerRef.current = null;
      setTileLoadTick((prev) => (prev + 1) % 100000);
    }, 100);
  }, []);

  // Automatically clear transient tile errors when network connectivity returns
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnlineRestore = () => {
      let clearedAny = false;
      for (const [key, cacheEntry] of openTopoTileCache.entries()) {
        if (cacheEntry.status === 'error') {
          if (cacheEntry.blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            try {
              URL.revokeObjectURL(cacheEntry.blobUrl);
            } catch {
              // ignore
            }
          }
          openTopoTileCache.delete(key);
          clearedAny = true;
        }
      }
      if (clearedAny) {
        scheduleTileLoadTick();
      }
    };
    window.addEventListener('online', handleOnlineRestore);
    return () => window.removeEventListener('online', handleOnlineRestore);
  }, [scheduleTileLoadTick]);

  // Image natural dimensions
  const [imgDim, setImgDim] = useState<{ w: number; h: number }>({ w: 2519, h: 3779 });

  // Lifecycle management for OfflineIndexedDbTileLayer (Z/X/Y IndexedDB tile packs)
  useEffect(() => {
    if (!activeRasterMap?.isOfflineTilePack) {
      if (offlineTileLayerRef.current) {
        const prevId = offlineTileLayerRef.current.packId;
        offlineTileLayerRef.current.revokeAllActiveObjectUrls();
        offlineTileLayerRef.current = null;
        clearOfflinePackTileImageCache(prevId);
      }
      return;
    }

    const packId = activeRasterMap.offlineTilePackId || activeRasterMap.id;
    const minZ = activeRasterMap.minNativeZoom ?? 10;
    const maxZ = activeRasterMap.maxNativeZoom ?? 15;
    const gBounds = activeRasterMap.calibration?.geoBounds;
    const boundsTuple: [[number, number], [number, number]] = gBounds
      ? [
          [gBounds.south, gBounds.west],
          [gBounds.north, gBounds.east],
        ]
      : [
          [-7.75, 112.5],
          [-7.65, 112.6],
        ];

    const tileLayer = createOfflineIndexedDbTileLayer({
      id: packId,
      name: activeRasterMap.title,
      basemapId: activeRasterMap.onlineTileProvider || 'opentopomap',
      bounds: boundsTuple,
      minZoom: minZ,
      maxZoom: maxZ,
      tileCount: 0,
      sizeBytes: 0,
      createdAt: Date.now(),
    });
    offlineTileLayerRef.current = tileLayer;

    return () => {
      tileLayer.revokeAllActiveObjectUrls();
      if (offlineTileLayerRef.current === tileLayer) {
        offlineTileLayerRef.current = null;
      }
      clearOfflinePackTileImageCache(packId);
    };
  }, [activeRasterMap]);

  // Load Map Image for Raster Overlay Layer (GeoPDF / GeoTIFF / Static Raster only)
  useEffect(() => {
    if (activeRasterMap?.isOfflineTilePack) {
      imageRef.current = null;
      setImgDim({
        w: calibration.widthPixels || 2048,
        h: calibration.heightPixels || 2048,
      });
      return;
    }
    const rasterSrc = activeRasterMap?.imageSrc || mapImageSrc;
    if (!rasterSrc) {
      imageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = rasterSrc;
    img.onload = () => {
      imageRef.current = img;
      const intrinsic = resolveIntrinsicCanvasDimensions(
        img,
        calibration.widthPixels || 2519,
        calibration.heightPixels || 3779
      );
      setImgDim({
        w: intrinsic.width,
        h: intrinsic.height,
      });
      renderCanvas();
    };
  }, [activeRasterMap, mapImageSrc, calibration.widthPixels, calibration.heightPixels]);

  // Transform screen coordinate to map pixel coordinate (supports both Raster & Online Camera Web Mercator)
  const screenToMap = useCallback(
    (screenX: number, screenY: number): { x: number; y: number } => {
      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );
      if (isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera) {
        const w = containerRef.current?.clientWidth || containerSize.width || window.innerWidth;
        const h = containerRef.current?.clientHeight || containerSize.height || window.innerHeight;
        const { lat, lon } = onlineCameraScreenToLatLon(screenX, screenY, onlineCamera, w, h);
        const [easting, northing] = latLonToUtm(
          lat,
          lon,
          calibration.zone || 49,
          (calibration.hemisphere || 'S') === 'S',
          currentDatum
        );
        const [px, py] = utmToPixel(easting, northing, calibration);
        return { x: px, y: py };
      }
      const mapX = (screenX - mapTransform.x) / mapTransform.scale;
      const mapY = (screenY - mapTransform.y) / mapTransform.scale;
      return { x: mapX, y: mapY };
    },
    [
      mapTransform,
      isOnlineTopoMap,
      activeRasterMap,
      mapImageSrc,
      onlineCamera,
      calibration,
      currentDatum,
      containerSize.width,
      containerSize.height,
    ]
  );

  // Transform map pixel coordinate to screen coordinate (supports both Raster & Online Camera Web Mercator)
  const mapToScreen = useCallback(
    (mapX: number, mapY: number): { x: number; y: number } => {
      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );
      if (isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera) {
        const w = containerRef.current?.clientWidth || containerSize.width || window.innerWidth;
        const h = containerRef.current?.clientHeight || containerSize.height || window.innerHeight;
        const [easting, northing] = pixelToUtm(mapX, mapY, calibration);
        const { lat, lon } = utmToLatLon(
          easting,
          northing,
          calibration.zone || 49,
          (calibration.hemisphere || 'S') === 'S',
          currentDatum
        );
        return onlineCameraLatLonToScreen(lat, lon, onlineCamera, w, h);
      }
      const screenX = mapTransform.x + mapX * mapTransform.scale;
      const screenY = mapTransform.y + mapY * mapTransform.scale;
      return { x: screenX, y: screenY };
    },
    [
      mapTransform,
      isOnlineTopoMap,
      activeRasterMap,
      mapImageSrc,
      onlineCamera,
      calibration,
      currentDatum,
      containerSize.width,
      containerSize.height,
    ]
  );

  const currentGpsScreenPoint = useMemo<{ x: number; y: number } | null>(() => {
    if (!gpsLocation) return null;
    const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
    const ch = containerRef.current?.clientHeight || containerSize.height || 720;
    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );
    const useOnlineCameraProjection = Boolean(
      isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
    );
    if (useOnlineCameraProjection && onlineCamera) {
      return onlineCameraLatLonToScreen(
        gpsLocation.latitude,
        gpsLocation.longitude,
        onlineCamera,
        cw,
        ch
      );
    }
    const [calEasting, calNorthing] = latLonToUtm(
      gpsLocation.latitude,
      gpsLocation.longitude,
      calibration.zone || 49,
      (calibration.hemisphere || 'S') !== 'N',
      currentDatum
    );
    const [px, py] = utmToPixel(calEasting, calNorthing, calibration);
    return mapToScreen(px, py);
  }, [
    gpsLocation,
    containerSize,
    activeRasterMap,
    isOnlineTopoMap,
    mapImageSrc,
    onlineCamera,
    calibration,
    currentDatum,
    mapToScreen,
  ]);

  if (
    compassHeading !== null &&
    Number.isFinite(compassHeading) &&
    (liveContinuousHeadingRef.current === null || !Number.isFinite(liveContinuousHeadingRef.current))
  ) {
    liveContinuousHeadingRef.current = compassHeading;
  }

  const effectiveHeading =
    liveContinuousHeadingRef.current !== null && Number.isFinite(liveContinuousHeadingRef.current)
      ? liveContinuousHeadingRef.current
      : compassHeading !== null && Number.isFinite(compassHeading)
      ? compassHeading
      : gpsLocation && typeof gpsLocation.heading === 'number' && Number.isFinite(gpsLocation.heading)
      ? gpsLocation.heading
      : null;

  const headingUpTransformSpec = useMemo(() => {
    return computeHeadingUpTransformSpec(
      mapOrientationMode,
      effectiveHeading,
      null,
      containerSize
    );
  }, [mapOrientationMode, effectiveHeading, containerSize]);

  useEffect(() => {
    if (mapOrientationMode === 'north_up') {
      applyOuterWrapperBearingRef.current(0, 'north_up');
    } else {
      applyOuterWrapperBearingRef.current(effectiveHeading ?? 0, 'heading_up');
    }
  }, [mapOrientationMode, effectiveHeading]);

  // Helper to create a TacticalPoint from map pixel coordinate
  const createTacticalPoint = useCallback(
    (mapX: number, mapY: number): TacticalPoint => {
      const [easting, northing] = pixelToUtm(mapX, mapY, calibration);
      const { lat, lon } = utmToLatLon(
        easting,
        northing,
        calibration.zone,
        calibration.hemisphere === 'S'
      );
      return {
        x: mapX,
        y: mapY,
        easting,
        northing,
        lat,
        lon,
      };
    },
    [calibration]
  );

  // Render Canvas at Ultra-High DPI (2x SuperSampling minimum for razor-sharp on-screen display)
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !containerRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = containerRef.current.clientWidth || containerSize.width || 1280;
    const height = containerRef.current.clientHeight || containerSize.height || 720;
    const oversizeW = headingUpTransformSpec.oversizePx;
    const oversizeH = headingUpTransformSpec.oversizePx;
    const padX = headingUpTransformSpec.padX;
    const padY = headingUpTransformSpec.padY;

    // Handle high DPI display with 2x minimum supersampling (capped to keep oversized hypotenuse canvas fast)
    const rawDpr = Math.max(window.devicePixelRatio || 1, 2);
    const dpr = oversizeW * rawDpr > 3600 ? Math.max(1.25, 3600 / oversizeW) : rawDpr;
    const targetW = Math.round(oversizeW * dpr);
    const targetH = Math.round(oversizeH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, oversizeW, oversizeH);
    ctx.translate(padX, padY);

    // High Quality Image Interpolation (Bicubic High Resolution Rendering)
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Apply pan and zoom
    ctx.save();
    ctx.translate(mapTransform.x, mapTransform.y);
    ctx.scale(mapTransform.scale, mapTransform.scale);

    const logicalW = calibration.widthPixels || imgDim.w;
    const logicalH = calibration.heightPixels || imgDim.h;
    const hasOnlineBasemap = Boolean(
      activeOnlineMap !== null || isOnlineTopoMap || layers.showOnlineTopoOverlay
    );
    const hasRasterOverlay = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );

    // =========================================================================
    // LAYER 1 (Z-INDEX 10, TERENDAH): BASEMAP PETA ONLINE (MUTUALLY EXCLUSIVE)
    // =========================================================================
    const basemapCanvas = onlineBasemapCanvasRef.current;
    if (basemapCanvas && hasOnlineBasemap) {
      if (basemapCanvas.width !== targetW || basemapCanvas.height !== targetH) {
        basemapCanvas.width = targetW;
        basemapCanvas.height = targetH;
      }
      const bCtx = basemapCanvas.getContext('2d');
      if (bCtx) {
        bCtx.save();
        bCtx.scale(dpr, dpr);
        bCtx.clearRect(0, 0, oversizeW, oversizeH);
        bCtx.translate(padX, padY);
        bCtx.imageSmoothingEnabled = true;
        bCtx.imageSmoothingQuality = 'high';

        if (isOnlineTopoMap && !hasRasterOverlay && onlineCamera) {
          // Mode Peta Online Mandiri (Web Mercator Camera) with Hypotenuse Tile Over-Fetching
          bCtx.fillStyle =
            effectiveOnlineProvider === 'esri_world_imagery'
              ? '#0b192c'
              : effectiveOnlineProvider === 'terrain_hillshade'
              ? '#e8ece4'
              : effectiveOnlineProvider === 'rbi_big'
              ? '#f2efe9'
              : '#dbeafe';
          bCtx.fillRect(-padX, -padY, oversizeW, oversizeH);

          const maxNativeZoom = getProviderMaxNativeZoom(effectiveOnlineProvider);
          const zInt = Math.max(3, Math.min(maxNativeZoom, Math.round(onlineCamera.zoom)));
          const n = Math.pow(2, zInt);
          const safeLat = Math.max(-85, Math.min(85, onlineCamera.centerLat));
          const latRad = (safeLat * Math.PI) / 180;
          const centerTileX = ((onlineCamera.centerLon + 180) / 360) * n;
          const centerTileY =
            ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

          const tilePxSize = 256 * Math.pow(2, onlineCamera.zoom - zInt);
          // Over-fetch tiles across full hypotenuse-expanded size + keepBuffer so rotated corners are 100% filled
          const halfTilesX =
            Math.ceil(oversizeW / 2 / tilePxSize) + headingUpTransformSpec.keepBuffer;
          const halfTilesY =
            Math.ceil(oversizeH / 2 / tilePxSize) + headingUpTransformSpec.keepBuffer;

          const minTx = Math.floor(centerTileX) - halfTilesX;
          const maxTx = Math.floor(centerTileX) + halfTilesX;
          const minTy = Math.max(0, Math.floor(centerTileY) - halfTilesY);
          const maxTy = Math.min(n - 1, Math.floor(centerTileY) + halfTilesY);

          for (let tx = minTx; tx <= maxTx; tx++) {
            const wrappedTx = ((tx % n) + n) % n;
            for (let ty = minTy; ty <= maxTy; ty++) {
              const urls = buildTileUrlAndFallbacks(zInt, wrappedTx, ty, effectiveOnlineProvider);
              const tileSpec = {
                key: urls.cacheKey,
                url: urls.primaryUrl,
                fallbackUrl: urls.fallbackUrl,
              };
              const entry = getOrLoadOpenTopoTile(tileSpec, scheduleTileLoadTick);
              const drawX = width / 2 + (tx - centerTileX) * tilePxSize;
              const drawY = height / 2 + (ty - centerTileY) * tilePxSize;

              if (entry.status === 'loaded' && entry.img.naturalWidth > 0) {
                bCtx.drawImage(entry.img, drawX, drawY, tilePxSize + 0.5, tilePxSize + 0.5);
                if (urls.hillshadeUrl && urls.hillshadeKey) {
                  const hillEntry = getOrLoadOpenTopoTile(
                    {
                      key: urls.hillshadeKey,
                      url: urls.hillshadeUrl,
                      fallbackUrl: urls.hillshadeUrl,
                    },
                    scheduleTileLoadTick
                  );
                  if (hillEntry.status === 'loaded' && hillEntry.img.naturalWidth > 0) {
                    bCtx.save();
                    bCtx.globalCompositeOperation = 'multiply';
                    bCtx.globalAlpha = 0.42;
                    bCtx.drawImage(hillEntry.img, drawX, drawY, tilePxSize + 0.5, tilePxSize + 0.5);
                    bCtx.restore();
                  }
                }
              } else {
                let drewParentFallback = false;
                for (let dz = 1; dz <= Math.min(6, zInt - 3); dz++) {
                  const pZ = zInt - dz;
                  const scaleFactor = Math.pow(2, dz);
                  const pTx = Math.floor(wrappedTx / scaleFactor);
                  const pTy = Math.floor(ty / scaleFactor);
                  const pKey = `${effectiveOnlineProvider}-${pZ}-${pTx}-${pTy}`;
                  const pEntry = openTopoTileCache.get(pKey);
                  if (pEntry && pEntry.status === 'loaded' && pEntry.img.naturalWidth > 0) {
                    const subW = pEntry.img.naturalWidth / scaleFactor;
                    const subH = pEntry.img.naturalHeight / scaleFactor;
                    const subX = (wrappedTx % scaleFactor) * subW;
                    const subY = (ty % scaleFactor) * subH;
                    bCtx.drawImage(
                      pEntry.img,
                      subX,
                      subY,
                      subW,
                      subH,
                      drawX,
                      drawY,
                      tilePxSize + 0.5,
                      tilePxSize + 0.5
                    );
                    drewParentFallback = true;
                    break;
                  }
                }
                if (!drewParentFallback) {
                  bCtx.fillStyle =
                    effectiveOnlineProvider === 'terrain_hillshade'
                      ? '#e5e9e0'
                      : effectiveOnlineProvider === 'rbi_big'
                      ? entry.status === 'error'
                        ? '#ebe7df'
                        : '#f2efe9'
                      : '#e2e8f0';
                  bCtx.fillRect(drawX, drawY, tilePxSize, tilePxSize);
                  bCtx.strokeStyle =
                    entry.status === 'error'
                      ? 'rgba(148, 163, 184, 0.5)'
                      : 'rgba(148, 163, 184, 0.35)';
                  bCtx.lineWidth = 1;
                  bCtx.strokeRect(drawX, drawY, tilePxSize, tilePxSize);
                }
              }
            }
          }

          // Desktop PWA Exclusive Extra Overlays (guarded by isDesktopPwa)
          if (effectiveShowTerrainHillshade && effectiveOnlineProvider !== 'terrain_hillshade') {
            const hillZ = Math.min(16, zInt);
            const hillScale = Math.pow(2, zInt - hillZ);
            for (let tx = minTx; tx <= maxTx; tx++) {
              const wrappedTx = ((tx % n) + n) % n;
              const hillTx = Math.floor(wrappedTx / hillScale);
              for (let ty = minTy; ty <= maxTy; ty++) {
                const hillTy = Math.floor(ty / hillScale);
                const deskHillUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/${hillZ}/${hillTy}/${hillTx}`;
                const deskHillKey = `desktop-hillshade-${hillZ}-${hillTx}-${hillTy}`;
                const deskHillEntry = getOrLoadOpenTopoTile(
                  { key: deskHillKey, url: deskHillUrl, fallbackUrl: deskHillUrl },
                  scheduleTileLoadTick
                );
                if (deskHillEntry.status === 'loaded' && deskHillEntry.img.naturalWidth > 0) {
                  const drawX = width / 2 + (tx - centerTileX) * tilePxSize;
                  const drawY = height / 2 + (ty - centerTileY) * tilePxSize;
                  bCtx.save();
                  bCtx.globalCompositeOperation = 'multiply';
                  bCtx.globalAlpha = 0.45;
                  if (hillScale === 1) {
                    bCtx.drawImage(deskHillEntry.img, drawX, drawY, tilePxSize + 0.5, tilePxSize + 0.5);
                  } else {
                    const subW = deskHillEntry.img.naturalWidth / hillScale;
                    const subH = deskHillEntry.img.naturalHeight / hillScale;
                    const subX = (wrappedTx % hillScale) * subW;
                    const subY = (ty % hillScale) * subH;
                    bCtx.drawImage(
                      deskHillEntry.img,
                      subX,
                      subY,
                      subW,
                      subH,
                      drawX,
                      drawY,
                      tilePxSize + 0.5,
                      tilePxSize + 0.5
                    );
                  }
                  bCtx.restore();
                }
              }
            }
          }

          if (effectiveShowWaymarkedTrails) {
            const trailZ = Math.min(17, zInt);
            const trailScale = Math.pow(2, zInt - trailZ);
            for (let tx = minTx; tx <= maxTx; tx++) {
              const wrappedTx = ((tx % n) + n) % n;
              const trailTx = Math.floor(wrappedTx / trailScale);
              for (let ty = minTy; ty <= maxTy; ty++) {
                const trailTy = Math.floor(ty / trailScale);
                const trailUrl = `https://tile.waymarkedtrails.org/hiking/${trailZ}/${trailTx}/${trailTy}.png`;
                const trailKey = `desktop-waymarked-trails-${trailZ}-${trailTx}-${trailTy}`;
                const trailEntry = getOrLoadOpenTopoTile(
                  { key: trailKey, url: trailUrl, fallbackUrl: trailUrl },
                  scheduleTileLoadTick,
                  { optionalOverlay: true }
                );
                if (trailEntry.status === 'loaded' && trailEntry.img.naturalWidth > 0) {
                  const drawX = width / 2 + (tx - centerTileX) * tilePxSize;
                  const drawY = height / 2 + (ty - centerTileY) * tilePxSize;
                  bCtx.save();
                  bCtx.globalCompositeOperation = 'source-over';
                  bCtx.globalAlpha = 0.88;
                  if (trailScale === 1) {
                    bCtx.drawImage(trailEntry.img, drawX, drawY, tilePxSize + 0.5, tilePxSize + 0.5);
                  } else {
                    const subW = trailEntry.img.naturalWidth / trailScale;
                    const subH = trailEntry.img.naturalHeight / trailScale;
                    const subX = (wrappedTx % trailScale) * subW;
                    const subY = (ty % trailScale) * subH;
                    bCtx.drawImage(
                      trailEntry.img,
                      subX,
                      subY,
                      subW,
                      subH,
                      drawX,
                      drawY,
                      tilePxSize + 0.5,
                      tilePxSize + 0.5
                    );
                  }
                  bCtx.restore();
                }
              }
            }
          }

          // Dynamic DEM Contour Overlay (Marching Squares from cached Terrarium tiles at Z12+)
          if (layers.showContourOverlay) {
            const visibleContourTiles = getVisibleDemContourTilesForCamera(
              onlineCamera,
              {
                width,
                height,
                isHeadingUp: mapOrientationMode === 'heading_up',
              },
              MAX_VISIBLE_DEM_CONTOUR_TILES
            );
            if (visibleContourTiles.length > 0) {
              const contourLabels: ProjectedContourLabelCandidate[] = [];
              for (const ct of visibleContourTiles) {
                const cEntry = getOrLoadDemContourTile(
                  ct.z,
                  ct.x,
                  ct.y,
                  ct.interval,
                  scheduleTileLoadTick
                );
                if (cEntry.status === 'loaded' && cEntry.data) {
                  drawDemContourTileToContext(
                    bCtx,
                    cEntry.data,
                    ct.drawX,
                    ct.drawY,
                    ct.tilePxSize,
                    ct.tilePxSize,
                    {
                      strokeScale: 1,
                      collectLabels: contourLabels,
                    }
                  );
                }
              }
              if (contourLabels.length > 0) {
                drawDemContourLabels(bCtx, contourLabels, {
                  fontScale: 1,
                  minSpacingPx: 195,
                  bounds: {
                    left: -padX,
                    top: -padY,
                    right: width + padX,
                    bottom: height + padY,
                  },
                });
              }
            }
          }
        } else {
          // Mode Basemap Online di bawah Overlay Peta Raster (sinkron 1:1 dengan koordinat UTM Peta Raster + Hypotenuse Tile Over-Fetching)
          bCtx.fillStyle =
            effectiveOnlineProvider === 'terrain_hillshade'
              ? '#e8ece4'
              : effectiveOnlineProvider === 'rbi_big'
              ? '#f2efe9'
              : '#e2e8f0';
          bCtx.fillRect(-padX, -padY, oversizeW, oversizeH);
          bCtx.save();
          bCtx.translate(mapTransform.x, mapTransform.y);
          bCtx.scale(mapTransform.scale, mapTransform.scale);

          const vpMinPx = (-padX - mapTransform.x) / mapTransform.scale;
          const vpMaxPx = (width + padX - mapTransform.x) / mapTransform.scale;
          const vpMinPy = (-padY - mapTransform.y) / mapTransform.scale;
          const vpMaxPy = (height + padY - mapTransform.y) / mapTransform.scale;

          const visibleTiles = getVisibleOpenTopoTiles(
            calibration,
            { minPx: vpMinPx, maxPx: vpMaxPx, minPy: vpMinPy, maxPy: vpMaxPy },
            mapTransform.scale,
            effectiveOnlineProvider
          );

          for (const t of visibleTiles) {
            const entry = getOrLoadOpenTopoTile(t, scheduleTileLoadTick);
            if (entry.status === 'loaded' && entry.img.naturalWidth > 0) {
              bCtx.drawImage(entry.img, t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
              if (t.hillshadeUrl && t.hillshadeKey) {
                const hillEntry = getOrLoadOpenTopoTile(
                  {
                    key: t.hillshadeKey,
                    url: t.hillshadeUrl,
                    fallbackUrl: t.hillshadeUrl,
                  },
                  scheduleTileLoadTick
                );
                if (hillEntry.status === 'loaded' && hillEntry.img.naturalWidth > 0) {
                  bCtx.save();
                  bCtx.globalCompositeOperation = 'multiply';
                  bCtx.globalAlpha = 0.42;
                  bCtx.drawImage(hillEntry.img, t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
                  bCtx.restore();
                }
              }
            } else {
              bCtx.fillStyle = '#cbd5e1';
              bCtx.fillRect(t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
              bCtx.strokeStyle = 'rgba(100, 116, 139, 0.3)';
              bCtx.lineWidth = 1 / mapTransform.scale;
              bCtx.strokeRect(t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
            }
          }

          // Desktop PWA Exclusive Extra Overlays (Calibrated Raster Overlay Mode)
          if (effectiveShowTerrainHillshade && effectiveOnlineProvider !== 'terrain_hillshade') {
            for (const t of visibleTiles) {
              const hillZ = Math.min(16, t.z);
              const hillScale = Math.pow(2, t.z - hillZ);
              const hillTx = Math.floor(t.x / hillScale);
              const hillTy = Math.floor(t.y / hillScale);
              const deskHillUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/${hillZ}/${hillTy}/${hillTx}`;
              const deskHillKey = `desktop-hillshade-${hillZ}-${hillTx}-${hillTy}`;
              const deskHillEntry = getOrLoadOpenTopoTile(
                { key: deskHillKey, url: deskHillUrl, fallbackUrl: deskHillUrl },
                scheduleTileLoadTick
              );
              if (deskHillEntry.status === 'loaded' && deskHillEntry.img.naturalWidth > 0) {
                bCtx.save();
                bCtx.globalCompositeOperation = 'multiply';
                bCtx.globalAlpha = 0.45;
                if (hillScale === 1) {
                  bCtx.drawImage(deskHillEntry.img, t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
                } else {
                  const subW = deskHillEntry.img.naturalWidth / hillScale;
                  const subH = deskHillEntry.img.naturalHeight / hillScale;
                  const subX = (t.x % hillScale) * subW;
                  const subY = (t.y % hillScale) * subH;
                  bCtx.drawImage(
                    deskHillEntry.img,
                    subX,
                    subY,
                    subW,
                    subH,
                    t.pxLeft,
                    t.pyTop,
                    t.pxWidth,
                    t.pyHeight
                  );
                }
                bCtx.restore();
              }
            }
          }

          if (effectiveShowWaymarkedTrails) {
            for (const t of visibleTiles) {
              const trailZ = Math.min(17, t.z);
              const trailScale = Math.pow(2, t.z - trailZ);
              const trailTx = Math.floor(t.x / trailScale);
              const trailTy = Math.floor(t.y / trailScale);
              const trailUrl = `https://tile.waymarkedtrails.org/hiking/${trailZ}/${trailTx}/${trailTy}.png`;
              const trailKey = `desktop-waymarked-trails-${trailZ}-${trailTx}-${trailTy}`;
              const trailEntry = getOrLoadOpenTopoTile(
                { key: trailKey, url: trailUrl, fallbackUrl: trailUrl },
                scheduleTileLoadTick,
                { optionalOverlay: true }
              );
              if (trailEntry.status === 'loaded' && trailEntry.img.naturalWidth > 0) {
                bCtx.save();
                bCtx.globalCompositeOperation = 'source-over';
                bCtx.globalAlpha = 0.88;
                if (trailScale === 1) {
                  bCtx.drawImage(trailEntry.img, t.pxLeft, t.pyTop, t.pxWidth, t.pyHeight);
                } else {
                  const subW = trailEntry.img.naturalWidth / trailScale;
                  const subH = trailEntry.img.naturalHeight / trailScale;
                  const subX = (t.x % trailScale) * subW;
                  const subY = (t.y % trailScale) * subH;
                  bCtx.drawImage(
                    trailEntry.img,
                    subX,
                    subY,
                    subW,
                    subH,
                    t.pxLeft,
                    t.pyTop,
                    t.pxWidth,
                    t.pyHeight
                  );
                }
                bCtx.restore();
              }
            }
          }
          if (layers.showContourOverlay) {
            const contourTiles = getVisibleDemContourTilesForCalibration(
              calibration,
              { minPx: vpMinPx, maxPx: vpMaxPx, minPy: vpMinPy, maxPy: vpMaxPy },
              mapTransform.scale
            );
            const contourLabels: ProjectedContourLabelCandidate[] = [];
            for (const ct of contourTiles) {
              const cEntry = getOrLoadDemContourTile(
                ct.z,
                ct.x,
                ct.y,
                ct.interval,
                scheduleTileLoadTick
              );
              if (cEntry.status === 'loaded' && cEntry.data) {
                drawDemContourTileToContext(
                  bCtx,
                  cEntry.data,
                  ct.pxLeft,
                  ct.pyTop,
                  ct.pxWidth,
                  ct.pyHeight,
                  {
                    strokeScale: 1 / mapTransform.scale,
                    collectLabels: contourLabels,
                  }
                );
              }
            }
            if (contourLabels.length > 0) {
              drawDemContourLabels(bCtx, contourLabels, {
                fontScale: 1 / mapTransform.scale,
                minSpacingPx: 195,
              });
            }
          }
          bCtx.restore();
        }
        bCtx.restore();
      }
    }

    // =========================================================================
    // LAYER 2 (Z-INDEX 20, DI ATAS BASEMAP): OVERLAY PETA RASTER / OFFLINE TILE PACK
    // =========================================================================
    const rasterCanvas = rasterOverlayCanvasRef.current;
    if (rasterCanvas && hasRasterOverlay) {
      if (rasterCanvas.width !== targetW || rasterCanvas.height !== targetH) {
        rasterCanvas.width = targetW;
        rasterCanvas.height = targetH;
      }
      const rCtx = rasterCanvas.getContext('2d');
      if (rCtx) {
        rCtx.save();
        rCtx.scale(dpr, dpr);
        rCtx.clearRect(0, 0, oversizeW, oversizeH);
        rCtx.translate(padX, padY);
        rCtx.imageSmoothingEnabled = true;
        rCtx.imageSmoothingQuality = 'high';
        rCtx.translate(mapTransform.x, mapTransform.y);
        rCtx.scale(mapTransform.scale, mapTransform.scale);

        if (activeRasterMap?.isOfflineTilePack) {
          // Gaia-style Z/X/Y Offline Tile Pack loaded directly from IndexedDB (zero canvas stitching)
          const packId = activeRasterMap.offlineTilePackId || activeRasterMap.id;
          const packMinZoom = Math.max(0, Math.trunc(activeRasterMap.minNativeZoom ?? 10));
          const packMaxZoom = Math.max(
            packMinZoom,
            Math.trunc(activeRasterMap.maxNativeZoom ?? 15)
          );
          const MERCATOR_HALF_WORLD = 20037508.342789244;
          const MERCATOR_WORLD_SPAN = MERCATOR_HALF_WORLD * 2;
          const lonToMx = (lon: number) => (lon * MERCATOR_HALF_WORLD) / 180;
          const latToMy = (lat: number) => {
            const c = Math.max(-85.05112878, Math.min(85.05112878, lat));
            const r = (c * Math.PI) / 180;
            return (Math.log(Math.tan(Math.PI / 4 + r / 2)) * MERCATOR_HALF_WORLD) / Math.PI;
          };

          const gb =
            calibration.geoBounds ||
            (() => {
              const isSouthH = calibration.hemisphere !== 'N';
              const ul = utmToLatLon(
                calibration.upperLeftX,
                calibration.upperLeftY,
                calibration.zone || 49,
                isSouthH,
                calibration.datum
              );
              const lr = utmToLatLon(
                calibration.lowerRightX,
                calibration.lowerRightY,
                calibration.zone || 49,
                isSouthH,
                calibration.datum
              );
              return {
                north: Math.max(ul.lat, lr.lat),
                south: Math.min(ul.lat, lr.lat),
                east: Math.max(ul.lon, lr.lon),
                west: Math.min(ul.lon, lr.lon),
              };
            })();

          const mb = {
            minX: lonToMx(gb.west),
            maxX: lonToMx(gb.east),
            minY: latToMy(gb.south),
            maxY: latToMy(gb.north),
          };

          if (mb && mb.maxX > mb.minX && mb.maxY > mb.minY) {
            const mercW = mb.maxX - mb.minX;
            const mercH = mb.maxY - mb.minY;

            // Compute ideal Web Mercator zoom from current screen scale, clamped to [packMinZoom, 18]
            const screenPxPerMercMeter = (logicalW * mapTransform.scale) / mercW;
            const continuousZ = Math.log2(
              Math.max(1e-9, (screenPxPerMercMeter * MERCATOR_WORLD_SPAN) / 256)
            );
            const requestedZ = Math.max(
              packMinZoom,
              Math.min(OFFLINE_TILE_PACK_MAX_OVERZOOM, Math.round(continuousZ))
            );

            // Visible viewport in logical pixel coordinates, intersected with the pack [0..logicalW, 0..logicalH]
            const vpMinPx = Math.max(0, (-padX - mapTransform.x) / mapTransform.scale);
            const vpMaxPx = Math.min(logicalW, (width + padX - mapTransform.x) / mapTransform.scale);
            const vpMinPy = Math.max(0, (-padY - mapTransform.y) / mapTransform.scale);
            const vpMaxPy = Math.min(logicalH, (height + padY - mapTransform.y) / mapTransform.scale);

            if (vpMaxPx > vpMinPx && vpMaxPy > vpMinPy) {
              // Clip strictly to the pack's calibrated rectangle so over-edge tiles match bounds 1:1
              rCtx.save();
              rCtx.beginPath();
              rCtx.rect(0, 0, logicalW, logicalH);
              rCtx.clip();

              rCtx.fillStyle = '#0f172a';
              rCtx.fillRect(0, 0, logicalW, logicalH);

              const nTiles = Math.pow(2, requestedZ);
              const visMinMx = mb.minX + (vpMinPx / logicalW) * mercW;
              const visMaxMx = mb.minX + (vpMaxPx / logicalW) * mercW;
              const visMaxMy = mb.maxY - (vpMinPy / logicalH) * mercH;
              const visMinMy = mb.maxY - (vpMaxPy / logicalH) * mercH;

              const startTx = Math.max(
                0,
                Math.min(nTiles - 1, Math.floor(((visMinMx + MERCATOR_HALF_WORLD) / MERCATOR_WORLD_SPAN) * nTiles))
              );
              const endTx = Math.max(
                startTx,
                Math.min(nTiles - 1, Math.floor(((visMaxMx + MERCATOR_HALF_WORLD) / MERCATOR_WORLD_SPAN) * nTiles))
              );
              const startTy = Math.max(
                0,
                Math.min(nTiles - 1, Math.floor(((MERCATOR_HALF_WORLD - visMaxMy) / MERCATOR_WORLD_SPAN) * nTiles))
              );
              const endTy = Math.max(
                startTy,
                Math.min(nTiles - 1, Math.floor(((MERCATOR_HALF_WORLD - visMinMy) / MERCATOR_WORLD_SPAN) * nTiles))
              );

              // Guard against extreme tile loop if user zooms deep while zoomed out
              let renderZ = requestedZ;
              let sTx = startTx;
              let eTx = endTx;
              let sTy = startTy;
              let eTy = endTy;
              while ((eTx - sTx + 1) * (eTy - sTy + 1) > 120 && renderZ > packMinZoom) {
                renderZ -= 1;
                const nStep = Math.pow(2, renderZ);
                sTx = Math.max(0, Math.min(nStep - 1, Math.floor(((visMinMx + MERCATOR_HALF_WORLD) / MERCATOR_WORLD_SPAN) * nStep)));
                eTx = Math.max(sTx, Math.min(nStep - 1, Math.floor(((visMaxMx + MERCATOR_HALF_WORLD) / MERCATOR_WORLD_SPAN) * nStep)));
                sTy = Math.max(0, Math.min(nStep - 1, Math.floor(((MERCATOR_HALF_WORLD - visMaxMy) / MERCATOR_WORLD_SPAN) * nStep)));
                eTy = Math.max(sTy, Math.min(nStep - 1, Math.floor(((MERCATOR_HALF_WORLD - visMinMy) / MERCATOR_WORLD_SPAN) * nStep)));
              }

              const nRender = Math.pow(2, renderZ);
              const seamPad = 0.45 / Math.max(0.05, mapTransform.scale);

              for (let tx = sTx; tx <= eTx; tx++) {
                const tileMinMx = (tx / nRender) * MERCATOR_WORLD_SPAN - MERCATOR_HALF_WORLD;
                const tileMaxMx = ((tx + 1) / nRender) * MERCATOR_WORLD_SPAN - MERCATOR_HALF_WORLD;
                const pxLeft = ((tileMinMx - mb.minX) / mercW) * logicalW;
                const pxWidth = ((tileMaxMx - tileMinMx) / mercW) * logicalW;

                for (let ty = sTy; ty <= eTy; ty++) {
                  const tileMaxMy = MERCATOR_HALF_WORLD - (ty / nRender) * MERCATOR_WORLD_SPAN;
                  const tileMinMy = MERCATOR_HALF_WORLD - ((ty + 1) / nRender) * MERCATOR_WORLD_SPAN;
                  const pyTop = ((mb.maxY - tileMaxMy) / mercH) * logicalH;
                  const pyHeight = ((tileMaxMy - tileMinMy) / mercH) * logicalH;

                  const tileEntry = getOrLoadOfflinePackTileImage(
                    {
                      packId,
                      z: renderZ,
                      x: tx,
                      y: ty,
                      packMinZoom,
                      packMaxZoom,
                    },
                    scheduleTileLoadTick
                  );

                  if (tileEntry.status === 'loaded' && tileEntry.img.naturalWidth > 0) {
                    const natScaleX = tileEntry.img.naturalWidth / 256;
                    const natScaleY = tileEntry.img.naturalHeight / 256;
                    rCtx.drawImage(
                      tileEntry.img,
                      tileEntry.subRect.sx * natScaleX,
                      tileEntry.subRect.sy * natScaleY,
                      tileEntry.subRect.sw * natScaleX,
                      tileEntry.subRect.sh * natScaleY,
                      pxLeft,
                      pyTop,
                      pxWidth + seamPad,
                      pyHeight + seamPad
                    );
                  } else if (tileEntry.status === 'empty' && renderZ > packMinZoom) {
                    // Try parent native tile fallback inside the same pack
                    let drewFallback = false;
                    for (let fz = Math.min(renderZ - 1, packMaxZoom); fz >= packMinZoom; fz--) {
                      const dz = renderZ - fz;
                      const factor = Math.pow(2, dz);
                      const parentX = Math.floor(tx / factor);
                      const parentY = Math.floor(ty / factor);
                      const parentEntry = getOrLoadOfflinePackTileImage(
                        {
                          packId,
                          z: fz,
                          x: parentX,
                          y: parentY,
                          packMinZoom,
                          packMaxZoom,
                        },
                        scheduleTileLoadTick
                      );
                      if (parentEntry.status === 'loaded' && parentEntry.img.naturalWidth > 0) {
                        const sw = parentEntry.img.naturalWidth / factor;
                        const sh = parentEntry.img.naturalHeight / factor;
                        const sx = (((tx % factor) + factor) % factor) * sw;
                        const sy = (((ty % factor) + factor) % factor) * sh;
                        rCtx.drawImage(
                          parentEntry.img,
                          sx,
                          sy,
                          sw,
                          sh,
                          pxLeft,
                          pyTop,
                          pxWidth + seamPad,
                          pyHeight + seamPad
                        );
                        drewFallback = true;
                        break;
                      }
                    }
                    if (!drewFallback) {
                      rCtx.fillStyle = '#1e293b';
                      rCtx.fillRect(pxLeft, pyTop, pxWidth, pyHeight);
                    }
                  } else {
                    rCtx.fillStyle = '#1e293b';
                    rCtx.fillRect(pxLeft, pyTop, pxWidth, pyHeight);
                  }
                }
              }

              rCtx.restore();
            }
          }

          // Highlight Offline Tile Pack boundary cleanly
          rCtx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
          rCtx.lineWidth = 2.5 / mapTransform.scale;
          rCtx.setLineDash([10 / mapTransform.scale, 6 / mapTransform.scale]);
          rCtx.strokeRect(0, 0, logicalW, logicalH);
          rCtx.setLineDash([]);
        } else {
          if (imageRef.current) {
            const intrinsic = resolveIntrinsicCanvasDimensions(
              imageRef.current,
              logicalW,
              logicalH
            );
            rCtx.save();
            if (calibration.affineModel && !calibration.isPreWarped) {
              const warp =
                calibration.canvasTransform ||
                computeCanvasWarpTransformMatrix({
                  originalWidthPx: logicalW,
                  originalHeightPx: logicalH,
                  targetWidthPx: logicalW,
                  targetHeightPx: logicalH,
                  affineModel: calibration.affineModel,
                });
              rCtx.transform(warp.a, warp.b, warp.c, warp.d, warp.e, warp.f);
            }
            rCtx.drawImage(
              imageRef.current,
              0,
              0,
              intrinsic.width,
              intrinsic.height,
              0,
              0,
              logicalW,
              logicalH
            );
            rCtx.restore();
          } else {
            rCtx.fillStyle = '#f8fafc';
            rCtx.fillRect(0, 0, logicalW, logicalH);
          }

          // Highlight the Raster Map overlay boundary when an Online Basemap is active underneath
          if (hasOnlineBasemap) {
            rCtx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
            rCtx.lineWidth = 2.5 / mapTransform.scale;
            rCtx.setLineDash([10 / mapTransform.scale, 6 / mapTransform.scale]);
            rCtx.strokeRect(0, 0, logicalW, logicalH);
            rCtx.setLineDash([]);
          }
        }
        rCtx.restore();
      }
    }

    // =========================================================================
    // LAYER 3 (Z-INDEX 30, PALING ATAS): VEKTOR TAKTIS, GRID UTM & GRATICULE
    // =========================================================================
    if (isOnlineTopoMap && !hasRasterOverlay && onlineCamera) {
      ctx.restore(); // exit mapTransform space and draw directly in viewport screen coordinates
      ctx.save();

      // Draw Dynamic Main UTM Grid (Easting/Northing) when layers.showNeatlineGrid is enabled
      if (layers.showNeatlineGrid) {
        const utmRef = onlineCameraScreenBoundsToUtm(onlineCamera, width, height);
        const oversizedUtmRef = onlineCameraScreenBoundsToUtm(onlineCamera, oversizeW, oversizeH);
        const utmGrid = computeDynamicUtmGridLines(oversizedUtmRef.boundsUtm, 8);

        canvas.dataset.utmGridRendered = 'true';
        canvas.dataset.utmEastingCount = String(utmGrid.eastingLines.length);
        canvas.dataset.utmNorthingCount = String(utmGrid.northingLines.length);
        canvas.dataset.utmStepMeters = String(utmGrid.stepMeters);

        ctx.save();
        // 1. Draw UTM Easting Grid Lines (Vertical across full hypotenuse-oversized pane)
        utmGrid.eastingLines.forEach((eLine, idx) => {
          const { x: sx } = onlineCameraUtmToScreen(
            eLine.meters,
            utmRef.centerN,
            onlineCamera,
            utmRef,
            width,
            height
          );
          if (sx < -padX - 10 || sx > width + padX + 10) return;

          // High-contrast light outer halo
          ctx.beginPath();
          ctx.moveTo(sx, -padY);
          ctx.lineTo(sx, height + padY);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
          ctx.lineWidth = 2.8;
          ctx.setLineDash([]);
          ctx.stroke();

          // Emerald Tactical UTM Grid Line (solid)
          ctx.beginPath();
          ctx.moveTo(sx, -padY);
          ctx.lineTo(sx, height + padY);
          ctx.strokeStyle = 'rgba(5, 150, 105, 0.92)';
          ctx.lineWidth = eLine.isMajorKm ? 1.45 : 1.15;
          ctx.setLineDash([]);
          ctx.stroke();

          // Bottom-edge Easting UTM coordinate badge (avoids top Graticule badges)
          if (sx > 54 && sx < width - 54) {
            ctx.font = 'bold 10px monospace';
            const badgeText = eLine.fullLabel;
            const tw = ctx.measureText(badgeText).width;
            const badgePadX = 5;
            const boxW = tw + badgePadX * 2;
            const boxH = 16;
            const botY = height - 46 - (idx % 2) * 18;

            ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(sx - boxW / 2, botY, boxW, boxH, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ecfdf5';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, sx, botY + boxH / 2);
          }
        });

        // 2. Draw UTM Northing Grid Lines (Horizontal across full hypotenuse-oversized pane)
        utmGrid.northingLines.forEach((nLine) => {
          const { y: sy } = onlineCameraUtmToScreen(
            utmRef.centerE,
            nLine.meters,
            onlineCamera,
            utmRef,
            width,
            height
          );
          if (sy < -padY - 10 || sy > height + padY + 10) return;

          // High-contrast light outer halo
          ctx.beginPath();
          ctx.moveTo(-padX, sy);
          ctx.lineTo(width + padX, sy);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
          ctx.lineWidth = 2.8;
          ctx.setLineDash([]);
          ctx.stroke();

          // Emerald Tactical UTM Grid Line (solid)
          ctx.beginPath();
          ctx.moveTo(-padX, sy);
          ctx.lineTo(width + padX, sy);
          ctx.strokeStyle = 'rgba(5, 150, 105, 0.92)';
          ctx.lineWidth = nLine.isMajorKm ? 1.45 : 1.15;
          ctx.setLineDash([]);
          ctx.stroke();

          // Right-edge Northing UTM coordinate badge
          if (sy > 56 && sy < height - 56) {
            ctx.font = 'bold 10px monospace';
            const badgeText = nLine.fullLabel;
            const tw = ctx.measureText(badgeText).width;
            const padX = 5;
            const boxW = tw + padX * 2;
            const boxH = 16;
            const rightX = width - boxW - 12;

            ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(rightX, sy - boxH / 2, boxW, boxH, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ecfdf5';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, rightX + padX, sy);
          }
        });
        ctx.restore();
      } else {
        canvas.dataset.utmGridRendered = 'false';
        canvas.dataset.utmEastingCount = '0';
        canvas.dataset.utmNorthingCount = '0';
        canvas.dataset.utmStepMeters = '0';
      }

      // Draw Dynamic Geographic Graticule (Lat/Lon) when layers.showGraticule is enabled
      if (layers.showGraticule) {
        const topLeftGeo = onlineCameraScreenToLatLon(-padX, -padY, onlineCamera, width, height);
        const bottomRightGeo = onlineCameraScreenToLatLon(
          width + padX,
          height + padY,
          onlineCamera,
          width,
          height
        );
        const grat = computeDynamicGraticuleLines(
          {
            minLat: Math.min(topLeftGeo.lat, bottomRightGeo.lat),
            maxLat: Math.max(topLeftGeo.lat, bottomRightGeo.lat),
            minLon: Math.min(topLeftGeo.lon, bottomRightGeo.lon),
            maxLon: Math.max(topLeftGeo.lon, bottomRightGeo.lon),
          },
          8
        );

        canvas.dataset.graticuleRendered = 'true';
        canvas.dataset.graticuleLatCount = String(grat.latLines.length);
        canvas.dataset.graticuleLonCount = String(grat.lonLines.length);
        canvas.dataset.graticuleStepSec = String(grat.stepArcSeconds);

        ctx.save();
        // 1. Draw Longitude Meridians (Vertical Lines across hypotenuse-oversized pane)
        grat.lonLines.forEach((lonLine, idx) => {
          const { x: sx } = onlineCameraLatLonToScreen(
            onlineCamera.centerLat,
            lonLine.deg,
            onlineCamera,
            width,
            height
          );
          if (sx < -padX - 10 || sx > width + padX + 10) return;

          // High-contrast light outer halo so line is visible over dark relief/forest
          ctx.beginPath();
          ctx.moveTo(sx, -padY);
          ctx.lineTo(sx, height + padY);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([]);
          ctx.stroke();

          // Contrasting core graticule line (1.2px)
          ctx.beginPath();
          ctx.moveTo(sx, -padY);
          ctx.lineTo(sx, height + padY);
          ctx.strokeStyle = 'rgba(3, 105, 161, 0.88)';
          ctx.lineWidth = lonLine.isMajorDegree ? 1.35 : 1.1;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Top & bottom longitude DMS coordinate badges
          if (sx > 48 && sx < width - 48) {
            ctx.font = 'bold 10px monospace';
            const tw = ctx.measureText(lonLine.label).width;
            const badgePadX = 5;
            const boxW = tw + badgePadX * 2;
            const boxH = 16;
            const topY = 8 + (idx % 2) * 18;

            ctx.fillStyle = 'rgba(12, 74, 110, 0.92)';
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(sx - boxW / 2, topY, boxW, boxH, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f0f9ff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lonLine.label, sx, topY + boxH / 2);
          }
        });

        // 2. Draw Latitude Parallels (Horizontal Lines across hypotenuse-oversized pane)
        grat.latLines.forEach((latLine) => {
          const { y: sy } = onlineCameraLatLonToScreen(
            latLine.deg,
            onlineCamera.centerLon,
            onlineCamera,
            width,
            height
          );
          if (sy < -padY - 10 || sy > height + padY + 10) return;

          // High-contrast light outer halo
          ctx.beginPath();
          ctx.moveTo(-padX, sy);
          ctx.lineTo(width + padX, sy);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = latLine.isEquator ? 3.0 : 2.6;
          ctx.setLineDash([]);
          ctx.stroke();

          // Contrasting core graticule line
          ctx.beginPath();
          ctx.moveTo(-padX, sy);
          ctx.lineTo(width + padX, sy);
          ctx.strokeStyle = latLine.isEquator
            ? 'rgba(5, 150, 105, 0.92)'
            : 'rgba(3, 105, 161, 0.88)';
          ctx.lineWidth = latLine.isEquator ? 1.6 : 1.15;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Left-edge latitude DMS coordinate badge
          if (sy > 32 && sy < height - 42) {
            ctx.font = 'bold 10px monospace';
            const tw = ctx.measureText(latLine.label).width;
            const padX = 5;
            const boxW = tw + padX * 2;
            const boxH = 16;
            const leftX = 10;

            ctx.fillStyle = latLine.isEquator
              ? 'rgba(6, 78, 59, 0.94)'
              : 'rgba(12, 74, 110, 0.92)';
            ctx.strokeStyle = latLine.isEquator
              ? 'rgba(110, 231, 183, 0.85)'
              : 'rgba(125, 211, 252, 0.85)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(leftX, sy - boxH / 2, boxW, boxH, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = latLine.isEquator ? '#ecfdf5' : '#f0f9ff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(latLine.label, leftX + padX, sy);
          }
        });
        ctx.restore();
      } else {
        canvas.dataset.graticuleRendered = 'false';
        canvas.dataset.graticuleLatCount = '0';
        canvas.dataset.graticuleLonCount = '0';
        canvas.dataset.graticuleStepSec = '0';
      }

      // Draw Center Reticle for active camera center (strictly centered relative to map container: width / 2, height / 2)
      canvas.dataset.centerCrosshairX = String(width / 2);
      canvas.dataset.centerCrosshairY = String(height / 2);
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(width / 2 - 16, height / 2);
      ctx.lineTo(width / 2 + 16, height / 2);
      ctx.moveTo(width / 2, height / 2 - 16);
      ctx.lineTo(width / 2, height / 2 + 16);
      ctx.stroke();
      ctx.restore();

      // Render Vector Overlays (Waypoints, Routes/Tracks, Areas, Ruler, Protractor) on top of Online Map
      const utmToOnlineScreen = (easting: number, northing: number): { x: number; y: number } => {
        const { lat, lon } = utmToLatLon(
          easting,
          northing,
          calibration.zone || 49,
          (calibration.hemisphere || 'S') === 'S',
          currentDatum
        );
        return onlineCameraLatLonToScreen(lat, lon, onlineCamera, width, height);
      };

      // Helper to project a vertex or [lat, lon] pair onto the Online Map screen
      const projectVertexToOnlineScreen = (pt: {
        easting: number;
        northing: number;
        lat?: number;
        lon?: number;
      }): { x: number; y: number } => {
        if (
          typeof pt.lat === 'number' &&
          typeof pt.lon === 'number' &&
          Number.isFinite(pt.lat) &&
          Number.isFinite(pt.lon)
        ) {
          return onlineCameraLatLonToScreen(pt.lat, pt.lon, onlineCamera, width, height);
        }
        return utmToOnlineScreen(pt.easting, pt.northing);
      };

      // Online Areas Overlay (1px line weight, visible fillOpacity >= 0.35, normalized [Lat, Lng] coordinates)
      if (areas && areas.length > 0) {
        for (const area of areas) {
          if (!shouldRenderAreaForLayers(area, layers)) continue;
          const normalizedLatLon =
            area.latLonCoordinates && area.latLonCoordinates.length >= 3
              ? normalizePolygonLatLonCoordinates(area.latLonCoordinates, 'latlng')
              : [];
          const pts =
            normalizedLatLon.length >= 3
              ? normalizedLatLon.map(([lat, lon]) =>
                  onlineCameraLatLonToScreen(lat, lon, onlineCamera, width, height)
                )
              : area.points.map((pt) => projectVertexToOnlineScreen(pt));
          if (pts.length < 3) continue;

          const isAreaSelected = Boolean(selectedAreaId && selectedAreaId === area.id);
          const isOtherAreaDimmed = Boolean(selectedAreaId && selectedAreaId !== area.id);
          const areaStrokeColor = area.color || '#FFA500';
          const areaFillColor = area.fillColor || area.color || '#FFA500';
          const areaFillOpacity = isAreaSelected
            ? 0.35
            : isOtherAreaDimmed
            ? 0.1
            : Math.max(0.35, Math.min(0.85, area.fillOpacity ?? 0.35));

          ctx.save();
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();

          ctx.save();
          ctx.globalAlpha = areaFillOpacity;
          ctx.fillStyle = areaFillColor;
          ctx.fill();
          ctx.restore();

          if (isAreaSelected) {
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          if (isOtherAreaDimmed) {
            ctx.globalAlpha = 0.4;
          }
          ctx.strokeStyle = isAreaSelected ? '#38bdf8' : areaStrokeColor;
          ctx.lineWidth = isAreaSelected ? 2 : resolveLineWeight(area);
          ctx.stroke();
          ctx.restore();

          // Draw Area Centroid Label on Online Map
          if (vectorLabels.polygon) {
            const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
            const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
            if (cx >= -100 && cx <= width + 100 && cy >= -60 && cy <= height + 60) {
              const calc = calculatePolygonAreaAndPerimeter(area.points);
              const titleLine = isAreaSelected ? `★ ${area.name}` : area.name;
              const metricLine = `Luas: ${calc.formattedSummary}`;
              ctx.font = 'bold 10px monospace';
              const w1 = ctx.measureText(titleLine).width;
              const w2 = ctx.measureText(metricLine).width;
              const boxW = Math.max(w1, w2) + 14;
              const boxH = 28;
              ctx.fillStyle = isAreaSelected ? 'rgba(6, 78, 59, 0.92)' : 'rgba(2, 6, 23, 0.84)';
              ctx.strokeStyle = isAreaSelected ? '#fde047' : areaStrokeColor;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 4);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = isAreaSelected ? '#fde047' : '#fed7aa';
              ctx.fillText(titleLine, cx - w1 / 2, cy - 3);
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(metricLine, cx - w2 / 2, cy + 9);
            }
          }
          ctx.restore();
        }
      }

      // Online Draft Area Polygon Preview (Active draw_area tool on Online Map)
      if (activeTool === 'draw_area' && draftAreaPoints.length > 0) {
        const previewPts = hoverPoint
          ? [
              ...draftAreaPoints,
              {
                id: 'hover',
                easting: hoverPoint.easting,
                northing: hoverPoint.northing,
                lat: hoverPoint.lat,
                lon: hoverPoint.lon,
              },
            ]
          : draftAreaPoints;
        const screenPts = previewPts.map((pt) => projectVertexToOnlineScreen(pt));

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        screenPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        if (screenPts.length >= 3) {
          ctx.closePath();
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#FFA500';
          ctx.fill();
          ctx.restore();
        }
        ctx.strokeStyle = '#FFA500';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        screenPts.forEach((p, idx) => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, idx === 0 ? 6 : 4.5, 0, Math.PI * 2);
          ctx.fillStyle = idx === 0 ? '#22c55e' : '#FFA500';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        if (previewPts.length >= 3) {
          const calc = calculatePolygonAreaAndPerimeter(previewPts);
          const cx = screenPts.reduce((acc, p) => acc + p.x, 0) / screenPts.length;
          const cy = screenPts.reduce((acc, p) => acc + p.y, 0) / screenPts.length;
          const liveLabel = `LIVE LUAS: ${calc.formattedSummary} | Kel: ${Math.round(calc.perimeterMeters)}m`;
          ctx.font = 'bold 10.5px monospace';
          const tw = ctx.measureText(liveLabel).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = '#FFA500';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(cx - tw / 2 - 8, cy - 12, tw + 16, 24, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef3c7';
          ctx.fillText(liveLabel, cx - tw / 2, cy + 4);
        }
        ctx.restore();
      }

      // Online Routes / Tracks Overlay (Gaia-style smooth continuous line for tracklogs with 3-color DEM slope coding or solid red fallback; dashed line with bullseye/dot nodes & 3D distance labels for Route Builder routes)
      const activeSelectedTrackId =
        selectedTrackId !== undefined ? selectedTrackId : selectedRouteId;
      const hasAnySelectedTrackOnline = Boolean(activeSelectedTrackId);
      if (routes && routes.length > 0) {
        for (const route of routes) {
          if (!shouldRenderRouteForLayers(route, layers)) continue;
          const isTracklog =
            isTracklogRoute(route) ||
            Boolean(route.hideSegmentDotsAndLabels && route.lineType === 'tracklog');
          const polyWeight = isTracklog ? TRACKLOG_POLYLINE_WEIGHT : resolveLineWeight(route);
          const isRouteSelected = activeSelectedTrackId === route.id;
          const routeAlpha = hasAnySelectedTrackOnline && !isRouteSelected ? 0.45 : 1.0;
          const pts = route.points.map((pt) => projectVertexToOnlineScreen(pt));
          const hasSlopeRuns = Boolean(
            route.slopeSegments &&
              route.slopeSegments.length > 0 &&
              route.slopeSummary?.hasElevationData
          );
          const mergedSlopeRuns = hasSlopeRuns
            ? mergeConsecutiveSlopeColorRuns(route.slopeSegments)
            : [];

          // Build continuous casing polyline from slope runs if available (matches exact DEM geometry), else route vertices
          const casingPts =
            mergedSlopeRuns.length > 0
              ? mergedSlopeRuns.flatMap((run, rIdx) =>
                  (rIdx === 0 ? run.points : run.points.slice(1)).map((p) =>
                    onlineCameraLatLonToScreen(p.lat, p.lng, onlineCamera, width, height)
                  )
                )
              : pts;

          // LAYER 1 (Single Continuous Base / Selection Casing): ONE continuous polyline covering the ENTIRE track (NEVER per-segment dark outlines)
          if (casingPts.length >= 2) {
            ctx.save();
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            if (isRouteSelected) {
              // Bright White/Cyan highlight casing (weight: 10, opacity: 0.95)
              ctx.globalAlpha = TRACK_SELECTED_CASING_OPACITY;
              ctx.beginPath();
              casingPts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.strokeStyle = TRACK_SELECTED_CASING_COLOR;
              ctx.lineWidth = TRACK_SELECTED_CASING_WEIGHT + 2;
              ctx.stroke();

              ctx.beginPath();
              casingPts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.strokeStyle = TRACK_SELECTED_CASING_INNER_COLOR;
              ctx.lineWidth = TRACK_SELECTED_CASING_WEIGHT;
              ctx.stroke();
            } else {
              // Subtle thin dark outline (weight: 6, color: '#1e293b', opacity: 0.75) so colored line stays crisp on topo contours
              ctx.globalAlpha = TRACK_BASE_CASING_OPACITY * routeAlpha;
              ctx.beginPath();
              casingPts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
              ctx.lineWidth = TRACK_BASE_CASING_WEIGHT;
              ctx.stroke();
            }
            ctx.restore();
          }

          // LAYER 2 (Smooth Multicolor Slope Runs or Solid Continuous Line directly ON TOP, weight: 4, NO dashArray, NO per-segment borders)
          if (mergedSlopeRuns.length > 0) {
            ctx.save();
            ctx.globalAlpha = routeAlpha;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT;
            for (const run of mergedSlopeRuns) {
              if (run.points.length < 2) continue;
              ctx.beginPath();
              run.points.forEach((pt, idx) => {
                const sp = onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, width, height);
                if (idx === 0) ctx.moveTo(sp.x, sp.y);
                else ctx.lineTo(sp.x, sp.y);
              });
              ctx.strokeStyle = run.colorHex || '#22c55e';
              ctx.stroke();
            }
            ctx.restore();
          } else if (isTracklog) {
            // Tracklog Offline Fallback: smooth, continuous, solid red Gaia-style polyline (weight: 4)
            ctx.save();
            ctx.globalAlpha = routeAlpha;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            ctx.beginPath();
            pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.strokeStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
            ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.save();
            ctx.globalAlpha = routeAlpha;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.setLineDash([]);
            ctx.beginPath();
            pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.strokeStyle = route.color || '#22c55e';
            ctx.lineWidth = Math.max(TRACK_SLOPE_RUN_WEIGHT, polyWeight);
            ctx.stroke();
            ctx.restore();
          }

          if (isTracklog) {
            // Tracklogs: NEVER render per-point vertex dots or inline distance labels — only clean Start and End markers
            const startPt = pts[0];
            const endPt = pts[pts.length - 1];
            ctx.save();
            if (startPt) {
              ctx.beginPath();
              ctx.arc(startPt.x, startPt.y, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = '#22c55e';
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
            if (endPt && pts.length > 1) {
              ctx.beginPath();
              ctx.arc(endPt.x, endPt.y, 5, 0, Math.PI * 2);
              ctx.fillStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }
            ctx.restore();
          } else if (isRouteSelected) {
            // Node markers (Bullseye for Start/End, solid dots for intermediate anchors) & inline segment distance labels (>= 10m) when selected on Route Builder routes
            ctx.save();
            const savedRatio3D =
              route.slopeSummary?.totalDistance3DMeters &&
              route.slopeSummary?.totalDistance2DMeters &&
              route.slopeSummary.totalDistance2DMeters > 0
                ? route.slopeSummary.totalDistance3DMeters / route.slopeSummary.totalDistance2DMeters
                : 1;
            const savedLogical = computeLogicalRouteAnchorSegments(
              route.points,
              savedRatio3D
            );
            for (const seg of savedLogical.logicalSegments) {
              if (!seg.shouldRenderLabel || seg.distance3DMeters < MIN_SEGMENT_LABEL_DISTANCE_METERS) {
                continue;
              }
              const a = projectVertexToOnlineScreen(seg.midStartVertex);
              const b = projectVertexToOnlineScreen(seg.midEndVertex);
              const sPt = projectVertexToOnlineScreen(route.points[seg.startVertexIndex]);
              const ePt = projectVertexToOnlineScreen(route.points[seg.endVertexIndex]);
              if (Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y) < 28) continue;
              const labelText = formatGaiaSegmentDistanceLabel(seg.distance3DMeters, activeUnits);
              const midX = (a.x + b.x) / 2;
              const midY = (a.y + b.y) / 2;
              const angleRad = (computeReadableSegmentLabelAngleDeg(a.x, a.y, b.x, b.y) * Math.PI) / 180;
              ctx.save();
              ctx.translate(midX, midY);
              ctx.rotate(angleRad);
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
              ctx.lineWidth = 3.5;
              ctx.lineJoin = 'round';
              ctx.strokeText(labelText, 0, -4);
              ctx.fillStyle = '#0f172a';
              ctx.fillText(labelText, 0, -4);
              ctx.restore();
            }
            savedLogical.anchorNodes.forEach((node) => {
              const p = projectVertexToOnlineScreen(node.vertex);
              if (node.isEndpoint) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
                ctx.fillStyle = '#16a34a';
                ctx.fill();
              } else {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
                ctx.fillStyle = '#22c55e';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.6;
                ctx.stroke();
              }
            });
            ctx.restore();
          }

          if (vectorLabels.line && route.name && pts.length >= 2) {
            const labelAnchor = pts[Math.floor(pts.length / 2)] || pts[0];
            if (
              labelAnchor &&
              labelAnchor.x >= -120 &&
              labelAnchor.x <= width + 120 &&
              labelAnchor.y >= -60 &&
              labelAnchor.y <= height + 60
            ) {
              drawVectorNameBadgeOnCanvas(
                ctx,
                labelAnchor.x,
                labelAnchor.y - 12,
                route.name,
                isTracklog ? TRACKLOG_GAIA_SOLID_RED_HEX : route.color || '#22c55e',
                1
              );
            }
          }
        }
      }

      // Live Active Field Tracklog Recording Overlay (Gaia GPS style smooth solid red #EF4444 polyline, weight: 4)
      if (layers.showGpxLayer !== false && activeTracklogPoints && activeTracklogPoints.length > 0) {
        const trkScreenPts = activeTracklogPoints.map((pt) =>
          onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, width, height)
        );
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.setLineDash([]);
        if (trkScreenPts.length >= 2) {
          // Outer contrast casing
          ctx.beginPath();
          trkScreenPts.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = TRACKLOG_POLYLINE_WEIGHT + 2;
          ctx.stroke();

          // Inner Gaia GPS solid red tracklog line (#EF4444, weight: 4)
          ctx.beginPath();
          trkScreenPts.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.strokeStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
          ctx.lineWidth = TRACKLOG_POLYLINE_WEIGHT;
          ctx.stroke();
        }
        // Only clean Start & End markers (no per-point vertex dots or distance labels)
        const firstPt = trkScreenPts[0];
        const lastPt = trkScreenPts[trkScreenPts.length - 1];
        if (firstPt) {
          ctx.beginPath();
          ctx.arc(firstPt.x, firstPt.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (lastPt) {
          ctx.beginPath();
          ctx.arc(lastPt.x, lastPt.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        if (vectorLabels.line && trkScreenPts.length >= 2) {
          const midTrk = trkScreenPts[Math.floor(trkScreenPts.length / 2)];
          if (
            midTrk &&
            midTrk.x >= -120 &&
            midTrk.x <= width + 120 &&
            midTrk.y >= -60 &&
            midTrk.y <= height + 60
          ) {
            drawVectorNameBadgeOnCanvas(
              ctx,
              midTrk.x,
              midTrk.y - 12,
              'Tracklog',
              TRACKLOG_GAIA_SOLID_RED_HEX,
              1
            );
          }
        }
        ctx.restore();
      }

      // Online Draft Route Preview (Active draw_route tool on Online Map — Gaia-style thick dashed slope line, bullseye/dot nodes & inline rotated 3D segment distance labels)
      if (activeTool === 'draw_route' && draftRoutePoints.length > 0) {
        const previewPts = hoverPoint
          ? [
              ...draftRoutePoints,
              {
                id: 'hover',
                easting: hoverPoint.easting,
                northing: hoverPoint.northing,
                lat: hoverPoint.lat,
                lon: hoverPoint.lon,
              },
            ]
          : draftRoutePoints;
        const screenPts = previewPts.map((pt) => projectVertexToOnlineScreen(pt));
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const hasDraftSlope =
          draftRouteSlopeSegments &&
          draftRouteSlopeSegments.length > 0 &&
          Boolean(draftRouteSlopeSummary?.hasElevationData);

        if (hasDraftSlope) {
          const mergedDraftRuns = mergeConsecutiveSlopeColorRuns(draftRouteSlopeSegments);
          const draftCasingPts = mergedDraftRuns.flatMap((run, rIdx) =>
            (rIdx === 0 ? run.points : run.points.slice(1)).map((p) =>
              onlineCameraLatLonToScreen(p.lat, p.lng, onlineCamera, width, height)
            )
          );
          if (draftCasingPts.length >= 2) {
            ctx.save();
            ctx.globalAlpha = TRACK_BASE_CASING_OPACITY;
            ctx.setLineDash([]);
            ctx.beginPath();
            draftCasingPts.forEach((p, idx) =>
              idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
            );
            ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
            ctx.lineWidth = TRACK_BASE_CASING_WEIGHT;
            ctx.stroke();
            ctx.restore();
          }
          ctx.setLineDash([]);
          ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT;
          for (const run of mergedDraftRuns) {
            if (run.points.length < 2) continue;
            ctx.beginPath();
            run.points.forEach((pt, idx) => {
              const sp = onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, width, height);
              if (idx === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            });
            ctx.strokeStyle = run.colorHex || '#22c55e';
            ctx.stroke();
          }
          // If hoverPoint is active beyond the last committed vertex, draw rubber-band preview leg
          if (hoverPoint && draftRoutePoints.length >= 1) {
            const lastCommitted = projectVertexToOnlineScreen(
              draftRoutePoints[draftRoutePoints.length - 1]
            );
            const hoverScreen = screenPts[screenPts.length - 1];
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([8, 5]);
            ctx.beginPath();
            ctx.moveTo(lastCommitted.x, lastCommitted.y);
            ctx.lineTo(hoverScreen.x, hoverScreen.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else {
          for (let i = 0; i < previewPts.length - 1; i++) {
            const p1 = screenPts[i];
            const p2 = screenPts[i + 1];
            const nextPt = previewPts[i + 1];
            const isHoverLeg = nextPt.id === 'hover';
            const dashPattern = isHoverLeg || Boolean((nextPt as RouteVertex).isFallback) ? [8, 6] : [];

            ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.lineWidth = 5.0;
            ctx.setLineDash(dashPattern);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();

            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 3.2;
            ctx.setLineDash(dashPattern);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        // Inline rotated 3D segment distance labels with white text halo (ONLY for committed anchor-to-anchor segments >= 10m)
        const ratio3D =
          draftRouteSlopeSummary?.totalDistance3DMeters &&
          draftRouteSlopeSummary?.totalDistance2DMeters &&
          draftRouteSlopeSummary.totalDistance2DMeters > 0
            ? draftRouteSlopeSummary.totalDistance3DMeters / draftRouteSlopeSummary.totalDistance2DMeters
            : 1;
        const { anchorNodes, logicalSegments } = computeLogicalRouteAnchorSegments(
          draftRoutePoints,
          ratio3D
        );
        for (const seg of logicalSegments) {
          if (!seg.shouldRenderLabel || seg.distance3DMeters < MIN_SEGMENT_LABEL_DISTANCE_METERS) {
            continue;
          }
          const a = projectVertexToOnlineScreen(seg.midStartVertex);
          const b = projectVertexToOnlineScreen(seg.midEndVertex);
          const sPt = projectVertexToOnlineScreen(draftRoutePoints[seg.startVertexIndex]);
          const ePt = projectVertexToOnlineScreen(draftRoutePoints[seg.endVertexIndex]);
          if (Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y) < 18) continue;
          const labelText = formatGaiaSegmentDistanceLabel(seg.distance3DMeters, activeUnits);
          const midX = (a.x + b.x) / 2;
          const midY = (a.y + b.y) / 2;
          const angleRad = (computeReadableSegmentLabelAngleDeg(a.x, a.y, b.x, b.y) * Math.PI) / 180;
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate(angleRad);
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.lineWidth = 3.5;
          ctx.lineJoin = 'round';
          ctx.strokeText(labelText, 0, -4);
          ctx.fillStyle = '#0f172a';
          ctx.fillText(labelText, 0, -4);
          ctx.restore();
        }

        // Clean circular node markers at user-tapped anchor waypoints (bullseye icon for Start/End, solid dots for intermediate waypoints)
        anchorNodes.forEach((node) => {
          const p = projectVertexToOnlineScreen(node.vertex);
          if (node.isEndpoint) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = '#16a34a';
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
            ctx.fillStyle = '#22c55e';
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        });
        ctx.restore();
      }

      // Online KML / GeoJSON Vector Features Overlay (1px line weight for LineString and Polygon, normalized [Lat, Lng])
      if (kmlFeatures && kmlFeatures.length > 0) {
        for (const feat of kmlFeatures) {
          if (!shouldRenderKmlFeatureForLayers(feat, layers)) continue;
          if (feat.type !== 'LineString' && feat.type !== 'Polygon') continue;
          const latLonPairs =
            feat.type === 'Polygon'
              ? normalizePolygonLatLonCoordinates(
                  feat.latLonCoordinates && feat.latLonCoordinates.length >= 3
                    ? feat.latLonCoordinates
                    : feat.coordinates,
                  feat.latLonCoordinates && feat.latLonCoordinates.length >= 3 ? 'latlng' : 'lnglat'
                )
              : (feat.coordinates || []).map(([lon, lat]) => [lat, lon] as [number, number]);
          if (latLonPairs.length < (feat.type === 'Polygon' ? 3 : 2)) continue;
          const pts = latLonPairs.map(([lat, lon]) =>
            onlineCameraLatLonToScreen(lat, lon, onlineCamera, width, height)
          );
          ctx.save();
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          const featColor = feat.color || (feat.type === 'Polygon' ? '#FFA500' : '#3b82f6');
          if (feat.type === 'Polygon') {
            const isKmlPolySelected = Boolean(selectedAreaId && selectedAreaId === feat.id);
            const isOtherKmlPolyDimmed = Boolean(selectedAreaId && selectedAreaId !== feat.id);
            ctx.closePath();
            ctx.save();
            ctx.globalAlpha = isKmlPolySelected
              ? 0.35
              : isOtherKmlPolyDimmed
              ? 0.1
              : Math.max(0.35, Math.min(0.85, feat.fillOpacity ?? 0.35));
            ctx.fillStyle = feat.fillColor || featColor;
            ctx.fill();
            ctx.restore();

            if (isKmlPolySelected) {
              ctx.save();
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 5;
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 3.5;
              ctx.stroke();
              ctx.restore();
            }
            if (isOtherKmlPolyDimmed) {
              ctx.globalAlpha = 0.4;
            }
          }
          ctx.strokeStyle =
            feat.type === 'Polygon' && selectedAreaId === feat.id ? '#38bdf8' : featColor;
          ctx.lineWidth = resolveLineWeight(feat);
          ctx.stroke();

          if (feat.type === 'Polygon' && vectorLabels.polygon && feat.name) {
            const alreadyInAreas = Boolean(areas?.some((a) => a.id === feat.id));
            if (!alreadyInAreas && pts.length >= 3) {
              const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
              const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
              if (cx >= -120 && cx <= width + 120 && cy >= -60 && cy <= height + 60) {
                drawVectorNameBadgeOnCanvas(ctx, cx, cy, feat.name, featColor, 1);
              }
            }
          } else if (feat.type === 'LineString' && vectorLabels.line && feat.name) {
            const alreadyInRoutes = Boolean(routes?.some((r) => r.id === feat.id));
            if (!alreadyInRoutes && pts.length >= 2) {
              const midPt = pts[Math.floor(pts.length / 2)];
              if (
                midPt &&
                midPt.x >= -120 &&
                midPt.x <= width + 120 &&
                midPt.y >= -60 &&
                midPt.y <= height + 60
              ) {
                drawVectorNameBadgeOnCanvas(ctx, midPt.x, midPt.y - 12, feat.name, featColor, 1);
              }
            }
          }
          ctx.restore();
        }
      }

      // Online Waypoints Overlay (only calculated and rendered when Pin Waypoint & Landmark is enabled)
      if (Boolean(layers.showWaypoints)) {
        const activeWps = waypoints || [];
        for (const wp of activeWps) {
          if (wp.visible === false) continue;
          const { x: sx, y: sy } = utmToOnlineScreen(wp.utmEasting, wp.utmNorthing);
          if (
            sx < -padX - 40 ||
            sx > width + padX + 40 ||
            sy < -padY - 40 ||
            sy > height + padY + 40
          )
            continue;
          const wpSpec = resolveWaypointSizeSpec(wp);
          const isSelectedWp = Boolean(selectedWaypointId && wp.id === selectedWaypointId);
          const baseRadius = Math.max(3, Math.round(wpSpec.radius * 0.75 * 10) / 10);
          const circleRadius = isSelectedWp ? baseRadius * 1.25 : baseRadius;
          ctx.save();
          if (isSelectedWp) {
            // Crisp bright White/Cyan selection halo ring around active waypoint
            ctx.beginPath();
            ctx.arc(sx, sy, circleRadius + 7, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(sx, sy, circleRadius + 3.5, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(sx, sy, circleRadius, 0, Math.PI * 2);
          ctx.fillStyle = wp.color || (wp.isCustom ? '#f59e0b' : '#10b981');
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = isSelectedWp ? 2.5 : 2;
          ctx.stroke();
          if (vectorLabels.point) {
            ctx.font = isSelectedWp ? 'bold 11px sans-serif' : 'bold 10px sans-serif';
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = 'rgba(255,255,255,0.95)';
            ctx.lineWidth = 3;
            ctx.strokeText(wp.name, sx + circleRadius + 4, sy + 3);
            ctx.fillText(wp.name, sx + circleRadius + 4, sy + 3);
          }
          ctx.restore();
        }
      }

      // Online Navigate To Color-Coded Slope Segments / Fallback Dashed Bearing Line & Target Marker
      if (navTarget && Number.isFinite(navTarget.lat) && Number.isFinite(navTarget.lng)) {
        const origLat =
          isGpsActive && gpsLocation && Number.isFinite(gpsLocation.latitude)
            ? gpsLocation.latitude
            : onlineCamera.centerLat;
        const origLon =
          isGpsActive && gpsLocation && Number.isFinite(gpsLocation.longitude)
            ? gpsLocation.longitude
            : onlineCamera.centerLon;
        const origScreen = onlineCameraLatLonToScreen(origLat, origLon, onlineCamera, width, height);
        const destScreen = onlineCameraLatLonToScreen(
          navTarget.lat,
          navTarget.lng,
          onlineCamera,
          width,
          height
        );

        const isSafePathModeNow =
          navPathMode === 'safe_path' &&
          Boolean(navSafePathResult?.success && navSafePathResult.segments.length > 0);
        const isSnappedNavModeNow =
          (navRoutingMode === 'trail' || navRoutingMode === 'road') &&
          !navRoutedIsFallback &&
          Array.isArray(navRoutedPoints) &&
          navRoutedPoints.length >= 2;
        const activeSegmentsToDraw = isSafePathModeNow
          ? navSafePathResult!.segments
          : isSnappedNavModeNow &&
            Array.isArray(navRoutedSlopeSegments) &&
            navRoutedSlopeSegments.length > 0
          ? navRoutedSlopeSegments
          : navSlopeAnalysis &&
            navSlopeAnalysis.hasElevationData &&
            navSlopeAnalysis.segments.length > 0
          ? navSlopeAnalysis.segments
          : null;
        const navDashPattern = isSnappedNavModeNow ? [] : [10, 6];

        ctx.save();
        if (activeSegmentsToDraw && activeSegmentsToDraw.length > 0) {
          // Layer 1: Single continuous base casing across the entire Navigate To route (no per-segment capsule dividers)
          ctx.save();
          ctx.globalAlpha = TRACK_BASE_CASING_OPACITY;
          ctx.beginPath();
          activeSegmentsToDraw.forEach((seg, idx) => {
            const p1 = onlineCameraLatLonToScreen(seg.startLat, seg.startLng, onlineCamera, width, height);
            const p2 = onlineCameraLatLonToScreen(seg.endLat, seg.endLng, onlineCamera, width, height);
            if (idx === 0) {
              ctx.moveTo(p1.x, p1.y);
            }
            ctx.lineTo(p2.x, p2.y);
          });
          ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
          ctx.lineWidth = TRACK_BASE_CASING_WEIGHT;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash(navDashPattern);
          ctx.stroke();
          ctx.restore();

          // Layer 2: Merge consecutive same-color slope segments into smooth continuous runs on top
          const navColorRuns: Array<{ colorHex: string; pts: Array<{ lat: number; lng: number }> }> = [];
          for (const seg of activeSegmentsToDraw) {
            const colorHex = (seg.colorHex || '#22c55e').trim();
            const lastRun = navColorRuns.length > 0 ? navColorRuns[navColorRuns.length - 1] : null;
            if (lastRun && lastRun.colorHex.toLowerCase() === colorHex.toLowerCase()) {
              const prevEnd = lastRun.pts[lastRun.pts.length - 1];
              if (
                Math.abs(prevEnd.lat - seg.startLat) < 1e-5 &&
                Math.abs(prevEnd.lng - seg.startLng) < 1e-5
              ) {
                lastRun.pts.push({ lat: seg.endLat, lng: seg.endLng });
                continue;
              }
            }
            navColorRuns.push({
              colorHex,
              pts: [
                { lat: seg.startLat, lng: seg.startLng },
                { lat: seg.endLat, lng: seg.endLng },
              ],
            });
          }

          for (const run of navColorRuns) {
            ctx.beginPath();
            run.pts.forEach((pt, idx) => {
              const sp = onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, width, height);
              if (idx === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            });
            ctx.strokeStyle = run.colorHex;
            ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.setLineDash(navDashPattern);
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // Draw small waypoint dots at major turn points when Safe Path is active
          if (isSafePathModeNow && navSafePathResult!.turnPoints.length > 0) {
            const activeTurnIdx = navTurnGuidance?.activeTurnIndex ?? 0;
            for (const tp of navSafePathResult!.turnPoints) {
              if (tp.isFinalTarget) continue;
              const tpScreen = onlineCameraLatLonToScreen(tp.lat, tp.lng, onlineCamera, width, height);
              const isNextTurn = tp.index === activeTurnIdx;
              ctx.beginPath();
              ctx.arc(tpScreen.x, tpScreen.y, isNextTurn ? 5.5 : 4, 0, Math.PI * 2);
              ctx.fillStyle = isNextTurn ? '#22c55e' : '#ffffff';
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }
          }
        } else if (isSnappedNavModeNow) {
          const snappedScreenPts = navRoutedPoints.map((pt) =>
            onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, width, height)
          );
          ctx.beginPath();
          snappedScreenPts.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 5.0;
          ctx.setLineDash([]);
          ctx.stroke();

          ctx.beginPath();
          snappedScreenPts.forEach((p, idx) =>
            idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
          );
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([]);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(origScreen.x, origScreen.y);
          ctx.lineTo(destScreen.x, destScreen.y);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 5.0;
          ctx.setLineDash([10, 6]);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(origScreen.x, origScreen.y);
          ctx.lineTo(destScreen.x, destScreen.y);
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([10, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Inline rotated 3D segment distance label along Navigate To leg
        const navDistMeters =
          (isSafePathModeNow
            ? navSafePathResult?.totalPathDistanceMeters
            : navSlopeAnalysis?.totalDistanceMeters) ||
          calculateLeafletDistance(
            { lat: origLat, lon: origLon },
            { lat: navTarget.lat, lon: navTarget.lng }
          );
        if (Math.hypot(destScreen.x - origScreen.x, destScreen.y - origScreen.y) >= 28) {
          const midX = (origScreen.x + destScreen.x) / 2;
          const midY = (origScreen.y + destScreen.y) / 2;
          const angleRad =
            (computeReadableSegmentLabelAngleDeg(
              origScreen.x,
              origScreen.y,
              destScreen.x,
              destScreen.y
            ) *
              Math.PI) /
            180;
          const labelText = formatGaiaSegmentDistanceLabel(navDistMeters, activeUnits);
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate(angleRad);
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.lineWidth = 3.5;
          ctx.lineJoin = 'round';
          ctx.strokeText(labelText, 0, -5);
          ctx.fillStyle = '#0f172a';
          ctx.fillText(labelText, 0, -5);
          ctx.restore();
        }

        // Bullseye circular node markers at Origin & Destination
        for (const ep of [origScreen, destScreen]) {
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#16a34a';
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
      return;
    }

    // Basemap Online & Overlay Peta Raster sudah dirender di canvas layer masing-masing (z-index 10 & z-index 20).

    // 2. Draw Dynamic Main UTM Grid Overlay (Easting / Northing)
    if (layers.showNeatlineGrid) {
      // Visible viewport bounds in map pixel coordinates (clamped to map sheet)
      const rawVpMinPx = -mapTransform.x / mapTransform.scale;
      const rawVpMaxPx = (width - mapTransform.x) / mapTransform.scale;
      const rawVpMinPy = -mapTransform.y / mapTransform.scale;
      const rawVpMaxPy = (height - mapTransform.y) / mapTransform.scale;

      const visMinPx = Math.max(0, Math.min(logicalW, rawVpMinPx));
      const visMaxPx = Math.max(0, Math.min(logicalW, rawVpMaxPx));
      const visMinPy = Math.max(0, Math.min(logicalH, rawVpMinPy));
      const visMaxPy = Math.max(0, Math.min(logicalH, rawVpMaxPy));

      const effMinPx = visMaxPx - visMinPx > 60 ? visMinPx : 0;
      const effMaxPx = visMaxPx - visMinPx > 60 ? visMaxPx : logicalW;
      const effMinPy = visMaxPy - visMinPy > 60 ? visMinPy : 0;
      const effMaxPy = visMaxPy - visMinPy > 60 ? visMaxPy : logicalH;

      const [visUlE, visUlN] = pixelToUtm(effMinPx, effMinPy, calibration);
      const [visLrE, visLrN] = pixelToUtm(effMaxPx, effMaxPy, calibration);

      // Compute dynamic interval step from visible viewport bounding box
      const visUtmGrid = computeDynamicUtmGridLines(
        {
          minE: Math.min(visUlE, visLrE),
          maxE: Math.max(visUlE, visLrE),
          minN: Math.min(visUlN, visLrN),
          maxN: Math.max(visUlN, visLrN),
        },
        7
      );
      const stepMeters = visUtmGrid.stepMeters;

      const sheetMinE = Math.min(calibration.upperLeftX, calibration.lowerRightX);
      const sheetMaxE = Math.max(calibration.upperLeftX, calibration.lowerRightX);
      const sheetMinN = Math.min(calibration.lowerRightY, calibration.upperLeftY);
      const sheetMaxN = Math.max(calibration.lowerRightY, calibration.upperLeftY);

      const startE = Math.ceil(sheetMinE / stepMeters) * stepMeters;
      const endE = Math.floor(sheetMaxE / stepMeters) * stepMeters;
      const startN = Math.ceil(sheetMinN / stepMeters) * stepMeters;
      const endN = Math.floor(sheetMaxN / stepMeters) * stepMeters;

      let eastingCount = 0;
      let northingCount = 0;

      ctx.save();
      const fontPx = Math.max(9.5, 10.5 / mapTransform.scale);
      ctx.font = `bold ${fontPx}px monospace`;

      // Easting grid lines (Vertical)
      for (let e = startE, idx = 0; e <= endE; e += stepMeters, idx++) {
        eastingCount++;
        const [px1, py1] = utmToPixel(e, calibration.upperLeftY, calibration);
        const [px2, py2] = utmToPixel(e, calibration.lowerRightY, calibration);

        // White outer halo for high contrast on topographic map
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.6 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Emerald green core UTM grid line
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.92)';
        ctx.lineWidth = (e % 1000 === 0 ? 1.4 : 1.1) / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Viewport-anchored Easting badge
        const label = e % 1000 === 0 ? `${Math.round(e / 1000)} (${e}mE)` : `${e}mE`;
        const labelX = (px1 + px2) / 2;
        if (
          labelX >= effMinPx + 20 / mapTransform.scale &&
          labelX <= effMaxPx - 20 / mapTransform.scale
        ) {
          const tw = ctx.measureText(label).width;
          const padX = 4.5 / mapTransform.scale;
          const boxW = tw + padX * 2;
          const boxH = 15 / mapTransform.scale;
          const topBadgeY = effMinPy + (6 + (idx % 2) * 16) / mapTransform.scale;
          const botBadgeY = effMaxPy - boxH - (6 + (idx % 2) * 16) / mapTransform.scale;

          for (const badgeY of [topBadgeY, botBadgeY]) {
            ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.88)';
            ctx.lineWidth = 1 / mapTransform.scale;
            ctx.beginPath();
            ctx.roundRect(labelX - boxW / 2, badgeY, boxW, boxH, 3 / mapTransform.scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ecfdf5';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, labelX, badgeY + boxH / 2);
          }
        }
      }

      // Northing grid lines (Horizontal)
      for (let n = startN; n <= endN; n += stepMeters) {
        northingCount++;
        const [px1, py1] = utmToPixel(calibration.upperLeftX, n, calibration);
        const [px2, py2] = utmToPixel(calibration.lowerRightX, n, calibration);

        // White outer halo
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.6 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Emerald green core UTM grid line
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.92)';
        ctx.lineWidth = (n % 1000 === 0 ? 1.4 : 1.1) / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Viewport-anchored Northing badge
        const label = n % 1000 === 0 ? `${Math.round(n / 1000)} (${n}mN)` : `${n}mN`;
        const labelY = (py1 + py2) / 2;
        if (
          labelY >= effMinPy + 22 / mapTransform.scale &&
          labelY <= effMaxPy - 22 / mapTransform.scale
        ) {
          const tw = ctx.measureText(label).width;
          const padX = 4.5 / mapTransform.scale;
          const boxW = tw + padX * 2;
          const boxH = 15 / mapTransform.scale;
          const leftBadgeX = effMinPx + 6 / mapTransform.scale;
          const rightBadgeX = effMaxPx - boxW - 6 / mapTransform.scale;

          for (const badgeX of [leftBadgeX, rightBadgeX]) {
            ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.88)';
            ctx.lineWidth = 1 / mapTransform.scale;
            ctx.beginPath();
            ctx.roundRect(badgeX, labelY - boxH / 2, boxW, boxH, 3 / mapTransform.scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ecfdf5';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, badgeX + padX, labelY);
          }
        }
      }
      ctx.restore();

      canvas.dataset.utmGridRendered = 'true';
      canvas.dataset.utmEastingCount = String(eastingCount);
      canvas.dataset.utmNorthingCount = String(northingCount);
      canvas.dataset.utmStepMeters = String(stepMeters);
    } else {
      canvas.dataset.utmGridRendered = 'false';
      canvas.dataset.utmEastingCount = '0';
      canvas.dataset.utmNorthingCount = '0';
      canvas.dataset.utmStepMeters = '0';
    }

    // 3A. Draw Dynamic Geographic Graticule (Lat/Lon DMS) Overlay on Raster / UTM Map
    if (layers.showGraticule) {
      const zone = calibration.zone || 49;
      const isSouth = (calibration.hemisphere || 'S') === 'S';

      // Visible viewport bounds in map pixel coordinates (clamped to map sheet with margin)
      const rawVpMinPx = -mapTransform.x / mapTransform.scale;
      const rawVpMaxPx = (width - mapTransform.x) / mapTransform.scale;
      const rawVpMinPy = -mapTransform.y / mapTransform.scale;
      const rawVpMaxPy = (height - mapTransform.y) / mapTransform.scale;

      const visMinPx = Math.max(0, Math.min(logicalW, rawVpMinPx));
      const visMaxPx = Math.max(0, Math.min(logicalW, rawVpMaxPx));
      const visMinPy = Math.max(0, Math.min(logicalH, rawVpMinPy));
      const visMaxPy = Math.max(0, Math.min(logicalH, rawVpMaxPy));

      const effMinPx = visMaxPx - visMinPx > 60 ? visMinPx : 0;
      const effMaxPx = visMaxPx - visMinPx > 60 ? visMaxPx : logicalW;
      const effMinPy = visMaxPy - visMinPy > 60 ? visMinPy : 0;
      const effMaxPy = visMaxPy - visMinPy > 60 ? visMaxPy : logicalH;

      const [visUlE, visUlN] = pixelToUtm(effMinPx, effMinPy, calibration);
      const [visLrE, visLrN] = pixelToUtm(effMaxPx, effMaxPy, calibration);
      const visUlGeo = utmToLatLon(visUlE, visUlN, zone, isSouth);
      const visLrGeo = utmToLatLon(visLrE, visLrN, zone, isSouth);

      const [sheetUlE, sheetUlN] = pixelToUtm(0, 0, calibration);
      const [sheetLrE, sheetLrN] = pixelToUtm(logicalW, logicalH, calibration);
      const sheetUlGeo = utmToLatLon(sheetUlE, sheetUlN, zone, isSouth);
      const sheetLrGeo = utmToLatLon(sheetLrE, sheetLrN, zone, isSouth);

      const sheetMinLat = Math.min(sheetUlGeo.lat, sheetLrGeo.lat);
      const sheetMaxLat = Math.max(sheetUlGeo.lat, sheetLrGeo.lat);
      const sheetMinLon = Math.min(sheetUlGeo.lon, sheetLrGeo.lon);
      const sheetMaxLon = Math.max(sheetUlGeo.lon, sheetLrGeo.lon);

      // Compute dynamic interval from visible viewport bounding box, then generate lines across full sheet
      const visGrat = computeDynamicGraticuleLines(
        {
          minLat: Math.min(visUlGeo.lat, visLrGeo.lat),
          maxLat: Math.max(visUlGeo.lat, visLrGeo.lat),
          minLon: Math.min(visUlGeo.lon, visLrGeo.lon),
          maxLon: Math.max(visUlGeo.lon, visLrGeo.lon),
        },
        5
      );
      const stepSec = visGrat.stepArcSeconds;

      const startLonSec = Math.ceil((sheetMinLon * 3600) / stepSec) * stepSec;
      const endLonSec = Math.floor((sheetMaxLon * 3600) / stepSec) * stepSec;
      const startLatSec = Math.ceil((sheetMinLat * 3600) / stepSec) * stepSec;
      const endLatSec = Math.floor((sheetMaxLat * 3600) / stepSec) * stepSec;

      const gratFull = computeDynamicGraticuleLines(
        {
          minLat: sheetMinLat,
          maxLat: sheetMaxLat,
          minLon: sheetMinLon,
          maxLon: sheetMaxLon,
        },
        Math.max(
          3,
          Math.round(
            Math.max(sheetMaxLat - sheetMinLat, sheetMaxLon - sheetMinLon) /
              Math.max(1e-6, stepSec / 3600)
          )
        )
      );

      canvas.dataset.graticuleRendered = 'true';
      canvas.dataset.graticuleLatCount = String(gratFull.latLines.length);
      canvas.dataset.graticuleLonCount = String(gratFull.lonLines.length);
      canvas.dataset.graticuleStepSec = String(gratFull.stepArcSeconds);

      ctx.save();
      const fontPx = Math.max(9.5, 10.5 / mapTransform.scale);
      ctx.font = `bold ${fontPx}px monospace`;

      // 1. Longitude Meridians (Vertical Graticule Lines)
      gratFull.lonLines.forEach((lonLine, idx) => {
        const [eTop, nTop] = latLonToUtm(sheetMaxLat, lonLine.deg, zone, isSouth);
        const [eBot, nBot] = latLonToUtm(sheetMinLat, lonLine.deg, zone, isSouth);
        const [px1, py1] = utmToPixel(eTop, nTop, calibration);
        const [px2, py2] = utmToPixel(eBot, nBot, calibration);

        // White outer halo for high contrast on dark contour lines
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.6 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Deep Sky/Cyan dashed core graticule line (1.3px screen thickness)
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.92)';
        ctx.lineWidth = 1.3 / mapTransform.scale;
        ctx.setLineDash([7 / mapTransform.scale, 4 / mapTransform.scale]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Dynamic DMS label badge anchored inside the visible top and bottom edges
        const labelX = (px1 + px2) / 2;
        if (labelX >= effMinPx + 24 / mapTransform.scale && labelX <= effMaxPx - 24 / mapTransform.scale) {
          const tw = ctx.measureText(lonLine.label).width;
          const padX = 5 / mapTransform.scale;
          const boxW = tw + padX * 2;
          const boxH = 16 / mapTransform.scale;
          const topBadgeY = effMinPy + (8 + (idx % 2) * 18) / mapTransform.scale;
          const botBadgeY = effMaxPy - boxH - (22 + (idx % 2) * 18) / mapTransform.scale;

          for (const badgeY of [topBadgeY, botBadgeY]) {
            ctx.fillStyle = 'rgba(12, 74, 110, 0.92)';
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
            ctx.lineWidth = 1.1 / mapTransform.scale;
            ctx.beginPath();
            ctx.roundRect(labelX - boxW / 2, badgeY, boxW, boxH, 3 / mapTransform.scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f0f9ff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lonLine.label, labelX, badgeY + boxH / 2);
          }
        }
      });

      // 2. Latitude Parallels (Horizontal Graticule Lines)
      gratFull.latLines.forEach((latLine) => {
        const [eLeft, nLeft] = latLonToUtm(latLine.deg, sheetMinLon, zone, isSouth);
        const [eRight, nRight] = latLonToUtm(latLine.deg, sheetMaxLon, zone, isSouth);
        const [px1, py1] = utmToPixel(eLeft, nLeft, calibration);
        const [px2, py2] = utmToPixel(eRight, nRight, calibration);

        // White outer halo
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.6 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        // Deep Sky/Cyan dashed core graticule line
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.92)';
        ctx.lineWidth = 1.3 / mapTransform.scale;
        ctx.setLineDash([7 / mapTransform.scale, 4 / mapTransform.scale]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Dynamic DMS label badge anchored inside the visible left edge
        const labelY = (py1 + py2) / 2;
        if (labelY >= effMinPy + 24 / mapTransform.scale && labelY <= effMaxPy - 24 / mapTransform.scale) {
          const tw = ctx.measureText(latLine.label).width;
          const padX = 5 / mapTransform.scale;
          const boxW = tw + padX * 2;
          const boxH = 16 / mapTransform.scale;
          const leftBadgeX = effMinPx + 8 / mapTransform.scale;

          ctx.fillStyle = 'rgba(12, 74, 110, 0.92)';
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
          ctx.lineWidth = 1.1 / mapTransform.scale;
          ctx.beginPath();
          ctx.roundRect(leftBadgeX, labelY - boxH / 2, boxW, boxH, 3 / mapTransform.scale);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#f0f9ff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(latLine.label, leftBadgeX + padX, labelY);
        }
      });

      // Suppress unused variable warnings for start/end bounds
      void startLonSec;
      void endLonSec;
      void startLatSec;
      void endLatSec;
      ctx.restore();
    } else {
      canvas.dataset.graticuleRendered = 'false';
      canvas.dataset.graticuleLatCount = '0';
      canvas.dataset.graticuleLonCount = '0';
      canvas.dataset.graticuleStepSec = '0';
    }

    // 3B. Teks Koordinat Batas (4 Pojok Peta) DI-SEMBUNYIKAN dari layar navigasi/peta utama (main canvas).
    // Teks koordinat batas hanya di-render pada layar "Menu Peta Print" (MapCropPrintModal) & hasil akhir cetak (PDF/Image).

    // 4. Draw Waypoints (Tactical Visual Marking / Icon for Manual Click/Touch, GPX/KML/KMZ Imported, and Landmarks)
    if (Boolean(layers.showWaypoints)) {
      const baseWaypoints = waypoints || [];
      // Merge any standalone KML/GPX Point features if not already in baseWaypoints
      const extraKmlWaypoints: MapWaypoint[] = [];
      if (kmlFeatures && kmlFeatures.length > 0) {
        kmlFeatures.forEach((feat, fIdx) => {
          if (feat.type === 'Point' && feat.coordinates[0]) {
            const [lon, lat] = feat.coordinates[0];
            const [easting, northing] = latLonToUtm(
              lat,
              lon,
              calibration.zone || 49,
              calibration.hemisphere !== 'N'
            );
            const alreadyInList = baseWaypoints.some(
              (w) => Math.hypot(w.utmEasting - easting, w.utmNorthing - northing) < 5
            );
            if (!alreadyInList) {
              extraKmlWaypoints.push({
                id: feat.id || `kml-wp-${fIdx}`,
                name: feat.name || `WP-KML-${fIdx + 1}`,
                category: 'post',
                utmEasting: Math.round(easting),
                utmNorthing: Math.round(northing),
                description: feat.description || 'Diimpor dari KML/KMZ',
                color: feat.color || '#f59e0b',
                isCustom: true,
                visible: true,
              });
            }
          }
        });
      }

      const activeWaypoints = [...baseWaypoints, ...extraKmlWaypoints];

      for (const wp of activeWaypoints) {
        if (wp.visible === false) continue;
        const [px, py] = utmToPixel(wp.utmEasting, wp.utmNorthing, calibration);
        const spec = computeWaypointCanvasMarkerSpec(wp, mapTransform.scale);

        ctx.save();

        // 4.1 Outer Tactical Target Ring & Cardinal Ticks for Additional / Manual / Imported Waypoints
        if (spec.isAdditionalOrImported) {
          const ringR = spec.outerRingRadiusMapPx;
          ctx.beginPath();
          ctx.arc(px, py, ringR, 0, Math.PI * 2);
          ctx.fillStyle = `${spec.pinColor}28`;
          ctx.fill();
          ctx.strokeStyle = spec.accentColor;
          ctx.lineWidth = 1.8 / mapTransform.scale;
          ctx.setLineDash([4 / mapTransform.scale, 3 / mapTransform.scale]);
          ctx.stroke();
          ctx.setLineDash([]);

          // 4 Cardinal Crosshair Ticks around (px, py)
          const tickInner = ringR * 0.72;
          const tickOuter = ringR * 1.25;
          ctx.beginPath();
          ctx.moveTo(px - tickOuter, py);
          ctx.lineTo(px - tickInner, py);
          ctx.moveTo(px + tickInner, py);
          ctx.lineTo(px + tickOuter, py);
          ctx.moveTo(px, py - tickOuter);
          ctx.lineTo(px, py - tickInner);
          ctx.moveTo(px, py + tickInner);
          ctx.lineTo(px, py + tickOuter);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 2.2 / mapTransform.scale;
          ctx.stroke();
        }

        // 4.2 Exact Coordinate Anchor Dot at (px, py)
        ctx.beginPath();
        ctx.arc(px, py, spec.anchorDotRadiusMapPx, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 / mapTransform.scale;
        ctx.stroke();

        const isSelectedWp = Boolean(selectedWaypointId && wp.id === selectedWaypointId);
        // 4.3 Tactical Map Pin Icon (Teardrop Pin + Inner Category Vector Symbol)
        const r = spec.pinHeadRadiusMapPx * (isSelectedWp ? 1.18 : 1);
        const pinH = spec.pinHeightMapPx * (isSelectedWp ? 1.15 : 1);
        const headCy = py - pinH + r;

        if (isSelectedWp) {
          ctx.beginPath();
          ctx.arc(px, headCy, r + 6 / mapTransform.scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3 / mapTransform.scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, headCy, r + 3 / mapTransform.scale, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.4 / mapTransform.scale;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(px, py - 1.5 / mapTransform.scale);
        ctx.bezierCurveTo(
          px - r * 0.95,
          headCy + r * 0.85,
          px - r,
          headCy + r * 0.25,
          px - r,
          headCy
        );
        ctx.arc(px, headCy, r, Math.PI, 0, false);
        ctx.bezierCurveTo(
          px + r,
          headCy + r * 0.25,
          px + r * 0.95,
          headCy + r * 0.85,
          px,
          py - 1.5 / mapTransform.scale
        );
        ctx.closePath();

        // Dark outer shadow stroke for high contrast on raster contours
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.lineWidth = 3.8 / mapTransform.scale;
        ctx.stroke();

        // Pin Body Fill
        ctx.fillStyle = spec.pinColor;
        ctx.fill();

        // Crisp White Inner Casing
        ctx.strokeStyle = spec.isAdditionalOrImported ? spec.accentColor : '#ffffff';
        ctx.lineWidth = 1.8 / mapTransform.scale;
        ctx.stroke();

        // 4.4 Inner Category Vector Icon Glyph inside Pin Head (px, headCy)
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 / mapTransform.scale;
        const gSize = r * 0.52;

        if (spec.symbolGlyph === 'summit') {
          // Mountain Peak Triangle (▲)
          ctx.beginPath();
          ctx.moveTo(px, headCy - gSize * 0.95);
          ctx.lineTo(px + gSize * 0.95, headCy + gSize * 0.75);
          ctx.lineTo(px - gSize * 0.95, headCy + gSize * 0.75);
          ctx.closePath();
          ctx.fill();
        } else if (spec.symbolGlyph === 'camp') {
          // Bivouac / Camp Tent Icon
          ctx.beginPath();
          ctx.moveTo(px, headCy - gSize * 0.95);
          ctx.lineTo(px + gSize, headCy + gSize * 0.75);
          ctx.lineTo(px - gSize, headCy + gSize * 0.75);
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px, headCy - gSize * 0.2);
          ctx.lineTo(px, headCy + gSize * 0.75);
          ctx.stroke();
        } else if (spec.symbolGlyph === 'waterfall') {
          // Water Droplet / Wave Icon
          ctx.beginPath();
          ctx.moveTo(px, headCy - gSize);
          ctx.quadraticCurveTo(px + gSize * 0.9, headCy + gSize * 0.2, px, headCy + gSize * 0.9);
          ctx.quadraticCurveTo(px - gSize * 0.9, headCy + gSize * 0.2, px, headCy - gSize);
          ctx.closePath();
          ctx.fill();
        } else if (spec.symbolGlyph === 'resort') {
          // Basecamp / Building Icon
          ctx.beginPath();
          ctx.moveTo(px - gSize, headCy - gSize * 0.1);
          ctx.lineTo(px, headCy - gSize * 0.95);
          ctx.lineTo(px + gSize, headCy - gSize * 0.1);
          ctx.stroke();
          ctx.fillRect(
            px - gSize * 0.65,
            headCy - gSize * 0.1,
            gSize * 1.3,
            gSize * 0.9
          );
        } else {
          // Tactical Flag / Target Crosshair Icon for Post / Custom / Imported Waypoint
          ctx.beginPath();
          ctx.arc(px, headCy, gSize * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(px - gSize * 0.95, headCy);
          ctx.lineTo(px + gSize * 0.95, headCy);
          ctx.moveTo(px, headCy - gSize * 0.95);
          ctx.lineTo(px, headCy + gSize * 0.95);
          ctx.stroke();
        }

        // 4.5 High-Contrast Label Badge next to the Waypoint Pin Icon
        if (vectorLabels.point) {
          const fontPx = (spec.isAdditionalOrImported ? 11.5 : 10.5) / mapTransform.scale;
          ctx.font = `bold ${fontPx}px sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';

          const prefixTag = spec.isImportedFromFile
            ? '[GPX/KML] '
            : spec.isAdditionalOrImported
            ? '[WP] '
            : '';
          const labelStr = `${prefixTag}${wp.name}`;
          const textW = ctx.measureText(labelStr).width;
          const padX = 5 / mapTransform.scale;
          const badgeH = 16 / mapTransform.scale;
          const badgeW = textW + padX * 2;
          const badgeX = px + r + 5 / mapTransform.scale;
          const badgeY = headCy - badgeH / 2;

          if (spec.isAdditionalOrImported) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.strokeStyle = spec.pinColor;
            ctx.lineWidth = 1.5 / mapTransform.scale;
            ctx.beginPath();
            ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4 / mapTransform.scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = spec.accentColor;
            ctx.fillText(labelStr, badgeX + padX, headCy);
          } else {
            ctx.lineJoin = 'round';
            ctx.miterLimit = 2;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.lineWidth = 3.5 / mapTransform.scale;
            ctx.strokeText(labelStr, badgeX, headCy);
            ctx.fillStyle = '#0f172a';
            ctx.fillText(labelStr, badgeX, headCy);
          }
        }

        ctx.restore();
      }
    }

    // 4B. Draw Tactical Areas (Smooth Polygon Rendering + Visible Fill Opacity >= 0.35 + 1px Outline + Whole-Object 1-ID Selection)
    if (areas && areas.length > 0) {
      for (const area of areas) {
        if (!shouldRenderAreaForLayers(area, layers)) continue;
        ctx.save();
        const isAreaSelected = Boolean(selectedAreaId && selectedAreaId === area.id);
        const isOtherAreaDimmed = Boolean(selectedAreaId && selectedAreaId !== area.id);
        const areaColor = area.color || '#FFA500';
        const areaFillColor = area.fillColor || area.color || '#FFA500';
        const areaFillOpacity = isAreaSelected
          ? 0.35
          : isOtherAreaDimmed
          ? 0.1
          : Math.max(0.35, Math.min(0.85, area.fillOpacity ?? 0.35));

        const rawAreaPixels = area.points.map((pt) => {
          const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
          return { x: px, y: py };
        });
        const smoothAreaPixels = computeSmoothCurvePoints(rawAreaPixels, {
          closed: true,
          tension: 0.35,
          segmentsPerSpan: 8,
        });

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.beginPath();
        smoothAreaPixels.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();

        ctx.save();
        ctx.globalAlpha = areaFillOpacity;
        ctx.fillStyle = areaFillColor;
        ctx.fill();
        ctx.restore();

        // Crisp White/Cyan outer border highlight when this Area is selected
        if (isAreaSelected) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 5 / mapTransform.scale;
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5 / mapTransform.scale;
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        if (isOtherAreaDimmed) {
          ctx.globalAlpha = 0.4;
        }
        ctx.strokeStyle = isAreaSelected ? '#38bdf8' : areaColor;
        ctx.lineWidth = (isAreaSelected ? 2 : resolveLineWeight(area)) / mapTransform.scale;
        ctx.stroke();
        ctx.restore();

        // Segment nodes (vertices P1..Pn) are HIDDEN in normal state;
        // ONLY rendered when "Cut / Divide / Split" edit mode is active!
        if (isCutDivideSplitActive) {
          area.points.forEach((pt, idx) => {
            const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(px, py, 5 / mapTransform.scale, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2 / mapTransform.scale;
            ctx.stroke();

            if (mapTransform.scale > 0.25) {
              ctx.font = `bold ${9.5 / mapTransform.scale}px monospace`;
              ctx.fillStyle = '#fde047';
              ctx.fillText(`P${idx + 1}`, px + 6 / mapTransform.scale, py - 4 / mapTransform.scale);
            }
          });
        }

        // Draw Centroid Area Badge
        if (vectorLabels.polygon) {
          const calc = calculatePolygonAreaAndPerimeter(area.points);
          const [cx, cy] = utmToPixel(calc.centroid.easting, calc.centroid.northing, calibration);
          const titleLine = isAreaSelected ? `★ ${area.name} [TERPILIH UTUH]` : area.name;
          const metricLine = `Luas: ${calc.formattedSummary} | Kel: ${Math.round(calc.perimeterMeters)}m`;

          ctx.font = `bold ${10.5 / mapTransform.scale}px monospace`;
          const w1 = ctx.measureText(titleLine).width;
          const w2 = ctx.measureText(metricLine).width;
          const boxW = Math.max(w1, w2) + 16 / mapTransform.scale;
          const boxH = 32 / mapTransform.scale;

          ctx.fillStyle = isAreaSelected ? 'rgba(6, 78, 59, 0.94)' : 'rgba(2, 6, 23, 0.88)';
          ctx.strokeStyle = isAreaSelected ? '#fde047' : areaColor;
          ctx.lineWidth = (isAreaSelected ? 2.4 : 1.5) / mapTransform.scale;
          ctx.beginPath();
          ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 5 / mapTransform.scale);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isAreaSelected ? '#fde047' : '#6ee7b7';
          ctx.fillText(titleLine, cx - w1 / 2, cy - 3 / mapTransform.scale);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(metricLine, cx - w2 / 2, cy + 10 / mapTransform.scale);
        }
        ctx.restore();
      }
    }

    // 4C. Draw Draft Area Polygon Preview (Active draw_area tool)
    if (activeTool === 'draw_area' && draftAreaPoints.length > 0) {
      const previewPts = hoverPoint
        ? [...draftAreaPoints, { id: 'hover', easting: hoverPoint.easting, northing: hoverPoint.northing }]
        : draftAreaPoints;

      const rawDraftAreaPx = previewPts.map((pt) => {
        const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
        return { x: px, y: py };
      });
      const smoothDraftAreaPx =
        rawDraftAreaPx.length >= 3
          ? computeSmoothCurvePoints(rawDraftAreaPx, {
              closed: true,
              tension: 0.35,
              segmentsPerSpan: 8,
            })
          : rawDraftAreaPx;

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      smoothDraftAreaPx.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      if (previewPts.length >= 3) {
        ctx.closePath();
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#FFA500';
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = '#FFA500';
      ctx.lineWidth = 1.5 / mapTransform.scale;
      ctx.setLineDash([6 / mapTransform.scale, 4 / mapTransform.scale]);
      ctx.stroke();
      ctx.setLineDash([]);

      previewPts.forEach((pt, idx) => {
        const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
        ctx.fillStyle = idx === previewPts.length - 1 && hoverPoint ? '#fde047' : '#10b981';
        ctx.beginPath();
        ctx.arc(px, py, 5 / mapTransform.scale, 0, Math.PI * 2);
        ctx.fill();
      });

      if (previewPts.length >= 3) {
        const calc = calculatePolygonAreaAndPerimeter(previewPts);
        const [cx, cy] = utmToPixel(calc.centroid.easting, calc.centroid.northing, calibration);
        const liveLabel = `LIVE LUAS: ${calc.formattedSummary} | Kel: ${Math.round(calc.perimeterMeters)}m`;
        ctx.font = `bold ${11 / mapTransform.scale}px monospace`;
        const tw = ctx.measureText(liveLabel).width;
        ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.5 / mapTransform.scale;
        ctx.beginPath();
        ctx.roundRect(
          cx - tw / 2 - 8 / mapTransform.scale,
          cy - 12 / mapTransform.scale,
          tw + 16 / mapTransform.scale,
          24 / mapTransform.scale,
          4 / mapTransform.scale
        );
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ecfdf5';
        ctx.fillText(liveLabel, cx - tw / 2, cy + 4 / mapTransform.scale);
      }
      ctx.restore();
    }

    // 4D. Draw Tactical Routes / Tracklogs (1px Line Weight + Dynamic Color Preserved + Segment Nodes ONLY in Cut/Divide/Split mode)
    const activeSelectedTrackIdRaster =
      selectedTrackId !== undefined ? selectedTrackId : selectedRouteId;
    const hasAnySelectedTrackRaster = Boolean(activeSelectedTrackIdRaster);
    if (routes && routes.length > 0) {
      for (const route of routes) {
        if (!shouldRenderRouteForLayers(route, layers)) continue;
        ctx.save();
        const isTracklog =
          isTracklogRoute(route) ||
          Boolean(route.hideSegmentDotsAndLabels && route.lineType === 'tracklog');
        const baseColor = isTracklog
          ? TRACKLOG_GAIA_SOLID_RED_HEX
          : route.color || '#f59e0b';
        const baseWeight = isTracklog ? TRACKLOG_POLYLINE_WEIGHT : resolveLineWeight(route);
        const isRouteSelected = activeSelectedTrackIdRaster === route.id;
        const routeAlpha = hasAnySelectedTrackRaster && !isRouteSelected ? 0.45 : 1.0;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const rawRoutePixels = route.points.map((pt) => {
          const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
          return { x: px, y: py };
        });
        const smoothRoutePixels = isTracklog
          ? rawRoutePixels
          : computeSmoothCurvePoints(rawRoutePixels, {
              closed: false,
              tension: 0.45,
              segmentsPerSpan: 10,
            });

        const hasSlopeRunsRaster = Boolean(
          route.slopeSegments &&
            route.slopeSegments.length > 0 &&
            route.slopeSummary?.hasElevationData
        );
        const mergedSlopeRunsRaster = hasSlopeRunsRaster
          ? mergeConsecutiveSlopeColorRuns(route.slopeSegments)
          : [];
        const casingPixelsRaster =
          mergedSlopeRunsRaster.length > 0
            ? mergedSlopeRunsRaster.flatMap((run, rIdx) =>
                (rIdx === 0 ? run.points : run.points.slice(1)).map((p) => {
                  const [px, py] = utmToPixel(p.easting, p.northing, calibration);
                  return { x: px, y: py };
                })
              )
            : smoothRoutePixels;

        // LAYER 1 (Single Continuous Base / Selection Casing): ONE continuous polyline covering the ENTIRE track
        if (casingPixelsRaster.length >= 2) {
          ctx.save();
          ctx.setLineDash([]);
          if (isRouteSelected) {
            ctx.globalAlpha = TRACK_SELECTED_CASING_OPACITY;
            ctx.beginPath();
            casingPixelsRaster.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.strokeStyle = TRACK_SELECTED_CASING_COLOR;
            ctx.lineWidth = (TRACK_SELECTED_CASING_WEIGHT + 2) / mapTransform.scale;
            ctx.stroke();

            ctx.beginPath();
            casingPixelsRaster.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.strokeStyle = TRACK_SELECTED_CASING_INNER_COLOR;
            ctx.lineWidth = TRACK_SELECTED_CASING_WEIGHT / mapTransform.scale;
            ctx.stroke();
          } else {
            ctx.globalAlpha = TRACK_BASE_CASING_OPACITY * routeAlpha;
            ctx.beginPath();
            casingPixelsRaster.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
            ctx.lineWidth = TRACK_BASE_CASING_WEIGHT / mapTransform.scale;
            ctx.stroke();
          }
          ctx.restore();
        }

        // LAYER 2 (Smooth Multicolor Slope Runs or Continuous Base Line directly ON TOP, weight: 4, NO per-segment borders)
        ctx.globalAlpha = routeAlpha;
        ctx.setLineDash([]);
        if (mergedSlopeRunsRaster.length > 0) {
          ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT / mapTransform.scale;
          for (const run of mergedSlopeRunsRaster) {
            if (run.points.length < 2) continue;
            ctx.beginPath();
            run.points.forEach((p, idx) => {
              const [px, py] = utmToPixel(p.easting, p.northing, calibration);
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.strokeStyle = run.colorHex || '#22c55e';
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          smoothRoutePixels.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = baseColor;
          ctx.lineWidth = Math.max(TRACK_SLOPE_RUN_WEIGHT, baseWeight) / mapTransform.scale;
          ctx.stroke();
        }

        // Whole-Object Selection Badge when selected in Cut/Divide/Split edit mode
        if (vectorLabels.line && isRouteSelected && isCutDivideSplitActive) {

          // Whole-Object Selection Badge at midpoint of smooth curve
          const midPt = smoothRoutePixels[Math.floor(smoothRoutePixels.length / 2)] || smoothRoutePixels[0];
          if (midPt) {
            const distKm = (route.totalDistanceMeters / 1000).toFixed(2);
            const selLabel = `★ ${route.name} (${distKm} km)`;
            ctx.font = `bold ${10 / mapTransform.scale}px monospace`;
            const tw = ctx.measureText(selLabel).width;
            const padX = 7 / mapTransform.scale;
            const boxH = 20 / mapTransform.scale;
            const bx = midPt.x - tw / 2 - padX;
            const by = midPt.y - boxH - 8 / mapTransform.scale;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.8 / mapTransform.scale;
            ctx.beginPath();
            ctx.roundRect(bx, by, tw + padX * 2, boxH, 4 / mapTransform.scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            ctx.fillText(selLabel, bx + padX, by + 13.5 / mapTransform.scale);
          }
        } else if (vectorLabels.line && route.name && smoothRoutePixels.length >= 2) {
          const midPt = smoothRoutePixels[Math.floor(smoothRoutePixels.length / 2)] || smoothRoutePixels[0];
          if (midPt) {
            drawVectorNameBadgeOnCanvas(
              ctx,
              midPt.x,
              midPt.y - 12 / mapTransform.scale,
              route.name,
              baseColor,
              1 / mapTransform.scale
            );
          }
        }

        // 4. MODE EDIT ("Cut / Divide / Split" ONLY):
        //    Segment nodes (patahan garis / vertices) & division markers are HIDDEN in normal state,
        //    and ONLY appear and become interactive when Cut / Divide / Split mode is active!
        if (isCutDivideSplitActive) {
          // Draw interactive segment nodes (vertices)
          route.points.forEach((pt, vIdx) => {
            const [vx, vy] = utmToPixel(pt.easting, pt.northing, calibration);
            const isCutStart =
              cutSelection &&
              cutSelection.routeId === route.id &&
              cutSelection.startVertexIndex === vIdx;

            const nodeRadius = (isCutStart ? 7 : 5) / mapTransform.scale;
            ctx.beginPath();
            ctx.arc(vx, vy, nodeRadius, 0, Math.PI * 2);
            ctx.fillStyle = isCutStart ? '#ef4444' : '#0f172a';
            ctx.fill();
            ctx.strokeStyle = isCutStart ? '#ffffff' : '#fde047';
            ctx.lineWidth = (isCutStart ? 2.4 : 1.8) / mapTransform.scale;
            ctx.stroke();

            if (mapTransform.scale > 0.25 || isCutStart) {
              ctx.font = `bold ${9 / mapTransform.scale}px monospace`;
              ctx.fillStyle = isCutStart ? '#fca5a5' : '#fde047';
              ctx.fillText(
                `S${vIdx + 1}`,
                vx + 6 / mapTransform.scale,
                vy - 4 / mapTransform.scale
              );
            }
          });

          // Draw Division Interval Marks when in Cut / Divide / Split mode
          if (route.divisionMarkers && route.divisionMarkers.length > 1) {
            for (let mIdx = 1; mIdx < route.divisionMarkers.length; mIdx++) {
              const mk = route.divisionMarkers[mIdx];
              const prevMk = route.divisionMarkers[mIdx - 1];
              const [mpx, mpy] = utmToPixel(mk.easting, mk.northing, calibration);
              const [ppx, ppy] = utmToPixel(prevMk.easting, prevMk.northing, calibration);
              const dx = mpx - ppx;
              const dy = mpy - ppy;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const tickHalf = 6 / mapTransform.scale;

              ctx.beginPath();
              ctx.moveTo(mpx - nx * tickHalf, mpy - ny * tickHalf);
              ctx.lineTo(mpx + nx * tickHalf, mpy + ny * tickHalf);
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 2.0 / mapTransform.scale;
              ctx.stroke();
            }
          }

          // Interactive Line-Segment Highlight when hovering in Split / Divide / Cut mode
          if (hoverPoint) {
            const splitCheck = splitRouteAtPoint(
              route.points,
              hoverPoint.easting,
              hoverPoint.northing,
              (eVal, nVal, sIdx) => ({
                id: `hover-seg-${sIdx}`,
                easting: eVal,
                northing: nVal,
              })
            );
            if (splitCheck && splitCheck.distanceFromRouteMeters <= 600) {
              const segIdx = Math.min(
                route.points.length - 2,
                Math.max(0, splitCheck.part1.length - 2)
              );
              const sp1 = route.points[segIdx];
              const sp2 = route.points[segIdx + 1];
              if (sp1 && sp2) {
                const [sx1, sy1] = utmToPixel(sp1.easting, sp1.northing, calibration);
                const [sx2, sy2] = utmToPixel(sp2.easting, sp2.northing, calibration);
                ctx.beginPath();
                ctx.moveTo(sx1, sy1);
                ctx.lineTo(sx2, sy2);
                ctx.strokeStyle = '#22d3ee';
                ctx.lineWidth = 4.5 / mapTransform.scale;
                ctx.stroke();

                // Draw a perpendicular cut/split hairline + target node at projected split point
                const [hpx, hpy] = utmToPixel(
                  splitCheck.splitPoint.easting,
                  splitCheck.splitPoint.northing,
                  calibration
                );
                const dx = sx2 - sx1;
                const dy = sy2 - sy1;
                const len = Math.hypot(dx, dy) || 1;
                const nx = -dy / len;
                const ny = dx / len;
                const cutTick = 7.5 / mapTransform.scale;
                ctx.beginPath();
                ctx.moveTo(hpx - nx * cutTick, hpy - ny * cutTick);
                ctx.lineTo(hpx + nx * cutTick, hpy + ny * cutTick);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.2 / mapTransform.scale;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(hpx, hpy, 4.5 / mapTransform.scale, 0, Math.PI * 2);
                ctx.fillStyle = '#22d3ee';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.6 / mapTransform.scale;
                ctx.stroke();
              }
            }
          }
        }

        ctx.restore();
      }
    }

    // 4D-bis. Live Active Field Tracklog Recording Overlay on Raster Map (Gaia GPS style smooth solid red #EF4444 L.polyline, weight: 4)
    if (layers.showGpxLayer !== false && activeTracklogPoints && activeTracklogPoints.length > 0) {
      const trkPixels = activeTracklogPoints.map((pt) => {
        const [e, n] =
          pt.utmEasting && pt.utmNorthing
            ? [pt.utmEasting, pt.utmNorthing]
            : latLonToUtm(
                pt.lat,
                pt.lng,
                calibration.zone || 49,
                (calibration.hemisphere || 'S') !== 'N',
                currentDatum
              );
        const [px, py] = utmToPixel(e, n, calibration);
        return { x: px, y: py };
      });
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash([]);
      if (trkPixels.length >= 2) {
        ctx.beginPath();
        trkPixels.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = (TRACKLOG_POLYLINE_WEIGHT + 2) / mapTransform.scale;
        ctx.stroke();

        ctx.beginPath();
        trkPixels.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
        );
        ctx.strokeStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
        ctx.lineWidth = TRACKLOG_POLYLINE_WEIGHT / mapTransform.scale;
        ctx.stroke();
      }
      const firstPt = trkPixels[0];
      const lastPt = trkPixels[trkPixels.length - 1];
      if (firstPt) {
        ctx.beginPath();
        ctx.arc(firstPt.x, firstPt.y, 4.5 / mapTransform.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 / mapTransform.scale;
        ctx.stroke();
      }
      if (lastPt) {
        ctx.beginPath();
        ctx.arc(lastPt.x, lastPt.y, 5 / mapTransform.scale, 0, Math.PI * 2);
        ctx.fillStyle = TRACKLOG_GAIA_SOLID_RED_HEX;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8 / mapTransform.scale;
        ctx.stroke();
      }
      if (vectorLabels.line && trkPixels.length >= 2) {
        const midTrk = trkPixels[Math.floor(trkPixels.length / 2)];
        if (midTrk) {
          drawVectorNameBadgeOnCanvas(
            ctx,
            midTrk.x,
            midTrk.y - 12 / mapTransform.scale,
            'Tracklog',
            TRACKLOG_GAIA_SOLID_RED_HEX,
            1 / mapTransform.scale
          );
        }
      }
      ctx.restore();
    }

    // 4E. Draw Draft Route Preview (Active draw_route tool with smooth curve)
    if (activeTool === 'draw_route' && draftRoutePoints.length > 0) {
      const previewPts = hoverPoint
        ? [...draftRoutePoints, { id: 'hover', easting: hoverPoint.easting, northing: hoverPoint.northing }]
        : draftRoutePoints;

      const rawDraftRoutePx = previewPts.map((pt) => {
        const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
        return { x: px, y: py };
      });

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const hasDraftSlopeRaster =
        draftRouteSlopeSegments &&
        draftRouteSlopeSegments.length > 0 &&
        Boolean(draftRouteSlopeSummary?.hasElevationData);

      if (hasDraftSlopeRaster) {
        const mergedDraftRunsRaster = mergeConsecutiveSlopeColorRuns(draftRouteSlopeSegments);
        const draftCasingPtsRaster = mergedDraftRunsRaster.flatMap((run, rIdx) =>
          (rIdx === 0 ? run.points : run.points.slice(1)).map((p) => {
            const [px, py] = utmToPixel(p.easting, p.northing, calibration);
            return { x: px, y: py };
          })
        );
        if (draftCasingPtsRaster.length >= 2) {
          ctx.save();
          ctx.globalAlpha = TRACK_BASE_CASING_OPACITY;
          ctx.setLineDash([]);
          ctx.beginPath();
          draftCasingPtsRaster.forEach((pt, idx) =>
            idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)
          );
          ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
          ctx.lineWidth = TRACK_BASE_CASING_WEIGHT / mapTransform.scale;
          ctx.stroke();
          ctx.restore();
        }
        ctx.setLineDash([]);
        ctx.lineWidth = TRACK_SLOPE_RUN_WEIGHT / mapTransform.scale;
        for (const run of mergedDraftRunsRaster) {
          if (run.points.length < 2) continue;
          ctx.beginPath();
          run.points.forEach((p, idx) => {
            const [px, py] = utmToPixel(p.easting, p.northing, calibration);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.strokeStyle = run.colorHex || '#22c55e';
          ctx.stroke();
        }
        if (hoverPoint && draftRoutePoints.length >= 1) {
          const lastPt = draftRoutePoints[draftRoutePoints.length - 1];
          const [lpx, lpy] = utmToPixel(lastPt.easting, lastPt.northing, calibration);
          const [hpx, hpy] = utmToPixel(hoverPoint.easting, hoverPoint.northing, calibration);
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2.6 / mapTransform.scale;
          ctx.setLineDash([8 / mapTransform.scale, 5 / mapTransform.scale]);
          ctx.beginPath();
          ctx.moveTo(lpx, lpy);
          ctx.lineTo(hpx, hpy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        for (let i = 0; i < rawDraftRoutePx.length - 1; i++) {
          const p1 = rawDraftRoutePx[i];
          const p2 = rawDraftRoutePx[i + 1];
          const nextPt = previewPts[i + 1];
          const isHoverLeg = nextPt.id === 'hover';
          const dashPattern =
            isHoverLeg || Boolean((nextPt as RouteVertex).isFallback)
              ? [8 / mapTransform.scale, 6 / mapTransform.scale]
              : [];

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 5.0 / mapTransform.scale;
          ctx.setLineDash(dashPattern);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();

          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 3.4 / mapTransform.scale;
          ctx.setLineDash(dashPattern);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Inline rotated 3D segment distance labels on Raster Map (grouped per logical anchor segment)
      const rasterRatio3D =
        draftRouteSlopeSummary?.totalDistance3DMeters &&
        draftRouteSlopeSummary?.totalDistance2DMeters &&
        draftRouteSlopeSummary.totalDistance2DMeters > 0
          ? draftRouteSlopeSummary.totalDistance3DMeters / draftRouteSlopeSummary.totalDistance2DMeters
          : 1;
      const rasterLogicalDraft = computeLogicalRouteAnchorSegments(
        draftRoutePoints,
        rasterRatio3D
      );
      for (const lseg of rasterLogicalDraft.logicalSegments) {
        if (!lseg.shouldRenderLabel || lseg.distance3DMeters < MIN_SEGMENT_LABEL_DISTANCE_METERS) {
          continue;
        }
        const [ax, ay] = utmToPixel(
          lseg.midStartVertex.easting,
          lseg.midStartVertex.northing,
          calibration
        );
        const [bx, by] = utmToPixel(
          lseg.midEndVertex.easting,
          lseg.midEndVertex.northing,
          calibration
        );
        const [sx, sy] = utmToPixel(
          draftRoutePoints[lseg.startVertexIndex].easting,
          draftRoutePoints[lseg.startVertexIndex].northing,
          calibration
        );
        const [ex, ey] = utmToPixel(
          draftRoutePoints[lseg.endVertexIndex].easting,
          draftRoutePoints[lseg.endVertexIndex].northing,
          calibration
        );
        if (Math.hypot(ex - sx, ey - sy) * mapTransform.scale < 24) continue;
        const labelText = formatGaiaSegmentDistanceLabel(lseg.distance3DMeters, activeUnits);
        const midX = (ax + bx) / 2;
        const midY = (ay + by) / 2;
        const angleRad =
          (computeReadableSegmentLabelAngleDeg(ax, ay, bx, by) * Math.PI) / 180;
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(angleRad);
        ctx.font = `bold ${11 / mapTransform.scale}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineWidth = 3.5 / mapTransform.scale;
        ctx.lineJoin = 'round';
        ctx.strokeText(labelText, 0, -4 / mapTransform.scale);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(labelText, 0, -4 / mapTransform.scale);
        ctx.restore();
      }

      // Clean circular node markers at logical anchor points (bullseye for Start/End, solid dots for intermediate anchors)
      rasterLogicalDraft.anchorNodes.forEach((node) => {
        const [px, py] = utmToPixel(node.vertex.easting, node.vertex.northing, calibration);
        if (node.isEndpoint) {
          ctx.beginPath();
          ctx.arc(px, py, 6.2 / mapTransform.scale, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2 / mapTransform.scale;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, 2.8 / mapTransform.scale, 0, Math.PI * 2);
          ctx.fillStyle = '#16a34a';
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, 4.2 / mapTransform.scale, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6 / mapTransform.scale;
          ctx.stroke();
        }
      });

      if (previewPts.length >= 2) {
        const m = calculateRouteMetrics(previewPts);
        const lastSeg = m.segments[m.segments.length - 1];
        const lastPt = previewPts[previewPts.length - 1];
        const [lpx, lpy] = utmToPixel(lastPt.easting, lastPt.northing, calibration);
        const badgeText = `Segmen: ${lastSeg.distanceMeters.toFixed(0)}m (${lastSeg.azimuthDeg}°) | Total: ${m.totalDistanceMeters.toFixed(0)}m`;

        ctx.font = `bold ${10.5 / mapTransform.scale}px monospace`;
        const tw = ctx.measureText(badgeText).width;
        ctx.fillStyle = 'rgba(8, 51, 68, 0.92)';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.5 / mapTransform.scale;
        ctx.beginPath();
        ctx.roundRect(
          lpx + 10 / mapTransform.scale,
          lpy - 14 / mapTransform.scale,
          tw + 14 / mapTransform.scale,
          22 / mapTransform.scale,
          4 / mapTransform.scale
        );
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ecfeff';
        ctx.fillText(badgeText, lpx + 17 / mapTransform.scale, lpy + 1 / mapTransform.scale);
      }
      ctx.restore();
    }

    // 5. Draw KML / GeoJSON Vector Features (1px Line Weight, Dynamic Color Preserved, Visible Fill >= 0.35)
    if (kmlFeatures && kmlFeatures.length > 0) {
      for (const feat of kmlFeatures) {
        if (!shouldRenderKmlFeatureForLayers(feat, layers)) continue;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const featColor = feat.color || (feat.type === 'Polygon' ? '#FFA500' : '#3b82f6');
        ctx.strokeStyle = featColor;
        ctx.lineWidth = resolveLineWeight(feat) / mapTransform.scale;

        if (feat.type === 'LineString' || feat.type === 'Polygon') {
          const latLonPairs =
            feat.type === 'Polygon'
              ? normalizePolygonLatLonCoordinates(
                  feat.latLonCoordinates && feat.latLonCoordinates.length >= 3
                    ? feat.latLonCoordinates
                    : feat.coordinates,
                  feat.latLonCoordinates && feat.latLonCoordinates.length >= 3 ? 'latlng' : 'lnglat'
                )
              : (feat.coordinates || []).map(([lon, lat]) => [lat, lon] as [number, number]);
          if (latLonPairs.length >= (feat.type === 'Polygon' ? 3 : 2)) {
            const rawKmlPixels = latLonPairs.map(([lat, lon]) => {
              const [easting, northing] = latLonToUtm(
                lat,
                lon,
                calibration.zone || 49,
                calibration.hemisphere !== 'N'
              );
              const [px, py] = utmToPixel(easting, northing, calibration);
              return { x: px, y: py };
            });
            const smoothKmlPixels = computeSmoothCurvePoints(rawKmlPixels, {
              closed: feat.type === 'Polygon',
              tension: feat.type === 'Polygon' ? 0.35 : 0.45,
              segmentsPerSpan: 8,
            });

            ctx.beginPath();
            smoothKmlPixels.forEach((pt, i) => {
              if (i === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });

            if (feat.type === 'Polygon') {
              const isKmlPolySelected = Boolean(selectedAreaId && selectedAreaId === feat.id);
              const isOtherKmlPolyDimmed = Boolean(selectedAreaId && selectedAreaId !== feat.id);
              ctx.closePath();
              ctx.save();
              ctx.globalAlpha = isKmlPolySelected
                ? 0.35
                : isOtherKmlPolyDimmed
                ? 0.1
                : Math.max(0.35, Math.min(0.85, feat.fillOpacity ?? 0.35));
              ctx.fillStyle = feat.fillColor || featColor;
              ctx.fill();
              ctx.restore();

              if (isKmlPolySelected) {
                ctx.save();
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 5 / mapTransform.scale;
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3.5 / mapTransform.scale;
                ctx.stroke();
                ctx.restore();
              }
              if (isOtherKmlPolyDimmed) {
                ctx.globalAlpha = 0.4;
              }
            }
            ctx.stroke();

            if (feat.type === 'Polygon' && vectorLabels.polygon && feat.name) {
              const alreadyInAreas = Boolean(areas?.some((a) => a.id === feat.id));
              if (!alreadyInAreas && smoothKmlPixels.length >= 3) {
                const cx = smoothKmlPixels.reduce((acc, p) => acc + p.x, 0) / smoothKmlPixels.length;
                const cy = smoothKmlPixels.reduce((acc, p) => acc + p.y, 0) / smoothKmlPixels.length;
                drawVectorNameBadgeOnCanvas(
                  ctx,
                  cx,
                  cy,
                  feat.name,
                  featColor,
                  1 / mapTransform.scale
                );
              }
            } else if (feat.type === 'LineString' && vectorLabels.line && feat.name) {
              const alreadyInRoutes = Boolean(routes?.some((r) => r.id === feat.id));
              if (!alreadyInRoutes && smoothKmlPixels.length >= 2) {
                const midPt = smoothKmlPixels[Math.floor(smoothKmlPixels.length / 2)];
                if (midPt) {
                  drawVectorNameBadgeOnCanvas(
                    ctx,
                    midPt.x,
                    midPt.y - 12 / mapTransform.scale,
                    feat.name,
                    featColor,
                    1 / mapTransform.scale
                  );
                }
              }
            }
          }
        }
        ctx.restore();
      }
    }

    // 11. Draw Right-Click Context Target Reticle on Map when popup is active
    if (contextMenu && contextMenu.point) {
      const cx = contextMenu.point.x;
      const cy = contextMenu.point.y;
      const safeScale = Number.isFinite(mapTransform.scale) && mapTransform.scale > 0 ? mapTransform.scale : 1;
      const rOuter = 16 / safeScale;
      const rInner = 4 / safeScale;

      if (
        Number.isFinite(cx) &&
        Number.isFinite(cy) &&
        Number.isFinite(rOuter) &&
        rOuter > 0 &&
        Number.isFinite(rInner) &&
        rInner > 0
      ) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2 / mapTransform.scale;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - rOuter * 1.4, cy);
      ctx.lineTo(cx + rOuter * 1.4, cy);
      ctx.moveTo(cx, cy - rOuter * 1.4);
      ctx.lineTo(cx, cy + rOuter * 1.4);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4 / mapTransform.scale;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
      }
    }

    // 12. Draw Active Navigate To Dashed Bearing Line & Target Marker on Raster Canvas
    if (navTarget && Number.isFinite(navTarget.lat) && Number.isFinite(navTarget.lng)) {
      const zone = calibration.zone || 49;
      const isSouth = (calibration.hemisphere || 'S') !== 'N';
      const [destE, destN] =
        navTarget.utmEasting && navTarget.utmNorthing
          ? [navTarget.utmEasting, navTarget.utmNorthing]
          : latLonToUtm(navTarget.lat, navTarget.lng, zone, isSouth, currentDatum);
      const [destPx, destPy] = utmToPixel(destE, destN, calibration);

      let origPx = (width / 2 - mapTransform.x) / mapTransform.scale;
      let origPy = (height / 2 - mapTransform.y) / mapTransform.scale;
      if (isGpsActive && gpsLocation && Number.isFinite(gpsLocation.latitude)) {
        const [origE, origN] = latLonToUtm(
          gpsLocation.latitude,
          gpsLocation.longitude,
          zone,
          isSouth,
          currentDatum
        );
        const [gPx, gPy] = utmToPixel(origE, origN, calibration);
        origPx = gPx;
        origPy = gPy;
      }

      const isSafePathModeRaster =
        navPathMode === 'safe_path' &&
        Boolean(navSafePathResult?.success && navSafePathResult.segments.length > 0);
      const isSnappedNavModeRaster =
        (navRoutingMode === 'trail' || navRoutingMode === 'road') &&
        !navRoutedIsFallback &&
        Array.isArray(navRoutedPoints) &&
        navRoutedPoints.length >= 2;
      const activeRasterSegments = isSafePathModeRaster
        ? navSafePathResult!.segments
        : isSnappedNavModeRaster &&
          Array.isArray(navRoutedSlopeSegments) &&
          navRoutedSlopeSegments.length > 0
        ? navRoutedSlopeSegments
        : navSlopeAnalysis &&
          navSlopeAnalysis.hasElevationData &&
          navSlopeAnalysis.segments.length > 0
        ? navSlopeAnalysis.segments
        : null;

      ctx.save();
      if (activeRasterSegments && activeRasterSegments.length > 0) {
        for (const seg of activeRasterSegments) {
          const [e1, n1] = latLonToUtm(seg.startLat, seg.startLng, zone, isSouth, currentDatum);
          const [e2, n2] = latLonToUtm(seg.endLat, seg.endLng, zone, isSouth, currentDatum);
          const [px1, py1] = utmToPixel(e1, n1, calibration);
          const [px2, py2] = utmToPixel(e2, n2, calibration);

          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 5.2 / mapTransform.scale;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.strokeStyle = seg.colorHex;
          ctx.lineWidth = 3.2 / mapTransform.scale;
          ctx.lineCap = 'round';
          if (seg.severity === 'unknown' || (!isSnappedNavModeRaster && !isSafePathModeRaster)) {
            ctx.setLineDash([8 / mapTransform.scale, 5 / mapTransform.scale]);
          } else {
            ctx.setLineDash([]);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);

        if (isSafePathModeRaster && navSafePathResult!.turnPoints.length > 0) {
          const activeTurnIdx = navTurnGuidance?.activeTurnIndex ?? 0;
          for (const tp of navSafePathResult!.turnPoints) {
            if (tp.isFinalTarget) continue;
            const [te, tn] = latLonToUtm(tp.lat, tp.lng, zone, isSouth, currentDatum);
            const [tpx, tpy] = utmToPixel(te, tn, calibration);
            const isNextTurn = tp.index === activeTurnIdx;
            ctx.beginPath();
            ctx.arc(tpx, tpy, (isNextTurn ? 5.5 : 4) / mapTransform.scale, 0, Math.PI * 2);
            ctx.fillStyle = isNextTurn ? '#10b981' : '#f8fafc';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.8 / mapTransform.scale;
            ctx.stroke();
          }
        }
      } else if (isSnappedNavModeRaster) {
        const snappedPx = navRoutedPoints.map((pt) => {
          const [e, n] = latLonToUtm(pt.lat, pt.lng, zone, isSouth, currentDatum);
          return utmToPixel(e, n, calibration);
        });
        ctx.beginPath();
        snappedPx.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.lineWidth = 5.0 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();

        ctx.beginPath();
        snappedPx.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3.2 / mapTransform.scale;
        ctx.setLineDash([]);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(origPx, origPy);
        ctx.lineTo(destPx, destPy);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 4.2 / mapTransform.scale;
        ctx.setLineDash([10 / mapTransform.scale, 6 / mapTransform.scale]);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(origPx, origPy);
        ctx.lineTo(destPx, destPy);
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2.4 / mapTransform.scale;
        ctx.setLineDash([10 / mapTransform.scale, 6 / mapTransform.scale]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(destPx, destPy, 7 / mapTransform.scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2 / mapTransform.scale;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Draw existing red Center Reticle in container space (width / 2, height / 2) for Raster Map mode as well
    canvas.dataset.centerCrosshairX = String(width / 2);
    canvas.dataset.centerCrosshairY = String(height / 2);
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(width / 2 - 16, height / 2);
    ctx.lineTo(width / 2 + 16, height / 2);
    ctx.moveTo(width / 2, height / 2 - 16);
    ctx.lineTo(width / 2, height / 2 + 16);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [
    mapTransform,
    imgDim,
    layers,
    calibration,
    kmlFeatures,
    rulerPoints,
    tempRulerEnd,
    waypoints,
    routes,
    areas,
    selectedRouteId,
    selectedTrackId,
    selectedWaypointId,
    selectedAreaId,
    isCutDivideSplitActive,
    draftRoutePoints,
    draftRouteSlopeSegments,
    draftRouteSlopeSummary,
    draftAreaPoints,
    cutSelection,
    hoverPoint,
    activeTool,
    activeOnlineMap,
    activeRasterMap,
    effectiveRasterOpacity,
    effectiveOnlineProvider,
    isOnline,
    isOnlineTopoMap,
    onlineTileProvider,
    onlineCamera,
    tileLoadTick,
    contextMenu,
    mapImageSrc,
    containerSize,
    headingUpTransformSpec.oversizePx,
    headingUpTransformSpec.padX,
    headingUpTransformSpec.padY,
    headingUpTransformSpec.keepBuffer,
    navTarget,
    navSlopeAnalysis,
    navPathMode,
    navRoutingMode,
    navRoutedPoints,
    navRoutedSlopeSegments,
    navRoutedIsFallback,
    navSafePathResult,
    navTurnGuidance,
    gpsLocation,
    isGpsActive,
    currentDatum,
    activeUnits,
    vectorLabels,
    effectiveShowTerrainHillshade,
    effectiveShowWaymarkedTrails,
  ]);

  // Resolve exact visual crosshair TacticalPoint from the actual visual screen center (cx, cy)
  // of the red center crosshair DOM element relative to the map container's getBoundingClientRect(),
  // converted via containerPointToLatLng / unproject (falling back to map.getCenter() only if ref is unavailable).
  const resolveVisualCrosshairTacticalPoint = useCallback((): TacticalPoint | null => {
    const containerEl = containerRef.current;
    const containerRect = containerEl?.getBoundingClientRect() ?? null;
    const crosshairRect = centerCrosshairDomRef.current?.getBoundingClientRect() ?? null;
    const { cx, cy } = resolveVisualCrosshairContainerPoint(containerRect, crosshairRect);
    const width =
      (containerRect && containerRect.width > 0 ? containerRect.width : containerEl?.clientWidth) ||
      containerSize.width ||
      1280;
    const height =
      (containerRect && containerRect.height > 0
        ? containerRect.height
        : containerEl?.clientHeight) ||
      containerSize.height ||
      720;

    const { x: mapScreenX, y: mapScreenY } = inverseRotateScreenPointForHeadingUp(
      cx,
      cy,
      headingUpTransformSpec
    );

    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );
    const activeCam = latestOnlineCameraRef.current || onlineCamera;
    const zone = calibration.zone || 49;
    const isSouth = (calibration.hemisphere || 'S') !== 'N';

    if (isOnlineTopoMap && !hasRasterOverlayNow && activeCam) {
      const { lat, lon } = onlineCameraScreenToLatLon(
        mapScreenX,
        mapScreenY,
        activeCam,
        width,
        height
      );
      const safeLat = Number.isFinite(lat) ? lat : activeCam.centerLat;
      const safeLon = Number.isFinite(lon) ? lon : activeCam.centerLon;
      const [easting, northing] = latLonToUtm(
        safeLat,
        safeLon,
        zone,
        isSouth,
        currentDatum
      );
      const [px, py] = utmToPixel(easting, northing, calibration);
      return {
        x: px,
        y: py,
        easting,
        northing,
        lat: safeLat,
        lon: safeLon,
      };
    }

    const { x: mapX, y: mapY } = screenToMap(mapScreenX, mapScreenY);
    return createTacticalPoint(mapX, mapY);
  }, [
    containerSize.width,
    containerSize.height,
    headingUpTransformSpec,
    activeRasterMap,
    isOnlineTopoMap,
    mapImageSrc,
    onlineCamera,
    calibration,
    currentDatum,
    screenToMap,
    createTacticalPoint,
  ]);

  useEffect(() => {
    onRegisterCrosshairPointResolver?.(resolveVisualCrosshairTacticalPoint);
    return () => {
      onRegisterCrosshairPointResolver?.(null);
    };
  }, [onRegisterCrosshairPointResolver, resolveVisualCrosshairTacticalPoint]);

  // Imperatively update 60fps dashed rubber-band preview lines on previewLineRef & SVG <line> refs during map move
  // (NEVER calling React setState on every move pixel frame)
  const updateCrosshairRubberBandImperatively = useCallback(() => {
    const routeLineEl = routeRubberBandSvgRef.current;
    const areaLineEl = areaRubberBandSvgRef.current;
    const areaCloseEl = areaClosingGuideSvgRef.current;

    if (!isTouchOrNative) {
      if (routeLineEl) routeLineEl.style.display = 'none';
      if (areaLineEl) areaLineEl.style.display = 'none';
      if (areaCloseEl) areaCloseEl.style.display = 'none';
      return;
    }

    const containerEl = containerRef.current;
    const containerRect = containerEl?.getBoundingClientRect() ?? null;
    const crosshairRect = centerCrosshairDomRef.current?.getBoundingClientRect() ?? null;
    const { cx, cy } = resolveVisualCrosshairContainerPoint(containerRect, crosshairRect);
    const width =
      (containerRect && containerRect.width > 0 ? containerRect.width : containerEl?.clientWidth) ||
      containerSize.width ||
      1280;
    const height =
      (containerRect && containerRect.height > 0
        ? containerRect.height
        : containerEl?.clientHeight) ||
      containerSize.height ||
      720;

    const { x: crosshairScreenX, y: crosshairScreenY } = inverseRotateScreenPointForHeadingUp(
      cx,
      cy,
      headingUpTransformSpec
    );

    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );
    const activeCam = latestOnlineCameraRef.current || onlineCamera;
    const useOnlineProj = Boolean(isOnlineTopoMap && !hasRasterOverlayNow && activeCam);
    const zone = calibration.zone || 49;
    const isSouth = (calibration.hemisphere || 'S') !== 'N';

    const projectVertexScreen = (pt: {
      easting: number;
      northing: number;
      lat?: number;
      lon?: number;
    }): { x: number; y: number; lat: number; lon: number } => {
      const geo =
        typeof pt.lat === 'number' &&
        Number.isFinite(pt.lat) &&
        typeof pt.lon === 'number' &&
        Number.isFinite(pt.lon)
          ? { lat: pt.lat, lon: pt.lon }
          : utmToLatLon(pt.easting, pt.northing, zone, isSouth, currentDatum);
      if (useOnlineProj && activeCam) {
        const scr = onlineCameraLatLonToScreen(geo.lat, geo.lon, activeCam, width, height);
        return { x: scr.x, y: scr.y, lat: geo.lat, lon: geo.lon };
      }
      const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
      const scr = mapToScreen(px, py);
      return { x: scr.x, y: scr.y, lat: geo.lat, lon: geo.lon };
    };

    const crosshairGeo =
      useOnlineProj && activeCam
        ? onlineCameraScreenToLatLon(crosshairScreenX, crosshairScreenY, activeCam, width, height)
        : (() => {
            const { x: mX, y: mY } = screenToMap(crosshairScreenX, crosshairScreenY);
            const [uE, uN] = pixelToUtm(mX, mY, calibration);
            return utmToLatLon(uE, uN, zone, isSouth, currentDatum);
          })();

    if (activeTool === 'draw_route' && draftRoutePoints.length >= 1) {
      const lastVertex = draftRoutePoints[draftRoutePoints.length - 1];
      const lastScr = projectVertexScreen(lastVertex);
      previewLineRef.current.setLatLngs([
        [lastScr.lat, lastScr.lon],
        [crosshairGeo.lat, crosshairGeo.lon],
      ]);
      if (routeLineEl) {
        routeLineEl.setAttribute('x1', lastScr.x.toFixed(2));
        routeLineEl.setAttribute('y1', lastScr.y.toFixed(2));
        routeLineEl.setAttribute('x2', crosshairScreenX.toFixed(2));
        routeLineEl.setAttribute('y2', crosshairScreenY.toFixed(2));
        routeLineEl.style.display = 'block';
      }
      if (areaLineEl) areaLineEl.style.display = 'none';
      if (areaCloseEl) areaCloseEl.style.display = 'none';
      return;
    }

    if (activeTool === 'draw_area' && draftAreaPoints.length >= 1) {
      const lastVertex = draftAreaPoints[draftAreaPoints.length - 1];
      const lastScr = projectVertexScreen(lastVertex);
      const latlngs: Array<[number, number]> = [
        [lastScr.lat, lastScr.lon],
        [crosshairGeo.lat, crosshairGeo.lon],
      ];
      if (areaLineEl) {
        areaLineEl.setAttribute('x1', lastScr.x.toFixed(2));
        areaLineEl.setAttribute('y1', lastScr.y.toFixed(2));
        areaLineEl.setAttribute('x2', crosshairScreenX.toFixed(2));
        areaLineEl.setAttribute('y2', crosshairScreenY.toFixed(2));
        areaLineEl.style.display = 'block';
      }
      if (draftAreaPoints.length >= 2) {
        const firstVertex = draftAreaPoints[0];
        const firstScr = projectVertexScreen(firstVertex);
        latlngs.push([firstScr.lat, firstScr.lon]);
        if (areaCloseEl) {
          areaCloseEl.setAttribute('x1', crosshairScreenX.toFixed(2));
          areaCloseEl.setAttribute('y1', crosshairScreenY.toFixed(2));
          areaCloseEl.setAttribute('x2', firstScr.x.toFixed(2));
          areaCloseEl.setAttribute('y2', firstScr.y.toFixed(2));
          areaCloseEl.style.display = 'block';
        }
      } else if (areaCloseEl) {
        areaCloseEl.style.display = 'none';
      }
      previewLineRef.current.setLatLngs(latlngs);
      if (routeLineEl) routeLineEl.style.display = 'none';
      return;
    }

    previewLineRef.current.setLatLngs([]);
    if (routeLineEl) routeLineEl.style.display = 'none';
    if (areaLineEl) areaLineEl.style.display = 'none';
    if (areaCloseEl) areaCloseEl.style.display = 'none';
  }, [
    isTouchOrNative,
    containerSize.width,
    containerSize.height,
    headingUpTransformSpec,
    activeRasterMap,
    isOnlineTopoMap,
    mapImageSrc,
    onlineCamera,
    calibration,
    currentDatum,
    mapToScreen,
    screenToMap,
    activeTool,
    draftRoutePoints,
    draftAreaPoints,
  ]);

  // Synchronously paint <canvas> layers & imperative crosshair rubber-band before browser paint so <canvas> tiles and DOM <svg>/markers never desync by 1 frame during panning
  useLayoutEffect(() => {
    renderCanvas();
    updateCrosshairRubberBandImperatively();
  }, [renderCanvas, updateCrosshairRubberBandImperatively]);

  const onCenterMoveRef = useRef(onCenterMove);
  onCenterMoveRef.current = onCenterMove;
  const lastEmittedCenterRef = useRef<{ lat: number; lon: number } | null>(null);
  const latestComputedCenterRef = useRef<{
    easting: number;
    northing: number;
    lat: number;
    lon: number;
  } | null>(null);
  const throttledCenterMoveRef = useRef(
    createThrottledCrosshairMoveHandler(([easting, northing], { lat, lon }) => {
      geoCtrlRef.current?.fireMove({ center: { lat, lng: lon }, utm: [easting, northing] });
      const cb = onCenterMoveRef.current;
      if (cb) {
        cb([easting, northing], { lat, lon });
      }
    }, CROSSHAIR_MOVE_THROTTLE_MS)
  );

  const flushCenterMoveState = useCallback(() => {
    const center = latestComputedCenterRef.current;
    if (!center) return;
    throttledCenterMoveRef.current.cancel();
    geoCtrlRef.current?.fireMove({
      center: { lat: center.lat, lng: center.lon },
      utm: [center.easting, center.northing],
    });
    onCenterMoveRef.current?.(
      [center.easting, center.northing],
      { lat: center.lat, lon: center.lon }
    );
  }, []);

  useEffect(() => {
    return () => {
      throttledCenterMoveRef.current.cancel();
    };
  }, []);

  // Continuously update AvenzaCoordinateBar via direct DOM ref (`emitLiveCrosshairCoordinateMove`) on every `move` frame
  // with zero React re-renders during active dragging, syncing root React state only on `moveend` or non-drag moves.
  useEffect(() => {
    if (!onCenterMoveRef.current && !geoCtrlRef.current) return;
    const width = containerRef.current?.clientWidth || containerSize.width || 1280;
    const height = containerRef.current?.clientHeight || containerSize.height || 720;

    let lat = 0;
    let lon = 0;
    let easting = 0;
    let northing = 0;

    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );
    if (isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera) {
      lat = onlineCamera.centerLat;
      lon = onlineCamera.centerLon;
      [easting, northing] = latLonToUtm(
        lat,
        lon,
        calibration.zone || 49,
        lat < 0,
        'WGS84'
      );
    } else {
      const centerMapX = (width / 2 - mapTransform.x) / mapTransform.scale;
      const centerMapY = (height / 2 - mapTransform.y) / mapTransform.scale;
      [easting, northing] = pixelToUtm(centerMapX, centerMapY, calibration);
      const converted = utmToLatLon(
        easting,
        northing,
        calibration.zone || 49,
        (calibration.hemisphere || 'S') === 'S',
        'WGS84'
      );
      lat = converted.lat;
      lon = converted.lon;
    }

    latestComputedCenterRef.current = { easting, northing, lat, lon };
    // Direct DOM textContent update for AvenzaCoordinateBar (0 React re-renders during move)
    emitLiveCrosshairCoordinateMove(lat, lon);

    const prev = lastEmittedCenterRef.current;
    if (prev && Math.abs(prev.lat - lat) < 1e-8 && Math.abs(prev.lon - lon) < 1e-8) {
      return;
    }
    lastEmittedCenterRef.current = { lat, lon };

    const isActivelyDragging =
      isPanning ||
      (touchStateRef.current.mode !== 'none' && touchStateRef.current.hasMoved);
    if (isActivelyDragging) {
      geoCtrlRef.current?.fireMove({ center: { lat, lng: lon }, utm: [easting, northing] });
      return;
    }
    throttledCenterMoveRef.current.trigger([easting, northing], { lat, lon });
  }, [
    isOnlineTopoMap,
    activeRasterMap,
    mapImageSrc,
    isPanning,
    onlineCamera?.centerLat,
    onlineCamera?.centerLon,
    onlineCamera?.zoom,
    mapTransform.x,
    mapTransform.y,
    mapTransform.scale,
    calibration,
    containerSize.width,
    containerSize.height,
  ]);

  // Force unmount & cleanup on online basemap change to prevent Ghost Tiles
  useEffect(() => {
    const canvas = onlineBasemapCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    return () => {
      const c = onlineBasemapCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, c.width, c.height);
        }
      }
    };
  }, [activeOnlineMap?.id, effectiveOnlineProvider]);

  // Window resize handler
  useEffect(() => {
    const handleResize = () => renderCanvas();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderCanvas]);

  // Helper: Check if an event target is an interactive UI button/input/dialog rather than the map surface
  const isMapSurfaceTarget = useCallback((target: EventTarget | null): boolean => {
    if (!target || !(target instanceof Element)) return true;
    if (
      target === containerRef.current ||
      target === canvasRef.current ||
      target === onlineBasemapCanvasRef.current ||
      target === rasterOverlayCanvasRef.current ||
      (target instanceof HTMLElement && target.dataset.mapSurface === 'true') ||
      target.getAttribute('data-map-surface') === 'true'
    ) {
      return true;
    }
    if (
      target.closest(
        'button, input, select, textarea, a, label, [role="dialog"], [data-testid="opentopo-hud-bar"], [data-testid="right-click-context-menu"], [data-interactive-ui="true"]'
      )
    ) {
      return false;
    }
    return true;
  }, []);

  // Synchronous ref to latest projection helpers & callbacks so Ruler & Waypoint click/mousemove listeners never read stale closures
  const rulerContextRef = useRef({
    isOnlineTopoMap,
    onlineCamera,
    calibration,
    screenToMap,
    createTacticalPoint,
    onRulerChange,
    onMapClickAddWaypoint,
    isMapSurfaceTarget,
    headingUpTransformSpec,
  });
  rulerContextRef.current = {
    isOnlineTopoMap,
    onlineCamera,
    calibration,
    screenToMap,
    createTacticalPoint,
    onRulerChange,
    onMapClickAddWaypoint,
    isMapSurfaceTarget,
    headingUpTransformSpec,
  };

  // Timestamp ref for 300ms debounce/throttle to prevent mobile ghost clicks from creating duplicate waypoints
  const lastWaypointClickTimeRef = useRef<number>(0);

  // Dedicated Add Waypoint ('add_waypoint') click listener lifecycle:
  // 1. Event Listener Cleanup: Registers a single 'click' listener on containerEl when add_waypoint is active and cleans it up via removeEventListener on mode change/unmount.
  // 2. Prevent Ghost Clicks on Mobile: Ignores subsequent clicks within 300ms of the previous click (and within 300ms of activating the tool) so mobile touch + synthesized mouse events never create duplicate waypoints.
  // 3. Stop Event Propagation: Ignores clicks originating from interactive UI buttons/modals/toolbars.
  useEffect(() => {
    const containerEl = containerRef.current;
    if (activeTool !== 'add_waypoint' || !containerEl || isTouchOrNative) {
      return;
    }

    // Prevent the initial button tap that activated 'add_waypoint' from bleeding through as a map click
    lastWaypointClickTimeRef.current = Date.now();

    const handleWaypointMapClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!rulerContextRef.current.isMapSurfaceTarget(e.target)) return;

      // Ignore if the pointer moved as part of a pan/drag gesture
      if (touchStateRef.current.hasMoved) return;

      // 300ms throttle/debounce to block mobile ghost clicks (touch + synthesized click)
      const now = Date.now();
      if (now - lastWaypointClickTimeRef.current < 300) {
        return;
      }
      lastWaypointClickTimeRef.current = now;

      const rect = containerEl.getBoundingClientRect();
      if (!rect) return;

      const {
        isOnlineTopoMap: isOnlineMode,
        onlineCamera: cam,
        calibration: calib,
        screenToMap: toMap,
        createTacticalPoint: makePt,
        onMapClickAddWaypoint: addWaypointCb,
        headingUpTransformSpec: rotSpec,
      } = rulerContextRef.current;

      const rawScreenX = e.clientX - rect.left;
      const rawScreenY = e.clientY - rect.top;
      const { x: screenX, y: screenY } = inverseRotateScreenPointForHeadingUp(
        rawScreenX,
        rawScreenY,
        rotSpec
      );
      const { x: mapX, y: mapY } = toMap(screenX, screenY);
      const basePt = makePt(mapX, mapY);

      const pt =
        isOnlineMode && cam
          ? (() => {
              const { lat, lon } = onlineCameraScreenToLatLon(
                screenX,
                screenY,
                cam,
                rect.width,
                rect.height
              );
              const [easting, northing] = latLonToUtm(
                lat,
                lon,
                calib.zone || 49,
                (calib.hemisphere || 'S') === 'S'
              );
              return { ...basePt, easting, northing, lat, lon };
            })()
          : basePt;

      addWaypointCb?.(pt);
    };

    containerEl.addEventListener('click', handleWaypointMapClick);
    return () => {
      containerEl.removeEventListener('click', handleWaypointMapClick);
    };
  }, [activeTool]);

  // Dedicated Measurement Ruler ('ruler') click & mousemove listener lifecycle:
  // 1. Uses rulerStartPointRef + functional state updates so startPoint is never stale.
  // 2. Two-Step Click Logic:
  //    - Step 1 (startPoint === null): Record clicked coordinate as Point A.
  //    - Step 2 (startPoint !== null): Record clicked coordinate as Point B, lock final <Polyline> & Tooltip, and reset startPoint to null.
  // 3. Event Cleanup: Properly attaches click & mousemove when Ruler mode is ON and removes them when OFF or unmounted.
  useEffect(() => {
    const containerEl = containerRef.current;
    if (activeTool !== 'ruler' || !containerEl) {
      rulerStartPointRef.current = null;
      setTempRulerEnd(() => null);
      setRulerPoints((prev) => (prev.length < 2 ? [] : prev));
      return;
    }

    const resolveRulerPointFromClient = (clientX: number, clientY: number): TacticalPoint | null => {
      const rect = containerEl.getBoundingClientRect();
      if (!rect) return null;
      const {
        isOnlineTopoMap: isOnlineMode,
        onlineCamera: cam,
        calibration: calib,
        screenToMap: toMap,
        createTacticalPoint: makePt,
        headingUpTransformSpec: rotSpec,
      } = rulerContextRef.current;

      const rawScreenX = clientX - rect.left;
      const rawScreenY = clientY - rect.top;
      const { x: screenX, y: screenY } = inverseRotateScreenPointForHeadingUp(
        rawScreenX,
        rawScreenY,
        rotSpec
      );
      const { x: mapX, y: mapY } = toMap(screenX, screenY);
      const basePt = makePt(mapX, mapY);

      if (isOnlineMode && cam) {
        const { lat, lon } = onlineCameraScreenToLatLon(
          screenX,
          screenY,
          cam,
          rect.width,
          rect.height
        );
        const [easting, northing] = latLonToUtm(
          lat,
          lon,
          calib.zone || 49,
          (calib.hemisphere || 'S') === 'S'
        );
        return { ...basePt, easting, northing, lat, lon };
      }
      return basePt;
    };

    const handleRulerClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!rulerContextRef.current.isMapSurfaceTarget(e.target)) return;

      const pt = resolveRulerPointFromClient(e.clientX, e.clientY);
      if (!pt) return;

      const currentStart = rulerStartPointRef.current;
      if (currentStart === null) {
        // Step 1: startPoint is null -> Record Point A (origin)
        rulerStartPointRef.current = pt;
        setRulerPoints(() => [pt]);
        setTempRulerEnd(() => pt);
        rulerContextRef.current.onRulerChange({
          start: pt,
          end: pt,
          distanceMeters: 0,
          distanceKm: 0,
          azimuthDeg: 0,
          azimuthMils: 0,
          backAzimuthDeg: 180,
        });
      } else {
        // Step 2: startPoint exists -> Record Point B, lock final <Polyline> & Tooltip, and reset startPoint to null
        const pointA = currentStart;
        const liveMetrics = computeRulerLiveMeasurement(pointA, pt);
        const lockedMeasurement: RulerMeasurement = {
          start: pointA,
          end: pt,
          distanceMeters: liveMetrics.distanceMeters,
          distanceKm: liveMetrics.distanceKm,
          azimuthDeg: liveMetrics.azimuthDeg,
          azimuthMils: liveMetrics.azimuthMils,
          backAzimuthDeg: liveMetrics.backAzimuthDeg,
        };
        rulerStartPointRef.current = null;
        setRulerPoints(() => [pointA, pt]);
        setTempRulerEnd(() => null);
        rulerContextRef.current.onRulerChange(lockedMeasurement);
      }
    };

    const handleRulerMouseMove = (e: MouseEvent) => {
      const currentStart = rulerStartPointRef.current;
      if (currentStart === null) return;

      const pt = resolveRulerPointFromClient(e.clientX, e.clientY);
      if (!pt) return;

      setTempRulerEnd(() => pt);
      const liveMetrics = computeRulerLiveMeasurement(currentStart, pt);
      rulerContextRef.current.onRulerChange({
        start: currentStart,
        end: pt,
        distanceMeters: liveMetrics.distanceMeters,
        distanceKm: liveMetrics.distanceKm,
        azimuthDeg: liveMetrics.azimuthDeg,
        azimuthMils: liveMetrics.azimuthMils,
        backAzimuthDeg: liveMetrics.backAzimuthDeg,
      });
    };

    containerEl.addEventListener('click', handleRulerClick);
    containerEl.addEventListener('mousemove', handleRulerMouseMove);

    return () => {
      containerEl.removeEventListener('click', handleRulerClick);
      containerEl.removeEventListener('mousemove', handleRulerMouseMove);
      rulerStartPointRef.current = null;
    };
  }, [activeTool]);

  // Ensure mouseup outside the container always ends panning cleanly
  useEffect(() => {
    if (!isPanning) return;
    const onWindowMouseUp = () => {
      setIsPanning(false);
      onlinePanOriginRef.current = null;
    };
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => window.removeEventListener('mouseup', onWindowMouseUp);
  }, [isPanning]);

  // Shared wheel & trackpad-pinch zoom executor (used by native non-passive listener and React fallback)
  const applyWheelOrPinchZoom = useCallback(
    (clientX: number, clientY: number, deltaY: number, isPinchGesture: boolean) => {
      const canZoom = isPinchGesture
        ? interactionConfig.touchZoom || interactionConfig.scrollWheelZoom
        : interactionConfig.scrollWheelZoom;
      if (!canZoom) return;

      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      onCancelFlyTo?.();

      const mouseX = clientX - rect.left;
      const mouseY = clientY - rect.top;

      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );

      if (isOnlineTopoMap && !hasRasterOverlayNow && latestOnlineCameraRef.current && onChangeOnlineCamera) {
        const deltaZ = isPinchGesture
          ? Number((-Math.max(-60, Math.min(60, deltaY)) * 0.025).toFixed(3))
          : deltaY < 0
          ? 0.5
          : -0.5;
        const offsetX = mouseX - rect.width / 2;
        const offsetY = mouseY - rect.height / 2;
        const nextCam = zoomOnlineCameraAtPoint(
          latestOnlineCameraRef.current,
          deltaZ,
          offsetX,
          offsetY,
          3,
          18
        );
        latestOnlineCameraRef.current = nextCam;
        onChangeOnlineCamera(nextCam);
        return;
      }

      setMapTransform((prev) => {
        const { nextTransform } = computeWheelAndPinchMapZoom({
          prevTransform: prev,
          cursorX: mouseX,
          cursorY: mouseY,
          deltaY,
          ctrlKey: isPinchGesture,
        });
        return nextTransform;
      });
    },
    [
      activeRasterMap,
      interactionConfig.scrollWheelZoom,
      interactionConfig.touchZoom,
      isOnlineTopoMap,
      mapImageSrc,
      onCancelFlyTo,
      onChangeOnlineCamera,
      setMapTransform,
    ]
  );

  const applyWheelOrPinchZoomRef = useRef(applyWheelOrPinchZoom);
  applyWheelOrPinchZoomRef.current = applyWheelOrPinchZoom;

  // Non-passive native Wheel, Multi-Touch Pinch, and Safari Gesture listeners on the map container
  // to strictly prevent the browser UI from zooming on trackpad pinch (ctrlKey+wheel), mouse scroll, or touch pinch.
  useEffect(() => {
    const containerEl = containerRef.current;
    if (!containerEl) return;

    const onNativeWheel = (e: WheelEvent) => {
      if (e.shiftKey) {
        // Shift+Wheel on RomerOverlay rotates the protractor; still prevent browser horizontal/page zoom
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
        return;
      }
      if (
        e.target instanceof Element &&
        e.target.closest('[role="dialog"], [data-testid="right-click-context-menu"]')
      ) {
        // Inside a modal/menu: allow normal vertical scrolling, but block Ctrl+wheel browser UI zoom
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
        return;
      }

      // Always prevent browser page scroll & trackpad pinch-to-zoom over the map container
      e.preventDefault();
      e.stopPropagation();
      applyWheelOrPinchZoomRef.current(
        e.clientX,
        e.clientY,
        e.deltaY,
        Boolean(e.ctrlKey || e.metaKey)
      );
    };

    const onNativeTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        // Two-finger pinch over map container: strictly block browser pinch-zoom
        e.preventDefault();
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 || rulerContextRef.current.isMapSurfaceTarget(e.target)) {
        // Strictly block browser pinch-zoom and pull-to-refresh over the map surface
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    };

    const onSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    containerEl.addEventListener('wheel', onNativeWheel, { passive: false });
    containerEl.addEventListener('touchstart', onNativeTouchStart, { passive: false });
    containerEl.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    containerEl.addEventListener('gesturestart', onSafariGesture, { passive: false });
    containerEl.addEventListener('gesturechange', onSafariGesture, { passive: false });
    containerEl.addEventListener('gestureend', onSafariGesture, { passive: false });

    return () => {
      containerEl.removeEventListener('wheel', onNativeWheel);
      containerEl.removeEventListener('touchstart', onNativeTouchStart);
      containerEl.removeEventListener('touchmove', onNativeTouchMove);
      containerEl.removeEventListener('gesturestart', onSafariGesture);
      containerEl.removeEventListener('gesturechange', onSafariGesture);
      containerEl.removeEventListener('gestureend', onSafariGesture);
    };
  }, []);

  // Synthetic fallback handler if native wheel was not triggered (e.g. unit/synthetic dispatch)
  const handleWheel = (e: React.WheelEvent) => {
    if (e.defaultPrevented) return;
    if (
      e.target instanceof HTMLElement &&
      e.target.closest('[role="dialog"], [data-testid="right-click-context-menu"]')
    ) {
      return;
    }
    applyWheelOrPinchZoom(e.clientX, e.clientY, e.deltaY, Boolean(e.ctrlKey || e.metaKey));
  };

  // Auto-focus in-place rename input when popup opens
  useEffect(() => {
    if (!inPlaceRenameState) return;
    const t = window.setTimeout(() => {
      if (inPlaceInputRef.current) {
        inPlaceInputRef.current.focus();
        inPlaceInputRef.current.select();
      }
    }, 15);
    return () => window.clearTimeout(t);
  }, [inPlaceRenameState?.feature.id]);

  // Close right-click context menu & in-place rename popup on Escape or outside left-click
  useEffect(() => {
    if (!contextMenu && !inPlaceRenameState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setInPlaceRenameState(null);
      }
    };
    const onWindowMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as Node | null;
      if (contextMenu && contextMenuRef.current && target && !contextMenuRef.current.contains(target)) {
        setContextMenu(null);
      }
      if (inPlaceRenameState && inPlacePopupRef.current && target && !inPlacePopupRef.current.contains(target)) {
        setInPlaceRenameState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onWindowMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onWindowMouseDown);
    };
  }, [contextMenu, inPlaceRenameState]);

  // Allow Android hardware back button to dismiss active map context menu / long-press popup before exiting
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onAndroidBackCheckCanvas = (ev: Event) => {
      const detail = (ev as CustomEvent<{ handled: boolean }>).detail;
      if (!detail || detail.handled) return;
      if (inPlaceRenameState) {
        setInPlaceRenameState(null);
        detail.handled = true;
      } else if (contextMenu) {
        setContextMenu(null);
        detail.handled = true;
      } else if (longPressPin) {
        setLongPressPin(null);
        detail.handled = true;
      }
    };
    window.addEventListener('landnav:android-back-check-canvas', onAndroidBackCheckCanvas);
    return () => {
      window.removeEventListener('landnav:android-back-check-canvas', onAndroidBackCheckCanvas);
    };
  }, [inPlaceRenameState, contextMenu, longPressPin]);

  // Helper: Open Context Menu for a specific Right-Clicked Spatial Feature (Marker, Polyline, or Polygon)
  const openContextMenuAtCursor = useCallback(
    (
      clientX: number,
      clientY: number,
      explicitFeature?: RightClickedSpatialFeature | null
    ) => {
      try {
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const rawScreenX = clientX - rect.left;
      const rawScreenY = clientY - rect.top;
      if (!Number.isFinite(rawScreenX) || !Number.isFinite(rawScreenY)) return;
      const { x: mouseScreenX, y: mouseScreenY } = inverseRotateScreenPointForHeadingUp(
        rawScreenX,
        rawScreenY,
        headingUpTransformSpec
      );
      if (!Number.isFinite(mouseScreenX) || !Number.isFinite(mouseScreenY)) return;
      const { x: mapX, y: mapY } = screenToMap(mouseScreenX, mouseScreenY);
      if (!Number.isFinite(mapX) || !Number.isFinite(mapY)) return;
      const pt = createTacticalPoint(mapX, mapY);
      if (
        !pt ||
        !isValidGeoLatLng(pt.lat, pt.lon) ||
        !Number.isFinite(pt.easting) ||
        !Number.isFinite(pt.northing)
      ) {
        return;
      }

      const zone = calibration.zone || 49;
      const isSouth = (calibration.hemisphere || 'S') !== 'N';
      const activeWps = waypoints || [];

      let hitWaypoint: MapWaypoint | null = null;
      let hitRoute: CanvasContextMenuState['hitRoute'] = null;
      let hitArea: TacticalArea | null = null;
      let detectedFeature: RightClickedSpatialFeature | null = explicitFeature ?? null;

      if (explicitFeature) {
        if (explicitFeature.kind === 'waypoint' && explicitFeature.waypoint) {
          hitWaypoint = explicitFeature.waypoint;
        } else if (explicitFeature.kind === 'route' && explicitFeature.route) {
          hitRoute = {
            route: explicitFeature.route,
            nearestVertexIndex: 0,
            distanceMeters: 0,
          };
        } else if (explicitFeature.kind === 'area' && explicitFeature.area) {
          hitArea = explicitFeature.area;
        }
      } else {
        // 1. Hit-test Waypoints & Landmarks (within 36 screen pixels)
        let bestWpScreenDist = 36;
        for (const wp of activeWps) {
          if (wp.visible === false) continue;
          const [wpx, wpy] = utmToPixel(wp.utmEasting, wp.utmNorthing, calibration);
          const { x: sx, y: sy } = mapToScreen(wpx, wpy);
          const dScreen = Math.hypot(mouseScreenX - sx, mouseScreenY - sy);
          if (dScreen < bestWpScreenDist) {
            bestWpScreenDist = dScreen;
            hitWaypoint = wp;
          }
        }

        // 2. Hit-test Routes / Tracklogs (within 32 screen pixels of a vertex or segment)
        let bestRouteDistMeters = Infinity;
        const maxRouteHitMeters = Math.max(
          250,
          (32 / Math.max(0.15, mapTransform.scale)) * (1000 / (calibration.pixelsPerKm || 314.88))
        );

        for (const r of routes) {
          if (!r.visible || r.points.length === 0) continue;
          let nearestIdx = 0;
          let minVertexDist = Infinity;
          r.points.forEach((v, idx) => {
            const d = calculateUtmDistance(pt.easting, pt.northing, v.easting, v.northing);
            if (d < minVertexDist) {
              minVertexDist = d;
              nearestIdx = idx;
            }
          });

          const splitCheck =
            r.points.length >= 2
              ? splitRouteAtPoint(r.points, pt.easting, pt.northing, (eVal, nVal, sIdx) => ({
                  id: `tmp-${sIdx}`,
                  easting: eVal,
                  northing: nVal,
                }))
              : null;

          const effectiveDist = splitCheck
            ? Math.min(minVertexDist, splitCheck.distanceFromRouteMeters)
            : minVertexDist;

          if (effectiveDist <= maxRouteHitMeters && effectiveDist < bestRouteDistMeters) {
            bestRouteDistMeters = effectiveDist;
            hitRoute = {
              route: r,
              nearestVertexIndex: nearestIdx,
              distanceMeters: Math.round(effectiveDist),
            };
          }
        }

        // 3. Hit-test Polygon Areas (point-in-polygon ray casting or near vertex/centroid)
        for (const ar of areas) {
          if (!ar.visible || ar.points.length < 3) continue;
          let inside = false;
          for (let i = 0, j = ar.points.length - 1; i < ar.points.length; j = i++) {
            const xi = ar.points[i].easting;
            const yi = ar.points[i].northing;
            const xj = ar.points[j].easting;
            const yj = ar.points[j].northing;
            const intersect =
              yi > pt.northing !== yj > pt.northing &&
              pt.easting < ((xj - xi) * (pt.northing - yi)) / (yj - yi + 1e-9) + xi;
            if (intersect) inside = !inside;
          }
          const distCentroid = calculateUtmDistance(
            pt.easting,
            pt.northing,
            ar.centroidUtm[0],
            ar.centroidUtm[1]
          );
          if (inside || distCentroid <= maxRouteHitMeters) {
            hitArea = ar;
            break;
          }
        }

        // 4. Hit-test standalone KML features if no native feature hit yet
        let hitKml: KmlFeature | null = null;
        if (!hitWaypoint && !hitRoute && !hitArea && kmlFeatures && kmlFeatures.length > 0) {
          for (const kf of kmlFeatures) {
            for (const [lon, lat] of kf.coordinates) {
              const [ke, kn] = latLonToUtm(lat, lon, zone, isSouth);
              const [kpx, kpy] = utmToPixel(ke, kn, calibration);
              const { x: ksx, y: ksy } = mapToScreen(kpx, kpy);
              if (Math.hypot(mouseScreenX - ksx, mouseScreenY - ksy) < 34) {
                hitKml = kf;
                break;
              }
            }
            if (hitKml) break;
          }
        }

        if (hitWaypoint) {
          detectedFeature = buildRightClickedSpatialFeature(
            { kind: 'waypoint', data: hitWaypoint },
            zone,
            isSouth
          );
        } else if (hitRoute) {
          detectedFeature = buildRightClickedSpatialFeature(
            { kind: 'route', data: hitRoute.route },
            zone,
            isSouth
          );
        } else if (hitArea) {
          detectedFeature = buildRightClickedSpatialFeature(
            { kind: 'area', data: hitArea },
            zone,
            isSouth
          );
        } else if (hitKml) {
          detectedFeature = buildRightClickedSpatialFeature(
            { kind: 'kml', data: hitKml },
            zone,
            isSouth
          );
        } else {
          detectedFeature = null;
        }
      }

      setRightClickedFeature(detectedFeature);
      setInPlaceRenameState(null);
      setShowAdvancedContextMenu(false);

      const eInit = Math.round(pt.easting);
      const nInit = Math.round(pt.northing);

      const targetWp = hitWaypoint || activeWps[0] || null;
      if (targetWp) {
        setRcWpDraft({
          id: targetWp.id,
          name: targetWp.name,
          category: targetWp.category || 'post',
          utmEasting: Math.round(targetWp.utmEasting),
          utmNorthing: Math.round(targetWp.utmNorthing),
          elevationMeters: targetWp.elevationMeters ?? null,
          description: targetWp.description || '',
          color: targetWp.color || (targetWp.isCustom ? '#f59e0b' : '#10b981'),
          size: resolveWaypointSizeSpec(targetWp).sizePx,
          isCustom: Boolean(targetWp.isCustom),
        });
      } else {
        setRcWpDraft(null);
      }

      setRcNewWpDraft({
        name: `WP-${activeWps.length + 1}`,
        targetType: 'waypoint',
        category: 'post',
        utmEasting: eInit,
        utmNorthing: nInit,
        elevationMeters: null,
        description: `Titik dari Klik Kanan (${eInit}mE, ${nInit}mN)`,
        color: '#f59e0b',
        size: DEFAULT_WAYPOINT_SIZE,
      });

      if (isValidGeoLatLng(pt.lat, pt.lon)) {
        void fetchDemElevationMeters(pt.lat, pt.lon)
          .then((demEle) => {
            if (demEle !== null && Number.isFinite(demEle)) {
              setRcNewWpDraft((prev) =>
                prev.utmEasting === eInit && prev.utmNorthing === nInit && prev.elevationMeters === null
                  ? { ...prev, elevationMeters: demEle }
                  : prev
              );
            }
          })
          .catch(() => null);
      }

      const targetRoute = hitRoute?.route || routes[0] || null;
      const vIdx = hitRoute ? hitRoute.nearestVertexIndex : 0;
      if (targetRoute && targetRoute.points.length > 0) {
        const vPt = targetRoute.points[Math.min(vIdx, targetRoute.points.length - 1)];
        setRcRouteDraft({
          id: targetRoute.id,
          name: targetRoute.name,
          lineType: targetRoute.lineType || 'route',
          color: targetRoute.color || '#06b6d4',
          size: resolveLineWeight(targetRoute),
          vertexIndex: Math.min(vIdx, targetRoute.points.length - 1),
          vertexEasting: Math.round(vPt.easting),
          vertexNorthing: Math.round(vPt.northing),
        });
      } else {
        setRcRouteDraft(null);
      }

      const targetArea = hitArea || areas[0] || null;
      if (targetArea) {
        setRcAreaDraft({
          id: targetArea.id,
          name: targetArea.name,
          color: targetArea.color || '#10b981',
          size: resolveLineWeight(targetArea),
        });
      } else {
        setRcAreaDraft(null);
      }

      if (hitWaypoint) {
        setRcInlineTab('edit_wp');
      } else if (hitRoute) {
        setRcInlineTab('edit_route');
      } else if (hitArea) {
        setRcInlineTab('edit_area');
      } else {
        setRcInlineTab(targetWp ? 'edit_wp' : 'new_wp');
      }

      setContextMenu({
        screenX: rawScreenX,
        screenY: rawScreenY,
        point: pt,
        hitWaypoint,
        hitRoute,
        hitArea,
      });
      setCopiedCoordFeedback(false);
      setRcSavedFeedback(null);
      } catch (err) {
        console.warn('[LANDNAV] Failed to open map context menu:', err);
      }
    },
    [
      calibration,
      waypoints,
      routes,
      areas,
      kmlFeatures,
      mapTransform.scale,
      screenToMap,
      mapToScreen,
      createTacticalPoint,
      headingUpTransformSpec,
    ]
  );

  // Direct contextmenu event listener for each rendered Marker, Polyline, and Polygon
  const handleFeatureContextMenu = useCallback(
    (
      e: React.MouseEvent,
      item:
        | { kind: 'waypoint'; data: MapWaypoint }
        | { kind: 'route'; data: TacticalRoute }
        | { kind: 'area'; data: TacticalArea }
        | { kind: 'kml'; data: KmlFeature }
    ) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const zone = calibration.zone || 49;
        const isSouth = (calibration.hemisphere || 'S') !== 'N';
        const feat = buildRightClickedSpatialFeature(item, zone, isSouth);
        let cx = e.clientX;
        let cy = e.clientY;
        if (!Number.isFinite(cx) || !Number.isFinite(cy) || (cx === 0 && cy === 0)) {
          const rect = containerRef.current?.getBoundingClientRect();
          const [px, py] = utmToPixel(feat.anchorUtm[0], feat.anchorUtm[1], calibration);
          const { x: sx, y: sy } = mapToScreen(px, py);
          cx = (rect?.left ?? 0) + sx;
          cy = (rect?.top ?? 0) + sy;
        }
        if (Number.isFinite(cx) && Number.isFinite(cy)) {
          openContextMenuAtCursor(cx, cy, feat);
        }
      } catch (err) {
        console.warn('[LANDNAV] Feature context menu error:', err);
      }
    },
    [calibration, mapToScreen, openContextMenuAtCursor]
  );

  // Right-Click Context Menu Handler on Map Container (Empty Map for Paste or Fallback Hit-Test)
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = Number.isFinite(e.clientX) ? e.clientX : (rect?.left ?? 0) + (rect?.width ?? 800) / 2;
      const cy = Number.isFinite(e.clientY) ? e.clientY : (rect?.top ?? 0) + (rect?.height ?? 600) / 2;
      if (Number.isFinite(cx) && Number.isFinite(cy)) {
        openContextMenuAtCursor(cx, cy, undefined);
      }
    } catch (err) {
      console.warn('[LANDNAV] Map context menu error:', err);
    }
  };

  // Delete helper for any right-clicked spatial feature
  const deleteSpatialFeature = useCallback(
    (feat: RightClickedSpatialFeature) => {
      if (feat.kind === 'waypoint' && feat.waypoint) {
        onQuickDeleteWaypoint?.(feat.waypoint);
      } else if (feat.kind === 'route') {
        onQuickDeleteRoute?.(feat.id);
      } else if (feat.kind === 'area') {
        onQuickDeleteArea?.(feat.id);
      } else if (feat.kind === 'kml') {
        onQuickDeleteKmlFeature?.(feat.id);
      }
    },
    [onQuickDeleteWaypoint, onQuickDeleteRoute, onQuickDeleteArea, onQuickDeleteKmlFeature]
  );

  // 1. Rename / Edit in Place action
  const handleTriggerInPlaceRename = useCallback(() => {
    if (!rightClickedFeature || !contextMenu) return;
    const [ax, ay] = utmToPixel(
      rightClickedFeature.anchorUtm[0],
      rightClickedFeature.anchorUtm[1],
      calibration
    );
    const screenAnchor = mapToScreen(ax, ay);
    setInPlaceRenameState({
      feature: rightClickedFeature,
      draftName: rightClickedFeature.name,
      fallbackScreenX: screenAnchor.x || contextMenu.screenX,
      fallbackScreenY: screenAnchor.y || contextMenu.screenY,
    });
    setContextMenu(null);
  }, [rightClickedFeature, contextMenu, calibration, mapToScreen]);

  // Save In-Place Rename when user presses Enter or clicks Check
  const handleCommitInPlaceRename = useCallback(() => {
    if (!inPlaceRenameState) return;
    const feat = inPlaceRenameState.feature;
    const defaultFallback =
      feat.kind === 'waypoint'
        ? 'Waypoint'
        : feat.kind === 'route'
        ? 'Rute'
        : feat.kind === 'area'
        ? 'Area'
        : 'Objek KML';
    const finalName = inPlaceRenameState.draftName.trim() || defaultFallback;
    if (feat.kind === 'waypoint' && feat.waypoint) {
      onQuickUpdateWaypoint?.({ ...feat.waypoint, name: finalName });
    } else if (feat.kind === 'route' && feat.route) {
      onQuickUpdateRoute?.({ ...feat.route, name: finalName });
    } else if (feat.kind === 'area' && feat.area) {
      onQuickUpdateArea?.({ ...feat.area, name: finalName });
    } else if (feat.kind === 'kml' && feat.kmlFeature) {
      onQuickUpdateKmlFeature?.({ ...feat.kmlFeature, name: finalName });
    }
    setInPlaceRenameState(null);
  }, [
    inPlaceRenameState,
    onQuickUpdateWaypoint,
    onQuickUpdateRoute,
    onQuickUpdateArea,
    onQuickUpdateKmlFeature,
  ]);

  // 2. Cut action: Save to clipboardData & remove original object from state
  const handleCutSpatialFeature = useCallback(() => {
    if (!rightClickedFeature) return;
    const zone = calibration.zone || 49;
    const isSouth = (calibration.hemisphere || 'S') !== 'N';
    const clip = createSpatialClipboardItem(rightClickedFeature, 'cut', zone, isSouth);
    setClipboardData(clip);
    deleteSpatialFeature(rightClickedFeature);
    setContextMenu(null);
  }, [rightClickedFeature, calibration, deleteSpatialFeature]);

  // 3. Copy action: Save to clipboardData without removing original object
  const handleCopySpatialFeature = useCallback(() => {
    if (!rightClickedFeature) return;
    const zone = calibration.zone || 49;
    const isSouth = (calibration.hemisphere || 'S') !== 'N';
    const clip = createSpatialClipboardItem(rightClickedFeature, 'copy', zone, isSouth);
    setClipboardData(clip);
    setContextMenu(null);
  }, [rightClickedFeature, calibration]);

  // 4. Paste action: Paste clipboardData at cursor Lat/Lon & UTM coordinate
  const handlePasteSpatialFeature = useCallback(() => {
    if (!clipboardData || !contextMenu) return;
    const zone = calibration.zone || 49;
    const isSouth = (calibration.hemisphere || 'S') !== 'N';
    const pasted = pasteSpatialClipboardItem(clipboardData, contextMenu.point, {
      zone,
      isSouth,
    });
    if (pasted.kind === 'waypoint' && pasted.waypoint) {
      onQuickCreateCustomWaypoint?.(pasted.waypoint);
    } else if (pasted.kind === 'route' && pasted.route) {
      onQuickCreateRoute?.(pasted.route);
    } else if (pasted.kind === 'area' && pasted.area) {
      onQuickCreateArea?.(pasted.area);
    }
    if (clipboardData.operation === 'cut') {
      // After pasting a Cut item once, convert clipboard operation to 'copy' so subsequent pastes also work
      setClipboardData((prev) => (prev ? { ...prev, operation: 'copy' } : null));
    }
    setContextMenu(null);
  }, [
    clipboardData,
    contextMenu,
    calibration,
    onQuickCreateCustomWaypoint,
    onQuickCreateRoute,
    onQuickCreateArea,
  ]);

  // 5. Delete action: Remove right-clicked object from state
  const handleDeleteSpatialFeature = useCallback(() => {
    if (!rightClickedFeature) return;
    deleteSpatialFeature(rightClickedFeature);
    setContextMenu(null);
  }, [rightClickedFeature, deleteSpatialFeature]);

  // Helper: Perform whole-object (1 full ID) hit-detection at a screen client coordinate
  const trySelectVectorObjectAtClientPos = useCallback(
    (clientX: number, clientY: number): WholeVectorHitResult | null => {
      try {
        if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) return null;
        const rawScreenX = clientX - rect.left;
        const rawScreenY = clientY - rect.top;
        if (!Number.isFinite(rawScreenX) || !Number.isFinite(rawScreenY)) return null;
        const { x: screenX, y: screenY } = inverseRotateScreenPointForHeadingUp(
          rawScreenX,
          rawScreenY,
          headingUpTransformSpec
        );
        if (!Number.isFinite(screenX) || !Number.isFinite(screenY)) return null;

        let easting = 0;
        let northing = 0;
        let effectiveScale = Number.isFinite(mapTransform.scale) && mapTransform.scale > 0 ? mapTransform.scale : 1;

        if (isOnlineTopoMap && onlineCamera) {
          const geo = onlineCameraScreenToLatLon(
            screenX,
            screenY,
            onlineCamera,
            rect.width,
            rect.height
          );
          if (!geo || !isValidGeoLatLng(geo.lat, geo.lon)) return null;
          const [e, n] = latLonToUtm(
            geo.lat,
            geo.lon,
            calibration.zone || 49,
            (calibration.hemisphere || 'S') !== 'N'
          );
          easting = e;
          northing = n;
          const metersPerScreenPx = Math.max(
            0.1,
            (156543.03392 * Math.cos((geo.lat * Math.PI) / 180)) / Math.pow(2, onlineCamera.zoom)
          );
          const metersPerMapPx = 1000 / Math.max(1, calibration.pixelsPerKm);
          effectiveScale = Math.max(0.01, metersPerMapPx / metersPerScreenPx);
        } else {
          const { x: mapX, y: mapY } = screenToMap(screenX, screenY);
          if (!Number.isFinite(mapX) || !Number.isFinite(mapY)) return null;
          const [e, n] = pixelToUtm(mapX, mapY, calibration);
          easting = e;
          northing = n;
        }

        if (!Number.isFinite(easting) || !Number.isFinite(northing)) return null;

        // 1. First test visible Waypoints / Landmarks (and standalone KML/GPX Point features) for single-tap selection
        if (Boolean(layers.showWaypoints)) {
          const zone = calibration.zone || 49;
          const isSouth = (calibration.hemisphere || 'S') !== 'N';
          const hasRasterOverlayNow = Boolean(
            activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
          );
          const useOnlineCameraProjection = Boolean(
            isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
          );

          const projectUtmToScreen = (uE: number, uN: number): { x: number; y: number } => {
            if (useOnlineCameraProjection && onlineCamera) {
              const ll = utmToLatLon(uE, uN, zone, isSouth, currentDatum);
              return onlineCameraLatLonToScreen(
                ll.lat,
                ll.lon,
                onlineCamera,
                rect.width,
                rect.height
              );
            }
            const [pX, pY] = utmToPixel(uE, uN, calibration);
            return mapToScreen(pX, pY);
          };

          let bestWpId: string | null = null;
          let bestWpName = '';
          let bestWpDistPx = 26;

          for (const wp of waypoints || []) {
            if (wp.visible === false) continue;
            const wpScreen = projectUtmToScreen(wp.utmEasting, wp.utmNorthing);
            const dCenter = Math.hypot(screenX - wpScreen.x, screenY - wpScreen.y);
            const dHead = Math.hypot(screenX - wpScreen.x, screenY - (wpScreen.y - 10));
            const dPx = Math.min(dCenter, dHead);
            if (dPx <= bestWpDistPx) {
              bestWpDistPx = dPx;
              bestWpId = wp.id;
              bestWpName = wp.name;
            }
          }

          if (!bestWpId && kmlFeatures && kmlFeatures.length > 0) {
            for (const kf of kmlFeatures) {
              if (kf.type !== 'Point' || !kf.coordinates[0]) continue;
              if (!shouldRenderKmlFeatureForLayers(kf, layers)) continue;
              const [lon, lat] = kf.coordinates[0];
              const [kE, kN] = latLonToUtm(lat, lon, zone, isSouth, currentDatum);
              const kfScreen = projectUtmToScreen(kE, kN);
              const dPx = Math.hypot(screenX - kfScreen.x, screenY - kfScreen.y);
              if (dPx <= bestWpDistPx) {
                bestWpDistPx = dPx;
                bestWpId = kf.id;
                bestWpName = kf.name;
              }
            }
          }

          if (bestWpId) {
            onSelectTrack?.(null);
            onSelectArea?.(null);
            onSelectVectorObject?.(null);
            onSelectWaypoint?.(bestWpId);
            return {
              kind: 'route',
              id: bestWpId,
              name: bestWpName,
              distanceMeters: 0,
              distanceScreenPx: bestWpDistPx,
            };
          }
        }

        // 2. Test visible Routes and Areas (including imported KML/KMZ/GeoJSON Polygons)
        const visibleRoutes = routes.filter((r) => shouldRenderRouteForLayers(r, layers));
        const baseVisibleAreas = areas.filter((a) => shouldRenderAreaForLayers(a, layers));
        const kmlPolygonAreas: TacticalArea[] = [];
        if (kmlFeatures && kmlFeatures.length > 0) {
          const zone = calibration.zone || 49;
          const isSouth = (calibration.hemisphere || 'S') !== 'N';
          for (const kf of kmlFeatures) {
            if (kf.type !== 'Polygon' || !shouldRenderKmlFeatureForLayers(kf, layers)) continue;
            if (baseVisibleAreas.some((a) => a.id === kf.id)) continue;
            const latLonPairs = normalizePolygonLatLonCoordinates(
              kf.latLonCoordinates && kf.latLonCoordinates.length >= 3
                ? kf.latLonCoordinates
                : kf.coordinates,
              kf.latLonCoordinates && kf.latLonCoordinates.length >= 3 ? 'latlng' : 'lnglat'
            );
            if (latLonPairs.length < 3) continue;
            const kmlPts: RouteVertex[] = latLonPairs.map(([lat, lon], idx) => {
              const [e, n] = latLonToUtm(lat, lon, zone, isSouth, currentDatum);
              return {
                id: `${kf.id}-v-${idx}`,
                easting: e,
                northing: n,
                lat,
                lon,
              };
            });
            const calc = calculatePolygonAreaAndPerimeter(kmlPts);
            kmlPolygonAreas.push({
              id: kf.id,
              name: kf.name || 'Area KML/KMZ',
              color: kf.color || '#10b981',
              fillColor: kf.fillColor || kf.color || '#10b981',
              fillOpacity: kf.fillOpacity ?? 0.35,
              visible: true,
              points: kmlPts,
              areaSqMeters: calc.areaSqMeters,
              areaHectares: calc.areaHectares,
              areaSqKm: calc.areaSqKm,
              perimeterMeters: calc.perimeterMeters,
              centroidUtm: [calc.centroid.easting, calc.centroid.northing],
              description: kf.description,
              createdAt: '',
            });
          }
        }
        const visibleAreas = [...baseVisibleAreas, ...kmlPolygonAreas];

        const hit = hitTestWholeVectorObject({
          clickUtm: [easting, northing],
          routes: visibleRoutes,
          areas: visibleAreas,
          calibration,
          mapScale: effectiveScale,
          toleranceScreenPx: 26,
        });

        onSelectWaypoint?.(null);
        onSelectTrack?.(hit?.kind === 'route' ? hit.id : null);
        onSelectArea?.(hit?.kind === 'area' ? hit.id : null);
        onSelectVectorObject?.(hit);
        return hit;
      } catch (err) {
        console.warn('[LANDNAV] Vector hit-test error:', err);
        return null;
      }
    },
    [
      waypoints,
      kmlFeatures,
      routes,
      areas,
      layers,
      calibration,
      currentDatum,
      activeRasterMap,
      mapImageSrc,
      mapTransform.scale,
      mapTransform.x,
      mapTransform.y,
      isOnlineTopoMap,
      onlineCamera,
      onSelectTrack,
      onSelectWaypoint,
      onSelectArea,
      onSelectVectorObject,
      headingUpTransformSpec,
      screenToMap,
      mapToScreen,
    ]
  );

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearLongPressTimer();
    };
  }, [clearLongPressTimer]);

  const triggerLongPressAtClientPos = useCallback(
    (clientX: number, clientY: number) => {
      try {
        const now = Date.now();
        if (now - lastLongPressHandledAtRef.current < 250) return;
        if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) return;
        const rawScreenX = clientX - rect.left;
        const rawScreenY = clientY - rect.top;
        if (!Number.isFinite(rawScreenX) || !Number.isFinite(rawScreenY)) return;
        const { x: mapScreenX, y: mapScreenY } = inverseRotateScreenPointForHeadingUp(
          rawScreenX,
          rawScreenY,
          headingUpTransformSpec
        );
        if (!Number.isFinite(mapScreenX) || !Number.isFinite(mapScreenY)) return;

        const zone = calibration.zone || 49;
        const isSouth = (calibration.hemisphere || 'S') !== 'N';
        const hasRasterOverlayNow = Boolean(
          activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
        );
        const useOnlineCameraProjection = Boolean(
          isOnlineTopoMap && !hasRasterOverlayNow && latestOnlineCameraRef.current
        );

        let lat = Number.NaN;
        let lon = Number.NaN;
        let easting = Number.NaN;
        let northing = Number.NaN;

        if (useOnlineCameraProjection && latestOnlineCameraRef.current) {
          const geo = onlineCameraScreenToLatLon(
            mapScreenX,
            mapScreenY,
            latestOnlineCameraRef.current,
            rect.width,
            rect.height
          );
          if (!geo || !isValidGeoLatLng(geo.lat, geo.lon)) return;
          lat = geo.lat;
          lon = geo.lon;
          const [e, n] = latLonToUtm(lat, lon, zone, isSouth, currentDatum);
          easting = e;
          northing = n;
        } else {
          const { x: mapX, y: mapY } = screenToMap(mapScreenX, mapScreenY);
          if (!Number.isFinite(mapX) || !Number.isFinite(mapY)) return;
          const pt = createTacticalPoint(mapX, mapY);
          if (!pt) return;
          lat = pt.lat;
          lon = pt.lon;
          easting = pt.easting;
          northing = pt.northing;
        }

        if (
          !isValidGeoLatLng(lat, lon) ||
          !Number.isFinite(easting) ||
          !Number.isFinite(northing)
        ) {
          return;
        }

        lastLongPressHandledAtRef.current = now;
        longPressTriggeredRef.current = true;
        setIsPanning(false);
        setContextMenu(null);
        setLongPressSavedFeedback(false);
        setLongPressPin({
          screenX: rawScreenX,
          screenY: rawScreenY,
          lat,
          lon,
          easting,
          northing,
        });
      } catch (err) {
        console.warn('[LANDNAV] Long-press map handler error:', err);
      }
    },
    [
      headingUpTransformSpec,
      calibration,
      activeRasterMap,
      isOnlineTopoMap,
      mapImageSrc,
      currentDatum,
      screenToMap,
      createTacticalPoint,
    ]
  );
  triggerLongPressRef.current = triggerLongPressAtClientPos;

  // Mouse Down (Forwards pan/drag & tool clicks to active basemap)
  const handleMouseDown = (e: React.MouseEvent) => {
    // Ignore clicks on floating UI controls/dialogs inside container
    if (!isMapSurfaceTarget(e.target)) return;

    clearLongPressTimer();
    longPressTriggeredRef.current = false;

    // Close context menu and long-press popup on left/middle click on map surface
    dismissedOverlayOnDownRef.current = false;
    if (e.button !== 2 && contextMenu) {
      setContextMenu(null);
      dismissedOverlayOnDownRef.current = true;
    }
    if (e.button === 0 && longPressPin) {
      setLongPressPin(null);
      dismissedOverlayOnDownRef.current = true;
    }

    if (e.button === 0) {
      mouseDownClientPosRef.current = { x: e.clientX, y: e.clientY };
      if (activeTool === 'pan' && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          triggerLongPressRef.current(startClientX, startClientY);
        }, LONG_PRESS_DURATION_MS);
      }
    } else {
      mouseDownClientPosRef.current = null;
    }

    const isTouchCrosshairPlottingActive =
      isTouchOrNative &&
      (activeTool === 'add_waypoint' || activeTool === 'draw_route' || activeTool === 'draw_area');

    if (
      interactionConfig.dragging &&
      (e.button === 1 ||
        e.buttons === 4 ||
        ((activeTool === 'pan' || isTouchCrosshairPlottingActive) && e.button === 0))
    ) {
      // Middle click or Left-click Pan mode (or touch crosshair plotting mode) -> trigger Leaflet dragstart event
      onCancelFlyTo?.();
      setIsPanning(true);
      geoCtrlRef.current?.fireDragStart();
      if (isOnlineTopoMap && latestOnlineCameraRef.current) {
        onlinePanOriginRef.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startCamera: { ...latestOnlineCameraRef.current },
        };
      }
      rasterPanOriginRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startMapX: mapTransform.x,
        startMapY: mapTransform.y,
      };
      setPanStart({ x: e.clientX - mapTransform.x, y: e.clientY - mapTransform.y });
      return;
    }

    if (e.button === 0) {
      // Prevent synthetic mouse event right after a mobile touch tap from double-adding vertices
      if (Date.now() - lastTouchTapHandledAtRef.current < 600) {
        return;
      }
      // On mobile/native crosshair plotting mode, points are added exclusively via "+ Titik"
      if (isTouchCrosshairPlottingActive) {
        return;
      }
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const rawScreenX = e.clientX - rect.left;
      const rawScreenY = e.clientY - rect.top;
      const { x: mouseScreenX, y: mouseScreenY } = inverseRotateScreenPointForHeadingUp(
        rawScreenX,
        rawScreenY,
        headingUpTransformSpec
      );
      const { x: mapX, y: mapY } = screenToMap(mouseScreenX, mouseScreenY);
      const basePt = createTacticalPoint(mapX, mapY);
      const pt =
        isOnlineTopoMap && onlineCamera
          ? (() => {
              const { lat, lon } = onlineCameraScreenToLatLon(
                mouseScreenX,
                mouseScreenY,
                onlineCamera,
                rect.width,
                rect.height
              );
              const [easting, northing] = latLonToUtm(
                lat,
                lon,
                calibration.zone || 49,
                (calibration.hemisphere || 'S') === 'S'
              );
              return { ...basePt, easting, northing, lat, lon };
            })()
          : basePt;

      if (activeTool === 'draw_route') {
        onAddDraftRouteVertex?.(pt);
        return;
      }

      if (activeTool === 'draw_area') {
        // Clicking near the first vertex (when >= 3 vertices exist) closes and saves the polygon
        if (draftAreaPoints.length >= 3) {
          const first = draftAreaPoints[0];
          const firstScreen =
            isOnlineTopoMap && onlineCamera && first.lat !== undefined && first.lon !== undefined
              ? onlineCameraLatLonToScreen(first.lat, first.lon, onlineCamera, rect.width, rect.height)
              : (() => {
                  const [fpx, fpy] = utmToPixel(first.easting, first.northing, calibration);
                  return mapToScreen(fpx, fpy);
                })();
          if (Math.hypot(mouseScreenX - firstScreen.x, mouseScreenY - firstScreen.y) <= 16) {
            onFinishDraftArea?.();
            return;
          }
        }
        onAddDraftAreaVertex?.(pt);
        return;
      }

      if (activeTool === 'route_split') {
        onMapSplitRoute?.(pt);
        return;
      }

      if (activeTool === 'route_cut') {
        onMapCutRouteClick?.(pt);
        return;
      }

      if (activeTool === 'route_divide') {
        onMapDivideRoute?.(pt);
        return;
      }

      if (activeTool === 'erase_feature') {
        onMapEraseAtPoint?.(pt);
        return;
      }
    }
  };

  // Mouse Double Click (Finish drawing route/area OR doubleClickZoom on active basemap)
  const handleDoubleClick = (e: React.MouseEvent) => {
    clearLongPressTimer();
    if (!isMapSurfaceTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isTouchOrNative && activeTool === 'draw_route') {
      onFinishDraftRoute?.();
      return;
    }
    if (!isTouchOrNative && activeTool === 'draw_area') {
      onFinishDraftArea?.();
      return;
    }

    if (interactionConfig.doubleClickZoom) {
      // Suppress synthetic dblclick if a touch double-tap / one-finger zoom just handled it
      if (Date.now() - lastTouchTapHandledAtRef.current < 600) {
        return;
      }
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      onCancelFlyTo?.();
      const rawMouseX = e.clientX - rect.left;
      const rawMouseY = e.clientY - rect.top;
      const { x: mouseX, y: mouseY } = inverseRotateScreenPointForHeadingUp(
        rawMouseX,
        rawMouseY,
        headingUpTransformSpec
      );

      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );

      if (isOnlineTopoMap && !hasRasterOverlayNow && latestOnlineCameraRef.current && onChangeOnlineCamera) {
        const nextCam = zoomOnlineCameraAtPoint(
          latestOnlineCameraRef.current,
          1,
          mouseX - rect.width / 2,
          mouseY - rect.height / 2,
          3,
          18
        );
        latestOnlineCameraRef.current = nextCam;
        onChangeOnlineCamera(nextCam);
        return;
      }

      setMapTransform((prev) => {
        const { nextTransform } = computeWheelAndPinchMapZoom({
          prevTransform: prev,
          cursorX: mouseX,
          cursorY: mouseY,
          deltaY: 0,
          isDoubleClick: true,
        });
        return nextTransform;
      });
    }
  };

  // Mouse Move
  const handleMouseMove = (e: React.MouseEvent) => {
    if (
      mouseDownClientPosRef.current &&
      shouldCancelLongPressOnMove(
        mouseDownClientPosRef.current.x,
        mouseDownClientPosRef.current.y,
        e.clientX,
        e.clientY,
        LONG_PRESS_MOVE_THRESHOLD_PX
      )
    ) {
      clearLongPressTimer();
    }
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawScreenX = e.clientX - rect.left;
    const rawScreenY = e.clientY - rect.top;
    const { x: mouseScreenX, y: mouseScreenY } = inverseRotateScreenPointForHeadingUp(
      rawScreenX,
      rawScreenY,
      headingUpTransformSpec
    );

    if (isPanning && interactionConfig.dragging) {
      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );
      if (isOnlineTopoMap && !hasRasterOverlayNow && onlinePanOriginRef.current && onChangeOnlineCamera) {
        const rawDx = e.clientX - onlinePanOriginRef.current.startClientX;
        const rawDy = e.clientY - onlinePanOriginRef.current.startClientY;
        const { dx: totalDx, dy: totalDy } = inverseRotateScreenDeltaForHeadingUp(
          rawDx,
          rawDy,
          headingUpTransformSpec
        );
        const nextCam = panOnlineCameraByPixels(
          onlinePanOriginRef.current.startCamera,
          totalDx,
          totalDy
        );
        latestOnlineCameraRef.current = nextCam;
        emitLiveCrosshairCoordinateMove(nextCam.centerLat, nextCam.centerLon);
        onChangeOnlineCamera(nextCam);
        return;
      }
      if (rasterPanOriginRef.current) {
        const rawDx = e.clientX - rasterPanOriginRef.current.startClientX;
        const rawDy = e.clientY - rasterPanOriginRef.current.startClientY;
        const { dx: mapDx, dy: mapDy } = inverseRotateScreenDeltaForHeadingUp(
          rawDx,
          rawDy,
          headingUpTransformSpec
        );
        const baseMapX = rasterPanOriginRef.current.startMapX;
        const baseMapY = rasterPanOriginRef.current.startMapY;
        setMapTransform((prev) => ({
          ...prev,
          x: baseMapX + mapDx,
          y: baseMapY + mapDy,
        }));
      } else {
        setMapTransform((prev) => ({
          ...prev,
          x: e.clientX - panStart.x,
          y: e.clientY - panStart.y,
        }));
      }
      return;
    }

    if (isOnlineTopoMap && onlineCamera) {
      const { lat, lon } = onlineCameraScreenToLatLon(
        mouseScreenX,
        mouseScreenY,
        onlineCamera,
        rect.width,
        rect.height
      );
      const [easting, northing] = latLonToUtm(lat, lon, 49, lat < 0);
      onCursorMove([easting, northing], { lat, lon });
    }

    const { x: mapX, y: mapY } = screenToMap(mouseScreenX, mouseScreenY);
    const basePt = createTacticalPoint(mapX, mapY);
    const pt =
      isOnlineTopoMap && onlineCamera
        ? (() => {
            const { lat, lon } = onlineCameraScreenToLatLon(
              mouseScreenX,
              mouseScreenY,
              onlineCamera,
              rect.width,
              rect.height
            );
            const [easting, northing] = latLonToUtm(
              lat,
              lon,
              calibration.zone || 49,
              (calibration.hemisphere || 'S') === 'S'
            );
            return { ...basePt, easting, northing, lat, lon };
          })()
        : basePt;

    if (!isOnlineTopoMap || !onlineCamera) {
      // Update telemetry in status bar
      onCursorMove([pt.easting, pt.northing], { lat: pt.lat, lon: pt.lon });
    }

    if (
      !isTouchOrNative &&
      (activeTool === 'draw_route' || activeTool === 'draw_area' || isCutDivideSplitActive)
    ) {
      setHoverPoint(pt);
    } else if (hoverPoint) {
      setHoverPoint(null);
    }
  };

  // Mouse Up
  const handleMouseUp = (e: React.MouseEvent) => {
    clearLongPressTimer();
    const wasLongPress = longPressTriggeredRef.current;
    longPressTriggeredRef.current = false;
    const downPos = mouseDownClientPosRef.current;
    mouseDownClientPosRef.current = null;
    onlinePanOriginRef.current = null;
    rasterPanOriginRef.current = null;
    const wasPanning = isPanning;
    setIsPanning(false);
    if (wasPanning) {
      flushCenterMoveState();
    }

    const dismissedOverlay = dismissedOverlayOnDownRef.current;
    dismissedOverlayOnDownRef.current = false;

    if (wasLongPress) {
      return;
    }

    // Ignore synthetic mouseup immediately following a mobile touchend single-tap
    if (Date.now() - lastTouchTapHandledAtRef.current < 450) {
      return;
    }

    // Whole-object hit-detection on left click (without dragging) in normal ('pan') mode
    if (
      downPos &&
      e.button === 0 &&
      activeTool === 'pan' &&
      isMapSurfaceTarget(e.target) &&
      Number.isFinite(e.clientX) &&
      Number.isFinite(e.clientY) &&
      Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 6
    ) {
      try {
        const hit = trySelectVectorObjectAtClientPos(e.clientX, e.clientY);
        if (!hit && !dismissedOverlay) {
          geoCtrlRef.current?.fireClick({ clientX: e.clientX, clientY: e.clientY });
        }
      } catch (err) {
        console.warn('[LANDNAV] Mouse up tap handler error:', err);
      }
    }
  };

  // Touch gesture state for mobile pan, pinch-to-zoom, one-finger zoom (double-tap + hold & drag), and single-tap tool actions (supports both Online & Raster maps)
  const touchStateRef = useRef<{
    mode:
      | 'none'
      | 'pan'
      | 'pinch'
      | 'one_finger_zoom_candidate'
      | 'one_finger_zoom_active';
    startX: number;
    startY: number;
    initialMapX: number;
    initialMapY: number;
    initialDist: number;
    initialScale: number;
    initialOnlineCamera: { centerLat: number; centerLon: number; zoom: number } | null;
    midX: number;
    midY: number;
    hasMoved: boolean;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    initialMapX: 0,
    initialMapY: 0,
    initialDist: 0,
    initialScale: 1,
    initialOnlineCamera: null,
    midX: 0,
    midY: 0,
    hasMoved: false,
  });

  // Track last single-finger tap timestamp & position for mobile double-tap & one-finger zoom
  const lastTouchTapRef = useRef<{
    time: number;
    x: number;
    y: number;
    clientX: number;
    clientY: number;
  }>({
    time: 0,
    x: 0,
    y: 0,
    clientX: 0,
    clientY: 0,
  });

  const resolveCurrentZoomAndLatForHud = (overrideZoom?: number, overrideLat?: number) => {
    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );
    if (isOnlineTopoMap && !hasRasterOverlayNow && latestOnlineCameraRef.current) {
      return {
        zoom: overrideZoom ?? latestOnlineCameraRef.current.zoom,
        latDeg: overrideLat ?? latestOnlineCameraRef.current.centerLat,
      };
    }
    const centerE = (calibration.upperLeftX + calibration.lowerRightX) / 2;
    const centerN = (calibration.upperLeftY + calibration.lowerRightY) / 2;
    const { lat } = utmToLatLon(
      centerE,
      centerN,
      calibration.zone || 49,
      calibration.hemisphere !== 'N'
    );
    const safeLat = overrideLat ?? (Number.isFinite(lat) ? lat : -7.7);
    if (typeof overrideZoom === 'number' && Number.isFinite(overrideZoom)) {
      return { zoom: overrideZoom, latDeg: safeLat };
    }
    const pxPerKm = calibration.pixelsPerKm > 0 ? calibration.pixelsPerKm : 400;
    const metersPerPx = 1000 / Math.max(1, pxPerKm * Math.max(0.15, mapTransform.scale));
    const cosLat = Math.max(0.05, Math.cos((safeLat * Math.PI) / 180));
    const eqZoom = Math.log2((156543.03392 * cosLat) / Math.max(0.01, metersPerPx));
    return { zoom: Math.max(3, Math.min(20, eqZoom)), latDeg: safeLat };
  };

  const emitZoomHudEvent = (
    phase: 'zoomstart' | 'zoom' | 'zoomend',
    overrideZoom?: number,
    overrideLat?: number
  ) => {
    if (!onZoomHudEvent) return;
    const { zoom, latDeg } = resolveCurrentZoomAndLatForHud(overrideZoom, overrideLat);
    onZoomHudEvent(phase, zoom, latDeg);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isMapSurfaceTarget(e.target)) return;
    onCancelFlyTo?.();
    clearLongPressTimer();
    longPressTriggeredRef.current = false;

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const startClientX = t.clientX;
      const startClientY = t.clientY;
      const now = Date.now();
      const prevTap = lastTouchTapRef.current;

      // On isTouchOrNative, detect 2nd single-finger touchstart within 300ms and <= 40px of 1st tap -> enter one-finger zoom candidate mode
      if (
        isTouchOrNative &&
        interactionConfig.touchZoom &&
        prevTap.time > 0 &&
        now - prevTap.time <= ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_MS &&
        Math.hypot(startClientX - prevTap.clientX, startClientY - prevTap.clientY) <=
          ONE_FINGER_ZOOM_DOUBLE_TAP_MAX_DIST_PX
      ) {
        lastTouchTapRef.current = { time: 0, x: 0, y: 0, clientX: 0, clientY: 0 };
        lastTouchTapHandledAtRef.current = now;
        touchStateRef.current = {
          mode: 'one_finger_zoom_candidate',
          startX: startClientX,
          startY: startClientY,
          initialMapX: mapTransform.x,
          initialMapY: mapTransform.y,
          initialDist: 0,
          initialScale: mapTransform.scale,
          initialOnlineCamera: latestOnlineCameraRef.current
            ? { ...latestOnlineCameraRef.current }
            : null,
          midX: 0,
          midY: 0,
          hasMoved: false,
        };
        return;
      }

      touchStateRef.current = {
        mode: 'pan',
        startX: startClientX,
        startY: startClientY,
        initialMapX: mapTransform.x,
        initialMapY: mapTransform.y,
        initialDist: 0,
        initialScale: mapTransform.scale,
        initialOnlineCamera: latestOnlineCameraRef.current
          ? { ...latestOnlineCameraRef.current }
          : null,
        midX: 0,
        midY: 0,
        hasMoved: false,
      };
      // Start 600ms reliable Mobile Long-Press (Tap & Hold) timer
      if (activeTool === 'pan' && Number.isFinite(startClientX) && Number.isFinite(startClientY)) {
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          triggerLongPressRef.current(startClientX, startClientY);
        }, LONG_PRESS_DURATION_MS);
      }
    } else if (e.touches.length === 2) {
      clearLongPressTimer();
      lastTouchTapRef.current = { time: 0, x: 0, y: 0, clientX: 0, clientY: 0 };
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const rect = containerRef.current?.getBoundingClientRect();
      const cX = rect ? rect.left : 0;
      const cY = rect ? rect.top : 0;
      const midX = (t1.clientX + t2.clientX) / 2 - cX;
      const midY = (t1.clientY + t2.clientY) / 2 - cY;

      touchStateRef.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        initialMapX: mapTransform.x,
        initialMapY: mapTransform.y,
        initialDist: Math.max(10, dist),
        initialScale: mapTransform.scale,
        initialOnlineCamera: latestOnlineCameraRef.current
          ? { ...latestOnlineCameraRef.current }
          : null,
        midX,
        midY,
        hasMoved: true,
      };
      emitZoomHudEvent('zoomstart');
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const state = touchStateRef.current;
    if (e.touches.length !== 1) {
      clearLongPressTimer();
      // If a 2nd finger touches during one-finger zoom candidate/active, immediately switch to 2-finger pinch-zoom
      if (
        e.touches.length === 2 &&
        (state.mode === 'one_finger_zoom_candidate' || state.mode === 'one_finger_zoom_active')
      ) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        const rect = containerRef.current?.getBoundingClientRect();
        const cX = rect ? rect.left : 0;
        const cY = rect ? rect.top : 0;
        touchStateRef.current = {
          mode: 'pinch',
          startX: 0,
          startY: 0,
          initialMapX: mapTransform.x,
          initialMapY: mapTransform.y,
          initialDist: Math.max(10, dist),
          initialScale: mapTransform.scale,
          initialOnlineCamera: latestOnlineCameraRef.current
            ? { ...latestOnlineCameraRef.current }
            : null,
          midX: (t1.clientX + t2.clientX) / 2 - cX,
          midY: (t1.clientY + t2.clientY) / 2 - cY,
          hasMoved: true,
        };
        emitZoomHudEvent('zoomstart');
      }
    } else {
      const t0 = e.touches[0];
      if (
        shouldCancelLongPressOnMove(
          state.startX,
          state.startY,
          t0.clientX,
          t0.clientY,
          LONG_PRESS_MOVE_THRESHOLD_PX
        )
      ) {
        clearLongPressTimer();
      }
    }

    const hasRasterOverlayNow = Boolean(
      activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
    );

    // One-Finger Touch Zoom (Double-Tap + Hold & Drag Up/Down, anchored strictly to screen center)
    if (
      (state.mode === 'one_finger_zoom_candidate' || state.mode === 'one_finger_zoom_active') &&
      e.touches.length === 1 &&
      interactionConfig.touchZoom
    ) {
      const t = e.touches[0];
      const verticalMovePx = Math.abs(t.clientY - state.startY);
      if (
        state.mode === 'one_finger_zoom_candidate' &&
        verticalMovePx > ONE_FINGER_ZOOM_ACTIVATE_DRAG_PX
      ) {
        state.mode = 'one_finger_zoom_active';
        state.hasMoved = true;
        emitZoomHudEvent('zoomstart');
      }

      if (state.mode === 'one_finger_zoom_active') {
        if (e.cancelable) {
          e.preventDefault();
        }
        const zoomDelta = computeOneFingerZoomDelta(
          state.startY,
          t.clientY,
          ONE_FINGER_ZOOM_PIXELS_PER_LEVEL
        );

        if (
          isOnlineTopoMap &&
          !hasRasterOverlayNow &&
          state.initialOnlineCamera &&
          onChangeOnlineCamera
        ) {
          // Anchor strictly to current screen center (offset 0, 0) so red crosshair target NEVER drifts
          const nextCam = zoomOnlineCameraAtPoint(
            state.initialOnlineCamera,
            zoomDelta,
            0,
            0,
            3,
            18
          );
          latestOnlineCameraRef.current = nextCam;
          emitLiveCrosshairCoordinateMove(nextCam.centerLat, nextCam.centerLon);
          onChangeOnlineCamera(nextCam);
          emitZoomHudEvent('zoom', nextCam.zoom, nextCam.centerLat);
          return;
        }

        const rect = containerRef.current?.getBoundingClientRect();
        const vpW = rect && rect.width > 0 ? rect.width : window.innerWidth;
        const vpH = rect && rect.height > 0 ? rect.height : window.innerHeight;
        const centerX = vpW / 2;
        const centerY = vpH / 2;
        const newScale = Math.max(
          0.15,
          Math.min(6.0, state.initialScale * Math.pow(2, zoomDelta))
        );
        const scaleRatio = newScale / state.initialScale;
        const newX = centerX - (centerX - state.initialMapX) * scaleRatio;
        const newY = centerY - (centerY - state.initialMapY) * scaleRatio;
        setMapTransform({
          x: newX,
          y: newY,
          scale: newScale,
        });
        const pxPerKm = calibration.pixelsPerKm > 0 ? calibration.pixelsPerKm : 400;
        const metersPerPx = 1000 / Math.max(1, pxPerKm * newScale);
        const { latDeg } = resolveCurrentZoomAndLatForHud();
        const eqZoom = Math.max(
          3,
          Math.min(
            20,
            Math.log2(
              (156543.03392 * Math.max(0.05, Math.cos((latDeg * Math.PI) / 180))) /
                Math.max(0.01, metersPerPx)
            )
          )
        );
        emitZoomHudEvent('zoom', eqZoom, latDeg);
      }
      return;
    }

    if (state.mode === 'pan' && e.touches.length === 1 && interactionConfig.dragging) {
      const t = e.touches[0];
      const rawDx = t.clientX - state.startX;
      const rawDy = t.clientY - state.startY;
      if (Math.hypot(rawDx, rawDy) >= ONE_FINGER_ZOOM_FIRST_TAP_MAX_MOVE_PX) {
        if (!state.hasMoved) {
          geoCtrlRef.current?.fireDragStart();
        }
        state.hasMoved = true;
      }
      if (state.hasMoved) {
        const { dx, dy } = inverseRotateScreenDeltaForHeadingUp(
          rawDx,
          rawDy,
          headingUpTransformSpec
        );
        if (isOnlineTopoMap && !hasRasterOverlayNow && state.initialOnlineCamera && onChangeOnlineCamera) {
          const nextCam = panOnlineCameraByPixels(state.initialOnlineCamera, dx, dy);
          latestOnlineCameraRef.current = nextCam;
          emitLiveCrosshairCoordinateMove(nextCam.centerLat, nextCam.centerLon);
          onChangeOnlineCamera(nextCam);
          return;
        }
        setMapTransform((prev) => ({
          ...prev,
          x: state.initialMapX + dx,
          y: state.initialMapY + dy,
        }));
      }
    } else if (state.mode === 'pinch' && e.touches.length === 2 && interactionConfig.touchZoom) {
      clearLongPressTimer();
      state.hasMoved = true;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const factor = dist / state.initialDist;

      if (isOnlineTopoMap && !hasRasterOverlayNow && state.initialOnlineCamera && onChangeOnlineCamera) {
        const rect = containerRef.current?.getBoundingClientRect();
        const vpW = rect ? rect.width : window.innerWidth;
        const vpH = rect ? rect.height : window.innerHeight;
        const zoomDelta = Math.log2(Math.max(0.15, factor));
        const nextCam = zoomOnlineCameraAtPoint(
          state.initialOnlineCamera,
          zoomDelta,
          state.midX - vpW / 2,
          state.midY - vpH / 2,
          3,
          18
        );
        latestOnlineCameraRef.current = nextCam;
        emitLiveCrosshairCoordinateMove(nextCam.centerLat, nextCam.centerLon);
        onChangeOnlineCamera(nextCam);
        emitZoomHudEvent('zoom', nextCam.zoom, nextCam.centerLat);
        return;
      }

      const newScale = Math.max(0.15, Math.min(6.0, state.initialScale * factor));
      const scaleRatio = newScale / state.initialScale;
      const newX = state.midX - (state.midX - state.initialMapX) * scaleRatio;
      const newY = state.midY - (state.midY - state.initialMapY) * scaleRatio;
      setMapTransform({
        x: newX,
        y: newY,
        scale: newScale,
      });
      const pxPerKm = calibration.pixelsPerKm > 0 ? calibration.pixelsPerKm : 400;
      const metersPerPx = 1000 / Math.max(1, pxPerKm * newScale);
      const { latDeg } = resolveCurrentZoomAndLatForHud();
      const eqZoom = Math.max(
        3,
        Math.min(
          20,
          Math.log2(
            (156543.03392 * Math.max(0.05, Math.cos((latDeg * Math.PI) / 180))) /
              Math.max(0.01, metersPerPx)
          )
        )
      );
      emitZoomHudEvent('zoom', eqZoom, latDeg);
    }
  };

  const handleTouchCancel = () => {
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
    const prevMode = touchStateRef.current.mode;
    const hadMoved = touchStateRef.current.hasMoved;
    touchStateRef.current.mode = 'none';
    touchStateRef.current.hasMoved = false;
    if (prevMode === 'pinch' || prevMode === 'one_finger_zoom_active') {
      emitZoomHudEvent('zoomend');
    }
    if (hadMoved) {
      flushCenterMoveState();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    clearLongPressTimer();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      return;
    }
    const state = touchStateRef.current;

    // 1. Finishing active continuous One-Finger Zoom drag
    if (state.mode === 'one_finger_zoom_active') {
      lastTouchTapHandledAtRef.current = Date.now();
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      emitZoomHudEvent('zoomend');
      flushCenterMoveState();
      return;
    }

    // 2. Lifting 2nd tap WITHOUT dragging (<= 8px movement) in One-Finger Zoom Candidate mode -> clean +1 zoom in anchored to screen center
    if (state.mode === 'one_finger_zoom_candidate') {
      lastTouchTapHandledAtRef.current = Date.now();
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      onCancelFlyTo?.();
      emitZoomHudEvent('zoomstart');

      const hasRasterOverlayNow = Boolean(
        activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
      );

      if (
        isOnlineTopoMap &&
        !hasRasterOverlayNow &&
        latestOnlineCameraRef.current &&
        onChangeOnlineCamera
      ) {
        const nextCam = zoomOnlineCameraAtPoint(
          latestOnlineCameraRef.current,
          1,
          0,
          0,
          3,
          18
        );
        latestOnlineCameraRef.current = nextCam;
        emitLiveCrosshairCoordinateMove(nextCam.centerLat, nextCam.centerLon);
        onChangeOnlineCamera(nextCam);
        emitZoomHudEvent('zoom', nextCam.zoom, nextCam.centerLat);
        emitZoomHudEvent('zoomend', nextCam.zoom, nextCam.centerLat);
      } else {
        const rect = containerRef.current?.getBoundingClientRect();
        const vpW = rect && rect.width > 0 ? rect.width : window.innerWidth;
        const vpH = rect && rect.height > 0 ? rect.height : window.innerHeight;
        const centerX = vpW / 2;
        const centerY = vpH / 2;
        const nextScale = Math.max(0.15, Math.min(6.0, state.initialScale * 1.4));
        const scaleRatio = nextScale / state.initialScale;
        setMapTransform({
          x: centerX - (centerX - state.initialMapX) * scaleRatio,
          y: centerY - (centerY - state.initialMapY) * scaleRatio,
          scale: nextScale,
        });
        const pxPerKm = calibration.pixelsPerKm > 0 ? calibration.pixelsPerKm : 400;
        const metersPerPx = 1000 / Math.max(1, pxPerKm * nextScale);
        const { latDeg } = resolveCurrentZoomAndLatForHud();
        const eqZoom = Math.max(
          3,
          Math.min(
            20,
            Math.log2(
              (156543.03392 * Math.max(0.05, Math.cos((latDeg * Math.PI) / 180))) /
                Math.max(0.01, metersPerPx)
            )
          )
        );
        emitZoomHudEvent('zoom', eqZoom, latDeg);
        emitZoomHudEvent('zoomend', eqZoom, latDeg);
      }
      flushCenterMoveState();
      return;
    }

    // 3. Finishing 2-finger pinch zoom -> trigger zoomend auto-fade
    if (state.mode === 'pinch' && e.touches.length < 2) {
      emitZoomHudEvent('zoomend');
    }

    // Single-finger tap without dragging triggers double-tap zoom (when !isTouchOrNative) or active spatial tool / whole-object vector selection
    if (
      state.mode === 'pan' &&
      !state.hasMoved &&
      e.touches.length === 0 &&
      e.changedTouches.length > 0 &&
      isMapSurfaceTarget(e.target)
    ) {
      try {
      const t = e.changedTouches[0];
      const rect = containerRef.current?.getBoundingClientRect();
      if (
        t &&
        rect &&
        rect.width > 0 &&
        rect.height > 0 &&
        Number.isFinite(t.clientX) &&
        Number.isFinite(t.clientY)
      ) {
        const rawTouchX = t.clientX - rect.left;
        const rawTouchY = t.clientY - rect.top;
        const { x: touchScreenX, y: touchScreenY } = inverseRotateScreenPointForHeadingUp(
          rawTouchX,
          rawTouchY,
          headingUpTransformSpec
        );
        if (!Number.isFinite(touchScreenX) || !Number.isFinite(touchScreenY)) {
          touchStateRef.current.mode = 'none';
          touchStateRef.current.hasMoved = false;
          return;
        }

        const now = Date.now();
        const prevTap = lastTouchTapRef.current;
        if (
          !isTouchOrNative &&
          activeTool === 'pan' &&
          interactionConfig.doubleClickZoom &&
          now - prevTap.time < 300 &&
          Math.hypot(touchScreenX - prevTap.x, touchScreenY - prevTap.y) < 28
        ) {
          lastTouchTapRef.current = { time: 0, x: 0, y: 0, clientX: 0, clientY: 0 };
          onCancelFlyTo?.();
          if (isOnlineTopoMap && latestOnlineCameraRef.current && onChangeOnlineCamera) {
            const nextCam = zoomOnlineCameraAtPoint(
              latestOnlineCameraRef.current,
              1,
              touchScreenX - rect.width / 2,
              touchScreenY - rect.height / 2,
              3,
              18
            );
            latestOnlineCameraRef.current = nextCam;
            onChangeOnlineCamera(nextCam);
          }
          setMapTransform((prev) => {
            const { nextTransform } = computeWheelAndPinchMapZoom({
              prevTransform: prev,
              cursorX: touchScreenX,
              cursorY: touchScreenY,
              deltaY: 0,
              isDoubleClick: true,
            });
            return nextTransform;
          });
          touchStateRef.current.mode = 'none';
          touchStateRef.current.hasMoved = false;
          return;
        }
        lastTouchTapRef.current = {
          time: now,
          x: touchScreenX,
          y: touchScreenY,
          clientX: t.clientX,
          clientY: t.clientY,
        };

        const { x: mapX, y: mapY } = screenToMap(touchScreenX, touchScreenY);
        if (!Number.isFinite(mapX) || !Number.isFinite(mapY)) {
          touchStateRef.current.mode = 'none';
          touchStateRef.current.hasMoved = false;
          return;
        }
        let pt = createTacticalPoint(mapX, mapY);
        if (isOnlineTopoMap && onlineCamera) {
          const geo = onlineCameraScreenToLatLon(
            touchScreenX,
            touchScreenY,
            onlineCamera,
            rect.width,
            rect.height
          );
          if (geo && isValidGeoLatLng(geo.lat, geo.lon)) {
            const [easting, northing] = latLonToUtm(
              geo.lat,
              geo.lon,
              calibration.zone || 49,
              calibration.hemisphere !== 'N'
            );
            pt = {
              x: mapX,
              y: mapY,
              easting,
              northing,
              lat: geo.lat,
              lon: geo.lon,
            };
          }
        }

        const hasValidPt =
          Boolean(pt) &&
          isValidGeoLatLng(pt.lat, pt.lon) &&
          Number.isFinite(pt.easting) &&
          Number.isFinite(pt.northing);

        if (activeTool === 'pan') {
          lastTouchTapHandledAtRef.current = Date.now();
          const hadLongPressPin = Boolean(longPressPin);
          const hadContextMenu = Boolean(contextMenu);
          if (hadLongPressPin) setLongPressPin(null);
          if (hadContextMenu) setContextMenu(null);
          const hit = trySelectVectorObjectAtClientPos(t.clientX, t.clientY);
          if (!hit && !hadLongPressPin && !hadContextMenu) {
            geoCtrlRef.current?.fireClick({ clientX: t.clientX, clientY: t.clientY });
          }
        } else if (!hasValidPt) {
          touchStateRef.current.mode = 'none';
          touchStateRef.current.hasMoved = false;
          return;
        } else if (activeTool === 'add_waypoint') {
          lastTouchTapHandledAtRef.current = Date.now();
          // On isTouchOrNative, ignore direct map canvas tap for placing waypoints (use "+ Titik" button only)
          if (!isTouchOrNative) {
            onMapClickAddWaypoint?.(pt);
          }
        } else if (activeTool === 'draw_route') {
          lastTouchTapHandledAtRef.current = Date.now();
          // On isTouchOrNative, ignore direct map canvas tap for placing route vertices (use "+ Titik" button only)
          if (!isTouchOrNative) {
            onAddDraftRouteVertex?.(pt);
          }
        } else if (activeTool === 'draw_area') {
          lastTouchTapHandledAtRef.current = Date.now();
          // On isTouchOrNative, ignore direct map canvas tap for placing area vertices (use "+ Titik" button only)
          if (!isTouchOrNative) {
            if (draftAreaPoints.length >= 3) {
              const firstPt = draftAreaPoints[0];
              let firstScreenX = 0;
              let firstScreenY = 0;
              if (isOnlineTopoMap && onlineCamera) {
                const { lat: lat0, lon: lon0 } =
                  typeof firstPt.lat === 'number' && typeof firstPt.lon === 'number'
                    ? { lat: firstPt.lat, lon: firstPt.lon }
                    : utmToLatLon(
                        firstPt.easting,
                        firstPt.northing,
                        calibration.zone || 49,
                        calibration.hemisphere !== 'N'
                      );
                const s0 = onlineCameraLatLonToScreen(
                  lat0,
                  lon0,
                  onlineCamera,
                  rect.width,
                  rect.height
                );
                firstScreenX = s0.x;
                firstScreenY = s0.y;
              } else {
                const [px0, py0] = utmToPixel(firstPt.easting, firstPt.northing, calibration);
                firstScreenX = px0 * mapTransform.scale + mapTransform.x;
                firstScreenY = py0 * mapTransform.scale + mapTransform.y;
              }
              if (Math.hypot(touchScreenX - firstScreenX, touchScreenY - firstScreenY) <= 20) {
                onFinishDraftArea?.();
                return;
              }
            }
            onAddDraftAreaVertex?.(pt);
          }
        } else if (activeTool === 'route_split') {
          onMapSplitRoute?.(pt);
        } else if (activeTool === 'route_cut') {
          onMapCutRouteClick?.(pt);
        } else if (activeTool === 'route_divide') {
          onMapDivideRoute?.(pt);
        } else if (activeTool === 'erase_feature') {
          onMapEraseAtPoint?.(pt);
        }
      }
      } catch (err) {
        console.warn('[LANDNAV] Touch tap handler error:', err);
      }
    }

    if (e.touches.length === 0) {
      const hadMoved = touchStateRef.current.hasMoved;
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      if (hadMoved) {
        flushCenterMoveState();
      }
    } else if (e.touches.length === 1) {
      const t = e.touches[0];
      touchStateRef.current = {
        mode: 'pan',
        startX: t.clientX,
        startY: t.clientY,
        initialMapX: mapTransform.x,
        initialMapY: mapTransform.y,
        initialDist: 0,
        initialScale: mapTransform.scale,
        initialOnlineCamera: latestOnlineCameraRef.current
          ? { ...latestOnlineCameraRef.current }
          : null,
        midX: 0,
        midY: 0,
        hasMoved: true,
      };
    }
  };

  // Memoize expensive per-route slope color runs and logical anchor segments so panning never recomputes them
  const memoizedRouteRenderDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        hasRouteSlopeSegments: boolean;
        mergedSlopeRuns: ReturnType<typeof mergeConsecutiveSlopeColorRuns>;
        anchorNodes: ReturnType<typeof computeLogicalRouteAnchorSegments>['anchorNodes'];
        logicalSegments: ReturnType<typeof computeLogicalRouteAnchorSegments>['logicalSegments'];
      }
    >();
    for (const route of routes) {
      const hasRouteSlopeSegments = Boolean(
        route.slopeSegments &&
          route.slopeSegments.length > 0 &&
          route.slopeSummary?.hasElevationData
      );
      const mergedSlopeRuns =
        hasRouteSlopeSegments && route.slopeSegments
          ? mergeConsecutiveSlopeColorRuns(route.slopeSegments)
          : [];
      const isTracklog =
        isTracklogRoute(route) ||
        Boolean(route.hideSegmentDotsAndLabels && route.lineType === 'tracklog');
      const ratio3D =
        route.slopeSummary?.totalDistance3DMeters &&
        route.slopeSummary?.totalDistance2DMeters &&
        route.slopeSummary.totalDistance2DMeters > 0
          ? route.slopeSummary.totalDistance3DMeters / route.slopeSummary.totalDistance2DMeters
          : 1;
      const { anchorNodes, logicalSegments } = isTracklog
        ? { anchorNodes: [], logicalSegments: [] }
        : computeLogicalRouteAnchorSegments(route.points, ratio3D);
      map.set(route.id, {
        hasRouteSlopeSegments,
        mergedSlopeRuns,
        anchorNodes,
        logicalSegments,
      });
    }
    return map;
  }, [routes]);

  return (
    <div
      ref={containerRef}
      data-testid="tactical-map-interaction-container"
      data-canvas-interaction-container="true"
      data-scroll-wheel-zoom={String(interactionConfig.scrollWheelZoom)}
      data-touch-zoom={String(interactionConfig.touchZoom)}
      data-dragging={String(interactionConfig.dragging)}
      data-double-click-zoom={String(interactionConfig.doubleClickZoom)}
      data-show-graticule={String(Boolean(layers.showGraticule))}
      data-show-utm-grid={String(Boolean(layers.showNeatlineGrid))}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDoubleClick}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        clearLongPressTimer();
        mouseDownClientPosRef.current = null;
        onlinePanOriginRef.current = null;
        rasterPanOriginRef.current = null;
        const wasPanning = isPanning;
        setIsPanning(false);
        if (wasPanning) {
          flushCenterMoveState();
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      style={{
        touchAction: 'none',
        zIndex: 0,
      }}
      data-orientation-mode={mapOrientationMode}
      data-compass-heading={effectiveHeading !== null ? String(effectiveHeading) : undefined}
      className={`leaflet-container leaflet-map-wrapper tactical-map-container relative z-0 isolate w-full h-full bg-[#e2e8f0] overflow-hidden select-none touch-none ${
        activeTool === 'pan'
          ? isPanning
            ? 'cursor-grabbing'
            : 'cursor-grab'
          : 'cursor-crosshair'
      }`}
    >
      {/* Interactive Basemap Surface Layer (Receives Mouse/Scroll/Touch Events) */}
      <div
        data-testid="online-basemap-surface"
        data-map-surface="true"
        className="absolute inset-0 w-full h-full z-0 pointer-events-auto"
      />

      {/* Visual Center Crosshair DOM Reference Element (1:1 screen center for "+ Titik" crosshair plotting) */}
      <div
        ref={centerCrosshairDomRef}
        data-testid="map-center-crosshair-reticle"
        aria-hidden="true"
        style={{
          left: '50%',
          top: '50%',
          width: '32px',
          height: '32px',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
          zIndex: 35,
        }}
        className="absolute pointer-events-none select-none"
      />

      {/* OUTER ROTATABLE WRAPPER (Sized for 150vmax diagonal coverage and centered via transform-origin: center center).
          Sits OUTSIDE .leaflet-map-pane and is rotated imperatively via map.setBearing(heading) / useRef inside
          requestAnimationFrame while UI controls remain in a separate sibling layer above it. */}
      <div
        ref={headingUpOuterWrapperRef}
        data-testid="heading-up-outer-wrapper"
        data-orientation-mode={mapOrientationMode}
        data-compass-heading={effectiveHeading !== null ? String(effectiveHeading) : undefined}
        data-rotation-deg={String(headingUpTransformSpec.rotationDeg)}
        data-bearing-deg={String(headingUpTransformSpec.bearingDeg)}
        data-cumulative-heading-deg={String(headingUpTransformSpec.cumulativeHeadingDeg)}
        data-transform-origin="center center"
        data-size-css={headingUpTransformSpec.outerWrapperSizeCss}
        data-oversize-px={String(headingUpTransformSpec.oversizePx)}
        data-diagonal-px={String(headingUpTransformSpec.diagonalPx)}
        data-pad-x={String(headingUpTransformSpec.padX)}
        data-pad-y={String(headingUpTransformSpec.padY)}
        style={{
          left: '0px',
          top: '0px',
          width: `${headingUpTransformSpec.oversizePx}px`,
          height: `${headingUpTransformSpec.oversizePx}px`,
          marginLeft: headingUpTransformSpec.marginLeft,
          marginTop: headingUpTransformSpec.marginTop,
          transform: headingUpTransformSpec.transform,
          transformOrigin: 'center center',
          willChange: mapOrientationMode === 'heading_up' ? 'transform' : undefined,
          zIndex: headingUpTransformSpec.mapPaneZIndex,
        }}
        className="heading-up-outer-wrapper leaflet-rotate-pane absolute pointer-events-none z-10"
      >
      {/* INNER LEAFLET MAP PANE (.leaflet-map-pane)
          NEVER receives CSS transform: rotate() so Leaflet's internal translate3d positioning
          and GPS marker coordinates never drift off the road. */}
      <div
        ref={leafletMapPaneRef}
        data-testid="leaflet-map-pane"
        data-orientation-mode={mapOrientationMode}
        data-compass-heading={effectiveHeading !== null ? String(effectiveHeading) : undefined}
        data-rotation-deg={String(headingUpTransformSpec.rotationDeg)}
        data-bearing-deg={String(headingUpTransformSpec.bearingDeg)}
        data-transform-origin="center center"
        data-pane-transform-origin="center center"
        data-oversize-px={String(headingUpTransformSpec.oversizePx)}
        data-diagonal-px={String(headingUpTransformSpec.diagonalPx)}
        data-pad-x={String(headingUpTransformSpec.padX)}
        data-pad-y={String(headingUpTransformSpec.padY)}
        style={{
          left: '0px',
          top: '0px',
          width: '100%',
          height: '100%',
          transform: 'none',
          zIndex: headingUpTransformSpec.mapPaneZIndex,
        }}
        className="leaflet-pane leaflet-map-pane absolute inset-0 pointer-events-none z-10"
      >

      {/* 1. LAYER PALING BAWAH (Z-INDEX 10): PETA ONLINE (MUTUALLY EXCLUSIVE BASEMAP)
          Keyed dynamically by activeOnlineMap.id and effectiveOnlineProvider so selecting another online map forces unmount of previous layer cleanly. */}
      {layerStackSpec.renderOnlineBasemap && (
        <canvas
          key={`online-basemap-${activeOnlineMap?.id || effectiveOnlineProvider || 'none'}`}
          ref={onlineBasemapCanvasRef}
          data-testid="online-basemap-layer"
          data-map-id={activeOnlineMap?.id || 'opentopomap-online-live'}
          data-provider={effectiveOnlineProvider}
          data-terrain-hillshade={String(effectiveShowTerrainHillshade)}
          data-waymarked-trails={String(effectiveShowWaymarkedTrails)}
          data-z-index={String(layerStackSpec.onlineBasemapZIndex)}
          style={{
            zIndex: layerStackSpec.onlineBasemapZIndex,
            pointerEvents: 'none',
          }}
          className="absolute inset-0 w-full h-full block pointer-events-none z-10"
        />
      )}

      {/* 2. LAYER DI ATAS PETA ONLINE (Z-INDEX 20): PETA RASTER (OPACITY OVERLAY)
          Connected in real-time to rasterOpacity (0.0 to 1.0) so user can see through to the online basemap below. */}
      {(layerStackSpec.renderRasterOverlay || (!isOnlineTopoMap && Boolean(mapImageSrc))) && (() => {
        const currentRasterSrc = activeRasterMap?.imageSrc || mapImageSrc || '';
        const isSouthHemi = calibration.hemisphere !== 'N';
        const exactOverlayBounds = calibration.geoBounds || (() => {
          const ul = utmToLatLon(calibration.upperLeftX, calibration.upperLeftY, calibration.zone || 49, isSouthHemi, calibration.datum);
          const ur = utmToLatLon(calibration.lowerRightX, calibration.upperLeftY, calibration.zone || 49, isSouthHemi, calibration.datum);
          const ll = utmToLatLon(calibration.upperLeftX, calibration.lowerRightY, calibration.zone || 49, isSouthHemi, calibration.datum);
          const lr = utmToLatLon(calibration.lowerRightX, calibration.lowerRightY, calibration.zone || 49, isSouthHemi, calibration.datum);
          return {
            north: Math.max(ul.lat, ur.lat, ll.lat, lr.lat),
            south: Math.min(ul.lat, ur.lat, ll.lat, lr.lat),
            east: Math.max(ul.lon, ur.lon, ll.lon, lr.lon),
            west: Math.min(ul.lon, ur.lon, ll.lon, lr.lon),
          };
        })();
        const overlaySpec = buildZeroOffsetLeafletImageOverlaySpec(
          currentRasterSrc,
          exactOverlayBounds,
          {
            opacity: effectiveRasterOpacity,
            zIndex: layerStackSpec.rasterOverlayZIndex,
            interactive: false,
          }
        );
        const crispOpts = overlaySpec.options;
        const logicalOverlayW = calibration.widthPixels || imgDim.w;
        const logicalOverlayH = calibration.heightPixels || imgDim.h;
        return (
          <>
            <canvas
              key={activeRasterMap?.id || 'raster-overlay-default'}
              ref={rasterOverlayCanvasRef}
              data-testid="raster-overlay-layer"
              data-map-id={activeRasterMap?.id || 'custom-raster'}
              data-offline-tile-pack-id={
                activeRasterMap?.isOfflineTilePack
                  ? activeRasterMap.offlineTilePackId || activeRasterMap.id
                  : undefined
              }
              data-image-src={currentRasterSrc}
              data-image-src-type={
                activeRasterMap?.isOfflineTilePack
                  ? 'indexeddb-tile-pack'
                  : currentRasterSrc.startsWith('blob:')
                  ? 'blob'
                  : 'url'
              }
              data-intrinsic-width={String(imgDim.w)}
              data-intrinsic-height={String(imgDim.h)}
              data-preserve-native-resolution={String(crispOpts.preserveNativeResolution)}
              data-downscale={String(crispOpts.downscale)}
              data-native-zoom-rendering={String(crispOpts.nativeZoomRendering)}
              data-leaflet-bounds={JSON.stringify(overlaySpec.leafletBounds)}
              data-projection-mode={calibration.projectionMode || 'UTM'}
              data-opacity={String(effectiveRasterOpacity)}
              data-z-index={String(layerStackSpec.rasterOverlayZIndex)}
              style={{
                zIndex: layerStackSpec.rasterOverlayZIndex,
                opacity: effectiveRasterOpacity,
                padding: 0,
                margin: 0,
                border: 0,
                pointerEvents: 'none',
              }}
              className="absolute inset-0 w-full h-full block pointer-events-none z-20"
            />
            {currentRasterSrc && !activeRasterMap?.isOfflineTilePack && (
              <div
                className="leaflet-pane leaflet-overlay-pane absolute pointer-events-none overflow-hidden"
                style={{
                  zIndex: layerStackSpec.rasterOverlayZIndex,
                  left: `${headingUpTransformSpec.padX}px`,
                  top: `${headingUpTransformSpec.padY}px`,
                  width: `${containerSize.width}px`,
                  height: `${containerSize.height}px`,
                  padding: 0,
                  margin: 0,
                  border: 0,
                }}
              >
                <img
                  data-testid="leaflet-crisp-image-overlay"
                  src={currentRasterSrc}
                  width={imgDim.w}
                  height={imgDim.h}
                  crossOrigin={crispOpts.crossOrigin}
                  data-intrinsic-width={String(imgDim.w)}
                  data-intrinsic-height={String(imgDim.h)}
                  data-preserve-native-resolution="true"
                  data-downscale="false"
                  data-native-zoom-rendering="true"
                  data-leaflet-bounds={JSON.stringify(overlaySpec.leafletBounds)}
                  data-projection-mode={calibration.projectionMode || 'UTM'}
                  className={`${crispOpts.className} leaflet-image-layer leaflet-zoom-animated pointer-events-none select-none`}
                  style={{
                    position: 'absolute',
                    ...overlaySpec.cssStyle,
                    width: `${logicalOverlayW}px`,
                    height: `${logicalOverlayH}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transformOrigin: '0 0',
                    transform: `translate3d(${mapTransform.x}px, ${mapTransform.y}px, 0px) scale(${mapTransform.scale})`,
                    opacity: 0,
                    pointerEvents: 'none',
                  }}
                  alt=""
                />
              </div>
            )}
          </>
        );
      })()}

      {/* 3. LAYER VEKTOR TAKTIS & GRID (Z-INDEX 30): Grid UTM, Graticule, Waypoint, Route, Area, Ruler */}
      <canvas
        ref={canvasRef}
        data-testid="tactical-map-overlay-canvas"
        data-z-index={String(layerStackSpec.vectorOverlayZIndex)}
        style={{
          zIndex: layerStackSpec.vectorOverlayZIndex,
          pointerEvents: 'none',
        }}
        className="absolute inset-0 w-full h-full block pointer-events-none z-30"
      />

      {/* 3B. INTERACTIVE CONTEXTMENU HIT-TARGET LAYER FOR MARKERS, POLYLINES, AND POLYGONS (Z-INDEX 32) */}
      <svg
        data-testid="spatial-features-context-hit-layer"
        data-map-surface="true"
        style={{
          zIndex: 32,
          pointerEvents: 'none',
          left: `${headingUpTransformSpec.padX}px`,
          top: `${headingUpTransformSpec.padY}px`,
          width: `${containerSize.width}px`,
          height: `${containerSize.height}px`,
        }}
        className="absolute overflow-visible pointer-events-none"
      >
        {/* Polygons / Areas single-tap (1x click) & contextmenu listeners + White/Cyan selection highlight */}
        {areas.map((area) => {
          if (!shouldRenderAreaForLayers(area, layers)) return null;
          const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
          const ch = containerRef.current?.clientHeight || containerSize.height || 720;
          const hasRasterOverlayNow = Boolean(
            activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
          );
          const useOnlineCameraProjection = Boolean(
            isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
          );
          const normalizedLatLonPts = normalizePolygonLatLonCoordinates(area.points);
          const ptsStr = (
            useOnlineCameraProjection && onlineCamera && normalizedLatLonPts.length >= 3
              ? normalizedLatLonPts.map(([lat, lon]) => {
                  const { x: sx, y: sy } = onlineCameraLatLonToScreen(
                    lat,
                    lon,
                    onlineCamera,
                    cw,
                    ch
                  );
                  return `${sx.toFixed(2)},${sy.toFixed(2)}`;
                })
              : area.points.map((pt) => {
                  if (
                    useOnlineCameraProjection &&
                    onlineCamera &&
                    typeof pt.lat === 'number' &&
                    typeof pt.lon === 'number' &&
                    Number.isFinite(pt.lat) &&
                    Number.isFinite(pt.lon)
                  ) {
                    const { x: sx, y: sy } = onlineCameraLatLonToScreen(
                      pt.lat,
                      pt.lon,
                      onlineCamera,
                      cw,
                      ch
                    );
                    return `${sx.toFixed(2)},${sy.toFixed(2)}`;
                  }
                  const [px, py] = utmToPixel(pt.easting, pt.northing, calibration);
                  const { x: sx, y: sy } = mapToScreen(px, py);
                  return `${sx.toFixed(2)},${sy.toFixed(2)}`;
                })
          ).join(' ');
          const areaWeight = resolveLineWeight(area);
          const isAreaSelected = Boolean(selectedAreaId && selectedAreaId === area.id);
          const isOtherAreaDimmed = Boolean(selectedAreaId && selectedAreaId !== area.id);
          const areaFillColor = area.fillColor || area.color || '#10b981';
          return (
            <g key={`ctx-poly-${area.id}`}>
              {isAreaSelected && (
                <>
                  <polygon
                    data-testid={`selected-area-highlight-border-${area.id}`}
                    points={ptsStr}
                    fill={areaFillColor}
                    fillOpacity={0.35}
                    stroke="#38bdf8"
                    strokeWidth={5}
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                  <polygon
                    data-testid={`selected-area-highlight-casing-${area.id}`}
                    points={ptsStr}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                </>
              )}
              <polygon
                data-testid={`spatial-polygon-hit-${area.id}`}
                data-feature-id={area.id}
                data-feature-kind="area"
                data-selected={isAreaSelected ? 'true' : 'false'}
                data-unselected-dimmed={isOtherAreaDimmed ? 'true' : 'false'}
                data-stroke-opacity={isOtherAreaDimmed ? '0.4' : '1'}
                data-fill-opacity={isAreaSelected ? '0.35' : isOtherAreaDimmed ? '0.1' : '0.35'}
                data-size={areaWeight}
                data-weight={areaWeight}
                data-map-surface="true"
                points={ptsStr}
                fill="rgba(0,0,0,0.001)"
                stroke="rgba(0,0,0,0.001)"
                strokeWidth={Math.max(12, areaWeight + 10)}
                style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                onClick={(ev) => {
                  const L = (
                    globalThis as unknown as {
                      L?: { DomEvent?: { stopPropagation: (e: Event) => void } };
                    }
                  ).L;
                  L?.DomEvent?.stopPropagation(ev.nativeEvent);
                  ev.nativeEvent?.stopPropagation?.();
                  ev.stopPropagation();
                  if (activeTool === 'pan' && !isPanning) {
                    setContextMenu(null);
                    setLongPressPin(null);
                    onSelectWaypoint?.(null);
                    onSelectTrack?.(null);
                    onSelectArea?.(area.id);
                    onSelectVectorObject?.({
                      kind: 'area',
                      id: area.id,
                      name: area.name,
                      distanceMeters: 0,
                      distanceScreenPx: 0,
                    });
                  }
                }}
                onContextMenu={(ev) =>
                  handleFeatureContextMenu(ev, { kind: 'area', data: area })
                }
              />
            </g>
          );
        })}

        {/* Polylines / Lines / Tracks / Routes contextmenu listeners + Slope Color-Coded Segments */}
        {routes.map((route) => {
            if (!shouldRenderRouteForLayers(route, layers)) return null;
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );
            const projectEastingNorthingLatLng = (
              easting: number,
              northing: number,
              lat?: number,
              lng?: number
            ) => {
              if (
                useOnlineCameraProjection &&
                onlineCamera &&
                lat !== undefined &&
                lng !== undefined &&
                Number.isFinite(lat) &&
                Number.isFinite(lng)
              ) {
                return onlineCameraLatLonToScreen(lat, lng, onlineCamera, cw, ch);
              }
              const [px, py] = utmToPixel(easting, northing, calibration);
              return mapToScreen(px, py);
            };

            const isTracklog =
              isTracklogRoute(route) ||
              Boolean(route.hideSegmentDotsAndLabels && route.lineType === 'tracklog');
            const ptsScreen = route.points.map((pt) =>
              projectEastingNorthingLatLng(pt.easting, pt.northing, pt.lat, pt.lon)
            );
            const ptsStr = ptsScreen
              .map(({ x: sx, y: sy }) => `${sx.toFixed(2)},${sy.toFixed(2)}`)
              .join(' ');
            const routeWeight = isTracklog ? TRACKLOG_POLYLINE_WEIGHT : resolveLineWeight(route);
            const cachedRouteData = memoizedRouteRenderDataMap.get(route.id);
            const hasRouteSlopeSegments =
              cachedRouteData?.hasRouteSlopeSegments ??
              Boolean(
                route.slopeSegments &&
                  route.slopeSegments.length > 0 &&
                  route.slopeSummary?.hasElevationData
              );
            const mergedSlopeRunsSvg =
              cachedRouteData?.mergedSlopeRuns ??
              (hasRouteSlopeSegments ? mergeConsecutiveSlopeColorRuns(route.slopeSegments) : []);
            const casingPtsStrSvg =
              mergedSlopeRunsSvg.length > 0
                ? mergedSlopeRunsSvg
                    .flatMap((run, rIdx) =>
                      (rIdx === 0 ? run.points : run.points.slice(1)).map((p) => {
                        const sp = projectEastingNorthingLatLng(
                          p.easting,
                          p.northing,
                          p.lat,
                          p.lng
                        );
                        return `${sp.x.toFixed(2)},${sp.y.toFixed(2)}`;
                      })
                    )
                    .join(' ')
                : ptsStr;
            const activeSelectedTrackIdSvg =
              selectedTrackId !== undefined ? selectedTrackId : selectedRouteId;
            const isRouteSelected = activeSelectedTrackIdSvg === route.id;
            const hasAnySelectedTrackSvg = Boolean(activeSelectedTrackIdSvg);
            const trackOpacity = hasAnySelectedTrackSvg && !isRouteSelected ? 0.45 : 1;

            return (
              <g
                key={`ctx-line-group-${route.id}`}
                data-testid={`saved-route-group-${route.id}`}
                data-is-tracklog={isTracklog ? 'true' : 'false'}
                data-polyline-weight={String(routeWeight)}
                data-prefer-canvas={interactionConfig.preferCanvas ? 'true' : 'false'}
                data-slope-colored={hasRouteSlopeSegments ? 'true' : 'false'}
                data-selected={isRouteSelected ? 'true' : 'false'}
                data-track-opacity={String(trackOpacity)}
                opacity={trackOpacity}
              >
                {/* LAYER 1 (Single Continuous Base / Selection Casing): ONE continuous polyline covering the ENTIRE track */}
                {ptsScreen.length >= 2 &&
                  (isRouteSelected ? (
                    <>
                      <polyline
                        data-testid={`selected-track-underlay-border-${route.id}`}
                        points={casingPtsStrSvg}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={12}
                        strokeOpacity={0.95}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                      <polyline
                        data-testid={`selected-track-underlay-casing-${route.id}`}
                        points={casingPtsStrSvg}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={10}
                        strokeOpacity={0.95}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                    </>
                  ) : (
                    <polyline
                      data-testid={`track-base-casing-${route.id}`}
                      points={casingPtsStrSvg}
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth={6}
                      strokeOpacity={0.75}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ pointerEvents: 'none' }}
                    />
                  ))}
                {/* LAYER 2 (Smooth Multicolor Slope Runs): Merged same-color continuous polylines directly ON TOP (weight: 4, NO dashArray, NO per-segment borders) */}
                {hasRouteSlopeSegments &&
                  mergedSlopeRunsSvg.map((run) => {
                    const runPtsStr = run.points
                      .map((p) => {
                        const sp = projectEastingNorthingLatLng(
                          p.easting,
                          p.northing,
                          p.lat,
                          p.lng
                        );
                        return `${sp.x.toFixed(2)},${sp.y.toFixed(2)}`;
                      })
                      .join(' ');
                    return (
                      <polyline
                        key={`route-${route.id}-slope-run-${run.firstSegmentIndex}`}
                        data-testid={`saved-route-${route.id}-slope-segment-${run.firstSegmentIndex}`}
                        data-slope-severity={run.severity}
                        data-slope-color={run.colorHex}
                        data-slope-run-points={String(run.points.length)}
                        data-slope-angle={
                          run.maxSlopeAngleDeg !== null ? String(run.maxSlopeAngleDeg) : 'null'
                        }
                        points={runPtsStr}
                        fill="none"
                        stroke={run.colorHex || '#22c55e'}
                        strokeWidth={TRACK_SLOPE_RUN_WEIGHT}
                        strokeOpacity={1}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                    );
                  })}
                {!hasRouteSlopeSegments && isTracklog && (
                  <polyline
                    data-testid={`saved-tracklog-solid-fallback-${route.id}`}
                    points={ptsStr}
                    fill="none"
                    stroke={TRACKLOG_GAIA_SOLID_RED_HEX}
                    strokeWidth={TRACK_SLOPE_RUN_WEIGHT}
                    strokeOpacity={1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                {!hasRouteSlopeSegments && !isTracklog && (
                  <polyline
                    data-testid={`saved-route-fallback-dashed-${route.id}`}
                    points={ptsStr}
                    fill="none"
                    stroke={route.color || '#22c55e'}
                    strokeWidth={Math.max(TRACK_SLOPE_RUN_WEIGHT, routeWeight)}
                    strokeOpacity={1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                {/* Tracklogs: ONLY clean Start & End markers (NEVER render per-point vertex dots or inline distance labels) */}
                {isTracklog ? (
                  <>
                    {ptsScreen[0] && (
                      <circle
                        data-testid={`saved-tracklog-${route.id}-start-marker`}
                        cx={ptsScreen[0].x}
                        cy={ptsScreen[0].y}
                        r={4.5}
                        fill="#22c55e"
                        stroke="#ffffff"
                        strokeWidth={1.6}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                    {ptsScreen.length > 1 && ptsScreen[ptsScreen.length - 1] && (
                      <circle
                        data-testid={`saved-tracklog-${route.id}-end-marker`}
                        cx={ptsScreen[ptsScreen.length - 1].x}
                        cy={ptsScreen[ptsScreen.length - 1].y}
                        r={5}
                        fill={TRACKLOG_GAIA_SOLID_RED_HEX}
                        stroke="#ffffff"
                        strokeWidth={1.8}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                  </>
                ) : (
                  /* Inline rotated 3D segment distance labels (>= 10m) + Bullseye/Dot anchor node markers in SVG overlay for Route Builder routes */
                  (() => {
                    const anchorNodes = cachedRouteData?.anchorNodes ?? [];
                    const logicalSegments = cachedRouteData?.logicalSegments ?? [];

                    return (
                      <>
                        {logicalSegments
                          .filter(
                            (seg) =>
                              seg.shouldRenderLabel &&
                              seg.distance3DMeters >= MIN_SEGMENT_LABEL_DISTANCE_METERS
                          )
                          .map((seg) => {
                            const p1 = projectEastingNorthingLatLng(
                              seg.midStartVertex.easting,
                              seg.midStartVertex.northing,
                              seg.midStartVertex.lat,
                              seg.midStartVertex.lon
                            );
                            const p2 = projectEastingNorthingLatLng(
                              seg.midEndVertex.easting,
                              seg.midEndVertex.northing,
                              seg.midEndVertex.lat,
                              seg.midEndVertex.lon
                            );
                            const legLabel = formatGaiaSegmentDistanceLabel(
                              seg.distance3DMeters,
                              activeUnits
                            );
                            const angleDeg = computeReadableSegmentLabelAngleDeg(
                              p1.x,
                              p1.y,
                              p2.x,
                              p2.y
                            );
                            const midX = (p1.x + p2.x) / 2;
                            const midY = (p1.y + p2.y) / 2;
                            return (
                              <text
                                key={`saved-route-label-${route.id}-${seg.logicalIndex}`}
                                data-testid={`saved-route-${route.id}-segment-distance-label-${seg.logicalIndex}`}
                                x={midX}
                                y={midY}
                                dy={-5}
                                textAnchor="middle"
                                transform={`rotate(${angleDeg} ${midX} ${midY})`}
                                fill="#0f172a"
                                stroke="#ffffff"
                                strokeWidth={3.5}
                                paintOrder="stroke"
                                fontSize={11}
                                fontWeight="700"
                                style={{
                                  pointerEvents: 'none',
                                  textShadow: '0 0 4px #ffffff, 0 0 6px #ffffff',
                                }}
                              >
                                {legLabel}
                              </text>
                            );
                          })}
                        {anchorNodes.map((node) => {
                          const p1 = projectEastingNorthingLatLng(
                            node.vertex.easting,
                            node.vertex.northing,
                            node.vertex.lat,
                            node.vertex.lon
                          );
                          return (
                            <g key={`saved-route-node-${route.id}-${node.anchorIndex}`}>
                              {node.isEndpoint ? (
                                <g
                                  data-testid={`saved-route-${route.id}-node-bullseye-${node.anchorIndex}`}
                                  style={{ pointerEvents: 'none' }}
                                >
                                  <circle
                                    cx={p1.x}
                                    cy={p1.y}
                                    r={6}
                                    fill="#ffffff"
                                    stroke="#0f172a"
                                    strokeWidth={2}
                                  />
                                  <circle cx={p1.x} cy={p1.y} r={2.8} fill="#16a34a" />
                                </g>
                              ) : (
                                <circle
                                  data-testid={`saved-route-${route.id}-node-dot-${node.anchorIndex}`}
                                  cx={p1.x}
                                  cy={p1.y}
                                  r={4}
                                  fill="#22c55e"
                                  stroke="#ffffff"
                                  strokeWidth={1.6}
                                  style={{ pointerEvents: 'none' }}
                                />
                              )}
                            </g>
                          );
                        })}
                      </>
                    );
                  })()
                )}
                <polyline
                  data-testid={`spatial-polyline-hit-${route.id}`}
                  data-feature-id={route.id}
                  data-feature-kind="route"
                  data-size={routeWeight}
                  data-weight={routeWeight}
                  data-hit-weight="18"
                  data-map-surface="true"
                  points={ptsStr}
                  fill="none"
                  stroke="rgba(0,0,0,0.001)"
                  strokeWidth={Math.max(18, routeWeight + 14)}
                  opacity={0}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onClick={(ev) => {
                    const L = (
                      globalThis as unknown as {
                        L?: { DomEvent?: { stopPropagation: (e: Event) => void } };
                      }
                    ).L;
                    L?.DomEvent?.stopPropagation(ev.nativeEvent);
                    ev.nativeEvent?.stopPropagation?.();
                    ev.stopPropagation();
                    if (activeTool === 'pan' && !isPanning) {
                      setContextMenu(null);
                      setLongPressPin(null);
                      onSelectWaypoint?.(null);
                      onSelectArea?.(null);
                      onSelectTrack?.(route.id);
                      onSelectVectorObject?.({
                        kind: 'route',
                        id: route.id,
                        name: route.name,
                        distanceMeters: 0,
                        distanceScreenPx: 0,
                      });
                    }
                  }}
                  onContextMenu={(ev) =>
                    handleFeatureContextMenu(ev, { kind: 'route', data: route })
                  }
                />
              </g>
            );
          })}

        {/* Active Draft Route Gaia-Style Dashed Segments, Bullseye/Dot Nodes & Inline 3D Segment Distance Labels inside .leaflet-overlay-pane */}
        {activeTool === 'draw_route' &&
          draftRoutePoints.length > 0 &&
          (() => {
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );
            const zone = calibration.zone || 49;
            const isSouth = (calibration.hemisphere || 'S') !== 'N';
            const projectSegPt = (
              easting: number,
              northing: number,
              lat?: number,
              lng?: number
            ) => {
              if (useOnlineCameraProjection && onlineCamera) {
                if (
                  typeof lat === 'number' &&
                  Number.isFinite(lat) &&
                  typeof lng === 'number' &&
                  Number.isFinite(lng)
                ) {
                  return onlineCameraLatLonToScreen(lat, lng, onlineCamera, cw, ch);
                }
                const geo = utmToLatLon(easting, northing, zone, isSouth, currentDatum);
                return onlineCameraLatLonToScreen(geo.lat, geo.lon, onlineCamera, cw, ch);
              }
              const [px, py] = utmToPixel(easting, northing, calibration);
              return mapToScreen(px, py);
            };
            const hasSlopeSegs = Boolean(
              draftRouteSlopeSegments &&
                draftRouteSlopeSegments.length > 0 &&
                draftRouteSlopeSummary?.hasElevationData
            );
            const ratio3D =
              draftRouteSlopeSummary?.totalDistance3DMeters &&
              draftRouteSlopeSummary?.totalDistance2DMeters &&
              draftRouteSlopeSummary.totalDistance2DMeters > 0
                ? draftRouteSlopeSummary.totalDistance3DMeters /
                  draftRouteSlopeSummary.totalDistance2DMeters
                : 1;

            const { anchorNodes, logicalSegments } = computeLogicalRouteAnchorSegments(
              draftRoutePoints,
              ratio3D
            );

            return (
              <g
                data-testid="draft-route-slope-group"
                data-slope-colored={hasSlopeSegs ? 'true' : 'false'}
                data-segment-count={String(draftRouteSlopeSegments?.length ?? 0)}
              >
                {hasSlopeSegs
                  ? draftRouteSlopeSegments!.map((seg) => {
                      const p1 = projectSegPt(
                        seg.startEasting,
                        seg.startNorthing,
                        seg.startLat,
                        seg.startLng
                      );
                      const p2 = projectSegPt(
                        seg.endEasting,
                        seg.endNorthing,
                        seg.endLat,
                        seg.endLng
                      );
                      return (
                        <line
                          key={`draft-slope-${seg.index}`}
                          data-testid={`draft-route-slope-segment-${seg.index}`}
                          data-slope-severity={seg.severity}
                          data-slope-color={seg.colorHex}
                          data-is-fallback={seg.isFallback ? 'true' : 'false'}
                          data-routing-mode={seg.routingMode || 'trail'}
                          data-slope-angle={
                            seg.slopeAngleDeg !== null ? String(seg.slopeAngleDeg) : 'null'
                          }
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={seg.colorHex || '#22c55e'}
                          strokeWidth={3.4}
                          strokeDasharray={seg.isFallback ? '10 6' : undefined}
                          strokeLinecap="round"
                          style={{ pointerEvents: 'none' }}
                        />
                      );
                    })
                  : draftRoutePoints.slice(0, -1).map((pt, idx) => {
                      const next = draftRoutePoints[idx + 1];
                      const p1 = projectSegPt(pt.easting, pt.northing, pt.lat, pt.lon);
                      const p2 = projectSegPt(
                        next.easting,
                        next.northing,
                        next.lat,
                        next.lon
                      );
                      const isFallbackSeg = Boolean(next.isFallback);
                      return (
                        <line
                          key={`draft-fallback-seg-${idx}`}
                          data-testid={`draft-route-fallback-segment-${idx}`}
                          data-is-fallback={isFallbackSeg ? 'true' : 'false'}
                          data-routing-mode={next.routingMode || 'trail'}
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke="#22c55e"
                          strokeWidth={3.4}
                          strokeDasharray={isFallbackSeg ? '10 6' : undefined}
                          strokeLinecap="round"
                          style={{ pointerEvents: 'none' }}
                        />
                      );
                    })}

                {/* Inline Rotated 3D Segment Distance Labels (1 per logical user segment >= 10m) */}
                {logicalSegments
                  .filter(
                    (seg) =>
                      seg.shouldRenderLabel &&
                      seg.distance3DMeters >= MIN_SEGMENT_LABEL_DISTANCE_METERS
                  )
                  .map((seg) => {
                  const p1 = projectSegPt(
                    seg.midStartVertex.easting,
                    seg.midStartVertex.northing,
                    seg.midStartVertex.lat,
                    seg.midStartVertex.lon
                  );
                  const p2 = projectSegPt(
                    seg.midEndVertex.easting,
                    seg.midEndVertex.northing,
                    seg.midEndVertex.lat,
                    seg.midEndVertex.lon
                  );
                  const legLabel = formatGaiaSegmentDistanceLabel(seg.distance3DMeters, activeUnits);
                  const angleDeg = computeReadableSegmentLabelAngleDeg(p1.x, p1.y, p2.x, p2.y);
                  const midX = (p1.x + p2.x) / 2;
                  const midY = (p1.y + p2.y) / 2;

                  return (
                    <text
                      key={`draft-logical-label-${seg.logicalIndex}`}
                      data-testid={`draft-route-segment-distance-label-${seg.logicalIndex}`}
                      data-distance-label={legLabel}
                      data-is-fallback={seg.isFallback ? 'true' : 'false'}
                      x={midX}
                      y={midY}
                      dy={-5}
                      textAnchor="middle"
                      transform={`rotate(${angleDeg} ${midX} ${midY})`}
                      fill="#0f172a"
                      stroke="#ffffff"
                      strokeWidth={3.5}
                      paintOrder="stroke"
                      fontSize={11}
                      fontWeight="700"
                      style={{
                        pointerEvents: 'none',
                        textShadow: '0 0 4px #ffffff, 0 0 6px #ffffff',
                      }}
                    >
                      {legLabel}
                    </text>
                  );
                })}

                {/* Bullseye Start/End & Solid Dot Intermediate Anchor Node Markers */}
                {anchorNodes.map((node) => {
                  const p1 = projectSegPt(
                    node.vertex.easting,
                    node.vertex.northing,
                    node.vertex.lat,
                    node.vertex.lon
                  );
                  return (
                    <g key={`draft-anchor-node-${node.anchorIndex}`}>
                      {node.isEndpoint ? (
                        <g
                          data-testid={`draft-route-node-bullseye-${node.anchorIndex}`}
                          style={{ pointerEvents: 'none' }}
                        >
                          <circle
                            cx={p1.x}
                            cy={p1.y}
                            r={6.2}
                            fill="#ffffff"
                            stroke="#0f172a"
                            strokeWidth={2}
                          />
                          <circle cx={p1.x} cy={p1.y} r={2.8} fill="#16a34a" />
                        </g>
                      ) : (
                        <circle
                          data-testid={`draft-route-node-dot-${node.anchorIndex}`}
                          cx={p1.x}
                          cy={p1.y}
                          r={4.2}
                          fill="#22c55e"
                          stroke="#ffffff"
                          strokeWidth={1.6}
                          style={{ pointerEvents: 'none' }}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })()}

        {/* Imperative 60fps Dashed Rubber-Band Preview Lines to Red Center Crosshair (Mobile/APK Route & Area Plotting) */}
        <line
          ref={routeRubberBandSvgRef}
          data-testid="crosshair-route-rubber-band-line"
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="#38bdf8"
          strokeWidth={2.5}
          strokeDasharray="6 4"
          strokeLinecap="round"
          style={{ display: 'none', pointerEvents: 'none' }}
        />
        <line
          ref={areaRubberBandSvgRef}
          data-testid="crosshair-area-rubber-band-line"
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="#FFA500"
          strokeWidth={2.5}
          strokeDasharray="6 4"
          strokeLinecap="round"
          style={{ display: 'none', pointerEvents: 'none' }}
        />
        <line
          ref={areaClosingGuideSvgRef}
          data-testid="crosshair-area-closing-guide-line"
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="#fbbf24"
          strokeOpacity={0.65}
          strokeWidth={1.8}
          strokeDasharray="4 5"
          strokeLinecap="round"
          style={{ display: 'none', pointerEvents: 'none' }}
        />

        {/* Markers / Waypoints single-tap (1x click) & contextmenu listeners + visual selection highlight */}
        {Boolean(layers.showWaypoints) &&
          (waypoints || []).map((wp) => {
            if (wp.visible === false) return null;
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const zone = calibration.zone || 49;
            const isSouth = (calibration.hemisphere || 'S') !== 'N';
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );
            let sx = 0;
            let sy = 0;
            if (useOnlineCameraProjection && onlineCamera) {
              const ll = utmToLatLon(wp.utmEasting, wp.utmNorthing, zone, isSouth, currentDatum);
              const scr = onlineCameraLatLonToScreen(ll.lat, ll.lon, onlineCamera, cw, ch);
              sx = scr.x;
              sy = scr.y;
            } else {
              const [px, py] = utmToPixel(wp.utmEasting, wp.utmNorthing, calibration);
              const scr = mapToScreen(px, py);
              sx = scr.x;
              sy = scr.y;
            }
            const wpSpec = resolveWaypointSizeSpec(wp);
            const isSelectedWp = Boolean(selectedWaypointId && wp.id === selectedWaypointId);
            const hitCy = useOnlineCameraProjection ? sy : sy - 10 * wpSpec.scaleFactor;
            return (
              <g key={`ctx-marker-${wp.id}`}>
                {isSelectedWp && (
                  <>
                    <circle
                      data-testid={`selected-waypoint-highlight-halo-${wp.id}`}
                      cx={sx}
                      cy={hitCy}
                      r={Math.max(14, Math.round(15 * wpSpec.scaleFactor))}
                      fill="rgba(56, 189, 248, 0.22)"
                      stroke="#38bdf8"
                      strokeWidth={3}
                      style={{ pointerEvents: 'none' }}
                    />
                    <circle
                      data-testid={`selected-waypoint-highlight-ring-${wp.id}`}
                      cx={sx}
                      cy={hitCy}
                      r={Math.max(10, Math.round(11 * wpSpec.scaleFactor))}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={2.5}
                      style={{ pointerEvents: 'none' }}
                    />
                  </>
                )}
                <circle
                  data-testid={`spatial-marker-hit-${wp.id}`}
                  data-feature-id={wp.id}
                  data-feature-kind="waypoint"
                  data-selected={isSelectedWp ? 'true' : 'false'}
                  data-size={wpSpec.sizePx}
                  data-icon-size={`${wpSpec.iconSize[0]}x${wpSpec.iconSize[1]}`}
                  data-radius={wpSpec.radius}
                  data-map-surface="true"
                  cx={sx}
                  cy={hitCy}
                  r={Math.max(16, Math.round(18 * wpSpec.scaleFactor))}
                  fill="rgba(0,0,0,0.001)"
                  style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                  onClick={(ev) => {
                    const L = (
                      globalThis as unknown as {
                        L?: { DomEvent?: { stopPropagation: (e: Event) => void } };
                      }
                    ).L;
                    L?.DomEvent?.stopPropagation(ev.nativeEvent);
                    ev.nativeEvent?.stopPropagation?.();
                    ev.stopPropagation();
                    if (activeTool === 'pan' && !isPanning) {
                      setContextMenu(null);
                      setLongPressPin(null);
                      onSelectTrack?.(null);
                      onSelectArea?.(null);
                      onSelectVectorObject?.(null);
                      onSelectWaypoint?.(wp.id);
                    }
                  }}
                  onContextMenu={(ev) =>
                    handleFeatureContextMenu(ev, { kind: 'waypoint', data: wp })
                  }
                />
              </g>
            );
          })}

        {/* Imported raw KML / GPX Features contextmenu & single-tap point listeners */}
        {kmlFeatures.map((kf) => {
            if (!shouldRenderKmlFeatureForLayers(kf, layers)) return null;
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const zone = calibration.zone || 49;
            const isSouth = (calibration.hemisphere || 'S') !== 'N';
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );
            const screenPts = kf.coordinates.map(([lon, lat]) => {
              if (useOnlineCameraProjection && onlineCamera) {
                return onlineCameraLatLonToScreen(lat, lon, onlineCamera, cw, ch);
              }
              const [e, n] = latLonToUtm(lat, lon, zone, isSouth);
              const [px, py] = utmToPixel(e, n, calibration);
              return mapToScreen(px, py);
            });
            if (kf.type === 'Point' && screenPts[0]) {
              const isSelectedKmlWp = Boolean(selectedWaypointId && kf.id === selectedWaypointId);
              return (
                <g key={`ctx-kml-pt-${kf.id}`}>
                  {isSelectedKmlWp && (
                    <>
                      <circle
                        data-testid={`selected-waypoint-highlight-halo-${kf.id}`}
                        cx={screenPts[0].x}
                        cy={screenPts[0].y}
                        r={15}
                        fill="rgba(56, 189, 248, 0.22)"
                        stroke="#38bdf8"
                        strokeWidth={3}
                        style={{ pointerEvents: 'none' }}
                      />
                      <circle
                        data-testid={`selected-waypoint-highlight-ring-${kf.id}`}
                        cx={screenPts[0].x}
                        cy={screenPts[0].y}
                        r={11}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={2.5}
                        style={{ pointerEvents: 'none' }}
                      />
                    </>
                  )}
                  <circle
                    data-testid={`spatial-kml-hit-${kf.id}`}
                    data-feature-id={kf.id}
                    data-feature-kind="kml"
                    data-selected={isSelectedKmlWp ? 'true' : 'false'}
                    data-map-surface="true"
                    cx={screenPts[0].x}
                    cy={screenPts[0].y}
                    r={18}
                    fill="rgba(0,0,0,0.001)"
                    style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                    onClick={(ev) => {
                      const L = (
                        globalThis as unknown as {
                          L?: { DomEvent?: { stopPropagation: (e: Event) => void } };
                        }
                      ).L;
                      L?.DomEvent?.stopPropagation(ev.nativeEvent);
                      ev.nativeEvent?.stopPropagation?.();
                      ev.stopPropagation();
                      if (activeTool === 'pan' && !isPanning && Boolean(layers.showWaypoints)) {
                        setContextMenu(null);
                        setLongPressPin(null);
                        onSelectTrack?.(null);
                        onSelectArea?.(null);
                        onSelectVectorObject?.(null);
                        onSelectWaypoint?.(kf.id);
                      }
                    }}
                    onContextMenu={(ev) =>
                      handleFeatureContextMenu(ev, { kind: 'kml', data: kf })
                    }
                  />
                </g>
              );
            }
            if (screenPts.length >= 2) {
              const ptsStr = screenPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
              const isKmlPolySelected = Boolean(
                kf.type === 'Polygon' && selectedAreaId && selectedAreaId === kf.id
              );
              const isOtherKmlPolyDimmed = Boolean(
                kf.type === 'Polygon' && selectedAreaId && selectedAreaId !== kf.id
              );
              return kf.type === 'Polygon' ? (
                <g key={`ctx-kml-poly-${kf.id}`}>
                  {isKmlPolySelected && (
                    <>
                      <polygon
                        data-testid={`selected-area-highlight-border-${kf.id}`}
                        points={ptsStr}
                        fill={kf.fillColor || kf.color || '#10b981'}
                        fillOpacity={0.35}
                        stroke="#38bdf8"
                        strokeWidth={5}
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                      <polygon
                        data-testid={`selected-area-highlight-casing-${kf.id}`}
                        points={ptsStr}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={3.5}
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                    </>
                  )}
                  <polygon
                    data-testid={`spatial-kml-hit-${kf.id}`}
                    data-feature-id={kf.id}
                    data-feature-kind="kml"
                    data-selected={isKmlPolySelected ? 'true' : 'false'}
                    data-unselected-dimmed={isOtherKmlPolyDimmed ? 'true' : 'false'}
                    data-stroke-opacity={isOtherKmlPolyDimmed ? '0.4' : '1'}
                    data-fill-opacity={
                      isKmlPolySelected ? '0.35' : isOtherKmlPolyDimmed ? '0.1' : '0.35'
                    }
                    data-map-surface="true"
                    points={ptsStr}
                    fill="rgba(0,0,0,0.001)"
                    stroke="rgba(0,0,0,0.001)"
                    strokeWidth={12}
                    style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                    onClick={(ev) => {
                      const L = (
                        globalThis as unknown as {
                          L?: { DomEvent?: { stopPropagation: (e: Event) => void } };
                        }
                      ).L;
                      L?.DomEvent?.stopPropagation(ev.nativeEvent);
                      ev.nativeEvent?.stopPropagation?.();
                      ev.stopPropagation();
                      if (activeTool === 'pan' && !isPanning) {
                        setContextMenu(null);
                        setLongPressPin(null);
                        onSelectWaypoint?.(null);
                        onSelectTrack?.(null);
                        onSelectArea?.(kf.id);
                      }
                    }}
                    onContextMenu={(ev) =>
                      handleFeatureContextMenu(ev, { kind: 'kml', data: kf })
                    }
                  />
                </g>
              ) : (
                <polyline
                  key={`ctx-kml-line-${kf.id}`}
                  data-testid={`spatial-kml-hit-${kf.id}`}
                  data-feature-id={kf.id}
                  data-feature-kind="kml"
                  data-map-surface="true"
                  points={ptsStr}
                  fill="none"
                  stroke="rgba(0,0,0,0.001)"
                  strokeWidth={18}
                  style={{ pointerEvents: 'stroke' }}
                  onContextMenu={(ev) =>
                    handleFeatureContextMenu(ev, { kind: 'kml', data: kf })
                  }
                />
              );
            }
            return null;
          })}

        {/* Live Active Tracklog L.polyline inside .leaflet-overlay-pane */}
        {layers.showGpxLayer !== false &&
          activeTracklogPoints &&
          activeTracklogPoints.length >= 1 &&
          (() => {
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );
            const screenPts = activeTracklogPoints.map((pt) => {
              if (useOnlineCameraProjection && onlineCamera) {
                return onlineCameraLatLonToScreen(pt.lat, pt.lng, onlineCamera, cw, ch);
              }
              const [e, n] =
                pt.utmEasting && pt.utmNorthing
                  ? [pt.utmEasting, pt.utmNorthing]
                  : latLonToUtm(
                      pt.lat,
                      pt.lng,
                      calibration.zone || 49,
                      (calibration.hemisphere || 'S') !== 'N',
                      currentDatum
                    );
              const [px, py] = utmToPixel(e, n, calibration);
              return mapToScreen(px, py);
            });
            const ptsStr = screenPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            return (
              <g data-testid="tracklog-live-polyline-group">
                {screenPts.length >= 2 && (
                  <>
                    <polyline
                      points={ptsStr}
                      fill="none"
                      stroke="rgba(255,255,255,0.9)"
                      strokeWidth={TRACKLOG_POLYLINE_WEIGHT + 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ pointerEvents: 'none' }}
                    />
                    <polyline
                      data-testid="tracklog-live-polyline"
                      data-layer-type="L.polyline"
                      data-points-count={String(activeTracklogPoints.length)}
                      points={ptsStr}
                      fill="none"
                      stroke={TRACKLOG_GAIA_SOLID_RED_HEX}
                      strokeWidth={TRACKLOG_POLYLINE_WEIGHT}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="leaflet-interactive"
                      style={{ pointerEvents: 'none' }}
                    />
                  </>
                )}
                {screenPts[0] && (
                  <circle
                    data-testid="tracklog-start-node"
                    cx={screenPts[0].x}
                    cy={screenPts[0].y}
                    r={4.5}
                    fill="#22c55e"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                {screenPts[screenPts.length - 1] && (
                  <circle
                    data-testid="tracklog-head-node"
                    cx={screenPts[screenPts.length - 1].x}
                    cy={screenPts[screenPts.length - 1].y}
                    r={5}
                    fill={TRACKLOG_GAIA_SOLID_RED_HEX}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                    style={{ pointerEvents: 'none' }}
                  />
                )}
              </g>
            );
          })()}

        {/* Active Navigate To Dashed Bearing Line inside .leaflet-overlay-pane */}
        {navTarget &&
          Number.isFinite(navTarget.lat) &&
          Number.isFinite(navTarget.lng) &&
          (() => {
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const zone = calibration.zone || 49;
            const isSouth = (calibration.hemisphere || 'S') !== 'N';
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );

            let origScreen = { x: cw / 2, y: ch / 2 };
            let destScreen = { x: cw / 2, y: ch / 2 };
            const origLat =
              isGpsActive && gpsLocation && Number.isFinite(gpsLocation.latitude)
                ? gpsLocation.latitude
                : onlineCamera?.centerLat ?? -7.761;
            const origLon =
              isGpsActive && gpsLocation && Number.isFinite(gpsLocation.longitude)
                ? gpsLocation.longitude
                : onlineCamera?.centerLon ?? 112.585;

            if (useOnlineCameraProjection && onlineCamera) {
              origScreen = onlineCameraLatLonToScreen(origLat, origLon, onlineCamera, cw, ch);
              destScreen = onlineCameraLatLonToScreen(
                navTarget.lat,
                navTarget.lng,
                onlineCamera,
                cw,
                ch
              );
            } else {
              if (isGpsActive && gpsLocation && Number.isFinite(gpsLocation.latitude)) {
                const [origE, origN] = latLonToUtm(
                  gpsLocation.latitude,
                  gpsLocation.longitude,
                  zone,
                  isSouth,
                  currentDatum
                );
                const [oPx, oPy] = utmToPixel(origE, origN, calibration);
                origScreen = mapToScreen(oPx, oPy);
              }
              const [destE, destN] =
                navTarget.utmEasting && navTarget.utmNorthing
                  ? [navTarget.utmEasting, navTarget.utmNorthing]
                  : latLonToUtm(navTarget.lat, navTarget.lng, zone, isSouth, currentDatum);
              const [dPx, dPy] = utmToPixel(destE, destN, calibration);
              destScreen = mapToScreen(dPx, dPy);
            }

            const projectLatLngToScreen = (lat: number, lng: number) => {
              if (useOnlineCameraProjection && onlineCamera) {
                return onlineCameraLatLonToScreen(lat, lng, onlineCamera, cw, ch);
              }
              const [e, n] = latLonToUtm(lat, lng, zone, isSouth, currentDatum);
              const [px, py] = utmToPixel(e, n, calibration);
              return mapToScreen(px, py);
            };

            const isSafePathOverlay =
              navPathMode === 'safe_path' &&
              Boolean(navSafePathResult?.success && navSafePathResult.segments.length > 0);
            const isSnappedNavOverlay =
              (navRoutingMode === 'trail' || navRoutingMode === 'road') &&
              !navRoutedIsFallback &&
              Array.isArray(navRoutedPoints) &&
              navRoutedPoints.length >= 2;

            const activeOverlaySegments = isSafePathOverlay
              ? navSafePathResult!.segments
              : isSnappedNavOverlay &&
                Array.isArray(navRoutedSlopeSegments) &&
                navRoutedSlopeSegments.length > 0
              ? navRoutedSlopeSegments
              : navSlopeAnalysis &&
                navSlopeAnalysis.hasElevationData &&
                navSlopeAnalysis.segments.length > 0
              ? navSlopeAnalysis.segments
              : null;

            const hasColorCodedSegments = Boolean(
              activeOverlaySegments && activeOverlaySegments.length > 0
            );
            const overlayStrokeDasharray = isSnappedNavOverlay ? undefined : '10 6';
            const snappedNavPolyPointsStr = isSnappedNavOverlay
              ? navRoutedPoints
                  .map((pt) => {
                    const s = projectLatLngToScreen(pt.lat, pt.lng);
                    return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
                  })
                  .join(' ')
              : '';

            return (
              <g
                data-testid="navigate-to-bearing-group"
                data-path-mode={navPathMode}
                data-nav-routing-mode={navRoutingMode}
                data-is-fallback={navRoutedIsFallback ? 'true' : 'false'}
                data-slope-colored={hasColorCodedSegments ? 'true' : 'false'}
                data-segment-count={String(activeOverlaySegments?.length ?? 0)}
              >
                {!isSafePathOverlay && !isSnappedNavOverlay && (
                  <line
                    x1={origScreen.x}
                    y1={origScreen.y}
                    x2={destScreen.x}
                    y2={destScreen.y}
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth={4.5}
                    strokeDasharray="10 6"
                    strokeLinecap="round"
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                <line
                  data-testid="navigate-to-bearing-line"
                  data-target-id={navTarget.id}
                  data-target-name={navTarget.name}
                  data-target-lat={String(navTarget.lat)}
                  data-target-lng={String(navTarget.lng)}
                  data-path-mode={navPathMode}
                  data-nav-routing-mode={navRoutingMode}
                  data-slope-mode={hasColorCodedSegments ? 'color_coded' : 'fallback_dashed'}
                  x1={origScreen.x}
                  y1={origScreen.y}
                  x2={destScreen.x}
                  y2={destScreen.y}
                  stroke="#22c55e"
                  strokeWidth={hasColorCodedSegments || isSnappedNavOverlay ? 1.5 : 3.2}
                  strokeOpacity={
                    isSafePathOverlay || isSnappedNavOverlay
                      ? 0.2
                      : hasColorCodedSegments
                      ? 0.35
                      : 1
                  }
                  strokeDasharray="10 6"
                  strokeLinecap="round"
                  className="leaflet-interactive"
                  style={{ pointerEvents: 'none' }}
                />
                {isSnappedNavOverlay && !hasColorCodedSegments && snappedNavPolyPointsStr && (
                  <polyline
                    data-testid="navigate-to-snapped-polyline"
                    points={snappedNavPolyPointsStr}
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                {hasColorCodedSegments &&
                  activeOverlaySegments!.map((seg) => {
                    const p1 = projectLatLngToScreen(seg.startLat, seg.startLng);
                    const p2 = projectLatLngToScreen(seg.endLat, seg.endLng);
                    return (
                      <g key={`slope-seg-${seg.index}`}>
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke="rgba(15, 23, 42, 0.9)"
                          strokeWidth={5.2}
                          strokeDasharray={overlayStrokeDasharray}
                          strokeLinecap="round"
                          style={{ pointerEvents: 'none' }}
                        />
                        <line
                          data-testid={`navigate-to-slope-segment-${seg.index}`}
                          data-slope-severity={seg.severity}
                          data-slope-angle={
                            seg.slopeAngleDeg !== null ? String(seg.slopeAngleDeg) : 'null'
                          }
                          data-slope-color={seg.colorHex}
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={seg.colorHex || '#22c55e'}
                          strokeWidth={3.4}
                          strokeDasharray={overlayStrokeDasharray}
                          strokeLinecap="round"
                          className="leaflet-interactive"
                          style={{ pointerEvents: 'none' }}
                        />
                      </g>
                    );
                  })}

                {/* Inline Rotated 3D Segment Distance Label & Bullseye Start/End Node Markers on Navigate To */}
                {(() => {
                  const navDistMeters =
                    (isSafePathOverlay
                      ? navSafePathResult?.totalPathDistanceMeters
                      : navSlopeAnalysis?.totalDistanceMeters) ||
                    calculateLeafletDistance(
                      { lat: origLat, lon: origLon },
                      { lat: navTarget.lat, lon: navTarget.lng }
                    );
                  const navLabel = formatGaiaSegmentDistanceLabel(navDistMeters, activeUnits);
                  const midX = (origScreen.x + destScreen.x) / 2;
                  const midY = (origScreen.y + destScreen.y) / 2;
                  const angleDeg = computeReadableSegmentLabelAngleDeg(
                    origScreen.x,
                    origScreen.y,
                    destScreen.x,
                    destScreen.y
                  );
                  return (
                    <g data-testid="navigate-to-inline-label-and-nodes">
                      <text
                        data-testid="navigate-to-segment-distance-label"
                        data-distance-label={navLabel}
                        x={midX}
                        y={midY}
                        dy={-6}
                        textAnchor="middle"
                        transform={`rotate(${angleDeg} ${midX} ${midY})`}
                        fill="#0f172a"
                        stroke="#ffffff"
                        strokeWidth={3.5}
                        paintOrder="stroke"
                        fontSize={11}
                        fontWeight="700"
                        style={{
                          pointerEvents: 'none',
                          textShadow: '0 0 4px #ffffff, 0 0 6px #ffffff',
                        }}
                      >
                        {navLabel}
                      </text>
                      <g
                        data-testid="navigate-to-origin-bullseye"
                        style={{ pointerEvents: 'none' }}
                      >
                        <circle
                          cx={origScreen.x}
                          cy={origScreen.y}
                          r={6.2}
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth={2}
                        />
                        <circle cx={origScreen.x} cy={origScreen.y} r={2.8} fill="#16a34a" />
                      </g>
                      <g
                        data-testid="navigate-to-target-bullseye"
                        style={{ pointerEvents: 'none' }}
                      >
                        <circle
                          cx={destScreen.x}
                          cy={destScreen.y}
                          r={6.5}
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth={2}
                        />
                        <circle cx={destScreen.x} cy={destScreen.y} r={3} fill="#16a34a" />
                      </g>
                    </g>
                  );
                })()}

                {/* Waypoint Dots at Major Turn Points along Suggested Safe Path */}
                {isSafePathOverlay &&
                  navSafePathResult!.turnPoints.map((tp) => {
                    if (tp.isFinalTarget) return null;
                    const ptScreen = projectLatLngToScreen(tp.lat, tp.lng);
                    const isNextActiveTurn =
                      (navTurnGuidance?.activeTurnIndex ?? 0) === tp.index;
                    return (
                      <g
                        key={`safe-path-turn-${tp.index}`}
                        data-testid={`navigate-to-safe-path-turn-dot-${tp.index}`}
                        data-active-turn={isNextActiveTurn ? 'true' : 'false'}
                      >
                        <circle
                          cx={ptScreen.x}
                          cy={ptScreen.y}
                          r={isNextActiveTurn ? 6 : 4.2}
                          fill={isNextActiveTurn ? '#22c55e' : '#f8fafc'}
                          stroke="#0f172a"
                          strokeWidth={2}
                          style={{ pointerEvents: 'none' }}
                        />
                      </g>
                    );
                  })}
              </g>
            );
          })()}

        {/* Interactive Elevation Profile Scrubbing Live Highlight Dot */}
        {elevationScrubPoint &&
          Number.isFinite(elevationScrubPoint.lat) &&
          Number.isFinite(elevationScrubPoint.lng) &&
          (() => {
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const zone = calibration.zone || 49;
            const isSouth = (calibration.hemisphere || 'S') !== 'N';
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );

            let ptScreen = { x: cw / 2, y: ch / 2 };
            if (useOnlineCameraProjection && onlineCamera) {
              ptScreen = onlineCameraLatLonToScreen(
                elevationScrubPoint.lat,
                elevationScrubPoint.lng,
                onlineCamera,
                cw,
                ch
              );
            } else {
              const [eVal, nVal] = latLonToUtm(
                elevationScrubPoint.lat,
                elevationScrubPoint.lng,
                zone,
                isSouth,
                currentDatum
              );
              const [px, py] = utmToPixel(eVal, nVal, calibration);
              ptScreen = {
                x: mapTransform.x + px * mapTransform.scale,
                y: mapTransform.y + py * mapTransform.scale,
              };
            }

            return (
              <g
                data-testid="elevation-scrub-map-dot"
                data-lat={String(elevationScrubPoint.lat)}
                data-lng={String(elevationScrubPoint.lng)}
                style={{ pointerEvents: 'none' }}
              >
                <circle
                  cx={ptScreen.x}
                  cy={ptScreen.y}
                  r={12}
                  fill={elevationScrubPoint.colorHex || '#22c55e'}
                  fillOpacity={0.28}
                />
                <circle
                  cx={ptScreen.x}
                  cy={ptScreen.y}
                  r={6.5}
                  fill={elevationScrubPoint.colorHex || '#22c55e'}
                  stroke="#ffffff"
                  strokeWidth={2.5}
                />
              </g>
            );
          })()}
      </svg>

      {/* Active Navigate To Target Beacon Marker inside .leaflet-map-pane */}
      {navTarget &&
        Number.isFinite(navTarget.lat) &&
        Number.isFinite(navTarget.lng) &&
        (() => {
          const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
          const ch = containerRef.current?.clientHeight || containerSize.height || 720;
          const zone = calibration.zone || 49;
          const isSouth = (calibration.hemisphere || 'S') !== 'N';
          const hasRasterOverlayNow = Boolean(
            activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
          );
          const useOnlineCameraProjection = Boolean(
            isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
          );

          let destScreen = { x: cw / 2, y: ch / 2 };
          if (useOnlineCameraProjection && onlineCamera) {
            destScreen = onlineCameraLatLonToScreen(
              navTarget.lat,
              navTarget.lng,
              onlineCamera,
              cw,
              ch
            );
          } else {
            const [destE, destN] =
              navTarget.utmEasting && navTarget.utmNorthing
                ? [navTarget.utmEasting, navTarget.utmNorthing]
                : latLonToUtm(navTarget.lat, navTarget.lng, zone, isSouth, currentDatum);
            const [dPx, dPy] = utmToPixel(destE, destN, calibration);
            destScreen = mapToScreen(dPx, dPy);
          }

          return (
            <div
              data-testid="navigate-to-target-marker"
              data-target-id={navTarget.id}
              data-target-name={navTarget.name}
              data-lat={String(navTarget.lat)}
              data-lng={String(navTarget.lng)}
              style={{
                left: `${destScreen.x + headingUpTransformSpec.padX}px`,
                top: `${destScreen.y + headingUpTransformSpec.padY}px`,
                zIndex: 36,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none flex flex-col items-center"
            >
              <div className="relative flex items-center justify-center w-8 h-8">
                <span className="absolute inset-0 rounded-full bg-cyan-400/35 border-2 border-cyan-300 animate-ping" />
                <span className="relative w-4 h-4 rounded-full bg-cyan-500 border-2 border-white shadow-lg flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                </span>
              </div>
              <div className="mt-0.5 px-1.5 py-0.5 rounded bg-cyan-950/95 border border-cyan-400/80 text-cyan-200 text-[10px] font-bold font-mono shadow-md whitespace-nowrap">
                🎯 {navTarget.name}
              </div>
            </div>
          );
        })()}

      {/* Temporary Long-Press Pin (600ms Touch & Hold) inside .leaflet-map-pane */}
      {longPressPin &&
        (() => {
          try {
            if (
              !isValidGeoLatLng(longPressPin.lat, longPressPin.lon) ||
              !Number.isFinite(longPressPin.easting) ||
              !Number.isFinite(longPressPin.northing)
            ) {
              return null;
            }
            const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
            const ch = containerRef.current?.clientHeight || containerSize.height || 720;
            const hasRasterOverlayNow = Boolean(
              activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
            );
            const useOnlineCameraProjection = Boolean(
              isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
            );

            let pinScreen = { x: longPressPin.screenX, y: longPressPin.screenY };
            if (useOnlineCameraProjection && onlineCamera) {
              pinScreen = onlineCameraLatLonToScreen(
                longPressPin.lat,
                longPressPin.lon,
                onlineCamera,
                cw,
                ch
              );
            } else {
              const [px, py] = utmToPixel(
                longPressPin.easting,
                longPressPin.northing,
                calibration
              );
              pinScreen = mapToScreen(px, py);
            }
            if (!Number.isFinite(pinScreen.x) || !Number.isFinite(pinScreen.y)) {
              return null;
            }

            return (
              <div
                data-testid="long-press-temp-pin"
                data-lat={String(longPressPin.lat)}
                data-lng={String(longPressPin.lon)}
                data-utm-easting={String(Math.round(longPressPin.easting))}
                data-utm-northing={String(Math.round(longPressPin.northing))}
                style={{
                  left: `${pinScreen.x + headingUpTransformSpec.padX}px`,
                  top: `${pinScreen.y + headingUpTransformSpec.padY}px`,
                  zIndex: 38,
                }}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none select-none flex flex-col items-center"
              >
                <div className="relative flex flex-col items-center">
                  <div className="w-7 h-7 rounded-full bg-cyan-500 border-2 border-white shadow-lg flex items-center justify-center text-slate-950">
                    <MapPin className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <div className="w-1 h-2 bg-cyan-400 rounded-b" />
                  <div className="w-3 h-1.5 rounded-full bg-cyan-400/50 animate-pulse" />
                </div>
              </div>
            );
          } catch {
            return null;
          }
        })()}

      {/* Live Session Quick Waypoint L.marker DOM Badges inside .leaflet-map-pane */}
      {Boolean(layers.showWaypoints) &&
        activeTracklogWaypoints &&
        activeTracklogWaypoints.length > 0 &&
        (() => {
          const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
          const ch = containerRef.current?.clientHeight || containerSize.height || 720;
          const hasRasterOverlayNow = Boolean(
            activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
          );
          const useOnlineCameraProjection = Boolean(
            isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
          );
          return activeTracklogWaypoints.map((wp) => {
            let screen = { x: cw / 2, y: ch / 2 };
            if (useOnlineCameraProjection && onlineCamera) {
              screen = onlineCameraLatLonToScreen(wp.lat, wp.lng, onlineCamera, cw, ch);
            } else {
              const [e, n] =
                wp.utmEasting && wp.utmNorthing
                  ? [wp.utmEasting, wp.utmNorthing]
                  : latLonToUtm(
                      wp.lat,
                      wp.lng,
                      calibration.zone || 49,
                      (calibration.hemisphere || 'S') !== 'N',
                      currentDatum
                    );
              const [px, py] = utmToPixel(e, n, calibration);
              screen = mapToScreen(px, py);
            }
            return (
              <div
                key={`live-session-wp-${wp.id}`}
                data-testid="tracklog-quick-waypoint-marker"
                data-wp-id={wp.id}
                data-wp-name={wp.name}
                data-lat={String(wp.lat)}
                data-lng={String(wp.lng)}
                data-layer-type="L.marker"
                style={{
                  left: `${screen.x + headingUpTransformSpec.padX}px`,
                  top: `${screen.y + headingUpTransformSpec.padY}px`,
                  zIndex: 36,
                }}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none select-none flex flex-col items-center"
              >
                {vectorLabels.point && (
                  <div className="px-1.5 py-0.5 rounded bg-orange-600/95 border border-white/80 text-white text-[10px] font-bold font-mono shadow-md whitespace-nowrap mb-0.5">
                    {wp.name}
                  </div>
                )}
                <div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-white shadow" />
              </div>
            );
          });
        })()}

      {/* GPS "Locate Me" Visual Indicator inside .leaflet-map-pane: L.circle Accuracy Radius + Center-Anchored Tactical Crosshair (NO FOV cone) */}
      {gpsLocation && isGpsActive && (() => {
        const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
        const ch = containerRef.current?.clientHeight || containerSize.height || 720;
        const hasRasterOverlayNow = Boolean(
          activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
        );
        const useOnlineCameraProjection = Boolean(
          isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
        );

        let gpsScreen = { x: cw / 2, y: ch / 2 };
        if (useOnlineCameraProjection && onlineCamera) {
          gpsScreen = onlineCameraLatLonToScreen(
            gpsLocation.latitude,
            gpsLocation.longitude,
            onlineCamera,
            cw,
            ch
          );
        } else {
          const [calEasting, calNorthing] = latLonToUtm(
            gpsLocation.latitude,
            gpsLocation.longitude,
            calibration.zone || 49,
            (calibration.hemisphere || 'S') !== 'N',
            currentDatum
          );
          const [px, py] = utmToPixel(calEasting, calNorthing, calibration);
          gpsScreen = mapToScreen(px, py);
        }

        const radiusPx = computeGpsAccuracyRadiusPixels(
          gpsLocation.latitude,
          gpsLocation.accuracy,
          {
            isOnlineTopoMap: useOnlineCameraProjection,
            onlineZoom: onlineCamera?.zoom ?? 16,
            calibration,
            rasterScale: mapTransform.scale,
          }
        );

        const isVisibleInViewport =
          gpsScreen.x >= -(radiusPx + 180) &&
          gpsScreen.x <= cw + radiusPx + 180 &&
          gpsScreen.y >= -(radiusPx + 180) &&
          gpsScreen.y <= ch + radiusPx + 180;

        if (!isVisibleInViewport) return null;

        const iconSpec = gpsLocation.iconSpec || buildGpsMarkerIconSpec(44, 44, 'center');
        const circleSpec =
          gpsLocation.circleSpec ||
          buildGpsAccuracyCircleSpec(
            gpsLocation.latitude,
            gpsLocation.longitude,
            gpsLocation.accuracy
          );
        const [iconWidth, iconHeight] = iconSpec.iconSize;
        const [anchorX, anchorY] = iconSpec.iconAnchor;

        const svgDiameter = Math.max(4, Math.ceil(radiusPx * 2 + 8));
        const halfDiameter = svgDiameter / 2;
        const markerIconSrc =
          gpsLocation.markerIconDataUri || iconSpec.iconUrl || GPS_TACTICAL_MARKER_BASE64_DATA_URI;

        return (
          <div
            ref={gpsOverlayDomRef}
            data-testid="gps-user-location-overlay"
            data-lat={String(gpsLocation.latitude)}
            data-lon={String(gpsLocation.longitude)}
            data-accuracy-meters={String(gpsLocation.accuracy)}
            data-utm-easting={String(gpsLocation.utmEasting)}
            data-utm-northing={String(gpsLocation.utmNorthing)}
            data-icon-size={`${iconWidth},${iconHeight}`}
            data-icon-anchor={`${anchorX},${anchorY}`}
            data-orientation-mode={mapOrientationMode}
            data-interactive-ui="true"
            style={{
              left: `${gpsScreen.x + headingUpTransformSpec.padX}px`,
              top: `${gpsScreen.y + headingUpTransformSpec.padY}px`,
              zIndex: 37,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute w-0 h-0 pointer-events-none select-none"
          >
            {/* L.circle([lat, lon], { radius: accuracyInMeters }) Accuracy Radius Ring (Geographic Meters, NEVER L.circleMarker) */}
            <div
              ref={gpsAccuracyCircleDomRef}
              data-testid="gps-accuracy-circle"
              data-layer-type="L.circle"
              data-radius-unit="meters"
              data-radius-meters={String(gpsLocation.accuracy)}
              data-radius-pixels={String(Number(radiusPx.toFixed(2)))}
              style={{
                left: '0px',
                top: '0px',
                width: `${svgDiameter}px`,
                height: `${svgDiameter}px`,
                marginLeft: `-${halfDiameter}px`,
                marginTop: `-${halfDiameter}px`,
              }}
              className="absolute flex items-center justify-center pointer-events-none"
            >
              <svg
                ref={gpsAccuracySvgRef}
                width={svgDiameter}
                height={svgDiameter}
                viewBox={`0 0 ${svgDiameter} ${svgDiameter}`}
                className="overflow-visible pointer-events-none"
              >
                <circle
                  ref={gpsAccuracySvgCircleRef}
                  cx={halfDiameter}
                  cy={halfDiameter}
                  r={Math.max(0.5, radiusPx)}
                  fill={circleSpec.fillColor}
                  fillOpacity={circleSpec.fillOpacity}
                  stroke={circleSpec.color}
                  strokeWidth={circleSpec.weight}
                  strokeDasharray={circleSpec.dashArray || '6 4'}
                  className="leaflet-interactive"
                />
              </svg>
            </div>

            {/* Center-Anchored GPS Marker (iconSize: [44, 44], iconAnchor: [22, 22] = [width/2, height/2]) */}
            <div
              ref={gpsMarkerDomRef}
              data-testid="gps-user-location-marker"
              data-lat={String(gpsLocation.latitude)}
              data-lon={String(gpsLocation.longitude)}
              data-icon-size={`${iconWidth},${iconHeight}`}
              data-icon-anchor={`${anchorX},${anchorY}`}
              style={{
                left: '0px',
                top: '0px',
                width: `${iconWidth}px`,
                height: `${iconHeight}px`,
                marginLeft: `-${anchorX}px`,
                marginTop: `-${anchorY}px`,
              }}
              className="absolute flex items-center justify-center pointer-events-auto"
            >
              {/* Outer Pulsing Sonar Ring */}
              <div className="absolute inset-0 rounded-full bg-blue-500/35 border-2 border-blue-400 animate-ping" />
              {/* Embedded Offline Base64 Tactical Crosshair & Dot SVG */}
              <img
                src={markerIconSrc}
                alt="GPS Tactical Location Marker"
                data-testid="gps-marker-base64-icon"
                width={iconWidth}
                height={iconHeight}
                style={{
                  width: `${iconWidth}px`,
                  height: `${iconHeight}px`,
                }}
                className="object-contain select-none pointer-events-none z-10"
              />
            </div>
          </div>
        );
      })()}
      </div>
      </div>

      {/* STATIC UI & CONTROL CONTAINER (.leaflet-control-container)
          Separate sibling layer above the outer rotatable wrapper, remaining completely unrotated (0deg / transform: none). */}
      <div
        data-testid="leaflet-control-container"
        data-z-index={String(headingUpTransformSpec.controlContainerZIndex)}
        style={{
          transform: 'none',
          zIndex: headingUpTransformSpec.controlContainerZIndex,
        }}
        className="leaflet-control-container absolute inset-0 w-full h-full pointer-events-none z-[1000]"
      >
      {/* 3B-LONGPRESS. COMPACT POPUP FOR 600MS MOBILE TOUCH-AND-HOLD (LONG-PRESS) ON MAP */}
      {longPressPin &&
        (() => {
          if (
            !isValidGeoLatLng(longPressPin.lat, longPressPin.lon) ||
            !Number.isFinite(longPressPin.easting) ||
            !Number.isFinite(longPressPin.northing) ||
            !Number.isFinite(longPressPin.screenX) ||
            !Number.isFinite(longPressPin.screenY)
          ) {
            return null;
          }
          const containerW = containerRef.current?.clientWidth || window.innerWidth || 360;
          const containerH = containerRef.current?.clientHeight || window.innerHeight || 640;
          const popupW = 264;
          const rawLeft = longPressPin.screenX - popupW / 2;
          const rawTop = longPressPin.screenY - 172;
          const clampedLeft = Math.max(8, Math.min(rawLeft, Math.max(8, containerW - popupW - 8)));
          const clampedTop = Math.max(58, Math.min(rawTop, Math.max(58, containerH - 180)));
          const eRound = Math.round(longPressPin.easting);
          const nRound = Math.round(longPressPin.northing);
          const zoneLabel = `${calibration.zone || 49}${calibration.hemisphere === 'N' ? 'N' : 'M'}`;

          return (
            <div
              role="dialog"
              data-testid="long-press-popup"
              data-interactive-ui="true"
              data-lat={String(longPressPin.lat)}
              data-lng={String(longPressPin.lon)}
              data-utm-easting={String(eRound)}
              data-utm-northing={String(nRound)}
              onClick={(ev) => ev.stopPropagation()}
              onMouseDown={(ev) => ev.stopPropagation()}
              onTouchStart={(ev) => ev.stopPropagation()}
              onTouchEnd={(ev) => ev.stopPropagation()}
              onContextMenu={(ev) => ev.preventDefault()}
              style={{ left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${popupW}px` }}
              className="absolute z-50 bg-slate-950/95 border border-cyan-500/80 rounded-2xl shadow-2xl p-3 text-xs text-slate-100 pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-bold text-white text-[11px] truncate">
                    Titik Peta (Tap &amp; Hold)
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="long-press-close-btn"
                  onClick={() => setLongPressPin(null)}
                  aria-label="Tutup Popup Titik Peta"
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-2.5 py-1.5 mb-2.5 font-mono text-[10px] space-y-0.5">
                <div
                  data-testid="long-press-coord-utm"
                  className="text-emerald-300 font-bold truncate"
                >
                  UTM {zoneLabel}: {eRound} mE, {nRound} mN
                </div>
                <div
                  data-testid="long-press-coord-latlng"
                  className="text-slate-300 truncate"
                >
                  Lat/Lng: {longPressPin.lat.toFixed(5)}°, {longPressPin.lon.toFixed(5)}°
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  data-testid="long-press-navigate-btn"
                  onClick={() => {
                    onSelectNavTarget?.({
                      id: `nav-longpress-${Date.now()}`,
                      name: 'Titik Peta',
                      lat: longPressPin.lat,
                      lng: longPressPin.lon,
                      utmEasting: eRound,
                      utmNorthing: nRound,
                      source: 'long_press',
                    });
                    setLongPressPin(null);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:scale-[0.99] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <Navigation2 className="w-3.5 h-3.5" />
                  <span>Navigasi ke Titik Ini</span>
                </button>

                <button
                  type="button"
                  data-testid="long-press-save-wp-btn"
                  onClick={() => {
                    const activeWps = waypoints || [];
                    const newWp: MapWaypoint = {
                      id: `wp-lp-${Date.now()}`,
                      name: `WP-${String(activeWps.length + 1).padStart(2, '0')}`,
                      category: 'post',
                      utmEasting: eRound,
                      utmNorthing: nRound,
                      elevationMeters: null,
                      description: `Disimpan dari Tap & Hold (${longPressPin.lat.toFixed(5)}°, ${longPressPin.lon.toFixed(5)}°)`,
                      color: '#f59e0b',
                      size: DEFAULT_WAYPOINT_SIZE,
                      isCustom: true,
                      visible: true,
                    };
                    onQuickCreateCustomWaypoint?.(newWp);
                    setLongPressSavedFeedback(true);
                    window.setTimeout(() => {
                      setLongPressPin(null);
                    }, 350);
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {longPressSavedFeedback ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Tersimpan ke Waypoint!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Simpan sebagai Waypoint</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })()}

      {/* 3C. FLOATING IN-PLACE RENAME / EDIT POPUP DIRECTLY ABOVE TARGET OBJECT ON MAP */}
      {inPlaceRenameState &&
        (() => {
          const [ax, ay] = utmToPixel(
            inPlaceRenameState.feature.anchorUtm[0],
            inPlaceRenameState.feature.anchorUtm[1],
            calibration
          );
          const liveScreen = mapToScreen(ax, ay);
          const containerW = containerRef.current?.clientWidth || window.innerWidth;
          const containerH = containerRef.current?.clientHeight || window.innerHeight;
          const popupW = 264;
          const rawLeft = (Number.isFinite(liveScreen.x) ? liveScreen.x : inPlaceRenameState.fallbackScreenX) - popupW / 2;
          const rawTop = (Number.isFinite(liveScreen.y) ? liveScreen.y : inPlaceRenameState.fallbackScreenY) - 66;
          const clampedLeft = Math.max(8, Math.min(rawLeft, containerW - popupW - 8));
          const clampedTop = Math.max(8, Math.min(rawTop, containerH - 64));

          return (
            <div
              ref={inPlacePopupRef}
              role="dialog"
              data-testid="in-place-rename-popup"
              data-feature-id={inPlaceRenameState.feature.id}
              data-feature-kind={inPlaceRenameState.feature.kind}
              onClick={(ev) => ev.stopPropagation()}
              onMouseDown={(ev) => ev.stopPropagation()}
              onTouchStart={(ev) => ev.stopPropagation()}
              onTouchEnd={(ev) => ev.stopPropagation()}
              onContextMenu={(ev) => ev.preventDefault()}
              style={{ left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${popupW}px` }}
              className="absolute z-50 bg-slate-950/95 border border-amber-400/90 rounded-xl shadow-2xl p-2 text-xs text-slate-100 pointer-events-auto animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 truncate">
                  <Edit3 className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>
                    Rename {inPlaceRenameState.feature.kind === 'waypoint' ? 'Waypoint' : inPlaceRenameState.feature.kind === 'route' ? 'Line / Rute' : 'Area'}
                  </span>
                </span>
                <span className="text-[9px] text-slate-400 font-mono">Enter = Simpan</span>
              </div>
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  ev.stopPropagation();
                  handleCommitInPlaceRename();
                }}
                className="flex items-center gap-1"
              >
                <input
                  ref={inPlaceInputRef}
                  type="text"
                  data-testid="in-place-rename-input"
                  value={inPlaceRenameState.draftName}
                  onChange={(ev) =>
                    setInPlaceRenameState((prev) =>
                      prev ? { ...prev, draftName: ev.target.value } : null
                    )
                  }
                  onKeyDown={(ev) => {
                    if (ev.key === 'Escape') {
                      ev.preventDefault();
                      setInPlaceRenameState(null);
                    }
                  }}
                  placeholder="Ketik nama baru..."
                  className="flex-1 min-w-0 bg-slate-900 border border-amber-500/60 focus:border-amber-400 rounded-lg px-2 py-1 text-xs font-bold text-white focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="in-place-rename-save-btn"
                  title="Simpan Nama Baru (Enter)"
                  className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="in-place-rename-cancel-btn"
                  onClick={() => setInPlaceRenameState(null)}
                  title="Batal (Esc)"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          );
        })()}

      {/* 3D. DYNAMIC DASHED POLYLINE & LIVE CURSOR-FOLLOWING TOOLTIP FOR MEASUREMENT RULER (Z-INDEX 45) */}
      {rulerPoints.length > 0 &&
        (() => {
          const p1 = rulerPoints[0];
          const isLocked = rulerPoints.length >= 2;
          const p2 = isLocked ? rulerPoints[1] : tempRulerEnd || p1;
          if (!p2) return null;

          const containerW = containerRef.current?.clientWidth || window.innerWidth;
          const containerH = containerRef.current?.clientHeight || window.innerHeight;
          const hasRaster = Boolean(
            activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
          );

          const toScreenPt = (pt: TacticalPoint): { x: number; y: number } => {
            if (isOnlineTopoMap && !hasRaster && onlineCamera) {
              if (Number.isFinite(pt.lat) && Number.isFinite(pt.lon)) {
                return onlineCameraLatLonToScreen(pt.lat, pt.lon, onlineCamera, containerW, containerH);
              }
              const { lat, lon } = utmToLatLon(
                pt.easting,
                pt.northing,
                calibration.zone || 49,
                (calibration.hemisphere || 'S') === 'S'
              );
              return onlineCameraLatLonToScreen(lat, lon, onlineCamera, containerW, containerH);
            }
            return mapToScreen(pt.x, pt.y);
          };

          const s1 = toScreenPt(p1);
          const s2 = toScreenPt(p2);
          const liveMetrics = computeRulerLiveMeasurement(p1, p2);

          // Tooltip follows cursor (Point B: s2) during mousemove and stays anchored at Point B when locked
          const clampedX = Math.max(150, Math.min(s2.x, Math.max(150, containerW - 150)));
          const clampedY = Math.max(56, Math.min(s2.y - 38, Math.max(56, containerH - 56)));

          return (
            <>
              {/* Dynamic Dashed <Polyline> Overlay between Point A and Point B */}
              <svg
                data-testid="ruler-dashed-polyline-layer"
                style={{ zIndex: 42, pointerEvents: 'none' }}
                className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              >
                <polyline
                  points={`${s1.x.toFixed(1)},${s1.y.toFixed(1)} ${s2.x.toFixed(1)},${s2.y.toFixed(1)}`}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.9)"
                  strokeWidth={4.5}
                  strokeLinecap="round"
                />
                <polyline
                  data-testid="ruler-dashed-polyline"
                  points={`${s1.x.toFixed(1)},${s1.y.toFixed(1)} ${s2.x.toFixed(1)},${s2.y.toFixed(1)}`}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth={2.5}
                  strokeDasharray="8, 6"
                  strokeLinecap="round"
                />
                <circle
                  data-testid="ruler-point-a"
                  cx={s1.x}
                  cy={s1.y}
                  r={5.5}
                  fill="#ef4444"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <circle
                  data-testid="ruler-point-b"
                  cx={s2.x}
                  cy={s2.y}
                  r={5.5}
                  fill="#22c55e"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </svg>

              {/* Live Tooltip / divIcon following cursor (Point B) and locked at Point B on 2nd click */}
              <div
                role="status"
                data-testid="ruler-measurement-tooltip"
                data-locked={String(isLocked)}
                data-interactive-ui="true"
                style={{
                  left: `${clampedX}px`,
                  top: `${clampedY}px`,
                  zIndex: 1000,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-[1000] pointer-events-none bg-slate-950/95 border border-emerald-400/90 rounded-xl px-3 py-1.5 shadow-2xl text-slate-100 font-mono text-xs max-w-[94vw]"
              >
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <Ruler className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="font-bold text-white tracking-tight">
                      {liveMetrics.tooltipLabel}
                    </span>
                    <span className="hidden sm:inline text-[10px] text-slate-400">
                      ({liveMetrics.azimuthMils} mils • Back {liveMetrics.backAzimuthDeg.toFixed(1)}°)
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="ruler-tooltip-finish-btn"
                    onMouseDown={(ev) => ev.stopPropagation()}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      rulerStartPointRef.current = null;
                      setRulerPoints([]);
                      setTempRulerEnd(null);
                      onRulerChange(null);
                      onSetActiveTool?.('pan');
                    }}
                    className="pointer-events-auto px-2 py-0.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-sans font-bold text-[11px] flex items-center gap-1 transition-colors shadow-xs cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Selesai</span>
                  </button>
                </div>
              </div>
            </>
          );
        })()}

      {/* Floating SELEKSI UTUH banner removed: dedicated Area/Track/Waypoint Bottom Sheets display selected object info & Edit controls cleanly without overlapping the map */}

      {/* ===================================================================== */}
      {/* RIGHT-CLICK TACTICAL CONTEXT MENU POP-UP WITH DIRECT INLINE EDITING   */}
      {/* ===================================================================== */}
      {contextMenu &&
        (() => {
          if (
            !contextMenu.point ||
            !isValidGeoLatLng(contextMenu.point.lat, contextMenu.point.lon) ||
            !Number.isFinite(contextMenu.point.easting) ||
            !Number.isFinite(contextMenu.point.northing) ||
            !Number.isFinite(contextMenu.screenX) ||
            !Number.isFinite(contextMenu.screenY)
          ) {
            return null;
          }
          const containerW = containerRef.current?.clientWidth || window.innerWidth || 360;
          const containerH = containerRef.current?.clientHeight || window.innerHeight || 640;
          const menuW = showAdvancedContextMenu ? 368 : 248;
          const menuH = showAdvancedContextMenu ? 520 : 285;
          const clampedLeft = Math.max(10, Math.min(contextMenu.screenX, Math.max(10, containerW - menuW - 12)));
          const clampedTop = Math.max(10, Math.min(contextMenu.screenY, Math.max(10, containerH - menuH - 12)));

          const eRound = Math.round(contextMenu.point.easting);
          const nRound = Math.round(contextMenu.point.northing);
          let romerInfo = computeRomerReading(0, 0);
          let dmsLat = `${contextMenu.point.lat.toFixed(5)}°`;
          let dmsLon = `${contextMenu.point.lon.toFixed(5)}°`;
          try {
            romerInfo = computeRomerReading(eRound, nRound);
            dmsLat = formatDMS(contextMenu.point.lat, true);
            dmsLon = formatDMS(contextMenu.point.lon, false);
          } catch {
            // Keep safe formatted fallbacks if coordinate formatting throws
          }
          const activeWps = waypoints || [];

          const selectWpForInlineEdit = (wp: MapWaypoint) => {
            setRcWpDraft({
              id: wp.id,
              name: wp.name,
              category: wp.category || 'post',
              utmEasting: Math.round(wp.utmEasting),
              utmNorthing: Math.round(wp.utmNorthing),
              elevationMeters: wp.elevationMeters ?? null,
              description: wp.description || '',
              color: wp.color || (wp.isCustom ? '#f59e0b' : '#10b981'),
              size: resolveWaypointSizeSpec(wp).sizePx,
              isCustom: Boolean(wp.isCustom),
            });
            setRcSavedFeedback(null);
          };

          const selectRouteForInlineEdit = (r: TacticalRoute, vIdx: number = 0) => {
            const safeIdx = Math.max(0, Math.min(vIdx, r.points.length - 1));
            const vPt = r.points[safeIdx] || { easting: eRound, northing: nRound };
            setRcRouteDraft({
              id: r.id,
              name: r.name,
              lineType: r.lineType || 'route',
              color: r.color || '#06b6d4',
              size: resolveLineWeight(r),
              vertexIndex: safeIdx,
              vertexEasting: Math.round(vPt.easting),
              vertexNorthing: Math.round(vPt.northing),
            });
            setRcSavedFeedback(null);
          };

          const selectAreaForInlineEdit = (ar: TacticalArea) => {
            setRcAreaDraft({
              id: ar.id,
              name: ar.name,
              color: ar.color || '#10b981',
              size: resolveLineWeight(ar),
            });
            setRcSavedFeedback(null);
          };

          return (
            <div
              ref={contextMenuRef}
              role="menu"
              data-testid="right-click-context-menu"
              data-right-clicked-feature-kind={rightClickedFeature?.kind || 'empty'}
              data-right-clicked-feature-id={rightClickedFeature?.id || ''}
              data-has-clipboard={String(Boolean(clipboardData))}
              aria-label="Menu Klik Kanan Objek Spasial"
              onClick={(ev) => ev.stopPropagation()}
              onMouseDown={(ev) => ev.stopPropagation()}
              onTouchStart={(ev) => ev.stopPropagation()}
              onTouchEnd={(ev) => ev.stopPropagation()}
              onContextMenu={(ev) => ev.preventDefault()}
              style={{ left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${menuW}px` }}
              className="absolute z-50 bg-slate-950/98 border border-slate-700/95 rounded-2xl shadow-2xl text-xs text-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-100 pointer-events-auto"
            >
              {/* 1. Compact Header showing Right-Clicked Feature or Empty Map Location */}
              <div className="px-3 py-2 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {rightClickedFeature ? (
                    <div className="flex items-center gap-1.5">
                      {rightClickedFeature.kind === 'waypoint' ? (
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : rightClickedFeature.kind === 'route' ? (
                        <Route className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      ) : (
                        <Pentagon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      <span
                        data-testid="ctx-target-feature-name"
                        className="font-bold text-white text-[11px] truncate"
                      >
                        {rightClickedFeature.name}
                      </span>
                      <span className="px-1 py-0.2 rounded bg-slate-800 text-[9px] font-mono text-amber-300 uppercase shrink-0">
                        {rightClickedFeature.kind}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span
                        data-testid="ctx-target-empty-map"
                        className="font-bold text-slate-200 text-[11px] truncate"
                      >
                        Area Peta ({contextMenu.point.lat.toFixed(4)}°, {contextMenu.point.lon.toFixed(4)}°)
                      </span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setContextMenu(null)}
                  aria-label="Tutup Menu Klik Kanan"
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 2. PRIMARY FLOATING CONTEXT MENU ACTIONS: Navigate To, Rename/Edit, Cut, Copy, Paste, Delete */}
              <div className="p-1.5 space-y-0.5" role="group" aria-label="Aksi Objek Spasial">
                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-navigate-to"
                  onClick={() => {
                    onSelectNavTarget?.({
                      id: rightClickedFeature ? `nav-ctx-${rightClickedFeature.id}` : `nav-ctx-${Date.now()}`,
                      name: rightClickedFeature?.name || 'Titik Peta',
                      lat: contextMenu.point.lat,
                      lng: contextMenu.point.lon,
                      utmEasting: eRound,
                      utmNorthing: nRound,
                      source: rightClickedFeature ? 'waypoint' : 'long_press',
                    });
                    setContextMenu(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 transition-colors cursor-pointer mb-1"
                >
                  <span className="flex items-center gap-2">
                    <Navigation2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Navigasi ke Titik Ini</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-cyan-300">GO TO</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-rename-inline"
                  disabled={!rightClickedFeature}
                  onClick={handleTriggerInPlaceRename}
                  className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-semibold transition-colors ${
                    rightClickedFeature
                      ? 'hover:bg-amber-500/20 text-amber-200 cursor-pointer'
                      : 'opacity-40 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Edit3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Rename/Edit di Tempat</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400">F2</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-cut"
                  disabled={!rightClickedFeature}
                  onClick={handleCutSpatialFeature}
                  className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-semibold transition-colors ${
                    rightClickedFeature
                      ? 'hover:bg-sky-500/20 text-sky-200 cursor-pointer'
                      : 'opacity-40 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Scissors className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>Cut</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400">Ctrl+X</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-copy"
                  disabled={!rightClickedFeature}
                  onClick={handleCopySpatialFeature}
                  className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-semibold transition-colors ${
                    rightClickedFeature
                      ? 'hover:bg-cyan-500/20 text-cyan-200 cursor-pointer'
                      : 'opacity-40 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Copy className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Copy</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400">Ctrl+C</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-paste"
                  disabled={!clipboardData}
                  onClick={handlePasteSpatialFeature}
                  className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-semibold transition-colors ${
                    clipboardData
                      ? 'hover:bg-emerald-500/20 text-emerald-200 cursor-pointer'
                      : 'opacity-40 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <ClipboardPaste className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">
                      Paste{clipboardData ? ` "${clipboardData.name}"` : ''}
                    </span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400 shrink-0">Ctrl+V</span>
                </button>

                <div className="h-px bg-slate-800/90 my-1" />

                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-action-delete"
                  disabled={!rightClickedFeature}
                  onClick={handleDeleteSpatialFeature}
                  className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-left font-semibold transition-colors ${
                    rightClickedFeature
                      ? 'hover:bg-rose-500/20 text-rose-300 cursor-pointer'
                      : 'opacity-40 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>Delete</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400">Del</span>
                </button>

                {/* Direct Ukuran / Size Control in Primary Context Menu when a Waypoint, Route, or Area is Right-Clicked */}
                {rightClickedFeature &&
                  (rightClickedFeature.kind === 'waypoint' ||
                    rightClickedFeature.kind === 'route' ||
                    rightClickedFeature.kind === 'area') && (
                    <div
                      data-testid="ctx-menu-size-control"
                      className="mt-1 pt-1.5 px-2 pb-1 border-t border-slate-800/90 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-amber-300">Ukuran / Size</span>
                        <span
                          data-testid="ctx-menu-size-value"
                          className="font-mono text-[10px] text-emerald-300 font-bold"
                        >
                          {rightClickedFeature.kind === 'waypoint'
                            ? `${resolveWaypointSizeSpec(rightClickedFeature.waypoint).sizePx}px`
                            : `${resolveLineWeight(
                                rightClickedFeature.route || rightClickedFeature.area
                              )}px`}
                        </span>
                      </div>
                      {rightClickedFeature.kind === 'waypoint' && rightClickedFeature.waypoint ? (
                        <div className="space-y-1">
                          <input
                            type="range"
                            data-testid="ctx-menu-wp-size-slider"
                            min={12}
                            max={48}
                            step={2}
                            value={resolveWaypointSizeSpec(rightClickedFeature.waypoint).sizePx}
                            onChange={(e) => {
                              const nextSize = Number(e.target.value);
                              const updatedWp: MapWaypoint = {
                                ...rightClickedFeature.waypoint!,
                                size: nextSize,
                              };
                              onQuickUpdateWaypoint?.(updatedWp);
                              setRightClickedFeature({
                                ...rightClickedFeature,
                                waypoint: updatedWp,
                              });
                              if (rcWpDraft && rcWpDraft.id === updatedWp.id) {
                                setRcWpDraft({ ...rcWpDraft, size: nextSize });
                              }
                            }}
                            className="w-full accent-amber-400 cursor-pointer h-1.5"
                          />
                          <div className="grid grid-cols-3 gap-1">
                            {WAYPOINT_SIZE_PRESETS.map((preset) => {
                              const activePx = resolveWaypointSizeSpec(
                                rightClickedFeature.waypoint
                              ).sizePx;
                              return (
                                <button
                                  key={preset.value}
                                  type="button"
                                  data-testid={`ctx-menu-wp-size-preset-${preset.value}`}
                                  onClick={() => {
                                    const updatedWp: MapWaypoint = {
                                      ...rightClickedFeature.waypoint!,
                                      size: preset.value,
                                    };
                                    onQuickUpdateWaypoint?.(updatedWp);
                                    setRightClickedFeature({
                                      ...rightClickedFeature,
                                      waypoint: updatedWp,
                                    });
                                    if (rcWpDraft && rcWpDraft.id === updatedWp.id) {
                                      setRcWpDraft({ ...rcWpDraft, size: preset.value });
                                    }
                                  }}
                                  className={`py-0.5 px-1 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                                    activePx === preset.value
                                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  {preset.label.split(' ')[0]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <input
                            type="range"
                            data-testid="ctx-menu-line-size-slider"
                            min={1}
                            max={10}
                            step={1}
                            value={resolveLineWeight(
                              rightClickedFeature.route || rightClickedFeature.area
                            )}
                            onChange={(e) => {
                              const nextSize = Number(e.target.value);
                              if (
                                rightClickedFeature.kind === 'route' &&
                                rightClickedFeature.route
                              ) {
                                const updatedRoute: TacticalRoute = {
                                  ...rightClickedFeature.route,
                                  size: nextSize,
                                  weight: nextSize,
                                };
                                onQuickUpdateRoute?.(updatedRoute);
                                setRightClickedFeature({
                                  ...rightClickedFeature,
                                  route: updatedRoute,
                                });
                                if (rcRouteDraft && rcRouteDraft.id === updatedRoute.id) {
                                  setRcRouteDraft({ ...rcRouteDraft, size: nextSize });
                                }
                              } else if (
                                rightClickedFeature.kind === 'area' &&
                                rightClickedFeature.area
                              ) {
                                const updatedArea: TacticalArea = {
                                  ...rightClickedFeature.area,
                                  size: nextSize,
                                  weight: nextSize,
                                };
                                onQuickUpdateArea?.(updatedArea);
                                setRightClickedFeature({
                                  ...rightClickedFeature,
                                  area: updatedArea,
                                });
                                if (rcAreaDraft && rcAreaDraft.id === updatedArea.id) {
                                  setRcAreaDraft({ ...rcAreaDraft, size: nextSize });
                                }
                              }
                            }}
                            className="w-full accent-cyan-400 cursor-pointer h-1.5"
                          />
                          <div className="grid grid-cols-4 gap-1">
                            {LINE_SIZE_PRESETS.map((preset) => {
                              const activeW = resolveLineWeight(
                                rightClickedFeature.route || rightClickedFeature.area
                              );
                              return (
                                <button
                                  key={preset.value}
                                  type="button"
                                  data-testid={`ctx-menu-line-size-preset-${preset.value}`}
                                  onClick={() => {
                                    if (
                                      rightClickedFeature.kind === 'route' &&
                                      rightClickedFeature.route
                                    ) {
                                      const updatedRoute: TacticalRoute = {
                                        ...rightClickedFeature.route,
                                        size: preset.value,
                                        weight: preset.value,
                                      };
                                      onQuickUpdateRoute?.(updatedRoute);
                                      setRightClickedFeature({
                                        ...rightClickedFeature,
                                        route: updatedRoute,
                                      });
                                      if (rcRouteDraft && rcRouteDraft.id === updatedRoute.id) {
                                        setRcRouteDraft({ ...rcRouteDraft, size: preset.value });
                                      }
                                    } else if (
                                      rightClickedFeature.kind === 'area' &&
                                      rightClickedFeature.area
                                    ) {
                                      const updatedArea: TacticalArea = {
                                        ...rightClickedFeature.area,
                                        size: preset.value,
                                        weight: preset.value,
                                      };
                                      onQuickUpdateArea?.(updatedArea);
                                      setRightClickedFeature({
                                        ...rightClickedFeature,
                                        area: updatedArea,
                                      });
                                      if (rcAreaDraft && rcAreaDraft.id === updatedArea.id) {
                                        setRcAreaDraft({ ...rcAreaDraft, size: preset.value });
                                      }
                                    }
                                  }}
                                  className={`py-0.5 px-1 rounded text-[9px] font-mono font-bold border transition-colors cursor-pointer ${
                                    activeW === preset.value
                                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* 3. Toggleable Advanced Tactical Coordinate & Vertex Tools */}
              <div className="px-2 pb-2 pt-1 border-t border-slate-800/80 bg-slate-900/60">
                <button
                  type="button"
                  data-testid="ctx-toggle-advanced-btn"
                  onClick={() => setShowAdvancedContextMenu((prev) => !prev)}
                  className="w-full py-1 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300 flex items-center justify-between cursor-pointer"
                >
                  <span>Opsi Taktis &amp; Koordinat UTM ({eRound}E, {nRound}N)</span>
                  <span className="text-amber-400 font-mono">
                    {showAdvancedContextMenu ? '▲ Tutup' : '▼ Buka'}
                  </span>
                </button>
              </div>

              {showAdvancedContextMenu && (
              <div className="max-h-[340px] overflow-y-auto p-2.5 space-y-2 border-t border-slate-800">
                <div className="bg-slate-950/90 border border-slate-800/90 rounded-xl p-1.5 font-mono text-[10px] space-y-0.5">
                  <div className="flex items-center justify-between text-emerald-300 font-bold">
                    <span>
                      UTM {calibration.zone}
                      {calibration.hemisphere}: {eRound} mE, {nRound} mN
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500/40 text-[9px]">
                      KV {String(romerInfo.gridSquareEasting).slice(-2)}
                      {String(romerInfo.gridSquareNorthing).slice(-2)}
                    </span>
                  </div>
                  <div className="text-amber-300/95 flex items-center justify-between">
                    <span>Romer: {romerInfo.eightFigure} • {dmsLat}, {dmsLon}</span>
                    <button
                      onClick={() => {
                        const text = `UTM ${calibration.zone}${calibration.hemisphere}: ${eRound}mE, ${nRound}mN (${romerInfo.eightFigure}) | DMS: ${dmsLat}, ${dmsLon}`;
                        navigator.clipboard?.writeText(text);
                        setCopiedCoordFeedback(true);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans text-[9px] flex items-center gap-1 shrink-0"
                    >
                      {copiedCoordFeedback ? (
                        <>
                          <Check className="w-2.5 h-2.5 text-emerald-400" />
                          <span className="text-emerald-300">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-2.5 h-2.5 text-slate-400" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Direct Inline Editor Panel (Edit Tanpa Pindah ke Halaman Manajemen) */}
                <div
                  data-testid="rc-direct-inline-editor"
                  className="bg-slate-900/95 border border-amber-500/50 rounded-xl p-2 space-y-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Edit3 className="w-3 h-3 text-amber-400" />
                      <span>Edit Langsung di Peta (Tanpa Pindah Halaman)</span>
                    </span>
                    {contextMenu.hitWaypoint && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200 font-mono text-[9px]">
                        Pin Terdeteksi
                      </span>
                    )}
                    {!contextMenu.hitWaypoint && contextMenu.hitRoute && (
                      <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-200 font-mono text-[9px]">
                        Rute Terdeteksi
                      </span>
                    )}
                    {!contextMenu.hitWaypoint && !contextMenu.hitRoute && contextMenu.hitArea && (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-200 font-mono text-[9px]">
                        Area Terdeteksi
                      </span>
                    )}
                  </div>

                  {/* Mode Switcher Tabs for Inline Editing */}
                  <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px] font-bold">
                    <button
                      type="button"
                      data-testid="rc-tab-edit-wp"
                      onClick={() => {
                        setRcInlineTab('edit_wp');
                        if (!rcWpDraft && activeWps[0]) selectWpForInlineEdit(activeWps[0]);
                      }}
                      className={`py-1 px-1 rounded transition-colors truncate ${
                        rcInlineTab === 'edit_wp'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Edit Titik
                    </button>
                    <button
                      type="button"
                      data-testid="rc-tab-new-wp"
                      onClick={() => setRcInlineTab('new_wp')}
                      className={`py-1 px-1 rounded transition-colors truncate ${
                        rcInlineTab === 'new_wp'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      +Titik Baru
                    </button>
                    <button
                      type="button"
                      data-testid="rc-tab-edit-route"
                      onClick={() => {
                        setRcInlineTab('edit_route');
                        if (!rcRouteDraft && routes[0]) selectRouteForInlineEdit(routes[0]);
                      }}
                      className={`py-1 px-1 rounded transition-colors truncate ${
                        rcInlineTab === 'edit_route'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Edit Rute
                    </button>
                    <button
                      type="button"
                      data-testid="rc-tab-edit-area"
                      onClick={() => {
                        setRcInlineTab('edit_area');
                        if (!rcAreaDraft && areas[0]) selectAreaForInlineEdit(areas[0]);
                      }}
                      className={`py-1 px-1 rounded transition-colors truncate ${
                        rcInlineTab === 'edit_area'
                          ? 'bg-purple-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Edit Area
                    </button>
                  </div>

                  {rcSavedFeedback && (
                    <div
                      data-testid="rc-saved-feedback"
                      className="px-2 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                    >
                      <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>{rcSavedFeedback}</span>
                    </div>
                  )}

                  {/* TAB A: INLINE EDIT EXISTING WAYPOINT / LANDMARK */}
                  {rcInlineTab === 'edit_wp' && (
                    <div className="space-y-1.5 bg-slate-950/90 p-2 rounded-lg border border-slate-800">
                      {activeWps.length === 0 || !rcWpDraft ? (
                        <div className="text-[10.5px] text-slate-400 py-1">
                          Belum ada titik. Gunakan tab <strong>+Titik Baru</strong> untuk membuat titik.
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="text-[9.5px] text-slate-400 block mb-0.5">
                              Pilih Waypoint / Landmark yang Diedit:
                            </label>
                            <select
                              value={rcWpDraft.id}
                              onChange={(e) => {
                                const found = activeWps.find((w) => w.id === e.target.value);
                                if (found) selectWpForInlineEdit(found);
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-semibold text-amber-200 focus:border-amber-500 focus:outline-none"
                            >
                              {activeWps.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.isCustom ? '[WP]' : '[LM]'} {w.name} ({w.utmEasting}E, {w.utmNorthing}N)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            <div className="col-span-2">
                              <label className="text-[9.5px] text-slate-400 block">Nama Titik</label>
                              <input
                                type="text"
                                data-testid="rc-wp-name-input"
                                value={rcWpDraft.name}
                                onChange={(e) =>
                                  setRcWpDraft({ ...rcWpDraft, name: e.target.value })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white font-semibold focus:border-amber-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-slate-400 block">Kategori</label>
                              <select
                                value={rcWpDraft.category}
                                onChange={(e) =>
                                  setRcWpDraft({
                                    ...rcWpDraft,
                                    category: e.target.value as MapWaypoint['category'],
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] text-slate-200 focus:border-amber-500 focus:outline-none"
                              >
                                <option value="post">Pos / Taktis</option>
                                <option value="summit">Puncak</option>
                                <option value="camp">Camp</option>
                                <option value="water">Mata Air</option>
                                <option value="village">Desa</option>
                                <option value="crater">Kawah</option>
                                <option value="custom">Kustom</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <label className="text-[9.5px] text-slate-400 block">Easting (mE)</label>
                              <input
                                type="number"
                                data-testid="rc-wp-easting-input"
                                value={rcWpDraft.utmEasting}
                                onChange={(e) =>
                                  setRcWpDraft({
                                    ...rcWpDraft,
                                    utmEasting: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-emerald-300"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-slate-400 block">Northing (mN)</label>
                              <input
                                type="number"
                                data-testid="rc-wp-northing-input"
                                value={rcWpDraft.utmNorthing}
                                onChange={(e) =>
                                  setRcWpDraft({
                                    ...rcWpDraft,
                                    utmNorthing: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-emerald-300"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-slate-400 block">Elev (mdpl)</label>
                              <input
                                type="number"
                                data-testid="rc-wp-elev-input"
                                value={rcWpDraft.elevationMeters ?? ''}
                                placeholder="Null / DEM"
                                onChange={(e) =>
                                  setRcWpDraft({
                                    ...rcWpDraft,
                                    elevationMeters: parseManualElevationInput(e.target.value),
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-amber-300"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <div className="flex items-center gap-1">
                              {['#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#a855f7'].map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setRcWpDraft({ ...rcWpDraft, color: c })}
                                  style={{ backgroundColor: c }}
                                  className={`w-4 h-4 rounded-full border ${
                                    rcWpDraft.color === c
                                      ? 'border-white ring-2 ring-amber-400'
                                      : 'border-slate-700 opacity-75'
                                  }`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setRcWpDraft({
                                  ...rcWpDraft,
                                  utmEasting: eRound,
                                  utmNorthing: nRound,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9.5px] text-emerald-300 font-mono"
                              title="Isi koordinat titik dengan posisi klik kanan saat ini"
                            >
                              📍 Pindah ke Klik ({eRound}E, {nRound}N)
                            </button>
                          </div>

                          {/* Ukuran / Size Control in Inline Waypoint Edit Tab */}
                          <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-1">
                            <div className="flex items-center justify-between text-[9.5px]">
                              <span className="text-amber-300 font-bold">Ukuran / Size (Marker):</span>
                              <span className="font-mono text-emerald-300 font-bold">
                                {rcWpDraft.size}px
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="range"
                                data-testid="rc-wp-size-slider"
                                min={12}
                                max={48}
                                step={2}
                                value={rcWpDraft.size}
                                onChange={(e) =>
                                  setRcWpDraft({ ...rcWpDraft, size: Number(e.target.value) })
                                }
                                className="flex-1 accent-amber-400 cursor-pointer h-1.5"
                              />
                              {WAYPOINT_SIZE_PRESETS.map((preset) => (
                                <button
                                  key={preset.value}
                                  type="button"
                                  data-testid={`rc-wp-size-preset-${preset.value}`}
                                  onClick={() =>
                                    setRcWpDraft({ ...rcWpDraft, size: preset.value })
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                    rcWpDraft.size === preset.value
                                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                                      : 'bg-slate-950 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  {preset.label.split(' ')[0]}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              data-testid="rc-wp-save-btn"
                              onMouseDown={(ev) => ev.stopPropagation()}
                              onTouchStart={(ev) => ev.stopPropagation()}
                              onTouchEnd={(ev) => ev.stopPropagation()}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                const orig = activeWps.find((w) => w.id === rcWpDraft.id);
                                const updated: MapWaypoint = {
                                  ...(orig || {}),
                                  id: rcWpDraft.id,
                                  name: rcWpDraft.name.trim() || 'Titik Tanpa Nama',
                                  category: rcWpDraft.category,
                                  utmEasting: Math.round(rcWpDraft.utmEasting),
                                  utmNorthing: Math.round(rcWpDraft.utmNorthing),
                                  elevationMeters:
                                    rcWpDraft.elevationMeters !== null &&
                                    rcWpDraft.elevationMeters !== undefined &&
                                    Number.isFinite(rcWpDraft.elevationMeters)
                                      ? Math.round(rcWpDraft.elevationMeters)
                                      : null,
                                  description: rcWpDraft.description,
                                  color: rcWpDraft.color,
                                  size: rcWpDraft.size,
                                  isCustom: rcWpDraft.isCustom,
                                  visible: true,
                                };
                                onQuickUpdateWaypoint?.(updated);
                                setRcSavedFeedback(`Perubahan "${updated.name}" (${updated.size}px) tersimpan langsung!`);
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Simpan Edit Langsung</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const orig = activeWps.find((w) => w.id === rcWpDraft.id);
                                if (orig) {
                                  onQuickDeleteWaypoint?.(orig);
                                  setContextMenu(null);
                                }
                              }}
                              className="py-1.5 px-2 rounded-lg bg-red-950/80 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 font-bold text-[10.5px] flex items-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* TAB B: INLINE CREATE & CUSTOMIZE NEW WAYPOINT / LANDMARK */}
                  {rcInlineTab === 'new_wp' && (
                    <div className="space-y-1.5 bg-slate-950/90 p-2 rounded-lg border border-slate-800">
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="col-span-2">
                          <label className="text-[9.5px] text-slate-400 block">
                            Nama Titik Baru
                          </label>
                          <input
                            type="text"
                            data-testid="rc-new-wp-name-input"
                            value={rcNewWpDraft.name}
                            onChange={(e) =>
                              setRcNewWpDraft({ ...rcNewWpDraft, name: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white font-semibold focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[9.5px] text-slate-400 block">Jenis</label>
                          <select
                            value={rcNewWpDraft.targetType}
                            onChange={(e) =>
                              setRcNewWpDraft({
                                ...rcNewWpDraft,
                                targetType: e.target.value as 'waypoint' | 'landmark',
                                color: e.target.value === 'landmark' ? '#10b981' : '#f59e0b',
                              })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] text-emerald-300 font-bold"
                          >
                            <option value="waypoint">Waypoint</option>
                            <option value="landmark">Landmark</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="text-[9.5px] text-slate-400 block">Easting (mE)</label>
                          <input
                            type="number"
                            value={rcNewWpDraft.utmEasting}
                            onChange={(e) =>
                              setRcNewWpDraft({
                                ...rcNewWpDraft,
                                utmEasting: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-emerald-300"
                          />
                        </div>
                        <div>
                          <label className="text-[9.5px] text-slate-400 block">Northing (mN)</label>
                          <input
                            type="number"
                            value={rcNewWpDraft.utmNorthing}
                            onChange={(e) =>
                              setRcNewWpDraft({
                                ...rcNewWpDraft,
                                utmNorthing: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-emerald-300"
                          />
                        </div>
                        <div>
                          <label className="text-[9.5px] text-slate-400 block">Elev (mdpl)</label>
                          <input
                            type="number"
                            value={rcNewWpDraft.elevationMeters ?? ''}
                            placeholder="Null / DEM"
                            onChange={(e) =>
                              setRcNewWpDraft({
                                ...rcNewWpDraft,
                                elevationMeters: parseManualElevationInput(e.target.value),
                              })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] font-mono text-amber-300"
                          />
                        </div>
                      </div>

                      {/* Ukuran / Size for New Waypoint in Context Menu */}
                      <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between text-[9.5px]">
                          <span className="text-emerald-300 font-bold">Ukuran / Size (Marker):</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {rcNewWpDraft.size}px
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="range"
                            data-testid="rc-new-wp-size-slider"
                            min={12}
                            max={48}
                            step={2}
                            value={rcNewWpDraft.size}
                            onChange={(e) =>
                              setRcNewWpDraft({ ...rcNewWpDraft, size: Number(e.target.value) })
                            }
                            className="flex-1 accent-emerald-400 cursor-pointer h-1.5"
                          />
                          {WAYPOINT_SIZE_PRESETS.map((preset) => (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() =>
                                setRcNewWpDraft({ ...rcNewWpDraft, size: preset.value })
                              }
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                rcNewWpDraft.size === preset.value
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                  : 'bg-slate-950 text-slate-300 border-slate-700'
                              }`}
                            >
                              {preset.label.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="rc-new-wp-save-btn"
                        onMouseDown={(ev) => ev.stopPropagation()}
                        onTouchStart={(ev) => ev.stopPropagation()}
                        onTouchEnd={(ev) => ev.stopPropagation()}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          const newWp: MapWaypoint = {
                            id: `${rcNewWpDraft.targetType === 'landmark' ? 'lm' : 'wp'}-inline-${Date.now()}`,
                            name: rcNewWpDraft.name.trim() || `WP-${activeWps.length + 1}`,
                            category: rcNewWpDraft.category,
                            utmEasting: Math.round(rcNewWpDraft.utmEasting),
                            utmNorthing: Math.round(rcNewWpDraft.utmNorthing),
                            elevationMeters:
                              rcNewWpDraft.elevationMeters !== null &&
                              rcNewWpDraft.elevationMeters !== undefined &&
                              Number.isFinite(rcNewWpDraft.elevationMeters)
                                ? Math.round(rcNewWpDraft.elevationMeters)
                                : null,
                            description: rcNewWpDraft.description,
                            color: rcNewWpDraft.color,
                            size: rcNewWpDraft.size,
                            isCustom: rcNewWpDraft.targetType === 'waypoint',
                            visible: true,
                          };
                          if (onQuickCreateCustomWaypoint) {
                            onQuickCreateCustomWaypoint(newWp);
                          } else {
                            onQuickAddWaypointAt?.(contextMenu.point, rcNewWpDraft.targetType);
                          }
                          selectWpForInlineEdit(newWp);
                          setRcInlineTab('edit_wp');
                          setRcSavedFeedback(`Titik "${newWp.name}" (${newWp.size}px) berhasil ditambahkan!`);
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Simpan Titik Baru di Peta</span>
                      </button>
                    </div>
                  )}

                  {/* TAB C: INLINE EDIT ROUTE / TRACK / LINE */}
                  {rcInlineTab === 'edit_route' && (
                    <div className="space-y-1.5 bg-slate-950/90 p-2 rounded-lg border border-slate-800">
                      {routes.length === 0 || !rcRouteDraft ? (
                        <div className="text-[10.5px] text-slate-400 py-1">
                          Belum ada Rute / Track aktif.
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="text-[9.5px] text-slate-400 block mb-0.5">
                              Pilih Rute / Track / Line:
                            </label>
                            <select
                              value={rcRouteDraft.id}
                              onChange={(e) => {
                                const found = routes.find((r) => r.id === e.target.value);
                                if (found) selectRouteForInlineEdit(found, 0);
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-semibold text-cyan-200"
                            >
                              {routes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name} ({r.points.length} titik • {Math.round(r.totalDistanceMeters)}m)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            <div className="col-span-2">
                              <label className="text-[9.5px] text-slate-400 block">Nama Jalur</label>
                              <input
                                type="text"
                                data-testid="rc-route-name-input"
                                value={rcRouteDraft.name}
                                onChange={(e) =>
                                  setRcRouteDraft({ ...rcRouteDraft, name: e.target.value })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white font-semibold"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-slate-400 block">Tipe</label>
                              <select
                                value={rcRouteDraft.lineType}
                                onChange={(e) =>
                                  setRcRouteDraft({
                                    ...rcRouteDraft,
                                    lineType: e.target.value as NonNullable<TacticalRoute['lineType']>,
                                  })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10.5px] text-cyan-200"
                              >
                                <option value="route">Route</option>
                                <option value="track">Track</option>
                                <option value="tracklog">Tracklog</option>
                                <option value="line">Line</option>
                              </select>
                            </div>
                          </div>

                          {(() => {
                            const activeRoute = routes.find((r) => r.id === rcRouteDraft.id);
                            if (!activeRoute) return null;
                            return (
                              <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-1">
                                <div className="flex items-center justify-between text-[9.5px]">
                                  <span className="text-cyan-300 font-bold">
                                    Edit Koordinat Titik Sudut (Vertex):
                                  </span>
                                  <select
                                    value={rcRouteDraft.vertexIndex}
                                    onChange={(e) =>
                                      selectRouteForInlineEdit(activeRoute, Number(e.target.value))
                                    }
                                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[9.5px] font-mono text-amber-300"
                                  >
                                    {activeRoute.points.map((pt, idx) => (
                                      <option key={pt.id || idx} value={idx}>
                                        T{idx + 1} ({Math.round(pt.easting)}E, {Math.round(pt.northing)}N)
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  <input
                                    type="number"
                                    value={rcRouteDraft.vertexEasting}
                                    onChange={(e) =>
                                      setRcRouteDraft({
                                        ...rcRouteDraft,
                                        vertexEasting: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-emerald-300"
                                  />
                                  <input
                                    type="number"
                                    value={rcRouteDraft.vertexNorthing}
                                    onChange={(e) =>
                                      setRcRouteDraft({
                                        ...rcRouteDraft,
                                        vertexNorthing: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-emerald-300"
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRcRouteDraft({
                                        ...rcRouteDraft,
                                        vertexEasting: eRound,
                                        vertexNorthing: nRound,
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-emerald-300 font-mono"
                                  >
                                    📍 Geser T{rcRouteDraft.vertexIndex + 1} ke Klik Ini
                                  </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextPts = [
                                          ...activeRoute.points,
                                          {
                                            id: `rv-rc-${Date.now()}`,
                                            easting: eRound,
                                            northing: nRound,
                                            lat: contextMenu.point.lat,
                                            lon: contextMenu.point.lon,
                                            label: undefined,
                                            isSegmentNode: true,
                                          },
                                        ];
                                        const m = calculateRouteMetrics(nextPts);
                                        onQuickUpdateRoute?.({
                                          ...activeRoute,
                                          points: nextPts,
                                          totalDistanceMeters: m.totalDistanceMeters,
                                        });
                                        setRcSavedFeedback(`Segmen garis baru ditambahkan ke "${activeRoute.name}"!`);
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-cyan-950 hover:bg-cyan-800 border border-cyan-500/40 text-[9px] text-cyan-200 font-bold"
                                    >
                                      + Sambung Garis ke Sini
                                    </button>
                                  </div>

                                  {/* Quick Split & Divide Line Segment Buttons */}
                                  <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-800/80">
                                    <button
                                      type="button"
                                      data-testid="rc-route-split-here-btn"
                                      onClick={() => {
                                        onMapSplitRoute?.(contextMenu.point);
                                        setContextMenu(null);
                                      }}
                                      className="py-1 px-1.5 rounded bg-purple-950/80 hover:bg-purple-700 border border-purple-500/40 text-[9.5px] font-bold text-purple-200 flex items-center justify-center gap-1"
                                    >
                                      <Split className="w-3 h-3 text-purple-300 shrink-0" />
                                      <span>Split Garis di Sini</span>
                                    </button>
                                    <button
                                      type="button"
                                      data-testid="rc-route-divide-here-btn"
                                      onClick={() => {
                                        onMapDivideRoute?.(contextMenu.point);
                                        setContextMenu(null);
                                      }}
                                      className="py-1 px-1.5 rounded bg-indigo-950/80 hover:bg-indigo-700 border border-indigo-500/40 text-[9.5px] font-bold text-indigo-200 flex items-center justify-center gap-1"
                                    >
                                      <Scissors className="w-3 h-3 text-indigo-300 shrink-0" />
                                      <span>Divide Segmen Garis</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}

                          {/* Ukuran / Size Control in Inline Route Edit Tab */}
                          <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-1">
                            <div className="flex items-center justify-between text-[9.5px]">
                              <span className="text-cyan-300 font-bold">Ukuran / Size (Garis):</span>
                              <span className="font-mono text-amber-300 font-bold">
                                {rcRouteDraft.size}px
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="range"
                                data-testid="rc-route-size-slider"
                                min={1}
                                max={10}
                                step={1}
                                value={rcRouteDraft.size}
                                onChange={(e) =>
                                  setRcRouteDraft({ ...rcRouteDraft, size: Number(e.target.value) })
                                }
                                className="flex-1 accent-cyan-400 cursor-pointer h-1.5"
                              />
                              {LINE_SIZE_PRESETS.map((preset) => (
                                <button
                                  key={preset.value}
                                  type="button"
                                  data-testid={`rc-route-size-preset-${preset.value}`}
                                  onClick={() =>
                                    setRcRouteDraft({ ...rcRouteDraft, size: preset.value })
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${
                                    rcRouteDraft.size === preset.value
                                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                      : 'bg-slate-950 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              data-testid="rc-route-save-btn"
                              onClick={() => {
                                const orig = routes.find((r) => r.id === rcRouteDraft.id);
                                if (!orig) return;
                                const nextPts = orig.points.map((pt, idx) =>
                                  idx === rcRouteDraft.vertexIndex
                                    ? {
                                        ...pt,
                                        easting: Math.round(rcRouteDraft.vertexEasting),
                                        northing: Math.round(rcRouteDraft.vertexNorthing),
                                      }
                                    : pt
                                );
                                const m = calculateRouteMetrics(nextPts);
                                const updated: TacticalRoute = {
                                  ...orig,
                                  name: rcRouteDraft.name.trim() || orig.name,
                                  lineType: rcRouteDraft.lineType,
                                  color: rcRouteDraft.color,
                                  size: rcRouteDraft.size,
                                  weight: rcRouteDraft.size,
                                  points: nextPts,
                                  totalDistanceMeters: m.totalDistanceMeters,
                                };
                                onQuickUpdateRoute?.(updated);
                                setRcSavedFeedback(`Rute "${updated.name}" (${updated.size}px) tersimpan langsung!`);
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Simpan Edit Rute</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onQuickDeleteRoute?.(rcRouteDraft.id);
                                setContextMenu(null);
                              }}
                              className="py-1.5 px-2 rounded-lg bg-red-950/80 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 font-bold text-[10.5px]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* TAB D: INLINE EDIT POLYGON AREA */}
                  {rcInlineTab === 'edit_area' && (
                    <div className="space-y-1.5 bg-slate-950/90 p-2 rounded-lg border border-slate-800">
                      {areas.length === 0 || !rcAreaDraft ? (
                        <div className="text-[10.5px] text-slate-400 py-1">
                          Belum ada Area Poligon aktif.
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="text-[9.5px] text-slate-400 block mb-0.5">
                              Pilih Area Poligon:
                            </label>
                            <select
                              value={rcAreaDraft.id}
                              onChange={(e) => {
                                const found = areas.find((a) => a.id === e.target.value);
                                if (found) selectAreaForInlineEdit(found);
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] font-semibold text-emerald-200"
                            >
                              {areas.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name} ({a.areaHectares.toFixed(2)} Ha • {a.points.length} sudut)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[9.5px] text-slate-400 block">Nama Area</label>
                            <input
                              type="text"
                              data-testid="rc-area-name-input"
                              value={rcAreaDraft.name}
                              onChange={(e) =>
                                setRcAreaDraft({ ...rcAreaDraft, name: e.target.value })
                              }
                              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white font-semibold"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <div className="flex items-center gap-1">
                              {['#10b981', '#06b6d4', '#f59e0b', '#ef4444', '#a855f7'].map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setRcAreaDraft({ ...rcAreaDraft, color: c })}
                                  style={{ backgroundColor: c }}
                                  className={`w-4 h-4 rounded-full border ${
                                    rcAreaDraft.color === c
                                      ? 'border-white ring-2 ring-emerald-400'
                                      : 'border-slate-700 opacity-75'
                                  }`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const orig = areas.find((a) => a.id === rcAreaDraft.id);
                                if (!orig) return;
                                const nextPts = [
                                  ...orig.points,
                                  {
                                    id: `av-rc-${Date.now()}`,
                                    easting: eRound,
                                    northing: nRound,
                                    lat: contextMenu.point.lat,
                                    lon: contextMenu.point.lon,
                                    label: `P${orig.points.length + 1}`,
                                  },
                                ];
                                const calc = calculatePolygonAreaAndPerimeter(nextPts);
                                onQuickUpdateArea?.({
                                  ...orig,
                                  points: nextPts,
                                  areaSqMeters: calc.areaSqMeters,
                                  areaHectares: calc.areaHectares,
                                  areaSqKm: calc.areaSqKm,
                                  perimeterMeters: calc.perimeterMeters,
                                  centroidUtm: [calc.centroid.easting, calc.centroid.northing],
                                });
                                setRcSavedFeedback(`Sudut P${nextPts.length} ditambahkan ke "${orig.name}"!`);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-800 border border-emerald-500/40 text-[9.5px] text-emerald-200 font-bold"
                            >
                              + Tambah Sudut di Sini
                            </button>
                          </div>

                          {/* Ukuran / Size Control in Inline Area Edit Tab */}
                          <div className="p-1.5 rounded bg-slate-900/90 border border-slate-800 space-y-1">
                            <div className="flex items-center justify-between text-[9.5px]">
                              <span className="text-emerald-300 font-bold">Ukuran / Size (Garis Batas):</span>
                              <span className="font-mono text-amber-300 font-bold">
                                {rcAreaDraft.size}px
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="range"
                                data-testid="rc-area-size-slider"
                                min={1}
                                max={10}
                                step={1}
                                value={rcAreaDraft.size}
                                onChange={(e) =>
                                  setRcAreaDraft({ ...rcAreaDraft, size: Number(e.target.value) })
                                }
                                className="flex-1 accent-emerald-400 cursor-pointer h-1.5"
                              />
                              {LINE_SIZE_PRESETS.map((preset) => (
                                <button
                                  key={preset.value}
                                  type="button"
                                  data-testid={`rc-area-size-preset-${preset.value}`}
                                  onClick={() =>
                                    setRcAreaDraft({ ...rcAreaDraft, size: preset.value })
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${
                                    rcAreaDraft.size === preset.value
                                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                      : 'bg-slate-950 text-slate-300 border-slate-700'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              data-testid="rc-area-save-btn"
                              onClick={() => {
                                const orig = areas.find((a) => a.id === rcAreaDraft.id);
                                if (!orig) return;
                                const updated: TacticalArea = {
                                  ...orig,
                                  name: rcAreaDraft.name.trim() || orig.name,
                                  color: rcAreaDraft.color,
                                  size: rcAreaDraft.size,
                                  weight: rcAreaDraft.size,
                                };
                                onQuickUpdateArea?.(updated);
                                setRcSavedFeedback(`Area "${updated.name}" (${updated.size}px) tersimpan langsung!`);
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Simpan Edit Area</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onQuickDeleteArea?.(rcAreaDraft.id);
                                setContextMenu(null);
                              }}
                              className="py-1.5 px-2 rounded-lg bg-red-950/80 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 font-bold text-[10.5px]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Aksi Cepat Gambar Rute/Area, OpenTopoMap & Cetak */}
                <div className="bg-slate-900/75 border border-slate-800/90 rounded-xl p-2 space-y-1.5">
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={() => {
                        onSetActiveTool?.('draw_route');
                        onAddDraftRouteVertex?.(contextMenu.point);
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-cyan-500/20 border border-slate-800 text-[10px] font-semibold text-cyan-200 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span className="truncate">+Titik Rute</span>
                    </button>
                    <button
                      onClick={() => {
                        onSetActiveTool?.('draw_area');
                        onAddDraftAreaVertex?.(contextMenu.point);
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-emerald-500/20 border border-slate-800 text-[10px] font-semibold text-emerald-200 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">+Sudut Area</span>
                    </button>
                    <button
                      onClick={() => {
                        onMapSplitRoute?.(contextMenu.point);
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-purple-500/20 border border-slate-800 text-[10px] font-semibold text-purple-200 flex items-center gap-1"
                    >
                      <Split className="w-3 h-3 text-purple-400 shrink-0" />
                      <span className="truncate">Split Rute</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={() => {
                        onSummonProtractorAt?.(eRound, nRound);
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-amber-300 font-semibold flex items-center gap-1"
                    >
                      <Compass className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">Protractor</span>
                    </button>
                    <button
                      onClick={() => {
                        setRulerPoints([contextMenu.point]);
                        setTempRulerEnd(null);
                        onRulerChange(null);
                        onSetActiveTool?.('ruler');
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-sky-300 font-semibold flex items-center gap-1"
                    >
                      <Ruler className="w-3 h-3 text-sky-400 shrink-0" />
                      <span className="truncate">Ukur Jarak</span>
                    </button>
                    <button
                      onClick={() => {
                        onOpenCropPrintModal?.();
                        setContextMenu(null);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-amber-500/20 border border-slate-800 text-[10px] text-amber-200 font-semibold flex items-center gap-1"
                    >
                      <Printer className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">Cetak A4/A3</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <button
                      onClick={() => {
                        onToggleOnlineTopoOverlay?.();
                        setContextMenu(null);
                      }}
                      className="flex-1 py-1 px-2 rounded-lg bg-slate-950 hover:bg-emerald-950 border border-slate-800 text-[10px] font-semibold text-emerald-300 flex items-center gap-1"
                    >
                      <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {layers.showOnlineTopoOverlay || isOnlineTopoMap
                          ? 'Matikan OpenTopoMap'
                          : 'Aktifkan OpenTopoMap'}
                      </span>
                    </button>
                    <button
                      onClick={() => {
                        onOpenFeatureManagerAtTab?.('waypoints', {
                          waypointUtm: [eRound, nRound],
                        });
                        setContextMenu(null);
                      }}
                      className="py-1 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-300 font-semibold flex items-center gap-1"
                      title="Buka tabel lengkap GPX/KML jika diperlukan"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Tabel GPX/KML</span>
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          );
        })()}

      {/* ===================================================================== */}
      {/* ON-MAP PRINT BOUNDING BOX OVERLAY (PROPORSI KERTAS A4 / A3 DI ATAS PETA) */}
      {/* ===================================================================== */}
      {isPrintModeActive &&
        (() => {
          const vpW =
            containerRef.current?.clientWidth ||
            (typeof window !== 'undefined' ? window.innerWidth : 1280);
          const vpH =
            containerRef.current?.clientHeight ||
            (typeof window !== 'undefined' ? window.innerHeight - 80 : 760);
          const fixedScaleRatio = normalizeFixedTacticalPrintScale(printScaleRatio);
          const vpCenterInfo = resolveCurrentViewportCenterUtm();
          const effectiveBoxCenterUtm = printBoxCenterUtm || vpCenterInfo.centerUtm;
          const isOnlineOnly = Boolean(isOnlineTopoMap && !activeRasterMap);

          const printSpec = computeOnMapPrintBoundingBoxSpec({
            paperSize: printPaperSize,
            orientation: printOrientation,
            viewportWidth: vpW,
            viewportHeight: vpH,
            scaleRatio: fixedScaleRatio,
            centerUtm: effectiveBoxCenterUtm,
            isOnlineOnlyMode: isOnlineOnly,
            onlineCamera: onlineCamera || null,
            mapTransform,
            calibration,
            utmZone: vpCenterInfo.zone,
            hemisphere: vpCenterInfo.hemisphere,
            datum: currentDatum,
          });

          const currentPrintBoxSyncState = captureMainMapPrintBoxSyncState({
            paperSize: printPaperSize,
            orientation: printOrientation,
            scaleRatio: fixedScaleRatio,
            boxCenterUtm: effectiveBoxCenterUtm,
            viewportWidth: vpW,
            viewportHeight: vpH,
            isOnlineOnlyMode: isOnlineOnly,
            onlineCamera: onlineCamera || null,
            mapTransform,
            calibration,
            datum: currentDatum,
            onlineProvider: effectiveOnlineProvider,
            hasOnlineBasemap: Boolean(layerStackSpec.renderOnlineBasemap || isOnlineTopoMap),
            hasRasterOverlay: Boolean(layerStackSpec.renderRasterOverlay || mapImageSrc),
            rasterOpacity: effectiveRasterOpacity,
          });

          // Exact NW and SE coordinates of the locked Print Bounding Box (Paper Size x Scale)
          const lockedMinE = Math.round(
            effectiveBoxCenterUtm[0] - printSpec.groundWidthMeters / 2
          );
          const lockedMaxE = Math.round(
            effectiveBoxCenterUtm[0] + printSpec.groundWidthMeters / 2
          );
          const lockedMinN = Math.round(
            effectiveBoxCenterUtm[1] - printSpec.groundHeightMeters / 2
          );
          const lockedMaxN = Math.round(
            effectiveBoxCenterUtm[1] + printSpec.groundHeightMeters / 2
          );

          const nwGeo = utmToLatLon(
            lockedMinE,
            lockedMaxN,
            vpCenterInfo.zone,
            vpCenterInfo.hemisphere === 'S',
            currentDatum
          );
          const seGeo = utmToLatLon(
            lockedMaxE,
            lockedMinN,
            vpCenterInfo.zone,
            vpCenterInfo.hemisphere === 'S',
            currentDatum
          );

          const nwCoord = {
            easting: lockedMinE,
            northing: lockedMaxN,
            lat: Number(nwGeo.lat.toFixed(4)),
            lon: Number(nwGeo.lon.toFixed(4)),
          };
          const seCoord = {
            easting: lockedMaxE,
            northing: lockedMinN,
            lat: Number(seGeo.lat.toFixed(4)),
            lon: Number(seGeo.lon.toFixed(4)),
          };

          const handleStartPrintBoxDrag = (clientX: number, clientY: number) => {
            const startCenter: [number, number] = [
              effectiveBoxCenterUtm[0],
              effectiveBoxCenterUtm[1],
            ];
            const metersPerPxX =
              printSpec.groundWidthMeters / Math.max(1, printSpec.boxWidth);
            const metersPerPxY =
              printSpec.groundHeightMeters / Math.max(1, printSpec.boxHeight);

            const handleMove = (moveClientX: number, moveClientY: number) => {
              const dx = moveClientX - clientX;
              const dy = moveClientY - clientY;
              const nextE = Math.round(startCenter[0] + dx * metersPerPxX);
              const nextN = Math.round(startCenter[1] - dy * metersPerPxY);
              setPrintBoxCenterUtm([nextE, nextN]);
            };

            const onMouseMove = (ev: MouseEvent) => handleMove(ev.clientX, ev.clientY);
            const onTouchMove = (ev: TouchEvent) => {
              if (ev.touches.length > 0) {
                handleMove(ev.touches[0].clientX, ev.touches[0].clientY);
              }
            };
            const onEnd = () => {
              window.removeEventListener('mousemove', onMouseMove);
              window.removeEventListener('mouseup', onEnd);
              window.removeEventListener('touchmove', onTouchMove);
              window.removeEventListener('touchend', onEnd);
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onEnd);
            window.addEventListener('touchmove', onTouchMove, { passive: true });
            window.addEventListener('touchend', onEnd);
          };

          return (
            <div
              data-testid="on-map-print-bounding-box"
              data-paper-size={printPaperSize}
              data-orientation={printOrientation}
              data-aspect-ratio={String(printSpec.aspectRatio)}
              data-ground-width-m={String(printSpec.groundWidthMeters)}
              data-ground-height-m={String(printSpec.groundHeightMeters)}
              data-sync-center-utm={`${currentPrintBoxSyncState.centerUtm[0]},${currentPrintBoxSyncState.centerUtm[1]}`}
              data-sync-bounds-utm={`${lockedMinE},${lockedMinN},${lockedMaxE},${lockedMaxN}`}
              data-sync-scale={String(fixedScaleRatio)}
              data-sync-zoom={String(
                isOnlineOnly && onlineCamera
                  ? onlineCamera.zoom
                  : currentPrintBoxSyncState.zoom
              )}
              className="absolute inset-0 z-35 pointer-events-none select-none overflow-hidden"
            >
              {(() => {
                const hasUtmCoord = Boolean(layers.showNeatlineGrid);
              const hasGeoCoord = Boolean(layers.showGraticule);
              const activeCoordDisplayMode: 'UTM' | 'GEO' | 'BOTH' | 'NONE' =
                hasUtmCoord && hasGeoCoord
                  ? 'BOTH'
                  : hasUtmCoord
                    ? 'UTM'
                    : hasGeoCoord
                      ? 'GEO'
                      : 'NONE';

              const handleSelectPrintCoordMode = (mode: 'UTM' | 'GEO' | 'BOTH' | 'NONE') => {
                onUpdateLayers?.((prev) => ({
                  ...prev,
                  showNeatlineGrid: mode === 'UTM' || mode === 'BOTH',
                  showGraticule: mode === 'GEO' || mode === 'BOTH',
                }));
              };

              return (
                <>
                  {/* Top Interactive Print Mode Control Panel: Area Cetak Peta (anchored cleanly below top Header + Print sub-header) */}
                  <div
                    data-testid="on-map-print-toolbar"
                    data-top-offset-px={String(printToolbarTopOffsetPx)}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    style={{ top: `${printToolbarTopOffsetPx}px`, zIndex: 1000 }}
                    className="absolute inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[1000] pointer-events-auto bg-slate-950/95 border border-amber-400/80 rounded-2xl p-2.5 shadow-2xl flex flex-col gap-2 text-xs text-slate-100 sm:w-auto sm:max-w-[95vw] max-h-[calc(100dvh-140px)] overflow-y-auto"
                  >
                    {/* Header Row: Sticky Back Button + Title + Action Buttons */}
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          data-testid="on-map-print-back-to-map-btn"
                          onClick={() => (onClosePrintMode ? onClosePrintMode() : onOpenCropPrintModal?.())}
                          className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-extrabold text-[11px] flex items-center gap-1 shadow-md transition-colors shrink-0 cursor-pointer"
                          title={t('backToMap')}
                        >
                          <span>{t('backToMap')}</span>
                        </button>
                        <Printer className="w-4 h-4 text-amber-400 shrink-0 hidden sm:inline" />
                        <span className="font-bold text-amber-300 truncate">
                          Area Cetak Peta ({printPaperSize} • {printSpec.paperWidthMm}×{printSpec.paperHeightMm} mm)
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenFullPrintModal && (
                          <button
                            type="button"
                            data-testid="open-full-print-preview-modal-btn"
                            onClick={() => onOpenFullPrintModal(currentPrintBoxSyncState)}
                            className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center gap-1 shadow-md transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">Pratinjau &amp; Ekspor PDF/PNG (300 DPI)</span>
                            <span className="sm:hidden">Pratinjau &amp; Cetak</span>
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid="close-print-mode-btn"
                          onClick={() => (onClosePrintMode ? onClosePrintMode() : onOpenCropPrintModal?.())}
                          className="p-1 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="Tutup Mode Area Cetak"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Row 1: Kertas (A4/A3), Orientasi & Skala Baku (1:10.000, 1:25.000, 1:50.000) */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                      <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                        {/* Paper Size Switcher: A4 vs A3 */}
                        <div className="grid grid-cols-2 bg-slate-900 p-0.5 rounded-xl border border-slate-700 text-[11px] font-bold">
                          <button
                            type="button"
                            data-testid="print-box-size-a4"
                            onClick={() => {
                              onChangePrintPaperSize?.('A4');
                              applyPrintBoxFitBounds(
                                effectiveBoxCenterUtm,
                                'A4',
                                printOrientation,
                                fixedScaleRatio
                              );
                            }}
                            className={`px-2 py-1 rounded-lg transition-all cursor-pointer text-center ${
                              printPaperSize === 'A4'
                                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            Kertas A4
                          </button>
                          <button
                            type="button"
                            data-testid="print-box-size-a3"
                            onClick={() => {
                              onChangePrintPaperSize?.('A3');
                              applyPrintBoxFitBounds(
                                effectiveBoxCenterUtm,
                                'A3',
                                printOrientation,
                                fixedScaleRatio
                              );
                            }}
                            className={`px-2 py-1 rounded-lg transition-all cursor-pointer text-center ${
                              printPaperSize === 'A3'
                                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            Kertas A3
                          </button>
                        </div>

                        {/* Orientation Switcher: Landscape vs Portrait */}
                        <div className="grid grid-cols-2 bg-slate-900 p-0.5 rounded-xl border border-slate-700 text-[11px] font-bold">
                          <button
                            type="button"
                            data-testid="print-box-orientation-landscape"
                            onClick={() => {
                              onChangePrintOrientation?.('landscape');
                              applyPrintBoxFitBounds(
                                effectiveBoxCenterUtm,
                                printPaperSize,
                                'landscape',
                                fixedScaleRatio
                              );
                            }}
                            className={`px-2 py-1 rounded-lg transition-all cursor-pointer text-center ${
                              printOrientation === 'landscape'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            Landscape
                          </button>
                          <button
                            type="button"
                            data-testid="print-box-orientation-portrait"
                            onClick={() => {
                              onChangePrintOrientation?.('portrait');
                              applyPrintBoxFitBounds(
                                effectiveBoxCenterUtm,
                                printPaperSize,
                                'portrait',
                                fixedScaleRatio
                              );
                            }}
                            className={`px-2 py-1 rounded-lg transition-all cursor-pointer text-center ${
                              printOrientation === 'portrait'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            Portrait
                          </button>
                        </div>
                      </div>

                      {/* Fixed Tactical Scale Selector (ONLY 3 Options: 1:10.000, 1:25.000, 1:50.000) */}
                      <div
                        data-testid="print-box-scale-selector"
                        className="grid grid-cols-3 gap-1 bg-slate-900 p-0.5 rounded-xl border border-slate-700 text-[11px] font-bold"
                      >
                        {FIXED_TACTICAL_PRINT_SCALES.map((scaleVal) => (
                          <button
                            key={scaleVal}
                            type="button"
                            data-testid={`print-box-scale-${scaleVal}`}
                            onClick={() => {
                              onChangePrintScaleRatio?.(scaleVal);
                              applyPrintBoxFitBounds(
                                effectiveBoxCenterUtm,
                                printPaperSize,
                                printOrientation,
                                scaleVal
                              );
                            }}
                            className={`px-2.5 py-1 rounded-lg font-mono transition-all cursor-pointer text-center ${
                              fixedScaleRatio === scaleVal
                                ? 'bg-yellow-400 text-slate-950 shadow-2xs font-extrabold'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            1:{scaleVal.toLocaleString('id-ID')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Row 2: Consolidated Koordinat (Layar & Cetak) inside Area Cetak Peta */}
                    <div
                      data-testid="print-box-coord-selector"
                      className="flex flex-col sm:flex-row sm:items-center gap-1.5 bg-slate-900/90 px-2 py-1.5 rounded-xl border border-slate-800"
                    >
                      <span className="text-[10.5px] font-bold text-slate-300 shrink-0">
                        Koordinat (Layar &amp; Cetak):
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 flex-1">
                        <button
                          type="button"
                          data-testid="print-box-coord-utm"
                          onClick={() => handleSelectPrintCoordMode('UTM')}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            activeCoordDisplayMode === 'UTM'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Grid className="w-3 h-3 shrink-0" />
                          <span>UTM</span>
                        </button>
                        <button
                          type="button"
                          data-testid="print-box-coord-geo"
                          onClick={() => handleSelectPrintCoordMode('GEO')}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            activeCoordDisplayMode === 'GEO'
                              ? 'bg-sky-600 text-white shadow-2xs'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Compass className="w-3 h-3 shrink-0" />
                          <span>Geografis</span>
                        </button>
                        <button
                          type="button"
                          data-testid="print-box-coord-both"
                          onClick={() => handleSelectPrintCoordMode('BOTH')}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            activeCoordDisplayMode === 'BOTH'
                              ? 'bg-purple-600 text-white shadow-2xs'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Globe className="w-3 h-3 shrink-0" />
                          <span>Keduanya</span>
                        </button>
                        <button
                          type="button"
                          data-testid="print-box-coord-none"
                          onClick={() => handleSelectPrintCoordMode('NONE')}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            activeCoordDisplayMode === 'NONE'
                              ? 'bg-rose-600 text-white shadow-2xs'
                              : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <EyeOff className="w-3 h-3 shrink-0" />
                          <span>Tanpa Lat/Long</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Locked-Dimension A4 / A3 Print Bounding Box Frame (Drag-Only to Move Location, No Resize) */}
                  <div
                    data-testid="on-map-print-box-frame"
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      handleStartPrintBoxDrag(e.clientX, e.clientY);
                    }}
                    onTouchStart={(e) => {
                      if (e.touches.length !== 1) return;
                      e.stopPropagation();
                      handleStartPrintBoxDrag(e.touches[0].clientX, e.touches[0].clientY);
                    }}
                    title="Geser (drag/pan) kotak cetak untuk menentukan lokasi cetak (Dimensi dikunci sesuai Ukuran Kertas × Skala)"
                    style={{
                      left: `${printSpec.boxX}px`,
                      top: `${printSpec.boxY}px`,
                      width: `${printSpec.boxWidth}px`,
                      height: `${printSpec.boxHeight}px`,
                      boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.42)',
                    }}
                    className="absolute border-2 border-dashed border-amber-400 rounded-sm pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
                  >
                    {/* Inner Emerald Neatline Frame */}
                    <div className="absolute inset-2 border border-emerald-400/75 pointer-events-none" />

                    {/* 4 Static Corner Crop Marks (Non-resizable locked indicators) */}
                    <div className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t-4 border-l-4 border-amber-400 pointer-events-none" />
                    <div className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t-4 border-r-4 border-amber-400 pointer-events-none" />
                    <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b-4 border-l-4 border-amber-400 pointer-events-none" />
                    <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b-4 border-r-4 border-amber-400 pointer-events-none" />

                    {/* Center Reticle */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center opacity-80 pointer-events-none">
                      <div className="w-full h-[1.5px] bg-amber-400" />
                      <div className="h-full w-[1.5px] bg-amber-400 absolute" />
                    </div>

                    {/* Top-Left NW Corner Coordinate Badge */}
                    {activeCoordDisplayMode !== 'NONE' && (
                      <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-slate-950/90 border border-amber-400/60 text-[10px] font-mono text-amber-200 pointer-events-none">
                        NW:{' '}
                        {activeCoordDisplayMode === 'UTM'
                          ? `${nwCoord.easting}mE, ${nwCoord.northing}mN`
                          : activeCoordDisplayMode === 'GEO'
                            ? `${nwCoord.lat}°, ${nwCoord.lon}°`
                            : `${nwCoord.easting}mE, ${nwCoord.northing}mN (${nwCoord.lat}°, ${nwCoord.lon}°)`}
                      </div>
                    )}

                    {/* Bottom-Right SE Corner Coordinate Badge (stacked above bottom coverage badge) */}
                    {activeCoordDisplayMode !== 'NONE' && (
                      <div className="absolute bottom-9 right-3 px-2 py-0.5 rounded bg-slate-950/90 border border-emerald-400/60 text-[10px] font-mono text-emerald-200 pointer-events-none">
                        SE:{' '}
                        {activeCoordDisplayMode === 'UTM'
                          ? `${seCoord.easting}mE, ${seCoord.northing}mN`
                          : activeCoordDisplayMode === 'GEO'
                            ? `${seCoord.lat}°, ${seCoord.lon}°`
                            : `${seCoord.easting}mE, ${seCoord.northing}mN (${seCoord.lat}°, ${seCoord.lon}°)`}
                      </div>
                    )}

                    {/* Bottom-Left Locked Print Coverage Info Badge */}
                    <div
                      data-testid="on-map-print-box-coverage-badge"
                      className="absolute bottom-2.5 left-3 right-3 px-2 py-0.5 rounded bg-slate-950/90 border border-slate-700 text-[10px] font-mono text-slate-200 pointer-events-none truncate"
                    >
                      BOUNDING BOX CETAK {printPaperSize} ({printOrientation.toUpperCase()}) • Skala 1:{fixedScaleRatio.toLocaleString('id-ID')} • Cakupan: {printSpec.groundWidthMeters.toLocaleString('id-ID')} m × {printSpec.groundHeightMeters.toLocaleString('id-ID')} m (Geser kotak untuk mengatur lokasi)
                    </div>
                  </div>
                </>
              );
            })()
          }
        </div>
      );
    })()}

      {/* Universal Search Temporary Destination Marker & Crosshair */}
      {searchDestinationTarget && (() => {
        const cw =
          containerRef.current?.clientWidth ||
          (typeof window !== 'undefined' ? window.innerWidth : 1280);
        const ch =
          containerRef.current?.clientHeight ||
          (typeof window !== 'undefined' ? window.innerHeight - 80 : 720);

        let destScreen = { x: cw / 2, y: ch / 2 };
        if (isOnlineTopoMap && onlineCamera) {
          destScreen = onlineCameraLatLonToScreen(
            searchDestinationTarget.lat,
            searchDestinationTarget.lon,
            onlineCamera,
            cw,
            ch
          );
        } else {
          const [px, py] = utmToPixel(
            searchDestinationTarget.utmEasting,
            searchDestinationTarget.utmNorthing,
            calibration
          );
          destScreen = mapToScreen(px, py);
        }

        const isVisibleInViewport =
          destScreen.x >= -120 &&
          destScreen.x <= cw + 120 &&
          destScreen.y >= -120 &&
          destScreen.y <= ch + 120;

        if (!isVisibleInViewport) return null;

        return (
          <div
            data-testid="universal-search-destination-marker"
            data-lat={String(searchDestinationTarget.lat)}
            data-lon={String(searchDestinationTarget.lon)}
            data-utm-easting={String(searchDestinationTarget.utmEasting)}
            data-utm-northing={String(searchDestinationTarget.utmNorthing)}
            data-interactive-ui="true"
            style={{
              left: `${destScreen.x}px`,
              top: `${destScreen.y}px`,
              zIndex: 38,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto select-none flex flex-col items-center"
          >
            {/* Pulsing Tactical Crosshair Reticle */}
            <div className="relative flex items-center justify-center w-12 h-12 pointer-events-none">
              <div className="absolute inset-0 rounded-full border-2 border-rose-500/80 animate-ping" />
              <div className="w-10 h-10 rounded-full border-2 border-rose-500 bg-rose-500/15 shadow-lg flex items-center justify-center">
                <div className="w-8 h-[1.5px] bg-rose-500 absolute" />
                <div className="h-8 w-[1.5px] bg-rose-500 absolute" />
                <div className="w-2.5 h-2.5 rounded-full bg-rose-600 border-2 border-white shadow-sm z-10" />
              </div>
            </div>

            {/* Destination Callout Card below Crosshair */}
            <div className="mt-1 bg-slate-900/95 text-white border border-rose-500/70 rounded-xl shadow-2xl px-2.5 py-1.5 text-[11px] max-w-[260px] flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                  <span className="truncate">{searchDestinationTarget.label}</span>
                </span>
                {onClearSearchDestination && (
                  <button
                    type="button"
                    data-testid="universal-search-marker-close-btn"
                    onClick={onClearSearchDestination}
                    title="Hapus Marker Sementara"
                    className="p-0.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="font-mono text-[10px] text-slate-300 leading-tight">
                <div>
                  Lat/Lon: {searchDestinationTarget.lat.toFixed(5)}°,{' '}
                  {searchDestinationTarget.lon.toFixed(5)}°
                </div>
                <div className="text-emerald-300">
                  UTM {searchDestinationTarget.utmZone}
                  {searchDestinationTarget.hemisphere}: {searchDestinationTarget.utmEasting}mE,{' '}
                  {searchDestinationTarget.utmNorthing}mN
                </div>
              </div>
              {onSaveSearchDestinationAsWaypoint && (
                <button
                  type="button"
                  data-testid="universal-search-marker-save-wp-btn"
                  onClick={() => onSaveSearchDestinationAsWaypoint(searchDestinationTarget)}
                  className="mt-0.5 w-full py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Simpan Jadi Waypoint</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* GPS Telemetry Callout Pop-up inside unrotated .leaflet-control-container (Respects Persistent Pop-Up Toggle State & Stays Upright at 0deg) */}
      {gpsLocation && isGpsActive && isGpsPopupOpen && (() => {
        const cw = containerRef.current?.clientWidth || containerSize.width || 1280;
        const ch = containerRef.current?.clientHeight || containerSize.height || 720;
        const hasRasterOverlayNow = Boolean(
          activeRasterMap !== null || (!isOnlineTopoMap && Boolean(mapImageSrc))
        );
        const useOnlineCameraProjection = Boolean(
          isOnlineTopoMap && !hasRasterOverlayNow && onlineCamera
        );

        let gpsScreen = { x: cw / 2, y: ch / 2 };
        if (useOnlineCameraProjection && onlineCamera) {
          gpsScreen = onlineCameraLatLonToScreen(
            gpsLocation.latitude,
            gpsLocation.longitude,
            onlineCamera,
            cw,
            ch
          );
        } else {
          const [calEasting, calNorthing] = latLonToUtm(
            gpsLocation.latitude,
            gpsLocation.longitude,
            calibration.zone || 49,
            (calibration.hemisphere || 'S') !== 'N',
            currentDatum
          );
          const [px, py] = utmToPixel(calEasting, calNorthing, calibration);
          gpsScreen = mapToScreen(px, py);
        }

        const radiusPx = computeGpsAccuracyRadiusPixels(
          gpsLocation.latitude,
          gpsLocation.accuracy,
          {
            isOnlineTopoMap: useOnlineCameraProjection,
            onlineZoom: onlineCamera?.zoom ?? 16,
            calibration,
            rasterScale: mapTransform.scale,
          }
        );

        const isVisibleInViewport =
          gpsScreen.x >= -(radiusPx + 180) &&
          gpsScreen.x <= cw + radiusPx + 180 &&
          gpsScreen.y >= -(radiusPx + 180) &&
          gpsScreen.y <= ch + radiusPx + 180;

        if (!isVisibleInViewport) return null;

        const handleDismissPopup = onDismissGpsPopup || onClearGpsLocation;
        const popupOffsetY = Math.max(24, Math.min(radiusPx + 8, 84));

        return (
          <div
            data-testid="gps-telemetry-popup"
            style={{
              left: `${gpsScreen.x}px`,
              top: `${gpsScreen.y + popupOffsetY}px`,
              transform: 'translateX(-50%)',
              transformOrigin: 'top center',
              zIndex: 1000,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute pointer-events-auto bg-slate-900/95 text-white border border-blue-500/80 rounded-xl shadow-2xl px-2.5 py-1.5 text-[11px] w-[255px] flex flex-col gap-1 z-[1000]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sky-300 truncate flex items-center gap-1">
                <LocateFixed className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">LOKASI GPS SAYA</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {onOpenGpsTelemetry ? (
                  <button
                    type="button"
                    data-testid="gps-callout-telemetry-badge-btn"
                    onClick={onOpenGpsTelemetry}
                    title="Buka Telemetri Lengkap (HDOP, Satelit, & Waktu Kunci)"
                    className="px-1.5 py-0.5 rounded bg-blue-500/20 hover:bg-blue-500/40 border border-blue-400/40 text-[9.5px] font-mono font-bold text-blue-200 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Radio className="w-2.5 h-2.5 text-sky-300" />
                    <span>HDOP {gpsLocation.hdop}</span>
                  </button>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-400/40 text-[9.5px] font-mono font-bold text-blue-200 shrink-0">
                    ±{Math.round(gpsLocation.accuracy)} m
                  </span>
                )}
                {handleDismissPopup && (
                  <button
                    type="button"
                    data-testid="gps-location-clear-btn"
                    onClick={handleDismissPopup}
                    title="Tutup Pop-up Telemetri GPS"
                    className="p-0.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <div className="font-mono text-[10px] text-slate-300 leading-tight">
              <div>
                Lat/Lon: {gpsLocation.latitude.toFixed(6)}°, {gpsLocation.longitude.toFixed(6)}°
              </div>
              <div className="text-emerald-300">
                UTM {gpsLocation.utmZone}
                {gpsLocation.hemisphere}: {gpsLocation.utmEasting}mE, {gpsLocation.utmNorthing}mN (Akurasi ±{Math.round(gpsLocation.accuracy)}m)
              </div>
            </div>
            {onOpenGpsTelemetry && (
              <button
                type="button"
                data-testid="gps-callout-detail-btn"
                onClick={onOpenGpsTelemetry}
                className="w-full py-1 px-2 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 text-sky-300 font-bold text-[10px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-blue-500/30"
              >
                <Radio className="w-3 h-3 text-sky-400" />
                <span>Detail Telemetri &amp; Kualitas Sinyal (HDOP)</span>
              </button>
            )}
            <div className="flex items-center gap-1.5 mt-0.5">
              {onSaveGpsLocationAsWaypoint && (
                <button
                  type="button"
                  data-testid="gps-location-save-wp-btn"
                  onClick={() => onSaveGpsLocationAsWaypoint(gpsLocation)}
                  className="flex-1 py-1 px-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Simpan Waypoint</span>
                </button>
              )}
              {handleDismissPopup && (
                <button
                  type="button"
                  data-testid="gps-popup-done-btn"
                  onClick={handleDismissPopup}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[10px] transition-colors cursor-pointer border border-slate-700"
                >
                  Tutup
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* GPS LocationError Subtle UI Toast / Alert */}
      {gpsLocationError && (
        <div
          role="alert"
          data-testid="gps-location-error-toast"
          data-error-code={String(gpsLocationError.code)}
          data-interactive-ui="true"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{ zIndex: 1000 }}
          className="absolute bottom-20 left-3 right-16 sm:left-auto sm:right-18 sm:w-96 z-[1000] pointer-events-auto bg-slate-900/95 border border-rose-500/80 text-white rounded-2xl shadow-2xl p-3 flex items-start gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div className="w-7 h-7 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-rose-300">
                Peringatan Sinyal / Akses GPS
              </span>
              {onClearGpsLocationError && (
                <button
                  type="button"
                  data-testid="gps-location-error-dismiss-btn"
                  onClick={onClearGpsLocationError}
                  title="Tutup Peringatan GPS"
                  className="p-0.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-200 leading-snug mt-0.5">
              {gpsLocationError.message}
            </p>
            {onTriggerLocateMe && (
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  data-testid="gps-location-error-retry-btn"
                  onClick={onTriggerLocateMe}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Coba Lagi (Locate Me)</span>
                </button>
                {onOpenGpsTelemetry && (
                  <button
                    type="button"
                    data-testid="gps-location-error-telemetry-btn"
                    onClick={onOpenGpsTelemetry}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer border border-slate-700"
                  >
                    <HelpCircle className="w-3 h-3 text-amber-400" />
                    <span>Panduan Sinyal GPS</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Map Footer Attribution (Non-intrusive, always visible when online basemap is rendered) */}
      {(layerStackSpec.renderOnlineBasemap || isOnlineTopoMap) && (
        <div
          data-testid="map-footer-attribution"
          data-provider={effectiveOnlineProvider}
          className="absolute bottom-1 left-2 z-[28] pointer-events-none select-none px-1.5 py-0.5 rounded bg-slate-950/65 text-[9.5px] font-mono text-slate-200/90 max-w-[72vw] truncate"
        >
          {effectiveOnlineProvider === 'terrain_hillshade'
            ? '© Esri — World Hillshade & World Topo Map (USGS, NOAA)'
            : effectiveOnlineProvider === 'rbi_big'
            ? '© Badan Informasi Geospasial (BIG) — Rupabumi Indonesia'
            : effectiveOnlineProvider === 'esri_world_imagery'
            ? '© Esri, Maxar, Earthstar Geographics, GIS User Community'
            : '© OpenTopoMap (CC-BY-SA) • © OpenStreetMap contributors, SRTM'}
          {effectiveShowTerrainHillshade && effectiveOnlineProvider !== 'terrain_hillshade'
            ? ' • © Esri World Hillshade'
            : ''}
          {effectiveShowWaymarkedTrails
            ? ' • © Waymarked Trails (CC-BY-SA)'
            : ''}
        </div>
      )}

      {/* Romer and Children Overlays */}
      {children}
      </div>
    </div>
  );
};

export const TacticalMapCanvas = React.memo(TacticalMapCanvasComponent);
export const MapContainer = TacticalMapCanvas;

