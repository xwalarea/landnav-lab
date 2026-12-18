import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { TacticalMapCanvas } from './components/TacticalMapCanvas';
import { MapErrorBoundary } from './components/MapErrorBoundary';
import { RomerOverlay } from './components/RomerOverlay';
import { SidebarRomerHud } from './components/SidebarRomerHud';
import { StatusBar } from './components/StatusBar';
import { AvenzaCoordinateBar } from './components/AvenzaCoordinateBar';
import { RomerSimulatorModal } from './components/RomerSimulatorModal';
import { PythonDesktopModal } from './components/PythonDesktopModal';
import { FileImportModal } from './components/FileImportModal';
import { HelpModal } from './components/HelpModal';
import { MapEmptyState } from './components/MapEmptyState';

const Map3DModalLazy = React.lazy(() => import('./components/Map3DModal'));
import {
  Plus,
  Minus,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  MapPin,
  Route,
  Pentagon,
  Scissors,
  Split,
  GitCommitHorizontal,
  Trash2,
  Check,
  Undo2,
  SlidersHorizontal,
  GraduationCap,
  ChevronUp,
  LocateFixed,
  Navigation2,
  Hand,
  Ruler,
  X,
  Camera,
} from 'lucide-react';
import {
  ActiveTool,
  MapLayerConfig,
  RomerState,
  RulerMeasurement,
  ProtractorAngleData,
  KmlFeature,
  MapWaypoint,
  TacticalPoint,
  MapCatalogItem,
  GeodeticDatum,
  TacticalRoute,
  TacticalArea,
  RouteVertex,
  DrawnRouteSlopeSegment,
  DrawnRouteSlopeSummary,
  MapOrientationMode,
} from './types/map';
import {
  CLAKET_CALIBRATION,
  computeRomerReading,
  utmToLatLon,
  utmToPixel,
  pixelToUtm,
  RomerReading,
  calculateUtmDistance,
  formatRulerTooltipLabel,
  calculateRouteMetrics,
  splitRouteAtPoint,
  cutRouteSegment,
  divideRouteByInterval,
  subdivideRouteIntoMarkedSegments,
  eraseRouteVertex,
  calculatePolygonAreaAndPerimeter,
  WholeVectorHitResult,
  getInitialActiveMapState,
  getInitialDualMapState,
  isLandingPageEmptyState,
  clampRasterOpacity,
  getInitialLayerConfig,
  computeOpenTopoInitialCamera,
  interpolateFlyToCamera,
  INDONESIA_DEFAULT_VIEW,
  GLOBAL_DEFAULT_VIEW,
  loadInitialAppCamera,
  saveLastAppCamera,
  resolveRecenterButtonBottomClass,
  resolveToggleSidebarsButtonPositionClass,
  DEFAULT_MAP_INTERACTION_OPTIONS,
  LOCKED_VIEWPORT_META_CONTENT,
  zoomOnlineCameraAtPoint,
  latLonToUtm,
  onlineCameraScreenBoundsToUtm,
  createCustomOpenTopoMapCalibration,
  captureMainMapPrintBoxSyncState,
  MainMapPrintBoxSyncState,
  FixedTacticalPrintScale,
  PrintPaperSize,
  computeWaypointViewJumpState,
  sanitizeCorruptedSpatialData,
  validateMapCatalogEntry,
  computeNewProjectBlankState,
  fetchDemElevationMeters,
  UniversalSearchDestinationTarget,
  UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM,
  GpsLocateOptions,
  DEFAULT_GPS_LOCATE_OPTIONS,
  GpsLocationFoundEvent,
  GpsLocationErrorEvent,
  createLeafletGeolocationController,
  createGpsPopupToggleController,
  createGpsOnOffRecenterController,
  GPS_PRE_MISSION_OFFLINE_PROMPT_TEXT,
  shouldShowGpsPreMissionPrompt,
  markGpsPreMissionPromptShown,
  detectUtmZoneFromLatLon,
  resolveCompassHeadingFromOrientation,
  smoothCompassHeading,
  createCompassHeadingFilterController,
  DEFAULT_COMPASS_LOW_PASS_ALPHA,
  DEFAULT_COMPASS_DEADBAND_DEG,
  DEFAULT_COMPASS_UI_THROTTLE_MS,
  requestDeviceOrientationPermission,
  isDesktopLearningEnvironment,
  shouldToggleSidebarsOnMapTap,
  RIGHT_SIDEBAR_MAP_TOOLS,
  computeRightSidebarToolsMenuState,
} from './utils/geo';
import {
  PRINT_PAPER_SIZE_STORAGE_KEY,
  normalizePrintPaperSize,
  readSafeInitialPrintPaperSize,
} from './utils/printLayoutSpec';
import {
  GPS_AUTO_FOLLOW_PAN_OPTIONS,
  evaluateGpsCameraFollowAction,
  resolveLiveHeadingForHeadingUp,
  resolveLokasiButtonTransition,
} from './utils/gpsAutoFollow';
import { Capacitor } from '@capacitor/core';
import {
  MobileCrosshairPlottingBar,
  detectIsTouchOrNative,
  isCrosshairPlottingTool,
} from './components/MobileCrosshairPlottingBar';
import { TrailFieldSafetyWarningCard } from './components/TrailFieldSafetyWarningCard';
import {
  deleteWaypointPhotos,
  deleteWaypointPhotosBatch,
  clearAllWaypointPhotos,
} from './services/waypointPhotoStorage';
import {
  hydrateLicenseStateFromStorage,
  isPrintPaperSizeAllowed,
  isProActiveSync,
  useLicenseStatus,
} from './services/licenseService';
import {
  MobileFloatingZoomHud,
  MobileFloatingZoomHudHandle,
} from './components/MobileFloatingZoomHud';
import { normalizePolygonLatLonCoordinates } from './utils/kmlParser';
import {
  createGlobalOnlineBasemapItem,
  getAllMaps,
  getStoredCustomMapsAsync,
  deleteCustomMap,
  purgeInvalidMapsAndClearGarbageAsync,
  revokeBlobUrlSafely,
} from './data/mapCatalog';
import {
  deleteMapFromUnifiedCatalog,
  deleteTilePack,
} from './utils/mapStorage';
import {
  clearOfflinePackTileImageCache,
  formatOfflineTilePackBadge,
} from './utils/offlineTileLayer';
import {
  renderPdfFileToRaster,
  resolveDefaultRasterImportDpi,
} from './utils/geoPdfRenderer';
import { MapManagerModal } from './components/MapManagerModal';
import { RasterGeoreferencerModal } from './components/RasterGeoreferencerModal';
import { RectifyModal, PendingRectifyRasterData } from './components/RectifyModal';
import { CoordinateInspectorModal } from './components/CoordinateInspectorModal';
import { DeclinationCalculatorModal } from './components/DeclinationCalculatorModal';
import { OfflineManagerModal } from './components/OfflineManagerModal';
import { MapCropPrintModal } from './components/MapCropPrintModal';
import { ProjectManagerModal } from './components/ProjectManagerModal';
import { LandnavProjectRecord } from './utils/projectStorage';
import {
  TacticalFeatureManagerModal,
  FeatureManagerTab,
} from './components/TacticalFeatureManagerModal';
import { StartupDisclaimerModal } from './components/StartupDisclaimerModal';
import { UniversalSearchBar } from './components/UniversalSearchBar';
import { GpsTelemetryModal } from './components/GpsTelemetryModal';
import { GpsPreMissionPromptModal } from './components/GpsPreMissionPromptModal';
import { TracklogRecorderHud } from './components/TracklogRecorderHud';
import { exportTacticalDataToGpx, exportTacticalDataToKml } from './utils/kmlParser';
import {
  TracklogSessionSnapshot,
  QuickWaypointSnapshot,
  RecordedSessionWaypoint,
  createInitialTracklogSession,
  transitionTracklogState,
  processIncomingTracklogFix,
  generateUnifiedTracklogGpx11Xml,
  convertTracklogSessionToTacticalRoute,
  isTracklogRoute,
  shouldRenderRouteForLayers,
  shouldRenderAreaForLayers,
  shouldRenderKmlFeatureForLayers,
  saveTracklogSessionToStorage,
  loadTracklogSessionFromStorage,
  clearTracklogSessionFromStorage,
} from './utils/tracklogEngine';
import { startTracking, stopTracking } from './services/locationService';
import { exportTextFile } from './services/fileExportService';
import {
  registerAndroidPrintStudioBackHandler,
  exitAndroidApp,
  subscribeNativeExportFeedback,
  shareNativeExportedFile,
  NativeExportFeedbackEvent,
} from './services/fileExportService';
import { NavigateToModalAndHud } from './components/NavigateToModalAndHud';
import { ElevationProfileSheet } from './components/ElevationProfileSheet';
import { TrackBottomSheet } from './components/TrackBottomSheet';
import { WaypointBottomSheet } from './components/WaypointBottomSheet';
import { AreaBottomSheet } from './components/AreaBottomSheet';
import { ElevationScrubMapMarkerState } from './utils/elevationProfileMarker';
import {
  NaismithPaceProfile,
  calculateNaismithTime,
  getStoredNaismithProfile,
  isValidNaismithPaceProfile,
} from './utils/naismith';
import {
  NavigationTarget,
  DirectNavigationSlopeAnalysis,
  NavigateToPathMode,
  SafePathComputationResult,
  RouteTopographyAnalysis,
  SAFE_PATH_DISTANCE_GUARD_TOAST,
  buildSortedNavigationTargetsList,
  computeLiveNavigationTelemetry,
  computeDirectNavigationSlopeAnalysis,
  checkSafePathDistanceGuard,
  computeSafePathAsync,
  computeTacticalTurnGuidance,
  computeDrawnRouteSlopeAnalysis,
  computeTracklogDemSlopeAnalysis,
  DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS,
  analyzeRouteTopography,
  formatSurfaceDistance3D,
  DemSourcePref,
  DEM_SOURCE_PREF_CHANGED_EVENT,
  getStoredDemSourcePref,
  isValidDemSourcePref,
} from './utils/navigateToEngine';
import {
  RoutingMode,
  NavigateToRoutingMode,
  RouteSegmentResult,
  RouteBuilderSegmentState,
  RouteBuilderAnchorPoint,
  getRouteSegment,
  createInitialRouteBuilderSegmentState,
  getLastRouteBuilderAnchor,
  appendSegmentToRouteBuilderState,
  undoRouteBuilderLastSegment,
  flattenRouteBuilderStateToVertices,
  buildSnappedNavTurnPoints,
  shouldIgnoreMicroAnchorTap,
  hasTrailGeneratedSegmentInRouteBuilder,
  MIN_ROUTE_ANCHOR_SPACING_METERS,
} from './services/routingService';
import {
  useSettings,
  shouldEnableScreenWakeLock,
  getTracklogRecordingProfileConfig,
} from './services/settingsService';
import {
  runOneTimeLegacyGeospatialPurge,
  purgeLegacyDemoDataFromIndexedDb,
} from './utils/legacyDataCleanup';

const ultraHdPdfCache = new Map<string, string>();

// Run one-time legacy storage purge synchronously on module load before reading geospatial state
runOneTimeLegacyGeospatialPurge();

export default function App() {
  // 1. PEMISAHAN STATE (BASEMAP vs OVERLAY) & HAPUS PETA AKTIF BAWAAN:
  // Buat state terpisah untuk peta online (`activeOnlineMap`) dan peta raster (`activeRasterMap`).
  // Kedua jenis peta ini bisa aktif secara bersamaan maupun sendirian. State awal keduanya null.
  const [allMaps, setAllMaps] = useState<MapCatalogItem[]>(() => getAllMaps());
  const [activeOnlineMap, setActiveOnlineMap] = useState<MapCatalogItem | null>(
    () => getInitialDualMapState<MapCatalogItem>().activeOnlineMap
  );
  const [activeRasterMap, setActiveRasterMap] = useState<MapCatalogItem | null>(
    () => getInitialDualMapState<MapCatalogItem>().activeRasterMap
  );
  const [rasterOpacity, setRasterOpacity] = useState<number>(
    () => getInitialDualMapState<MapCatalogItem>().rasterOpacity
  );

  // Derived primary map reference: Raster Map takes coordinate/calibration priority when active;
  // otherwise falls back to activeOnlineMap.
  const activeMapItem = activeRasterMap ?? activeOnlineMap;
  const isEmptyLandingState = isLandingPageEmptyState(activeOnlineMap, activeRasterMap);
  const isOnlineOnlyMode = Boolean(activeOnlineMap && !activeRasterMap);

  const [mapImageSrc, setMapImageSrc] = useState<string>(
    () => getInitialActiveMapState().mapImageSrc
  );
  const [mapTitle, setMapTitle] = useState<string>(
    () => getInitialActiveMapState().mapTitle
  );
  const [isMapLoaded, setIsMapLoaded] = useState<boolean>(
    () => getInitialActiveMapState().isMapLoaded
  );
  const [activeTool, setActiveTool] = useState<ActiveTool>('pan');
  const [kmlFeatures, setKmlFeatures] = useState<KmlFeature[]>([]);
  const [isMapManagerOpen, setIsMapManagerOpen] = useState(false);
  const [isOfflineManagerOpen, setIsOfflineManagerOpen] = useState(false);

  const { settings, t } = useSettings();
  const activeUnits = settings.units;
  const recordingProfileRef = useRef(settings.recordingProfile);
  recordingProfileRef.current = settings.recordingProfile;

  // One-time async cleanup of any legacy demo landmarks inside IndexedDB custom maps
  useEffect(() => {
    void purgeLegacyDemoDataFromIndexedDb();
  }, []);

  // Startup camera: restore user's last saved position or clean neutral global view (0°, 0°, zoom 2) without Indonesia auto-lock
  const [onlineCamera, setOnlineCamera] = useState<{
    centerLat: number;
    centerLon: number;
    zoom: number;
  }>(() => {
    const initialCam = loadInitialAppCamera();
    return {
      centerLat: initialCam.centerLat,
      centerLon: initialCam.centerLon,
      zoom: initialCam.zoom,
    };
  });
  const [isFlyingToCamera, setIsFlyingToCamera] = useState<boolean>(false);
  const onlineCameraRef = useRef(onlineCamera);
  onlineCameraRef.current = onlineCamera;

  useEffect(() => {
    saveLastAppCamera(onlineCamera);
  }, [onlineCamera]);

  const activeCalibration = activeRasterMap?.calibration ?? activeOnlineMap?.calibration ?? CLAKET_CALIBRATION;
  const activeMapId = activeMapItem?.id ?? '';

  // Custom Waypoints, Per-Map Editable Landmarks, Routes/Tracklogs, and Polygon Areas State
  // Strictly empty [] by default — NEVER auto-reseed demo or sample geospatial data.
  const [customWaypoints, setCustomWaypoints] = useState<MapWaypoint[]>(() => {
    runOneTimeLegacyGeospatialPurge();
    try {
      const saved = localStorage.getItem('landnav_custom_waypoints_v1');
      const raw = saved ? JSON.parse(saved) : [];
      return sanitizeCorruptedSpatialData({ waypoints: raw }).waypoints;
    } catch {
      return [];
    }
  });

  const [mapLandmarksByMapId, setMapLandmarksByMapId] = useState<Record<string, MapWaypoint[]>>(() => {
    try {
      const saved = localStorage.getItem('landnav_map_landmarks_v1');
      const raw = saved ? JSON.parse(saved) : {};
      return sanitizeCorruptedSpatialData({ landmarksByMapId: raw }).landmarksByMapId;
    } catch {
      return {};
    }
  });

  const [routes, setRoutes] = useState<TacticalRoute[]>(() => {
    try {
      const saved = localStorage.getItem('landnav_tactical_routes_v1');
      const raw = saved ? JSON.parse(saved) : [];
      return sanitizeCorruptedSpatialData({ routes: raw }).routes;
    } catch {
      return [];
    }
  });

  const [areas, setAreas] = useState<TacticalArea[]>(() => {
    try {
      const saved = localStorage.getItem('landnav_tactical_areas_v1');
      const raw = saved ? JSON.parse(saved) : [];
      return sanitizeCorruptedSpatialData({ areas: raw }).areas;
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('landnav_custom_waypoints_v1', JSON.stringify(customWaypoints));
    } catch {
      // ignore storage quota errors
    }
  }, [customWaypoints]);

  useEffect(() => {
    try {
      localStorage.setItem('landnav_map_landmarks_v1', JSON.stringify(mapLandmarksByMapId));
    } catch {
      // ignore storage quota errors
    }
  }, [mapLandmarksByMapId]);

  useEffect(() => {
    try {
      localStorage.setItem('landnav_tactical_routes_v1', JSON.stringify(routes));
    } catch {
      // ignore storage quota errors
    }
  }, [routes]);

  useEffect(() => {
    try {
      localStorage.setItem('landnav_tactical_areas_v1', JSON.stringify(areas));
    } catch {
      // ignore storage quota errors
    }
  }, [areas]);

  // Active map's editable landmarks (only loaded when a map is active and showWaypoints is true, or FeatureManager is open)
  const [isFeatureManagerOpen, setIsFeatureManagerOpen] = useState(false);

  // Layer Visibility — Default ALL FALSE (unchecked) so initial Landing Page load is ultra-lightweight
  const [layers, setLayers] = useState<MapLayerConfig>(() => getInitialLayerConfig());
  const prevOnlineProviderForContourRef = useRef<string | null>(null);
  useEffect(() => {
    const nextProvider = activeOnlineMap?.onlineTileProvider ?? null;
    const prevProvider = prevOnlineProviderForContourRef.current;
    if (nextProvider !== prevProvider) {
      prevOnlineProviderForContourRef.current = nextProvider;
      if (nextProvider === 'rbi_big') {
        setLayers((prev) => ({
          ...prev,
          showOnlineTopoOverlay: true,
          showContourOverlay: true,
        }));
      } else if (prevProvider === 'rbi_big') {
        setLayers((prev) => ({
          ...prev,
          showContourOverlay: false,
        }));
      }
    }
  }, [activeOnlineMap?.onlineTileProvider]);

  const currentMapLandmarks = useMemo<MapWaypoint[]>(() => {
    if (!activeMapItem || (!layers.showWaypoints && !isFeatureManagerOpen)) return [];
    const customList = mapLandmarksByMapId[activeMapItem.id];
    if (customList) return customList;
    return (activeMapItem.landmarks || []).map((lm) => ({
      ...lm,
      isCustom: false,
      visible: lm.visible !== false,
    }));
  }, [mapLandmarksByMapId, activeMapItem, layers.showWaypoints, isFeatureManagerOpen]);

  const handleAddLandmark = useCallback(
    (wp: MapWaypoint) => {
      if (!activeMapItem) return;
      setMapLandmarksByMapId((prev) => {
        const existing = prev[activeMapItem.id] ?? (activeMapItem.landmarks || []);
        return {
          ...prev,
          [activeMapItem.id]: [{ ...wp, isCustom: false, visible: wp.visible !== false }, ...existing],
        };
      });
    },
    [activeMapItem]
  );

  const handleUpdateLandmark = useCallback(
    (wp: MapWaypoint) => {
      if (!activeMapItem) return;
      setMapLandmarksByMapId((prev) => {
        const existing = prev[activeMapItem.id] ?? (activeMapItem.landmarks || []);
        return {
          ...prev,
          [activeMapItem.id]: existing.map((item) =>
            item.id === wp.id ? { ...wp, isCustom: false } : item
          ),
        };
      });
    },
    [activeMapItem]
  );

  const handleDeleteLandmark = useCallback(
    (id: string) => {
      if (!activeMapItem) return;
      setMapLandmarksByMapId((prev) => {
        const existing = prev[activeMapItem.id] ?? (activeMapItem.landmarks || []);
        return {
          ...prev,
          [activeMapItem.id]: existing.filter((item) => item.id !== id),
        };
      });
      void deleteWaypointPhotos(id);
    },
    [activeMapItem]
  );

  const handleResetDefaultLandmarks = useCallback(() => {
    if (!activeMapItem) return;
    setMapLandmarksByMapId((prev) => {
      const next = { ...prev };
      delete next[activeMapItem.id];
      return next;
    });
    setCanvasCadToast('Titik Landmark peta dikembalikan ke daftar bawaan.');
  }, [activeMapItem]);

  // Combined waypoints (only computed when showWaypoints is true or FeatureManager is open)
  const combinedWaypoints = useMemo(
    () =>
      layers.showWaypoints || isFeatureManagerOpen
        ? [...customWaypoints, ...currentMapLandmarks]
        : [],
    [customWaypoints, currentMapLandmarks, layers.showWaypoints, isFeatureManagerOpen]
  );

  // Active Drafts & Selection for Tactical Feature Manager & Map CAD Tools
  const [featureManagerTab, setFeatureManagerTab] = useState<FeatureManagerTab>('waypoints');
  const [pendingWaypointUtm, setPendingWaypointUtm] = useState<[number, number] | null>(null);
  const [pendingWaypointId, setPendingWaypointId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);
  const selectedRouteId = selectedTrackId;
  const setSelectedRouteId = setSelectedTrackId;
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);

  const handleSelectTrackFromMap = useCallback((trackId: string | null) => {
    if (trackId) {
      setSelectedWaypointId(null);
      setSelectedAreaId(null);
    }
    setSelectedTrackId(trackId);
  }, []);

  const handleSelectWaypointFromMap = useCallback((waypointId: string | null) => {
    if (waypointId) {
      setSelectedTrackId(null);
      setSelectedAreaId(null);
    }
    setSelectedWaypointId(waypointId);
  }, []);

  const handleSelectAreaFromMap = useCallback((areaId: string | null) => {
    if (areaId) {
      setSelectedTrackId(null);
      setSelectedWaypointId(null);
    }
    setSelectedAreaId(areaId);
  }, []);
  const [draftRoutePoints, setDraftRoutePoints] = useState<RouteVertex[]>([]);
  const [routeBuilderRoutingMode, setRouteBuilderRoutingMode] = useState<RoutingMode>('trail');
  const [routeBuilderSegmentState, setRouteBuilderSegmentState] =
    useState<RouteBuilderSegmentState>(() => createInitialRouteBuilderSegmentState());
  const routeSegments = routeBuilderSegmentState.segments;
  const routeBuilderSegmentStateRef = useRef<RouteBuilderSegmentState>(routeBuilderSegmentState);
  routeBuilderSegmentStateRef.current = routeBuilderSegmentState;
  const routeBuilderPendingTailRef = useRef<RouteBuilderAnchorPoint | null>(null);
  const routeBuilderQueueRef = useRef<Promise<void>>(Promise.resolve());
  const routeBuilderRequestSeqRef = useRef<number>(0);
  const [isRouteBuilderSegmentLoading, setIsRouteBuilderSegmentLoading] = useState<boolean>(false);
  const [routeBuilderFallbackToast, setRouteBuilderFallbackToast] = useState<string | null>(null);
  const routeBuilderFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isTrailSafetyWarningOpen, setIsTrailSafetyWarningOpen] = useState<boolean>(false);
  const hasShownTrailSafetyWarningInSessionRef = useRef<boolean>(false);
  const [draftRouteSlopeSegments, setDraftRouteSlopeSegments] = useState<DrawnRouteSlopeSegment[]>(
    []
  );
  const [draftRouteSlopeSummary, setDraftRouteSlopeSummary] =
    useState<DrawnRouteSlopeSummary | null>(null);
  const [draftAreaPoints, setDraftAreaPoints] = useState<RouteVertex[]>([]);
  const [stagedSessionWaypointIds, setStagedSessionWaypointIds] = useState<string[]>([]);
  const crosshairPointResolverRef = useRef<(() => TacticalPoint | null) | null>(null);
  const handleRegisterCrosshairPointResolver = useCallback(
    (resolver: (() => TacticalPoint | null) | null) => {
      crosshairPointResolverRef.current = resolver;
    },
    []
  );
  const mobileZoomHudRef = useRef<MobileFloatingZoomHudHandle | null>(null);
  const cleanMapHeaderOverlayRef = useRef<HTMLDivElement | null>(null);
  const [printHeaderBottomOffsetPx, setPrintHeaderBottomOffsetPx] = useState<number>(100);
  const handleZoomHudEvent = useCallback(
    (phase: 'zoomstart' | 'zoom' | 'zoomend', zoom: number, latDeg: number) => {
      const hud = mobileZoomHudRef.current;
      if (!hud) return;
      if (phase === 'zoomstart') {
        hud.notifyZoomStart(zoom, latDeg);
      } else if (phase === 'zoom') {
        hud.notifyZoom(zoom, latDeg);
      } else {
        hud.notifyZoomEnd(zoom, latDeg);
      }
    },
    []
  );
  const [cutSelection, setCutSelection] = useState<{
    routeId: string;
    startVertexIndex: number;
  } | null>(null);
  const [canvasCadToast, setCanvasCadToast] = useState<string | null>(null);
  const [nativeExportToast, setNativeExportToast] =
    useState<NativeExportFeedbackEvent | null>(null);
  const [naismithPaceProfile, setNaismithPaceProfile] = useState<NaismithPaceProfile>(() =>
    getStoredNaismithProfile()
  );

  useEffect(() => {
    const handleProfileSync = (ev: Event) => {
      const customEv = ev as CustomEvent<{ profile?: unknown }>;
      const next = customEv.detail?.profile;
      if (isValidNaismithPaceProfile(next)) {
        setNaismithPaceProfile(next);
      } else {
        setNaismithPaceProfile(getStoredNaismithProfile());
      }
    };
    window.addEventListener('landnav:naismith-profile-changed', handleProfileSync);
    return () => {
      window.removeEventListener('landnav:naismith-profile-changed', handleProfileSync);
    };
  }, []);

  useEffect(() => {
    return subscribeNativeExportFeedback((event) => {
      setNativeExportToast(event);
    });
  }, []);

  // Automatically dismiss basemap & status toast notices after 2000ms (zero manual Tutup button required)
  useEffect(() => {
    if (!canvasCadToast) return;
    const timer = window.setTimeout(() => {
      setCanvasCadToast(null);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [canvasCadToast]);

  const showRouteBuilderFallbackToast = useCallback((message: string) => {
    if (routeBuilderFallbackTimerRef.current) {
      clearTimeout(routeBuilderFallbackTimerRef.current);
    }
    setRouteBuilderFallbackToast(message);
    routeBuilderFallbackTimerRef.current = setTimeout(() => {
      setRouteBuilderFallbackToast(null);
      routeBuilderFallbackTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    void hydrateLicenseStateFromStorage();
    getStoredCustomMapsAsync().then(() => {
      const validCatalog = getAllMaps();
      setAllMaps(validCatalog);
      setActiveRasterMap((prev) => {
        if (!prev) return null;
        if (!prev.isCustom) return prev;
        const stillExists = validCatalog.some((m) => m.id === prev.id);
        const check = validateMapCatalogEntry(prev);
        return stillExists && check.valid ? prev : null;
      });
    });
  }, []);

  // Automatically upgrade GeoPDF maps if they do not already have a pre-rendered lossless PNG imageSrc
  useEffect(() => {
    if (!activeRasterMap) return;
    const pdfUrl = activeRasterMap.pdfSrc;
    if (!pdfUrl || activeRasterMap.imageSrc) return;
    const cachedUrl = ultraHdPdfCache.get(activeRasterMap.id);
    if (cachedUrl) {
      setMapImageSrc(cachedUrl);
      return;
    }
    let cancelled = false;
    renderPdfFileToRaster(pdfUrl, resolveDefaultRasterImportDpi())
      .then((res) => {
        if (cancelled) return;
        ultraHdPdfCache.set(activeRasterMap.id, res.imageSrc);
        setMapImageSrc(res.imageSrc);
      })
      .catch(() => {
        // Fallback to pre-rendered PNG if PDF fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [activeRasterMap]);

  // Viewport Transform (Pan & Zoom)
  const [mapTransform, setMapTransform] = useState({
    x: 40,
    y: 20,
    scale: 0.28,
  });

  // Online Connectivity Status (for OpenTopoMap live tile streaming)
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Romer State (Protractor & 1:25.000 Scale) - Default view WITHOUT protractor (visible: false)
  const [romerState, setRomerState] = useState<RomerState>({
    visible: false,
    // Initial map pixel position centered near Gunung Pundak (x: ~1100, y: ~1200)
    x: 1073,
    y: 1370,
    rotationDeg: 0,
    opacity: 0.85,
    scaleFactor: 1.0,
    scaleType: '1:25000',
    isDragging: false,
    isRotating: false,
    autoScaleWithZoom: true,
    activeFunction: 'dual',
    targetOffset: { dx: 520, dy: -520 },
    isLockedToKarvak: true,
    showKarvakGuide: false,
  });

  // Live Telemetry
  const [cursorUtm, setCursorUtm] = useState<[number, number] | null>(null);
  const [cursorLatLon, setCursorLatLon] = useState<{ lat: number; lon: number } | null>(null);
  const [centerCrosshairLatLon, setCenterCrosshairLatLon] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [romerReading, setRomerReading] = useState<RomerReading | null>(null);
  const [romerLatLon, setRomerLatLon] = useState<{ lat: number; lon: number } | null>(null);
  const [protractorAngleData, setProtractorAngleData] = useState<ProtractorAngleData | null>(null);
  const [rulerData, setRulerData] = useState<RulerMeasurement | null>(null);

  // Protractor Top Tab Menu State (Muncul hanya saat tab ditekan/klik)
  const [isProtractorMenuOpen, setIsProtractorMenuOpen] = useState(false);
  const [isDockedSidebarOpen, setIsDockedSidebarOpen] = useState(false);

  // Floating "Belajar" Dropdown Menu State (Strictly Desktop-Only: Web/PWA on PC/Laptop >= 1024px)
  const [isBelajarMenuOpen, setIsBelajarMenuOpen] = useState(false);
  const belajarMenuRef = useRef<HTMLDivElement>(null);

  // Modals & Drawers
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  const evaluateDesktopLearningAccess = useCallback((): boolean => {
    if (typeof window === 'undefined') return true;
    const isCapacitorNative =
      typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function'
        ? Capacitor.isNativePlatform()
        : false;
    const isCoarsePointer =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false;
    return isDesktopLearningEnvironment({
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      isCapacitorNative,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      isCoarsePointer,
    });
  }, []);

  const [isDesktopLearningAllowed, setIsDesktopLearningAllowed] = useState<boolean>(() =>
    evaluateDesktopLearningAccess()
  );
  const [isTouchOrNative, setIsTouchOrNative] = useState<boolean>(() => detectIsTouchOrNative());

  useEffect(() => {
    const syncDesktopAccess = () => {
      const allowed = evaluateDesktopLearningAccess();
      setIsDesktopLearningAllowed(allowed);
      setIsTouchOrNative(detectIsTouchOrNative());
      if (!allowed) {
        setIsBelajarMenuOpen(false);
        setIsSimulatorOpen(false);
        setIsProtractorMenuOpen(false);
        setIsMobileSidebarOpen(false);
        setRomerState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }
    };
    syncDesktopAccess();
    window.addEventListener('resize', syncDesktopAccess);
    window.addEventListener('orientationchange', syncDesktopAccess);
    return () => {
      window.removeEventListener('resize', syncDesktopAccess);
      window.removeEventListener('orientationchange', syncDesktopAccess);
    };
  }, [evaluateDesktopLearningAccess]);

  useEffect(() => {
    if (!isBelajarMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (belajarMenuRef.current && !belajarMenuRef.current.contains(e.target as Node)) {
        setIsBelajarMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [isBelajarMenuOpen]);
  const [isPythonOpen, setIsPythonOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // New features: Datum, On-Map Print Extent (A4/A3), Georeferencer, Coordinate Inspector
  const [currentDatum, setCurrentDatum] = useState<GeodeticDatum>('WGS84');
  const [isPrintModeActive, setIsPrintModeActive] = useState<boolean>(false);
  const isLandingOpen = isEmptyLandingState && !isPrintModeActive;
  const isWorkspaceActive = !isLandingOpen;
  const [isCropPrintModalOpen, setIsCropPrintModalOpen] = useState<boolean>(false);
  const { isProActive } = useLicenseStatus();
  const [printPaperSize, setPrintPaperSize] = useState<PrintPaperSize>(() => {
    const initial = readSafeInitialPrintPaperSize();
    return isPrintPaperSizeAllowed(initial, isProActiveSync()) ? initial : 'A4';
  });
  useEffect(() => {
    const normalized = normalizePrintPaperSize(printPaperSize);
    if (normalized !== printPaperSize) {
      setPrintPaperSize(normalized);
      return;
    }
    if (!isProActive && !isPrintPaperSizeAllowed(normalized, false)) {
      setPrintPaperSize('A4');
    }
  }, [isProActive, printPaperSize]);
  const handleChangePrintPaperSize = useCallback((size: PrintPaperSize) => {
    const normalized = normalizePrintPaperSize(size);
    const nextAllowed = isPrintPaperSizeAllowed(normalized, isProActiveSync()) ? normalized : 'A4';
    setPrintPaperSize(nextAllowed);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(PRINT_PAPER_SIZE_STORAGE_KEY, nextAllowed);
      }
    } catch {
      // Ignore storage error
    }
  }, []);
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [printScaleRatio, setPrintScaleRatio] = useState<FixedTacticalPrintScale>(25000);
  const [printBoxSyncState, setPrintBoxSyncState] = useState<MainMapPrintBoxSyncState | null>(null);
  const [isGeoreferencerOpen, setIsGeoreferencerOpen] = useState(false);
  const [pendingRectifyRaster, setPendingRectifyRaster] =
    useState<PendingRectifyRasterData | null>(null);
  const [editingRectifyMap, setEditingRectifyMap] = useState<MapCatalogItem | null>(null);
  const [isCoordinateInspectorOpen, setIsCoordinateInspectorOpen] = useState(false);
  const [isDeclinationCalcOpen, setIsDeclinationCalcOpen] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isGpsTelemetryOpen, setIsGpsTelemetryOpen] = useState(false);
  const [showPreMissionOfflinePrompt, setShowPreMissionOfflinePrompt] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectName, setActiveProjectName] = useState<string>('');

  const flyToRafRef = useRef<number | null>(null);

  const cancelFlyTo = useCallback(() => {
    if (flyToRafRef.current !== null) {
      cancelAnimationFrame(flyToRafRef.current);
      flyToRafRef.current = null;
    }
    setIsFlyingToCamera(false);
  }, []);

  const handleNewProject = useCallback(() => {
    const blank = computeNewProjectBlankState<
      MapCatalogItem,
      MapWaypoint,
      TacticalRoute,
      TacticalArea,
      KmlFeature
    >();
    cancelFlyTo();
    setActiveProjectId(blank.activeProjectId);
    setActiveProjectName(blank.activeProjectName);
    setActiveOnlineMap(blank.activeOnlineMap);
    setActiveRasterMap(blank.activeRasterMap);
    setRasterOpacity(blank.rasterOpacity);
    setIsMapLoaded(blank.isMapLoaded);
    setMapImageSrc('');
    setMapTitle('');
    setKmlFeatures(blank.vectors.kmlFeatures);
    setCustomWaypoints(blank.vectors.customWaypoints);
    setRoutes(blank.vectors.routes);
    setAreas(blank.vectors.areas);
    setMapLandmarksByMapId(blank.vectors.mapLandmarksByMapId);
    setDraftRoutePoints([]);
    setDraftAreaPoints([]);
    hasShownTrailSafetyWarningInSessionRef.current = false;
    setIsTrailSafetyWarningOpen(false);
    setSelectedRouteId(null);
    setSelectedAreaId(null);
    setCutSelection(null);
    setPendingWaypointUtm(null);
    setPendingWaypointId(null);
    setRulerData(null);
    setRomerState((prev) => ({ ...prev, visible: false }));
    setLayers(getInitialLayerConfig());
    void clearAllWaypointPhotos();
    setCanvasCadToast('✓ Proyek Baru (New Project): Kanvas telah dibersihkan.');
  }, [cancelFlyTo]);

  const handleLoadProject = useCallback(
    (project: LandnavProjectRecord) => {
      cancelFlyTo();
      setAllMaps(getAllMaps());
      setActiveProjectId(project.id);
      setActiveProjectName(project.name);
      setCurrentDatum(project.currentDatum || 'WGS84');
      setRasterOpacity(clampRasterOpacity(project.rasterOpacity ?? 1.0));

      const nextWaypoints = Array.isArray(project.vectors?.customWaypoints)
        ? project.vectors.customWaypoints
        : [];
      const nextRoutes = Array.isArray(project.vectors?.routes) ? project.vectors.routes : [];
      const nextAreas = Array.isArray(project.vectors?.areas) ? project.vectors.areas : [];
      const nextKml = Array.isArray(project.vectors?.kmlFeatures) ? project.vectors.kmlFeatures : [];
      const nextLandmarks =
        project.vectors?.mapLandmarksByMapId &&
        typeof project.vectors.mapLandmarksByMapId === 'object'
          ? project.vectors.mapLandmarksByMapId
          : {};

      setCustomWaypoints(nextWaypoints);
      setRoutes(nextRoutes);
      setAreas(nextAreas);
      setKmlFeatures(nextKml);
      setMapLandmarksByMapId(nextLandmarks);
      // Do NOT auto-open Elevation Profile when loading a project
      setSelectedTrackId(null);
      setSelectedAreaId(null);

      const hasOnline = Boolean(project.activeOnlineMap);
      const hasRaster = Boolean(project.activeRasterMap);

      setActiveOnlineMap(project.activeOnlineMap ?? null);
      setActiveRasterMap(project.activeRasterMap ?? null);

      if (hasRaster && project.activeRasterMap) {
        setIsMapLoaded(true);
        setMapImageSrc(project.activeRasterMap.imageSrc);
        setMapTitle(project.activeRasterMap.title);
      } else if (hasOnline && project.activeOnlineMap) {
        setIsMapLoaded(true);
        setMapImageSrc(project.activeOnlineMap.imageSrc);
        setMapTitle(project.activeOnlineMap.title);
      } else if (
        nextWaypoints.length > 0 ||
        nextRoutes.length > 0 ||
        nextAreas.length > 0 ||
        nextKml.length > 0
      ) {
        // Ensure map canvas is visible if project has vectors even without explicit map selection
        const defaultOnline =
          getAllMaps().find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        setIsMapLoaded(true);
        setActiveOnlineMap(defaultOnline);
        setMapImageSrc(defaultOnline.imageSrc);
        setMapTitle(project.name);
      } else {
        setIsMapLoaded(false);
        setMapImageSrc('');
        setMapTitle('');
      }

      setLayers((prev) => ({
        ...prev,
        showOnlineTopoOverlay: hasOnline || (!hasRaster && (nextWaypoints.length > 0 || nextRoutes.length > 0 || nextAreas.length > 0 || nextKml.length > 0)),
        showRasterMap: hasRaster,
        rasterOverlayOpacity: clampRasterOpacity(project.rasterOpacity ?? 1.0),
        showWaypoints: nextWaypoints.length > 0 || prev.showWaypoints,
        showKmlVectors:
          nextRoutes.length > 0 ||
          nextAreas.length > 0 ||
          nextKml.length > 0 ||
          prev.showKmlVectors,
      }));

      setCanvasCadToast(
        `✓ Proyek "${project.name}" dimuat dari IndexedDB (${
          nextWaypoints.length + nextRoutes.length + nextAreas.length + nextKml.length
        } vektor, ${project.gcpCoordinates?.length || 0} GCP).`
      );
    },
    [cancelFlyTo]
  );

  const handleOpenEditGeoreferenceMap = useCallback((mapItem: MapCatalogItem) => {
    setPendingRectifyRaster(null);
    setEditingRectifyMap(mapItem);
    setIsMapManagerOpen(false);
    setIsGeoreferencerOpen(true);
  }, []);

  const handleDeleteMapFromCatalog = useCallback(
    (mapId: string) => {
      if (!mapId) {
        setAllMaps(getAllMaps());
        return;
      }
      const deletedItem = allMaps.find((m) => m.id === mapId);
      const packIdToDelete = deletedItem?.offlineTilePackId || mapId;
      deleteCustomMap(mapId);
      void deleteMapFromUnifiedCatalog(mapId);
      void deleteTilePack(packIdToDelete).then(() => {
        clearOfflinePackTileImageCache(packIdToDelete);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('landnav:offline-tile-packs-updated'));
        }
      });
      const nextMaps = getAllMaps();
      setAllMaps(nextMaps);

      if (activeRasterMap?.id === mapId) {
        setActiveRasterMap(null);
        setLayers((prev) => ({ ...prev, showRasterMap: false }));
        if (!activeOnlineMap) {
          setIsMapLoaded(false);
          setMapImageSrc('');
          setMapTitle('');
        } else {
          setMapImageSrc(activeOnlineMap.imageSrc);
          setMapTitle(activeOnlineMap.title);
        }
      }

      if (activeOnlineMap?.id === mapId) {
        setActiveOnlineMap(null);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: false }));
        if (!activeRasterMap || activeRasterMap.id === mapId) {
          setIsMapLoaded(false);
          setMapImageSrc('');
          setMapTitle('');
        } else {
          setMapImageSrc(activeRasterMap.imageSrc);
          setMapTitle(activeRasterMap.title);
        }
      }

      if (deletedItem) {
        setCanvasCadToast(`✓ Peta "${deletedItem.title}" berhasil dihapus dari katalog.`);
      }
    },
    [allMaps, activeRasterMap, activeOnlineMap]
  );

  const handleClearMapCacheAndGarbage = useCallback(async (): Promise<string> => {
    const report = await purgeInvalidMapsAndClearGarbageAsync();
    const freshCatalog = getAllMaps();
    setAllMaps(freshCatalog);

    // Clear activeRasterMap if it was a ghost/invalid custom entry
    setActiveRasterMap((prev) => {
      if (!prev) return null;
      if (!prev.isCustom) return prev;
      const stillValid = freshCatalog.some((m) => m.id === prev.id);
      return stillValid ? prev : null;
    });

    // Clear any dangling uncalibrated pending raster if Rectify studio is closed
    if (!isGeoreferencerOpen && pendingRectifyRaster) {
      if (pendingRectifyRaster.imageSrc?.startsWith('blob:')) {
        revokeBlobUrlSafely(pendingRectifyRaster.imageSrc);
      }
      setPendingRectifyRaster(null);
    }

    // Sanitize spatial data state (waypoints, routes, areas, landmarks)
    const sanitized = sanitizeCorruptedSpatialData({
      waypoints: customWaypoints,
      routes,
      areas,
      landmarksByMapId: mapLandmarksByMapId,
    });

    if (sanitized.removedCount > 0) {
      setCustomWaypoints(sanitized.waypoints);
      setRoutes(sanitized.routes);
      setAreas(sanitized.areas);
      setMapLandmarksByMapId(sanitized.landmarksByMapId);
    }

    const spatialSummary =
      sanitized.removedCount > 0
        ? `${sanitized.removedCount} data spasial korup dibersihkan`
        : 'Data spasial valid';

    setCanvasCadToast(`${report.summaryMessage} • ${spatialSummary}`);
    return spatialSummary;
  }, [
    isGeoreferencerOpen,
    pendingRectifyRaster,
    customWaypoints,
    routes,
    areas,
    mapLandmarksByMapId,
  ]);

  const handleClosePrintStudio = useCallback(() => {
    setIsCropPrintModalOpen(false);
    setIsPrintModeActive(false);
  }, []);

  const handleTogglePrintMode = useCallback(() => {
    if (isPrintModeActive || isCropPrintModalOpen) {
      setIsCropPrintModalOpen(false);
      setIsPrintModeActive(false);
    } else {
      setIsPrintModeActive(true);
    }
  }, [isPrintModeActive, isCropPrintModalOpen]);

  const handleOpenFullPrintModal = useCallback(
    (captured?: MainMapPrintBoxSyncState) => {
      const proActive = isProActiveSync();
      if (captured) {
        const normalizedCaptured = normalizePrintPaperSize(captured.paperSize);
        const safePaperSize: PrintPaperSize = isPrintPaperSizeAllowed(normalizedCaptured, proActive)
          ? normalizedCaptured
          : 'A4';
        setPrintBoxSyncState({ ...captured, paperSize: safePaperSize });
        setPrintPaperSize(safePaperSize);
        setPrintOrientation(captured.orientation);
        setPrintScaleRatio(captured.scaleRatio);
      } else {
        const normalizedCurrent = normalizePrintPaperSize(printPaperSize);
        const safePaperSize: PrintPaperSize = isPrintPaperSizeAllowed(normalizedCurrent, proActive)
          ? normalizedCurrent
          : 'A4';
        const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const h = typeof window !== 'undefined' ? window.innerHeight - 80 : 760;
        const fallbackSync = captureMainMapPrintBoxSyncState({
          paperSize: safePaperSize,
          orientation: printOrientation,
          scaleRatio: printScaleRatio,
          viewportWidth: isDockedSidebarOpen ? w - 340 : w,
          viewportHeight: h,
          isOnlineOnlyMode,
          onlineCamera,
          mapTransform,
          calibration: activeCalibration,
          datum: currentDatum,
          onlineProvider: activeOnlineMap?.onlineTileProvider || 'opentopomap',
          hasOnlineBasemap: Boolean(activeOnlineMap),
          hasRasterOverlay: Boolean(activeRasterMap),
          rasterOpacity,
        });
        setPrintBoxSyncState(fallbackSync);
      }
      setIsCropPrintModalOpen(true);
    },
    [
      printPaperSize,
      printOrientation,
      printScaleRatio,
      isDockedSidebarOpen,
      isOnlineOnlyMode,
      onlineCamera,
      mapTransform,
      activeCalibration,
      currentDatum,
      activeOnlineMap,
      activeRasterMap,
      rasterOpacity,
    ]
  );

  const handleToggleDatum = useCallback(() => {
    setCurrentDatum((prev) => (prev === 'WGS84' ? 'DGN95' : 'WGS84'));
  }, []);

  const handleJumpToCoordinates = useCallback(
    (easting: number, northing: number) => {
      if (flyToRafRef.current !== null) {
        cancelAnimationFrame(flyToRafRef.current);
        flyToRafRef.current = null;
        setIsFlyingToCamera(false);
      }

      const { lat, lon } = utmToLatLon(
        easting,
        northing,
        activeCalibration.zone || 49,
        activeCalibration.hemisphere !== 'N'
      );

      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        setOnlineCamera((prev) => ({
          centerLat: lat,
          centerLon: lon,
          zoom: Math.max(prev.zoom, 15),
        }));
      }

      const [px, py] = utmToPixel(easting, northing, activeCalibration);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;

      // Ensure a map is active if jumping from the empty landing state
      if (!activeOnlineMap && !activeRasterMap) {
        const fallbackOnline =
          allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        setIsMapLoaded(true);
        setActiveOnlineMap(fallbackOnline);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
        setMapImageSrc(fallbackOnline.imageSrc);
        setMapTitle(fallbackOnline.title);
      }

      setMapTransform((prev) => ({
        ...prev,
        x: availableW / 2 - px * prev.scale,
        y: availableH / 2 - py * prev.scale,
      }));
    },
    [activeCalibration, isDockedSidebarOpen, activeOnlineMap, activeRasterMap, allMaps]
  );

  const handleSummonProtractorAtCoordinates = useCallback(
    (easting: number, northing: number) => {
      if (!isDesktopLearningAllowed) return;
      const [px, py] = utmToPixel(easting, northing, activeCalibration);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;
      const targetScale = Math.max(0.45, mapTransform.scale);

      setMapTransform({
        x: availableW / 2 - px * targetScale,
        y: availableH / 2 - py * targetScale,
        scale: targetScale,
      });

      const baseMapSize = (activeCalibration.pixelsPerKm * 1600) / 836.4;
      const currentMapSize = baseMapSize * romerState.scaleFactor;
      const relX = (0.6652 - 0.5) * currentMapSize;
      const relY = (0.3355 - 0.5) * currentMapSize;

      setRomerState((prev) => ({
        ...prev,
        x: px - relX,
        y: py - relY,
        rotationDeg: 0,
        activeFunction: 'utm',
        visible: true,
      }));
    },
    [activeCalibration, isDockedSidebarOpen, mapTransform.scale, romerState.scaleFactor, isDesktopLearningAllowed]
  );

  // Smooth flyTo camera transition helper for OpenTopoMap Indonesia Focus
  const flyToOnlineCamera = useCallback(
    (
      target: { centerLat: number; centerLon: number; zoom: number },
      fromOverride?: { centerLat: number; centerLon: number; zoom: number }
    ) => {
      if (flyToRafRef.current !== null) {
        cancelAnimationFrame(flyToRafRef.current);
        flyToRafRef.current = null;
      }
      const startCam = fromOverride || {
        centerLat: target.centerLat,
        centerLon: target.centerLon,
        zoom: Math.max(3, target.zoom - 1.2),
      };
      // Set exact target immediately so telemetry & tests observe exact Indonesia coordinates (-0.7893, 113.9213, Zoom 5),
      // while running a smooth visual flyTo ease-out settle
      setOnlineCamera(target);
      setIsFlyingToCamera(true);
      const targetZone = detectUtmZoneFromLatLon(target.centerLat, target.centerLon);
      const [easting, northing] = latLonToUtm(
        target.centerLat,
        target.centerLon,
        targetZone.zone,
        targetZone.hemisphere === 'S'
      );
      setCursorUtm([easting, northing]);
      setCursorLatLon({ lat: target.centerLat, lon: target.centerLon });

      const durationMs = 450;
      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const interpolated = interpolateFlyToCamera(startCam, target, t);
        if (t < 1) {
          setOnlineCamera({
            centerLat: target.centerLat,
            centerLon: target.centerLon,
            zoom: interpolated.zoom,
          });
          flyToRafRef.current = requestAnimationFrame(step);
        } else {
          flyToRafRef.current = null;
          setOnlineCamera(target);
          setIsFlyingToCamera(false);
        }
      };
      flyToRafRef.current = requestAnimationFrame(step);
    },
    []
  );

  // Smooth battery-efficient panTo helper that NEVER overrides the user's current zoom level
  const panToOnlineCamera = useCallback(
    (
      centerLat: number,
      centerLon: number,
      options?: { animate?: boolean; duration?: number }
    ) => {
      if (!Number.isFinite(centerLat) || !Number.isFinite(centerLon)) return;
      if (flyToRafRef.current !== null) {
        cancelAnimationFrame(flyToRafRef.current);
        flyToRafRef.current = null;
      }

      const startCam = onlineCameraRef.current;
      const animate = options?.animate !== false;
      const durationMs = Math.max(0, (options?.duration ?? GPS_AUTO_FOLLOW_PAN_OPTIONS.duration) * 1000);

      const targetZone = detectUtmZoneFromLatLon(centerLat, centerLon);
      const [easting, northing] = latLonToUtm(
        centerLat,
        centerLon,
        targetZone.zone,
        targetZone.hemisphere === 'S'
      );
      setCursorUtm([easting, northing]);
      setCursorLatLon({ lat: centerLat, lon: centerLon });

      if (!animate || durationMs <= 16) {
        setOnlineCamera((prev) => ({
          ...prev,
          centerLat,
          centerLon,
        }));
        setIsFlyingToCamera(false);
        return;
      }

      const startLat = startCam.centerLat;
      const startLon = startCam.centerLon;
      setIsFlyingToCamera(true);
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const rawT = Math.min(1, Math.max(0, elapsed / durationMs));
        const easedT = 1 - Math.pow(1 - rawT, 3);
        const nextLat = startLat + (centerLat - startLat) * easedT;
        const nextLon = startLon + (centerLon - startLon) * easedT;
        if (rawT < 1) {
          setOnlineCamera((prev) => ({
            ...prev,
            centerLat: nextLat,
            centerLon: nextLon,
          }));
          flyToRafRef.current = requestAnimationFrame(step);
        } else {
          flyToRafRef.current = null;
          setOnlineCamera((prev) => ({
            ...prev,
            centerLat,
            centerLon,
          }));
          setIsFlyingToCamera(false);
        }
      };

      flyToRafRef.current = requestAnimationFrame(step);
    },
    []
  );

  // Universal Search Temporary Destination Marker State & FlyTo Action
  const [searchDestination, setSearchDestination] =
    useState<UniversalSearchDestinationTarget | null>(null);

  const handleUniversalSearchSelectDestination = useCallback(
    (target: UniversalSearchDestinationTarget) => {
      const targetZoom = target.zoom || UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM;
      setSearchDestination({ ...target, zoom: targetZoom });

      const [px, py] = utmToPixel(
        target.utmEasting,
        target.utmNorthing,
        activeCalibration
      );
      const mapW = activeRasterMap?.dimensions?.w || activeCalibration.widthPixels || 2519;
      const mapH = activeRasterMap?.dimensions?.h || activeCalibration.heightPixels || 3779;
      const isInsideActiveRaster =
        Boolean(activeRasterMap) &&
        px >= -250 &&
        px <= mapW + 250 &&
        py >= -250 &&
        py <= mapH + 250;

      // Ensure online map is active if jumping from empty state or outside raster bounds
      if (!activeOnlineMap && !isInsideActiveRaster) {
        const fallbackOnline =
          allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        if (fallbackOnline) {
          setIsMapLoaded(true);
          setActiveOnlineMap(fallbackOnline);
          setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
          if (!activeRasterMap) {
            setMapImageSrc(fallbackOnline.imageSrc);
            setMapTitle(fallbackOnline.title);
          }
        }
      }

      // 1. Trigger smooth flyTo([lat, lon], 15) on online camera
      flyToOnlineCamera(
        {
          centerLat: target.lat,
          centerLon: target.lon,
          zoom: targetZoom,
        },
        onlineCamera
      );

      // 2. Also invoke map.flyTo([lat, lon], 15) on any attached Leaflet instance
      if (typeof document !== 'undefined') {
        const containers = document.querySelectorAll('.leaflet-container');
        containers.forEach((el) => {
          const lmap = (
            el as unknown as {
              _leaflet_map?: { flyTo?: (latlng: [number, number], zoom?: number) => void };
            }
          )._leaflet_map;
          if (lmap && typeof lmap.flyTo === 'function') {
            try {
              lmap.flyTo([target.lat, target.lon], targetZoom);
            } catch {
              // ignore
            }
          }
        });
      }

      // 3. Center raster mapTransform on destination pixel if inside raster bounds
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 760;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;
      const targetScale = Math.max(0.65, mapTransform.scale);
      setMapTransform({
        x: availableW / 2 - px * targetScale,
        y: availableH / 2 - py * targetScale,
        scale: targetScale,
      });

      setCanvasCadToast(
        `📍 Menuju "${target.label}" (${target.lat.toFixed(5)}°, ${target.lon.toFixed(5)}° • UTM ${target.utmZone}${target.hemisphere} ${target.utmEasting}mE, ${target.utmNorthing}mN • Zoom ${targetZoom})`
      );
    },
    [
      activeCalibration,
      activeRasterMap,
      activeOnlineMap,
      allMaps,
      flyToOnlineCamera,
      onlineCamera,
      isDockedSidebarOpen,
      mapTransform.scale,
    ]
  );

  const handleSaveSearchDestinationAsWaypoint = useCallback(
    (target: UniversalSearchDestinationTarget) => {
      const wpId = `wp-search-${Date.now()}`;
      const newWp: MapWaypoint = {
        id: wpId,
        name: target.label,
        category: 'post',
        utmEasting: target.utmEasting,
        utmNorthing: target.utmNorthing,
        elevationMeters: null,
        description: target.subtitle,
        color: '#f59e0b',
        isCustom: true,
        visible: true,
      };
      setLayers((prev) => ({ ...prev, showWaypoints: true }));
      setCustomWaypoints((prev) => [newWp, ...prev]);
      setCanvasCadToast(
        `✓ Lokasi pencarian "${target.label}" disimpan sebagai Waypoint.`
      );
      void fetchDemElevationMeters(target.lat, target.lon).then((demEle) => {
        if (demEle !== null && Number.isFinite(demEle)) {
          setCustomWaypoints((prev) =>
            prev.map((w) =>
              w.id === wpId && (w.elevationMeters === null || w.elevationMeters === undefined)
                ? { ...w, elevationMeters: demEle }
                : w
            )
          );
        }
      });
    },
    []
  );

  // GPS "Locate Me" ("Lokasi") ON/OFF Toggle & Conditional "Recenter" State & Handlers
  const [gpsLocation, setGpsLocation] = useState<GpsLocationFoundEvent | null>(null);
  const [gpsLocationError, setGpsLocationError] = useState<GpsLocationErrorEvent | null>(null);
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [isGpsActive, setIsGpsActive] = useState<boolean>(false);
  const [isFollowingGps, setIsFollowingGps] = useState<boolean>(false);
  const [isOffCenter, setIsOffCenter] = useState<boolean>(false);
  const [isGpsPopupOpen, setIsGpsPopupOpen] = useState<boolean>(false);
  const isGpsActiveRef = useRef<boolean>(false);
  isGpsActiveRef.current = isGpsActive;
  const isFollowingGpsRef = useRef<boolean>(false);
  isFollowingGpsRef.current = isFollowingGps;
  const isOffCenterRef = useRef<boolean>(false);
  isOffCenterRef.current = isOffCenter;
  const hasInitialGpsFixFlownRef = useRef<boolean>(false);
  const latestGpsLocationRef = useRef<GpsLocationFoundEvent | null>(null);
  latestGpsLocationRef.current = gpsLocation;
  const prevGpsFixRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastCompassSensorTimestampRef = useRef<number | null>(null);
  const gpsPopupToggleRef = useRef(createGpsPopupToggleController());
  const fallbackGeoControllerRef = useRef<ReturnType<typeof createLeafletGeolocationController> | null>(null);
  const cleanupFallbackGeoController = useCallback(() => {
    const ctrl = fallbackGeoControllerRef.current;
    if (ctrl) {
      ctrl.off('locationfound');
      ctrl.off('locationerror');
      ctrl.stopLocate();
      fallbackGeoControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupFallbackGeoController();
    };
  }, [cleanupFallbackGeoController]);

  // Map Orientation Mode: "North Up" (default, map static) vs "Heading Up" (map rotates by -heading deg)
  const [mapOrientationMode, setMapOrientationMode] = useState<MapOrientationMode>('north_up');
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const mapOrientationModeRef = useRef<MapOrientationMode>(mapOrientationMode);
  mapOrientationModeRef.current = mapOrientationMode;

  // Bypass 60Hz React state: store live continuous cumulative heading in useRef,
  // update map rotation via requestAnimationFrame + map.setBearing, and throttle UI text to 300ms (250ms-500ms).
  const compassFilterRef = useRef(
    createCompassHeadingFilterController({
      alpha: DEFAULT_COMPASS_LOW_PASS_ALPHA,
      deadbandDeg: DEFAULT_COMPASS_DEADBAND_DEG,
      uiThrottleMs: DEFAULT_COMPASS_UI_THROTTLE_MS,
    })
  );
  const liveCumulativeHeadingRef = useRef<number | null>(null);
  const compassRafIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let receivedAbsoluteEvent = false;

    const applyBearingInRaf = () => {
      compassRafIdRef.current = null;
      const cumulative = liveCumulativeHeadingRef.current;
      if (cumulative === null || !Number.isFinite(cumulative)) return;
      const lmap =
        (
          window as unknown as {
            __LANDNAV_MAP_INSTANCE__?: {
              setBearing?: (bearingDeg: number) => void;
              resetNorth?: () => void;
            };
          }
        ).__LANDNAV_MAP_INSTANCE__ ||
        (
          document.querySelector('[data-testid="tactical-map-interaction-container"]') as unknown as {
            _leaflet_map?: {
              setBearing?: (bearingDeg: number) => void;
              resetNorth?: () => void;
            };
          } | null
        )?._leaflet_map;
      if (mapOrientationModeRef.current === 'heading_up') {
        lmap?.setBearing?.(cumulative);
      }
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const heading = resolveCompassHeadingFromOrientation(
        e as unknown as {
          alpha?: number | null;
          beta?: number | null;
          gamma?: number | null;
          webkitCompassHeading?: number;
        }
      );
      if (heading === null || !Number.isFinite(heading)) {
        return;
      }

      if (e.type === 'deviceorientationabsolute') {
        receivedAbsoluteEvent = true;
      } else if (e.type === 'deviceorientation' && receivedAbsoluteEvent) {
        // Avoid double-processing 120Hz conflicting events when deviceorientationabsolute is active with valid readings
        return;
      }

      {
        lastCompassSensorTimestampRef.current = Date.now();
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const tick = compassFilterRef.current.processSensorTick(heading, nowMs);
        liveCumulativeHeadingRef.current = tick.cumulativeHeadingDeg;

        if (!tick.ignoredByDeadband) {
          if (compassRafIdRef.current === null) {
            compassRafIdRef.current = window.requestAnimationFrame(applyBearingInRaf);
          }
          // Only update React UI text (e.g., "283°") throttled to every 250ms-500ms (300ms default)
          if (tick.shouldUpdateUiState) {
            setCompassHeading(Math.round(tick.normalizedHeadingDeg) % 360);
          }
        }
      }
    };

    const hasAbsolute =
      typeof window !== 'undefined' &&
      'ondeviceorientationabsolute' in (window as unknown as Record<string, unknown>);
    if (hasAbsolute) {
      window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('deviceorientation', handleOrientation as EventListener, true);
    }

    return () => {
      if (compassRafIdRef.current !== null) {
        window.cancelAnimationFrame(compassRafIdRef.current);
        compassRafIdRef.current = null;
      }
      window.removeEventListener(
        'deviceorientationabsolute',
        handleOrientation as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', handleOrientation as EventListener, true);
    };
  }, []);

  const handleToggleMapOrientation = useCallback(async () => {
    const lmap =
      (
        window as unknown as {
          __LANDNAV_MAP_INSTANCE__?: {
            setBearing?: (bearingDeg: number) => void;
            resetNorth?: () => void;
          };
        }
      ).__LANDNAV_MAP_INSTANCE__ ||
      (
        document.querySelector('[data-testid="tactical-map-interaction-container"]') as unknown as {
          _leaflet_map?: {
            setBearing?: (bearingDeg: number) => void;
            resetNorth?: () => void;
          };
        } | null
      )?._leaflet_map;

    if (mapOrientationMode === 'north_up') {
      // Requirement 2: iOS Permissions request on user gesture
      const permission = await requestDeviceOrientationPermission();
      if (permission === 'denied') {
        setCanvasCadToast(
          '⚠️ Izin sensor kompas ditolak oleh browser/iOS. Silakan izinkan akses sensor orientasi di Pengaturan Safari/Browser.'
        );
        return;
      }
      mapOrientationModeRef.current = 'heading_up';
      setMapOrientationMode('heading_up');
      if (liveCumulativeHeadingRef.current !== null) {
        lmap?.setBearing?.(liveCumulativeHeadingRef.current);
      } else if (
        latestGpsLocationRef.current &&
        typeof latestGpsLocationRef.current.heading === 'number' &&
        Number.isFinite(latestGpsLocationRef.current.heading)
      ) {
        const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const tick = compassFilterRef.current.processSensorTick(
          latestGpsLocationRef.current.heading,
          nowPerf
        );
        liveCumulativeHeadingRef.current = tick.cumulativeHeadingDeg;
        lmap?.setBearing?.(tick.cumulativeHeadingDeg);
      }
      // Sync with Heading Up: if Lokasi Auto-Follow is active, keep live GPS centered as the rotation pivot
      if (isGpsActiveRef.current && isFollowingGpsRef.current && latestGpsLocationRef.current) {
        const cur = latestGpsLocationRef.current;
        panToOnlineCamera(cur.latitude, cur.longitude, GPS_AUTO_FOLLOW_PAN_OPTIONS);
      }
      const displayDeg =
        liveCumulativeHeadingRef.current !== null
          ? Math.round(((liveCumulativeHeadingRef.current % 360) + 360) % 360)
          : compassHeading !== null
          ? Math.round(compassHeading)
          : null;
      setCanvasCadToast(
        displayDeg !== null
          ? `🧭 Mode Heading Up Aktif (${displayDeg}°): Peta berputar mengikuti arah hadap perangkat.`
          : '🧭 Mode Heading Up Aktif: Peta berputar mengikuti sensor kompas perangkat.'
      );
    } else {
      mapOrientationModeRef.current = 'north_up';
      setMapOrientationMode('north_up');
      lmap?.resetNorth?.();
      setCanvasCadToast('🧭 Mode North Up Aktif: Peta terkunci dengan arah Utara di atas.');
    }
  }, [mapOrientationMode, compassHeading]);

  const handleDismissGpsPopup = useCallback(() => {
    gpsPopupToggleRef.current.onClosePopup();
    setIsGpsPopupOpen(false);
    setCanvasCadToast((prev) =>
      prev && prev.includes('Lokasi GPS Ditemukan') ? null : prev
    );
  }, []);

  const handleFlyToLatLon = useCallback(
    (lat: number, lon: number, zoom: number = 16) => {
      const targetZoom = Math.max(1, Math.min(zoom || 16, 19));
      const [easting, northing] = latLonToUtm(
        lat,
        lon,
        activeCalibration.zone || 49,
        activeCalibration.hemisphere !== 'N',
        currentDatum
      );
      const [px, py] = utmToPixel(easting, northing, activeCalibration);
      const mapW = activeRasterMap?.dimensions?.w || activeCalibration.widthPixels || 2519;
      const mapH = activeRasterMap?.dimensions?.h || activeCalibration.heightPixels || 3779;
      const isInsideActiveRaster =
        Boolean(activeRasterMap) &&
        px >= -250 &&
        px <= mapW + 250 &&
        py >= -250 &&
        py <= mapH + 250;

      if (!activeOnlineMap && !activeRasterMap && !isInsideActiveRaster) {
        const fallbackOnline =
          allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        if (fallbackOnline) {
          setIsMapLoaded(true);
          setActiveOnlineMap(fallbackOnline);
          setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
          setMapTitle(fallbackOnline.title);
        }
      }

      flyToOnlineCamera(
        {
          centerLat: lat,
          centerLon: lon,
          zoom: targetZoom,
        },
        onlineCamera
      );

      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 760;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;
      const targetScale = Math.max(0.75, mapTransform.scale);
      setMapTransform({
        x: availableW / 2 - px * targetScale,
        y: availableH / 2 - py * targetScale,
        scale: targetScale,
      });
    },
    [
      activeCalibration,
      activeRasterMap,
      activeOnlineMap,
      allMaps,
      currentDatum,
      flyToOnlineCamera,
      onlineCamera,
      isDockedSidebarOpen,
      mapTransform.scale,
    ]
  );

  // Smooth panTo helper preserving user's current zoom level on both online & offline raster maps
  const handlePanToLatLon = useCallback(
    (lat: number, lon: number, options?: { animate?: boolean; duration?: number }) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      const [easting, northing] = latLonToUtm(
        lat,
        lon,
        activeCalibration.zone || 49,
        activeCalibration.hemisphere !== 'N',
        currentDatum
      );
      const [px, py] = utmToPixel(easting, northing, activeCalibration);

      panToOnlineCamera(lat, lon, options ?? GPS_AUTO_FOLLOW_PAN_OPTIONS);

      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 760;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;
      setMapTransform((prev) => ({
        ...prev,
        x: availableW / 2 - px * prev.scale,
        y: availableH / 2 - py * prev.scale,
      }));
    },
    [activeCalibration, currentDatum, panToOnlineCamera, isDockedSidebarOpen]
  );

  // Requirement 2: Leaflet dragstart listener — when user manually drags/pans the map,
  // automatically pause Auto-Follow (isFollowingGps = false) and show the Recenter button (isOffCenter = true)
  const handleMapDragStart = useCallback(() => {
    if (isGpsActiveRef.current) {
      isFollowingGpsRef.current = false;
      setIsFollowingGps(false);
      isOffCenterRef.current = true;
      setIsOffCenter(true);
    }
  }, []);

  // Requirement 2: Tapping "Recenter" (or tapping "Lokasi" while paused) sets isFollowingGps = true
  // and immediately re-centers the map on the live GPS position without overriding user zoom
  const handleRecenterGps = useCallback(() => {
    const currentGps = latestGpsLocationRef.current;
    isFollowingGpsRef.current = true;
    setIsFollowingGps(true);
    isOffCenterRef.current = false;
    setIsOffCenter(false);
    if (!currentGps) return;
    const currentGpsLatLng: [number, number] = [currentGps.latitude, currentGps.longitude];
    const currentZoom = onlineCameraRef.current.zoom;
    const shouldPreserveZoom = hasInitialGpsFixFlownRef.current;

    let pannedViaBridge = false;
    if (typeof document !== 'undefined') {
      const containers = document.querySelectorAll('.leaflet-container');
      containers.forEach((el) => {
        const lmap = (
          el as unknown as {
            _leaflet_map?: {
              panTo?: (
                latlng: [number, number],
                opts?: { animate?: boolean; duration?: number }
              ) => void;
              flyTo?: (latlng: [number, number], zoom?: number) => void;
              getZoom?: () => number;
            };
          }
        )._leaflet_map;
        if (shouldPreserveZoom && lmap && typeof lmap.panTo === 'function') {
          pannedViaBridge = true;
          lmap.panTo(currentGpsLatLng, { animate: true, duration: 0.5 });
        } else if (lmap && typeof lmap.flyTo === 'function') {
          pannedViaBridge = true;
          const mapZoom =
            typeof lmap.getZoom === 'function' ? lmap.getZoom() : currentZoom;
          lmap.flyTo(currentGpsLatLng, Math.max(mapZoom, 16));
        }
      });
    }

    if (!pannedViaBridge) {
      if (shouldPreserveZoom) {
        handlePanToLatLon(currentGps.latitude, currentGps.longitude, {
          animate: true,
          duration: 0.5,
        });
      } else {
        hasInitialGpsFixFlownRef.current = true;
        handleFlyToLatLon(
          currentGps.latitude,
          currentGps.longitude,
          Math.max(currentZoom, 16)
        );
      }
    }
  }, [handleFlyToLatLon, handlePanToLatLon]);

  const handleGpsLocationFound = useCallback(
    (ev: GpsLocationFoundEvent) => {
      // Ignore late callbacks if GPS was toggled OFF
      if (!isGpsActiveRef.current) {
        return;
      }
      // 100% offline-capable handler: zero external HTTP / reverse-geocoding / network icon requests
      setIsLocatingGps(false);
      setGpsLocationError(null);
      setGpsLocation({ ...ev });
      latestGpsLocationRef.current = { ...ev };

      const prevFix = prevGpsFixRef.current;
      const decision = evaluateGpsCameraFollowAction({
        source: 'lokasi_gps',
        isGpsActive: isGpsActiveRef.current,
        isFollowingGps: isFollowingGpsRef.current,
        isHeadingUp: mapOrientationModeRef.current === 'heading_up',
        hasCenteredFirstFix: hasInitialGpsFixFlownRef.current,
        lat: ev.latitude,
        lng: ev.longitude,
      });

      if (decision.shouldFlyInitial) {
        hasInitialGpsFixFlownRef.current = true;
        const mapZoom = onlineCameraRef.current.zoom;
        handleFlyToLatLon(ev.latitude, ev.longitude, Math.max(mapZoom, 16));
      } else if (decision.shouldPan) {
        // Requirement 2: Auto-center live GPS marker on each valid GPS update while isFollowingGps is true
        // via map.panTo([lat, lng], { animate: true, duration: 0.5 }) WITHOUT overriding current zoom
        let pannedViaBridge = false;
        if (typeof document !== 'undefined') {
          const containers = document.querySelectorAll('.leaflet-container');
          containers.forEach((el) => {
            const lmap = (
              el as unknown as {
                _leaflet_map?: {
                  panTo?: (
                    latlng: [number, number],
                    opts?: { animate?: boolean; duration?: number }
                  ) => void;
                };
              }
            )._leaflet_map;
            if (lmap && typeof lmap.panTo === 'function') {
              pannedViaBridge = true;
              lmap.panTo([ev.latitude, ev.longitude], { animate: true, duration: 0.5 });
            }
          });
        }
        if (!pannedViaBridge) {
          handlePanToLatLon(ev.latitude, ev.longitude, decision.panOptions);
        }
      }

      // Requirement 3: When BOTH isFollowingGps AND Heading Up are active, smoothly rotate map
      // to match live heading/course direction (yielding to active compass sensor if fresh)
      if (decision.shouldRotateWithHeading) {
        const headingRes = resolveLiveHeadingForHeadingUp({
          gpsHeading: ev.heading,
          prevFix,
          currentFix: { lat: ev.latitude, lng: ev.longitude },
          lastCompassSensorTimestampMs: lastCompassSensorTimestampRef.current,
          nowMs: Date.now(),
        });
        if (headingRes.headingDeg !== null && Number.isFinite(headingRes.headingDeg)) {
          const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const tick = compassFilterRef.current.processSensorTick(headingRes.headingDeg, nowPerf);
          liveCumulativeHeadingRef.current = tick.cumulativeHeadingDeg;
          const lmap =
            (
              window as unknown as {
                __LANDNAV_MAP_INSTANCE__?: {
                  setBearing?: (bearingDeg: number) => void;
                };
              }
            ).__LANDNAV_MAP_INSTANCE__ ||
            (
              document.querySelector('[data-testid="tactical-map-interaction-container"]') as unknown as {
                _leaflet_map?: {
                  setBearing?: (bearingDeg: number) => void;
                };
              } | null
            )?._leaflet_map;
          lmap?.setBearing?.(tick.cumulativeHeadingDeg);
          setCompassHeading(Math.round(tick.normalizedHeadingDeg) % 360);
        }
      }

      prevGpsFixRef.current = { lat: ev.latitude, lng: ev.longitude };

      if (shouldShowGpsPreMissionPrompt()) {
        setShowPreMissionOfflinePrompt(true);
        markGpsPreMissionPromptShown();
      }
      // Persistent Pop-Up Toggle State for the dark "LOKASI GPS SAYA" card:
      // Do NOT trigger the redundant white "Lokasi GPS Ditemukan" toast notification,
      // and do NOT reopen the pop-up on subsequent watch: true updates if dismissed!
      const popupDecision = gpsPopupToggleRef.current.onLocationFound();
      setIsGpsPopupOpen(popupDecision.isPopupOpen);
    },
    [handleFlyToLatLon, handlePanToLatLon]
  );

  const handleGpsLocationError = useCallback((ev: GpsLocationErrorEvent) => {
    setIsLocatingGps(false);
    setGpsLocationError(ev);
  }, []);

  const latestHandleGpsLocationFoundRef = useRef(handleGpsLocationFound);
  latestHandleGpsLocationFoundRef.current = handleGpsLocationFound;
  const latestHandleGpsLocationErrorRef = useRef(handleGpsLocationError);
  latestHandleGpsLocationErrorRef.current = handleGpsLocationError;

  const handleTriggerLocateMe = useCallback(() => {
    const action = resolveLokasiButtonTransition({
      isGpsActive: isGpsActiveRef.current,
      isFollowingGps: isFollowingGpsRef.current,
    });

    // Requirement 2: If GPS is ON but auto-follow was paused by manual drag,
    // tapping Lokasi again resumes isFollowingGps = true and immediately re-centers on live GPS
    if (action === 'resume_follow_and_recenter') {
      handleRecenterGps();
      return;
    }

    // Requirement 1: GPS ON/OFF TOGGLE (Battery Saver)
    if (action === 'turn_off') {
      // Clicking the "Lokasi" button when ON & following:
      // Set isGpsActive = false, isFollowingGps = false, call map.stopLocate() to immediately stop hardware GNSS polling,
      // remove the GPS marker and accuracy circle from the map, hide any GPS pop-ups/recenter buttons,
      // and reset the button style to inactive/neutral.
      isGpsActiveRef.current = false;
      isFollowingGpsRef.current = false;
      isOffCenterRef.current = false;
      hasInitialGpsFixFlownRef.current = false;
      latestGpsLocationRef.current = null;
      prevGpsFixRef.current = null;
      setIsGpsActive(false);
      setIsFollowingGps(false);
      setIsOffCenter(false);
      setIsLocatingGps(false);
      setGpsLocation(null);
      setGpsLocationError(null);
      setIsGpsPopupOpen(false);
      gpsPopupToggleRef.current.onClosePopup();
      setCanvasCadToast((prev) =>
        prev && prev.includes('Lokasi GPS') ? null : prev
      );

      if (typeof document !== 'undefined') {
        const containers = document.querySelectorAll('.leaflet-container');
        containers.forEach((el) => {
          const lmap = (
            el as unknown as {
              _leaflet_map?: {
                stopLocate?: () => void;
              };
            }
          )._leaflet_map;
          if (lmap && typeof lmap.stopLocate === 'function') {
            lmap.stopLocate();
          }
        });
      }
      cleanupFallbackGeoController();
      return;
    }

    // Clicking the "Lokasi" button when OFF:
    // Set isGpsActive = true, isFollowingGps = true, trigger map.locate({ watch: true, enableHighAccuracy: true, maximumAge: 0 }),
    // center on the first location fix, and auto-follow subsequent fixes without overriding zoom.
    isGpsActiveRef.current = true;
    isFollowingGpsRef.current = true;
    isOffCenterRef.current = false;
    hasInitialGpsFixFlownRef.current = false;
    prevGpsFixRef.current = null;
    setIsGpsActive(true);
    setIsFollowingGps(true);
    setIsOffCenter(false);
    setIsLocatingGps(true);
    setGpsLocationError(null);
    gpsPopupToggleRef.current.onTriggerLocateMe();
    setIsGpsPopupOpen(true);

    // Ensure map canvas is active if triggered from empty landing state (offline-safe, no external fetch)
    if (!activeOnlineMap && !activeRasterMap) {
      const fallbackOnline =
        allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
      if (fallbackOnline) {
        setIsMapLoaded(true);
        setActiveOnlineMap(fallbackOnline);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
        setMapTitle(fallbackOnline.title);
      }
    }

    const locateOpts: GpsLocateOptions = {
      watch: true,
      setView: true,
      maxZoom: 16,
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    };

    // 1. Trigger map.locate({ watch: true, enableHighAccuracy: true, maximumAge: 0 })
    let triggeredViaLeafletContainer = false;
    if (typeof document !== 'undefined') {
      const containers = document.querySelectorAll('.leaflet-container');
      containers.forEach((el) => {
        const lmap = (
          el as unknown as {
            _leaflet_map?: {
              locate?: (opts: GpsLocateOptions) => unknown;
            };
          }
        )._leaflet_map;
        if (lmap && typeof lmap.locate === 'function') {
          triggeredViaLeafletContainer = true;
          cleanupFallbackGeoController();
          lmap.locate({
            watch: true,
            setView: true,
            maxZoom: 16,
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          });
        }
      });
    }

    // 2. Fallback if map container was not yet mounted (e.g. triggered directly from Landing Page)
    if (!triggeredViaLeafletContainer) {
      cleanupFallbackGeoController();
      const fallbackCtrl = createLeafletGeolocationController({
        datum: currentDatum,
      });
      fallbackGeoControllerRef.current = fallbackCtrl;
      fallbackCtrl.on('locationfound', (ev: GpsLocationFoundEvent) =>
        latestHandleGpsLocationFoundRef.current(ev)
      );
      fallbackCtrl.on('locationerror', (ev: GpsLocationErrorEvent) =>
        latestHandleGpsLocationErrorRef.current(ev)
      );
      fallbackCtrl.locate(locateOpts);
    }
  }, [activeOnlineMap, activeRasterMap, allMaps, cleanupFallbackGeoController, currentDatum, handleRecenterGps]);

  const handleSaveGpsLocationAsWaypoint = useCallback((loc: GpsLocationFoundEvent) => {
    const wpId = `wp-gps-${Date.now()}`;
    const newWp: MapWaypoint = {
      id: wpId,
      name: `Lokasi GPS (${loc.utmEasting}E, ${loc.utmNorthing}N)`,
      category: 'post',
      utmEasting: loc.utmEasting,
      utmNorthing: loc.utmNorthing,
      elevationMeters:
        loc.altitude !== null && loc.altitude !== undefined && Number.isFinite(loc.altitude)
          ? Math.round(loc.altitude)
          : null,
      description: `Titik GPS Akurasi ±${Math.round(loc.accuracy)}m • Lat ${loc.latitude.toFixed(6)}°, Lon ${loc.longitude.toFixed(6)}°`,
      color: '#2563eb',
      isCustom: true,
      visible: true,
    };
    setLayers((prev) => ({ ...prev, showWaypoints: true }));
    setCustomWaypoints((prev) => [newWp, ...prev]);
    setCanvasCadToast(
      `✓ Posisi GPS disimpan sebagai Waypoint "${newWp.name}" (±${Math.round(loc.accuracy)}m).`
    );
    if (
      newWp.elevationMeters === null &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      void fetchDemElevationMeters(loc.latitude, loc.longitude)
        .then((demEle) => {
          if (demEle !== null && Number.isFinite(demEle)) {
            setCustomWaypoints((prev) =>
              prev.map((w) =>
                w.id === wpId && (w.elevationMeters === null || w.elevationMeters === undefined)
                  ? { ...w, elevationMeters: demEle }
                  : w
              )
            );
          }
        })
        .catch(() => {});
    }
  }, []);

  // ============================================================================
  // PHASE 1: TRACKLOG RECORDING ENGINE, ANTI-SPIDERWEB FILTER, QUICK WAYPOINT & GPX 1.1 EXPORT
  // ============================================================================
  const [tracklogSession, setTracklogSession] = useState<TracklogSessionSnapshot>(() =>
    createInitialTracklogSession()
  );
  const tracklogSessionRef = useRef<TracklogSessionSnapshot>(tracklogSession);
  tracklogSessionRef.current = tracklogSession;

  const isTracklogWatcherActiveRef = useRef<boolean>(false);
  const wakeLockSentinelRef = useRef<{ release?: () => Promise<void> } | null>(null);

  const [isQuickWpModalOpen, setIsQuickWpModalOpen] = useState(false);
  const [quickWpSnapshot, setQuickWpSnapshot] = useState<QuickWaypointSnapshot | null>(null);
  const [isTracklogSaveModalOpen, setIsTracklogSaveModalOpen] = useState(false);

  // Screen Wake Lock API helper
  const requestTracklogWakeLock = useCallback(async () => {
    try {
      if (
        typeof navigator !== 'undefined' &&
        'wakeLock' in navigator &&
        (navigator as unknown as { wakeLock?: { request?: (type: 'screen') => Promise<{ release?: () => Promise<void> }> } }).wakeLock?.request
      ) {
        if (wakeLockSentinelRef.current?.release) {
          await wakeLockSentinelRef.current.release().catch(() => {});
        }
        const sentinel = await (
          navigator as unknown as {
            wakeLock: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
          }
        ).wakeLock.request('screen');
        wakeLockSentinelRef.current = sentinel;
      }
    } catch {
      // Safe fallback if Wake Lock API is not supported or blocked in iframe/background
    }
  }, []);

  const releaseTracklogWakeLock = useCallback(async () => {
    try {
      if (wakeLockSentinelRef.current?.release) {
        await wakeLockSentinelRef.current.release();
      }
    } catch {
      // Ignore
    } finally {
      wakeLockSentinelRef.current = null;
    }
  }, []);

  // Crash-safe session recovery from IndexedDB / localStorage on mount
  useEffect(() => {
    let mounted = true;
    void loadTracklogSessionFromStorage().then((recovered) => {
      if (!mounted || !recovered) return;
      if (
        recovered.state !== 'IDLE' ||
        recovered.points.length > 0 ||
        recovered.waypoints.length > 0
      ) {
        // Restore crashed/refreshed session in PAUSED state if it was RECORDING so user can resume or save
        const restoredState: TracklogSessionSnapshot =
          recovered.state === 'RECORDING'
            ? {
                ...recovered,
                state: 'PAUSED',
                accumulatedElapsedMs:
                  recovered.accumulatedElapsedMs +
                  (recovered.lastResumedAt ? Math.max(0, Date.now() - recovered.lastResumedAt) : 0),
                lastResumedAt: null,
              }
            : recovered;
        tracklogSessionRef.current = restoredState;
        setTracklogSession(restoredState);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Process a raw GNSS fix (from Hybrid locationService or simulated test hook) through the Smart Battery-Saving Interval Filter
  const handleIncomingTracklogPosition = useCallback(
    (fix: {
      lat: number;
      lng: number;
      altitude: number | null;
      accuracy: number;
      timestamp?: number;
    }) => {
      const zoneInfo = detectUtmZoneFromLatLon(fix.lat, fix.lng);
      const [easting, northing] = latLonToUtm(
        fix.lat,
        fix.lng,
        activeCalibration.zone || zoneInfo.zone || 49,
        (activeCalibration.hemisphere || zoneInfo.hemisphere || 'S') !== 'N',
        currentDatum
      );

      const profileCfg = getTracklogRecordingProfileConfig(recordingProfileRef.current);
      const currentSession = tracklogSessionRef.current;
      const result = processIncomingTracklogFix(
        currentSession,
        {
          lat: fix.lat,
          lng: fix.lng,
          altitude: fix.altitude,
          accuracy: fix.accuracy,
          timestamp: fix.timestamp ?? Date.now(),
          utmEasting: Math.round(easting),
          utmNorthing: Math.round(northing),
        },
        {
          minTimeMs: profileCfg.minTimeMs,
          minDistanceMeters: profileCfg.minDistanceM,
          maxAccuracyMeters: profileCfg.maxAccuracyM,
          allowFirstFixAnyAccuracy: true,
        }
      );

      tracklogSessionRef.current = result.session;

      if (result.recordedPoint) {
        setTracklogSession(result.session);
        void saveTracklogSessionToStorage(result.session);
      } else if (!profileCfg.batterySaverSkipUnrecordedRerender) {
        // For walking & ultra_saver, avoid unnecessary map/UI re-renders on filtered-out raw GPS ticks
        setTracklogSession(result.session);
      }
      return result;
    },
    [activeCalibration.zone, activeCalibration.hemisphere, currentDatum]
  );

  // Also feed live App GPS updates (when user triggers GPS or Leaflet fireLocationFound) into Tracklog if RECORDING
  useEffect(() => {
    if (gpsLocation && tracklogSessionRef.current.state === 'RECORDING') {
      handleIncomingTracklogPosition({
        lat: gpsLocation.latitude,
        lng: gpsLocation.longitude,
        altitude: gpsLocation.altitude ?? null,
        accuracy: gpsLocation.accuracy,
        timestamp: gpsLocation.timestamp,
      });
    }
  }, [gpsLocation, handleIncomingTracklogPosition]);

  // Expose deterministic test/inspection bridge on window.__LANDNAV_TRACKLOG__
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (
        window as unknown as {
          __LANDNAV_TRACKLOG__?: {
            pushFix: (fix: {
              lat: number;
              lng: number;
              altitude?: number | null;
              accuracy: number;
              timestamp?: number;
            }) => unknown;
            getSession: () => TracklogSessionSnapshot;
            getAutoFollowState?: () => {
              isGpsActive: boolean;
              isFollowingGps: boolean;
              isOffCenter: boolean;
              mapOrientationMode: MapOrientationMode;
              onlineCamera: { centerLat: number; centerLon: number; zoom: number };
            };
          };
        }
      ).__LANDNAV_TRACKLOG__ = {
        pushFix: (fix) =>
          handleIncomingTracklogPosition({
            lat: fix.lat,
            lng: fix.lng,
            altitude: fix.altitude ?? null,
            accuracy: fix.accuracy,
            timestamp: fix.timestamp,
          }),
        getSession: () => tracklogSessionRef.current,
        getAutoFollowState: () => ({
          isGpsActive: isGpsActiveRef.current,
          isFollowingGps: isFollowingGpsRef.current,
          isOffCenter: isOffCenterRef.current,
          mapOrientationMode: mapOrientationModeRef.current,
          onlineCamera: onlineCameraRef.current,
        }),
      };
    }
  }, [handleIncomingTracklogPosition]);

  // Manage Hybrid Geolocation Service (startTracking / stopTracking) during active Tracklog REC
  useEffect(() => {
    if (tracklogSession.state === 'RECORDING') {
      if (!isTracklogWatcherActiveRef.current) {
        isTracklogWatcherActiveRef.current = true;
        void startTracking(
          (fix) => {
            handleIncomingTracklogPosition({
              lat: fix.lat,
              lng: fix.lng,
              altitude: fix.altitude,
              accuracy: fix.accuracy,
              timestamp: fix.timestamp,
            });
          },
          () => {
            // Silent fallback on geolocation timeout/error during field recording
          }
        );
      }
    } else {
      if (isTracklogWatcherActiveRef.current) {
        isTracklogWatcherActiveRef.current = false;
        void stopTracking();
      }
    }
  }, [tracklogSession.state, handleIncomingTracklogPosition]);

  // Ensure stopTracking is called on unmount
  useEffect(() => {
    return () => {
      if (isTracklogWatcherActiveRef.current) {
        isTracklogWatcherActiveRef.current = false;
        void stopTracking();
      }
    };
  }, []);

  const handleStartOrResumeTracklog = useCallback(() => {
    // Ensure a map canvas is visible if starting from empty landing state
    if (!activeOnlineMap && !activeRasterMap) {
      const fallbackOnline =
        allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
      if (fallbackOnline) {
        setIsMapLoaded(true);
        setActiveOnlineMap(fallbackOnline);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
        setMapTitle(fallbackOnline.title);
      }
    }

    const next = transitionTracklogState(
      tracklogSessionRef.current,
      'START_OR_RESUME',
      Date.now()
    );
    tracklogSessionRef.current = next;
    setTracklogSession(next);
    void saveTracklogSessionToStorage(next);

    // If we already have an active live GPS fix, immediately evaluate it for the track start
    if (latestGpsLocationRef.current) {
      handleIncomingTracklogPosition({
        lat: latestGpsLocationRef.current.latitude,
        lng: latestGpsLocationRef.current.longitude,
        altitude: latestGpsLocationRef.current.altitude ?? null,
        accuracy: latestGpsLocationRef.current.accuracy,
        timestamp: Date.now(),
      });
    }

    setCanvasCadToast(null);
  }, [activeOnlineMap, activeRasterMap, allMaps, handleIncomingTracklogPosition]);

  const handlePauseTracklog = useCallback(() => {
    const next = transitionTracklogState(tracklogSessionRef.current, 'PAUSE', Date.now());
    tracklogSessionRef.current = next;
    setTracklogSession(next);
    void saveTracklogSessionToStorage(next);
    setCanvasCadToast(null);
  }, []);

  // Module 3: Clicking "+ WP" IMMEDIATELY snapshots current live [lat, lng, altitude, timestamp]
  const handleOpenQuickWaypointModal = useCallback(() => {
    const now = Date.now();
    const liveGps = latestGpsLocationRef.current || gpsLocation;
    const lastTrackPt =
      tracklogSessionRef.current.points.length > 0
        ? tracklogSessionRef.current.points[tracklogSessionRef.current.points.length - 1]
        : null;

    let snapLat: number;
    let snapLng: number;
    let snapAlt: number | null = null;
    let snapAcc: number | null = null;

    if (liveGps && Number.isFinite(liveGps.latitude) && Number.isFinite(liveGps.longitude)) {
      snapLat = liveGps.latitude;
      snapLng = liveGps.longitude;
      snapAlt =
        liveGps.altitude !== null && liveGps.altitude !== undefined && Number.isFinite(liveGps.altitude)
          ? liveGps.altitude
          : null;
      snapAcc = Number.isFinite(liveGps.accuracy) ? liveGps.accuracy : null;
    } else if (lastTrackPt) {
      snapLat = lastTrackPt.lat;
      snapLng = lastTrackPt.lng;
      snapAlt = lastTrackPt.altitude;
      snapAcc = lastTrackPt.accuracy;
    } else if (isOnlineOnlyMode && onlineCamera) {
      snapLat = onlineCamera.centerLat;
      snapLng = onlineCamera.centerLon;
    } else if (cursorLatLon && Number.isFinite(cursorLatLon.lat) && Number.isFinite(cursorLatLon.lon)) {
      snapLat = cursorLatLon.lat;
      snapLng = cursorLatLon.lon;
    } else {
      snapLat = onlineCamera?.centerLat ?? GLOBAL_DEFAULT_VIEW.centerLat;
      snapLng = onlineCamera?.centerLon ?? GLOBAL_DEFAULT_VIEW.centerLon;
    }

    const [easting, northing] = latLonToUtm(
      snapLat,
      snapLng,
      activeCalibration.zone || 49,
      activeCalibration.hemisphere !== 'N',
      currentDatum
    );

    const snapshot: QuickWaypointSnapshot = {
      lat: snapLat,
      lng: snapLng,
      altitude: snapAlt,
      accuracy: snapAcc,
      timestamp: now,
      isoTime: new Date(now).toISOString(),
      utmEasting: Math.round(easting),
      utmNorthing: Math.round(northing),
    };

    setQuickWpSnapshot(snapshot);
    setIsQuickWpModalOpen(true);
  }, [
    gpsLocation,
    isOnlineOnlyMode,
    onlineCamera,
    cursorLatLon,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
  ]);

  const handleConfirmSaveQuickWaypoint = useCallback(
    (payload: {
      name: string;
      note: string;
      presetChip?: string;
      category: MapWaypoint['category'];
      snapshot: QuickWaypointSnapshot;
    }) => {
      const wpId = `qwp-${payload.snapshot.timestamp}-${Math.random().toString(36).slice(2, 6)}`;
      const sessionWp: RecordedSessionWaypoint = {
        id: wpId,
        name: payload.name,
        lat: payload.snapshot.lat,
        lng: payload.snapshot.lng,
        altitude: payload.snapshot.altitude,
        accuracy: payload.snapshot.accuracy,
        timestamp: payload.snapshot.timestamp,
        isoTime: payload.snapshot.isoTime,
        note: payload.note,
        presetChip: payload.presetChip,
        category: payload.category,
        utmEasting: payload.snapshot.utmEasting,
        utmNorthing: payload.snapshot.utmNorthing,
      };

      const nextSession: TracklogSessionSnapshot = {
        ...tracklogSessionRef.current,
        waypoints: [...tracklogSessionRef.current.waypoints, sessionWp],
      };
      tracklogSessionRef.current = nextSession;
      setTracklogSession(nextSession);
      void saveTracklogSessionToStorage(nextSession);

      // Immediately render on active map as a labeled waypoint & bind to customWaypoints
      const mapWp: MapWaypoint = {
        id: wpId,
        name: payload.name,
        category: payload.category,
        utmEasting: payload.snapshot.utmEasting,
        utmNorthing: payload.snapshot.utmNorthing,
        elevationMeters:
          payload.snapshot.altitude !== null ? Math.round(payload.snapshot.altitude) : null,
        description:
          payload.note ||
          `Quick Waypoint Tracklog (${payload.snapshot.lat.toFixed(6)}, ${payload.snapshot.lng.toFixed(6)})`,
        color: '#f97316',
        isCustom: true,
        visible: true,
      };
      setLayers((prev) => ({ ...prev, showWaypoints: true }));
      setCustomWaypoints((prev) => [mapWp, ...prev]);
      setIsQuickWpModalOpen(false);
      setQuickWpSnapshot(null);
      setCanvasCadToast(
        `📍 Quick Waypoint "${payload.name}" disimpan (${payload.snapshot.lat.toFixed(5)}, ${payload.snapshot.lng.toFixed(5)}).`
      );
    },
    []
  );

  // Module 4: Unified GPX 1.1 Export & Active Layer Persistence
  const handleConfirmStopAndSaveGpx = useCallback((finalTrackName: string) => {
    const current = tracklogSessionRef.current;
    const gpxXml = generateUnifiedTracklogGpx11Xml({
      trackName: finalTrackName,
      points: current.points,
      waypoints: current.waypoints,
      exportedAt: new Date(),
    });

    const safeFilename =
      finalTrackName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') ||
      'Tracklog';

    // Hybrid Native (Capacitor Filesystem Documents + Share fallback) & Web (Blob + <a download>) GPX export
    void exportTextFile(
      `${safeFilename}.gpx`,
      gpxXml,
      'application/gpx+xml;charset=utf-8'
    ).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err || 'Error');
      setCanvasCadToast(`⚠ Gagal mengekspor GPX: ${msg}`);
    });

    // Keep the finished track and waypoints visible in the app's active layer / GPX manager
    if (current.points.length >= 1) {
      const finishedRoute = convertTracklogSessionToTacticalRoute({
        trackName: finalTrackName,
        points: current.points,
        totalDistanceMeters: current.totalDistanceMeters,
        sessionId: `trk-gpx-${Date.now()}`,
      });
      setLayers((prev) => ({
        ...prev,
        showGpxLayer: true,
        showKmlVectors: true,
        showWaypoints: true,
      }));
      setRoutes((prev) => [finishedRoute, ...prev]);
      if (finishedRoute.points.length >= 2) {
        void computeTracklogDemSlopeAnalysis({
          points: finishedRoute.points,
          zone: activeCalibration.zone || 49,
          isSouthHemi: activeCalibration.hemisphere !== 'N',
          datum: currentDatum,
          stepMeters: DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS,
        }).then((res) => {
          setRoutes((prev) =>
            prev.map((r) =>
              r.id === finishedRoute.id
                ? {
                    ...r,
                    slopeSegments: res.segments,
                    slopeSummary: res.summary,
                  }
                : r
            )
          );
        });
      }
    } else {
      setLayers((prev) => ({ ...prev, showWaypoints: true }));
    }

    // Clear temporary auto-save buffer and reset state machine to IDLE
    const resetSession = transitionTracklogState(current, 'STOP_AND_RESET', Date.now());
    tracklogSessionRef.current = resetSession;
    setTracklogSession(resetSession);
    void clearTracklogSessionFromStorage();
    setIsTracklogSaveModalOpen(false);
    setCanvasCadToast(
      `✅ Tracklog "${finalTrackName}" (${current.points.length} titik, ${current.waypoints.length} WP) disimpan ke Layer Aktif & diekspor ke GPX 1.1.`
    );
  }, [activeCalibration.zone, activeCalibration.hemisphere, currentDatum]);

  const handleDiscardTracklogSession = useCallback(() => {
    const resetSession = transitionTracklogState(
      tracklogSessionRef.current,
      'STOP_AND_RESET',
      Date.now()
    );
    tracklogSessionRef.current = resetSession;
    setTracklogSession(resetSession);
    void clearTracklogSessionFromStorage();
    setIsTracklogSaveModalOpen(false);
    setCanvasCadToast('🗑️ Sesi perekaman Tracklog dibersihkan.');
  }, []);

  // "Navigate To" Feature State (Dedicated Target List Modal + 600ms Long-Press + Live HUD & Bearing Line)
  const [navTarget, setNavTarget] = useState<NavigationTarget | null>(null);
  const [isNavigateToModalOpen, setIsNavigateToModalOpen] = useState<boolean>(false);

  // Screen Wake Lock (Keep Screen On): active whenever settings.keepScreenOn && (REC || NavTo)
  const isWakeLockRequired = shouldEnableScreenWakeLock({
    keepScreenOn: settings.keepScreenOn,
    isRecordingTracklog: tracklogSession.state === 'RECORDING',
    isNavigatingToTarget: Boolean(navTarget),
  });

  useEffect(() => {
    if (!isWakeLockRequired) {
      void releaseTracklogWakeLock();
      return;
    }

    void requestTracklogWakeLock();

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void requestTracklogWakeLock();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      void releaseTracklogWakeLock();
    };
  }, [isWakeLockRequired, requestTracklogWakeLock, releaseTracklogWakeLock]);

  // Unified Right Side Menu Visibility State + Gaia GPS-Style "+" / "X" Map Interaction Tools Toggle
  const [isSidebarsVisible, setIsSidebarsVisible] = useState<boolean>(true);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState<boolean>(false);
  const [is3DOpen, setIs3DOpen] = useState<boolean>(false);
  const rightToolsMenuState = useMemo(
    () => computeRightSidebarToolsMenuState(activeTool, isToolsMenuOpen),
    [activeTool, isToolsMenuOpen]
  );

  const hasOpenModalOrPopup = Boolean(
    is3DOpen ||
      isMapManagerOpen ||
      isOfflineManagerOpen ||
      isFeatureManagerOpen ||
      isProtractorMenuOpen ||
      isBelajarMenuOpen ||
      isSimulatorOpen ||
      isPythonOpen ||
      isImportOpen ||
      isHelpOpen ||
      isMobileSidebarOpen ||
      isCropPrintModalOpen ||
      isGeoreferencerOpen ||
      isCoordinateInspectorOpen ||
      isDeclinationCalcOpen ||
      isExitConfirmOpen ||
      isProjectManagerOpen ||
      isGpsTelemetryOpen ||
      showPreMissionOfflinePrompt ||
      isGpsPopupOpen ||
      isQuickWpModalOpen ||
      isTracklogSaveModalOpen ||
      isNavigateToModalOpen ||
      Boolean(selectedTrackId) ||
      Boolean(selectedWaypointId) ||
      Boolean(selectedAreaId) ||
      (isTouchOrNative && isCrosshairPlottingTool(activeTool))
  );

  const cancelActiveCrosshairPlottingRef = useRef<() => void>(() => {});

  // Android Hardware Back Button Priority Handler (strictly guarded by Capacitor.isNativePlatform()):
  // 1. If Exit Confirmation modal is open -> close it (cancel exit).
  // 2. Else if any modal, Print Studio, Offline Manager, Data menu, Settings, dropdown, or map context menu is open -> close ONLY that active overlay.
  // 3. Else (main map screen, no overlays open) -> open Exit Confirmation modal.
  const androidBackStateRef = useRef<{
    isExitConfirmOpen: () => boolean;
    onCloseExitConfirm: () => void;
    isPrintStudioOpen: () => boolean;
    onClosePrintStudio: () => void;
    onCloseActiveOverlay: () => boolean;
    onOpenExitConfirm: () => void;
  }>({
    isExitConfirmOpen: () => false,
    onCloseExitConfirm: () => {},
    isPrintStudioOpen: () => false,
    onClosePrintStudio: () => {},
    onCloseActiveOverlay: () => false,
    onOpenExitConfirm: () => {},
  });

  androidBackStateRef.current = {
    isExitConfirmOpen: () => isExitConfirmOpen,
    onCloseExitConfirm: () => setIsExitConfirmOpen(false),
    isPrintStudioOpen: () => isPrintModeActive || isCropPrintModalOpen,
    onClosePrintStudio: handleClosePrintStudio,
    onCloseActiveOverlay: () => {
      // 2a. Close any open modal owned by App.tsx (topmost/highest priority first)
      if (is3DOpen) {
        setIs3DOpen(false);
        return true;
      }
      if (isQuickWpModalOpen) {
        setIsQuickWpModalOpen(false);
        setQuickWpSnapshot(null);
        return true;
      }
      if (isTracklogSaveModalOpen) {
        setIsTracklogSaveModalOpen(false);
        return true;
      }
      if (showPreMissionOfflinePrompt) {
        setShowPreMissionOfflinePrompt(false);
        return true;
      }
      if (isDeclinationCalcOpen) {
        setIsDeclinationCalcOpen(false);
        return true;
      }
      if (isNavigateToModalOpen) {
        setIsNavigateToModalOpen(false);
        return true;
      }
      if (isProjectManagerOpen) {
        setIsProjectManagerOpen(false);
        return true;
      }
      if (isGpsTelemetryOpen) {
        setIsGpsTelemetryOpen(false);
        return true;
      }
      if (isCoordinateInspectorOpen) {
        setIsCoordinateInspectorOpen(false);
        return true;
      }
      if (isGeoreferencerOpen) {
        setIsGeoreferencerOpen(false);
        return true;
      }
      if (isOfflineManagerOpen) {
        setIsOfflineManagerOpen(false);
        return true;
      }
      if (isFeatureManagerOpen) {
        setIsFeatureManagerOpen(false);
        return true;
      }
      if (isMapManagerOpen) {
        setIsMapManagerOpen(false);
        return true;
      }
      if (isImportOpen) {
        setIsImportOpen(false);
        return true;
      }
      if (isSimulatorOpen) {
        setIsSimulatorOpen(false);
        return true;
      }
      if (isPythonOpen) {
        setIsPythonOpen(false);
        return true;
      }
      if (isHelpOpen) {
        setIsHelpOpen(false);
        return true;
      }

      // 2b. Check Header overlays (Settings modal or active Map/Layers/More dropdown)
      if (typeof window !== 'undefined') {
        const headerCheckDetail = { handled: false };
        window.dispatchEvent(
          new CustomEvent('landnav:android-back-check', { detail: headerCheckDetail })
        );
        if (headerCheckDetail.handled) {
          return true;
        }
      }

      // 2c. Close Print Studio (on-map frame or full modal)
      if (isCropPrintModalOpen || isPrintModeActive) {
        handleClosePrintStudio();
        return true;
      }

      // 2d. Check Map Canvas overlays (in-place rename, tap context menu, long-press popup)
      if (typeof window !== 'undefined') {
        const canvasCheckDetail = { handled: false };
        window.dispatchEvent(
          new CustomEvent('landnav:android-back-check-canvas', { detail: canvasCheckDetail })
        );
        if (canvasCheckDetail.handled) {
          return true;
        }
      }

      // 2e. Close secondary map popups / panels / menus
      if (isGpsPopupOpen) {
        handleDismissGpsPopup();
        return true;
      }
      if (isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
        return true;
      }
      if (isBelajarMenuOpen) {
        setIsBelajarMenuOpen(false);
        return true;
      }
      if (isProtractorMenuOpen) {
        setIsProtractorMenuOpen(false);
        return true;
      }
      if (isToolsMenuOpen) {
        setIsToolsMenuOpen(false);
        return true;
      }
      // 2f. Cancel active mobile/APK crosshair plotting session (Waypoint, Route, or Area) on Android hardware Back button
      if (isTouchOrNative && isCrosshairPlottingTool(activeTool)) {
        cancelActiveCrosshairPlottingRef.current();
        return true;
      }
      // 2g. Close Gaia-style Waypoint Bottom Sheet, Area Bottom Sheet, or Track Bottom Sheet before triggering Exit Confirmation
      if (selectedWaypointId) {
        setSelectedWaypointId(null);
        return true;
      }
      if (selectedAreaId) {
        setSelectedAreaId(null);
        return true;
      }
      if (selectedTrackId) {
        setSelectedTrackId(null);
        return true;
      }
      // 2h. Exit Clean Map Mode ("Mode Layar Lega") and restore all menus on Android hardware Back button
      if (!isSidebarsVisible) {
        setIsSidebarsVisible(true);
        return true;
      }

      return false;
    },
    onOpenExitConfirm: () => setIsExitConfirmOpen(true),
  };

  useEffect(() => {
    return registerAndroidPrintStudioBackHandler({
      isExitConfirmOpen: () => androidBackStateRef.current.isExitConfirmOpen(),
      onCloseExitConfirm: () => androidBackStateRef.current.onCloseExitConfirm(),
      isPrintStudioOpen: () => androidBackStateRef.current.isPrintStudioOpen(),
      onClosePrintStudio: () => androidBackStateRef.current.onClosePrintStudio(),
      onCloseActiveOverlay: () => androidBackStateRef.current.onCloseActiveOverlay(),
      onOpenExitConfirm: () => androidBackStateRef.current.onOpenExitConfirm(),
    });
  }, []);

  // Measure combined top Header + Print Studio sub-header height so the floating Print Studio control card always sits cleanly below them on mobile & desktop
  useLayoutEffect(() => {
    if (!isPrintModeActive) return;
    const measureHeaderBottom = () => {
      if (!isSidebarsVisible) {
        setPrintHeaderBottomOffsetPx(10);
        return;
      }
      const headerEl = cleanMapHeaderOverlayRef.current;
      if (headerEl) {
        const measuredHeight = Math.ceil(headerEl.getBoundingClientRect().height);
        if (measuredHeight > 0) {
          setPrintHeaderBottomOffsetPx(measuredHeight + 8);
          return;
        }
      }
      setPrintHeaderBottomOffsetPx(100);
    };

    measureHeaderBottom();
    const headerEl = cleanMapHeaderOverlayRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (headerEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(measureHeaderBottom);
      resizeObserver.observe(headerEl);
    }
    window.addEventListener('resize', measureHeaderBottom);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureHeaderBottom);
    };
  }, [isPrintModeActive, isCropPrintModalOpen, isSidebarsVisible]);

  const handleSmartMapSingleTap = useCallback(() => {
    try {
      if (
        shouldToggleSidebarsOnMapTap({
          activeTool,
          hasOpenModalOrPopup,
        })
      ) {
        setIsSidebarsVisible((prev) => !prev);
      }
    } catch (err) {
      console.warn('[LANDNAV] Smart map single tap handler error:', err);
    }
  }, [activeTool, hasOpenModalOrPopup]);

  const allLoadedWaypointsForNav = useMemo(() => {
    const mapId = activeMapItem?.id || 'global-online-map';
    const mapLms =
      mapLandmarksByMapId[mapId] ??
      (activeMapItem?.landmarks && activeMapItem.landmarks.length > 0
        ? activeMapItem.landmarks
        : []);
    return [...customWaypoints, ...mapLms];
  }, [customWaypoints, mapLandmarksByMapId, activeMapItem]);

  const sortedNavigationTargets = useMemo(() => {
    const gpsOrig =
      isGpsActive &&
      gpsLocation &&
      Number.isFinite(gpsLocation.latitude) &&
      Number.isFinite(gpsLocation.longitude)
        ? { lat: gpsLocation.latitude, lng: gpsLocation.longitude }
        : null;
    return buildSortedNavigationTargetsList({
      waypoints: allLoadedWaypointsForNav,
      kmlFeatures,
      sessionWaypoints: tracklogSession.waypoints,
      gpsOrigin: gpsOrig,
      zone: activeCalibration.zone || 49,
      isSouthHemi: activeCalibration.hemisphere !== 'N',
      datum: currentDatum,
      units: activeUnits,
    });
  }, [
    allLoadedWaypointsForNav,
    kmlFeatures,
    tracklogSession.waypoints,
    isGpsActive,
    gpsLocation,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
    activeUnits,
  ]);

  const liveNavigationTelemetry = useMemo(() => {
    const gpsOrig =
      isGpsActive &&
      gpsLocation &&
      Number.isFinite(gpsLocation.latitude) &&
      Number.isFinite(gpsLocation.longitude)
        ? { lat: gpsLocation.latitude, lng: gpsLocation.longitude }
        : null;
    const fallbackOrig = {
      lat: onlineCamera?.centerLat ?? GLOBAL_DEFAULT_VIEW.centerLat,
      lng: onlineCamera?.centerLon ?? GLOBAL_DEFAULT_VIEW.centerLon,
    };
    return computeLiveNavigationTelemetry({
      navTarget,
      gpsOrigin: gpsOrig,
      fallbackOrigin: fallbackOrig,
      compassHeadingDeg: compassHeading,
      units: activeUnits,
    });
  }, [navTarget, isGpsActive, gpsLocation, onlineCamera, compassHeading, activeUnits]);

  const [navSlopeAnalysis, setNavSlopeAnalysis] = useState<DirectNavigationSlopeAnalysis | null>(
    null
  );
  const [navPathMode, setNavPathMode] = useState<NavigateToPathMode>('direct');
  const [navRoutingMode, setNavRoutingMode] = useState<NavigateToRoutingMode>('trail');
  const navRoutingModeRef = useRef<NavigateToRoutingMode>(navRoutingMode);
  navRoutingModeRef.current = navRoutingMode;
  const [isCalculatingNavRoute, setIsCalculatingNavRoute] = useState<boolean>(false);
  const [navRoutedResult, setNavRoutedResult] = useState<RouteSegmentResult | null>(null);
  const [navRoutedSlopeSegments, setNavRoutedSlopeSegments] = useState<DrawnRouteSlopeSegment[]>(
    []
  );
  const [navRouteFallbackReason, setNavRouteFallbackReason] = useState<string | null>(null);
  const navRouteRequestSeqRef = useRef<number>(0);

  // Sync latest origin coordinates into a ref on every GPS tick (ZERO network/API calls on GPS updates)
  const latestNavOriginRef = useRef<{ lat: number; lng: number }>({
    lat: liveNavigationTelemetry?.originLat ?? onlineCamera?.centerLat ?? GLOBAL_DEFAULT_VIEW.centerLat,
    lng: liveNavigationTelemetry?.originLng ?? onlineCamera?.centerLon ?? GLOBAL_DEFAULT_VIEW.centerLon,
  });
  if (liveNavigationTelemetry) {
    latestNavOriginRef.current = {
      lat: liveNavigationTelemetry.originLat,
      lng: liveNavigationTelemetry.originLng,
    };
  } else {
    latestNavOriginRef.current = {
      lat:
        isGpsActive && gpsLocation && Number.isFinite(gpsLocation.latitude)
          ? gpsLocation.latitude
          : onlineCamera?.centerLat ?? GLOBAL_DEFAULT_VIEW.centerLat,
      lng:
        isGpsActive && gpsLocation && Number.isFinite(gpsLocation.longitude)
          ? gpsLocation.longitude
          : onlineCamera?.centerLon ?? GLOBAL_DEFAULT_VIEW.centerLon,
    };
  }

  const [isCalculatingSafePath, setIsCalculatingSafePath] = useState<boolean>(false);
  const [navSafePathResult, setNavSafePathResult] = useState<SafePathComputationResult | null>(
    null
  );
  const [navActiveTurnIndex, setNavActiveTurnIndex] = useState<number>(0);

  // One-Shot Navigate To Router: ONLY invoked on (a) initial navTarget select, (b) mode switch, or (c) manual "↻ Hitung Ulang".
  // NEVER triggered automatically on watchPosition GPS updates.
  const executeOneShotNavRoute = useCallback(
    (
      target: NavigationTarget,
      mode: NavigateToRoutingMode,
      originOverride?: { lat: number; lng: number }
    ) => {
      const origin = originOverride ?? latestNavOriginRef.current;
      const reqId = ++navRouteRequestSeqRef.current;

      if (mode === 'safe_path') {
        const guard = checkSafePathDistanceGuard(
          origin.lat,
          origin.lng,
          target.lat,
          target.lng
        );

        if (!guard.allowed) {
          setCanvasCadToast(guard.toastMessage || SAFE_PATH_DISTANCE_GUARD_TOAST);
          setNavPathMode('direct');
          setNavRoutingMode('straight');
          setIsCalculatingSafePath(false);
          setIsCalculatingNavRoute(false);
          setNavRoutedResult({
            points: [
              { lat: origin.lat, lng: origin.lng },
              { lat: target.lat, lng: target.lng },
            ],
            usedMode: 'straight',
            isFallback: true,
            fallbackReason: guard.toastMessage || SAFE_PATH_DISTANCE_GUARD_TOAST,
          });
          setNavRouteFallbackReason(guard.toastMessage || SAFE_PATH_DISTANCE_GUARD_TOAST);
          return;
        }

        setNavPathMode('safe_path');
        setNavRoutingMode('safe_path');
        setIsCalculatingSafePath(true);
        setIsCalculatingNavRoute(false);
        setNavRouteFallbackReason(null);
        setNavActiveTurnIndex(0);

        void computeSafePathAsync({
          originLat: origin.lat,
          originLng: origin.lng,
          targetLat: target.lat,
          targetLng: target.lng,
        })
          .then((res) => {
            if (reqId !== navRouteRequestSeqRef.current) return;
            setIsCalculatingSafePath(false);
            if (!res.success) {
              setCanvasCadToast(res.errorReason || SAFE_PATH_DISTANCE_GUARD_TOAST);
              setNavPathMode('direct');
              setNavRoutingMode('straight');
              setNavSafePathResult(null);
              return;
            }
            setNavSafePathResult(res);
            setNavActiveTurnIndex(0);
          })
          .catch(() => {
            if (reqId !== navRouteRequestSeqRef.current) return;
            setIsCalculatingSafePath(false);
            setNavPathMode('direct');
            setNavRoutingMode('straight');
          });
        return;
      }

      // Routing modes handled by routingService.getRouteSegment ('trail' | 'road' | 'straight')
      setNavPathMode('direct');
      setNavRoutingMode(mode);
      setIsCalculatingSafePath(false);
      setNavSafePathResult(null);
      setNavActiveTurnIndex(0);

      if (mode === 'straight') {
        setIsCalculatingNavRoute(false);
        setNavRoutedResult({
          points: [
            { lat: origin.lat, lng: origin.lng },
            { lat: target.lat, lng: target.lng },
          ],
          usedMode: 'straight',
          isFallback: false,
        });
        setNavRoutedSlopeSegments([]);
        setNavRouteFallbackReason(null);
        return;
      }

      setIsCalculatingNavRoute(true);
      setNavRouteFallbackReason(null);

      void getRouteSegment(
        { lat: origin.lat, lng: origin.lng },
        { lat: target.lat, lng: target.lng },
        mode
      )
        .then((res) => {
          if (reqId !== navRouteRequestSeqRef.current) return;
          setIsCalculatingNavRoute(false);
          setNavRoutedResult(res);
          setNavActiveTurnIndex(0);
          if (res.isFallback && res.fallbackReason) {
            setNavRouteFallbackReason(res.fallbackReason);
            setCanvasCadToast(res.fallbackReason);
          } else {
            setNavRouteFallbackReason(null);
          }
        })
        .catch(() => {
          if (reqId !== navRouteRequestSeqRef.current) return;
          setIsCalculatingNavRoute(false);
          setNavRoutedResult({
            points: [
              { lat: origin.lat, lng: origin.lng },
              { lat: target.lat, lng: target.lng },
            ],
            usedMode: 'straight',
            isFallback: true,
            fallbackReason: 'Jalur tidak ditemukan (<150m) — menggunakan Garis Lurus',
          });
          setNavRouteFallbackReason('Jalur tidak ditemukan (<150m) — menggunakan Garis Lurus');
        });
    },
    []
  );

  // Trigger (a): ONE-SHOT route calculation when navTarget initially changes (NEVER depends on GPS ticks)
  useEffect(() => {
    navRouteRequestSeqRef.current += 1;
    if (!navTarget) {
      setNavPathMode('direct');
      setIsCalculatingSafePath(false);
      setNavSafePathResult(null);
      setIsCalculatingNavRoute(false);
      setNavRoutedResult(null);
      setNavRoutedSlopeSegments([]);
      setNavRouteFallbackReason(null);
      setNavActiveTurnIndex(0);
      return;
    }

    const initialMode: NavigateToRoutingMode =
      navRoutingModeRef.current === 'safe_path' ? 'trail' : navRoutingModeRef.current;
    executeOneShotNavRoute(navTarget, initialMode);
  }, [navTarget?.id, executeOneShotNavRoute]);

  // Compute local DEM Green/Yellow/Red slope segments whenever a snapped trail/road NavTo polyline is produced
  useEffect(() => {
    if (
      !navTarget ||
      !navRoutedResult ||
      navRoutedResult.isFallback ||
      navRoutedResult.usedMode === 'straight' ||
      navRoutedResult.points.length < 2
    ) {
      setNavRoutedSlopeSegments([]);
      return;
    }

    let cancelled = false;
    const zone = activeCalibration.zone || 49;
    const isSouth = activeCalibration.hemisphere !== 'N';
    const vertices: RouteVertex[] = navRoutedResult.points.map((pt, idx) => {
      const [easting, northing] = latLonToUtm(pt.lat, pt.lng, zone, isSouth, currentDatum);
      return {
        id: `nav-snap-${idx}`,
        easting,
        northing,
        lat: pt.lat,
        lon: pt.lng,
        routingMode: navRoutedResult.usedMode,
        isFallback: false,
      };
    });

    void computeDrawnRouteSlopeAnalysis({
      points: vertices,
      zone,
      isSouthHemi: isSouth,
      datum: currentDatum,
    }).then((res) => {
      if (!cancelled) {
        setNavRoutedSlopeSegments(res.segments);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    navTarget?.id,
    navRoutedResult,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
    isOnline,
  ]);

  useEffect(() => {
    if (!navTarget || !liveNavigationTelemetry) {
      setNavSlopeAnalysis(null);
      return;
    }

    let cancelled = false;
    const { originLat, originLng } = liveNavigationTelemetry;
    void computeDirectNavigationSlopeAnalysis({
      originLat,
      originLng,
      targetLat: navTarget.lat,
      targetLng: navTarget.lng,
    }).then((analysis) => {
      if (!cancelled) {
        setNavSlopeAnalysis(analysis);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    navTarget?.id,
    navTarget?.lat,
    navTarget?.lng,
    liveNavigationTelemetry?.originLat,
    liveNavigationTelemetry?.originLng,
    isOnline,
  ]);

  // Trigger (b): User switches Navigate To routing mode ('trail' | 'road' | 'straight' | 'safe_path')
  const handleChangeNavRoutingMode = useCallback(
    (nextMode: NavigateToRoutingMode) => {
      if (!navTarget) {
        setNavRoutingMode(nextMode);
        setNavPathMode(nextMode === 'safe_path' ? 'safe_path' : 'direct');
        return;
      }
      executeOneShotNavRoute(navTarget, nextMode);
    },
    [navTarget, executeOneShotNavRoute]
  );

  // Trigger (c): User manually taps compact "↻ Hitung Ulang" button
  const handleRecalculateNavRoute = useCallback(() => {
    if (!navTarget) return;
    executeOneShotNavRoute(navTarget, navRoutingModeRef.current);
  }, [navTarget, executeOneShotNavRoute]);

  const handleChangeNavPathMode = useCallback(
    (nextMode: NavigateToPathMode) => {
      handleChangeNavRoutingMode(nextMode === 'safe_path' ? 'safe_path' : 'straight');
    },
    [handleChangeNavRoutingMode]
  );

  const snappedNavTurnPoints = useMemo(() => {
    if (
      navPathMode === 'safe_path' ||
      !navRoutedResult ||
      navRoutedResult.isFallback ||
      navRoutedResult.usedMode === 'straight' ||
      navRoutedResult.points.length < 2
    ) {
      return [];
    }
    return buildSnappedNavTurnPoints(navRoutedResult.points);
  }, [navPathMode, navRoutedResult]);

  // Compute live Tactical Turn Guidance for BOTH Safe Path and Snapped Trail/Road polylines (pure local math on GPS ticks)
  const navTurnGuidance = useMemo(() => {
    if (!liveNavigationTelemetry) return null;

    if (
      navPathMode === 'safe_path' &&
      navSafePathResult &&
      navSafePathResult.success &&
      navSafePathResult.turnPoints.length > 0
    ) {
      return computeTacticalTurnGuidance({
        currentLat: liveNavigationTelemetry.originLat,
        currentLng: liveNavigationTelemetry.originLng,
        turnPoints: navSafePathResult.turnPoints,
        activeTurnIndex: navActiveTurnIndex,
        compassHeadingDeg: compassHeading,
        units: activeUnits,
      });
    }

    if (
      (navRoutingMode === 'trail' || navRoutingMode === 'road') &&
      snappedNavTurnPoints.length > 0
    ) {
      return computeTacticalTurnGuidance({
        currentLat: liveNavigationTelemetry.originLat,
        currentLng: liveNavigationTelemetry.originLng,
        turnPoints: snappedNavTurnPoints,
        activeTurnIndex: navActiveTurnIndex,
        compassHeadingDeg: compassHeading,
        units: activeUnits,
      });
    }

    return null;
  }, [
    navPathMode,
    navRoutingMode,
    navSafePathResult,
    snappedNavTurnPoints,
    liveNavigationTelemetry,
    navActiveTurnIndex,
    compassHeading,
    activeUnits,
  ]);

  // Persist auto-advanced turn index when user comes within 20m of an intermediate turn point
  useEffect(() => {
    if (navTurnGuidance && navTurnGuidance.activeTurnIndex !== navActiveTurnIndex) {
      setNavActiveTurnIndex(navTurnGuidance.activeTurnIndex);
    }
  }, [navTurnGuidance, navActiveTurnIndex]);

  // 3D Topographic Surface Distance & Interactive Elevation Profile State
  const [navTopographyAnalysis, setNavTopographyAnalysis] =
    useState<RouteTopographyAnalysis | null>(null);
  const [routeTopographyAnalysis, setRouteTopographyAnalysis] =
    useState<RouteTopographyAnalysis | null>(null);
  const [isComputingTopography, setIsComputingTopography] = useState<boolean>(false);
  const [elevationScrubPoint, setElevationScrubPoint] =
    useState<ElevationScrubMapMarkerState | null>(null);
  const [isElevationSheetExpanded, setIsElevationSheetExpanded] = useState<boolean>(false);
  const [demSourcePref, setDemSourcePref] = useState<DemSourcePref>(() =>
    getStoredDemSourcePref()
  );

  useEffect(() => {
    const handleDemPrefChanged = (ev: Event) => {
      const customEv = ev as CustomEvent<{ pref?: unknown }>;
      const next = customEv.detail?.pref;
      if (isValidDemSourcePref(next)) {
        setDemSourcePref(next);
      } else {
        setDemSourcePref(getStoredDemSourcePref());
      }
    };
    window.addEventListener(DEM_SOURCE_PREF_CHANGED_EVENT, handleDemPrefChanged);
    return () => {
      window.removeEventListener(DEM_SOURCE_PREF_CHANGED_EVENT, handleDemPrefChanged);
    };
  }, []);

  // Compute 3D topography for active Navigate To route (Safe Path, Snapped Trail/Road, or Garis Lurus fallback) using local DEM tiles
  useEffect(() => {
    if (!navTarget || !liveNavigationTelemetry) {
      setNavTopographyAnalysis(null);
      return;
    }

    let cancelled = false;
    setIsComputingTopography(true);

    const hasSnappedTrailOrRoad =
      navPathMode !== 'safe_path' &&
      Boolean(
        navRoutedResult &&
          !navRoutedResult.isFallback &&
          navRoutedResult.usedMode !== 'straight' &&
          navRoutedResult.points.length >= 2
      );

    const routeCoords: Array<{ lat: number; lng: number }> =
      navPathMode === 'safe_path' &&
      navSafePathResult?.success &&
      navSafePathResult.waypoints.length >= 2
        ? navSafePathResult.waypoints.map((wp) => ({ lat: wp.lat, lng: wp.lng }))
        : hasSnappedTrailOrRoad
        ? navRoutedResult!.points.map((pt) => ({ lat: pt.lat, lng: pt.lng }))
        : [
            {
              lat: liveNavigationTelemetry.originLat,
              lng: liveNavigationTelemetry.originLng,
            },
            {
              lat: navTarget.lat,
              lng: navTarget.lng,
            },
          ];

    void analyzeRouteTopography(routeCoords, { stepMeters: 25, demSourcePref })
      .then((res) => {
        if (!cancelled) {
          setNavTopographyAnalysis(res);
          setIsComputingTopography(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsComputingTopography(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    navTarget?.id,
    navTarget?.lat,
    navTarget?.lng,
    liveNavigationTelemetry?.originLat,
    liveNavigationTelemetry?.originLng,
    navPathMode,
    navSafePathResult,
    navRoutedResult,
    isOnline,
    demSourcePref,
  ]);

  // Compute 3D topography for active Drawn Route (live draft) or Selected Saved Route
  const selectedSavedRoute = useMemo(
    () =>
      selectedTrackId
        ? routes.find((r) => r.id === selectedTrackId && shouldRenderRouteForLayers(r, layers)) ||
          null
        : null,
    [selectedTrackId, routes, layers]
  );

  // Layer Manager Sync: If user unchecks GPX/Vector layer while a track is selected, immediately hide highlight casing & reset selectedTrackId = null
  useEffect(() => {
    if (!selectedTrackId) return;
    const activeTrack = routes.find((r) => r.id === selectedTrackId);
    if (!activeTrack || !shouldRenderRouteForLayers(activeTrack, layers)) {
      setSelectedTrackId(null);
    }
  }, [selectedTrackId, routes, layers]);

  // Resolve selected Waypoint / Landmark (including imported KML/GPX Point pins) when selectedWaypointId !== null
  const selectedWaypoint = useMemo<MapWaypoint | null>(() => {
    if (!selectedWaypointId || !layers.showWaypoints) return null;
    const foundWp = [...customWaypoints, ...currentMapLandmarks].find(
      (w) => w.id === selectedWaypointId && w.visible !== false
    );
    if (foundWp) return foundWp;

    const foundKmlPt = kmlFeatures.find(
      (kf) =>
        kf.id === selectedWaypointId &&
        kf.type === 'Point' &&
        kf.coordinates[0] &&
        shouldRenderKmlFeatureForLayers(kf, layers)
    );
    if (foundKmlPt && foundKmlPt.coordinates[0]) {
      const [lon, lat] = foundKmlPt.coordinates[0];
      const zone = activeCalibration.zone || 49;
      const isSouth = activeCalibration.hemisphere !== 'N';
      const [easting, northing] = latLonToUtm(lat, lon, zone, isSouth, currentDatum);
      return {
        id: foundKmlPt.id,
        name: foundKmlPt.name || 'Titik KML/GPX',
        category: 'post',
        utmEasting: Math.round(easting),
        utmNorthing: Math.round(northing),
        elevationMeters: null,
        description: foundKmlPt.description || 'Diimpor dari KML/GPX',
        color: foundKmlPt.color || '#f59e0b',
        isCustom: true,
        visible: true,
      };
    }
    return null;
  }, [
    selectedWaypointId,
    layers,
    customWaypoints,
    currentMapLandmarks,
    kmlFeatures,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
  ]);

  // Layer Manager Sync: If user unchecks Pin Waypoint & Landmark while a waypoint is selected, immediately hide highlight & reset selectedWaypointId = null
  useEffect(() => {
    if (!selectedWaypointId) return;
    if (!layers.showWaypoints) {
      setSelectedWaypointId(null);
      return;
    }
    const existsInWaypoints = [...customWaypoints, ...currentMapLandmarks].some(
      (w) => w.id === selectedWaypointId && w.visible !== false
    );
    const existsInKmlPoints = kmlFeatures.some(
      (kf) =>
        kf.id === selectedWaypointId &&
        kf.type === 'Point' &&
        shouldRenderKmlFeatureForLayers(kf, layers)
    );
    if (!existsInWaypoints && !existsInKmlPoints) {
      setSelectedWaypointId(null);
    }
  }, [selectedWaypointId, layers, customWaypoints, currentMapLandmarks, kmlFeatures]);

  const handleUpdateSelectedWaypoint = useCallback(
    (updatedWp: MapWaypoint) => {
      const isCustomWp = customWaypoints.some((w) => w.id === updatedWp.id);
      if (isCustomWp) {
        setCustomWaypoints((prev) =>
          prev.map((w) => (w.id === updatedWp.id ? { ...updatedWp, isCustom: true } : w))
        );
        setCanvasCadToast(`Waypoint "${updatedWp.name}" berhasil diperbarui.`);
        return;
      }
      const isLandmarkWp = currentMapLandmarks.some((w) => w.id === updatedWp.id);
      if (isLandmarkWp) {
        handleUpdateLandmark(updatedWp);
        setCanvasCadToast(`Landmark "${updatedWp.name}" berhasil diperbarui.`);
        return;
      }
      const isKmlPoint = kmlFeatures.some((kf) => kf.id === updatedWp.id && kf.type === 'Point');
      if (isKmlPoint) {
        const zone = activeCalibration.zone || 49;
        const isSouth = activeCalibration.hemisphere !== 'N';
        const ll = utmToLatLon(
          updatedWp.utmEasting,
          updatedWp.utmNorthing,
          zone,
          isSouth,
          currentDatum
        );
        setKmlFeatures((prev) =>
          prev.map((kf) =>
            kf.id === updatedWp.id
              ? {
                  ...kf,
                  name: updatedWp.name,
                  description: updatedWp.description,
                  color: updatedWp.color,
                  coordinates: [[ll.lon, ll.lat]],
                  latLonCoordinates: [[ll.lat, ll.lon]],
                }
              : kf
          )
        );
        setCanvasCadToast(`Titik "${updatedWp.name}" berhasil diperbarui.`);
      }
    },
    [
      customWaypoints,
      currentMapLandmarks,
      handleUpdateLandmark,
      kmlFeatures,
      activeCalibration.zone,
      activeCalibration.hemisphere,
      currentDatum,
    ]
  );

  const handleDeleteSelectedWaypoint = useCallback(
    (waypointId: string) => {
      const isCustomWp = customWaypoints.some((w) => w.id === waypointId);
      if (isCustomWp) {
        setCustomWaypoints((prev) => prev.filter((w) => w.id !== waypointId));
      } else if (currentMapLandmarks.some((w) => w.id === waypointId)) {
        handleDeleteLandmark(waypointId);
      } else {
        setKmlFeatures((prev) => prev.filter((kf) => kf.id !== waypointId));
      }
      void deleteWaypointPhotos(waypointId);
      setSelectedWaypointId(null);
      setCanvasCadToast('Waypoint berhasil dihapus dari peta.');
    },
    [customWaypoints, currentMapLandmarks, handleDeleteLandmark]
  );

  // Resolve selected Polygon / Area (including imported KML/KMZ/GeoJSON Polygon features) when selectedAreaId !== null
  const selectedArea = useMemo<TacticalArea | null>(() => {
    if (!selectedAreaId) return null;
    const foundArea = areas.find(
      (a) => a.id === selectedAreaId && shouldRenderAreaForLayers(a, layers)
    );
    if (foundArea) return foundArea;

    const foundKmlPoly = kmlFeatures.find(
      (kf) =>
        kf.id === selectedAreaId &&
        kf.type === 'Polygon' &&
        kf.coordinates.length >= 3 &&
        shouldRenderKmlFeatureForLayers(kf, layers)
    );
    if (foundKmlPoly) {
      const zone = activeCalibration.zone || 49;
      const isSouth = activeCalibration.hemisphere !== 'N';
      const vertices: RouteVertex[] = foundKmlPoly.coordinates.map(([lon, lat], idx) => {
        const [easting, northing] = latLonToUtm(lat, lon, zone, isSouth, currentDatum);
        return {
          id: `${foundKmlPoly.id}-v-${idx}`,
          easting: Math.round(easting),
          northing: Math.round(northing),
          lat,
          lon,
        };
      });
      const calc = calculatePolygonAreaAndPerimeter(vertices);
      return {
        id: foundKmlPoly.id,
        name: foundKmlPoly.name || 'Poligon KML/GeoJSON',
        description: foundKmlPoly.description || 'Diimpor dari KML/GeoJSON',
        color: foundKmlPoly.color || '#FFA500',
        fillColor: foundKmlPoly.fillColor || foundKmlPoly.color || '#FFA500',
        fillOpacity:
          typeof foundKmlPoly.fillOpacity === 'number' && foundKmlPoly.fillOpacity > 0
            ? foundKmlPoly.fillOpacity
            : 0.35,
        size: 1,
        weight: 1,
        visible: true,
        points: vertices,
        latLonCoordinates: foundKmlPoly.coordinates.map(([lon, lat]) => [lat, lon]),
        areaSqMeters: calc.areaSqMeters,
        areaHectares: calc.areaHectares,
        areaSqKm: calc.areaSqKm,
        perimeterMeters: calc.perimeterMeters,
        centroidUtm: [calc.centroid.easting, calc.centroid.northing],
        createdAt: '',
      };
    }
    return null;
  }, [
    selectedAreaId,
    areas,
    layers,
    kmlFeatures,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
  ]);

  // Layer Manager Sync: If user unchecks Vektor KML/KMZ & Rute/Area while a polygon/area is selected, immediately hide highlight & reset selectedAreaId = null
  useEffect(() => {
    if (!selectedAreaId) return;
    const existsInAreas = areas.some(
      (a) => a.id === selectedAreaId && shouldRenderAreaForLayers(a, layers)
    );
    const existsInKmlPolygons = kmlFeatures.some(
      (kf) =>
        kf.id === selectedAreaId &&
        kf.type === 'Polygon' &&
        shouldRenderKmlFeatureForLayers(kf, layers)
    );
    if (!existsInAreas && !existsInKmlPolygons) {
      setSelectedAreaId(null);
    }
  }, [selectedAreaId, areas, layers, kmlFeatures]);

  const handleFocusSelectedArea = useCallback(
    (area: TacticalArea) => {
      if (!area || !area.points || area.points.length === 0) return;
      const zone = activeCalibration.zone || 49;
      const isSouth = activeCalibration.hemisphere !== 'N';

      let minE = Infinity;
      let maxE = -Infinity;
      let minN = Infinity;
      let maxN = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLon = Infinity;
      let maxLon = -Infinity;

      for (const pt of area.points) {
        if (Number.isFinite(pt.easting) && Number.isFinite(pt.northing)) {
          if (pt.easting < minE) minE = pt.easting;
          if (pt.easting > maxE) maxE = pt.easting;
          if (pt.northing < minN) minN = pt.northing;
          if (pt.northing > maxN) maxN = pt.northing;
        }
        const ll =
          typeof pt.lat === 'number' &&
          Number.isFinite(pt.lat) &&
          typeof pt.lon === 'number' &&
          Number.isFinite(pt.lon)
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouth, currentDatum);
        if (Number.isFinite(ll.lat) && Number.isFinite(ll.lon)) {
          if (ll.lat < minLat) minLat = ll.lat;
          if (ll.lat > maxLat) maxLat = ll.lat;
          if (ll.lon < minLon) minLon = ll.lon;
          if (ll.lon > maxLon) maxLon = ll.lon;
        }
      }

      if (
        Number.isFinite(minLat) &&
        Number.isFinite(maxLat) &&
        Number.isFinite(minLon) &&
        Number.isFinite(maxLon)
      ) {
        if (typeof document !== 'undefined') {
          const containers = document.querySelectorAll('.leaflet-container');
          containers.forEach((el) => {
            const lmap = (
              el as unknown as {
                _leaflet_map?: {
                  fitBounds?: (
                    bounds: [[number, number], [number, number]],
                    opts?: Record<string, unknown>
                  ) => void;
                };
              }
            )._leaflet_map;
            if (lmap && typeof lmap.fitBounds === 'function') {
              try {
                lmap.fitBounds(
                  [
                    [minLat, minLon],
                    [maxLat, maxLon],
                  ],
                  {
                    paddingTopLeft: [24, 48],
                    paddingBottomRight: [24, 240],
                  }
                );
              } catch {
                // ignore
              }
            }
          });
        }

        const latSpan = Math.max(0.001, maxLat - minLat);
        const lonSpan = Math.max(0.001, maxLon - minLon);
        const maxSpan = Math.max(latSpan, lonSpan);
        const idealZoom = Math.max(
          10,
          Math.min(17, Math.floor(Math.log2(180 / Math.max(0.0005, maxSpan))) - 1)
        );
        const centerLat = (minLat + maxLat) / 2 - latSpan * 0.18;
        const centerLon = (minLon + maxLon) / 2;
        flyToOnlineCamera({
          centerLat,
          centerLon,
          zoom: idealZoom,
        });
      }

      if (
        Number.isFinite(minE) &&
        Number.isFinite(maxE) &&
        Number.isFinite(minN) &&
        Number.isFinite(maxN)
      ) {
        const [px1, py1] = utmToPixel(minE, maxN, activeCalibration);
        const [px2, py2] = utmToPixel(maxE, minN, activeCalibration);
        const boxW = Math.max(40, Math.abs(px2 - px1));
        const boxH = Math.max(40, Math.abs(py2 - py1));
        const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const h = typeof window !== 'undefined' ? window.innerHeight : 760;
        const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
        const availableH = Math.max(220, h - 320);
        const targetScale = Math.max(
          0.25,
          Math.min(2.5, Math.min(availableW / boxW, availableH / boxH) * 0.8)
        );
        const midPx = (px1 + px2) / 2;
        const midPy = (py1 + py2) / 2;
        setMapTransform({
          x: availableW / 2 - midPx * targetScale,
          y: availableH / 2 - midPy * targetScale,
          scale: targetScale,
        });
      }
    },
    [activeCalibration, currentDatum, flyToOnlineCamera, isDockedSidebarOpen]
  );

  const handleUpdateSelectedArea = useCallback(
    (updatedArea: TacticalArea) => {
      const isSavedArea = areas.some((a) => a.id === updatedArea.id);
      if (isSavedArea) {
        setAreas((prev) =>
          prev.map((item) => (item.id === updatedArea.id ? updatedArea : item))
        );
        setCanvasCadToast(`Area "${updatedArea.name}" berhasil diperbarui.`);
        return;
      }
      const isKmlPoly = kmlFeatures.some(
        (kf) => kf.id === updatedArea.id && kf.type === 'Polygon'
      );
      if (isKmlPoly) {
        setKmlFeatures((prev) =>
          prev.map((kf) =>
            kf.id === updatedArea.id
              ? {
                  ...kf,
                  name: updatedArea.name,
                  description: updatedArea.description,
                  color: updatedArea.color,
                  fillColor: updatedArea.fillColor || updatedArea.color,
                }
              : kf
          )
        );
        setCanvasCadToast(`Poligon "${updatedArea.name}" berhasil diperbarui.`);
      }
    },
    [areas, kmlFeatures]
  );

  const handleShareSelectedAreaKml = useCallback(
    (area: TacticalArea) => {
      try {
        const kmlXml = exportTacticalDataToKml(
          {
            waypoints: [],
            routes: [],
            areas: [area],
          },
          {
            zone: activeCalibration.zone || 49,
            isSouthHemi: activeCalibration.hemisphere !== 'N',
            datum: currentDatum,
            documentTitle: area.name,
          }
        );
        const safeName =
          area.name
            .trim()
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'Area_Poligon';
        void exportTextFile(
          `${safeName}.kml`,
          kmlXml,
          'application/vnd.google-earth.kml+xml;charset=utf-8'
        )
          .then((res) => {
            if (res && res.message) {
              setCanvasCadToast(`✓ ${res.message}`);
            } else {
              setCanvasCadToast(`✓ Area "${area.name}" diekspor ke KML.`);
            }
          })
          .catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err || 'Error');
            setCanvasCadToast(`⚠ Gagal mengekspor KML: ${msg}`);
          });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || 'Error');
        setCanvasCadToast(`⚠ Gagal mengekspor KML: ${msg}`);
      }
    },
    [activeCalibration.zone, activeCalibration.hemisphere, currentDatum]
  );

  const handleDeleteSelectedArea = useCallback(
    (areaId: string) => {
      if (areas.some((a) => a.id === areaId)) {
        setAreas((prev) => prev.filter((a) => a.id !== areaId));
      } else {
        setKmlFeatures((prev) => prev.filter((kf) => kf.id !== areaId));
      }
      setSelectedAreaId(null);
      setCanvasCadToast('Area Poligon berhasil dihapus dari peta.');
    },
    [areas]
  );

  const handleFocusSelectedTrack = useCallback(
    (track: TacticalRoute) => {
      if (!track || !track.points || track.points.length === 0) return;
      const zone = activeCalibration.zone || 49;
      const isSouth = activeCalibration.hemisphere !== 'N';

      let minE = Infinity;
      let maxE = -Infinity;
      let minN = Infinity;
      let maxN = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLon = Infinity;
      let maxLon = -Infinity;

      for (const pt of track.points) {
        if (Number.isFinite(pt.easting) && Number.isFinite(pt.northing)) {
          if (pt.easting < minE) minE = pt.easting;
          if (pt.easting > maxE) maxE = pt.easting;
          if (pt.northing < minN) minN = pt.northing;
          if (pt.northing > maxN) maxN = pt.northing;
        }
        const ll =
          typeof pt.lat === 'number' &&
          Number.isFinite(pt.lat) &&
          typeof pt.lon === 'number' &&
          Number.isFinite(pt.lon)
            ? { lat: pt.lat, lon: pt.lon }
            : utmToLatLon(pt.easting, pt.northing, zone, isSouth, currentDatum);
        if (Number.isFinite(ll.lat) && Number.isFinite(ll.lon)) {
          if (ll.lat < minLat) minLat = ll.lat;
          if (ll.lat > maxLat) maxLat = ll.lat;
          if (ll.lon < minLon) minLon = ll.lon;
          if (ll.lon > maxLon) maxLon = ll.lon;
        }
      }

      if (
        Number.isFinite(minLat) &&
        Number.isFinite(maxLat) &&
        Number.isFinite(minLon) &&
        Number.isFinite(maxLon)
      ) {
        // Call map.fitBounds(...) on any attached Leaflet instance
        if (typeof document !== 'undefined') {
          const containers = document.querySelectorAll('.leaflet-container');
          containers.forEach((el) => {
            const lmap = (
              el as unknown as {
                _leaflet_map?: {
                  fitBounds?: (
                    bounds: [[number, number], [number, number]],
                    opts?: Record<string, unknown>
                  ) => void;
                };
              }
            )._leaflet_map;
            if (lmap && typeof lmap.fitBounds === 'function') {
              try {
                lmap.fitBounds(
                  [
                    [minLat, minLon],
                    [maxLat, maxLon],
                  ],
                  {
                    paddingTopLeft: [24, 48],
                    paddingBottomRight: [24, 240],
                  }
                );
              } catch {
                // ignore
              }
            }
          });
        }

        const latSpan = Math.max(0.001, maxLat - minLat);
        const lonSpan = Math.max(0.001, maxLon - minLon);
        const maxSpan = Math.max(latSpan, lonSpan);
        const idealZoom = Math.max(
          10,
          Math.min(17, Math.floor(Math.log2(180 / Math.max(0.0005, maxSpan))) - 1)
        );
        // Offset center slightly south so the track sits cleanly in the upper map viewport above the bottom sheet
        const centerLat = (minLat + maxLat) / 2 - latSpan * 0.18;
        const centerLon = (minLon + maxLon) / 2;
        flyToOnlineCamera({
          centerLat,
          centerLon,
          zoom: idealZoom,
        });
      }

      if (
        Number.isFinite(minE) &&
        Number.isFinite(maxE) &&
        Number.isFinite(minN) &&
        Number.isFinite(maxN)
      ) {
        const [px1, py1] = utmToPixel(minE, maxN, activeCalibration);
        const [px2, py2] = utmToPixel(maxE, minN, activeCalibration);
        const boxW = Math.max(40, Math.abs(px2 - px1));
        const boxH = Math.max(40, Math.abs(py2 - py1));
        const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const h = typeof window !== 'undefined' ? window.innerHeight : 760;
        const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
        const availableH = Math.max(220, h - 320);
        const targetScale = Math.max(
          0.25,
          Math.min(2.5, Math.min(availableW / boxW, availableH / boxH) * 0.8)
        );
        const midPx = (px1 + px2) / 2;
        const midPy = (py1 + py2) / 2;
        setMapTransform({
          x: availableW / 2 - midPx * targetScale,
          y: availableH / 2 - midPy * targetScale,
          scale: targetScale,
        });
      }
    },
    [activeCalibration, currentDatum, flyToOnlineCamera, isDockedSidebarOpen]
  );

  const handleShareSelectedTrackGpx = useCallback(
    (track: TacticalRoute) => {
      try {
        const gpxXml = exportTacticalDataToGpx(
          {
            waypoints: [],
            routes: [track],
            areas: [],
          },
          activeCalibration
        );
        const safeName =
          track.name
            .trim()
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'Track_GPX';
        void exportTextFile(
          `${safeName}.gpx`,
          gpxXml,
          'application/gpx+xml;charset=utf-8'
        )
          .then((res) => {
            if (res && res.message) {
              setCanvasCadToast(`✓ ${res.message}`);
            } else {
              setCanvasCadToast(`✓ Track "${track.name}" diekspor ke GPX.`);
            }
          })
          .catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err || 'Error');
            setCanvasCadToast(`⚠ Gagal mengekspor GPX: ${msg}`);
          });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || 'Error');
        setCanvasCadToast(`⚠ Gagal mengekspor GPX: ${msg}`);
      }
    },
    [activeCalibration, currentDatum]
  );

  const handleDeleteSelectedTrack = useCallback((trackId: string) => {
    setRoutes((prev) => prev.filter((r) => r.id !== trackId));
    setSelectedTrackId(null);
    setCanvasCadToast('Track / Rute berhasil dihapus dari peta.');
  }, []);

  useEffect(() => {
    const activeVertices =
      draftRoutePoints.length >= 2
        ? draftRoutePoints
        : selectedSavedRoute && selectedSavedRoute.points.length >= 2
        ? selectedSavedRoute.points
        : null;

    if (!activeVertices) {
      setRouteTopographyAnalysis(null);
      return;
    }

    let cancelled = false;
    setIsComputingTopography(true);
    const zone = activeCalibration.zone || 49;
    const isSouth = activeCalibration.hemisphere !== 'N';

    const latLngs = activeVertices.map((pt) => {
      const ele =
        typeof pt.elevationMeters === 'number' && Number.isFinite(pt.elevationMeters)
          ? pt.elevationMeters
          : null;
      if (
        typeof pt.lat === 'number' &&
        Number.isFinite(pt.lat) &&
        typeof pt.lon === 'number' &&
        Number.isFinite(pt.lon)
      ) {
        return { lat: pt.lat, lng: pt.lon, ele };
      }
      const ll = utmToLatLon(pt.easting, pt.northing, zone, isSouth, currentDatum);
      return { lat: ll.lat, lng: ll.lon, ele };
    });

    void analyzeRouteTopography(latLngs, { stepMeters: 25, demSourcePref })
      .then((res) => {
        if (!cancelled) {
          setRouteTopographyAnalysis(res);
          setIsComputingTopography(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsComputingTopography(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    draftRoutePoints,
    selectedSavedRoute,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
    isOnline,
    demSourcePref,
  ]);

  // Resolve which route populates the collapsible bottom Elevation Profile Sheet
  const activeElevationProfile = useMemo<{
    topography: RouteTopographyAnalysis | null;
    title: string;
    isRouteBuilderMode: boolean;
    isNavigateToMode: boolean;
  } | null>(() => {
    if (navTarget && liveNavigationTelemetry) {
      return {
        topography: navTopographyAnalysis,
        title:
          navPathMode === 'safe_path'
            ? `Safe Path → ${navTarget.name}`
            : `NavTo → ${navTarget.name}`,
        isRouteBuilderMode: false,
        isNavigateToMode: true,
      };
    }
    if (activeTool === 'draw_route' || draftRoutePoints.length >= 2) {
      return {
        topography: draftRoutePoints.length >= 2 ? routeTopographyAnalysis : null,
        title: 'Buat Rute',
        isRouteBuilderMode: true,
        isNavigateToMode: false,
      };
    }
    if (selectedSavedRoute) {
      return {
        topography: routeTopographyAnalysis,
        title: selectedSavedRoute.name,
        isRouteBuilderMode: false,
        isNavigateToMode: false,
      };
    }
    return null;
  }, [
    navTarget,
    liveNavigationTelemetry,
    navTopographyAnalysis,
    navPathMode,
    activeTool,
    draftRoutePoints.length,
    selectedSavedRoute,
    routeTopographyAnalysis,
  ]);

  // Auto-fit initial map view based on window size
  useEffect(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Map is 2519 x 3779
    const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
    const availableH = h - 90; // subtract header and status
    const scale = Math.min(availableW / 2519, availableH / 3779) * 0.95;
    const initialScale = Math.max(0.22, Math.min(0.6, scale));

    const initialX = Math.max(20, (availableW - 2519 * initialScale) / 2);
    const initialY = Math.max(10, (availableH - 3779 * initialScale) / 2);

    setMapTransform({
      x: initialX,
      y: initialY,
      scale: initialScale,
    });
  }, []);

  // Reset View Action
  const handleResetView = useCallback(() => {
    if (isOnlineOnlyMode && activeOnlineMap) {
      flyToOnlineCamera({
        centerLat: GLOBAL_DEFAULT_VIEW.centerLat,
        centerLon: GLOBAL_DEFAULT_VIEW.centerLon,
        zoom: GLOBAL_DEFAULT_VIEW.zoom,
      });
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
    const availableH = h - 90;
    const mapW = activeRasterMap?.dimensions?.w || activeMapItem?.dimensions?.w || 2519;
    const mapH = activeRasterMap?.dimensions?.h || activeMapItem?.dimensions?.h || 3779;
    const scale = Math.min(availableW / mapW, availableH / mapH) * 0.95;
    const newScale = Math.max(0.2, Math.min(1.0, scale));
    setMapTransform({
      x: Math.max(20, (availableW - mapW * newScale) / 2),
      y: Math.max(10, (availableH - mapH * newScale) / 2),
      scale: newScale,
    });
  }, [isDockedSidebarOpen, isOnlineOnlyMode, activeOnlineMap, activeRasterMap, activeMapItem, flyToOnlineCamera]);

  // 2. ATURAN PETA ONLINE (MUTUALLY EXCLUSIVE BASEMAP):
  // - Hanya boleh ada SATU peta online yang aktif (menggantikan peta online sebelumnya).
  // - User diizinkan memilih null (tidak ada peta online).
  const handleSelectOnlineMap = useCallback(
    (mapItem: MapCatalogItem | null) => {
      setAllMaps(getAllMaps());
      if (!mapItem) {
        setActiveOnlineMap(null);
        setLayers((prev) => ({
          ...prev,
          showOnlineTopoOverlay: false,
          ...(activeOnlineMap?.onlineTileProvider === 'rbi_big'
            ? { showContourOverlay: false }
            : {}),
        }));
        if (!activeRasterMap) {
          setIsMapLoaded(false);
          setMapTitle('');
        } else {
          setMapTitle(activeRasterMap.title);
          setCanvasCadToast(
            `Basemap Online dimatikan (null) — Menampilkan Peta Raster "${activeRasterMap.title}" secara mandiri.`
          );
        }
        return;
      }

      setIsMapLoaded(true);
      setActiveOnlineMap(mapItem);
      const isNextRbiBig = mapItem.onlineTileProvider === 'rbi_big';
      const wasPrevRbiBig = activeOnlineMap?.onlineTileProvider === 'rbi_big';
      setLayers((prev) => ({
        ...prev,
        showOnlineTopoOverlay: true,
        ...(isNextRbiBig
          ? { showContourOverlay: true }
          : wasPrevRbiBig
          ? { showContourOverlay: false }
          : {}),
      }));

      if (!activeRasterMap) {
        setMapImageSrc(mapItem.imageSrc);
        setMapTitle(mapItem.title);
        setCanvasCadToast(`Basemap Online "${mapItem.title}" aktif.`);
      } else {
        setCanvasCadToast(
          `Basemap Online "${mapItem.title}" aktif di lapisan bawah (Z-Index 10) di bawah Peta Raster "${activeRasterMap.title}".`
        );
      }
    },
    [activeOnlineMap?.onlineTileProvider, activeRasterMap]
  );

  // 3. ATURAN PETA RASTER (OPACITY OVERLAY DI ATAS PETA ONLINE):
  // - Peta Raster berfungsi sebagai layer di atas peta online (z-index lebih tinggi).
  // - Bisa aktif bersamaan dengan peta online maupun sendirian (activeOnlineMap === null).
  const handleSelectRasterMap = useCallback(
    (mapItem: MapCatalogItem | null) => {
      setAllMaps(getAllMaps());
      if (!mapItem) {
        setActiveRasterMap(null);
        setLayers((prev) => ({
          ...prev,
          showRasterMap: false,
        }));
        if (!activeOnlineMap) {
          setIsMapLoaded(false);
          setMapImageSrc('');
          setMapTitle('');
        } else {
          setMapImageSrc(activeOnlineMap.imageSrc);
          setMapTitle(activeOnlineMap.title);
          setCanvasCadToast(
            `Overlay Peta Raster dimatikan — Menampilkan Basemap Online "${activeOnlineMap.title}".`
          );
        }
        return;
      }

      cancelFlyTo();
      setIsMapLoaded(true);
      setActiveRasterMap(mapItem);
      setMapImageSrc(mapItem.imageSrc);
      setMapTitle(mapItem.title);
      setLayers((prev) => ({
        ...prev,
        showRasterMap: true,
        rasterOverlayOpacity: rasterOpacity,
      }));

      const w = window.innerWidth;
      const h = window.innerHeight;
      const availableW = isDockedSidebarOpen ? w - 340 : w - 40;
      const availableH = h - 90;
      const mapW = mapItem.dimensions?.w || 2519;
      const mapH = mapItem.dimensions?.h || 3779;
      const scale = Math.min(availableW / mapW, availableH / mapH) * 0.95;
      const newScale = Math.max(0.2, Math.min(1.0, scale));

      const newX = Math.max(20, (availableW - mapW * newScale) / 2);
      const newY = Math.max(10, (availableH - mapH * newScale) / 2);

      setMapTransform({
        x: newX,
        y: newY,
        scale: newScale,
      });

      setRomerState((prev) => ({
        ...prev,
        x: mapW / 2,
        y: mapH / 2,
        rotationDeg: 0,
        targetOffset: { dx: 320, dy: -320 },
      }));

      // If this raster map is an Offline Tile Pack, sync onlineCamera to the pack's exact geographic bounds as well
      if (mapItem.isOfflineTilePack && mapItem.calibration?.geoBounds) {
        const gb = mapItem.calibration.geoBounds;
        const centerLat = (gb.north + gb.south) / 2;
        const centerLon = (gb.east + gb.west) / 2;
        const fitZoom = Math.max(
          mapItem.minNativeZoom ?? 10,
          Math.min(mapItem.maxNativeZoom ?? 15, (mapItem.minNativeZoom ?? 12) + 1)
        );
        setOnlineCamera({
          centerLat,
          centerLon,
          zoom: fitZoom,
        });
      }

      if (mapItem.isOfflineTilePack) {
        setCanvasCadToast(
          `${formatOfflineTilePackBadge(mapItem.minNativeZoom, mapItem.maxNativeZoom)} "${mapItem.title}" aktif (100% Offline • IndexedDB Z/X/Y).`
        );
      } else if (activeOnlineMap) {
        setCanvasCadToast(
          `Overlay Peta Raster "${mapItem.title}" aktif di atas Basemap "${activeOnlineMap.title}" (Transparansi: ${Math.round(rasterOpacity * 100)}%).`
        );
      } else {
        setCanvasCadToast(null);
      }
    },
    [activeOnlineMap, isDockedSidebarOpen, cancelFlyTo, rasterOpacity]
  );

  // Real-time Opacity / Transparansi Slider handler (0.0 to 1.0)
  const handleChangeRasterOpacity = useCallback((nextOpacity: number) => {
    const clamped = clampRasterOpacity(nextOpacity);
    setRasterOpacity(clamped);
    setLayers((prev) => ({
      ...prev,
      rasterOverlayOpacity: clamped,
    }));
  }, []);

  // Unified Map Selection handler (routes Online Maps to activeOnlineMap and Raster Maps to activeRasterMap)
  const handleSelectMap = useCallback(
    (mapItem: MapCatalogItem) => {
      if (mapItem.isOnlineTopo) {
        handleSelectOnlineMap(mapItem);
      } else {
        handleSelectRasterMap(mapItem);
      }
    },
    [handleSelectOnlineMap, handleSelectRasterMap]
  );

  const handleToggleOnlineTopoOverlay = useCallback(() => {
    if (!activeOnlineMap) {
      const onlineMap =
        allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
      if (onlineMap) {
        handleSelectOnlineMap(onlineMap);
      }
    } else {
      handleSelectOnlineMap(null);
    }
  }, [activeOnlineMap, allMaps, handleSelectOnlineMap]);

  // Zoom at specific screen coordinate (supports both Online Maps and Raster Maps)
  const handleZoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      cancelFlyTo();
      if (isOnlineOnlyMode) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const zoomDelta = factor > 1 ? 1 : -1;
        setOnlineCamera((prev) =>
          zoomOnlineCameraAtPoint(prev, zoomDelta, clientX - w / 2, clientY - h / 2, 3, 18)
        );
      }
      setMapTransform((prev) => {
        const newScale = Math.max(0.12, Math.min(8.0, prev.scale * factor));
        const newX = clientX - (clientX - prev.x) * (newScale / prev.scale);
        const newY = clientY - (clientY - prev.y) * (newScale / prev.scale);
        return { x: newX, y: newY, scale: newScale };
      });
    },
    [isOnlineOnlyMode, cancelFlyTo]
  );

  // Zoom In (Centered in Viewport)
  const handleZoomIn = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    handleZoomAt(w / 2, h / 2, 1.25);
  }, [handleZoomAt]);

  // Zoom Out (Centered in Viewport)
  const handleZoomOut = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    handleZoomAt(w / 2, h / 2, 1 / 1.25);
  }, [handleZoomAt]);

  // Reset to 100% Zoom (1:1 Native Pixel Scale or Standard Tactical Zoom 5 on Online Maps)
  const handleZoom100 = useCallback(() => {
    cancelFlyTo();
    if (isOnlineOnlyMode && activeOnlineMap) {
      setOnlineCamera((prev) => ({
        centerLat: prev.centerLat,
        centerLon: prev.centerLon,
        zoom: 5,
      }));
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    setMapTransform((prev) => {
      const newScale = 1.0;
      const newX = w / 2 - (w / 2 - prev.x) * (newScale / prev.scale);
      const newY = h / 2 - (h / 2 - prev.y) * (newScale / prev.scale);
      return { x: newX, y: newY, scale: newScale };
    });
  }, [isOnlineOnlyMode, activeOnlineMap, cancelFlyTo]);

  // Keyboard Shortcuts for Zoom In (+), Zoom Out (-), and Fit (0)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleZoomIn, handleZoomOut, handleResetView]);

  // Snap Romer to Nearest 1km Grid Intersection
  const handleSnapRomerToGrid = useCallback(() => {
    // Current measuring index in UTM
    const [e, n] = pixelToUtm(romerState.x, romerState.y, activeCalibration);
    const snappedE = Math.round(e / 1000) * 1000;
    const snappedN = Math.round(n / 1000) * 1000;
    const [snapPx, snapPy] = utmToPixel(snappedE, snappedN, activeCalibration);

    setRomerState((prev) => ({
      ...prev,
      x: snapPx,
      y: snapPy,
    }));
  }, [romerState.x, romerState.y, activeCalibration]);

  // Center Romer in Viewport (Strictly Desktop-Only)
  const handleCenterRomer = useCallback(() => {
    if (!isDesktopLearningAllowed) return;
    const w = isDockedSidebarOpen ? window.innerWidth - 340 : window.innerWidth;
    const h = window.innerHeight - 90;
    const centerScreenX = w / 2;
    const centerScreenY = h / 2;
    const mapX = (centerScreenX - mapTransform.x) / mapTransform.scale;
    const mapY = (centerScreenY - mapTransform.y) / mapTransform.scale;

    setRomerState((prev) => ({
      ...prev,
      x: mapX,
      y: mapY,
      visible: true,
    }));
  }, [mapTransform, isDockedSidebarOpen, isDesktopLearningAllowed]);

  // Summon Protractor.png for Learning Angle (Sudut) or Coordinate (Koordinat UTM) — Strictly Desktop-Only
  const handleOpenProtractorLearning = useCallback(
    (mode: 'angle' | 'utm' | 'dual') => {
      if (!isDesktopLearningAllowed) return;
      const w = isDockedSidebarOpen ? window.innerWidth - 340 : window.innerWidth;
      const h = window.innerHeight - 90;
      const centerScreenX = w / 2;
      const centerScreenY = h / 2;
      const mapX = (centerScreenX - mapTransform.x) / mapTransform.scale;
      const mapY = (centerScreenY - mapTransform.y) / mapTransform.scale;

      setRomerState((prev) => ({
        ...prev,
        x: prev.visible ? prev.x : mapX,
        y: prev.visible ? prev.y : mapY,
        activeFunction: mode,
        visible: true,
      }));
    },
    [mapTransform, isDockedSidebarOpen, isDesktopLearningAllowed]
  );

  // Jump to Waypoint (Isolated Map Pan/Zoom ONLY — never toggles Protractor or Learning mode)
  const handleJumpToWaypoint = useCallback(
    (wp: MapWaypoint) => {
      if (flyToRafRef.current !== null) {
        cancelAnimationFrame(flyToRafRef.current);
        flyToRafRef.current = null;
        setIsFlyingToCamera(false);
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const availableW = isDockedSidebarOpen ? w - 340 : w;
      const availableH = h - 90;

      const jumpState = computeWaypointViewJumpState({
        utmEasting: wp.utmEasting,
        utmNorthing: wp.utmNorthing,
        calibration: activeCalibration,
        currentOnlineZoom: onlineCamera.zoom,
        currentMapScale: mapTransform.scale,
        availableWidth: availableW,
        availableHeight: availableH,
      });

      // Ensure a map is active if jumping from the empty landing state
      if (!activeOnlineMap && !activeRasterMap) {
        const fallbackOnline =
          allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        setIsMapLoaded(true);
        setActiveOnlineMap(fallbackOnline);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
        setMapImageSrc(fallbackOnline.imageSrc);
        setMapTitle(fallbackOnline.title);
      }

      if (Number.isFinite(jumpState.lat) && Number.isFinite(jumpState.lon)) {
        setOnlineCamera(jumpState.onlineCamera);
      }

      setMapTransform(jumpState.mapTransform);
    },
    [
      activeCalibration,
      isDockedSidebarOpen,
      onlineCamera.zoom,
      mapTransform.scale,
      activeOnlineMap,
      activeRasterMap,
      allMaps,
    ]
  );

  // Update Romer Live Telemetry
  const handleRomerPositionChange = useCallback(
    (reading: RomerReading, point: TacticalPoint) => {
      setRomerReading(reading);
      setRomerLatLon({ lat: point.lat, lon: point.lon });
    },
    []
  );

  // ==========================================
  // TACTICAL WAYPOINT, ROUTE (CUT/SPLIT/DIVIDE/ERASE) & AREA HANDLERS
  // ==========================================
  const handleOpenFeatureManager = useCallback((tab: FeatureManagerTab = 'waypoints') => {
    setFeatureManagerTab(tab);
    setIsFeatureManagerOpen(true);
  }, []);

  // 1. Add Waypoint or Landmark by clicking/touching on map (with 300ms mobile ghost-click throttle guard)
  const lastWaypointAddTimeRef = useRef<number>(0);

  const handleMapClickAddWaypoint = useCallback(
    (pt: TacticalPoint) => {
      const now = Date.now();
      if (now - lastWaypointAddTimeRef.current < 300) {
        return;
      }
      lastWaypointAddTimeRef.current = now;

      const e = Math.round(pt.easting);
      const n = Math.round(pt.northing);
      const wpId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `wp-click-${crypto.randomUUID()}`
          : `wp-click-${now}-${Math.random().toString(36).slice(2, 7)}`;
      setLayers((prev) => ({ ...prev, showWaypoints: true }));
      setCustomWaypoints((prev) => {
        const newWp: MapWaypoint = {
          id: wpId,
          name: `WP-${prev.length + 1}`,
          category: 'post',
          utmEasting: e,
          utmNorthing: n,
          elevationMeters: null,
          description: `Waypoint ditambahkan via klik peta (${e}mE, ${n}mN)`,
          color: '#f59e0b',
          size: 24,
          isCustom: true,
          visible: true,
        };
        setCanvasCadToast(
          `Waypoint "${newWp.name}" ditambahkan di ${e}mE, ${n}mN. Buka Tabel Manajemen untuk edit nama/koordinat/elevasi.`
        );
        return [newWp, ...prev];
      });
      setPendingWaypointId(wpId);
      setPendingWaypointUtm([e, n]);

      // Automatically fetch real-world terrain elevation from DEM API if available
      void fetchDemElevationMeters(pt.lat, pt.lon).then((demEle) => {
        if (demEle !== null && Number.isFinite(demEle)) {
          setCustomWaypoints((prev) =>
            prev.map((w) =>
              w.id === wpId && (w.elevationMeters === null || w.elevationMeters === undefined)
                ? { ...w, elevationMeters: demEle }
                : w
            )
          );
        }
      });
    },
    []
  );

  // 2. Draw Route / Tracklog on map (Discrete routeSegments[], >=5m ghost-tap deduplication, Per-Segment Routing + True Per-Segment Undo)
  const handleAddDraftRouteVertex = useCallback(
    (pt: TacticalPoint) => {
      const zone = activeCalibration.zone || 49;
      const isSouth = activeCalibration.hemisphere !== 'N';
      const resolvedLatLon =
        typeof pt.lat === 'number' &&
        Number.isFinite(pt.lat) &&
        typeof pt.lon === 'number' &&
        Number.isFinite(pt.lon)
          ? { lat: pt.lat, lon: pt.lon }
          : utmToLatLon(pt.easting, pt.northing, zone, isSouth, currentDatum);

      const newAnchor: RouteBuilderAnchorPoint = {
        id: `anchor-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        lat: resolvedLatLon.lat,
        lng: resolvedLatLon.lon,
        easting: Math.round(pt.easting * 10) / 10,
        northing: Math.round(pt.northing * 10) / 10,
      };

      const prevState = routeBuilderSegmentStateRef.current;
      const effectiveLastAnchor =
        routeBuilderPendingTailRef.current ?? getLastRouteBuilderAnchor(prevState);

      // Bug 1 fix: Deduplicate/ignore accidental taps or double-taps < 5 meters from previous anchor
      if (
        shouldIgnoreMicroAnchorTap(
          effectiveLastAnchor,
          newAnchor,
          MIN_ROUTE_ANCHOR_SPACING_METERS
        )
      ) {
        return;
      }

      if (!effectiveLastAnchor) {
        const nextState: RouteBuilderSegmentState = {
          originAnchor: newAnchor,
          segments: [],
        };
        routeBuilderSegmentStateRef.current = nextState;
        setRouteBuilderSegmentState(nextState);
        setDraftRoutePoints(flattenRouteBuilderStateToVertices(nextState));
        return;
      }

      const modeForSegment = routeBuilderRoutingMode;
      const startAnchorForSegment = effectiveLastAnchor;
      routeBuilderPendingTailRef.current = newAnchor;
      const generationAtTap = routeBuilderRequestSeqRef.current;
      setIsRouteBuilderSegmentLoading(true);

      routeBuilderQueueRef.current = routeBuilderQueueRef.current.then(async () => {
        if (generationAtTap !== routeBuilderRequestSeqRef.current) {
          return;
        }

        try {
          const res = await getRouteSegment(
            { lat: startAnchorForSegment.lat, lng: startAnchorForSegment.lng },
            { lat: newAnchor.lat, lng: newAnchor.lng },
            modeForSegment
          );

          if (generationAtTap !== routeBuilderRequestSeqRef.current) return;

          const segmentCoords = (
            res.points.length >= 2
              ? res.points
              : [
                  { lat: startAnchorForSegment.lat, lng: startAnchorForSegment.lng },
                  { lat: newAnchor.lat, lng: newAnchor.lng },
                ]
          ).map((coord) => {
            const [easting, northing] = latLonToUtm(
              coord.lat,
              coord.lng,
              zone,
              isSouth,
              currentDatum
            );
            return {
              lat: coord.lat,
              lng: coord.lng,
              easting: Math.round(easting * 10) / 10,
              northing: Math.round(northing * 10) / 10,
            };
          });

          const latestState = routeBuilderSegmentStateRef.current;
          const nextSegmentIndex = latestState.segments.length + 1;
          const nextState = appendSegmentToRouteBuilderState(latestState, {
            id: `rb-seg-${Date.now()}-${nextSegmentIndex}`,
            segmentIndex: nextSegmentIndex,
            startAnchor: startAnchorForSegment,
            endAnchor: newAnchor,
            requestedMode: modeForSegment,
            usedMode: res.usedMode,
            isFallback: res.isFallback,
            fallbackReason: res.fallbackReason,
            points: segmentCoords,
          });

          routeBuilderSegmentStateRef.current = nextState;
          setRouteBuilderSegmentState(nextState);
          setDraftRoutePoints(flattenRouteBuilderStateToVertices(nextState));

          if (
            res.usedMode === 'trail' &&
            !res.isFallback &&
            !hasShownTrailSafetyWarningInSessionRef.current
          ) {
            hasShownTrailSafetyWarningInSessionRef.current = true;
            setIsTrailSafetyWarningOpen(true);
          }

          if (res.isFallback && res.fallbackReason) {
            showRouteBuilderFallbackToast(res.fallbackReason);
          }
        } catch {
          if (generationAtTap !== routeBuilderRequestSeqRef.current) return;

          const latestState = routeBuilderSegmentStateRef.current;
          const nextSegmentIndex = latestState.segments.length + 1;
          const fallbackMsg = 'Jalur tidak ditemukan (<150m) — menggunakan Garis Lurus';
          const nextState = appendSegmentToRouteBuilderState(latestState, {
            id: `rb-seg-${Date.now()}-${nextSegmentIndex}`,
            segmentIndex: nextSegmentIndex,
            startAnchor: startAnchorForSegment,
            endAnchor: newAnchor,
            requestedMode: modeForSegment,
            usedMode: 'straight',
            isFallback: true,
            fallbackReason: fallbackMsg,
            points: [
              {
                lat: startAnchorForSegment.lat,
                lng: startAnchorForSegment.lng,
                easting: startAnchorForSegment.easting,
                northing: startAnchorForSegment.northing,
              },
              {
                lat: newAnchor.lat,
                lng: newAnchor.lng,
                easting: newAnchor.easting,
                northing: newAnchor.northing,
              },
            ],
          });

          routeBuilderSegmentStateRef.current = nextState;
          setRouteBuilderSegmentState(nextState);
          setDraftRoutePoints(flattenRouteBuilderStateToVertices(nextState));
          showRouteBuilderFallbackToast(fallbackMsg);
        } finally {
          if (
            generationAtTap === routeBuilderRequestSeqRef.current &&
            routeBuilderPendingTailRef.current?.id === newAnchor.id
          ) {
            routeBuilderPendingTailRef.current = null;
            setIsRouteBuilderSegmentLoading(false);
          }
        }
      });
    },
    [
      activeCalibration.zone,
      activeCalibration.hemisphere,
      currentDatum,
      routeBuilderRoutingMode,
      showRouteBuilderFallbackToast,
    ]
  );

  // True Per-Segment Undo: pops the ENTIRE last discrete segment from routeSegments[] back to the previous anchor point
  const handleUndoDraftRouteSegment = useCallback(() => {
    routeBuilderRequestSeqRef.current += 1;
    routeBuilderPendingTailRef.current = null;
    setIsRouteBuilderSegmentLoading(false);
    const prevState = routeBuilderSegmentStateRef.current;
    const nextState = undoRouteBuilderLastSegment(prevState);
    routeBuilderSegmentStateRef.current = nextState;
    setRouteBuilderSegmentState(nextState);
    setDraftRoutePoints(flattenRouteBuilderStateToVertices(nextState));
  }, []);

  // Live slope analysis whenever user adds or edits vertices in "Gambar Rute (Draw)" mode
  useEffect(() => {
    if (draftRoutePoints.length < 2) {
      setDraftRouteSlopeSegments([]);
      setDraftRouteSlopeSummary(null);
      return;
    }

    let cancelled = false;
    void computeDrawnRouteSlopeAnalysis({
      points: draftRoutePoints,
      zone: activeCalibration.zone || 49,
      isSouthHemi: activeCalibration.hemisphere !== 'N',
      datum: currentDatum,
    }).then((res) => {
      if (!cancelled) {
        setDraftRouteSlopeSegments(res.segments);
        setDraftRouteSlopeSummary(res.summary);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    draftRoutePoints,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
    isOnline,
  ]);

  // Also backfill slope analysis for any saved route or tracklog that has >= 2 points and no slopeSummary yet
  useEffect(() => {
    const targetRoute = routes.find(
      (r) => r.visible && r.points.length >= 2 && r.slopeSummary === undefined
    );
    if (!targetRoute) return;

    let cancelled = false;
    const isTracklog = isTracklogRoute(targetRoute);
    const analysisPromise = isTracklog
      ? computeTracklogDemSlopeAnalysis({
          points: targetRoute.points,
          zone: activeCalibration.zone || 49,
          isSouthHemi: activeCalibration.hemisphere !== 'N',
          datum: currentDatum,
          stepMeters: DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS,
        })
      : computeDrawnRouteSlopeAnalysis({
          points: targetRoute.points,
          zone: activeCalibration.zone || 49,
          isSouthHemi: activeCalibration.hemisphere !== 'N',
          datum: currentDatum,
        });

    void analysisPromise.then((res) => {
      if (!cancelled) {
        setRoutes((prev) =>
          prev.map((r) =>
            r.id === targetRoute.id
              ? {
                  ...r,
                  slopeSegments: res.segments,
                  slopeSummary: res.summary,
                }
              : r
          )
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [routes, activeCalibration.zone, activeCalibration.hemisphere, currentDatum, isOnline]);

  const handleFinishDraftRoute = useCallback(() => {
    if (draftRoutePoints.length < 2) {
      setCanvasCadToast('Tambahkan minimal 2 titik pada peta untuk menyimpan Rute / Tracklog.');
      return;
    }
    const m = calculateRouteMetrics(draftRoutePoints);
    const routeId = `route-${Date.now()}`;
    const pointsSnapshot = [...draftRoutePoints];
    const initialSegments =
      draftRouteSlopeSegments.length > 0 ? [...draftRouteSlopeSegments] : undefined;
    const initialSummary = draftRouteSlopeSummary ?? {
      totalDistanceMeters: Number(m.totalDistanceMeters.toFixed(1)),
      maxSlopeAngleDeg: null,
      hasDangerSlope: false,
      hasMediumSlope: false,
      hasElevationData: false,
      safeSegmentCount: 0,
      mediumSegmentCount: 0,
      dangerSegmentCount: 0,
      warningText: null,
    };

    const created: TacticalRoute = {
      id: routeId,
      name: `Rute Taktis #${routes.length + 1}`,
      color: '#06b6d4',
      size: 1,
      weight: 1,
      visible: true,
      hideSegmentDotsAndLabels: true,
      points: pointsSnapshot,
      totalDistanceMeters: m.totalDistanceMeters,
      slopeSegments: initialSegments,
      slopeSummary: initialSummary,
      createdAt: new Date().toISOString(),
    };
    const hasTrailGeneratedSegment = hasTrailGeneratedSegmentInRouteBuilder(
      routeBuilderSegmentStateRef.current.segments
    );
    const shouldShowTrailWarningOnFinish =
      hasTrailGeneratedSegment && !hasShownTrailSafetyWarningInSessionRef.current;

    setLayers((prev) => ({ ...prev, showKmlVectors: true }));
    setRoutes((prev) => [created, ...prev]);
    // Do NOT auto-select or auto-open Elevation Profile upon finishing drawing a route
    setSelectedTrackId(null);
    routeBuilderRequestSeqRef.current += 1;
    routeBuilderPendingTailRef.current = null;
    setIsRouteBuilderSegmentLoading(false);
    const resetSegState = createInitialRouteBuilderSegmentState();
    routeBuilderSegmentStateRef.current = resetSegState;
    setRouteBuilderSegmentState(resetSegState);
    setRouteBuilderFallbackToast(null);
    setDraftRoutePoints([]);
    setDraftRouteSlopeSegments([]);
    setDraftRouteSlopeSummary(null);
    setCanvasCadToast(
      `Rute "${created.name}" disimpan (${created.points.length} titik segmen garis, panjang ${m.totalDistanceMeters.toFixed(0)} m).`
    );

    if (shouldShowTrailWarningOnFinish) {
      setIsTrailSafetyWarningOpen(true);
    }
    hasShownTrailSafetyWarningInSessionRef.current = false;

    // Ensure full DEM slope analysis is computed and attached to the saved route
    void computeDrawnRouteSlopeAnalysis({
      points: pointsSnapshot,
      zone: activeCalibration.zone || 49,
      isSouthHemi: activeCalibration.hemisphere !== 'N',
      datum: currentDatum,
    }).then((res) => {
      setRoutes((prev) =>
        prev.map((r) =>
          r.id === routeId
            ? {
                ...r,
                slopeSegments: res.segments,
                slopeSummary: res.summary,
              }
            : r
        )
      );
    });
  }, [
    draftRoutePoints,
    draftRouteSlopeSegments,
    draftRouteSlopeSummary,
    routes.length,
    activeCalibration.zone,
    activeCalibration.hemisphere,
    currentDatum,
  ]);

  // 3. Draw Area Polygon on map
  const handleAddDraftAreaVertex = useCallback((pt: TacticalPoint) => {
    setDraftAreaPoints((prev) => [
      ...prev,
      {
        id: `dav-${Date.now()}-${prev.length}`,
        easting: Math.round(pt.easting * 10) / 10,
        northing: Math.round(pt.easting ? pt.northing * 10 : pt.northing * 10) / 10,
        lat: pt.lat,
        lon: pt.lon,
        label: `P${prev.length + 1}`,
      },
    ]);
  }, []);

  const handleFinishDraftArea = useCallback(() => {
    // Deduplicate trailing double-click vertex if identical or within 0.5m of previous vertex
    const cleanedPoints = draftAreaPoints.filter((pt, idx) => {
      if (idx === 0) return true;
      const prev = draftAreaPoints[idx - 1];
      return Math.hypot(pt.easting - prev.easting, pt.northing - prev.northing) > 0.5;
    });
    const effectivePoints = cleanedPoints.length >= 3 ? cleanedPoints : draftAreaPoints;
    if (effectivePoints.length < 3) {
      setCanvasCadToast('Tambahkan minimal 3 titik sudut di peta untuk menghitung Luas Area.');
      return;
    }
    const calc = calculatePolygonAreaAndPerimeter(effectivePoints);
    const latLonCoords = normalizePolygonLatLonCoordinates(effectivePoints, 'latlng');
    const created: TacticalArea = {
      id: `area-${Date.now()}`,
      name: `Area Taktis #${areas.length + 1}`,
      color: '#FFA500',
      fillColor: '#FFA500',
      fillOpacity: 0.35,
      size: 1,
      weight: 1,
      visible: true,
      points: effectivePoints,
      latLonCoordinates: latLonCoords,
      areaSqMeters: calc.areaSqMeters,
      areaHectares: calc.areaHectares,
      areaSqKm: calc.areaSqKm,
      perimeterMeters: calc.perimeterMeters,
      centroidUtm: [calc.centroid.easting, calc.centroid.northing],
      createdAt: new Date().toISOString(),
    };
    setLayers((prev) => ({ ...prev, showKmlVectors: true }));
    setAreas((prev) => [created, ...prev]);
    // On mobile/APK crosshair plotting, keep the info Bottom Sheet CLOSED until the user taps the object later
    setSelectedAreaId(isTouchOrNative ? null : created.id);
    setDraftAreaPoints([]);
    setCanvasCadToast(
      `Area "${created.name}" disimpan: Luas = ${calc.formattedSummary}, Keliling = ${Math.round(calc.perimeterMeters)} m.`
    );
  }, [draftAreaPoints, areas.length, isTouchOrNative]);

  // Resolve exact visual crosshair TacticalPoint for Mobile/APK "+ Titik" plotting
  const resolveCurrentCrosshairTacticalPoint = useCallback((): TacticalPoint => {
    const resolvedFromDom = crosshairPointResolverRef.current?.();
    if (
      resolvedFromDom &&
      Number.isFinite(resolvedFromDom.lat) &&
      Number.isFinite(resolvedFromDom.lon) &&
      Number.isFinite(resolvedFromDom.easting) &&
      Number.isFinite(resolvedFromDom.northing)
    ) {
      return resolvedFromDom;
    }
    const fallbackLat = isOnlineOnlyMode
      ? onlineCamera.centerLat
      : centerCrosshairLatLon?.lat ?? onlineCamera.centerLat;
    const fallbackLon = isOnlineOnlyMode
      ? onlineCamera.centerLon
      : centerCrosshairLatLon?.lon ?? onlineCamera.centerLon;
    const [easting, northing] = latLonToUtm(
      fallbackLat,
      fallbackLon,
      activeCalibration.zone || 49,
      activeCalibration.hemisphere !== 'N',
      currentDatum
    );
    const [px, py] = utmToPixel(easting, northing, activeCalibration);
    return {
      x: px,
      y: py,
      easting,
      northing,
      lat: fallbackLat,
      lon: fallbackLon,
    };
  }, [
    isOnlineOnlyMode,
    onlineCamera.centerLat,
    onlineCamera.centerLon,
    centerCrosshairLatLon,
    activeCalibration,
    currentDatum,
  ]);

  const handleCrosshairAddPoint = useCallback(() => {
    const pt = resolveCurrentCrosshairTacticalPoint();
    setSelectedWaypointId(null);
    setSelectedTrackId(null);
    setSelectedAreaId(null);

    if (activeTool === 'add_waypoint') {
      const now = Date.now();
      const e = Math.round(pt.easting);
      const n = Math.round(pt.northing);
      const wpId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `wp-crosshair-${crypto.randomUUID()}`
          : `wp-crosshair-${now}-${Math.random().toString(36).slice(2, 7)}`;
      setLayers((prev) => ({ ...prev, showWaypoints: true }));
      setCustomWaypoints((prev) => {
        const newWp: MapWaypoint = {
          id: wpId,
          name: `WP-${prev.length + 1}`,
          category: 'post',
          utmEasting: e,
          utmNorthing: n,
          elevationMeters: null,
          description: `Waypoint ditambahkan via bidikan crosshair (${e}mE, ${n}mN)`,
          color: '#f59e0b',
          size: 24,
          isCustom: true,
          visible: true,
        };
        return [newWp, ...prev];
      });
      setStagedSessionWaypointIds((prev) => [...prev, wpId]);
      setPendingWaypointId(wpId);
      setPendingWaypointUtm([e, n]);

      void fetchDemElevationMeters(pt.lat, pt.lon).then((demEle) => {
        if (demEle !== null && Number.isFinite(demEle)) {
          setCustomWaypoints((prev) =>
            prev.map((w) =>
              w.id === wpId && (w.elevationMeters === null || w.elevationMeters === undefined)
                ? { ...w, elevationMeters: demEle }
                : w
            )
          );
        }
      });
      return;
    }

    if (activeTool === 'draw_route') {
      handleAddDraftRouteVertex(pt);
      return;
    }

    if (activeTool === 'draw_area') {
      handleAddDraftAreaVertex(pt);
    }
  }, [
    resolveCurrentCrosshairTacticalPoint,
    activeTool,
    handleAddDraftRouteVertex,
    handleAddDraftAreaVertex,
  ]);

  const handleCrosshairUndoPoint = useCallback(() => {
    if (activeTool === 'add_waypoint') {
      const lastWpId = stagedSessionWaypointIds[stagedSessionWaypointIds.length - 1];
      if (!lastWpId) return;
      const nextStaged = stagedSessionWaypointIds.slice(0, -1);
      setCustomWaypoints((wps) => wps.filter((w) => w.id !== lastWpId));
      setStagedSessionWaypointIds(nextStaged);
      setPendingWaypointId((prevPending) =>
        prevPending === lastWpId ? nextStaged[nextStaged.length - 1] ?? null : prevPending
      );
      void deleteWaypointPhotos(lastWpId);
      return;
    }

    if (activeTool === 'draw_route') {
      handleUndoDraftRouteSegment();
      return;
    }

    if (activeTool === 'draw_area') {
      setDraftAreaPoints((prev) => prev.slice(0, -1));
    }
  }, [activeTool, stagedSessionWaypointIds, handleUndoDraftRouteSegment]);

  const handleCrosshairCancelPlotting = useCallback(() => {
    if (activeTool === 'add_waypoint') {
      if (stagedSessionWaypointIds.length > 0) {
        const stagedIds = [...stagedSessionWaypointIds];
        const stagedSet = new Set(stagedIds);
        setCustomWaypoints((wps) => wps.filter((w) => !stagedSet.has(w.id)));
        void deleteWaypointPhotosBatch(stagedIds);
      }
      setStagedSessionWaypointIds([]);
      setPendingWaypointId(null);
      setPendingWaypointUtm(null);
    } else if (activeTool === 'draw_route') {
      routeBuilderRequestSeqRef.current += 1;
      routeBuilderPendingTailRef.current = null;
      setIsRouteBuilderSegmentLoading(false);
      const resetSegState = createInitialRouteBuilderSegmentState();
      routeBuilderSegmentStateRef.current = resetSegState;
      setRouteBuilderSegmentState(resetSegState);
      setRouteBuilderFallbackToast(null);
      setDraftRoutePoints([]);
      setDraftRouteSlopeSegments([]);
      setDraftRouteSlopeSummary(null);
      hasShownTrailSafetyWarningInSessionRef.current = false;
      setIsTrailSafetyWarningOpen(false);
    } else if (activeTool === 'draw_area') {
      setDraftAreaPoints([]);
    }

    setSelectedWaypointId(null);
    setSelectedTrackId(null);
    setSelectedAreaId(null);
    setActiveTool('pan');
    setCanvasCadToast(null);
  }, [activeTool, stagedSessionWaypointIds]);
  cancelActiveCrosshairPlottingRef.current = handleCrosshairCancelPlotting;

  const handleCrosshairFinishPlotting = useCallback(() => {
    if (activeTool === 'add_waypoint') {
      if (stagedSessionWaypointIds.length < 1) return;
      const committedCount = stagedSessionWaypointIds.length;
      setStagedSessionWaypointIds([]);
      setPendingWaypointId(null);
      setPendingWaypointUtm(null);
      setSelectedWaypointId(null);
      setSelectedTrackId(null);
      setSelectedAreaId(null);
      setActiveTool('pan');
      setCanvasCadToast(`${committedCount} Waypoint berhasil disimpan.`);
      return;
    }

    if (activeTool === 'draw_route') {
      if (draftRoutePoints.length < 2) return;
      handleFinishDraftRoute();
      setSelectedWaypointId(null);
      setSelectedTrackId(null);
      setSelectedAreaId(null);
      setActiveTool('pan');
      return;
    }

    if (activeTool === 'draw_area') {
      if (draftAreaPoints.length < 3) return;
      handleFinishDraftArea();
      setSelectedWaypointId(null);
      setSelectedTrackId(null);
      setSelectedAreaId(null);
      setActiveTool('pan');
    }
  }, [
    activeTool,
    stagedSessionWaypointIds.length,
    draftRoutePoints.length,
    draftAreaPoints.length,
    handleFinishDraftRoute,
    handleFinishDraftArea,
  ]);

  const handleSelectActiveTool = useCallback(
    (nextTool: ActiveTool) => {
      if (activeTool === 'add_waypoint' && nextTool !== 'add_waypoint') {
        setStagedSessionWaypointIds([]);
      }
      if (activeTool === 'draw_area' && nextTool !== 'draw_area' && draftAreaPoints.length >= 3) {
        handleFinishDraftArea();
      } else if (
        activeTool === 'draw_route' &&
        nextTool !== 'draw_route' &&
        draftRoutePoints.length >= 2
      ) {
        handleFinishDraftRoute();
      }
      if (isCrosshairPlottingTool(nextTool)) {
        setSelectedWaypointId(null);
        setSelectedTrackId(null);
        setSelectedAreaId(null);
        if (isTouchOrNative) {
          setIsToolsMenuOpen(false);
        }
      }
      if (nextTool !== 'pan' && !activeOnlineMap && !activeRasterMap) {
        const fallbackOnline =
          allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
        setIsMapLoaded(true);
        setActiveOnlineMap(fallbackOnline);
        setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
        setMapImageSrc(fallbackOnline.imageSrc);
        setMapTitle(fallbackOnline.title);
      }
      setActiveTool(nextTool);
    },
    [
      activeTool,
      draftAreaPoints.length,
      draftRoutePoints.length,
      handleFinishDraftArea,
      handleFinishDraftRoute,
      isTouchOrNative,
      activeOnlineMap,
      activeRasterMap,
    ]
  );

  // Global Tactical Keyboard Shortcuts (Hotkeys) Manager:
  // 1. Ctrl+P / Cmd+P -> Prevent default browser print & toggle custom "Pratinjau Dan Cetak" modal
  // 2. Delete / Backspace -> Delete currently selected spatial feature (GPX track/route or polygon/area)
  // 3. Enter -> Finish active draft polygon or route
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // 1. CUSTOM PRINT (Ctrl + P / Cmd + P)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (isCropPrintModalOpen) {
          setIsCropPrintModalOpen(false);
        } else {
          handleOpenFullPrintModal();
        }
        return;
      }

      // Ignore non-modifier shortcuts when typing inside inputs, textareas, selects, or editable fields
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return;
      }

      // 2. DELETE OBJECT (Delete / Backspace)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedRouteId) {
          e.preventDefault();
          const targetRoute = routes.find((r) => r.id === selectedRouteId);
          setRoutes((prev) => prev.filter((r) => r.id !== selectedRouteId));
          setSelectedRouteId(null);
          setCanvasCadToast(
            targetRoute
              ? `Objek Rute/Track "${targetRoute.name}" dihapus dari peta.`
              : 'Objek Rute/Track terpilih dihapus dari peta.'
          );
          return;
        }
        if (selectedAreaId) {
          e.preventDefault();
          const targetArea = areas.find((a) => a.id === selectedAreaId);
          setAreas((prev) => prev.filter((a) => a.id !== selectedAreaId));
          setSelectedAreaId(null);
          setCanvasCadToast(
            targetArea
              ? `Objek Area/Poligon "${targetArea.name}" dihapus dari peta.`
              : 'Objek Area/Poligon terpilih dihapus dari peta.'
          );
          return;
        }
      }

      // 3. FINISH DRAFT (Enter)
      if (e.key === 'Enter') {
        if (activeTool === 'draw_area' && draftAreaPoints.length >= 3) {
          e.preventDefault();
          handleFinishDraftArea();
        } else if (activeTool === 'draw_route' && draftRoutePoints.length >= 2) {
          e.preventDefault();
          handleFinishDraftRoute();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [
    isCropPrintModalOpen,
    handleOpenFullPrintModal,
    selectedRouteId,
    selectedAreaId,
    routes,
    areas,
    activeTool,
    draftAreaPoints.length,
    draftRoutePoints.length,
    handleFinishDraftArea,
    handleFinishDraftRoute,
  ]);

  // Snapshot ref of routes and areas to support atomic "Simpan" (commit) and "Batal" (rollback)
  const initialVectorSnapshotRef = useRef<{
    routes: TacticalRoute[];
    areas: TacticalArea[];
  } | null>(null);

  // 4. Split Route via map click
  const handleMapSplitRoute = useCallback(
    (pt: TacticalPoint) => {
      const visibleRoutes = routes.filter((r) => r.visible && r.points.length >= 2);
      if (visibleRoutes.length === 0) {
        setCanvasCadToast('Tidak ada rute aktif di peta untuk dibelah (Split).');
        return;
      }

      let bestRoute: TacticalRoute | null = null;
      let bestSplit: ReturnType<typeof splitRouteAtPoint<RouteVertex>> = null;
      let minDistance = Infinity;

      for (const r of visibleRoutes) {
        const res = splitRouteAtPoint(r.points, pt.easting, pt.northing, (e, n, segIdx) => ({
          id: `rv-split-${Date.now()}-${segIdx}`,
          easting: e,
          northing: n,
          label: undefined,
          isSegmentNode: true,
        }));
        if (res && res.distanceFromRouteMeters < minDistance) {
          minDistance = res.distanceFromRouteMeters;
          bestRoute = r;
          bestSplit = res;
        }
      }

      if (!bestRoute || !bestSplit || minDistance > 1200) {
        setCanvasCadToast('Klik lebih dekat pada garis Rute / Tracklog yang ingin di-Split.');
        return;
      }

      // Snapshot original state before mutating route
      if (!initialVectorSnapshotRef.current) {
        initialVectorSnapshotRef.current = {
          routes: routes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
          areas: areas.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) })),
        };
      }

      const m1 = calculateRouteMetrics(bestSplit.part1);
      const m2 = calculateRouteMetrics(bestSplit.part2);
      const r1: TacticalRoute = {
        ...bestRoute,
        name: `${bestRoute.name} (A)`,
        points: bestSplit.part1,
        totalDistanceMeters: m1.totalDistanceMeters,
        divisionMarkers: undefined,
        hideSegmentDotsAndLabels: true,
      };
      const r2: TacticalRoute = {
        id: `route-split-${Date.now()}`,
        name: `${bestRoute.name} (B)`,
        lineType: bestRoute.lineType,
        color: '#06b6d4',
        visible: true,
        hideSegmentDotsAndLabels: true,
        points: bestSplit.part2,
        totalDistanceMeters: m2.totalDistanceMeters,
        createdAt: new Date().toISOString(),
      };

      setRoutes((prev) =>
        prev.flatMap((item) => (item.id === bestRoute!.id ? [r1, r2] : [item]))
      );
      setSelectedRouteId(r1.id);
      setCanvasCadToast(
        `SPLIT berhasil: "${bestRoute.name}" terbelah menjadi "${r1.name}" (${m1.totalDistanceMeters.toFixed(0)}m) & "${r2.name}" (${m2.totalDistanceMeters.toFixed(0)}m).`
      );
    },
    [routes]
  );

  // 5. Cut Route via 2 clicks on route vertices
  const handleMapCutRouteClick = useCallback(
    (pt: TacticalPoint) => {
      const visibleRoutes = routes.filter((r) => r.visible && r.points.length >= 2);
      let closestRoute: TacticalRoute | null = null;
      let closestVertexIdx = -1;
      let minDist = Infinity;

      for (const r of visibleRoutes) {
        r.points.forEach((v, idx) => {
          const d = calculateUtmDistance(pt.easting, pt.northing, v.easting, v.northing);
          if (d < minDist) {
            minDist = d;
            closestRoute = r;
            closestVertexIdx = idx;
          }
        });
      }

      if (!closestRoute || closestVertexIdx === -1 || minDist > 1200) {
        setCanvasCadToast('Klik pada titik segmen garis Rute untuk memilih batas CUT.');
        return;
      }

      const targetRoute: TacticalRoute = closestRoute;

      if (!cutSelection || cutSelection.routeId !== targetRoute.id) {
        setCutSelection({ routeId: targetRoute.id, startVertexIndex: closestVertexIdx });
        setCanvasCadToast(
          `Batas Awal CUT dipilih: Segmen #${closestVertexIdx + 1} pada "${targetRoute.name}". Sekarang klik Batas Akhir CUT pada garis rute yang sama.`
        );
        return;
      }

      if (cutSelection.startVertexIndex === closestVertexIdx) {
        setCutSelection(null);
        setCanvasCadToast('Pilihan titik CUT dibatalkan.');
        return;
      }

      const pieces = cutRouteSegment(
        targetRoute.points,
        cutSelection.startVertexIndex,
        closestVertexIdx,
        'remove_inside'
      );
      setCutSelection(null);

      // Snapshot original state before mutating route
      if (!initialVectorSnapshotRef.current) {
        initialVectorSnapshotRef.current = {
          routes: routes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
          areas: areas.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) })),
        };
      }

      if (pieces.length === 0) {
        setRoutes((prev) => prev.filter((r) => r.id !== targetRoute.id));
        setCanvasCadToast(`Seluruh segmen "${targetRoute.name}" telah dipotong.`);
        return;
      }

      const newRoutes: TacticalRoute[] = pieces.map((pts, i) => {
        const m = calculateRouteMetrics(pts);
        return {
          id: i === 0 ? targetRoute.id : `route-cut-${Date.now()}-${i}`,
          name:
            pieces.length === 1
              ? `${targetRoute.name} (Cut)`
              : `${targetRoute.name} (Cut #${i + 1})`,
          lineType: targetRoute.lineType,
          color: i === 0 ? targetRoute.color : '#a855f7',
          visible: true,
          hideSegmentDotsAndLabels: true,
          points: pts,
          totalDistanceMeters: m.totalDistanceMeters,
          createdAt: new Date().toISOString(),
        };
      });

      setRoutes((prev) =>
        prev.flatMap((item) => (item.id === targetRoute.id ? newRoutes : [item]))
      );
      setCanvasCadToast(
        `CUT berhasil antara segmen #${cutSelection.startVertexIndex + 1} dan #${closestVertexIdx + 1} pada "${targetRoute.name}".`
      );
    },
    [routes, cutSelection]
  );

  // 6. Divide Route via map click (marks segments directly on the line — NO dots/waypoints, NO labels)
  const handleMapDivideRoute = useCallback(
    (pt: TacticalPoint) => {
      const visibleRoutes = routes.filter((r) => r.visible && r.points.length >= 2);
      if (visibleRoutes.length === 0) {
        setCanvasCadToast('Tidak ada rute aktif untuk dibagi (Divide).');
        return;
      }

      let bestRoute = visibleRoutes[0];
      let minDist = Infinity;
      for (const r of visibleRoutes) {
        const splitCheck = splitRouteAtPoint(r.points, pt.easting, pt.northing, (e, n, sIdx) => ({
          id: `tmp-div-${sIdx}`,
          easting: e,
          northing: n,
        }));
        if (splitCheck && splitCheck.distanceFromRouteMeters < minDist) {
          minDist = splitCheck.distanceFromRouteMeters;
          bestRoute = r;
        }
      }

      // Snapshot original state before mutating route
      if (!initialVectorSnapshotRef.current) {
        initialVectorSnapshotRef.current = {
          routes: routes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
          areas: areas.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) })),
        };
      }

      const subdivided = subdivideRouteIntoMarkedSegments(bestRoute.points, 'count', 4);
      setRoutes((prev) =>
        prev.map((r) =>
          r.id === bestRoute.id
            ? {
                ...r,
                points: subdivided.points,
                divisionMarkers: subdivided.divisionMarkers,
                hideSegmentDotsAndLabels: true,
              }
            : r
        )
      );
      setSelectedRouteId(bestRoute.id);
      setCanvasCadToast(
        `DIVIDE berhasil: Garis "${bestRoute.name}" ditandai menjadi 4 segmen garis sama panjang (${(
          bestRoute.totalDistanceMeters / 4
        ).toFixed(0)}m per segmen) tanpa titik/label untuk memudahkan Split/Cut.`
      );
    },
    [routes]
  );

  // 7. Erase Feature (Waypoint / Landmark / Route Vertex / Area) via map click
  const handleMapEraseAtPoint = useCallback(
    (pt: TacticalPoint) => {
      const zoomMetersPerPx = isOnlineOnlyMode
        ? (156543.03392 * Math.cos(((onlineCamera?.centerLat ?? 0) * Math.PI) / 180)) /
          Math.pow(2, onlineCamera?.zoom ?? 13)
        : 15;
      const pointEraseRadius = Math.max(450, Math.min(250000, zoomMetersPerPx * 32));
      const routeEraseRadius = Math.max(500, Math.min(250000, zoomMetersPerPx * 34));
      const areaEraseRadius = Math.max(600, Math.min(250000, zoomMetersPerPx * 38));

      // Check custom waypoints first
      for (const wp of customWaypoints) {
        const d = calculateUtmDistance(pt.easting, pt.northing, wp.utmEasting, wp.utmNorthing);
        if (d < pointEraseRadius) {
          setCustomWaypoints((prev) => prev.filter((item) => item.id !== wp.id));
          void deleteWaypointPhotos(wp.id);
          setCanvasCadToast(`ERASE: Waypoint "${wp.name}" dihapus.`);
          return;
        }
      }

      // Check map landmarks
      for (const lm of currentMapLandmarks) {
        const d = calculateUtmDistance(pt.easting, pt.northing, lm.utmEasting, lm.utmNorthing);
        if (d < pointEraseRadius) {
          handleDeleteLandmark(lm.id);
          setCanvasCadToast(`ERASE: Titik Landmark "${lm.name}" dihapus.`);
          return;
        }
      }

      // Check route vertices
      for (const r of routes) {
        if (!r.visible) continue;
        for (let i = 0; i < r.points.length; i++) {
          const v = r.points[i];
          const d = calculateUtmDistance(pt.easting, pt.northing, v.easting, v.northing);
          if (d < routeEraseRadius) {
            if (r.points.length <= 2) {
              setRoutes((prev) => prev.filter((item) => item.id !== r.id));
              setCanvasCadToast(`ERASE: Rute "${r.name}" dihapus seluruhnya.`);
            } else {
              const nextPts = eraseRouteVertex(r.points, i);
              const m = calculateRouteMetrics(nextPts);
              setRoutes((prev) =>
                prev.map((item) =>
                  item.id === r.id
                    ? {
                        ...item,
                        points: nextPts,
                        totalDistanceMeters: m.totalDistanceMeters,
                        divisionMarkers: undefined,
                      }
                    : item
                )
              );
              setCanvasCadToast(`ERASE: Titik T${i + 1} pada rute "${r.name}" dihapus.`);
            }
            return;
          }
        }
      }

      // Check clicking directly on any route segment (deletes the clicked route cleanly)
      for (const r of routes) {
        if (!r.visible || r.points.length < 2) continue;
        for (let i = 0; i < r.points.length - 1; i++) {
          const a = r.points[i];
          const b = r.points[i + 1];
          const abx = b.easting - a.easting;
          const aby = b.northing - a.northing;
          const abLenSq = abx * abx + aby * aby;
          const tSeg =
            abLenSq > 0
              ? Math.max(0, Math.min(1, ((pt.easting - a.easting) * abx + (pt.northing - a.northing) * aby) / abLenSq))
              : 0;
          const projE = a.easting + tSeg * abx;
          const projN = a.northing + tSeg * aby;
          const segDist = calculateUtmDistance(pt.easting, pt.northing, projE, projN);
          if (segDist < routeEraseRadius) {
            setRoutes((prev) => prev.filter((item) => item.id !== r.id));
            setCanvasCadToast(`ERASE: Rute "${r.name}" dihapus seluruhnya.`);
            return;
          }
        }
      }

      // Check areas (centroid, vertices, or point-in-polygon)
      for (const ar of areas) {
        if (!ar.visible) continue;
        const dc = calculateUtmDistance(
          pt.easting,
          pt.northing,
          ar.centroidUtm[0],
          ar.centroidUtm[1]
        );
        if (dc < areaEraseRadius) {
          setAreas((prev) => prev.filter((item) => item.id !== ar.id));
          setCanvasCadToast(`ERASE: Area "${ar.name}" dihapus.`);
          return;
        }
        for (let i = 0; i < ar.points.length; i++) {
          const v = ar.points[i];
          const dv = calculateUtmDistance(pt.easting, pt.northing, v.easting, v.northing);
          if (dv < pointEraseRadius) {
            if (ar.points.length <= 3) {
              setAreas((prev) => prev.filter((item) => item.id !== ar.id));
              setCanvasCadToast(`ERASE: Area "${ar.name}" dihapus.`);
            } else {
              const nextPts = eraseRouteVertex(ar.points, i);
              const calc = calculatePolygonAreaAndPerimeter(nextPts);
              setAreas((prev) =>
                prev.map((item) =>
                  item.id === ar.id
                    ? {
                        ...item,
                        points: nextPts,
                        areaSqMeters: calc.areaSqMeters,
                        areaHectares: calc.areaHectares,
                        areaSqKm: calc.areaSqKm,
                        perimeterMeters: calc.perimeterMeters,
                        centroidUtm: [calc.centroid.easting, calc.centroid.northing],
                      }
                    : item
                )
              );
              setCanvasCadToast(`ERASE: Titik sudut P${i + 1} pada area "${ar.name}" dihapus.`);
            }
            return;
          }
        }
        // Ray-casting point-in-polygon fallback
        if (ar.points.length >= 3) {
          let inside = false;
          for (let i = 0, j = ar.points.length - 1; i < ar.points.length; j = i++) {
            const xi = ar.points[i].easting;
            const yi = ar.points[i].northing;
            const xj = ar.points[j].easting;
            const yj = ar.points[j].northing;
            const intersect =
              yi > pt.northing !== yj > pt.northing &&
              pt.easting < ((xj - xi) * (pt.northing - yi)) / (yj - yi || 1e-9) + xi;
            if (intersect) inside = !inside;
          }
          if (inside) {
            setAreas((prev) => prev.filter((item) => item.id !== ar.id));
            setCanvasCadToast(`ERASE: Area "${ar.name}" dihapus.`);
            return;
          }
        }
      }

      setCanvasCadToast(
        'Klik tepat pada pin Waypoint, Titik Landmark, titik sudut Rute, atau tengah Area untuk menghapus (Erase).'
      );
    },
    [
      isOnlineOnlyMode,
      onlineCamera?.centerLat,
      onlineCamera?.zoom,
      customWaypoints,
      currentMapLandmarks,
      handleDeleteLandmark,
      routes,
      areas,
    ]
  );

  const handleCommitRouteEdits = useCallback(() => {
    // Commit all pending Cut/Split/Divide modifications to main state and localStorage
    try {
      localStorage.setItem('landnav_tactical_routes_v1', JSON.stringify(routes));
      localStorage.setItem('landnav_tactical_areas_v1', JSON.stringify(areas));
    } catch {
      // ignore storage quota errors
    }
    initialVectorSnapshotRef.current = null;
    setSelectedRouteId(null);
    setSelectedAreaId(null);
    setCutSelection(null);
    setActiveTool('pan');
    setCanvasCadToast('Perubahan rute / area berhasil disimpan.');
  }, [routes, areas]);

  const handleCancelRouteEdits = useCallback(() => {
    // Rollback strictly to pre-edited snapshot
    if (initialVectorSnapshotRef.current) {
      setRoutes(initialVectorSnapshotRef.current.routes);
      setAreas(initialVectorSnapshotRef.current.areas);
      try {
        localStorage.setItem(
          'landnav_tactical_routes_v1',
          JSON.stringify(initialVectorSnapshotRef.current.routes)
        );
        localStorage.setItem(
          'landnav_tactical_areas_v1',
          JSON.stringify(initialVectorSnapshotRef.current.areas)
        );
      } catch {
        // ignore storage quota errors
      }
      initialVectorSnapshotRef.current = null;
    }
    setSelectedRouteId(null);
    setSelectedAreaId(null);
    setCutSelection(null);
    setActiveTool('pan');
    setCanvasCadToast('Perubahan rute / area dibatalkan dan dikembalikan ke kondisi awal.');
  }, []);

  const handleSelectVectorObject = useCallback(
    (hit: WholeVectorHitResult | null) => {
      if (!hit) {
        setSelectedRouteId(null);
        setSelectedAreaId(null);
        setCutSelection(null);
        initialVectorSnapshotRef.current = null;
        return;
      }

      // Capture pre-edited snapshot upon selecting a vector object if not already captured
      if (!initialVectorSnapshotRef.current) {
        initialVectorSnapshotRef.current = {
          routes: routes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
          areas: areas.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) })),
        };
      }

      if (hit.kind === 'route') {
        setSelectedRouteId(hit.id);
        setSelectedAreaId(null);
        setSelectedWaypointId(null);
      } else {
        setSelectedAreaId(hit.id);
        setSelectedRouteId(null);
        setSelectedWaypointId(null);
      }
    },
    [routes, areas]
  );

  // Lock global browser viewport meta tag & block browser-level UI zoom on pinch/Ctrl+wheel/Safari gesture
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    let viewportMeta = document.querySelector('meta[name="viewport"]');
    if (!viewportMeta) {
      viewportMeta = document.createElement('meta');
      viewportMeta.setAttribute('name', 'viewport');
      document.head.appendChild(viewportMeta);
    }
    if (viewportMeta.getAttribute('content') !== LOCKED_VIEWPORT_META_CONTENT) {
      viewportMeta.setAttribute('content', LOCKED_VIEWPORT_META_CONTENT);
    }

    const blockBrowserPageWheelZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };
    const blockBrowserMultiTouchZoom = (e: TouchEvent) => {
      if (e.touches.length > 1 && e.cancelable) {
        e.preventDefault();
      }
    };
    const blockSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('wheel', blockBrowserPageWheelZoom, { passive: false });
    window.addEventListener('touchmove', blockBrowserMultiTouchZoom, { passive: false });
    window.addEventListener('gesturestart', blockSafariGesture, { passive: false });
    window.addEventListener('gesturechange', blockSafariGesture, { passive: false });
    window.addEventListener('gestureend', blockSafariGesture, { passive: false });

    return () => {
      window.removeEventListener('wheel', blockBrowserPageWheelZoom);
      window.removeEventListener('touchmove', blockBrowserMultiTouchZoom);
      window.removeEventListener('gesturestart', blockSafariGesture);
      window.removeEventListener('gesturechange', blockSafariGesture);
      window.removeEventListener('gestureend', blockSafariGesture);
    };
  }, []);

  const visibleKmlFeaturesForCanvas = useMemo(
    () => kmlFeatures.filter((feat) => shouldRenderKmlFeatureForLayers(feat, layers)),
    [kmlFeatures, layers]
  );

  const visibleWaypointsForCanvas = useMemo(
    () => (layers.showWaypoints ? combinedWaypoints : []),
    [layers.showWaypoints, combinedWaypoints]
  );

  const navRoutedPointsForCanvas = useMemo(
    () => navRoutedResult?.points ?? [],
    [navRoutedResult]
  );

  const handleCanvasCursorMove = useCallback(
    (utm: [number, number], latLon: { lat: number; lon: number }) => {
      setCursorUtm((prev) =>
        prev && Math.abs(prev[0] - utm[0]) < 0.05 && Math.abs(prev[1] - utm[1]) < 0.05 ? prev : utm
      );
      setCursorLatLon((prev) =>
        prev &&
        Math.abs(prev.lat - latLon.lat) < 1e-7 &&
        Math.abs(prev.lon - latLon.lon) < 1e-7
          ? prev
          : latLon
      );
    },
    []
  );

  const handleCanvasCenterMove = useCallback(
    (utm: [number, number], latLon: { lat: number; lon: number }) => {
      setCenterCrosshairLatLon((prev) =>
        prev &&
        Math.abs(prev.lat - latLon.lat) < 1e-8 &&
        Math.abs(prev.lon - latLon.lon) < 1e-8
          ? prev
          : latLon
      );
      setCursorUtm((prev) => prev ?? utm);
      setCursorLatLon((prev) => prev ?? latLon);
    },
    []
  );

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-slate-100 text-slate-800 overflow-hidden font-sans">
      {isLandingOpen && (
        <MapEmptyState
          onOpenMapCanvas={() => {
            const onlineMap =
              allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
            handleSelectOnlineMap(onlineMap);
          }}
          onOpenImportModal={() => setIsImportOpen(true)}
          onActivateOnlineMap={() => {
            const onlineMap =
              allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
            handleSelectOnlineMap(onlineMap);
          }}
          onOpenMapManager={() => {
            setAllMaps(getAllMaps());
            setIsMapManagerOpen(true);
          }}
        />
      )}

      {isWorkspaceActive && (
        <>
          <div className="flex-1 relative min-h-0 flex overflow-hidden z-0">
            {/* Floating Top Tactical Navigation Bar (Zero Layout Shift when Clean Map Mode hides UI) */}
            <div
              ref={cleanMapHeaderOverlayRef}
              data-testid="clean-map-header-overlay"
              data-clean-map-hidden={!isSidebarsVisible ? 'true' : 'false'}
              aria-hidden={!isSidebarsVisible}
              className={`absolute top-0 left-0 right-0 z-[1010] transition-opacity duration-150 ${
                isSidebarsVisible
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none invisible'
              }`}
            >
              <Header
                activeTool={activeTool}
                setActiveTool={handleSelectActiveTool}
                romerVisible={romerState.visible}
                setRomerVisible={(v) =>
                  setRomerState((prev) => ({
                    ...prev,
                    visible: typeof v === 'function' ? v(prev.visible) : v,
                  }))
                }
                romerState={romerState}
                setRomerState={setRomerState}
                romerReading={romerReading}
                romerLatLon={romerLatLon}
                protractorAngleData={protractorAngleData}
                onSnapToGrid={handleSnapRomerToGrid}
                onCenterRomer={handleCenterRomer}
                onJumpToWaypoint={handleJumpToWaypoint}
                isProtractorMenuOpen={isProtractorMenuOpen}
                setIsProtractorMenuOpen={setIsProtractorMenuOpen}
                layers={layers}
                setLayers={setLayers}
                onResetView={handleResetView}
                onOpenImportModal={() => setIsImportOpen(true)}
                onOpenPythonModal={() => setIsPythonOpen(true)}
                onOpenSimulatorModal={() => {
                  if (!isDesktopLearningAllowed) return;
                  setIsSimulatorOpen(true);
                }}
                onOpenHelpModal={() => setIsHelpOpen(true)}
                mapTitle={mapTitle}
                activeMapItem={activeMapItem}
                activeOnlineMap={activeOnlineMap}
                activeRasterMap={activeRasterMap}
                rasterOpacity={rasterOpacity}
                allMaps={allMaps}
                onSelectMap={handleSelectMap}
                onSelectOnlineMap={handleSelectOnlineMap}
                onSelectRasterMap={handleSelectRasterMap}
                onChangeRasterOpacity={handleChangeRasterOpacity}
                onOpenMapManager={() => {
                  setAllMaps(getAllMaps());
                  setIsMapManagerOpen(true);
                }}
                waypoints={combinedWaypoints}
                currentDatum={currentDatum}
                onToggleDatum={handleToggleDatum}
                isPrintModeActive={isPrintModeActive || isCropPrintModalOpen}
                printPaperSize={printPaperSize}
                printOrientation={printOrientation}
                onTogglePrintMode={handleTogglePrintMode}
                onChangePrintPaperSize={handleChangePrintPaperSize}
                onChangePrintOrientation={setPrintOrientation}
                onOpenCropPrintModal={handleTogglePrintMode}
                onOpenGeoreferencer={() => {
                  setEditingRectifyMap(null);
                  setIsGeoreferencerOpen(true);
                }}
                onEditGeoreferenceMap={handleOpenEditGeoreferenceMap}
                onDeleteMap={handleDeleteMapFromCatalog}
                onOpenCoordinateInspector={() => setIsCoordinateInspectorOpen(true)}
                onOpenDeclinationCalculator={() => setIsDeclinationCalcOpen(true)}
                onOpenFeatureManager={handleOpenFeatureManager}
                isOnline={isOnline}
                onToggleOnlineTopoOverlay={handleToggleOnlineTopoOverlay}
                isMapLoaded={!isEmptyLandingState}
                onOpenOfflineManager={() => setIsOfflineManagerOpen(true)}
                onlineCamera={onlineCamera}
                isFlyingToCamera={isFlyingToCamera}
                onFlyToIndonesia={() =>
                  flyToOnlineCamera(
                    {
                      centerLat: INDONESIA_DEFAULT_VIEW.centerLat,
                      centerLon: INDONESIA_DEFAULT_VIEW.centerLon,
                      zoom: INDONESIA_DEFAULT_VIEW.zoom,
                    },
                    onlineCamera
                  )
                }
                onClearCacheAndGarbage={() => {
                  void handleClearMapCacheAndGarbage();
                }}
                onOpenProjectManager={() => setIsProjectManagerOpen(true)}
                activeProjectName={activeProjectName}
                onOpenGpsTelemetry={() => setIsGpsTelemetryOpen(true)}
                isDesktopLearningAllowed={isDesktopLearningAllowed}
              />

              {(isPrintModeActive || isCropPrintModalOpen) && (
                <div
                  data-testid="print-studio-sticky-back-bar"
                  className="sticky top-0 z-40 px-3 py-1.5 bg-slate-950/95 border-b border-amber-500/40 flex items-center justify-between gap-2 shrink-0"
                >
                  <button
                    type="button"
                    data-testid="print-studio-back-to-map-btn"
                    onClick={handleClosePrintStudio}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
                  >
                    <span>{t('backToMap')}</span>
                  </button>
                  <span className="text-[11px] font-mono text-amber-300 font-semibold truncate">
                    {t('Cetak Peta')} ({printPaperSize} •{' '}
                    {printOrientation === 'landscape' ? 'Landscape' : 'Portrait'})
                  </span>
                </div>
              )}
            </div>

            <div
              data-testid="main-map-wrapper"
              style={{ zIndex: 0 }}
              className="leaflet-map-wrapper tactical-map-container flex-1 relative z-0 isolate h-full w-full overflow-hidden touch-none"
            >
              {/* Universal Search Bar (Place Names via Nominatim, Geographic DD/DMS, and UTM Coordinates — Hidden in Clean Map Mode) */}
              {!isPrintModeActive && activeTool !== 'draw_route' && isSidebarsVisible && (
                <UniversalSearchBar
                  onSelectDestination={handleUniversalSearchSelectDestination}
                  activeDestination={searchDestination}
                  onClearDestination={() => setSearchDestination(null)}
                  onSaveDestinationAsWaypoint={handleSaveSearchDestinationAsWaypoint}
                  defaultZone={activeCalibration.zone || 49}
                  defaultHemisphere={activeCalibration.hemisphere === 'N' ? 'N' : 'S'}
                  datum={currentDatum}
                  className="absolute top-14 left-2.5 right-2.5 sm:right-auto sm:w-80 md:w-96 z-[1000]"
                />
              )}

              {/* Minimal Active REC Pill in Clean Map Mode (Conditional: ONLY when GPS track recording is actively running) */}
              {!isPrintModeActive &&
                !isSidebarsVisible &&
                tracklogSession.state === 'RECORDING' && (
                  <div
                    data-testid="clean-map-active-rec-pill"
                    style={{ zIndex: 900 }}
                    className="absolute top-2.5 left-2.5 z-[900] pointer-events-none select-none bg-red-600 text-white border border-red-400 rounded-full px-2.5 py-1 shadow-lg inline-flex items-center gap-1.5"
                  >
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
                    <span className="text-[10px] font-mono font-extrabold tracking-wide leading-none">
                      REC
                    </span>
                  </div>
                )}

              {/* Floating Auto-Fade Zoom + Scale HUD (Mobile/APK Only, Top-Left below Search Bar or below Clean Map REC Pill, z-[900]) */}
              {!isPrintModeActive && isTouchOrNative && (
                <MobileFloatingZoomHud
                  ref={mobileZoomHudRef}
                  initialZoom={onlineCamera.zoom}
                  initialLatDeg={onlineCamera.centerLat}
                  className={`absolute ${
                    isSidebarsVisible
                      ? activeTool !== 'draw_route'
                        ? 'top-[104px]'
                        : 'top-14'
                      : tracklogSession.state === 'RECORDING'
                      ? 'top-10'
                      : 'top-2.5'
                  } left-2.5 z-[900]`}
                />
              )}

              {/* Non-Blocking 2-Second Auto-Dismiss Basemap & Status Pill Toast (Top-Center, pointer-events-none, zero manual Tutup button) */}
              {!isPrintModeActive && canvasCadToast && (
                <div
                  data-testid="auto-dismiss-basemap-toast"
                  role="status"
                  aria-live="polite"
                  style={{ zIndex: 1002 }}
                  className={`absolute ${
                    isSidebarsVisible
                      ? activeTool !== 'draw_route'
                        ? 'top-[104px] sm:top-14'
                        : 'top-14'
                      : 'top-3'
                  } left-1/2 -translate-x-1/2 z-[1002] pointer-events-none select-none bg-slate-900/95 text-slate-100 border border-slate-700 rounded-full px-3.5 py-1.5 shadow-xl text-xs font-medium inline-flex items-center gap-2 max-w-[92vw] transition-opacity duration-200`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">{canvasCadToast}</span>
                </div>
              )}

              {/* 1. MINIMALIST DARK TOP BAR (FOR ROUTE BUILDER MODE — GAIA GPS STYLE, Desktop Only when Mobile Crosshair Bar is active) */}
              {!isPrintModeActive && !isTouchOrNative && activeTool === 'draw_route' && (
                <div
                  data-testid="route-builder-top-bar"
                  data-interactive-ui="true"
                  style={{ zIndex: 1004 }}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  className="absolute top-0 left-0 right-0 z-[1004] pointer-events-auto bg-neutral-900/95 border-b border-white/15 text-white px-3 py-2 flex items-center justify-between gap-2 shadow-xl select-none"
                >
                  {/* Left: BATAL button (green text, subtle border) */}
                  <button
                    type="button"
                    data-testid="route-builder-cancel-btn"
                    onClick={() => {
                      routeBuilderRequestSeqRef.current += 1;
                      routeBuilderPendingTailRef.current = null;
                      setIsRouteBuilderSegmentLoading(false);
                      const resetSegState = createInitialRouteBuilderSegmentState();
                      routeBuilderSegmentStateRef.current = resetSegState;
                      setRouteBuilderSegmentState(resetSegState);
                      setRouteBuilderFallbackToast(null);
                      setDraftRoutePoints([]);
                      setDraftRouteSlopeSegments([]);
                      setDraftRouteSlopeSummary(null);
                      hasShownTrailSafetyWarningInSessionRef.current = false;
                      setIsTrailSafetyWarningOpen(false);
                      setActiveTool('pan');
                      setCanvasCadToast(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 active:bg-neutral-700 border border-emerald-500/40 text-emerald-400 font-bold text-xs tracking-wide transition-colors cursor-pointer"
                  >
                    BATAL
                  </button>

                  {/* Center: Buat Rute title + compact slope telemetry hook */}
                  <div className="flex flex-col items-center justify-center min-w-0">
                    <span
                      data-testid="route-builder-title"
                      className="text-sm font-bold tracking-tight text-white truncate"
                    >
                      Buat Rute
                    </span>
                    {(() => {
                      const activeSavedRoute = selectedRouteId
                        ? routes.find((r) => r.id === selectedRouteId)
                        : routes[0] || null;
                      const isDrawingNow = draftRoutePoints.length >= 2;
                      const activeSummary = isDrawingNow
                        ? draftRouteSlopeSummary
                        : activeSavedRoute?.slopeSummary ?? null;
                      const fallbackDistMeters = isDrawingNow
                        ? calculateRouteMetrics(draftRoutePoints).totalDistanceMeters
                        : activeSavedRoute?.totalDistanceMeters ?? 0;
                      const totalDistMeters =
                        activeSummary?.totalDistanceMeters ?? fallbackDistMeters;
                      const effectiveDist3D =
                        activeSummary?.totalDistance3DMeters ?? totalDistMeters;
                      const liveAscentMeters = isDrawingNow
                        ? routeTopographyAnalysis?.hasElevationData
                          ? routeTopographyAnalysis.elevationGain
                          : 0
                        : 0;
                      const liveNaismith = calculateNaismithTime(
                        effectiveDist3D / 1000,
                        liveAscentMeters,
                        naismithPaceProfile
                      );

                      return (
                        <div
                          data-testid="draw-route-popup-slope-summary"
                          data-has-danger-slope={
                            activeSummary?.hasDangerSlope ? 'true' : 'false'
                          }
                          className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-300"
                        >
                          <span
                            data-testid="draw-route-popup-total-distance"
                            className="text-emerald-400 font-semibold"
                          >
                            {formatSurfaceDistance3D(
                              effectiveDist3D,
                              Boolean(activeSummary?.hasElevationData),
                              activeUnits
                            )}
                          </span>
                          <span className="text-neutral-600">·</span>
                          <span
                            data-testid="draw-route-popup-naismith-time"
                            title={`Estimasi Waktu (Naismith): ${liveNaismith.breakdownSubtitle}`}
                            className="text-cyan-300 font-semibold"
                          >
                            ⏱ {liveNaismith.formatted}
                          </span>
                          <span className="text-neutral-600">·</span>
                          <span
                            data-testid="draw-route-popup-max-slope"
                            className="text-amber-300 font-semibold"
                          >
                            Maks{' '}
                            {activeSummary?.maxSlopeAngleDeg !== null &&
                            activeSummary?.maxSlopeAngleDeg !== undefined
                              ? `${Math.round(activeSummary.maxSlopeAngleDeg)}°`
                              : '-°'}
                          </span>
                          {activeSummary?.hasDangerSlope && (
                            <span
                              data-testid="draw-route-popup-danger-warning"
                              className="text-red-400 font-bold"
                            >
                              ⚠️ &gt;35°
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Right: SIMPAN button (green text, subtle border) */}
                  <button
                    type="button"
                    data-testid="route-builder-save-btn"
                    onClick={() => {
                      if (draftRoutePoints.length >= 2) {
                        handleFinishDraftRoute();
                        setActiveTool('pan');
                      } else {
                        setCanvasCadToast('Tambahkan minimal 2 titik di peta untuk menyimpan rute.');
                      }
                    }}
                    className={`px-3 py-1 rounded-lg border font-bold text-xs tracking-wide transition-colors cursor-pointer ${
                      draftRoutePoints.length >= 2
                        ? 'bg-emerald-500/15 hover:bg-emerald-500/25 active:bg-emerald-500/35 border-emerald-400/60 text-emerald-400'
                        : 'bg-neutral-800/60 border-white/15 text-emerald-400/60 hover:text-emerald-400'
                    }`}
                  >
                    SIMPAN
                  </button>
                </div>
              )}

              {/* Non-intrusive Route Builder Fallback Toast (below Gaia dark top bar) */}
              {!isPrintModeActive && activeTool === 'draw_route' && routeBuilderFallbackToast && (
                <div
                  data-testid="route-builder-fallback-toast"
                  data-interactive-ui="true"
                  style={{ zIndex: 1004 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-14 left-1/2 -translate-x-1/2 z-[1004] pointer-events-auto bg-neutral-900/95 text-amber-200 border border-amber-400/35 px-3 py-1.5 rounded-xl shadow-xl text-[11px] font-medium flex items-center gap-2 max-w-[92vw]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span className="truncate">{routeBuilderFallbackToast}</span>
                </div>
              )}

              {/* Navigate To Live Directional HUD & Target List Modal ("Pilih Target Navigasi") */}
              {!isPrintModeActive && (
                <NavigateToModalAndHud
                  isOpen={isNavigateToModalOpen}
                  onClose={() => setIsNavigateToModalOpen(false)}
                  onOpenTargetListModal={() => setIsNavigateToModalOpen(true)}
                  targets={sortedNavigationTargets}
                  activeTarget={navTarget}
                  liveTelemetry={liveNavigationTelemetry}
                  slopeAnalysis={navSlopeAnalysis}
                  topographyAnalysis={navTopographyAnalysis}
                  pathMode={navPathMode}
                  onChangePathMode={handleChangeNavPathMode}
                  navRoutingMode={navRoutingMode}
                  onChangeNavRoutingMode={handleChangeNavRoutingMode}
                  onRecalculateNavRoute={handleRecalculateNavRoute}
                  isCalculatingNavRoute={isCalculatingNavRoute}
                  navRouteFallbackReason={navRouteFallbackReason}
                  isCalculatingSafePath={isCalculatingSafePath}
                  safePathResult={navSafePathResult}
                  turnGuidance={navTurnGuidance}
                  isGpsActive={Boolean(
                    isGpsActive &&
                      gpsLocation &&
                      Number.isFinite(gpsLocation.latitude) &&
                      Number.isFinite(gpsLocation.longitude)
                  )}
                  onSelectTarget={(target) => {
                    setNavTarget(target);
                    setIsNavigateToModalOpen(false);
                    setCanvasCadToast(`🎯 Navigasi aktif menuju "${target.name}".`);
                  }}
                  onStopNavigation={() => {
                    setNavTarget(null);
                    setIsNavigateToModalOpen(false);
                    setCanvasCadToast('⏹️ Navigasi dihentikan.');
                  }}
                />
              )}

              {/* Phase 1: Compact Floating Field Tracklog Recorder HUD & Quick Waypoint Modal (Mobile/Tablet-Only: block lg:hidden, Top-Center below Search Bar; replaced by minimal top-left REC pill in Clean Map Mode) */}
              {!isPrintModeActive && (
                <div
                  data-testid="tracklog-recorder-wrapper"
                  data-interactive-ui="true"
                  style={{ zIndex: 1003 }}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  className={`block lg:hidden absolute ${
                    navTarget && liveNavigationTelemetry ? 'top-40' : 'top-26'
                  } left-1/2 -translate-x-1/2 z-[1003] w-max max-w-[94vw] ${
                    isSidebarsVisible
                      ? 'pointer-events-none opacity-100'
                      : 'pointer-events-none opacity-0 invisible'
                  }`}
                >
                  <TracklogRecorderHud
                    session={tracklogSession}
                    liveGpsAccuracy={gpsLocation ? gpsLocation.accuracy : null}
                    liveGpsAltitude={
                      gpsLocation &&
                      gpsLocation.altitude !== null &&
                      gpsLocation.altitude !== undefined &&
                      Number.isFinite(gpsLocation.altitude)
                        ? gpsLocation.altitude
                        : null
                    }
                    onStartOrResume={handleStartOrResumeTracklog}
                    onPause={handlePauseTracklog}
                    onOpenQuickWaypoint={handleOpenQuickWaypointModal}
                    onOpenStopSaveModal={() => setIsTracklogSaveModalOpen(true)}
                    onDiscardSession={handleDiscardTracklogSession}
                    quickWpModalOpen={isQuickWpModalOpen}
                    quickWpSnapshot={quickWpSnapshot}
                    onCloseQuickWpModal={() => {
                      setIsQuickWpModalOpen(false);
                      setQuickWpSnapshot(null);
                    }}
                    onConfirmSaveQuickWaypoint={handleConfirmSaveQuickWaypoint}
                    stopSaveModalOpen={isTracklogSaveModalOpen}
                    onCloseStopSaveModal={() => setIsTracklogSaveModalOpen(false)}
                    onConfirmStopAndSaveGpx={handleConfirmStopAndSaveGpx}
                  />
                </div>
              )}

              <MapErrorBoundary scope="map">
              <TacticalMapCanvas
                activeTool={activeTool}
                mapImageSrc={activeRasterMap ? mapImageSrc || activeRasterMap.imageSrc : ''}
            calibration={activeCalibration}
            layers={layers}
            kmlFeatures={visibleKmlFeaturesForCanvas}
            mapTransform={mapTransform}
            setMapTransform={setMapTransform}
            onCursorMove={handleCanvasCursorMove}
            onCenterMove={handleCanvasCenterMove}
            onRulerChange={setRulerData}
            waypoints={visibleWaypointsForCanvas}
            routes={routes}
            areas={areas}
            selectedRouteId={selectedTrackId}
            selectedTrackId={selectedTrackId}
            selectedWaypointId={selectedWaypointId}
            selectedAreaId={selectedAreaId}
            onSelectTrack={handleSelectTrackFromMap}
            onSelectWaypoint={handleSelectWaypointFromMap}
            onSelectArea={handleSelectAreaFromMap}
            onSelectVectorObject={handleSelectVectorObject}
            onCommitRouteEdits={handleCommitRouteEdits}
            onCancelRouteEdits={handleCancelRouteEdits}
            draftRoutePoints={draftRoutePoints}
            draftRouteSlopeSegments={draftRouteSlopeSegments}
            draftRouteSlopeSummary={draftRouteSlopeSummary}
            draftAreaPoints={draftAreaPoints}
            cutSelection={cutSelection}
            onMapClickAddWaypoint={handleMapClickAddWaypoint}
            onAddDraftRouteVertex={handleAddDraftRouteVertex}
            onFinishDraftRoute={handleFinishDraftRoute}
            onAddDraftAreaVertex={handleAddDraftAreaVertex}
            onFinishDraftArea={handleFinishDraftArea}
            onMapSplitRoute={handleMapSplitRoute}
            onMapCutRouteClick={handleMapCutRouteClick}
            onMapDivideRoute={handleMapDivideRoute}
            onMapEraseAtPoint={handleMapEraseAtPoint}
            activeOnlineMap={activeOnlineMap}
            activeRasterMap={activeRasterMap}
            rasterOpacity={rasterOpacity}
            onSelectOnlineMap={handleSelectOnlineMap}
            onSelectRasterMap={handleSelectRasterMap}
            onChangeRasterOpacity={handleChangeRasterOpacity}
            allMaps={allMaps}
            isOnlineTopoMap={isOnlineOnlyMode}
            onlineTileProvider={activeOnlineMap?.onlineTileProvider || 'opentopomap'}
            onlineCamera={onlineCamera}
            onChangeOnlineCamera={setOnlineCamera}
            isFlyingToCamera={isFlyingToCamera}
            onCancelFlyTo={cancelFlyTo}
            scrollWheelZoom={true}
            doubleClickZoom={true}
            touchZoom={true}
            dragging={true}
            mapOptions={DEFAULT_MAP_INTERACTION_OPTIONS}
            onFlyToIndonesia={() =>
              flyToOnlineCamera(
                {
                  centerLat: INDONESIA_DEFAULT_VIEW.centerLat,
                  centerLon: INDONESIA_DEFAULT_VIEW.centerLon,
                  zoom: INDONESIA_DEFAULT_VIEW.zoom,
                },
                onlineCamera
              )
            }
            onOpenOfflineManager={() => setIsOfflineManagerOpen(true)}
            isOnline={isOnline}
            onToggleOnlineTopoOverlay={handleToggleOnlineTopoOverlay}
            onOpenFeatureManagerAtTab={(tab, opts) => {
              if (opts?.waypointUtm) {
                setPendingWaypointUtm(opts.waypointUtm);
              }
              if (opts?.selectRouteId) {
                setSelectedRouteId(opts.selectRouteId);
              }
              if (opts?.selectAreaId) {
                setSelectedAreaId(opts.selectAreaId);
              }
              setFeatureManagerTab(tab);
              setIsFeatureManagerOpen(true);
            }}
            onQuickAddWaypointAt={(pt, type) => {
              try {
              if (
                !pt ||
                !Number.isFinite(pt.lat) ||
                !Number.isFinite(pt.lon) ||
                !Number.isFinite(pt.easting) ||
                !Number.isFinite(pt.northing)
              ) {
                return;
              }
              const e = Math.round(pt.easting);
              const n = Math.round(pt.northing);
              if (type === 'landmark') {
                const lmId =
                  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? `lm-rc-${crypto.randomUUID()}`
                    : `lm-rc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                const newLm: MapWaypoint = {
                  id: lmId,
                  name: `Landmark #${currentMapLandmarks.length + 1}`,
                  category: 'summit',
                  utmEasting: e,
                  utmNorthing: n,
                  elevationMeters: null,
                  description: `Landmark dari Klik Kanan (${e}mE, ${n}mN)`,
                  color: '#10b981',
                  isCustom: false,
                  visible: true,
                };
                handleAddLandmark(newLm);
                setPendingWaypointId(lmId);
                setPendingWaypointUtm([e, n]);
                setCanvasCadToast(
                  `Landmark "${newLm.name}" ditambahkan di ${e}mE, ${n}mN via Klik Kanan.`
                );
                void fetchDemElevationMeters(pt.lat, pt.lon)
                  .then((demEle) => {
                    if (demEle !== null && Number.isFinite(demEle)) {
                      handleUpdateLandmark({ ...newLm, elevationMeters: demEle });
                    }
                  })
                  .catch(() => null);
              } else {
                const wpId =
                  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? `wp-rc-${crypto.randomUUID()}`
                    : `wp-rc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                const newWp: MapWaypoint = {
                  id: wpId,
                  name: `WP-${customWaypoints.length + 1}`,
                  category: 'post',
                  utmEasting: e,
                  utmNorthing: n,
                  elevationMeters: null,
                  description: `Waypoint dari Klik Kanan (${e}mE, ${n}mN)`,
                  color: '#f59e0b',
                  isCustom: true,
                  visible: true,
                };
                setCustomWaypoints((prev) => [newWp, ...prev]);
                setPendingWaypointId(wpId);
                setPendingWaypointUtm([e, n]);
                setCanvasCadToast(
                  `Waypoint "${newWp.name}" ditambahkan di ${e}mE, ${n}mN via Klik Kanan.`
                );
                void fetchDemElevationMeters(pt.lat, pt.lon)
                  .then((demEle) => {
                    if (demEle !== null && Number.isFinite(demEle)) {
                      setCustomWaypoints((prev) =>
                        prev.map((w) =>
                          w.id === wpId && (w.elevationMeters === null || w.elevationMeters === undefined)
                            ? { ...w, elevationMeters: demEle }
                            : w
                        )
                      );
                    }
                  })
                  .catch(() => null);
              }
              } catch (err) {
                console.warn('[LANDNAV] Quick add waypoint error:', err);
              }
            }}
            onQuickCreateCustomWaypoint={(wp) => {
              try {
              if (
                !wp ||
                !Number.isFinite(wp.utmEasting) ||
                !Number.isFinite(wp.utmNorthing)
              ) {
                return;
              }
              setLayers((prev) => ({ ...prev, showWaypoints: true }));
              if (wp.isCustom) {
                setCustomWaypoints((prev) => [wp, ...prev]);
              } else {
                handleAddLandmark(wp);
              }
              setPendingWaypointId(wp.id);
              setPendingWaypointUtm([wp.utmEasting, wp.utmNorthing]);
              setCanvasCadToast(
                `Titik "${wp.name}" (${wp.utmEasting}mE, ${wp.utmNorthing}mN) berhasil ditambahkan di peta.`
              );
              if (wp.elevationMeters === null || wp.elevationMeters === undefined) {
                const ll = utmToLatLon(
                  wp.utmEasting,
                  wp.utmNorthing,
                  activeCalibration.zone || 49,
                  activeCalibration.hemisphere !== 'N'
                );
                if (Number.isFinite(ll.lat) && Number.isFinite(ll.lon)) {
                  void fetchDemElevationMeters(ll.lat, ll.lon)
                    .then((demEle) => {
                      if (demEle !== null && Number.isFinite(demEle)) {
                        if (wp.isCustom) {
                          setCustomWaypoints((prev) =>
                            prev.map((w) =>
                              w.id === wp.id && (w.elevationMeters === null || w.elevationMeters === undefined)
                                ? { ...w, elevationMeters: demEle }
                                : w
                            )
                          );
                        } else {
                          handleUpdateLandmark({ ...wp, elevationMeters: demEle });
                        }
                      }
                    })
                    .catch(() => null);
                }
              }
              } catch (err) {
                console.warn('[LANDNAV] Quick create custom waypoint error:', err);
              }
            }}
            onQuickCreateRoute={(newRoute) => {
              setLayers((prev) => ({ ...prev, showKmlVectors: true }));
              setRoutes((prev) => [newRoute, ...prev]);
              setSelectedRouteId(newRoute.id);
              setCanvasCadToast(
                `Jalur "${newRoute.name}" (${newRoute.points.length} titik • ${Math.round(
                  newRoute.totalDistanceMeters
                )}m) berhasil ditempel di peta.`
              );
            }}
            onQuickCreateArea={(newArea) => {
              setLayers((prev) => ({ ...prev, showKmlVectors: true }));
              setAreas((prev) => [newArea, ...prev]);
              setSelectedAreaId(newArea.id);
              setCanvasCadToast(
                `Area "${newArea.name}" (${newArea.areaHectares.toFixed(2)} Ha) berhasil ditempel di peta.`
              );
            }}
            onQuickUpdateWaypoint={(updatedWp) => {
              if (updatedWp.isCustom) {
                setCustomWaypoints((prev) =>
                  prev.map((item) => (item.id === updatedWp.id ? updatedWp : item))
                );
              } else {
                handleUpdateLandmark(updatedWp);
              }
              setCanvasCadToast(
                `Titik "${updatedWp.name}" (${updatedWp.utmEasting}mE, ${updatedWp.utmNorthing}mN) berhasil diperbarui langsung.`
              );
            }}
            onQuickUpdateRoute={(updatedRoute) => {
              setRoutes((prev) =>
                prev.map((item) => (item.id === updatedRoute.id ? updatedRoute : item))
              );
              setSelectedRouteId(updatedRoute.id);
              setCanvasCadToast(
                `Jalur "${updatedRoute.name}" berhasil diperbarui langsung.`
              );
            }}
            onQuickUpdateArea={(updatedArea) => {
              setAreas((prev) =>
                prev.map((item) => (item.id === updatedArea.id ? updatedArea : item))
              );
              setSelectedAreaId(updatedArea.id);
              setCanvasCadToast(
                `Area "${updatedArea.name}" berhasil diperbarui langsung.`
              );
            }}
            onQuickUpdateKmlFeature={(updatedFeat) => {
              setKmlFeatures((prev) =>
                prev.map((item) => (item.id === updatedFeat.id ? updatedFeat : item))
              );
              setCanvasCadToast(`Objek KML "${updatedFeat.name}" berhasil diperbarui.`);
            }}
            onQuickDeleteWaypoint={(wp) => {
              if (wp.isCustom) {
                setCustomWaypoints((prev) => prev.filter((item) => item.id !== wp.id));
              } else {
                handleDeleteLandmark(wp.id);
              }
              void deleteWaypointPhotos(wp.id);
              setCanvasCadToast(`Titik "${wp.name}" dihapus dari peta.`);
            }}
            onQuickDeleteRoute={(routeId) => {
              setRoutes((prev) => prev.filter((r) => r.id !== routeId));
              setCanvasCadToast('Rute / Track dihapus dari peta.');
            }}
            onQuickDeleteArea={(areaId) => {
              setAreas((prev) => prev.filter((a) => a.id !== areaId));
              setCanvasCadToast('Area Poligon dihapus dari peta.');
            }}
            onQuickDeleteKmlFeature={(featId) => {
              setKmlFeatures((prev) => prev.filter((f) => f.id !== featId));
              void deleteWaypointPhotos(featId);
              setCanvasCadToast('Objek Impor KML dihapus dari peta.');
            }}
            onSummonProtractorAt={
              isDesktopLearningAllowed ? handleSummonProtractorAtCoordinates : undefined
            }
            onOpenCoordinateInspectorAt={(e, n) => {
              setCursorUtm([e, n]);
              setIsCoordinateInspectorOpen(true);
            }}
            onSetActiveTool={handleSelectActiveTool}
            onUpdateLayers={setLayers}
            onOpenCropPrintModal={handleTogglePrintMode}
            onOpenFullPrintModal={handleOpenFullPrintModal}
            isPrintModeActive={isPrintModeActive}
            printPaperSize={printPaperSize}
            printOrientation={printOrientation}
            printScaleRatio={printScaleRatio}
            onChangePrintPaperSize={handleChangePrintPaperSize}
            onChangePrintOrientation={setPrintOrientation}
            onChangePrintScaleRatio={setPrintScaleRatio}
            onClosePrintMode={() => setIsPrintModeActive(false)}
            currentDatum={currentDatum}
            searchDestinationTarget={searchDestination}
            onClearSearchDestination={() => setSearchDestination(null)}
            onSaveSearchDestinationAsWaypoint={handleSaveSearchDestinationAsWaypoint}
            onFlyToLatLon={handleFlyToLatLon}
            onPanToLatLon={handlePanToLatLon}
            gpsLocation={gpsLocation}
            gpsLocationError={gpsLocationError}
            isGpsActive={isGpsActive}
            isGpsPopupOpen={isGpsPopupOpen}
            onDismissGpsPopup={handleDismissGpsPopup}
            onClearGpsLocation={handleDismissGpsPopup}
            onClearGpsLocationError={() => setGpsLocationError(null)}
            onSaveGpsLocationAsWaypoint={handleSaveGpsLocationAsWaypoint}
            onLocationFound={handleGpsLocationFound}
            onLocationError={handleGpsLocationError}
            onTriggerLocateMe={handleTriggerLocateMe}
            onMapDragStart={handleMapDragStart}
            onOpenGpsTelemetry={() => setIsGpsTelemetryOpen(true)}
            mapOrientationMode={mapOrientationMode}
            compassHeading={compassHeading}
            onToggleMapOrientation={handleToggleMapOrientation}
            activeTracklogPoints={tracklogSession.points}
            activeTracklogWaypoints={tracklogSession.waypoints}
            navTarget={navTarget}
            navSlopeAnalysis={navSlopeAnalysis}
            navPathMode={navPathMode}
            navRoutingMode={navRoutingMode}
            navRoutedPoints={navRoutedPointsForCanvas}
            navRoutedSlopeSegments={navRoutedSlopeSegments}
            navRoutedIsFallback={Boolean(navRoutedResult?.isFallback)}
            navSafePathResult={navSafePathResult}
            navTurnGuidance={navTurnGuidance}
            elevationScrubPoint={elevationScrubPoint}
            onSelectNavTarget={(target) => {
              setNavTarget(target);
              if (target) {
                setCanvasCadToast(`🎯 Navigasi aktif menuju "${target.name}".`);
              } else {
                setCanvasCadToast('⏹️ Navigasi dihentikan.');
              }
            }}
            onMapSingleTap={handleSmartMapSingleTap}
            isTouchOrNative={isTouchOrNative}
            onRegisterCrosshairPointResolver={handleRegisterCrosshairPointResolver}
            onZoomHudEvent={handleZoomHudEvent}
            printToolbarTopOffsetPx={printHeaderBottomOffsetPx}
          >
            {/* Overlay of Military Protractor & Romer Scale (2 Functions: Sudut & UTM) — Strictly Desktop-Only */}
            {isDesktopLearningAllowed && (
              <RomerOverlay
                romerState={romerState}
                setRomerState={setRomerState}
                mapTransform={mapTransform}
                calibration={activeCalibration}
                onRomerPositionChange={handleRomerPositionChange}
                onProtractorAngleChange={setProtractorAngleData}
                onZoomAt={handleZoomAt}
                containerWidth={window.innerWidth}
                containerHeight={window.innerHeight}
              />
            )}

            {/* Mobile/APK Crosshair-Precision Plotting Control Bar (Waypoint, Route, Area — z-[1000], zero backdrop-blur) */}
            {!isPrintModeActive && isTouchOrNative && isCrosshairPlottingTool(activeTool) && (
              <MobileCrosshairPlottingBar
                activeTool={activeTool}
                stagedWaypointCount={stagedSessionWaypointIds.length}
                activeStagedWaypointId={
                  stagedSessionWaypointIds.length > 0
                    ? stagedSessionWaypointIds[stagedSessionWaypointIds.length - 1]
                    : null
                }
                activeStagedWaypointName={
                  stagedSessionWaypointIds.length > 0
                    ? customWaypoints.find(
                        (w) =>
                          w.id === stagedSessionWaypointIds[stagedSessionWaypointIds.length - 1]
                      )?.name ?? null
                    : null
                }
                routePointCount={
                  routeBuilderSegmentState.originAnchor
                    ? 1 + routeSegments.length
                    : draftRoutePoints.length
                }
                routeDistanceMeters={
                  draftRoutePoints.length >= 2
                    ? draftRouteSlopeSummary?.totalDistance3DMeters ??
                      draftRouteSlopeSummary?.totalDistanceMeters ??
                      calculateRouteMetrics(draftRoutePoints).totalDistanceMeters
                    : 0
                }
                areaPointCount={draftAreaPoints.length}
                isRouteSegmentLoading={isRouteBuilderSegmentLoading}
                routingMode={routeBuilderRoutingMode}
                onChangeRoutingMode={setRouteBuilderRoutingMode}
                onCancel={handleCrosshairCancelPlotting}
                onUndo={handleCrosshairUndoPoint}
                onAddPointAtCrosshair={handleCrosshairAddPoint}
                onFinish={handleCrosshairFinishPlotting}
              />
            )}

            {/* Gaia-Style On-Demand Waypoint Bottom Sheet (z-[1050], solid theme background) when selectedWaypointId !== null and not drawing */}
            {!isPrintModeActive && !isCrosshairPlottingTool(activeTool) && selectedWaypoint && (
              <WaypointBottomSheet
                waypoint={selectedWaypoint}
                utmZone={activeCalibration.zone || 49}
                hemisphere={(activeCalibration.hemisphere || 'S') === 'N' ? 'N' : 'S'}
                currentDatum={currentDatum}
                onClose={() => setSelectedWaypointId(null)}
                onFocusWaypoint={handleJumpToWaypoint}
                onUpdateWaypoint={handleUpdateSelectedWaypoint}
                onDeleteWaypoint={handleDeleteSelectedWaypoint}
              />
            )}

            {/* Gaia-Style On-Demand Track Bottom Sheet (z-[1050], solid theme background) when selectedTrackId !== null and not drawing */}
            {!isPrintModeActive &&
              !isCrosshairPlottingTool(activeTool) &&
              !selectedWaypoint &&
              selectedSavedRoute && (
              <TrackBottomSheet
                track={selectedSavedRoute}
                topography={routeTopographyAnalysis}
                isLoadingTopography={isComputingTopography}
                onClose={() => setSelectedTrackId(null)}
                onFocusTrack={handleFocusSelectedTrack}
                onUpdateTrack={(updatedRoute) => {
                  setRoutes((prev) =>
                    prev.map((item) => (item.id === updatedRoute.id ? updatedRoute : item))
                  );
                  setCanvasCadToast(`Track "${updatedRoute.name}" berhasil diperbarui.`);
                }}
                onShareTrackGpx={handleShareSelectedTrackGpx}
                onDeleteTrack={handleDeleteSelectedTrack}
                onScrubPointChange={setElevationScrubPoint}
                onExpandedChange={setIsElevationSheetExpanded}
              />
            )}

            {/* Gaia-Style On-Demand Polygon / Area Bottom Sheet (z-[1050], solid theme background) when selectedAreaId !== null and not drawing */}
            {!isPrintModeActive &&
              !isCrosshairPlottingTool(activeTool) &&
              !selectedWaypoint &&
              !selectedSavedRoute &&
              selectedArea && (
              <AreaBottomSheet
                area={selectedArea}
                onClose={() => setSelectedAreaId(null)}
                onFocusArea={handleFocusSelectedArea}
                onUpdateArea={handleUpdateSelectedArea}
                onShareAreaKml={handleShareSelectedAreaKml}
                onDeleteArea={handleDeleteSelectedArea}
              />
            )}

            {/* Gaia-Style Dark Translucent Elevation Profile Panel (Bottom Dock for active Route Builder on Desktop / Navigate To) */}
            {!isPrintModeActive &&
              !selectedSavedRoute &&
              !(isTouchOrNative && isCrosshairPlottingTool(activeTool)) &&
              activeElevationProfile &&
              (activeElevationProfile.isRouteBuilderMode ||
                activeElevationProfile.isNavigateToMode) && (
              <ElevationProfileSheet
                topography={activeElevationProfile.topography}
                routeTitle={activeElevationProfile.title}
                isLoading={isComputingTopography}
                isRouteBuilderMode={activeElevationProfile.isRouteBuilderMode}
                isNavigateToMode={activeElevationProfile.isNavigateToMode}
                pathMode={navPathMode}
                onChangePathMode={handleChangeNavPathMode}
                routingMode={routeBuilderRoutingMode}
                onChangeRoutingMode={setRouteBuilderRoutingMode}
                isRoutingSegmentLoading={
                  activeElevationProfile.isNavigateToMode
                    ? isCalculatingNavRoute || isCalculatingSafePath
                    : isRouteBuilderSegmentLoading
                }
                navRoutingMode={navRoutingMode}
                onChangeNavRoutingMode={handleChangeNavRoutingMode}
                onRecalculateNavRoute={handleRecalculateNavRoute}
                onScrubPointChange={setElevationScrubPoint}
                onExpandedChange={setIsElevationSheetExpanded}
              />
            )}

            {/* Compact Dark Circular Undo Button Floating on the Right Side Just Above Bottom Elevation Panel (Desktop Route Builder) */}
            {!isPrintModeActive && !isTouchOrNative && activeTool === 'draw_route' && (
              <div
                data-interactive-ui="true"
                style={{ zIndex: 1003 }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className={`absolute ${
                  activeElevationProfile
                    ? isElevationSheetExpanded
                      ? 'bottom-[196px]'
                      : 'bottom-20'
                    : 'bottom-14'
                } right-16 sm:right-[72px] z-[1003] pointer-events-auto select-none transition-all duration-200`}
              >
                <button
                  type="button"
                  data-testid="route-builder-floating-undo-btn"
                  data-segment-count={String(routeSegments.length)}
                  data-anchor-count={String(
                    routeSegments.length + (routeBuilderSegmentState.originAnchor ? 1 : 0)
                  )}
                  aria-label="Undo Segmen Rute Terakhir"
                  disabled={draftRoutePoints.length === 0}
                  onClick={handleUndoDraftRouteSegment}
                  title="Undo: Hapus seluruh segmen rute terakhir"
                  className={`w-10 h-10 rounded-full bg-neutral-900/95 hover:bg-neutral-800 active:bg-neutral-700 border border-white/20 shadow-xl flex items-center justify-center transition-all cursor-pointer ${
                    draftRoutePoints.length > 0
                      ? 'text-white opacity-100'
                      : 'text-neutral-500 opacity-60'
                  }`}
                >
                  <Undo2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Requirement 2 & 4: Conditional Floating "Recenter" Pill Button positioned safely inside map area above Elevation Profile & Docked Coordinate Bar */}
            {isGpsActive && isOffCenter && (
              <div
                data-interactive-ui="true"
                style={{ zIndex: 1005 }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className={`absolute ${resolveRecenterButtonBottomClass({
                  hasActiveElevationProfile: Boolean(activeElevationProfile),
                  isElevationSheetExpanded,
                })} left-1/2 -translate-x-1/2 z-[1005] pointer-events-auto select-none transition-all duration-200`}
              >
                <button
                  type="button"
                  data-testid="gps-recenter-btn"
                  aria-label="Recenter to Live GPS Location"
                  onClick={handleRecenterGps}
                  title="Recenter: Kembali ke posisi GPS langsung saat ini"
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white border border-blue-400/80 shadow-xl shadow-blue-900/25 flex items-center gap-2 text-xs font-bold transition-all cursor-pointer animate-in fade-in zoom-in-95 duration-150"
                >
                  <Crosshair className="w-4 h-4 shrink-0" />
                  <span>Recenter</span>
                </button>
              </div>
            )}

            {/* Unified Right Side Menu: Default Tactical Controls + Gaia GPS-Style "+" / "X" Map Interaction Tools Toggle */}
            <div
              style={{ zIndex: 1000 }}
              className="absolute right-2 sm:right-4 top-[54%] -translate-y-1/2 z-[1000] pointer-events-none"
            >
              <div
                data-testid="floating-tactical-controls-container"
                data-sidebars-visible={isSidebarsVisible ? 'true' : 'false'}
                data-tools-menu-open={isToolsMenuOpen ? 'true' : 'false'}
                data-active-tool={activeTool}
                data-interactive-ui="true"
                role="toolbar"
                aria-label={
                  isToolsMenuOpen
                    ? 'Alat Interaksi Peta (6 Alat)'
                    : 'Kontrol Navigasi dan Zoom Peta'
                }
                aria-hidden={!isSidebarsVisible}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className={`w-[46px] flex flex-col items-center bg-white/95 border border-slate-200/90 rounded-2xl shadow-xl p-1 gap-1 select-none transition-all duration-200 ${
                  isSidebarsVisible
                    ? 'translate-x-0 opacity-100 pointer-events-auto'
                    : 'translate-x-[150%] opacity-0 pointer-events-none'
                }`}
              >
                {!isToolsMenuOpen ? (
                  <>
                    {/* Mobile/Tablet Tracklog Recorder "REC" Button in Right Vertical Sidebar */}
                    <button
                      type="button"
                      tabIndex={isSidebarsVisible ? 0 : -1}
                      data-testid="floating-tracklog-rec-btn"
                      data-tracklog-state={tracklogSession.state}
                      aria-pressed={tracklogSession.state === 'RECORDING'}
                      aria-label="Rekam Tracklog (REC)"
                      onClick={() => {
                        if (tracklogSession.state === 'RECORDING') {
                          handlePauseTracklog();
                        } else {
                          handleStartOrResumeTracklog();
                        }
                      }}
                      title={
                        tracklogSession.state === 'RECORDING'
                          ? 'Tracklog Sedang Merekam (REC Aktif) — Klik untuk Jeda atau gunakan HUD di bagian atas peta'
                          : tracklogSession.state === 'PAUSED'
                          ? 'Tracklog Dijeda — Klik untuk Lanjutkan Perekaman Tracklog'
                          : 'Mulai Rekam Tracklog (Anti-Spiderweb <=15m & >=5m)'
                      }
                      className={`relative z-[1000] w-[38px] h-[38px] rounded-xl border flex lg:hidden flex-col items-center justify-center transition-all shadow-2xs cursor-pointer ${
                        tracklogSession.state === 'RECORDING'
                          ? 'bg-red-600 hover:bg-red-500 text-white border-red-400 ring-2 ring-red-500/50 animate-pulse shadow-red-500/30'
                          : tracklogSession.state === 'PAUSED'
                          ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-500 shadow-amber-500/30'
                          : 'bg-slate-50 hover:bg-red-50 active:bg-red-600 text-slate-700 hover:text-red-700 active:text-white border-slate-200'
                      }`}
                    >
                      <span className="relative flex items-center justify-center w-3.5 h-3.5">
                        {tracklogSession.state === 'RECORDING' && (
                          <span className="absolute inline-flex h-full w-full rounded-full bg-white/75 opacity-75 animate-ping" />
                        )}
                        <span
                          className={`relative inline-flex rounded-full w-2.5 h-2.5 ${
                            tracklogSession.state === 'RECORDING'
                              ? 'bg-white'
                              : tracklogSession.state === 'PAUSED'
                              ? 'bg-amber-100'
                              : 'bg-red-600'
                          }`}
                        />
                      </span>
                      <span className="text-[7px] font-mono font-bold leading-none mt-0.5 whitespace-nowrap">
                        REC
                      </span>
                    </button>

                    {/* Dedicated "Navigate To" Button (Accessible on Mobile & Desktop) */}
                    <button
                      type="button"
                      tabIndex={isSidebarsVisible ? 0 : -1}
                      data-testid="floating-navigate-to-btn"
                      data-nav-active={navTarget ? 'true' : 'false'}
                      aria-pressed={Boolean(navTarget)}
                      aria-label="Pilih Target Navigasi (Navigate To)"
                      onClick={() => setIsNavigateToModalOpen(true)}
                      title={
                        navTarget
                          ? `Navigasi Aktif ke "${navTarget.name}" — Klik untuk ganti target atau hentikan navigasi`
                          : 'Navigate To: Pilih Target Navigasi dari daftar Waypoint (GPX, KML/KMZ, Quick WP)'
                      }
                      className={`relative z-[1000] w-[38px] h-[38px] rounded-xl border flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer ${
                        navTarget
                          ? 'bg-cyan-600 hover:bg-cyan-500 text-white border-cyan-700 shadow-cyan-500/30'
                          : 'bg-slate-50 hover:bg-cyan-50 active:bg-cyan-600 text-slate-700 hover:text-cyan-700 active:text-white border-slate-200'
                      }`}
                    >
                      <Navigation2 className={`w-3.5 h-3.5 shrink-0 ${navTarget ? 'text-white' : 'text-cyan-600'}`} />
                      <span className="text-[7px] font-mono font-bold leading-none mt-0.5 whitespace-nowrap">
                        NavTo
                      </span>
                    </button>

                    {/* Requirement 1: GPS "Lokasi" ON/OFF Toggle (Battery Saver) Button */}
                    <button
                      type="button"
                      tabIndex={isSidebarsVisible ? 0 : -1}
                      data-testid="floating-locate-me-btn"
                      data-gps-active={isGpsActive ? 'true' : 'false'}
                      data-following-gps={isFollowingGps ? 'true' : 'false'}
                      aria-pressed={isGpsActive}
                      aria-label="Lokasi GPS (ON/OFF Toggle)"
                      onClick={handleTriggerLocateMe}
                      title={
                        isGpsActive
                          ? 'Lokasi GPS AKTIF (ON) — Klik untuk mematikan GPS (map.stopLocate) & hemat baterai'
                          : 'Lokasi GPS NONAKTIF (OFF) — Klik untuk menyalakan pelacakan GPS (map.locate watch: true, enableHighAccuracy: true, maximumAge: 0)'
                      }
                      className={`relative z-[1000] w-[38px] h-[38px] rounded-xl border flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer ${
                        isGpsActive
                          ? isLocatingGps
                            ? 'bg-blue-600 text-white border-blue-700 animate-pulse shadow-blue-500/30'
                            : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-700 shadow-blue-500/30'
                          : 'bg-slate-50 hover:bg-blue-50 active:bg-blue-600 text-slate-700 hover:text-blue-700 active:text-white border-slate-200'
                      }`}
                    >
                      <LocateFixed className={`w-3.5 h-3.5 shrink-0 ${isGpsActive && isLocatingGps ? 'animate-spin' : ''}`} />
                      <span className="text-[7px] font-mono font-bold leading-none mt-0.5 whitespace-nowrap">
                        Lokasi
                      </span>
                    </button>

                    {/* North Up / Heading Up Compass Toggle Button */}
                    <button
                      type="button"
                      tabIndex={isSidebarsVisible ? 0 : -1}
                      data-testid="floating-compass-heading-toggle-btn"
                      data-orientation-mode={mapOrientationMode}
                      aria-label={`Mode Orientasi Peta: ${
                        mapOrientationMode === 'heading_up'
                          ? 'Heading Up (Peta Mengikuti Arah Kompas)'
                          : 'North Up (Peta Terkunci ke Utara)'
                      }`}
                      onClick={handleToggleMapOrientation}
                      title={
                        mapOrientationMode === 'heading_up'
                          ? `Mode Heading Up Aktif (${
                              compassHeading !== null ? Math.round(compassHeading) + '°' : 'Kompas'
                            }) - Klik untuk beralih ke North Up (Utara di Atas)`
                          : 'Mode North Up Aktif (Utara di Atas) - Klik untuk mengaktifkan Heading Up (Peta berputar mengikuti kompas)'
                      }
                      className={`relative z-[1000] w-[38px] h-[38px] rounded-xl border flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer ${
                        mapOrientationMode === 'heading_up'
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 shadow-emerald-500/30'
                          : 'bg-slate-50 hover:bg-emerald-50 active:bg-emerald-600 text-slate-700 hover:text-emerald-700 active:text-white border-slate-200'
                      }`}
                    >
                      <Compass
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                          mapOrientationMode === 'heading_up' ? 'text-white' : 'text-slate-700'
                        }`}
                        style={{
                          transform:
                            mapOrientationMode === 'heading_up'
                              ? 'none'
                              : compassHeading !== null
                              ? `rotate(${Math.round(compassHeading)}deg)`
                              : 'none',
                        }}
                      />
                      <span className="text-[7px] font-mono font-bold leading-none mt-0.5 whitespace-nowrap">
                        {mapOrientationMode === 'heading_up'
                          ? compassHeading !== null
                            ? `${Math.round(compassHeading)}°`
                            : 'HDG'
                          : 'N-UP'}
                      </span>
                    </button>

                    {!isTouchOrNative && (
                      <>
                        <div className="w-6 h-[1px] bg-slate-200 my-0.5" />

                        {/* Zoom In Button */}
                        <button
                          type="button"
                          tabIndex={isSidebarsVisible ? 0 : -1}
                          data-testid="floating-zoom-in-btn"
                          aria-label="Perbesar Peta (Zoom In)"
                          onClick={handleZoomIn}
                          title="Perbesar Peta (Zoom In) - Shortcut: Tombol + atau Scroll Mouse (Protraktor ikut membesar presisi)"
                          className="w-[38px] h-[30px] rounded-xl bg-slate-50 hover:bg-blue-50 active:bg-blue-600 text-slate-700 hover:text-blue-700 active:text-white border border-slate-200 flex items-center justify-center transition-all shadow-2xs cursor-pointer group"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>

                        {/* Current Zoom Level / Reset to 100% */}
                        <button
                          type="button"
                          tabIndex={isSidebarsVisible ? 0 : -1}
                          data-testid="floating-zoom-level-btn"
                          aria-label="Tingkat Zoom Peta"
                          onClick={handleZoom100}
                          title="Tingkat Zoom Peta (Klik untuk set ke 100% / Default Zoom)"
                          className="w-[38px] py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[9.5px] font-mono font-bold text-blue-700 text-center transition-colors cursor-pointer"
                        >
                          {isOnlineOnlyMode
                            ? `Z${Math.round(onlineCamera.zoom)}`
                            : `${Math.round(mapTransform.scale * 100)}%`}
                        </button>

                        {/* Zoom Out Button */}
                        <button
                          type="button"
                          tabIndex={isSidebarsVisible ? 0 : -1}
                          data-testid="floating-zoom-out-btn"
                          aria-label="Perkecil Peta (Zoom Out)"
                          onClick={handleZoomOut}
                          title="Perkecil Peta (Zoom Out) - Shortcut: Tombol - atau Scroll Bawah (Protraktor ikut mengecil presisi)"
                          className="w-[38px] h-[30px] rounded-xl bg-slate-50 hover:bg-blue-50 active:bg-blue-600 text-slate-700 hover:text-blue-700 active:text-white border border-slate-200 flex items-center justify-center transition-all shadow-2xs cursor-pointer group"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <div className="w-6 h-[1px] bg-slate-200 my-0.5" />
                      </>
                    )}

                    {/* Compact 3D Terrain Viewer Toggle Button */}
                    <button
                      type="button"
                      tabIndex={isSidebarsVisible ? 0 : -1}
                      data-testid="floating-3d-terrain-btn"
                      aria-label="Buka Penampil Medan 3D (3D Terrain Viewer)"
                      onClick={() => setIs3DOpen(true)}
                      title="Buka Penampil Medan 3D (Terrain 3D & Relief Lereng)"
                      className="w-[38px] h-[30px] rounded-xl bg-slate-900 hover:bg-emerald-600 active:bg-emerald-700 text-emerald-400 hover:text-white border border-slate-700 flex items-center justify-center text-[10px] font-mono font-extrabold tracking-tight transition-all shadow-2xs cursor-pointer"
                    >
                      3D
                    </button>
                  </>
                ) : (
                  <>
                    {/* 5 Map Interaction Tools Swapped into Right Side Menu when "+" is Clicked */}
                    {RIGHT_SIDEBAR_MAP_TOOLS.map((tool) => {
                      const isActive = activeTool === tool.id;
                      const activeStyle = tool.isDanger
                        ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-700 shadow-rose-500/30'
                        : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-700 shadow-blue-500/30';
                      const inactiveStyle = tool.isDanger
                        ? 'bg-slate-50 hover:bg-rose-50 active:bg-rose-600 text-slate-700 hover:text-rose-700 active:text-white border-slate-200'
                        : 'bg-slate-50 hover:bg-blue-50 active:bg-blue-600 text-slate-700 hover:text-blue-700 active:text-white border-slate-200';
                      const iconEl =
                        tool.id === 'pan' ? (
                          <Hand className="w-3.5 h-3.5 shrink-0" />
                        ) : tool.id === 'ruler' ? (
                          <Ruler className="w-3.5 h-3.5 shrink-0" />
                        ) : tool.id === 'add_waypoint' ? (
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                        ) : tool.id === 'draw_route' ? (
                          <Route className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Pentagon className="w-3.5 h-3.5 shrink-0" />
                        );

                      return (
                        <button
                          key={tool.id}
                          type="button"
                          tabIndex={isSidebarsVisible ? 0 : -1}
                          data-testid={`right-tool-btn-${tool.id}`}
                          data-tool-id={tool.id}
                          data-active={isActive ? 'true' : 'false'}
                          aria-pressed={isActive}
                          aria-label={tool.fullTitle}
                          title={tool.fullTitle}
                          onClick={() => handleSelectActiveTool(tool.id)}
                          className={`relative z-[1000] w-[38px] h-[38px] rounded-xl border flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                            isActive ? activeStyle : inactiveStyle
                          }`}
                        >
                          {iconEl}
                          <span className="text-[7px] font-mono font-bold leading-none mt-0.5 whitespace-nowrap">
                            {tool.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </>
                )}

                <div className="w-6 h-[1px] bg-slate-200 my-0.5" />

                {/* Gaia GPS-Style Prominent "+" / "X" Toggle Button at Bottom of Right Side Menu */}
                <button
                  type="button"
                  tabIndex={isSidebarsVisible ? 0 : -1}
                  data-testid="right-sidebar-tools-toggle-btn"
                  data-tools-open={isToolsMenuOpen ? 'true' : 'false'}
                  data-has-active-tool={rightToolsMenuState.hasActiveNonPanTool ? 'true' : 'false'}
                  aria-expanded={isToolsMenuOpen}
                  aria-label={
                    isToolsMenuOpen
                      ? 'Tutup Menu Alat Interaksi Peta (X)'
                      : 'Buka Menu Alat Interaksi Peta (+)'
                  }
                  title={
                    isToolsMenuOpen
                      ? 'Tutup Menu Alat Interaksi Peta (Kembali ke Kontrol Peta)'
                      : rightToolsMenuState.hasActiveNonPanTool
                      ? `Buka Menu Alat Interaksi Peta (+) — Alat Aktif: ${activeTool}`
                      : 'Buka Menu Alat Interaksi Peta (+ Geser, Ukur, +WP, Jalur, Area)'
                  }
                  onClick={() => {
                    if (activeTool === 'erase_feature') {
                      handleSelectActiveTool('pan');
                    }
                    setIsToolsMenuOpen((prev) => !prev);
                  }}
                  className={`relative z-[1000] w-[38px] h-[38px] rounded-full border flex items-center justify-center transition-all duration-200 shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    isToolsMenuOpen
                      ? 'bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-white border-slate-700 shadow-slate-900/30'
                      : 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-emerald-500 shadow-emerald-600/30'
                  }`}
                >
                  {isToolsMenuOpen ? (
                    <X className="w-4 h-4 stroke-[2.5]" />
                  ) : (
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  )}

                  {/* Active Tool Indicator Dot when a non-pan tool is active and the tools list is closed */}
                  {rightToolsMenuState.showActiveIndicatorDot && (
                    <span
                      data-testid="right-tools-active-indicator-dot"
                      data-active-tool={activeTool}
                      className={`absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white shadow-xs ${
                        rightToolsMenuState.isDangerToolActive ? 'bg-rose-500' : 'bg-amber-400'
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>

            {/* Dedicated Floating Show / Hide Sidebars Toggle Button (Bottom-Right above Bottom Coordinate Bar, aligned vertically with Right Side Menu) */}
            {!isPrintModeActive && (isTouchOrNative || activeTool !== 'draw_route') && (
              <div
                data-interactive-ui="true"
                style={{ zIndex: 1001 }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className={`absolute ${
                  isTouchOrNative && isCrosshairPlottingTool(activeTool)
                    ? 'bottom-24 right-2 sm:right-4'
                    : resolveToggleSidebarsButtonPositionClass({
                        hasActiveElevationProfile: Boolean(activeElevationProfile),
                        isElevationSheetExpanded,
                      })
                } z-[1001] pointer-events-auto select-none transition-all duration-200`}
              >
                <button
                  type="button"
                  data-testid="toggle-sidebars-btn"
                  data-sidebars-visible={isSidebarsVisible ? 'true' : 'false'}
                  data-clean-map-mode={!isSidebarsVisible ? 'true' : 'false'}
                  aria-pressed={!isSidebarsVisible}
                  aria-label={
                    isSidebarsVisible
                      ? 'Sembunyikan Panel Kontrol & Alat'
                      : 'Tampilkan Panel Kontrol & Alat'
                  }
                  onClick={() => setIsSidebarsVisible((prev) => !prev)}
                  title={
                    isSidebarsVisible
                      ? 'Sembunyikan Panel Kontrol & Alat (Mode Layar Lega)'
                      : 'Tampilkan Semua Menu & Panel Kontrol'
                  }
                  className={`w-10 h-10 rounded-full border shadow-lg flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isSidebarsVisible
                      ? 'bg-white/95 hover:bg-white text-slate-700 border-slate-200/90'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-white border-slate-700 opacity-60 hover:opacity-100 active:opacity-100'
                  }`}
                >
                  {isSidebarsVisible ? (
                    <EyeOff className="w-4 h-4 shrink-0 text-slate-700" />
                  ) : (
                    <Eye className="w-4 h-4 shrink-0 text-sky-300" />
                  )}
                </button>
              </div>
            )}

            {/* Active tool floating banner on canvas (Supports desktop Waypoint, Route Cut/Split/Divide/Erase, Area, Ruler — never opens in pan mode) */}
            {!isPrintModeActive &&
              activeTool !== 'pan' &&
              activeTool !== 'draw_route' &&
              !(isTouchOrNative && isCrosshairPlottingTool(activeTool)) && (
              <div
                data-interactive-ui="true"
                style={{ zIndex: 1000 }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className={`absolute ${
                  !isSidebarsVisible
                    ? 'top-3'
                    : tracklogSession.state === 'RECORDING' || tracklogSession.state === 'PAUSED'
                    ? 'top-44'
                    : 'top-26'
                } sm:top-14 left-1/2 -translate-x-1/2 sm:left-auto sm:right-3 sm:translate-x-0 z-[1000] pointer-events-auto bg-white/95 border border-slate-200 px-3.5 py-2 rounded-2xl shadow-xl flex flex-wrap items-center justify-center gap-2 text-xs max-w-[95vw] sm:max-w-md`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>

                {/* Contextual instructions */}
                <span className="text-slate-800 font-semibold">
                  {activeTool === 'ruler' &&
                    (rulerData && rulerData.distanceMeters > 0
                      ? `Penggaris Ukur: ${formatRulerTooltipLabel(
                          rulerData.distanceMeters,
                          rulerData.azimuthDeg
                        )} (${rulerData.azimuthMils} mils • Back-Az ${rulerData.backAzimuthDeg.toFixed(1)}°)`
                      : 'Penggaris Digital: Klik titik awal (Point A), geser kursor ke target (Point B), klik lagi untuk mengunci')}
                  {activeTool === 'add_waypoint' &&
                    'Mode Add Waypoint: Klik pada peta untuk menaruh titik, atau masukkan koordinat manual'}
                  {activeTool === 'route_cut' &&
                    'Mode CUT Rute: Klik Titik Vertex Awal lalu Titik Vertex Akhir pada rute untuk memotong segmen'}
                  {activeTool === 'route_split' &&
                    'Mode SPLIT Rute: Klik tepat pada garis rute untuk membelah menjadi 2 rute terpisah'}
                  {activeTool === 'route_divide' &&
                    'Mode DIVIDE Rute: Klik pada rute untuk membagi ke stasiun interval sama panjang'}
                  {activeTool === 'draw_area' &&
                    `Gambar Area Poligon: Klik minimal 3 titik sudut di peta (${draftAreaPoints.length} titik)`}
                  {activeTool === 'erase_feature' &&
                    'Mode ERASE: Klik pada Waypoint Kustom, Titik Rute, atau Area untuk menghapus'}
                </span>

                {/* Sub-toolbar for Waypoint */}
                {activeTool === 'add_waypoint' && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenFeatureManager('waypoints');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Tabel Manajemen & Edit Koordinat ({combinedWaypoints.length})</span>
                    </button>
                    {pendingWaypointId && (
                      <button
                        type="button"
                        data-testid="desktop-add-waypoint-photo-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenFeatureManager('waypoints');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs"
                      >
                        <Camera className="w-3 h-3" />
                        <span>Foto WP</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Sub-toolbar for Route / Tracklog (Cut, Split, Divide, Erase) */}
                {(activeTool === 'route_cut' ||
                  activeTool === 'route_split' ||
                  activeTool === 'route_divide') && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-2">
                    {/* 2. ROUTE SLOPE SUMMARY BADGE IN "GAMBAR RUTE/TRACKLOG" POPUP */}
                    {(() => {
                      const activeSavedRoute =
                        selectedRouteId
                          ? routes.find((r) => r.id === selectedRouteId)
                          : routes[0] || null;
                      const isDrawingNow = draftRoutePoints.length >= 2;
                      const activeSummary = isDrawingNow
                        ? draftRouteSlopeSummary
                        : activeSavedRoute?.slopeSummary ?? null;
                      const fallbackDistMeters = isDrawingNow
                        ? calculateRouteMetrics(draftRoutePoints).totalDistanceMeters
                        : activeSavedRoute?.totalDistanceMeters ?? 0;
                      const totalDistMeters =
                        activeSummary?.totalDistanceMeters ?? fallbackDistMeters;
                      const effectiveDist3D =
                        activeSummary?.totalDistance3DMeters ?? totalDistMeters;
                      const liveAscentMeters = isDrawingNow
                        ? routeTopographyAnalysis?.hasElevationData
                          ? routeTopographyAnalysis.elevationGain
                          : 0
                        : 0;
                      const liveNaismith = calculateNaismithTime(
                        effectiveDist3D / 1000,
                        liveAscentMeters,
                        naismithPaceProfile
                      );

                      if (!isDrawingNow && !activeSavedRoute) return null;

                      return (
                        <div
                          data-testid="draw-route-popup-slope-summary"
                          data-has-danger-slope={
                            activeSummary?.hasDangerSlope ? 'true' : 'false'
                          }
                          className="flex flex-wrap items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[10.5px] border border-slate-700 shadow-xs"
                        >
                          <span
                            data-testid="draw-route-popup-total-distance"
                            className="font-bold text-emerald-300"
                          >
                            Jarak:{' '}
                            {formatSurfaceDistance3D(
                              effectiveDist3D,
                              Boolean(activeSummary?.hasElevationData),
                              activeUnits
                            )}
                          </span>
                          <span className="text-slate-500">•</span>
                          <span
                            data-testid="draw-route-popup-naismith-time"
                            title={`Estimasi Waktu (Naismith): ${liveNaismith.breakdownSubtitle}`}
                            className="font-bold text-cyan-300"
                          >
                            Estimasi Waktu: {liveNaismith.formatted}
                          </span>
                          <span className="text-slate-500">•</span>
                          <span
                            data-testid="draw-route-popup-max-slope"
                            className="font-bold text-amber-300"
                          >
                            Maks Lereng:{' '}
                            {activeSummary?.maxSlopeAngleDeg !== null &&
                            activeSummary?.maxSlopeAngleDeg !== undefined
                              ? `${Math.round(activeSummary.maxSlopeAngleDeg)}°`
                              : '-°'}
                          </span>
                          {activeSummary?.hasDangerSlope && (
                            <span
                              data-testid="draw-route-popup-danger-warning"
                              className="px-1.5 py-0.2 rounded bg-red-500/25 border border-red-400/80 text-red-200 font-bold animate-pulse"
                            >
                              ⚠️ Melewati lereng &gt;35°
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 pl-1 border-l border-slate-700 text-[9.5px] text-slate-300">
                            <span
                              className="w-2 h-2 rounded-full bg-[#22c55e] inline-block"
                              title="0°–20° Aman"
                            />
                            <span
                              className="w-2 h-2 rounded-full bg-[#eab308] inline-block"
                              title="21°–35° Waspada"
                            />
                            <span
                              className="w-2 h-2 rounded-full bg-[#ef4444] inline-block"
                              title=">35° Terjal"
                            />
                          </span>
                        </div>
                      );
                    })()}
                    {draftRoutePoints.length > 0 && (
                      <>
                        <button
                          onClick={handleFinishDraftRoute}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Simpan Rute ({draftRoutePoints.length} Titik)</span>
                        </button>
                        <button
                          onClick={() =>
                            setDraftRoutePoints((prev) => prev.slice(0, prev.length - 1))
                          }
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] flex items-center gap-1"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Undo</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setActiveTool('draw_route')}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-slate-100 text-sky-700 hover:bg-sky-50"
                    >
                      <Route className="w-3 h-3" />
                      <span>Draw</span>
                    </button>
                    <button
                      onClick={() => setActiveTool('route_cut')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        activeTool === 'route_cut'
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-100 text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      <Scissors className="w-3 h-3" />
                      <span>Cut</span>
                    </button>
                    <button
                      onClick={() => setActiveTool('route_split')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        activeTool === 'route_split'
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 text-sky-700 hover:bg-sky-50'
                      }`}
                    >
                      <Split className="w-3 h-3" />
                      <span>Split</span>
                    </button>
                    <button
                      onClick={() => setActiveTool('route_divide')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        activeTool === 'route_divide'
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-100 text-violet-700 hover:bg-violet-50'
                      }`}
                    >
                      <GitCommitHorizontal className="w-3 h-3" />
                      <span>Divide</span>
                    </button>
                    <button
                      onClick={() => setActiveTool('erase_feature')}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Erase</span>
                    </button>
                    <button
                      onClick={() => handleOpenFeatureManager('routes')}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-sky-600" />
                      <span>Panel Rute</span>
                    </button>
                  </div>
                )}

                {/* Sub-toolbar for Area Polygon */}
                {activeTool === 'draw_area' && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-2">
                    {draftAreaPoints.length >= 3 && (
                      <button
                        onClick={handleFinishDraftArea}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs"
                      >
                        <Check className="w-3 h-3" />
                        <span>Simpan & Hitung Luas Area ({draftAreaPoints.length} Titik)</span>
                      </button>
                    )}
                    {draftAreaPoints.length > 0 && (
                      <button
                        onClick={() =>
                          setDraftAreaPoints((prev) => prev.slice(0, prev.length - 1))
                        }
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] flex items-center gap-1"
                      >
                        <Undo2 className="w-3 h-3" />
                        <span>Undo Titik</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenFeatureManager('areas')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[11px] flex items-center gap-1"
                    >
                      <Pentagon className="w-3 h-3" />
                      <span>Kalkulator & Manajemen Luas Area</span>
                    </button>
                  </div>
                )}

                {canvasCadToast && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px]">
                    {canvasCadToast}
                  </span>
                )}

                <button
                  type="button"
                  data-testid="canvas-toast-selesai-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'draw_area' && draftAreaPoints.length >= 3) {
                      handleFinishDraftArea();
                    }
                    if (canvasCadToast && canvasCadToast.includes('Lokasi GPS Ditemukan')) {
                      gpsPopupToggleRef.current.onClosePopup();
                      setIsGpsPopupOpen(false);
                    }
                    setActiveTool('pan');
                    setCanvasCadToast(null);
                    setCutSelection(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px]"
                >
                  Tutup
                </button>
              </div>
            )}

            {/* Floating Quick Launcher / Controller: Menu "Belajar" Protractor (Desktop-Only: Web/PWA on PC/Laptop >= 1024px) */}
            {isDesktopLearningAllowed && (
              <div
                data-testid="belajar-launcher-container"
                data-interactive-ui="true"
                style={{ zIndex: 1000 }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className="hidden lg:flex absolute bottom-4 left-4 z-[1000] pointer-events-auto select-none"
                ref={belajarMenuRef}
              >
                <div className="relative">
                  {/* Popover Menu (opens upward) */}
                  {isDesktopLearningAllowed && isBelajarMenuOpen && (
                    <div
                      data-testid="belajar-dropdown-menu"
                      style={{ zIndex: 1010 }}
                      className="hidden lg:flex absolute bottom-full mb-2 left-0 z-[1010] bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl p-2 min-w-[220px] max-w-[280px] flex-col gap-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
                    >
                      <div className="px-2 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <GraduationCap className="w-3.5 h-3.5 text-amber-500" />
                          <span>Menu Belajar</span>
                        </span>
                        {romerState.visible && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold">
                            Aktif
                          </span>
                        )}
                      </div>

                      {/* 1. Protractor Sudut */}
                      <button
                        onClick={() => {
                          handleOpenProtractorLearning('angle');
                          setIsBelajarMenuOpen(false);
                        }}
                        title="Munculkan protractor.png untuk belajar mengukur sudut & azimuth kompas"
                        className={`w-full px-3 py-2 rounded-xl text-left font-bold text-xs flex items-center justify-between transition-all ${
                          romerState.visible && romerState.activeFunction === 'angle'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'hover:bg-amber-50 text-slate-700 dark:text-slate-200 hover:text-amber-700 border border-transparent hover:border-amber-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Compass className="w-4 h-4 shrink-0 text-amber-500" />
                          <span>Protractor Sudut</span>
                        </span>
                        {romerState.visible && romerState.activeFunction === 'angle' && (
                          <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded">Aktif</span>
                        )}
                      </button>

                      {/* 2. Protractor Koordinat */}
                      <button
                        onClick={() => {
                          handleOpenProtractorLearning('utm');
                          setIsBelajarMenuOpen(false);
                        }}
                        title="Munculkan protractor.png untuk belajar menentukan koordinat UTM Romer 1:25.000"
                        className={`w-full px-3 py-2 rounded-xl text-left font-bold text-xs flex items-center justify-between transition-all ${
                          romerState.visible && romerState.activeFunction === 'utm'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'hover:bg-rose-50 text-slate-700 dark:text-slate-200 hover:text-rose-700 border border-transparent hover:border-rose-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Crosshair className="w-4 h-4 shrink-0 text-rose-500" />
                          <span>Protractor Koordinat</span>
                        </span>
                        {romerState.visible && romerState.activeFunction === 'utm' && (
                          <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded">Aktif</span>
                        )}
                      </button>

                      {/* 3. Tampilkan Dual */}
                      <button
                        onClick={() => {
                          handleOpenProtractorLearning('dual');
                          setIsBelajarMenuOpen(false);
                        }}
                        title="Munculkan protractor.png dengan kedua fungsi aktif (Sudut + Koordinat)"
                        className={`w-full px-3 py-2 rounded-xl text-left font-bold text-xs flex items-center justify-between transition-all ${
                          romerState.visible && romerState.activeFunction === 'dual'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'hover:bg-emerald-50 text-slate-700 dark:text-slate-200 hover:text-emerald-700 border border-transparent hover:border-emerald-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Eye className="w-4 h-4 shrink-0 text-emerald-500" />
                          <span>Tampilkan Dual</span>
                        </span>
                        {romerState.visible && romerState.activeFunction === 'dual' && (
                          <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded">Aktif</span>
                        )}
                      </button>

                      {/* Option to hide if visible */}
                      {romerState.visible && (
                        <>
                          <div className="h-px bg-slate-200 dark:bg-slate-800 my-0.5" />
                          <button
                            onClick={() => {
                              setRomerState((prev) => ({ ...prev, visible: false }));
                              setIsBelajarMenuOpen(false);
                            }}
                            title="Sembunyikan protractor.png"
                            className="w-full px-3 py-2 rounded-xl text-left font-semibold text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition-colors"
                          >
                            <EyeOff className="w-4 h-4 shrink-0" />
                            <span>Sembunyikan Protractor</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Main "Belajar" trigger container */}
                  <div className="hidden lg:flex bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-700/80 rounded-2xl shadow-xl p-1.5 items-center gap-1.5 text-xs">
                    <button
                      data-testid="belajar-menu-btn"
                      onClick={() => setIsBelajarMenuOpen((prev) => !prev)}
                      title="Menu Belajar Protractor (Sudut & Koordinat)"
                      className={`hidden lg:flex px-3 py-1.5 rounded-xl font-bold text-[12px] items-center gap-2 transition-all ${
                        isBelajarMenuOpen
                          ? 'bg-amber-500 text-white shadow-xs ring-2 ring-amber-300'
                          : romerState.visible
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                      }`}
                      aria-label="Menu Belajar Protractor"
                      aria-expanded={isBelajarMenuOpen}
                    >
                      <GraduationCap className="w-4 h-4 shrink-0 text-current" />
                      <span>Belajar</span>
                      <ChevronUp
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                          isBelajarMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Quick indicator when protractor is active */}
                    {romerState.visible && (
                      <div className="flex items-center gap-1 pl-0.5">
                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                          {romerState.activeFunction === 'angle'
                            ? 'Sudut'
                            : romerState.activeFunction === 'utm'
                            ? 'Koordinat'
                            : 'Dual'}
                        </span>
                        <button
                          onClick={() => setRomerState((prev) => ({ ...prev, visible: false }))}
                          title="Tutup protractor"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Floating button to toggle sidebar HUD (Disabled on Smartphones) */}
            {isDesktopLearningAllowed && romerState.visible && (
              <button
                onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
                style={{ zIndex: 1000 }}
                className="hidden lg:flex absolute bottom-16 right-4 z-[1000] p-2.5 rounded-xl bg-amber-500 text-white shadow-xl items-center gap-2 text-xs font-bold border border-amber-600 hover:bg-amber-600"
              >
                <span>Panel Romer</span>
                {romerReading && (
                  <span className="font-mono bg-white/20 px-1.5 py-0.5 rounded text-[10px]">
                    {romerReading.eightFigure}
                  </span>
                )}
              </button>
            )}
          </TacticalMapCanvas>
          </MapErrorBoundary>

          {!isPrintModeActive && !isCropPrintModalOpen && (
            <TrailFieldSafetyWarningCard
              isOpen={isTrailSafetyWarningOpen}
              onClose={() => setIsTrailSafetyWarningOpen(false)}
              bottomOffsetClassName={
                isTouchOrNative && isCrosshairPlottingTool(activeTool)
                  ? 'bottom-[116px]'
                  : !selectedSavedRoute &&
                    activeElevationProfile &&
                    (activeElevationProfile.isRouteBuilderMode ||
                      activeElevationProfile.isNavigateToMode)
                  ? isElevationSheetExpanded
                    ? 'bottom-[196px]'
                    : 'bottom-14'
                  : 'bottom-3 sm:bottom-4'
              }
            />
          )}
        </div>

        {/* Desktop Sidebar (Optional Dock, only visible if explicitly toggled) */}
        {isDockedSidebarOpen && (
          <div className="hidden lg:block relative z-[1000] h-full animate-in slide-in-from-right duration-200">
            <SidebarRomerHud
              romerState={romerState}
              setRomerState={setRomerState}
              romerReading={romerReading}
              romerLatLon={romerLatLon}
              protractorAngleData={protractorAngleData}
              rulerData={rulerData}
              onSnapToGrid={handleSnapRomerToGrid}
              onCenterRomer={handleCenterRomer}
              onJumpToWaypoint={handleJumpToWaypoint}
              onJumpToUtm={handleJumpToCoordinates}
              activeTool={activeTool}
              waypoints={combinedWaypoints}
              routes={routes}
              areas={areas}
              onToggleRouteVisibility={(routeId) =>
                setRoutes((prev) =>
                  prev.map((r) => (r.id === routeId ? { ...r, visible: !r.visible } : r))
                )
              }
              onDeleteRoute={(routeId) =>
                setRoutes((prev) => prev.filter((r) => r.id !== routeId))
              }
              onToggleAreaVisibility={(areaId) =>
                setAreas((prev) =>
                  prev.map((a) => (a.id === areaId ? { ...a, visible: !a.visible } : a))
                )
              }
              onDeleteArea={(areaId) =>
                setAreas((prev) => prev.filter((a) => a.id !== areaId))
              }
              mapTitle={activeMapItem?.title || mapTitle || 'Belum Ada Peta'}
              onOpenWaypointManager={() => handleOpenFeatureManager('waypoints')}
              onOpenFeatureManagerTab={(tab) => handleOpenFeatureManager(tab)}
            />
          </div>
        )}

        {/* Mobile Slide-Over Drawer */}
        {isMobileSidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-[1200] bg-black/70 flex justify-end">
            <div className="w-84 max-w-[90vw] h-full bg-slate-900 border-l border-slate-800 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
              <div className="p-2 border-b border-slate-800 flex justify-end">
                <button
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="px-3 py-1 bg-slate-800 text-slate-300 rounded text-xs"
                >
                  Tutup Panel ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarRomerHud
                  romerState={romerState}
                  setRomerState={setRomerState}
                  romerReading={romerReading}
                  romerLatLon={romerLatLon}
                  protractorAngleData={protractorAngleData}
                  rulerData={rulerData}
                  onSnapToGrid={handleSnapRomerToGrid}
                  onCenterRomer={handleCenterRomer}
                  onJumpToWaypoint={(wp) => {
                    handleJumpToWaypoint(wp);
                    setIsMobileSidebarOpen(false);
                  }}
                  onJumpToUtm={(e, n) => {
                    handleJumpToCoordinates(e, n);
                    setIsMobileSidebarOpen(false);
                  }}
                  activeTool={activeTool}
                  waypoints={combinedWaypoints}
                  routes={routes}
                  areas={areas}
                  onToggleRouteVisibility={(routeId) =>
                    setRoutes((prev) =>
                      prev.map((r) => (r.id === routeId ? { ...r, visible: !r.visible } : r))
                    )
                  }
                  onDeleteRoute={(routeId) =>
                    setRoutes((prev) => prev.filter((r) => r.id !== routeId))
                  }
                  onToggleAreaVisibility={(areaId) =>
                    setAreas((prev) =>
                      prev.map((a) => (a.id === areaId ? { ...a, visible: !a.visible } : a))
                    )
                  }
                  onDeleteArea={(areaId) =>
                    setAreas((prev) => prev.filter((a) => a.id !== areaId))
                  }
                  mapTitle={activeMapItem?.title || mapTitle || 'Belum Ada Peta'}
                  onOpenWaypointManager={() => {
                    setIsMobileSidebarOpen(false);
                    handleOpenFeatureManager('waypoints');
                  }}
                  onOpenFeatureManagerTab={(tab) => {
                    setIsMobileSidebarOpen(false);
                    handleOpenFeatureManager(tab);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Permanent Non-Floating Docked Bottom Coordinate Bar Footer (bound to live Red Center Crosshair) */}
      <AvenzaCoordinateBar
        crosshairLat={
          isOnlineOnlyMode
            ? onlineCamera.centerLat
            : centerCrosshairLatLon?.lat ?? onlineCamera.centerLat
        }
        crosshairLng={
          isOnlineOnlyMode
            ? onlineCamera.centerLon
            : centerCrosshairLatLon?.lon ?? onlineCamera.centerLon
        }
        hasActiveElevationProfile={Boolean(activeElevationProfile)}
        isElevationSheetExpanded={isElevationSheetExpanded}
      />

      {/* Bottom Status Bar with Live Coordinates */}
      <StatusBar
        cursorUtm={cursorUtm}
        cursorLatLon={cursorLatLon}
        crosshairLatLon={
          isOnlineOnlyMode
            ? { lat: onlineCamera.centerLat, lon: onlineCamera.centerLon }
            : centerCrosshairLatLon || { lat: onlineCamera.centerLat, lon: onlineCamera.centerLon }
        }
        zoomScale={mapTransform.scale}
        activeTool={activeTool}
        currentDatum={currentDatum}
        onToggleDatum={handleToggleDatum}
        onOpenCoordinateInspector={() => setIsCoordinateInspectorOpen(true)}
        isPrintModeActive={isPrintModeActive}
        printPaperSize={printPaperSize}
        onTogglePrintMode={handleTogglePrintMode}
        onOpenGeoreferencer={() => setIsGeoreferencerOpen(true)}
        romerVisible={romerState.visible}
        onToggleRomer={() => {
          if (!romerState.visible) {
            handleCenterRomer();
          } else {
            setRomerState((prev) => ({ ...prev, visible: false }));
          }
        }}
      />

      {/* Interactive Modals */}
      <TacticalFeatureManagerModal
        isOpen={isFeatureManagerOpen}
        onClose={() => setIsFeatureManagerOpen(false)}
        initialTab={featureManagerTab}
        activeTool={activeTool}
        setActiveTool={handleSelectActiveTool}
        calibration={activeCalibration}
        currentDatum={currentDatum}
        cursorUtm={cursorUtm}
        gpsLocation={
          gpsLocation && Number.isFinite(gpsLocation.latitude) && Number.isFinite(gpsLocation.longitude)
            ? { lat: gpsLocation.latitude, lon: gpsLocation.longitude }
            : null
        }
        pendingWaypointUtm={pendingWaypointUtm}
        pendingWaypointId={pendingWaypointId}
        onClearPendingWaypointUtm={() => {
          setPendingWaypointUtm(null);
          setPendingWaypointId(null);
        }}
        builtinWaypoints={currentMapLandmarks}
        customWaypoints={customWaypoints}
        onAddCustomWaypoint={(wp) => {
          setCustomWaypoints((prev) => {
            const exists = prev.some((item) => item.id === wp.id);
            if (exists) {
              return prev.map((item) => (item.id === wp.id ? { ...item, ...wp } : item));
            }
            return [
              { ...wp, createdAt: wp.createdAt || new Date().toISOString() },
              ...prev,
            ];
          });
          setLayers((prev) => ({ ...prev, showWaypoints: true }));
        }}
        onUpdateCustomWaypoint={(wp) =>
          setCustomWaypoints((prev) => prev.map((item) => (item.id === wp.id ? wp : item)))
        }
        onDeleteCustomWaypoint={(id) => {
          setCustomWaypoints((prev) => prev.filter((item) => item.id !== id));
          void deleteWaypointPhotos(id);
        }}
        onAddLandmark={handleAddLandmark}
        onUpdateLandmark={handleUpdateLandmark}
        onDeleteLandmark={handleDeleteLandmark}
        onResetDefaultLandmarks={handleResetDefaultLandmarks}
        onJumpToWaypoint={handleJumpToWaypoint}
        onNavigateToItem={(target) => {
          const ll = utmToLatLon(
            target.easting,
            target.northing,
            activeCalibration.zone || 49,
            activeCalibration.hemisphere !== 'N',
            currentDatum
          );
          setNavTarget({
            id: target.id,
            name: target.name,
            lat: ll.lat,
            lng: ll.lon,
            utmEasting: target.easting,
            utmNorthing: target.northing,
            elevationMeters: target.elevationMeters ?? null,
            source: 'waypoint',
          });
          handleJumpToCoordinates(target.easting, target.northing);
          setIsFeatureManagerOpen(false);
        }}
        routes={routes}
        selectedRouteId={selectedRouteId}
        onSelectRoute={setSelectedRouteId}
        onAddRoute={(rt) => {
          setRoutes((prev) => [
            { ...rt, createdAt: rt.createdAt || new Date().toISOString() },
            ...prev,
          ]);
          setLayers((prev) => ({ ...prev, showKmlVectors: true, showGpxLayer: true }));
        }}
        onUpdateRoute={(rt) =>
          setRoutes((prev) => prev.map((item) => (item.id === rt.id ? rt : item)))
        }
        onReplaceRouteWithMultiple={(origId, newRoutes) => {
          setRoutes((prev) =>
            prev.flatMap((item) => (item.id === origId ? newRoutes : [item]))
          );
          if (newRoutes[0]) setSelectedRouteId(newRoutes[0].id);
        }}
        onDeleteRoute={(id) => setRoutes((prev) => prev.filter((item) => item.id !== id))}
        onJumpToUtm={handleJumpToCoordinates}
        areas={areas}
        selectedAreaId={selectedAreaId}
        onSelectArea={setSelectedAreaId}
        onAddArea={(ar) => {
          const normalizedArea: TacticalArea = {
            ...ar,
            color: ar.color || '#FFA500',
            fillColor: ar.fillColor || ar.color || '#FFA500',
            fillOpacity:
              typeof ar.fillOpacity === 'number' && ar.fillOpacity > 0 ? ar.fillOpacity : 0.35,
            weight: 1,
            createdAt: ar.createdAt || new Date().toISOString(),
            latLonCoordinates:
              ar.latLonCoordinates && ar.latLonCoordinates.length >= 3
                ? ar.latLonCoordinates
                : normalizePolygonLatLonCoordinates(ar.points, 'latlng'),
          };
          setAreas((prev) => [normalizedArea, ...prev]);
          setLayers((prev) => ({ ...prev, showKmlVectors: true }));
        }}
        onUpdateArea={(ar) =>
          setAreas((prev) => prev.map((item) => (item.id === ar.id ? ar : item)))
        }
        onDeleteArea={(id) => setAreas((prev) => prev.filter((item) => item.id !== id))}
        onCatalogUpdated={(msg) => {
          setAllMaps(getAllMaps());
          if (msg) setCanvasCadToast(msg);
        }}
      />

      <RectifyModal
        isOpen={isGeoreferencerOpen}
        onClose={() => {
          if (pendingRectifyRaster?.imageSrc?.startsWith('blob:')) {
            revokeBlobUrlSafely(pendingRectifyRaster.imageSrc);
          }
          setIsGeoreferencerOpen(false);
          setPendingRectifyRaster(null);
          setEditingRectifyMap(null);
          setAllMaps(getAllMaps());
        }}
        onClearPendingRaster={() => {
          if (pendingRectifyRaster?.imageSrc?.startsWith('blob:')) {
            revokeBlobUrlSafely(pendingRectifyRaster.imageSrc);
          }
          setPendingRectifyRaster(null);
        }}
        editingMap={editingRectifyMap}
        onClearEditingMap={() => setEditingRectifyMap(null)}
        onApplyRectifiedMap={(mapItem) => {
          setAllMaps(getAllMaps());
          handleSelectRasterMap(mapItem);
          setPendingRectifyRaster(null);
          const wasEditing = Boolean(editingRectifyMap && editingRectifyMap.id === mapItem.id);
          setEditingRectifyMap(null);
          setCanvasCadToast(
            wasEditing
              ? `✓ Peta "${mapItem.title}" (ID: ${mapItem.id}) berhasil diperbarui (Re-Rectify 300 DPI) dan disimpan tanpa duplikasi!`
              : `✓ Peta "${mapItem.title}" berhasil di-rectify (300 DPI OffscreenCanvas) dan dimuat ke layar utama!`
          );
        }}
        initialPendingRaster={pendingRectifyRaster}
        currentDatum={currentDatum}
        activeOnlineMap={activeOnlineMap}
        waypoints={combinedWaypoints}
        routes={routes}
        areas={areas}
        kmlFeatures={kmlFeatures}
      />

      <CoordinateInspectorModal
        isOpen={isCoordinateInspectorOpen}
        onClose={() => setIsCoordinateInspectorOpen(false)}
        initialUtm={
          cursorUtm ||
          (romerReading
            ? pixelToUtm(romerState.x, romerState.y, activeCalibration)
            : null)
        }
        currentDatum={currentDatum}
        onJumpToCoordinates={handleJumpToCoordinates}
        onSummonProtractorAtCoordinates={
          isDesktopLearningAllowed ? handleSummonProtractorAtCoordinates : undefined
        }
        waypoints={combinedWaypoints}
      />

      <DeclinationCalculatorModal
        isOpen={isDeclinationCalcOpen}
        onClose={() => setIsDeclinationCalcOpen(false)}
        mapCenterLatLon={{
          lat: isOnlineOnlyMode
            ? onlineCamera.centerLat
            : centerCrosshairLatLon?.lat ?? onlineCamera.centerLat,
          lon: isOnlineOnlyMode
            ? onlineCamera.centerLon
            : centerCrosshairLatLon?.lon ?? onlineCamera.centerLon,
        }}
        gpsLatLon={
          gpsLocation &&
          Number.isFinite(gpsLocation.latitude) &&
          Number.isFinite(gpsLocation.longitude)
            ? { lat: gpsLocation.latitude, lon: gpsLocation.longitude }
            : null
        }
        defaultUtmZone={activeCalibration.zone || 49}
        defaultHemisphere={activeCalibration.hemisphere || 'S'}
        currentDatum={currentDatum}
      />

      <MapManagerModal
        isOpen={isMapManagerOpen}
        onClose={() => {
          setIsMapManagerOpen(false);
          setAllMaps(getAllMaps());
        }}
        activeMapId={activeMapId}
        activeOnlineMap={activeOnlineMap}
        activeRasterMap={activeRasterMap}
        rasterOpacity={rasterOpacity}
        waypoints={combinedWaypoints}
        routes={routes}
        areas={areas}
        kmlFeatures={kmlFeatures}
        layers={layers}
        currentDatum={currentDatum}
        onSelectMap={handleSelectMap}
        onSelectOnlineMap={handleSelectOnlineMap}
        onSelectRasterMap={handleSelectRasterMap}
        onOpenGeoreferencer={(pendingRaster) => {
          setEditingRectifyMap(null);
          if (pendingRaster) {
            setPendingRectifyRaster(pendingRaster);
          }
          setIsMapManagerOpen(false);
          setIsGeoreferencerOpen(true);
        }}
        onEditGeoreferenceMap={handleOpenEditGeoreferenceMap}
        onDeleteMap={handleDeleteMapFromCatalog}
        onClearCacheAndGarbage={handleClearMapCacheAndGarbage}
        isOnline={isOnline}
        onlineCamera={onlineCamera}
        onFlyToBounds={(bounds, zoomHint, provider) => {
          setIsMapLoaded(true);
          if (provider) {
            const matchingOnline =
              allMaps.find((m) => m.onlineTileProvider === provider) ||
              createGlobalOnlineBasemapItem(provider);
            if (matchingOnline) {
              setActiveOnlineMap(matchingOnline);
              setLayers((prev) => ({
                ...prev,
                showOnlineTopoOverlay: true,
                ...(provider === 'rbi_big'
                  ? { showContourOverlay: true }
                  : activeOnlineMap?.onlineTileProvider === 'rbi_big'
                  ? { showContourOverlay: false }
                  : {}),
              }));
            }
          }
          const centerLat = (bounds.north + bounds.south) / 2;
          const centerLon = (bounds.east + bounds.west) / 2;
          if (Number.isFinite(centerLat) && Number.isFinite(centerLon)) {
            flyToOnlineCamera({
              centerLat,
              centerLon,
              zoom: zoomHint || onlineCamera?.zoom || 14,
            });
          }
        }}
        onImportMobileKmlGeoJson={(parsed) => {
          setIsMapLoaded(true);
          if (!activeRasterMap && !activeOnlineMap) {
            const fallbackOnline =
              allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
            setActiveOnlineMap(fallbackOnline);
          }
          setLayers((prev) => ({
            ...prev,
            showWaypoints: true,
            showKmlVectors: true,
            showGpxLayer: true,
          }));
          const { tacticalData } = parsed;
          if (tacticalData) {
            if (tacticalData.kmlFeatures.length > 0) {
              setKmlFeatures((prev) => [...tacticalData.kmlFeatures, ...prev]);
            }
            if (tacticalData.waypoints.length > 0) {
              setCustomWaypoints((prev) => [...tacticalData.waypoints, ...prev]);
              handleJumpToCoordinates(
                tacticalData.waypoints[0].utmEasting,
                tacticalData.waypoints[0].utmNorthing
              );
            }
            if (tacticalData.routes.length > 0) {
              setRoutes((prev) => [...tacticalData.routes, ...prev]);
              // Do NOT auto-select or auto-open Elevation Profile when importing a GPX/KML file
              setSelectedTrackId(null);
            }
            if (tacticalData.areas.length > 0) {
              setAreas((prev) => [...tacticalData.areas, ...prev]);
              // Do NOT auto-select or auto-open Area Bottom Sheet on KML/GPX import
              setSelectedAreaId(null);
              handleJumpToCoordinates(
                tacticalData.areas[0].centroidUtm[0],
                tacticalData.areas[0].centroidUtm[1]
              );
            } else if (
              tacticalData.routes.length > 0 &&
              tacticalData.waypoints.length === 0 &&
              tacticalData.routes[0].points.length > 0
            ) {
              handleJumpToCoordinates(
                tacticalData.routes[0].points[0].easting,
                tacticalData.routes[0].points[0].northing
              );
            }
          }
          setCanvasCadToast(
            `✓ Layer L.geoJSON KML/KMZ "${parsed.fileName}" berhasil dirender (${parsed.geoJson.features.length} fitur GeoJSON).`
          );
        }}
      />

      <OfflineManagerModal
        isOpen={isOfflineManagerOpen}
        onClose={() => setIsOfflineManagerOpen(false)}
        isOnlineOnlyMode={isOnlineOnlyMode}
        onlineCamera={onlineCamera}
        activeOnlineMap={activeOnlineMap}
        activeRasterMap={activeRasterMap}
        activeCalibration={activeCalibration}
        mapTransform={mapTransform}
        onClearCacheAndGarbage={handleClearMapCacheAndGarbage}
        onJumpToOfflineArea={(centerLat, centerLon, zoom) => {
          setIsMapLoaded(true);
          if (!activeOnlineMap) {
            const defaultOnline =
              allMaps.find((m) => m.onlineTileProvider === 'opentopomap') || null;
            if (defaultOnline) {
              setActiveOnlineMap(defaultOnline);
            }
          }
          flyToOnlineCamera({ centerLat, centerLon, zoom });
        }}
        onCatalogUpdated={(msg) => {
          setAllMaps(getAllMaps());
          if (msg) setCanvasCadToast(msg);
        }}
      />

      <MapCropPrintModal
        isOpen={isCropPrintModalOpen}
        onClose={() => setIsCropPrintModalOpen(false)}
        onBackToMap={handleClosePrintStudio}
        activeMap={activeMapItem || createGlobalOnlineBasemapItem('opentopomap')}
        activeOnlineMap={activeOnlineMap}
        activeRasterMap={activeRasterMap}
        rasterOpacity={rasterOpacity}
        printBoxSyncState={printBoxSyncState}
        currentDatum={currentDatum}
        romerCenterUtm={
          romerReading ? pixelToUtm(romerState.x, romerState.y, activeCalibration) : null
        }
        viewportCenterUtm={printBoxSyncState ? printBoxSyncState.centerUtm : cursorUtm}
        mainMapBoundsUtm={printBoxSyncState ? printBoxSyncState.boundsUtm : null}
        onlineCamera={onlineCamera}
        waypoints={combinedWaypoints}
        routes={routes}
        areas={areas}
        kmlFeatures={kmlFeatures}
        isOnline={isOnline}
        layers={layers}
        onUpdateLayers={setLayers}
        onCatalogUpdated={(msg) => {
          setAllMaps(getAllMaps());
          if (msg) setCanvasCadToast(msg);
        }}
      />

      {isDesktopLearningAllowed && (
        <RomerSimulatorModal
          isOpen={isSimulatorOpen}
          onClose={() => setIsSimulatorOpen(false)}
          onSelectPracticeTarget={handleJumpToWaypoint}
        />
      )}

      <PythonDesktopModal
        isOpen={isPythonOpen}
        onClose={() => setIsPythonOpen(false)}
      />

      <FileImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        zone={activeCalibration.zone || 49}
        isSouthernHemisphere={activeCalibration.hemisphere !== 'N'}
        onLoadImageFile={(src, title) => {
          setIsMapLoaded(true);
          if (!activeRasterMap) {
            setActiveRasterMap({
              ...createGlobalOnlineBasemapItem('opentopomap'),
              id: `custom-image-${Date.now()}`,
              isOnlineTopo: false,
              isCustom: true,
              imageSrc: src,
              thumbnailSrc: src,
              title,
            });
          }
          setMapImageSrc(src);
          setMapTitle(title);
        }}
        onLoadKmlFeatures={(features, title, tacticalData) => {
          setIsMapLoaded(true);
          if (!activeRasterMap && !activeOnlineMap) {
            const fallbackOnline =
              allMaps.find((m) => m.isOnlineTopo) || createGlobalOnlineBasemapItem('opentopomap');
            setActiveOnlineMap(fallbackOnline);
            setLayers((prev) => ({ ...prev, showOnlineTopoOverlay: true }));
            setMapImageSrc(fallbackOnline.imageSrc);
          }
          setMapTitle(title);
          setLayers((prev) => ({
            ...prev,
            showWaypoints: true,
            showKmlVectors: true,
            showGpxLayer: true,
          }));
          if (tacticalData) {
            setKmlFeatures([]);
            if (tacticalData.waypoints.length > 0) {
              setCustomWaypoints((prev) => [...tacticalData.waypoints, ...prev]);
              handleJumpToCoordinates(
                tacticalData.waypoints[0].utmEasting,
                tacticalData.waypoints[0].utmNorthing
              );
            }
            if (tacticalData.routes.length > 0) {
              setRoutes((prev) => [...tacticalData.routes, ...prev]);
              // Do NOT auto-select or auto-open Elevation Profile when importing a GPX/KML file
              setSelectedTrackId(null);
            }
            if (tacticalData.areas.length > 0) {
              setAreas((prev) => [...tacticalData.areas, ...prev]);
              // Do NOT auto-select or auto-open Area Bottom Sheet on KML/GPX import
              setSelectedAreaId(null);
              handleJumpToCoordinates(
                tacticalData.areas[0].centroidUtm[0],
                tacticalData.areas[0].centroidUtm[1]
              );
            } else if (
              tacticalData.routes.length > 0 &&
              tacticalData.waypoints.length === 0 &&
              tacticalData.routes[0].points.length > 0
            ) {
              handleJumpToCoordinates(
                tacticalData.routes[0].points[0].easting,
                tacticalData.routes[0].points[0].northing
              );
            }
            setCanvasCadToast(tacticalData.summaryText);
          } else {
            setKmlFeatures(features);
          }
        }}
        onResetToClaket={() => {
          handleSelectMap(createGlobalOnlineBasemapItem('opentopomap'));
        }}
        onSelectMap={handleSelectMap}
        onRouteToRectifyModal={(pending) => {
          setPendingRectifyRaster(pending);
          setIsImportOpen(false);
          setIsGeoreferencerOpen(true);
          setCanvasCadToast(
            `⚠ Peta belum memiliki koordinat spasial: "${pending.fileName}" diarahkan ke Dual-Window Rectify Modal.`
          );
        }}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />

      <ProjectManagerModal
        isOpen={isProjectManagerOpen}
        onClose={() => setIsProjectManagerOpen(false)}
        activeProjectId={activeProjectId}
        activeProjectName={activeProjectName}
        activeOnlineMap={activeOnlineMap}
        activeRasterMap={activeRasterMap}
        rasterOpacity={rasterOpacity}
        currentDatum={currentDatum}
        kmlFeatures={kmlFeatures}
        customWaypoints={customWaypoints}
        routes={routes}
        areas={areas}
        mapLandmarksByMapId={mapLandmarksByMapId}
        customMaps={allMaps.filter((m) => Boolean(m.isCustom && !m.isOnlineTopo))}
        explicitGcpPoints={activeRasterMap?.gcpPoints || []}
        onNewProject={handleNewProject}
        onLoadProject={handleLoadProject}
        onProjectSaved={(saved) => {
          setActiveProjectId(saved.id);
          setActiveProjectName(saved.name);
        }}
      />

      <GpsTelemetryModal
        isOpen={isGpsTelemetryOpen}
        onClose={() => setIsGpsTelemetryOpen(false)}
        gpsLocation={gpsLocation}
        gpsLocationError={gpsLocationError}
        onTriggerLocateMe={handleTriggerLocateMe}
        isLocatingGps={isLocatingGps}
        onSaveLocationAsWaypoint={handleSaveGpsLocationAsWaypoint}
        currentDatum={currentDatum}
      />

      <GpsPreMissionPromptModal
        isOpen={showPreMissionOfflinePrompt}
        onClose={() => setShowPreMissionOfflinePrompt(false)}
        onOpenOfflineManager={() => setIsOfflineManagerOpen(true)}
        onOpenMapManager={() => setIsMapManagerOpen(true)}
        gpsLocation={gpsLocation}
      />

      <StartupDisclaimerModal />
        </>
      )}

      {/* Standalone Lazy-Loaded 3D Terrain Viewer Modal (Zero impact on 2D bundle when closed) */}
      {is3DOpen && (
        <React.Suspense fallback={null}>
          <Map3DModalLazy
            isOpen={is3DOpen}
            onClose={() => setIs3DOpen(false)}
            center={{
              lat: onlineCamera?.centerLat ?? GLOBAL_DEFAULT_VIEW.centerLat,
              lon: onlineCamera?.centerLon ?? GLOBAL_DEFAULT_VIEW.centerLon,
            }}
            zoom={onlineCamera?.zoom ?? 13}
            tracks={routes}
            waypoints={combinedWaypoints}
            areas={areas}
            utmZone={activeCalibration.zone || 49}
            hemisphere={activeCalibration.hemisphere || 'S'}
            datum={currentDatum}
            isOnline={isOnline}
            activeOnlineProvider={activeOnlineMap?.onlineTileProvider || null}
          />
        </React.Suspense>
      )}

      {/* Lightweight Android Hardware Back Exit Confirmation Modal (z-[1200], solid bg-black/60) */}
      {isExitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-exit-confirm-title"
          data-testid="android-exit-confirm-modal"
          onClick={() => setIsExitConfirmOpen(false)}
          className="fixed inset-0 z-[1200] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs sm:max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 text-slate-100 space-y-4"
          >
            <div className="space-y-1.5">
              <h2
                id="android-exit-confirm-title"
                className="text-base font-bold text-white"
              >
                Keluar dari LANDNAV LAB?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Apakah Anda yakin ingin keluar dari aplikasi?
              </p>
              {tracklogSession.state === 'RECORDING' && (
                <p
                  data-testid="android-exit-tracklog-warning"
                  className="text-xs font-semibold text-amber-300 bg-amber-950/60 border border-amber-500/40 rounded-lg px-2.5 py-1.5 mt-2"
                >
                  Perekaman tracklog sedang aktif.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="android-exit-cancel-btn"
                onClick={() => setIsExitConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-600 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="android-exit-confirm-btn"
                onClick={() => {
                  setIsExitConfirmOpen(false);
                  void exitAndroidApp();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Persistent Native Android APK Export Toast (z-[1300], solid background, exact path + Bagikan / Buka button) */}
      {nativeExportToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="native-export-feedback-toast"
          className={`fixed bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-[1300] rounded-2xl border shadow-2xl p-3.5 text-white select-none ${
            nativeExportToast.status === 'error'
              ? 'bg-rose-950 border-rose-500/80'
              : nativeExportToast.status === 'shared_from_cache'
              ? 'bg-amber-950 border-amber-500/80'
              : 'bg-neutral-900 border-emerald-500/80'
          }`}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-extrabold tracking-wide uppercase flex items-center gap-1.5">
                <span
                  className={
                    nativeExportToast.status === 'error'
                      ? 'text-rose-300'
                      : nativeExportToast.status === 'shared_from_cache'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }
                >
                  {nativeExportToast.status === 'error'
                    ? 'Gagal Ekspor File'
                    : nativeExportToast.status === 'shared_from_cache'
                    ? 'Siap Dibagikan (Cache)'
                    : 'File Berhasil Disimpan'}
                </span>
              </div>
              <p
                data-testid="native-export-toast-message"
                className="text-xs text-neutral-100 leading-snug break-words"
              >
                {nativeExportToast.message}
              </p>
            </div>
            <button
              type="button"
              data-testid="native-export-toast-close-btn"
              aria-label="Tutup notifikasi ekspor"
              onClick={() => setNativeExportToast(null)}
              className="px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
          {nativeExportToast.uri && (
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="native-export-toast-share-btn"
                onClick={() =>
                  void shareNativeExportedFile(
                    nativeExportToast.filename,
                    nativeExportToast.uri
                  ).catch((err: unknown) => {
                    const msg = err instanceof Error ? err.message : String(err || 'Error');
                    setNativeExportToast((prev) =>
                      prev
                        ? {
                            ...prev,
                            status: 'error',
                            message: `Gagal membuka menu Bagikan: ${msg}`,
                          }
                        : null
                    );
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold shadow transition-colors cursor-pointer"
              >
                Bagikan / Buka
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

