import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { saveExportFile } from '../utils/exportStorage';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  X,
  Upload,
  Crosshair,
  Globe,
  Check,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  Hand,
  MousePointerClick,
  Plus,
  Layers,
  ShieldCheck,
  FileDown,
  Compass,
  MapPin,
  Route as RouteIcon,
  Pentagon,
} from 'lucide-react';
import {
  GeodeticDatum,
  MapCatalogItem,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  KmlFeature,
} from '../types/map';
import {
  solveAffineTransform,
  utmToLatLon,
  latLonToUtm,
  formatDMS,
  formatDDMMSS,
  parseDDMMSS,
  detectUtmZoneFromLatLon,
  generateWorldFileContent,
  RectifyGcpItem,
  createVisualSyncGcp,
  createManualCoordGcp,
  getNextSequentialGcpLabel,
  evaluateAffineRmseQuality,
  computeMagnifierLoupeSpec,
  extractLocalImagePixelFromOffset,
  buildPane2GcpMarkerStyle,
  pixelToLatLonFromAffine,
  pixelToUtmFromAffine,
  computeLeafletCanvasWarpMatrix,
  buildPiecewiseWarpTriangleMesh,
  drawPiecewiseWarpedImageOnCanvas,
  resolveLineWeight,
  resolveWaypointSizeSpec,
  computeGeoreferencingCancelState,
  hydrateRectifyStudioStateFromMap,
  buildRectifiedMapCatalogItem,
  resolveIntrinsicCanvasDimensions,
  RectifyMobileTabId,
  resolveRectifyMobilePaneVisibility,
  getRectifyMobileTabList,
  isLeafletMapResizeRequired,
  computeRectifyPane2LayoutSpec,
  computePane2TouchPan,
  evaluatePane2CrosshairPointerEvents,
  isPane2MapInvalidateRequired,
} from '../utils/geo';
import {
  renderRectifiedHighResOffscreen,
  autoDetectAndProcessMapUpload,
  resolveDefaultRasterImportDpi,
} from '../utils/geoPdfRenderer';
import { saveCustomMap, getAllMaps, revokeBlobUrlSafely } from '../data/mapCatalog';
import {
  canAddRasterOverlayMap,
  openLicenseSettingsPanel,
} from '../services/licenseService';
import { ProUpgradeModal } from './LicenseModal';

export interface PendingRectifyRasterData {
  fileName: string;
  imageSrc: string;
  originalWidth: number;
  originalHeight: number;
  warningTitle?: string | null;
  warningMessage?: string | null;
}

export interface RectifyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyRectifiedMap: (mapItem: MapCatalogItem) => void;
  currentDatum: GeodeticDatum;
  initialPendingRaster?: PendingRectifyRasterData | null;
  onClearPendingRaster?: () => void;
  editingMap?: MapCatalogItem | null;
  onClearEditingMap?: () => void;
  activeOnlineMap?: MapCatalogItem | null;
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  kmlFeatures?: KmlFeature[];
}

export const RectifyModal: React.FC<RectifyModalProps> = ({
  isOpen,
  onClose,
  onApplyRectifiedMap,
  currentDatum,
  initialPendingRaster,
  onClearPendingRaster,
  editingMap = null,
  onClearEditingMap,
  activeOnlineMap,
  waypoints = [],
  routes = [],
  areas = [],
  kmlFeatures = [],
}) => {
  // 1. Source Raster State
  const [mapTitle, setMapTitle] = useState<string>('Peta Raster Tergeoreferensi (300 DPI)');
  const [imageSrc, setImageSrc] = useState<string>('/assets/aistudio/claket_map.png');
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{ w: number; h: number }>({
    w: 2519,
    h: 3779,
  });
  const [warningAlert, setWarningAlert] = useState<{
    title: string;
    message: string;
  } | null>(null);

  // 2. Geodetic & Mode Configuration
  const [datum, setDatum] = useState<GeodeticDatum>(currentDatum);
  const [utmZone, setUtmZone] = useState<number>(49);
  const [hemisphere, setHemisphere] = useState<'N' | 'S'>('S');
  const [gcpInputMethod, setGcpInputMethod] = useState<'visual_sync' | 'manual'>('visual_sync');
  const [coordDisplaySystem, setCoordDisplaySystem] = useState<'UTM' | 'GEO'>('UTM');

  // Mobile Tabs State ('pane1' = Raster Map, 'pane2' = GCP List/Inputs, 'pane3' = Reference Map)
  const [activeMobileTab, setActiveMobileTab] = useState<RectifyMobileTabId>('pane1');

  // 3. PANE 1 (OVERVIEW MAP) State
  const pane1ContainerRef = useRef<HTMLDivElement | null>(null);
  const pane1CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pane1LeafletMapRef = useRef<L.Map | null>(null);
  const [pane1Size, setPane1Size] = useState<{ w: number; h: number }>({ w: 260, h: 420 });
  const overviewDragRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // 4. PANE 2 (ZOOMED VIEW - GCP ENTRY) Viewport State
  const pane2ContainerRef = useRef<HTMLDivElement | null>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pane2LeafletMapRef = useRef<L.Map | null>(null);
  const touchPinchRef = useRef<{ startDist: number; startScale: number } | null>(null);
  const [leftCanvasSize, setLeftCanvasSize] = useState<{ w: number; h: number }>({ w: 460, h: 420 });
  const [leftScale, setLeftScale] = useState<number>(0.22);
  const [leftPan, setLeftPan] = useState<{ x: number; y: number }>({ x: 30, y: 30 });
  const [leftTool, setLeftTool] = useState<'pick_gcp' | 'pan'>('pick_gcp');
  const [leftHoverPixel, setLeftHoverPixel] = useState<{
    x: number;
    y: number;
    cx: number;
    cy: number;
  } | null>(null);
  const [magnifierEnabled, setMagnifierEnabled] = useState<boolean>(true);
  const [residualToleranceMeters, setResidualToleranceMeters] = useState<number>(25);
  const leftDragRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  // 5. PANE 3 (REFERENCE MAP - LEAFLET MIRROR) State
  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const graticuleLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const spatialDataLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const gcpMarkersLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const warpedOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showWarpedOverlayOnPane3, setShowWarpedOverlayOnPane3] = useState<boolean>(true);
  const [warpedOverlayOpacity, setWarpedOverlayOpacity] = useState<number>(0.68);
  const [leafletViewTick, setLeafletViewTick] = useState<number>(0);

  const [basemapProvider, setBasemapProvider] = useState<
    'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big'
  >(
    activeOnlineMap?.onlineTileProvider === 'esri_world_imagery'
      ? 'esri_world_imagery'
      : activeOnlineMap?.onlineTileProvider === 'terrain_hillshade'
      ? 'terrain_hillshade'
      : activeOnlineMap?.onlineTileProvider === 'rbi_big'
      ? 'rbi_big'
      : 'opentopomap'
  );
  const [refCenterLatLon, setRefCenterLatLon] = useState<{ lat: number; lon: number }>({
    lat: -7.7015,
    lon: 112.5735,
  });
  const [refZoom, setRefZoom] = useState<number>(13);
  const [rightHoverCoord, setRightHoverCoord] = useState<{
    lat: number;
    lon: number;
    easting: number;
    northing: number;
  } | null>(null);

  // 6. GCP State & Coordinate Entry Fields (Strict DDMMSS & UTM)
  const [pendingLeftPixel, setPendingLeftPixel] = useState<{ x: number; y: number } | null>(null);
  const pendingLeftPixelRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    pendingLeftPixelRef.current = pendingLeftPixel;
  }, [pendingLeftPixel]);

  const [pendingGcpId, setPendingGcpId] = useState<string | null>(null);
  const pendingGcpIdRef = useRef<string | null>(null);
  useEffect(() => {
    pendingGcpIdRef.current = pendingGcpId;
  }, [pendingGcpId]);
  const leftDragMovedRef = useRef<boolean>(false);

  const [manualLatInput, setManualLatInput] = useState<string>('07°41\'54.6"S');
  const [manualLonInput, setManualLonInput] = useState<string>('112°34\'24.6"E');
  const [manualEastingInput, setManualEastingInput] = useState<string>('673000');
  const [manualNorthingInput, setManualNorthingInput] = useState<string>('9148000');

  const [gcpList, setGcpList] = useState<RectifyGcpItem[]>([]);
  const [selectedGcpId, setSelectedGcpId] = useState<string | null>(null);
  const [isSaving300Dpi, setIsSaving300Dpi] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [isProLimitModalOpen, setIsProLimitModalOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastLeafletSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  // Initialize when `initialPendingRaster` is passed from Auto-Detect Routing
  useEffect(() => {
    if (!isOpen) return;
    if (initialPendingRaster) {
      setImageSrc(initialPendingRaster.imageSrc);
      const cleanName = initialPendingRaster.fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
      setMapTitle(`Rectify 300 DPI - ${cleanName}`);
      setOriginalDimensions({
        w: initialPendingRaster.originalWidth || 2519,
        h: initialPendingRaster.originalHeight || 3779,
      });
      if (initialPendingRaster.warningTitle || initialPendingRaster.warningMessage) {
        setWarningAlert({
          title: initialPendingRaster.warningTitle || 'Peta belum memiliki koordinat spasial',
          message:
            initialPendingRaster.warningMessage ||
            'Peta belum memiliki koordinat spasial. Silakan ikat minimal 3 titik GCP pada Studio Georeferensi.',
        });
      }
      setGcpList([]);
      setPendingLeftPixel(null);
    }
  }, [isOpen, initialPendingRaster]);

  // Hydrate studio state when `editingMap` is passed ("Edit / Re-Rectify" from Map Catalog)
  useEffect(() => {
    if (!isOpen || !editingMap) return;
    const hydrated = hydrateRectifyStudioStateFromMap(editingMap);
    setImageSrc(hydrated.imageSrc);
    setOriginalDimensions(hydrated.originalDimensions);
    setMapTitle(hydrated.mapTitle);
    setUtmZone(hydrated.utmZone);
    setHemisphere(hydrated.hemisphere);
    setDatum(hydrated.datum);
    setGcpList(hydrated.gcpList);
    setSelectedGcpId(hydrated.gcpList[0]?.id || null);
    setPendingLeftPixel(null);
    setPendingGcpId(null);
    setWarningAlert(null);
    setRefCenterLatLon(hydrated.refCenterLatLon);

    if (hydrated.gcpList[0]) {
      setManualLatInput(formatDDMMSS(hydrated.gcpList[0].lat, true));
      setManualLonInput(formatDDMMSS(hydrated.gcpList[0].lon, false));
      setManualEastingInput(String(Math.round(hydrated.gcpList[0].utmEasting)));
      setManualNorthingInput(String(Math.round(hydrated.gcpList[0].utmNorthing)));
    }

    setStatusToast(
      `✓ Mode Edit / Re-Rectify aktif: Peta "${hydrated.mapTitle}" & ${hydrated.gcpList.length} titik GCP dimuat ulang (ID: ${hydrated.mapId}).`
    );

    if (leafletMapRef.current) {
      if (hydrated.gcpList.length >= 2) {
        const bounds = L.latLngBounds(
          hydrated.gcpList.map((g) => [g.lat, g.lon] as [number, number])
        );
        if (bounds.isValid()) {
          leafletMapRef.current.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
        }
      } else {
        leafletMapRef.current.setView(
          [hydrated.refCenterLatLon.lat, hydrated.refCenterLatLon.lon],
          13
        );
      }
    }
  }, [isOpen, editingMap]);

  // Strict Cancel / Abort Handler: revokes temporary Blob URLs, clears all draft GCP/raster state,
  // and ensures zero partial metadata is committed to the main map catalog state.
  const handleCancelAndAbortRectify = useCallback(() => {
    const cancelResult = computeGeoreferencingCancelState({
      activeCatalogMaps: getAllMaps(),
      stagedImageSources: [imageSrc, initialPendingRaster?.imageSrc],
    });

    for (const blobUrl of cancelResult.blobUrlsToRevoke) {
      revokeBlobUrlSafely(blobUrl);
    }

    setGcpList([]);
    setPendingLeftPixel(null);
    setPendingGcpId(null);
    setSelectedGcpId(null);
    setWarningAlert(null);
    setStatusToast(null);
    setIsSaving300Dpi(false);
    setImageSrc('/assets/aistudio/claket_map.png');
    setMapTitle('Peta Raster Tergeoreferensi (300 DPI)');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    onClearPendingRaster?.();
    onClearEditingMap?.();
    onClose();
  }, [imageSrc, initialPendingRaster, onClearPendingRaster, onClearEditingMap, onClose]);

  // Fit Image inside Pane 2
  const fitPane2ImageToView = useCallback(
    (imgW: number, imgH: number, viewW: number, viewH: number) => {
      const safeW = Math.max(200, viewW - 24);
      const safeH = Math.max(180, viewH - 24);
      const scale = Math.max(0.04, Math.min(1.8, Math.min(safeW / (imgW || 1), safeH / (imgH || 1))));
      setLeftScale(Number(scale.toFixed(4)));
      setLeftPan({
        x: Math.round((viewW - imgW * scale) / 2),
        y: Math.round((viewH - imgH * scale) / 2),
      });
    },
    []
  );

  // Load unscaled native resolution image (NO intermediate compression or downscaling)
  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    const img = new Image();
    if (imageSrc.startsWith('http://') || imageSrc.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const intrinsic = resolveIntrinsicCanvasDimensions(img, 2519, 3779);
      const natW = intrinsic.width;
      const natH = intrinsic.height;

      setLoadedImage(img);
      setOriginalDimensions({ w: natW, h: natH });
      stageCanvasRef.current = null;

      const c = pane2ContainerRef.current;
      fitPane2ImageToView(
        natW,
        natH,
        c ? c.clientWidth || leftCanvasSize.w : leftCanvasSize.w,
        c ? c.clientHeight || leftCanvasSize.h : leftCanvasSize.h
      );
    };
    img.src = imageSrc;
  }, [isOpen, imageSrc, fitPane2ImageToView]);

  // Leaflet resize invalidation for mobile tab switching and responsive container updates
  const triggerLeafletInvalidateSize = useCallback(() => {
    // 1. Pane 2 Map Instance (GCP Entry / Zoomed View)
    if (pane2LeafletMapRef.current) {
      try {
        pane2LeafletMapRef.current.invalidateSize({ debounceMoveend: false });
      } catch (_) {}
    }
    // 2. Pane 3 Reference Map
    if (leafletMapRef.current) {
      try {
        leafletMapRef.current.invalidateSize({ debounceMoveend: false });
      } catch (_) {}
    }
    // 3. Pane 1 Map (if Leaflet instance attached)
    if (pane1LeafletMapRef.current) {
      try {
        pane1LeafletMapRef.current.invalidateSize({ debounceMoveend: false });
      } catch (_) {}
    }
    // 4. Any active Leaflet containers in modal (including Pane 2 container)
    if (pane2ContainerRef.current) {
      const p2Map =
        (pane2ContainerRef.current as unknown as { _leaflet_map?: L.Map })._leaflet_map ||
        (pane2ContainerRef.current.querySelector('.leaflet-container') as unknown as { _leaflet_map?: L.Map })?._leaflet_map;
      if (p2Map && typeof p2Map.invalidateSize === 'function') {
        try {
          p2Map.invalidateSize({ debounceMoveend: false });
        } catch (_) {}
      }
    }
    if (typeof document !== 'undefined') {
      const containers = document.querySelectorAll('.leaflet-container');
      containers.forEach((el) => {
        const map = (el as unknown as { _leaflet_map?: L.Map })._leaflet_map;
        if (map && typeof map.invalidateSize === 'function') {
          try {
            map.invalidateSize();
          } catch (_) {}
        }
      });
    }
  }, []);

  const handleSwitchMobileTab = useCallback(
    (tab: RectifyMobileTabId) => {
      setActiveMobileTab(tab);
      // Immediately trigger map.invalidateSize() on Pane 2 map instance & other maps
      triggerLeafletInvalidateSize();
      requestAnimationFrame(() => {
        triggerLeafletInvalidateSize();
        if (tab === 'pane2' && pane2ContainerRef.current) {
          const r2 = pane2ContainerRef.current.getBoundingClientRect();
          const nw = Math.round(r2.width);
          const nh = Math.round(r2.height);
          if (nw > 0 && nh > 0) {
            setLeftCanvasSize({ w: nw, h: nh });
          }
        }
      });
      setTimeout(triggerLeafletInvalidateSize, 50);
      setTimeout(triggerLeafletInvalidateSize, 150);
      setTimeout(triggerLeafletInvalidateSize, 300);
    },
    [triggerLeafletInvalidateSize]
  );

  // Invalidate Leaflet maps whenever activeMobileTab changes
  useEffect(() => {
    if (!isOpen) return;
    triggerLeafletInvalidateSize();
    const rafId = requestAnimationFrame(triggerLeafletInvalidateSize);
    const t1 = setTimeout(triggerLeafletInvalidateSize, 50);
    const t2 = setTimeout(triggerLeafletInvalidateSize, 150);
    const t3 = setTimeout(triggerLeafletInvalidateSize, 300);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isOpen, activeMobileTab, triggerLeafletInvalidateSize]);

  // ResizeObserver for Pane 1, Pane 2, and Pane 3 containers
  useEffect(() => {
    if (!isOpen) return;
    const updateSizes = () => {
      if (pane1ContainerRef.current) {
        const r1 = pane1ContainerRef.current.getBoundingClientRect();
        const nw = Math.round(r1.width);
        const nh = Math.round(r1.height);
        if (nw > 0 && nh > 0) {
          setPane1Size((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
        }
      }
      if (pane2ContainerRef.current) {
        const r2 = pane2ContainerRef.current.getBoundingClientRect();
        const nw = Math.round(r2.width);
        const nh = Math.round(r2.height);
        if (nw > 0 && nh > 0) {
          setLeftCanvasSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
        }
      }
      if (leafletContainerRef.current && leafletMapRef.current) {
        const r3 = leafletContainerRef.current.getBoundingClientRect();
        const nw3 = Math.round(r3.width);
        const nh3 = Math.round(r3.height);
        if (
          nw3 > 0 &&
          nh3 > 0 &&
          (lastLeafletSizeRef.current.w !== nw3 || lastLeafletSizeRef.current.h !== nh3)
        ) {
          lastLeafletSizeRef.current = { w: nw3, h: nh3 };
          leafletMapRef.current.invalidateSize();
        }
      }
    };
    updateSizes();
    const obs = new ResizeObserver(updateSizes);
    if (pane1ContainerRef.current) obs.observe(pane1ContainerRef.current);
    if (pane2ContainerRef.current) obs.observe(pane2ContainerRef.current);
    if (leafletContainerRef.current) obs.observe(leafletContainerRef.current);
    window.addEventListener('resize', updateSizes);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateSizes);
    };
  }, [isOpen, activeMobileTab]);

  // Affine Transformation Model Calculation
  const activeGcps = useMemo(() => gcpList.filter((g) => g.active), [gcpList]);

  const affineModel = useMemo(() => {
    if (activeGcps.length < 1) return null;
    return solveAffineTransform(activeGcps, 314.82, {
      utmZone,
      isSouthernHemisphere: hemisphere === 'S',
      datum,
    });
  }, [activeGcps, utmZone, hemisphere, datum]);

  const rmseEval = useMemo(() => {
    return evaluateAffineRmseQuality(affineModel, activeGcps.length, residualToleranceMeters);
  }, [affineModel, activeGcps.length, residualToleranceMeters]);

  const gcpListWithResiduals = useMemo(() => {
    let activeIdx = 0;
    return gcpList.map((gcp) => {
      if (!gcp.active || !affineModel || activeGcps.length < 3) {
        return {
          ...gcp,
          residualPixels: null,
          residualMeters: null,
          formattedErrorPxM: '—',
          overTolerance: false,
        };
      }
      const curIdx = activeIdx++;
      const pxErr = rmseEval.residualsPixels[curIdx] ?? 0;
      const mErr = rmseEval.residualsMeters[curIdx] ?? 0;
      const formatted = rmseEval.formattedErrorsPxAndM[curIdx] || `${pxErr.toFixed(1)} px / ${mErr.toFixed(1)} m`;
      const overTol = rmseEval.overToleranceFlags[curIdx] ?? false;
      return {
        ...gcp,
        residualPixels: pxErr,
        residualMeters: mErr,
        formattedErrorPxM: formatted,
        overTolerance: overTol,
      };
    });
  }, [gcpList, affineModel, activeGcps.length, rmseEval]);

  // Magnifier Loupe 3x Specification for Pane 2
  const magnifierLoupeSpec = useMemo(() => {
    if (!magnifierEnabled || !leftHoverPixel || leftTool === 'pan') return null;
    return computeMagnifierLoupeSpec({
      cursorCanvasX: leftHoverPixel.cx,
      cursorCanvasY: leftHoverPixel.cy,
      cursorPixelX: leftHoverPixel.x,
      cursorPixelY: leftHoverPixel.y,
      viewportW: leftCanvasSize.w,
      viewportH: leftCanvasSize.h,
      leftScale,
      zoomFactor: 3,
      loupeSizePx: 140,
    });
  }, [magnifierEnabled, leftHoverPixel, leftTool, leftCanvasSize, leftScale]);

  // ---------------------------------------------------------------------------
  // PANE 1 (OVERVIEW MAP): Letterbox scaling & Draggable Extent Bounding Box
  // ---------------------------------------------------------------------------
  const overviewScale = useMemo(() => {
    const pad = 16;
    const availW = Math.max(50, pane1Size.w - pad);
    const availH = Math.max(50, pane1Size.h - pad);
    return Math.min(availW / (originalDimensions.w || 1), availH / (originalDimensions.h || 1));
  }, [pane1Size, originalDimensions]);

  const overviewOffset = useMemo(() => {
    const renderedW = originalDimensions.w * overviewScale;
    const renderedH = originalDimensions.h * overviewScale;
    return {
      x: Math.round((pane1Size.w - renderedW) / 2),
      y: Math.round((pane1Size.h - renderedH) / 2),
      renderedW,
      renderedH,
    };
  }, [pane1Size, originalDimensions, overviewScale]);

  // Compute Pane 2 Viewport Extent Bounding Box projected on Pane 1
  const extentBoxOnOverview = useMemo(() => {
    if (leftScale <= 0 || overviewScale <= 0) {
      return { x: 0, y: 0, w: 20, h: 20 };
    }
    // Visible image pixels inside Pane 2
    const imgX0 = Math.max(0, -leftPan.x / leftScale);
    const imgY0 = Math.max(0, -leftPan.y / leftScale);
    const imgX1 = Math.min(originalDimensions.w, (leftCanvasSize.w - leftPan.x) / leftScale);
    const imgY1 = Math.min(originalDimensions.h, (leftCanvasSize.h - leftPan.y) / leftScale);

    const boxX = overviewOffset.x + imgX0 * overviewScale;
    const boxY = overviewOffset.y + imgY0 * overviewScale;
    const boxW = Math.max(14, (imgX1 - imgX0) * overviewScale);
    const boxH = Math.max(14, (imgY1 - imgY0) * overviewScale);

    return { x: boxX, y: boxY, w: boxW, h: boxH };
  }, [leftScale, leftPan, leftCanvasSize, overviewOffset, overviewScale, originalDimensions]);

  // Render Pane 1 Overview Canvas
  useEffect(() => {
    if (!isOpen) return;
    const canvas = pane1CanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(pane1Size.w * dpr);
    canvas.height = Math.round(pane1Size.h * dpr);
    ctx.save();
    ctx.scale(dpr, dpr);

    // Dark slate canvas background
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, pane1Size.w, pane1Size.h);

    if (loadedImage) {
      ctx.save();
      ctx.translate(overviewOffset.x, overviewOffset.y);
      ctx.scale(overviewScale, overviewScale);
      ctx.drawImage(loadedImage, 0, 0, originalDimensions.w, originalDimensions.h);

      // Sheet boundary
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.5 / overviewScale;
      ctx.strokeRect(0, 0, originalDimensions.w, originalDimensions.h);
      ctx.restore();
    }

    // Render placed GCP indicator dots on overview
    gcpListWithResiduals.forEach((gcp) => {
      const gx = overviewOffset.x + gcp.pixelX * overviewScale;
      const gy = overviewOffset.y + gcp.pixelY * overviewScale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = gcp.active ? '#ef4444' : '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });

    ctx.restore();
  }, [isOpen, pane1Size, overviewOffset, overviewScale, loadedImage, originalDimensions, gcpListWithResiduals]);

  // Pane 1 Click & Drag Bounding Box to instantly update Pane 2 Viewport
  const handleOverviewMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!loadedImage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    overviewDragRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: leftPan.x,
      startPanY: leftPan.y,
    };

    // If clicking directly on Pane 1 canvas, center Pane 2 on that clicked spot
    const imgX = (clickX - overviewOffset.x) / overviewScale;
    const imgY = (clickY - overviewOffset.y) / overviewScale;
    const clampedX = Math.max(0, Math.min(originalDimensions.w, imgX));
    const clampedY = Math.max(0, Math.min(originalDimensions.h, imgY));

    const newPanX = leftCanvasSize.w / 2 - clampedX * leftScale;
    const newPanY = leftCanvasSize.h / 2 - clampedY * leftScale;
    setLeftPan({ x: Math.round(newPanX), y: Math.round(newPanY) });
  };

  const handleOverviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!overviewDragRef.current?.isDragging) return;
    const dx = e.clientX - overviewDragRef.current.startX;
    const dy = e.clientY - overviewDragRef.current.startY;

    // Convert screen drag delta to image pixels
    const deltaImgX = dx / overviewScale;
    const deltaImgY = dy / overviewScale;

    // Shift Pane 2 Pan
    const nextPanX = overviewDragRef.current.startPanX - deltaImgX * leftScale;
    const nextPanY = overviewDragRef.current.startPanY - deltaImgY * leftScale;
    setLeftPan({ x: Math.round(nextPanX), y: Math.round(nextPanY) });
  };

  const handleOverviewMouseUp = () => {
    overviewDragRef.current = null;
  };

  // ---------------------------------------------------------------------------
  // PANE 2 (ZOOMED VIEW - GCP ENTRY): Full Native Resolution & 1:1 High-Res Loupe
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!isOpen) return;
    const canvas = leftCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = Math.max(1, originalDimensions.w);
    const h = Math.max(1, originalDimensions.h);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    ctx.save();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    if (loadedImage) {
      // Strictly render from unscaled native loadedImage at 1:1 pixel resolution without compression
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(loadedImage, 0, 0, w, h);
    }

    ctx.restore();
  }, [isOpen, loadedImage, originalDimensions]);

  // High-Resolution Loupe (1:1 Native Pixel Crop from unscaled loadedImage)
  useEffect(() => {
    if (!isOpen || !magnifierLoupeSpec || !loadedImage) return;
    const lCanvas = loupeCanvasRef.current;
    if (!lCanvas) return;

    const cropW = Math.max(1, magnifierLoupeSpec.nativeCropW);
    const cropH = Math.max(1, magnifierLoupeSpec.nativeCropH);
    if (lCanvas.width !== cropW) lCanvas.width = cropW;
    if (lCanvas.height !== cropH) lCanvas.height = cropH;

    const lCtx = lCanvas.getContext('2d');
    if (!lCtx) return;

    lCtx.save();
    lCtx.imageSmoothingEnabled = false;
    lCtx.fillStyle = '#020617';
    lCtx.fillRect(0, 0, cropW, cropH);

    // Extract 1:1 native pixel region directly from original unscaled loadedImage
    lCtx.drawImage(
      loadedImage,
      magnifierLoupeSpec.nativeCropX,
      magnifierLoupeSpec.nativeCropY,
      cropW,
      cropH,
      0,
      0,
      cropW,
      cropH
    );
    lCtx.restore();
  }, [isOpen, magnifierLoupeSpec, loadedImage]);

  // Pane 2 Pixel Coordinate Extraction Helper from client (X, Y)
  const getPane2PixelFromCoords = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = leftCanvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const fallbackOffsetX =
        (clientX - rect.left) * (originalDimensions.w / rect.width);
      const fallbackOffsetY =
        (clientY - rect.top) * (originalDimensions.h / rect.height);
      const local = extractLocalImagePixelFromOffset({
        offsetX: fallbackOffsetX,
        offsetY: fallbackOffsetY,
        imageWidth: originalDimensions.w,
        imageHeight: originalDimensions.h,
      });

      const viewportRect = pane2ContainerRef.current?.getBoundingClientRect();
      const cx = viewportRect ? clientX - viewportRect.left : leftPan.x + local.pixelX * leftScale;
      const cy = viewportRect ? clientY - viewportRect.top : leftPan.y + local.pixelY * leftScale;

      return {
        cx,
        cy,
        px: local.pixelX,
        py: local.pixelY,
      };
    },
    [originalDimensions.w, originalDimensions.h, leftPan.x, leftPan.y, leftScale]
  );

  // Pane 2 Mouse Interactions: Capturing Exact Local Pixel (X, Y) via e.nativeEvent.offsetX / offsetY
  const getPane2PixelFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rawOffsetX = e.nativeEvent?.offsetX;
    const rawOffsetY = e.nativeEvent?.offsetY;
    const hasValidOffset =
      typeof rawOffsetX === 'number' &&
      typeof rawOffsetY === 'number' &&
      Number.isFinite(rawOffsetX) &&
      Number.isFinite(rawOffsetY) &&
      (rawOffsetX !== 0 || rawOffsetY !== 0 || (e.clientX === 0 && e.clientY === 0));

    if (hasValidOffset) {
      const local = extractLocalImagePixelFromOffset({
        offsetX: rawOffsetX,
        offsetY: rawOffsetY,
        imageWidth: originalDimensions.w,
        imageHeight: originalDimensions.h,
      });
      const viewportRect = pane2ContainerRef.current?.getBoundingClientRect();
      const cx = viewportRect ? e.clientX - viewportRect.left : leftPan.x + local.pixelX * leftScale;
      const cy = viewportRect ? e.clientY - viewportRect.top : leftPan.y + local.pixelY * leftScale;
      return { cx, cy, px: local.pixelX, py: local.pixelY };
    }

    return getPane2PixelFromCoords(e.clientX, e.clientY);
  };

  // Commit GCP Placement at specified pixel coordinates
  const commitGcpAtPixel = useCallback(
    (px: number, py: number) => {
      let initLat = -7.6985;
      let initLon = 112.5665;
      let initEasting = 673000;
      let initNorthing = 9148000;

      let resolvedManual = false;
      if (gcpInputMethod === 'manual') {
        if (coordDisplaySystem === 'GEO') {
          const pLat = parseDDMMSS(manualLatInput, true);
          const pLon = parseDDMMSS(manualLonInput, false);
          if (pLat !== null && pLon !== null) {
            initLat = Number(pLat.toFixed(7));
            initLon = Number(pLon.toFixed(7));
            const zInfo = detectUtmZoneFromLatLon(initLat, initLon);
            const [eVal, nVal] = latLonToUtm(initLat, initLon, zInfo.zone, zInfo.hemisphere === 'S', datum);
            initEasting = Number(eVal.toFixed(3));
            initNorthing = Number(nVal.toFixed(3));
            resolvedManual = true;
          }
        } else {
          const eVal = parseFloat(manualEastingInput);
          const nVal = parseFloat(manualNorthingInput);
          if (!isNaN(eVal) && !isNaN(nVal) && eVal > 0 && nVal > 0) {
            initEasting = Number(eVal.toFixed(3));
            initNorthing = Number(nVal.toFixed(3));
            const geo = utmToLatLon(initEasting, initNorthing, utmZone, hemisphere === 'S', datum);
            initLat = Number(geo.lat.toFixed(7));
            initLon = Number(geo.lon.toFixed(7));
            resolvedManual = true;
          }
        }
      }

      if (!resolvedManual && affineModel) {
        const estLL = pixelToLatLonFromAffine(
          px,
          py,
          affineModel,
          utmZone,
          hemisphere === 'S',
          datum
        );
        const [estE, estN] = pixelToUtmFromAffine(px, py, affineModel);
        initLat = Number(estLL.lat.toFixed(7));
        initLon = Number(estLL.lon.toFixed(7));
        initEasting = Number(estE.toFixed(3));
        initNorthing = Number(estN.toFixed(3));
      } else if (!resolvedManual && coordDisplaySystem === 'GEO') {
        const pLat = parseDDMMSS(manualLatInput, true);
        const pLon = parseDDMMSS(manualLonInput, false);
        if (pLat !== null && pLon !== null) {
          initLat = Number(pLat.toFixed(7));
          initLon = Number(pLon.toFixed(7));
          const zInfo = detectUtmZoneFromLatLon(initLat, initLon);
          const [eVal, nVal] = latLonToUtm(initLat, initLon, zInfo.zone, zInfo.hemisphere === 'S', datum);
          initEasting = Number(eVal.toFixed(3));
          initNorthing = Number(nVal.toFixed(3));
        }
      } else if (!resolvedManual) {
        const eVal = parseFloat(manualEastingInput);
        const nVal = parseFloat(manualNorthingInput);
        if (!isNaN(eVal) && !isNaN(nVal) && eVal > 0 && nVal > 0) {
          initEasting = Number(eVal.toFixed(3));
          initNorthing = Number(nVal.toFixed(3));
          const geo = utmToLatLon(initEasting, initNorthing, utmZone, hemisphere === 'S', datum);
          initLat = Number(geo.lat.toFixed(7));
          initLon = Number(geo.lon.toFixed(7));
        }
      }

      const newId = `gcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      pendingGcpIdRef.current = newId;
      setPendingGcpId(newId);
      pendingLeftPixelRef.current = { x: px, y: py };
      setPendingLeftPixel({ x: px, y: py });
      setSelectedGcpId(newId);

      setGcpList((prev) => {
        const nextLabel = getNextSequentialGcpLabel(prev);
        const newGcp: RectifyGcpItem = {
          id: newId,
          label: nextLabel,
          pixelX: px,
          pixelY: py,
          lat: initLat,
          lon: initLon,
          utmEasting: initEasting,
          utmNorthing: initNorthing,
          utmZone,
          hemisphere,
          active: true,
          inputMethod: gcpInputMethod,
        };
        setStatusToast(
          `✓ GCP ${nextLabel} ditempatkan di Pane 2: Pixel (X = ${px}, Y = ${py}). Klik lokasi pasangan di Pane 3 atau klik Simpan GCP.`
        );
        return [...prev, newGcp];
      });
    },
    [
      gcpInputMethod,
      coordDisplaySystem,
      manualLatInput,
      manualLonInput,
      manualEastingInput,
      manualNorthingInput,
      affineModel,
      utmZone,
      hemisphere,
      datum,
    ]
  );

  const handlePane2MouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    leftDragMovedRef.current = false;
    leftDragRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: leftPan.x,
      startPanY: leftPan.y,
      moved: false,
    };
  };

  const handlePane2MouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getPane2PixelFromEvent(e);
    if (pos) {
      setLeftHoverPixel({ x: pos.px, y: pos.py, cx: pos.cx, cy: pos.cy });
    }
    if (leftDragRef.current?.isDragging) {
      const dx = e.clientX - leftDragRef.current.startX;
      const dy = e.clientY - leftDragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        leftDragRef.current.moved = true;
        leftDragMovedRef.current = true;
      }
      if (leftTool === 'pan' || e.buttons === 4 || e.shiftKey) {
        setLeftPan({
          x: Math.round(leftDragRef.current.startPanX + dx),
          y: Math.round(leftDragRef.current.startPanY + dy),
        });
      }
    }
  };

  const handlePane2MouseUp = () => {
    leftDragRef.current = null;
  };

  const handlePane2Click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (leftDragMovedRef.current || leftTool === 'pan') {
      leftDragMovedRef.current = false;
      return;
    }

    // Capture exact local click position using e.nativeEvent.offsetX and offsetY relative to the image element
    const pos = getPane2PixelFromEvent(e);
    if (!pos) return;
    commitGcpAtPixel(pos.px, pos.py);
  };

  // Mobile Touch Gestures for Pane 2: Panning & GCP Placement without Parent Scroll Hijacking
  const handlePane2TouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        leftDragMovedRef.current = false;
        leftDragRef.current = {
          isDragging: true,
          startX: touch.clientX,
          startY: touch.clientY,
          startPanX: leftPan.x,
          startPanY: leftPan.y,
          moved: false,
        };
        const pos = getPane2PixelFromCoords(touch.clientX, touch.clientY);
        if (pos) {
          setLeftHoverPixel({ x: pos.px, y: pos.py, cx: pos.cx, cy: pos.cy });
        }
      } else if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        touchPinchRef.current = {
          startDist: dist,
          startScale: leftScale,
        };
      }
    },
    [leftPan.x, leftPan.y, leftScale, getPane2PixelFromCoords]
  );

  const handlePane2TouchMove = useCallback(
    (e: React.TouchEvent) => {
      // PREVENT SCROLL HIJACKING: strictly prevent parent overflow-y-auto scrolling while touching map
      if (e.cancelable) {
        e.preventDefault();
      }

      if (e.touches.length === 1 && leftDragRef.current?.isDragging) {
        const touch = e.touches[0];
        const panSpec = computePane2TouchPan({
          startX: leftDragRef.current.startX,
          startY: leftDragRef.current.startY,
          currentX: touch.clientX,
          currentY: touch.clientY,
          startPanX: leftDragRef.current.startPanX,
          startPanY: leftDragRef.current.startPanY,
          dragThresholdPx: 4,
        });

        if (panSpec.isPanEvent) {
          leftDragRef.current.moved = true;
          leftDragMovedRef.current = true;
          setLeftPan({ x: panSpec.newPanX, y: panSpec.newPanY });
        }

        const pos = getPane2PixelFromCoords(touch.clientX, touch.clientY);
        if (pos) {
          setLeftHoverPixel({ x: pos.px, y: pos.py, cx: pos.cx, cy: pos.cy });
        }
      } else if (e.touches.length === 2 && touchPinchRef.current && touchPinchRef.current.startDist > 0) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const ratio = dist / touchPinchRef.current.startDist;
        const newScale = Math.max(0.02, Math.min(5, Number((touchPinchRef.current.startScale * ratio).toFixed(4))));
        setLeftScale(newScale);
      }
    },
    [getPane2PixelFromCoords]
  );

  const handlePane2TouchEnd = useCallback(
    (e: React.TouchEvent) => {
      touchPinchRef.current = null;
      const wasMoved = leftDragMovedRef.current || (leftDragRef.current && leftDragRef.current.moved);
      const dragInfo = leftDragRef.current;
      leftDragRef.current = null;

      // Clean tap without significant pan movement commits GCP point if in pick_gcp mode
      if (!wasMoved && dragInfo && e.changedTouches.length === 1 && leftTool === 'pick_gcp') {
        const touch = e.changedTouches[0];
        const pos = getPane2PixelFromCoords(touch.clientX, touch.clientY);
        if (pos) {
          commitGcpAtPixel(pos.px, pos.py);
        }
      }
      leftDragMovedRef.current = false;
    },
    [leftTool, getPane2PixelFromCoords, commitGcpAtPixel]
  );

  const handlePane2TouchCancel = useCallback(() => {
    leftDragRef.current = null;
    leftDragMovedRef.current = false;
    touchPinchRef.current = null;
  }, []);

  // ---------------------------------------------------------------------------
  // PANE 3 (REFERENCE MAP): Leaflet Canvas Mirror & Dynamic Graticule Layer
  // ---------------------------------------------------------------------------
  // Initialize Leaflet Map Instance once
  useEffect(() => {
    if (!isOpen || !leafletContainerRef.current) return;
    if (leafletMapRef.current) return;

    const map = L.map(leafletContainerRef.current, {
      preferCanvas: true,
      center: [refCenterLatLon.lat, refCenterLatLon.lon],
      zoom: refZoom,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const tileUrl =
      basemapProvider === 'esri_world_imagery'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : basemapProvider === 'terrain_hillshade'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'
        : basemapProvider === 'rbi_big'
        ? 'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/{z}/{y}/{x}'
        : 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(tileUrl, {
      maxZoom: 18,
      maxNativeZoom: basemapProvider === 'rbi_big' ? 16 : basemapProvider === 'opentopomap' ? 17 : 18,
      subdomains: basemapProvider === 'opentopomap' ? ['a', 'b', 'c'] : [],
      referrerPolicy: 'no-referrer',
    }).addTo(map);

    if (basemapProvider === 'rbi_big') {
      tiles.on('tileerror', (e: any) => {
        const tileEl = e?.tile;
        if (
          tileEl &&
          !tileEl._didFallback &&
          typeof tileEl.src === 'string' &&
          tileEl.src.includes('rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev')
        ) {
          tileEl._didFallback = true;
          tileEl.src = tileEl.src.replace(
            'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi',
            'https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile'
          );
        }
      });
    }

    tileLayerRef.current = tiles;

    graticuleLayerGroupRef.current = L.layerGroup().addTo(map);
    spatialDataLayerGroupRef.current = L.layerGroup().addTo(map);
    gcpMarkersLayerGroupRef.current = L.layerGroup().addTo(map);

    leafletMapRef.current = map;

    // Events
    map.on('move zoom viewreset', () => {
      setLeafletViewTick((t) => t + 1);
    });

    map.on('moveend zoomend', () => {
      const c = map.getCenter();
      const nextLat = Number(c.lat.toFixed(6));
      const nextLon = Number(c.lng.toFixed(6));
      const nextZoom = map.getZoom();
      setRefCenterLatLon((prev) =>
        prev.lat === nextLat && prev.lon === nextLon ? prev : { lat: nextLat, lon: nextLon }
      );
      setRefZoom((prev) => (prev === nextZoom ? prev : nextZoom));
      setLeafletViewTick((t) => t + 1);
    });

    map.on('mousemove', (e) => {
      const lat = e.latlng.lat;
      const lon = e.latlng.lng;
      const zInfo = detectUtmZoneFromLatLon(lat, lon);
      const [easting, northing] = latLonToUtm(lat, lon, zInfo.zone, zInfo.hemisphere === 'S', datum);
      setRightHoverCoord({
        lat,
        lon,
        easting: Math.round(easting),
        northing: Math.round(northing),
      });
    });

    map.on('click', (e) => {
      const lat = Number(e.latlng.lat.toFixed(7));
      const lon = Number(e.latlng.lng.toFixed(7));
      const zInfo = detectUtmZoneFromLatLon(lat, lon);
      const [easting, northing] = latLonToUtm(lat, lon, zInfo.zone, zInfo.hemisphere === 'S', datum);
      const exactE = Number(easting.toFixed(3));
      const exactN = Number(northing.toFixed(3));

      setUtmZone(zInfo.zone);
      setHemisphere(zInfo.hemisphere);

      // Populate inputs in strict DDMMSS & UTM
      setManualLatInput(formatDDMMSS(lat, true));
      setManualLonInput(formatDDMMSS(lon, false));
      setManualEastingInput(String(Math.round(exactE)));
      setManualNorthingInput(String(Math.round(exactN)));

      // Click-to-Sync: Pair with pendingGcpIdRef if available
      const currentPendingId = pendingGcpIdRef.current;
      const currentPendingPx = pendingLeftPixelRef.current;
      if (currentPendingId) {
        pendingGcpIdRef.current = null;
        setPendingGcpId(null);
        pendingLeftPixelRef.current = null;
        setPendingLeftPixel(null);
        setGcpList((prev) =>
          prev.map((item) => {
            if (item.id !== currentPendingId) return item;
            setStatusToast(
              `✓ GCP ${item.label} berhasil dipasangkan (Pixel [${item.pixelX}, ${item.pixelY}] ⇔ Koordinat [${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}]).`
            );
            return {
              ...item,
              lat,
              lon,
              utmEasting: exactE,
              utmNorthing: exactN,
              utmZone: zInfo.zone,
              hemisphere: zInfo.hemisphere,
              inputMethod: 'visual_sync',
            };
          })
        );
      } else if (currentPendingPx) {
        pendingLeftPixelRef.current = null;
        setPendingLeftPixel(null);
        setGcpList((prev) => {
          const nextLabel = getNextSequentialGcpLabel(prev);
          const newGcp: RectifyGcpItem = {
            id: `gcp-${Date.now()}-${prev.length + 1}`,
            label: nextLabel,
            pixelX: currentPendingPx.x,
            pixelY: currentPendingPx.y,
            lat,
            lon,
            utmEasting: exactE,
            utmNorthing: exactN,
            utmZone: zInfo.zone,
            hemisphere: zInfo.hemisphere,
            active: true,
            inputMethod: 'visual_sync',
          };
          setStatusToast(
            `✓ GCP ${newGcp.label} berhasil dipasangkan (Pixel [${newGcp.pixelX}, ${newGcp.pixelY}] ⇔ Koordinat [${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}]).`
          );
          return [...prev, newGcp];
        });
      } else {
        setStatusToast(
          `Titik Referensi dipilih: Lat/Lon [${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}] • UTM [${Math.round(exactE)} mE, ${Math.round(exactN)} mN]. Klik titik pada Pane 2 untuk memasangkannya.`
        );
      }
    });

    setTimeout(() => map.invalidateSize(), 60);

    return () => {
      map.remove();
      leafletMapRef.current = null;
    };
  }, [isOpen, datum, hemisphere, utmZone]);

  // Update tile provider when basemapProvider switches
  useEffect(() => {
    if (!tileLayerRef.current) return;
    const tileUrl =
      basemapProvider === 'esri_world_imagery'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : basemapProvider === 'terrain_hillshade'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'
        : basemapProvider === 'rbi_big'
        ? 'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/{z}/{y}/{x}'
        : 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
    tileLayerRef.current.options.maxNativeZoom =
      basemapProvider === 'rbi_big' ? 16 : basemapProvider === 'opentopomap' ? 17 : 18;
    tileLayerRef.current.setUrl(tileUrl);
  }, [basemapProvider]);

  // Inject & Recompute Graticule Layer (Geographic DDMMSS or UTM)
  useEffect(() => {
    const map = leafletMapRef.current;
    const graticuleGroup = graticuleLayerGroupRef.current;
    if (!map || !graticuleGroup) return;

    graticuleGroup.clearLayers();
    const bounds = map.getBounds();
    const north = bounds.getNorth();
    const south = bounds.getSouth();
    const east = bounds.getEast();
    const west = bounds.getWest();
    const zoom = map.getZoom();

    if (coordDisplaySystem === 'GEO') {
      // 1. Geographic Graticule (Lat/Lon) with DD°MM'SS" Labels
      let stepDeg = 1.0;
      if (zoom >= 16) stepDeg = 10 / 3600; // 10"
      else if (zoom >= 14) stepDeg = 30 / 3600; // 30"
      else if (zoom >= 12) stepDeg = 1 / 60; // 1'
      else if (zoom >= 10) stepDeg = 5 / 60; // 5'
      else if (zoom >= 8) stepDeg = 15 / 60; // 15'
      else if (zoom >= 6) stepDeg = 30 / 60; // 30'

      // Parallels (Lat)
      const minLat = Math.floor(south / stepDeg) * stepDeg;
      for (let lat = minLat; lat <= north + stepDeg * 0.5; lat += stepDeg) {
        if (lat < -85 || lat > 85) continue;
        const line = L.polyline(
          [
            [lat, west - 0.5],
            [lat, east + 0.5],
          ],
          {
            color: '#06b6d4',
            weight: 1,
            opacity: 0.45,
            dashArray: '3, 4',
            interactive: false,
          }
        );
        graticuleGroup.addLayer(line);

        const labelIcon = L.divIcon({
          className: 'graticule-geo-label',
          html: `<div style="font-size:9.5px;font-family:monospace;color:#67e8f9;background:rgba(15,23,42,0.85);padding:1px 4px;border-radius:3px;white-space:nowrap;border:1px solid rgba(6,182,212,0.4);">${formatDDMMSS(lat, true)}</div>`,
          iconAnchor: [0, 8],
        });
        graticuleGroup.addLayer(
          L.marker([lat, west + (east - west) * 0.05], { icon: labelIcon, interactive: false })
        );
      }

      // Meridians (Lon)
      const minLon = Math.floor(west / stepDeg) * stepDeg;
      for (let lon = minLon; lon <= east + stepDeg * 0.5; lon += stepDeg) {
        if (lon < -180 || lon > 180) continue;
        const line = L.polyline(
          [
            [south - 0.5, lon],
            [north + 0.5, lon],
          ],
          {
            color: '#06b6d4',
            weight: 1,
            opacity: 0.45,
            dashArray: '3, 4',
            interactive: false,
          }
        );
        graticuleGroup.addLayer(line);

        const labelIcon = L.divIcon({
          className: 'graticule-geo-label',
          html: `<div style="font-size:9.5px;font-family:monospace;color:#67e8f9;background:rgba(15,23,42,0.85);padding:1px 4px;border-radius:3px;white-space:nowrap;border:1px solid rgba(6,182,212,0.4);">${formatDDMMSS(lon, false)}</div>`,
          iconAnchor: [24, 0],
        });
        graticuleGroup.addLayer(
          L.marker([south + (north - south) * 0.06, lon], { icon: labelIcon, interactive: false })
        );
      }
    } else {
      // 2. UTM Grid (Easting & Northing) with Standard Metric Labels
      const isSouth = hemisphere === 'S';
      const [eSW, nSW] = latLonToUtm(south, west, utmZone, isSouth, datum);
      const [eNE, nNE] = latLonToUtm(north, east, utmZone, isSouth, datum);
      const minE = Math.min(eSW, eNE);
      const maxE = Math.max(eSW, eNE);
      const minN = Math.min(nSW, nNE);
      const maxN = Math.max(nSW, nNE);

      let stepMeters = 1000;
      const spanE = maxE - minE;
      if (spanE > 80000) stepMeters = 50000;
      else if (spanE > 35000) stepMeters = 10000;
      else if (spanE > 15000) stepMeters = 5000;
      else if (spanE > 5000) stepMeters = 1000;
      else stepMeters = 500;

      // Easting lines
      const startE = Math.floor(minE / stepMeters) * stepMeters;
      for (let e = startE; e <= maxE + stepMeters * 0.5; e += stepMeters) {
        const ptBottom = utmToLatLon(e, minN - 1000, utmZone, isSouth, datum);
        const ptTop = utmToLatLon(e, maxN + 1000, utmZone, isSouth, datum);
        const line = L.polyline(
          [
            [ptBottom.lat, ptBottom.lon],
            [ptTop.lat, ptTop.lon],
          ],
          {
            color: '#10b981',
            weight: 1,
            opacity: 0.45,
            dashArray: '3, 4',
            interactive: false,
          }
        );
        graticuleGroup.addLayer(line);

        const midPt = utmToLatLon(e, minN + (maxN - minN) * 0.06, utmZone, isSouth, datum);
        const labelIcon = L.divIcon({
          className: 'graticule-utm-label',
          html: `<div style="font-size:9.5px;font-family:monospace;color:#6ee7b7;background:rgba(15,23,42,0.85);padding:1px 4px;border-radius:3px;white-space:nowrap;border:1px solid rgba(16,185,129,0.4);">${e} mE</div>`,
          iconAnchor: [24, 0],
        });
        graticuleGroup.addLayer(
          L.marker([midPt.lat, midPt.lon], { icon: labelIcon, interactive: false })
        );
      }

      // Northing lines
      const startN = Math.floor(minN / stepMeters) * stepMeters;
      for (let n = startN; n <= maxN + stepMeters * 0.5; n += stepMeters) {
        const ptLeft = utmToLatLon(minE - 1000, n, utmZone, isSouth, datum);
        const ptRight = utmToLatLon(maxE + 1000, n, utmZone, isSouth, datum);
        const line = L.polyline(
          [
            [ptLeft.lat, ptLeft.lon],
            [ptRight.lat, ptRight.lon],
          ],
          {
            color: '#10b981',
            weight: 1,
            opacity: 0.45,
            dashArray: '3, 4',
            interactive: false,
          }
        );
        graticuleGroup.addLayer(line);

        const midPt = utmToLatLon(minE + (maxE - minE) * 0.05, n, utmZone, isSouth, datum);
        const labelIcon = L.divIcon({
          className: 'graticule-utm-label',
          html: `<div style="font-size:9.5px;font-family:monospace;color:#6ee7b7;background:rgba(15,23,42,0.85);padding:1px 4px;border-radius:3px;white-space:nowrap;border:1px solid rgba(16,185,129,0.4);">${n} mN</div>`,
          iconAnchor: [0, 8],
        });
        graticuleGroup.addLayer(
          L.marker([midPt.lat, midPt.lon], { icon: labelIcon, interactive: false })
        );
      }
    }
  }, [isOpen, coordDisplaySystem, hemisphere, utmZone, datum, refCenterLatLon, refZoom]);

  // Mirror Main Canvas Spatial Data (Waypoints, Routes, Areas, KML) into Pane 3
  useEffect(() => {
    const map = leafletMapRef.current;
    const spatialGroup = spatialDataLayerGroupRef.current;
    if (!map || !spatialGroup) return;

    spatialGroup.clearLayers();
    const isSouth = hemisphere === 'S';

    // 1. Waypoints (dynamically bind radius and iconSize based on saved wp.size)
    waypoints.forEach((wp) => {
      if (wp.visible === false) return;
      const geo = utmToLatLon(wp.utmEasting, wp.utmNorthing, utmZone, isSouth, datum);
      const wpSizeSpec = resolveWaypointSizeSpec(wp);
      const marker = L.circleMarker([geo.lat, geo.lon], {
        radius: wpSizeSpec.radius,
        fillColor: wp.color || '#06b6d4',
        color: '#ffffff',
        weight: 1.5,
        fillOpacity: 0.9,
      });
      marker.bindTooltip(
        `📍 ${wp.name || 'Waypoint'} (${wpSizeSpec.sizePx}px)`,
        { direction: 'top', offset: [0, -Math.round(wpSizeSpec.radius)] }
      );
      spatialGroup.addLayer(marker);
    });

    // 2. Routes (Polylines — dynamically bind weight to saved size)
    routes.forEach((r) => {
      if (r.visible === false || !r.points || r.points.length < 2) return;
      const latLngs: [number, number][] = r.points.map((pt) => {
        let lat = pt.lat;
        let lon = pt.lon;
        if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat)) {
          const geo = utmToLatLon(pt.easting, pt.northing, utmZone, isSouth, datum);
          lat = geo.lat;
          lon = geo.lon;
        }
        return [lat, lon];
      });
      const routeWeight = resolveLineWeight(r);
      const polyline = L.polyline(latLngs, {
        color: r.color || '#3b82f6',
        weight: routeWeight,
        opacity: 0.85,
      });
      polyline.bindTooltip(`〰 ${r.name || 'Rute Taktis'} (${routeWeight}px)`, { sticky: true });
      spatialGroup.addLayer(polyline);
    });

    // 3. Areas (Polygons — dynamically bind border weight to saved size)
    areas.forEach((a) => {
      if (a.visible === false || !a.points || a.points.length < 3) return;
      const latLngs: [number, number][] = a.points.map((pt) => {
        let lat = pt.lat;
        let lon = pt.lon;
        if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat)) {
          const geo = utmToLatLon(pt.easting, pt.northing, utmZone, isSouth, datum);
          lat = geo.lat;
          lon = geo.lon;
        }
        return [lat, lon];
      });
      const areaWeight = resolveLineWeight(a);
      const polygon = L.polygon(latLngs, {
        color: a.color || '#10b981',
        fillColor: a.fillColor || a.color || '#10b981',
        fillOpacity: typeof a.fillOpacity === 'number' ? a.fillOpacity : 0.35,
        weight: areaWeight,
      });
      polygon.bindTooltip(`⬡ ${a.name || 'Area Taktis'} (${areaWeight}px)`, { sticky: true });
      spatialGroup.addLayer(polygon);
    });

    // 4. KML Vector Features
    kmlFeatures.forEach((feat) => {
      const featWeight = resolveLineWeight(feat);
      if (feat.type === 'LineString' && feat.latLonCoordinates && feat.latLonCoordinates.length >= 2) {
        const polyline = L.polyline(feat.latLonCoordinates as [number, number][], {
          color: feat.color || '#b91c1c',
          weight: featWeight,
          opacity: 0.85,
        });
        if (feat.name) polyline.bindTooltip(feat.name, { sticky: true });
        spatialGroup.addLayer(polyline);
      } else if (feat.type === 'Polygon' && feat.latLonCoordinates && feat.latLonCoordinates.length >= 3) {
        const polygon = L.polygon(feat.latLonCoordinates as [number, number][], {
          color: feat.color || '#10b981',
          fillColor: feat.fillColor || feat.color || '#10b981',
          fillOpacity: feat.fillOpacity ?? 0.35,
          weight: featWeight,
        });
        if (feat.name) polygon.bindTooltip(feat.name, { sticky: true });
        spatialGroup.addLayer(polygon);
      }
    });
  }, [isOpen, waypoints, routes, areas, kmlFeatures, utmZone, hemisphere, datum]);

  // Mirror Placed GCP Points on Pane 3 Leaflet Reference Map
  useEffect(() => {
    const gcpGroup = gcpMarkersLayerGroupRef.current;
    if (!gcpGroup) return;

    gcpGroup.clearLayers();
    gcpListWithResiduals.forEach((gcp) => {
      if (!Number.isFinite(gcp.lat) || !Number.isFinite(gcp.lon)) return;
      const isSelected = gcp.id === selectedGcpId;
      const isError = (gcp.residualMeters ?? 0) > 35;
      const pinColor = !gcp.active ? '#64748b' : isError ? '#ef4444' : '#10b981';

      const customIcon = L.divIcon({
        className: 'gcp-leaflet-pin',
        html: `
          <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
            <div style="width:13px;height:13px;border-radius:50%;background:${pinColor};border:2px solid #ffffff;box-shadow:0 0 8px rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;">
              <div style="width:3px;height:3px;border-radius:50%;background:#ffffff;"></div>
            </div>
            <div style="position:absolute;top:-13px;left:18px;background:rgba(15,23,42,0.92);border:1px solid ${
              isSelected ? '#f59e0b' : pinColor
            };border-radius:3px;padding:0 4px;font-size:9.5px;font-family:monospace;color:#ffffff;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,0.5);">
              ${gcp.label}
            </div>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker([gcp.lat, gcp.lon], {
        icon: customIcon,
        draggable: true,
      });
      marker.on('click', () => setSelectedGcpId(gcp.id));
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const newLat = Number(pos.lat.toFixed(7));
        const newLon = Number(pos.lng.toFixed(7));
        const zInfo = detectUtmZoneFromLatLon(newLat, newLon);
        const [eVal, nVal] = latLonToUtm(newLat, newLon, zInfo.zone, zInfo.hemisphere === 'S', datum);
        const newE = Number(eVal.toFixed(3));
        const newN = Number(nVal.toFixed(3));
        setSelectedGcpId(gcp.id);
        setGcpList((prev) =>
          prev.map((item) =>
            item.id === gcp.id
              ? {
                  ...item,
                  lat: newLat,
                  lon: newLon,
                  utmEasting: newE,
                  utmNorthing: newN,
                  utmZone: zInfo.zone,
                  hemisphere: zInfo.hemisphere,
                }
              : item
          )
        );
        setStatusToast(
          `✓ Anchor ${gcp.label} digeser: Pixel [${gcp.pixelX}, ${gcp.pixelY}] ⇔ [${Math.round(newE)} mE, ${Math.round(newN)} mN]`
        );
      });
      gcpGroup.addLayer(marker);
    });
  }, [isOpen, gcpListWithResiduals, selectedGcpId, datum]);

  // Live Warped Raster Overlay on Pane 3 (Leaflet Reference Map) using Piecewise Affine / Projective / TPS Mesh
  useEffect(() => {
    if (!isOpen) return;
    const canvas = warpedOverlayCanvasRef.current;
    const map = leafletMapRef.current;
    const container = leafletContainerRef.current;
    if (!canvas || !map || !container) return;

    const rect = container.getBoundingClientRect();
    const viewW = Math.max(1, Math.round(rect.width));
    const viewH = Math.max(1, Math.round(rect.height));
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(viewW * dpr);
    const targetH = Math.round(viewH * dpr);

    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);

    if (showWarpedOverlayOnPane3 && loadedImage && affineModel && activeGcps.length >= 1) {
      const imgW = Math.max(1, originalDimensions.w);
      const imgH = Math.max(1, originalDimensions.h);
      const isSouth = hemisphere === 'S';

      const stageCanvas = stageCanvasRef.current;
      const srcW = stageCanvas ? stageCanvas.width : imgW;
      const srcH = stageCanvas ? stageCanvas.height : imgH;
      const scaleX = srcW / imgW;
      const scaleY = srcH / imgH;

      const isNonlinear =
        activeGcps.length >= 4 &&
        (affineModel.transformType === 'projective' ||
          affineModel.transformType === 'tps_rubber_sheet');

      const gcpScreenAnchors = activeGcps.map((g) => {
        const pt = map.latLngToContainerPoint([g.lat, g.lon]);
        return {
          pixelX: g.pixelX * scaleX,
          pixelY: g.pixelY * scaleY,
          targetX: pt.x,
          targetY: pt.y,
        };
      });

      const mesh = buildPiecewiseWarpTriangleMesh({
        widthPx: srcW,
        heightPx: srcH,
        gridCols: isNonlinear ? 2 : 1,
        gridRows: isNonlinear ? 2 : 1,
        gcpPoints: gcpScreenAnchors,
        projectPixelToTarget: (sx, sy) => {
          const origPx = sx / scaleX;
          const origPy = sy / scaleY;
          const ll = pixelToLatLonFromAffine(origPx, origPy, affineModel, utmZone, isSouth, datum);
          const pt = map.latLngToContainerPoint([ll.lat, ll.lon]);
          return { x: pt.x, y: pt.y };
        },
      });

      let singleAffineMatrix: ReturnType<typeof computeLeafletCanvasWarpMatrix> | undefined;
      if (!isNonlinear || affineModel.rmse < 1.5) {
        const ulLL = pixelToLatLonFromAffine(0, 0, affineModel, utmZone, isSouth, datum);
        const urLL = pixelToLatLonFromAffine(imgW, 0, affineModel, utmZone, isSouth, datum);
        const llLL = pixelToLatLonFromAffine(0, imgH, affineModel, utmZone, isSouth, datum);
        const p00 = map.latLngToContainerPoint([ulLL.lat, ulLL.lon]);
        const pW0 = map.latLngToContainerPoint([urLL.lat, urLL.lon]);
        const p0H = map.latLngToContainerPoint([llLL.lat, llLL.lon]);
        singleAffineMatrix = computeLeafletCanvasWarpMatrix({
          widthPx: srcW,
          heightPx: srcH,
          originScreen: { x: p00.x, y: p00.y },
          topRightScreen: { x: pW0.x, y: pW0.y },
          bottomLeftScreen: { x: p0H.x, y: p0H.y },
        });
      }

      drawPiecewiseWarpedImageOnCanvas(ctx, loadedImage, mesh, {
        sourceWidthPx: srcW,
        sourceHeightPx: srcH,
        dpr,
        opacity: warpedOverlayOpacity,
        singleAffineMatrix,
        drawPerimeterStroke: true,
        strokeStyle: 'rgba(34, 211, 238, 0.92)',
        lineWidth: 2,
      });

      canvas.dataset.triangleCount = String(mesh.triangles.length);
      canvas.dataset.transformType = affineModel.transformType || 'affine';
      canvas.dataset.isFlippedX = String(Boolean(affineModel.isFlippedX));
      canvas.dataset.isFlippedY = String(Boolean(affineModel.isFlippedY));
      canvas.dataset.isInverted = String(Boolean(affineModel.isInvertedOrientation));
      canvas.dataset.intrinsicWidth = String(imgW);
      canvas.dataset.intrinsicHeight = String(imgH);
    }

    ctx.restore();
  }, [
    isOpen,
    showWarpedOverlayOnPane3,
    warpedOverlayOpacity,
    loadedImage,
    affineModel,
    activeGcps,
    originalDimensions,
    utmZone,
    hemisphere,
    datum,
    leafletViewTick,
    refCenterLatLon,
    refZoom,
  ]);

  // ---------------------------------------------------------------------------
  // COORDINATE FORMATTING (DDMMSS & UTM) AND GCP ACTIONS
  // ---------------------------------------------------------------------------
  // Toggle Coordinate System between UTM and Geographic (DD°MM'SS")
  const handleToggleCoordSystem = (target: 'UTM' | 'GEO') => {
    setCoordDisplaySystem(target);
    if (target === 'GEO') {
      const e = parseFloat(manualEastingInput) || 673000;
      const n = parseFloat(manualNorthingInput) || 9148000;
      const geo = utmToLatLon(e, n, utmZone, hemisphere === 'S', datum);
      setManualLatInput(formatDDMMSS(geo.lat, true));
      setManualLonInput(formatDDMMSS(geo.lon, false));
    } else {
      const lat = parseDDMMSS(manualLatInput, true) || -7.6985;
      const lon = parseDDMMSS(manualLonInput, false) || 112.5665;
      const [e, n] = latLonToUtm(lat, lon, utmZone, hemisphere === 'S', datum);
      setManualEastingInput(String(Math.round(e)));
      setManualNorthingInput(String(Math.round(n)));
    }
  };

  // Commit Manual Coordinate Input
  const handleCommitManualGcp = () => {
    let lat: number;
    let lon: number;
    let easting: number;
    let northing: number;
    let resolvedZone = utmZone;
    let resolvedHemi = hemisphere;

    if (coordDisplaySystem === 'GEO') {
      const pLat = parseDDMMSS(manualLatInput, true);
      const pLon = parseDDMMSS(manualLonInput, false);
      if (pLat === null || pLon === null) {
        setStatusToast('Format DD°MM\'SS" tidak valid. Contoh: 07°41\'54.6"S dan 112°34\'24.6"E');
        return;
      }
      lat = Number(pLat.toFixed(7));
      lon = Number(pLon.toFixed(7));
      const zInfo = detectUtmZoneFromLatLon(lat, lon);
      resolvedZone = zInfo.zone;
      resolvedHemi = zInfo.hemisphere;
      setUtmZone(resolvedZone);
      setHemisphere(resolvedHemi);
      const [e, n] = latLonToUtm(lat, lon, resolvedZone, resolvedHemi === 'S', datum);
      easting = Number(e.toFixed(3));
      northing = Number(n.toFixed(3));
    } else {
      easting = parseFloat(manualEastingInput);
      northing = parseFloat(manualNorthingInput);
      if (isNaN(easting) || isNaN(northing) || easting <= 0 || northing <= 0) {
        setStatusToast('Koordinat UTM tidak valid. Pastikan Easting dan Northing berupa angka positif.');
        return;
      }
      const geo = utmToLatLon(easting, northing, utmZone, hemisphere === 'S', datum);
      lat = Number(geo.lat.toFixed(7));
      lon = Number(geo.lon.toFixed(7));
    }

    const currentPendingId = pendingGcpIdRef.current;
    const px = pendingLeftPixel ? pendingLeftPixel.x : Math.round(originalDimensions.w / 2);
    const py = pendingLeftPixel ? pendingLeftPixel.y : Math.round(originalDimensions.h / 2);

    pendingGcpIdRef.current = null;
    setPendingGcpId(null);
    pendingLeftPixelRef.current = null;
    setPendingLeftPixel(null);

    if (currentPendingId) {
      setGcpList((prev) =>
        prev.map((item) => {
          if (item.id !== currentPendingId) return item;
          setStatusToast(
            `✓ GCP ${item.label} disimpan: Pixel [${item.pixelX}, ${item.pixelY}] ⇔ [${
              coordDisplaySystem === 'GEO'
                ? `${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}`
                : `${Math.round(easting)} mE, ${Math.round(northing)} mN`
            }]`
          );
          return {
            ...item,
            lat,
            lon,
            utmEasting: easting,
            utmNorthing: northing,
            utmZone: resolvedZone,
            hemisphere: resolvedHemi,
            inputMethod: 'manual',
          };
        })
      );
      return;
    }

    setGcpList((prev) => {
      const nextLabel = getNextSequentialGcpLabel(prev);
      const newGcp: RectifyGcpItem = {
        id: `gcp-${Date.now()}-${prev.length + 1}`,
        label: nextLabel,
        pixelX: px,
        pixelY: py,
        lat,
        lon,
        utmEasting: easting,
        utmNorthing: northing,
        utmZone: resolvedZone,
        hemisphere: resolvedHemi,
        active: true,
        inputMethod: 'manual',
      };
      setStatusToast(
        `✓ GCP ${newGcp.label} disimpan: Pixel [${px}, ${py}] ⇔ [${
          coordDisplaySystem === 'GEO'
            ? `${formatDDMMSS(lat, true)}, ${formatDDMMSS(lon, false)}`
            : `${Math.round(easting)} mE, ${Math.round(northing)} mN`
        }]`
      );
      return [...prev, newGcp];
    });
  };

  // Inline GCP table cell edit
  const handleInlineEditGcp = (
    id: string,
    field: 'pixelX' | 'pixelY' | 'lat' | 'lon' | 'utmEasting' | 'utmNorthing',
    rawValue: string
  ) => {
    setGcpList((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item };

        if (field === 'pixelX' || field === 'pixelY') {
          const val = parseFloat(rawValue);
          if (!isNaN(val)) updated[field] = val;
        } else if (field === 'lat' || field === 'lon') {
          const parsed = parseDDMMSS(rawValue, field === 'lat');
          if (parsed !== null) {
            updated[field] = Number(parsed.toFixed(7));
            const zInfo = detectUtmZoneFromLatLon(updated.lat, updated.lon);
            const [e, n] = latLonToUtm(updated.lat, updated.lon, zInfo.zone, zInfo.hemisphere === 'S', datum);
            updated.utmEasting = Number(e.toFixed(3));
            updated.utmNorthing = Number(n.toFixed(3));
            updated.utmZone = zInfo.zone;
            updated.hemisphere = zInfo.hemisphere;
          }
        } else if (field === 'utmEasting' || field === 'utmNorthing') {
          const val = parseFloat(rawValue);
          if (!isNaN(val)) {
            updated[field] = val;
            const geo = utmToLatLon(updated.utmEasting, updated.utmNorthing, utmZone, hemisphere === 'S', datum);
            updated.lat = Number(geo.lat.toFixed(7));
            updated.lon = Number(geo.lon.toFixed(7));
          }
        }
        return updated;
      })
    );
  };

  // Sample GCP Presets
  const handleLoadAccurateSampleGcps = () => {
    const w = originalDimensions.w || 2519;
    const h = originalDimensions.h || 3779;
    const ulE = 669595;
    const ulN = 9153459;
    const lrE = 677595;
    const lrN = 9141459;

    const corners = [
      { idx: 1, px: 0, py: 0, e: ulE, n: ulN },
      { idx: 2, px: w, py: 0, e: lrE, n: ulN },
      { idx: 3, px: w, py: h, e: lrE, n: lrN },
      { idx: 4, px: 0, py: h, e: ulE, n: lrN },
    ];

    const built = corners.map((c) =>
      createManualCoordGcp({
        index: c.idx,
        pixelX: c.px,
        pixelY: c.py,
        coordMode: 'UTM',
        utmEasting: c.e,
        utmNorthing: c.n,
        utmZone: 49,
        hemisphere: 'S',
        datum,
      })
    );
    setGcpList(built);
    setPendingLeftPixel(null);
    setStatusToast('✓ 4 Titik GCP Presisi dimuat (RMSE = 0.00 m • Indikator Hijau Aktif).');
  };

  const handleLoadHighErrorSampleGcps = () => {
    const w = originalDimensions.w || 2519;
    const h = originalDimensions.h || 3779;
    const ulE = 669595;
    const ulN = 9153459;
    const lrE = 677595;
    const lrN = 9141459;

    const corners = [
      { idx: 1, px: 0, py: 0, e: ulE, n: ulN },
      { idx: 2, px: w, py: 0, e: lrE + 420, n: ulN - 350 },
      { idx: 3, px: w, py: h, e: lrE, n: lrN },
      { idx: 4, px: 0, py: h, e: ulE, n: lrN },
    ];

    const built = corners.map((c) =>
      createManualCoordGcp({
        index: c.idx,
        pixelX: c.px,
        pixelY: c.py,
        coordMode: 'UTM',
        utmEasting: c.e,
        utmNorthing: c.n,
        utmZone: 49,
        hemisphere: 'S',
        datum,
      })
    );
    setGcpList(built);
    setPendingLeftPixel(null);
    setStatusToast(
      '⚠ Simulasi Error Besar dimuat (RMSE > 35 m • Indikator Merah Aktif). Koreksi atau nonaktifkan titik dengan residual tinggi di tabel.'
    );
  };

  const handleLoadSixGcpsLeastSquaresWithOutlier = () => {
    const w = originalDimensions.w || 2519;
    const h = originalDimensions.h || 3779;
    const ulE = 669595;
    const ulN = 9153459;
    const lrE = 677595;
    const lrN = 9141459;
    const midE = (ulE + lrE) / 2;
    const midN = (ulN + lrN) / 2;

    const sixPoints = [
      { idx: 1, px: 0, py: 0, e: ulE, n: ulN },
      { idx: 2, px: w, py: 0, e: lrE, n: ulN },
      { idx: 3, px: w, py: h, e: lrE, n: lrN },
      { idx: 4, px: 0, py: h, e: ulE, n: lrN },
      { idx: 5, px: Math.round(w * 0.5), py: Math.round(h * 0.5), e: midE + 380, n: midN - 310 },
      {
        idx: 6,
        px: Math.round(w * 0.25),
        py: Math.round(h * 0.75),
        e: ulE + (lrE - ulE) * 0.25,
        n: ulN + (lrN - ulN) * 0.75,
      },
    ];

    const built = sixPoints.map((c) =>
      createManualCoordGcp({
        index: c.idx,
        pixelX: c.px,
        pixelY: c.py,
        coordMode: 'UTM',
        utmEasting: Number(c.e.toFixed(2)),
        utmNorthing: Number(c.n.toFixed(2)),
        utmZone: 49,
        hemisphere: 'S',
        datum,
      })
    );
    setGcpList(built);
    setPendingLeftPixel(null);
    setStatusToast(
      '✓ 6 GCP Least Squares dimuat (GCP-5 Outlier melampaui toleransi → merah). Nonaktifkan checkbox GCP-5 untuk re-kalkulasi RMSE instan!'
    );
  };

  // Upload replacement image directly
  const handleDirectUploadInRectify = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const defaultDpi = resolveDefaultRasterImportDpi();
      const processed = await autoDetectAndProcessMapUpload(file, defaultDpi, (msg) =>
        setStatusToast(msg)
      );
      setImageSrc(processed.imageSrc);
      setOriginalDimensions({ w: processed.originalWidth, h: processed.originalHeight });
      setMapTitle(`Rectify 300 DPI - ${file.name.replace(/\.[^/.]+$/, '')}`);
      setGcpList([]);
      setPendingLeftPixel(null);
      if (!processed.routing.isGeoreferenced) {
        setWarningAlert({
          title: processed.routing.warningPopupTitle || 'Peta belum memiliki koordinat spasial',
          message:
            processed.routing.warningPopupMessage ||
            'Peta belum memiliki koordinat spasial. Silakan ikat koordinat menggunakan 3-Pane Georeferencer.',
        });
      } else {
        setWarningAlert(null);
        setStatusToast(
          `✓ File "${file.name}" memiliki metadata georeferensi (${processed.routing.fileType.toUpperCase()}). Re-rectify dapat dilakukan jika perlu.`
        );
      }
    } catch (err: any) {
      setStatusToast(`Gagal membaca file: ${err?.message || 'Format tidak didukung'}`);
    }
  };

  // Download World File (.TFW)
  const handleDownloadWorldFile = () => {
    if (!affineModel) return;
    const content = generateWorldFileContent(affineModel);
    const filename = `${mapTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.tfw`;
    void saveExportFile({
      data: content,
      filename,
      mimeType: 'text/plain;charset=utf-8',
      subfolder: 'LANDNAV_LAB',
    })
      .then((res) => {
        setStatusToast(`✓ World File (.TFW) tersimpan langsung: ${res.fullDisplayPath}`);
      })
      .catch((err: any) => {
        setStatusToast(`⚠ Gagal mengekspor World File: ${err?.message || 'Error'}`);
      });
  };

  // Save Rectified Map (300 DPI OffscreenCanvas)
  const handleSaveRectified300Dpi = async () => {
    if (!loadedImage || !affineModel || activeGcps.length < 3) {
      setStatusToast('⚠ Minimal 3 titik GCP aktif diperlukan sebelum menyimpan hasil Rectify 300 DPI.');
      return;
    }

    if (!canAddRasterOverlayMap({ existingMapId: editingMap?.id ?? null })) {
      setIsProLimitModalOpen(true);
      return;
    }

    setIsSaving300Dpi(true);
    setStatusToast(
      `Merender hasil Rectify pada OffscreenCanvas sesuai dimensi piksel asli (${originalDimensions.w}×${originalDimensions.h} px • Standar 300 DPI)...`
    );

    try {
      const offscreenResult = await renderRectifiedHighResOffscreen({
        sourceImage: loadedImage,
        affineModel,
        mapName: mapTitle,
        utmZone,
        hemisphere,
        datum,
        gcpPoints: activeGcps,
      });

      const newCatalogItem = buildRectifiedMapCatalogItem({
        existingMap: editingMap,
        mapTitle,
        sourceImageSrc: imageSrc,
        sourceDimensions: originalDimensions,
        renderedImageSrc: offscreenResult.imageSrc || imageSrc,
        renderedDimensions: {
          w: offscreenResult.spec.originalWidthPx,
          h: offscreenResult.spec.originalHeightPx,
        },
        calibration: offscreenResult.spec.calibration,
        gcpPoints: gcpList,
        rmseMeters: rmseEval.rmseMeters,
        utmZone,
        hemisphere,
        datum,
      });

      saveCustomMap(newCatalogItem);
      onApplyRectifiedMap(newCatalogItem);
      onClearEditingMap?.();
      onClose();
    } catch (err: any) {
      setStatusToast(`Gagal merender Rectify 300 DPI: ${err?.message || 'Error tidak terduga'}`);
    } finally {
      setIsSaving300Dpi(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Georeferensi Peta Raster"
      data-testid="rectify-modal-root"
      className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-0 lg:p-2 text-slate-100 select-none"
    >
      <div className="w-full h-full lg:max-w-[99vw] lg:h-[97vh] bg-slate-900 border-0 lg:border border-slate-700 rounded-none lg:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* ================================================================== */}
        {/* 1. AUTO-DETECT WARNING POPUP BANNER                                */}
        {/* ================================================================== */}
        {warningAlert && (
          <div
            data-testid="rectify-spatial-warning-banner"
            className="px-4 py-2 bg-amber-500/20 border-b border-amber-500/50 flex items-center justify-between gap-3 shrink-0"
          >
            <div className="flex items-center gap-2.5 text-xs">
              <div className="p-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-amber-300 mr-2">
                  {warningAlert.title}
                </span>
                <span className="text-amber-100/90">{warningAlert.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWarningAlert(null)}
              className="px-2.5 py-1 rounded-lg bg-amber-500/30 hover:bg-amber-500/50 text-amber-200 text-[11px] font-bold shrink-0"
            >
              Mengerti
            </button>
          </div>
        )}

        {/* ================================================================== */}
        {/* 2. TOP HEADER & REAL-TIME AFFINE / RMSE STATUS BAR                 */}
        {/* ================================================================== */}
        <div className="px-3 lg:px-4 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 shrink-0">
              <Crosshair className="w-4 h-4 lg:w-5 lg:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-xs sm:text-sm lg:text-base text-white truncate">
                  Studio Georeferensi Peta Raster
                </h2>
                {editingMap && (
                  <span
                    data-testid="rectify-editing-mode-badge"
                    className="px-2 py-0.5 rounded bg-violet-600/30 border border-violet-400/60 text-violet-200 font-mono text-[10px] font-bold"
                  >
                    MODE EDIT / RE-RECTIFY • ID: {editingMap.id}
                  </span>
                )}
                <span
                  data-testid="rectify-original-dims-badge"
                  className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[10px] font-bold"
                >
                  Dimensi Piksel Asli: {originalDimensions.w}×{originalDimensions.h} px • 300 DPI OffscreenCanvas
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400">
                Alur Kerja GIS 3-Pane: Pane 1 (Overview) ➔ Pane 2 (Zoomed GCP Entry) ➔ Pane 3 (Reference Map Mirror + Graticule)
              </p>
            </div>
          </div>

          {/* Real-Time RMSE Indicator Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <div
              data-testid="rectify-rmse-badge"
              data-rmse-color={rmseEval.colorIndicator}
              className={`px-3 py-1 rounded-xl border text-xs font-mono font-bold flex items-center gap-2 transition-all ${
                rmseEval.colorIndicator === 'green'
                  ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300 shadow-lg shadow-emerald-950/50'
                  : rmseEval.colorIndicator === 'amber'
                  ? 'bg-amber-950/90 border-amber-500 text-amber-300'
                  : rmseEval.colorIndicator === 'red'
                  ? 'bg-rose-950/95 border-rose-500 text-rose-300 shadow-lg shadow-rose-950/50'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  rmseEval.colorIndicator === 'green'
                    ? 'bg-emerald-400'
                    : rmseEval.colorIndicator === 'amber'
                    ? 'bg-amber-400'
                    : rmseEval.colorIndicator === 'red'
                    ? 'bg-rose-500'
                    : 'bg-slate-500'
                }`}
              />
              <span>
                {rmseEval.hasMinimum3Gcps
                  ? `RMSE: ${rmseEval.rmseMeters?.toFixed(2)} m (${rmseEval.rmsePixels?.toFixed(2)} px) • ${
                      rmseEval.colorIndicator === 'green'
                        ? 'HIJAU (Presisi Tinggi)'
                        : rmseEval.colorIndicator === 'amber'
                        ? 'KUNING (Sedang)'
                        : 'MERAH (Error Besar!)'
                    }`
                  : `RMSE: Min. 3 GCP (${rmseEval.activePointCount}/3 Aktif)`}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.tif,.tiff,.pdf"
              onChange={handleDirectUploadInRectify}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Ganti Peta</span>
            </button>

            <button
              type="button"
              data-testid="rectify-close-btn"
              onClick={handleCancelAndAbortRectify}
              title="Batal & Tutup Studio Georeferensi (Tidak menyimpan perubahan ke katalog)"
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================================================================== */}
        {/* 3. SUB-TOOLBAR: METHOD SWITCHER & COORDINATE SYSTEM SELECTOR       */}
        {/* ================================================================== */}
        <div className="px-3 lg:px-4 py-1.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 font-semibold text-[11px]">Metode Input GCP:</span>
            <button
              type="button"
              data-testid="rectify-method-visual-btn"
              onClick={() => setGcpInputMethod('visual_sync')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 border transition-all ${
                gcpInputMethod === 'visual_sync'
                  ? 'bg-cyan-600 text-white border-cyan-400 shadow-xs'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>Metode Visual (Klik Pane 2 ➔ Klik Pane 3)</span>
            </button>
            <button
              type="button"
              data-testid="rectify-method-manual-btn"
              onClick={() => setGcpInputMethod('manual')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 border transition-all ${
                gcpInputMethod === 'manual'
                  ? 'bg-amber-600 text-white border-amber-400 shadow-xs'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Metode Manual (Klik Pane 2 + Ketik Koordinat)</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 font-semibold text-[11px]">Sistem Koordinat:</span>
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => handleToggleCoordSystem('UTM')}
                className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                  coordDisplaySystem === 'UTM'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                UTM ({utmZone}{hemisphere})
              </button>
              <button
                type="button"
                onClick={() => handleToggleCoordSystem('GEO')}
                className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                  coordDisplaySystem === 'GEO'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Geografis (DD°MM'SS")
              </button>
            </div>

            <button
              type="button"
              data-testid="rectify-load-accurate-gcps-btn"
              onClick={handleLoadAccurateSampleGcps}
              className="px-2 py-1 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold flex items-center gap-1"
              title="Muat 4 titik GCP sudut presisi tinggi (Uji RMSE Hijau)"
            >
              <Sparkles className="w-3 h-3" />
              <span>4 GCP Presisi</span>
            </button>

            <button
              type="button"
              data-testid="rectify-load-6gcp-ols-btn"
              onClick={handleLoadSixGcpsLeastSquaresWithOutlier}
              className="px-2 py-1 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 text-amber-300 text-[11px] font-bold"
              title="Muat 6 titik GCP (>4 GCP) dengan Least Squares & 1 titik outlier"
            >
              6 GCP Least Squares
            </button>

            <button
              type="button"
              data-testid="rectify-load-high-error-gcps-btn"
              onClick={handleLoadHighErrorSampleGcps}
              className="px-2 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-[11px] font-bold"
              title="Simulasikan titik GCP bergeser untuk menguji indikator RMSE Merah"
            >
              Error Besar (Merah)
            </button>
          </div>
        </div>

        {/* ================================================================== */}
        {/* 3B & 4 & 5. MOBILE TABS & PANE CONTENT CONTAINER                  */}
        {/* ================================================================== */}
        <div className="flex-1 min-h-0 flex flex-col h-[calc(100vh-80px)] md:h-auto overflow-hidden md:overflow-y-auto">
          {/* ================================================================== */}
          {/* 3B. MOBILE TAB NAVIGATION BAR (Visible < md: breakpoint)           */}
          {/* ================================================================== */}
          <div
            data-testid="rectify-mobile-tabs"
            className="flex md:hidden border-b border-slate-800 bg-slate-900/95 p-1.5 gap-1 shrink-0 z-20"
          >
            <button
              type="button"
              data-testid="rectify-mobile-tab-pane-1"
              data-tab="pane1"
              onClick={() => handleSwitchMobileTab('pane1')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMobileTab === 'pane1'
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pane 1 (Raster Map)</span>
            </button>

            <button
              type="button"
              data-testid="rectify-mobile-tab-pane-2"
              data-tab="pane2"
              onClick={() => handleSwitchMobileTab('pane2')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMobileTab === 'pane2'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pane 2 (GCP List/Inputs)</span>
            </button>

            <button
              type="button"
              data-testid="rectify-mobile-tab-pane-3"
              data-tab="pane3"
              onClick={() => handleSwitchMobileTab('pane3')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMobileTab === 'pane3'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pane 3 (Reference Map)</span>
            </button>
          </div>

          {/* ================================================================== */}
          {/* TAB CONTENT WRAPPER: Native vertical scrolling for Pane 2 on mobile & desktop */}
          {/* ================================================================== */}
          <div
            data-testid="rectify-tab-content-wrapper"
            className={`flex-1 min-h-0 flex flex-col ${
              activeMobileTab === 'pane2' ? 'overflow-y-auto' : 'overflow-hidden'
            } md:overflow-y-auto`}
          >
            {/* ================================================================== */}
            {/* 4. RESPONSIVE 3-PANE LAYOUT (Mobile Tabs < md:, Desktop Grid >= md:) */}
            {/* ================================================================== */}
            <div
              className={`flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-800 ${
                activeMobileTab === 'pane2' ? 'shrink-0' : 'flex-1 min-h-0 overflow-hidden'
              } md:shrink-0 md:h-[420px] lg:h-[460px]`}
            >
          {/* ---------------------------------------------------------------- */}
          {/* PANE 1: OVERVIEW MAP (Entire Image)                              */}
          {/* ---------------------------------------------------------------- */}
          <div
            data-testid="rectify-pane-1-overview"
            className={`${
              activeMobileTab === 'pane1' ? 'flex flex-1 min-h-0' : 'hidden'
            } md:flex md:w-[22%] shrink-0 flex-col bg-slate-950 relative overflow-hidden`}
          >
            {/* Header Pane 1 */}
            <div className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-1.5 text-xs shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-mono font-bold text-[10px]">
                  PANE 1
                </span>
                <span className="font-semibold text-slate-200 text-[11px] truncate">
                  Overview Map (Ikhtisar)
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  fitPane2ImageToView(
                    originalDimensions.w,
                    originalDimensions.h,
                    leftCanvasSize.w,
                    leftCanvasSize.h
                  )
                }
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Reset View Pane 2 ke Penuh"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>

            {/* Pane 1 Canvas & Interactive View Extent Bounding Box */}
            <div
              ref={pane1ContainerRef}
              onMouseDown={handleOverviewMouseDown}
              onMouseMove={handleOverviewMouseMove}
              onMouseUp={handleOverviewMouseUp}
              className="flex-1 relative overflow-hidden cursor-crosshair select-none flex items-center justify-center bg-slate-950"
              title="Klik atau geser kotak pembatas untuk memindahkan viewport Pane 2 secara instan"
            >
              <canvas
                ref={pane1CanvasRef}
                data-testid="rectify-overview-canvas"
                className="absolute inset-0 w-full h-full block pointer-events-none"
              />

              {/* Draggable View Extent Bounding Box indicator for Pane 2 */}
              <div
                data-testid="rectify-overview-bounding-box"
                style={{
                  position: 'absolute',
                  left: `${extentBoxOnOverview.x}px`,
                  top: `${extentBoxOnOverview.y}px`,
                  width: `${extentBoxOnOverview.w}px`,
                  height: `${extentBoxOnOverview.h}px`,
                }}
                className="border-2 border-cyan-400 bg-cyan-500/20 shadow-lg shadow-cyan-950/60 rounded-xs cursor-move pointer-events-auto flex items-center justify-center transition-[box-shadow] hover:bg-cyan-500/30"
              >
                <span className="text-[9px] font-mono font-bold text-cyan-200 bg-slate-950/80 px-1 rounded pointer-events-none select-none">
                  Pane 2 Extent
                </span>
              </div>

              {/* Overview bottom indicator */}
              <div className="absolute bottom-1.5 left-2 bg-slate-900/90 border border-slate-800 rounded px-2 py-0.5 text-[9.5px] font-mono text-cyan-300 pointer-events-none">
                Fit to Screen • Klik / Drag Box
              </div>
            </div>
          </div>

          {/* ---------------------------------------------------------------- */}
          {/* PANE 2: ZOOMED VIEW (GCP Entry)                                  */}
          {/* ---------------------------------------------------------------- */}
          <div
            data-testid="rectify-pane-2-zoomed"
            className={`${
              activeMobileTab === 'pane2' ? 'flex h-[280px] sm:h-[340px] shrink-0' : 'hidden'
            } md:flex md:w-[39%] md:h-auto md:shrink md:flex-1 flex-col bg-slate-950 relative overflow-hidden`}
          >
            {/* Header Pane 2 */}
            <div className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-1 text-xs shrink-0 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono font-bold text-[10px]">
                  PANE 2
                </span>
                <span className="font-semibold text-slate-200 text-[11px] truncate">
                  Zoomed View (GCP Entry)
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLeftTool('pick_gcp')}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold flex items-center gap-1 ${
                    leftTool === 'pick_gcp'
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Crosshair className="w-3 h-3" />
                  <span>Klik Titik</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTool('pan')}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold flex items-center gap-1 ${
                    leftTool === 'pan'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Hand className="w-3 h-3" />
                  <span>Pan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftScale((s) => Math.min(4, Number((s * 1.25).toFixed(4))))}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLeftScale((s) => Math.max(0.02, Number((s * 0.8).toFixed(4))))}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="rectify-toggle-loupe-btn"
                  onClick={() => setMagnifierEnabled((v) => !v)}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold flex items-center gap-1 ${
                    magnifierEnabled
                      ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title="Aktifkan/nonaktifkan Kaca Pembesar (Magnifier/Loupe 3x)"
                >
                  <ZoomIn className="w-3 h-3" />
                  <span>Loupe 3x</span>
                </button>
              </div>
            </div>

            {/* Pane 2 Interactive Zoomed Viewport */}
            <div
              ref={pane2ContainerRef}
              style={{ cursor: 'crosshair', touchAction: 'none' }}
              onTouchStart={handlePane2TouchStart}
              onTouchMove={handlePane2TouchMove}
              onTouchEnd={handlePane2TouchEnd}
              onTouchCancel={handlePane2TouchCancel}
              onWheel={(e) => {
                const factor = e.deltaY < 0 ? 1.15 : 0.87;
                setLeftScale((s) => Math.max(0.02, Math.min(5, Number((s * factor).toFixed(4)))));
              }}
              onDoubleClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLeftScale((s) => Math.max(0.02, Math.min(5, Number((s * 1.25).toFixed(4)))));
              }}
              className="tactical-map-container flex-1 relative overflow-hidden cursor-crosshair bg-[#090d16] touch-none select-none overscroll-contain"
            >
              {/* Fixed targeting crosshair reticle with pointer-events-none so it doesn't swallow touch/drag events */}
              <div
                data-testid="rectify-pane-2-targeting-crosshair"
                className="absolute inset-0 pointer-events-none flex items-center justify-center z-20 select-none"
              >
                <div className="w-8 h-[1px] bg-cyan-400/60 pointer-events-none" />
                <div className="h-8 w-[1px] bg-cyan-400/60 absolute pointer-events-none" />
                <div className="w-5 h-5 rounded-full border border-cyan-400/40 pointer-events-none absolute" />
              </div>

              {/* Relative Image Container holding the native raster image and absolute GCP markers */}
              <div
                data-testid="rectify-pane-2-image-container"
                style={{
                  position: 'relative',
                  width: `${originalDimensions.w}px`,
                  height: `${originalDimensions.h}px`,
                  transform: `translate(${leftPan.x}px, ${leftPan.y}px) scale(${leftScale})`,
                  transformOrigin: '0 0',
                }}
                className="relative origin-top-left select-none"
              >
                <canvas
                  ref={leftCanvasRef}
                  data-testid="rectify-left-source-canvas"
                  data-native-width={originalDimensions.w}
                  data-native-height={originalDimensions.h}
                  width={originalDimensions.w}
                  height={originalDimensions.h}
                  style={{
                    width: `${originalDimensions.w}px`,
                    height: `${originalDimensions.h}px`,
                    cursor: 'crosshair',
                    touchAction: 'none',
                  }}
                  onMouseDown={handlePane2MouseDown}
                  onMouseMove={handlePane2MouseMove}
                  onMouseUp={handlePane2MouseUp}
                  onClick={handlePane2Click}
                  onTouchStart={handlePane2TouchStart}
                  onTouchMove={handlePane2TouchMove}
                  onTouchEnd={handlePane2TouchEnd}
                  onTouchCancel={handlePane2TouchCancel}
                  onMouseLeave={() => setLeftHoverPixel(null)}
                  className="block cursor-crosshair outline outline-1 outline-sky-400/70 touch-none select-none"
                />

                {/* Placed GCP Markers mapped from GCP state array with position: absolute, left: gcp.pixelX, top: gcp.pixelY, high z-index */}
                {gcpListWithResiduals.map((gcp) => {
                  const isSelected = gcp.id === selectedGcpId;
                  const isPending = gcp.id === pendingGcpId;
                  const invScale = leftScale > 0 ? 1 / leftScale : 1;
                  const markerStyle = buildPane2GcpMarkerStyle(gcp);

                  return (
                    <div
                      key={`gcp-marker-${gcp.id}`}
                      data-testid={`rectify-gcp-marker-${gcp.label}`}
                      data-pixel-x={gcp.pixelX}
                      data-pixel-y={gcp.pixelY}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedGcpId(gcp.id);
                      }}
                      style={{
                        position: markerStyle.position,
                        left: markerStyle.left,
                        top: markerStyle.top,
                        zIndex: markerStyle.zIndex,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                        transformOrigin: 'center center',
                      }}
                      className="absolute z-50 w-5 h-5 rounded-full bg-transparent flex items-center justify-center cursor-pointer group"
                      title={`GCP ${gcp.label}: Pixel (${gcp.pixelX}, ${gcp.pixelY})`}
                    >
                      {/* Subtle contrast ring around the 1px dot so it is clearly visible against complex map backgrounds */}
                      <div
                        className={`absolute w-3.5 h-3.5 rounded-full pointer-events-none transition-transform group-hover:scale-125 ${
                          isSelected || isPending
                            ? 'border border-amber-300 shadow-[0_0_0_1px_rgba(0,0,0,0.85),0_0_6px_rgba(251,191,36,0.9)]'
                            : 'border border-white/95 shadow-[0_0_0_1px_rgba(0,0,0,0.85),0_0_4px_rgba(239,68,68,0.85)]'
                        }`}
                      />
                      {/* Exact 1px red dot (w-[1px] h-[1px] bg-red-500 rounded-full) with 1px white contrast ring */}
                      <div
                        data-testid={`rectify-gcp-dot-${gcp.id}`}
                        style={{
                          width: '1px',
                          height: '1px',
                          boxShadow:
                            '0 0 0 1px rgba(255,255,255,0.95), 0 0 3px 1px rgba(239,68,68,0.95)',
                        }}
                        className="w-[1px] h-[1px] bg-red-500 rounded-full ring-1 ring-white pointer-events-none shrink-0"
                      />
                      {/* Sequential GCP Label Badge */}
                      <span
                        style={{ transform: 'translate(10px, -10px)' }}
                        className={`absolute left-1/2 top-1/2 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold whitespace-nowrap pointer-events-none shadow-md ${
                          isSelected || isPending
                            ? 'bg-amber-950/95 text-amber-200 border border-amber-400'
                            : 'bg-slate-950/95 text-red-200 border border-red-500/70'
                        }`}
                      >
                        {gcp.label} ({Math.round(gcp.pixelX)},{Math.round(gcp.pixelY)})
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Floating High-Resolution Magnifier Loupe 3x Overlay (1:1 Native Crop) */}
              {magnifierLoupeSpec && (
                <div
                  data-testid="rectify-left-magnifier-loupe"
                  data-zoom="3x"
                  data-pixel-x={magnifierLoupeSpec.cursorPixelX}
                  data-pixel-y={magnifierLoupeSpec.cursorPixelY}
                  data-native-crop-w={magnifierLoupeSpec.nativeCropW}
                  data-native-crop-h={magnifierLoupeSpec.nativeCropH}
                  style={{
                    left: `${magnifierLoupeSpec.loupeBoxX}px`,
                    top: `${magnifierLoupeSpec.loupeBoxY}px`,
                    width: `${magnifierLoupeSpec.loupeSizePx}px`,
                    height: `${magnifierLoupeSpec.loupeSizePx}px`,
                  }}
                  className="absolute pointer-events-none rounded-[10px] ring-2 ring-cyan-400/90 shadow-2xl shadow-cyan-950/90 z-30 overflow-hidden bg-slate-950"
                >
                  <canvas
                    ref={loupeCanvasRef}
                    data-testid="rectify-loupe-canvas"
                    width={magnifierLoupeSpec.nativeCropW}
                    height={magnifierLoupeSpec.nativeCropH}
                    style={{
                      width: '100%',
                      height: '100%',
                      imageRendering: 'pixelated',
                    }}
                    className="block w-full h-full pointer-events-none"
                  />
                  {/* Crisp center crosshair inside Loupe */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-full h-[1px] bg-cyan-400/70" />
                    <div className="h-full w-[1px] bg-cyan-400/70 absolute" />
                    <div className="w-2.5 h-2.5 rounded-full border border-red-500 bg-red-500/20 absolute" />
                  </div>
                  {/* Native 1:1 Pixel Coordinate Readout */}
                  <div className="absolute bottom-1 inset-x-1 bg-slate-950/90 border border-cyan-500/40 rounded px-1.5 py-0.5 text-[9px] font-mono font-bold text-cyan-200 text-center truncate">
                    1:1 Hi-Res • X:{magnifierLoupeSpec.cursorPixelX} Y:{magnifierLoupeSpec.cursorPixelY}
                  </div>
                  <span className="sr-only">
                    Magnifier Loupe Zoom 3x ({magnifierLoupeSpec.cursorPixelX},{' '}
                    {magnifierLoupeSpec.cursorPixelY} px)
                  </span>
                </div>
              )}

              {/* Live Pixel Telemetry Pill */}
              <div className="absolute bottom-1.5 left-2 bg-slate-900/90 border border-slate-700 rounded px-2 py-0.5 text-[10px] font-mono text-cyan-300 pointer-events-none">
                {leftHoverPixel
                  ? `Pixel: X = ${leftHoverPixel.x} px, Y = ${leftHoverPixel.y} px (Zoom: ${Math.round(leftScale * 100)}%)`
                  : `Dimensi Asli: ${originalDimensions.w} × ${originalDimensions.h} px • Cursor Crosshair`}
              </div>
            </div>
          </div>

          {/* ---------------------------------------------------------------- */}
          {/* PANE 3: REFERENCE MAP (Leaflet Canvas Mirror + Graticule)        */}
          {/* ---------------------------------------------------------------- */}
          <div
            data-testid="rectify-pane-3-reference"
            className={`${
              activeMobileTab === 'pane3' ? 'flex flex-1 min-h-0' : 'hidden'
            } md:flex md:w-[39%] flex-1 flex-col bg-slate-950 relative overflow-hidden`}
          >
            {/* Header Pane 3 */}
            <div className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-1.5 text-xs shrink-0 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-bold text-[10px]">
                  PANE 3
                </span>
                <span className="font-semibold text-slate-200 text-[11px] truncate">
                  Reference Map (Leaflet Canvas Mirror)
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {affineModel && activeGcps.length >= 1 && (
                  <span
                    data-testid="rectify-transform-mode-badge"
                    className="px-1.5 py-0.5 rounded bg-violet-950/90 border border-violet-500/40 text-violet-200 font-mono font-bold text-[9.5px]"
                  >
                    {affineModel.transformType === 'projective'
                      ? 'PROJECTIVE 8-PARAM'
                      : affineModel.transformType === 'tps_rubber_sheet'
                      ? 'TPS RUBBER-SHEET'
                      : affineModel.transformType === 'affine'
                      ? 'AFFINE 6-PARAM'
                      : 'ANCHOR LOCK'}
                    {affineModel.isFlippedX || affineModel.isFlippedY || affineModel.isInvertedOrientation
                      ? ' • FLIP/SKEW'
                      : ' • EXACT GCP'}
                  </span>
                )}
                {affineModel && activeGcps.length >= 1 && (
                  <div className="flex items-center gap-1 bg-slate-950/90 border border-cyan-500/40 rounded px-1.5 py-0.5">
                    <button
                      type="button"
                      data-testid="rectify-toggle-warped-overlay-btn"
                      onClick={() => setShowWarpedOverlayOnPane3((v) => !v)}
                      className={`text-[10px] font-bold flex items-center gap-1 ${
                        showWarpedOverlayOnPane3 ? 'text-cyan-300' : 'text-slate-500'
                      }`}
                      title="Tampilkan/sembunyikan pratinjau citra raster ter-warp (Affine / Projective / Rubber-Sheeting) di atas Peta Referensi"
                    >
                      <Layers className="w-3 h-3" />
                      <span>Warp Preview</span>
                    </button>
                    {showWarpedOverlayOnPane3 && (
                      <input
                        type="range"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={warpedOverlayOpacity}
                        onChange={(e) => setWarpedOverlayOpacity(parseFloat(e.target.value))}
                        aria-label="Opasitas Warp Preview Pane 3"
                        className="w-12 h-1 accent-cyan-400 cursor-pointer"
                      />
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setBasemapProvider((p) =>
                      p === 'opentopomap'
                        ? 'terrain_hillshade'
                        : p === 'terrain_hillshade'
                        ? 'rbi_big'
                        : p === 'rbi_big'
                        ? 'esri_world_imagery'
                        : 'opentopomap'
                    )
                  }
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-[10.5px] font-bold flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" />
                  <span>
                    {basemapProvider === 'esri_world_imagery'
                      ? 'Esri Satelit'
                      : basemapProvider === 'terrain_hillshade'
                      ? 'Terrain Relief'
                      : basemapProvider === 'rbi_big'
                      ? 'RBI (BIG)'
                      : 'OpenTopoMap'}
                  </span>
                </button>
              </div>
            </div>

            {/* Leaflet Map Mirror Container + Live Affine/Projective/TPS Warped Canvas Overlay */}
            <div className="flex-1 relative overflow-hidden bg-slate-950">
              <div
                ref={leafletContainerRef}
                data-testid="rectify-leaflet-reference-map"
                data-scroll-wheel-zoom="true"
                data-double-click-zoom="true"
                data-touch-zoom="true"
                style={{ touchAction: 'none' }}
                className="leaflet-container leaflet-map-wrapper tactical-map-container absolute inset-0 w-full h-full touch-none select-none"
              />

              {/* Live Multipoint Warped Raster Canvas Overlay (Affine / Projective / TPS Triangle Mesh) */}
              <canvas
                ref={warpedOverlayCanvasRef}
                data-testid="rectify-pane-3-warped-canvas"
                data-warped-active={Boolean(showWarpedOverlayOnPane3 && affineModel && activeGcps.length >= 1)}
                className="absolute inset-0 w-full h-full pointer-events-none z-[450]"
              />

              {/* Live Reference Coordinates Readout Pill */}
              <div className="absolute bottom-1.5 left-2 bg-slate-900/90 border border-slate-700 rounded px-2.5 py-0.5 text-[10.5px] font-mono text-emerald-300 pointer-events-none z-[1000]">
                {rightHoverCoord
                  ? coordDisplaySystem === 'GEO'
                    ? `Lat: ${formatDDMMSS(rightHoverCoord.lat, true)} | Lon: ${formatDDMMSS(rightHoverCoord.lon, false)} (Z${refZoom})`
                    : `UTM: ${rightHoverCoord.easting} mE, ${rightHoverCoord.northing} mN (Z${refZoom})`
                  : `Pusat: ${formatDDMMSS(refCenterLatLon.lat, true)}, ${formatDDMMSS(refCenterLatLon.lon, false)}`}
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================== */}
        {/* 5. MANUAL INPUT BAR & GCP MANAGEMENT TABLE (Strict DDMMSS & UTM)   */}
        {/* ================================================================== */}
        <div
          data-testid="rectify-pane-2-gcp-inputs"
          className={`${
            activeMobileTab === 'pane2' ? 'flex flex-col' : 'hidden'
          } md:flex md:flex-col bg-slate-950 border-t border-slate-800 shrink-0`}
        >
          {/* Coordinate Entry Bar */}
          <div className="px-3 py-1 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-300 text-[11px]">
                Input GCP ({pendingLeftPixel ? `Pixel X=${pendingLeftPixel.x}, Y=${pendingLeftPixel.y}` : 'Siap Klik Pane 2'}):
              </span>

              {coordDisplaySystem === 'GEO' ? (
                <div className="flex items-center gap-1.5">
                  <label className="text-[10.5px] text-slate-400 font-semibold">Lat (DD°MM'SS"):</label>
                  <input
                    type="text"
                    data-testid="rectify-manual-lat-input"
                    value={manualLatInput}
                    onChange={(e) => setManualLatInput(e.target.value)}
                    className="w-32 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-sky-300 font-mono text-[11px]"
                    placeholder={'07°41\'54.6"S'}
                  />
                  <label className="text-[10.5px] text-slate-400 font-semibold">Lon (DD°MM'SS"):</label>
                  <input
                    type="text"
                    data-testid="rectify-manual-lon-input"
                    value={manualLonInput}
                    onChange={(e) => setManualLonInput(e.target.value)}
                    className="w-32 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-sky-300 font-mono text-[11px]"
                    placeholder={'112°34\'24.6"E'}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <label className="text-[10.5px] text-slate-400 font-semibold">Easting (mE):</label>
                  <input
                    type="text"
                    data-testid="rectify-manual-easting-input"
                    value={manualEastingInput}
                    onChange={(e) => setManualEastingInput(e.target.value)}
                    className="w-28 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-[11px]"
                    placeholder="673000"
                  />
                  <label className="text-[10.5px] text-slate-400 font-semibold">Northing (mN):</label>
                  <input
                    type="text"
                    data-testid="rectify-manual-northing-input"
                    value={manualNorthingInput}
                    onChange={(e) => setManualNorthingInput(e.target.value)}
                    className="w-28 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-[11px]"
                    placeholder="9148000"
                  />
                </div>
              )}

              <button
                type="button"
                data-testid="rectify-add-manual-gcp-btn"
                onClick={handleCommitManualGcp}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan GCP</span>
              </button>
            </div>

            {statusToast && (
              <div className="text-[11px] text-cyan-300 font-medium truncate max-w-xl">
                {statusToast}
              </div>
            )}
          </div>

          {/* GCP Table: Scrollable container directly below input bar */}
          <div className="overflow-x-auto overflow-y-auto max-h-64 shrink-0">
            <table
              data-testid="rectify-gcp-table"
              className="w-full text-left border-collapse text-[11px]"
            >
              <thead className="bg-slate-900/95 text-slate-400 sticky top-0 z-10 border-b border-slate-800">
                <tr>
                  <th className="py-1 px-2">Aktif</th>
                  <th className="py-1 px-2">ID GCP</th>
                  <th className="py-1 px-2">Metode</th>
                  <th className="py-1 px-2">Pixel X</th>
                  <th className="py-1 px-2">Pixel Y</th>
                  {coordDisplaySystem === 'GEO' ? (
                    <>
                      <th className="py-1 px-2">Latitude (DD°MM'SS")</th>
                      <th className="py-1 px-2">Longitude (DD°MM'SS")</th>
                      <th className="py-1 px-2">UTM Easting</th>
                      <th className="py-1 px-2">UTM Northing</th>
                    </>
                  ) : (
                    <>
                      <th className="py-1 px-2">UTM Easting (mE)</th>
                      <th className="py-1 px-2">UTM Northing (mN)</th>
                      <th className="py-1 px-2">Latitude (DD°MM'SS")</th>
                      <th className="py-1 px-2">Longitude (DD°MM'SS")</th>
                    </>
                  )}
                  <th
                    data-testid="rectify-col-error-px-m"
                    className="py-1 px-2 text-amber-300 font-bold"
                  >
                    Residual Error (px/m)
                  </th>
                  <th className="py-1 px-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {gcpListWithResiduals.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-6 text-center text-slate-400 font-sans">
                      Belum ada titik GCP. Klik titik target pada <strong>Pane 2 (Zoomed View)</strong> lalu klik lokasi referensi pada <strong>Pane 3 (Reference Map)</strong>, atau ketik koordinat manual.
                    </td>
                  </tr>
                ) : (
                  gcpListWithResiduals.map((gcp) => {
                    const isHighErr = gcp.overTolerance;
                    return (
                      <tr
                        key={gcp.id}
                        data-testid={`rectify-gcp-row-${gcp.label.toLowerCase()}`}
                        onClick={() => setSelectedGcpId(gcp.id)}
                        className={`transition-colors cursor-pointer ${
                          !gcp.active
                            ? 'opacity-55 bg-slate-950/60'
                            : selectedGcpId === gcp.id
                            ? 'bg-cyan-950/40'
                            : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <td className="py-1 px-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            data-testid={`rectify-gcp-toggle-${gcp.label.toLowerCase()}`}
                            checked={gcp.active}
                            onChange={(e) =>
                              setGcpList((prev) =>
                                prev.map((item) =>
                                  item.id === gcp.id
                                    ? { ...item, active: e.target.checked }
                                    : item
                                )
                              )
                            }
                            className="rounded accent-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-1 px-2 font-bold text-amber-300">{gcp.label}</td>
                        <td className="py-1 px-2 font-sans">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              gcp.inputMethod === 'visual_sync'
                                ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                                : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                            }`}
                          >
                            {gcp.inputMethod === 'visual_sync' ? 'Visual' : 'Manual'}
                          </span>
                        </td>
                        <td className="py-1 px-2">
                          <input
                            type="number"
                            value={gcp.pixelX}
                            onChange={(e) =>
                              handleInlineEditGcp(gcp.id, 'pixelX', e.target.value)
                            }
                            className="w-18 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300"
                          />
                        </td>
                        <td className="py-1 px-2">
                          <input
                            type="number"
                            value={gcp.pixelY}
                            onChange={(e) =>
                              handleInlineEditGcp(gcp.id, 'pixelY', e.target.value)
                            }
                            className="w-18 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300"
                          />
                        </td>

                        {coordDisplaySystem === 'GEO' ? (
                          <>
                            <td className="py-1 px-2">
                              <input
                                type="text"
                                value={formatDDMMSS(gcp.lat, true)}
                                onChange={(e) => handleInlineEditGcp(gcp.id, 'lat', e.target.value)}
                                className="w-28 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300 text-[10.5px]"
                              />
                            </td>
                            <td className="py-1 px-2">
                              <input
                                type="text"
                                value={formatDDMMSS(gcp.lon, false)}
                                onChange={(e) => handleInlineEditGcp(gcp.id, 'lon', e.target.value)}
                                className="w-28 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300 text-[10.5px]"
                              />
                            </td>
                            <td className="py-1 px-2 text-emerald-400/80">{Math.round(gcp.utmEasting)}</td>
                            <td className="py-1 px-2 text-emerald-400/80">{Math.round(gcp.utmNorthing)}</td>
                          </>
                        ) : (
                          <>
                            <td className="py-1 px-2">
                              <input
                                type="number"
                                value={Math.round(gcp.utmEasting)}
                                onChange={(e) =>
                                  handleInlineEditGcp(gcp.id, 'utmEasting', e.target.value)
                                }
                                className="w-22 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300"
                              />
                            </td>
                            <td className="py-1 px-2">
                              <input
                                type="number"
                                value={Math.round(gcp.utmNorthing)}
                                onChange={(e) =>
                                  handleInlineEditGcp(gcp.id, 'utmNorthing', e.target.value)
                                }
                                className="w-22 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300"
                              />
                            </td>
                            <td className="py-1 px-2 text-sky-400/80">{formatDDMMSS(gcp.lat, true)}</td>
                            <td className="py-1 px-2 text-sky-400/80">{formatDDMMSS(gcp.lon, false)}</td>
                          </>
                        )}

                        <td className="py-1 px-2">
                          {!gcp.active ? (
                            <span
                              data-testid={`rectify-gcp-error-${gcp.label.toLowerCase()}`}
                              data-over-tolerance="false"
                              className="text-slate-500 italic text-[10px]"
                            >
                              Excluded
                            </span>
                          ) : activeGcps.length >= 3 ? (
                            <span
                              data-testid={`rectify-gcp-error-${gcp.label.toLowerCase()}`}
                              data-over-tolerance={isHighErr ? 'true' : 'false'}
                              className={`px-1.5 py-0.5 rounded font-bold inline-block text-[10px] ${
                                isHighErr
                                  ? 'text-red-500 bg-rose-950/90 border border-red-500/60'
                                  : 'text-emerald-400 bg-emerald-950/80 border border-emerald-500/40'
                              }`}
                            >
                              {gcp.formattedErrorPxM}
                            </span>
                          ) : (
                            <span
                              data-testid={`rectify-gcp-error-${gcp.label.toLowerCase()}`}
                              data-over-tolerance="false"
                              className="text-slate-500"
                            >
                              —
                            </span>
                          )}
                        </td>
                        <td className="py-1 px-2 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGcpList((prev) => prev.filter((item) => item.id !== gcp.id));
                            }}
                            className="p-1 rounded hover:bg-rose-950 text-slate-400 hover:text-rose-400"
                            title="Hapus titik GCP"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Action Bar */}
          <div className="sticky bottom-0 bg-slate-900/95 border-t border-slate-800 px-3 lg:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 z-10 shadow-lg">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-300 text-[11px]">Nama Peta Output:</span>
              <input
                type="text"
                data-testid="rectify-map-title-input"
                value={mapTitle}
                onChange={(e) => setMapTitle(e.target.value)}
                className="w-56 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-white font-semibold text-xs"
              />
              {affineModel && (
                <span className="hidden xl:inline-block font-mono text-[10px] text-slate-400">
                  E = {affineModel.a.toFixed(3)}·X + {affineModel.b.toFixed(3)}·Y + {Math.round(affineModel.c)} | Resolusi: {affineModel.pixelsPerKm} px/km
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="rectify-cancel-btn"
                onClick={handleCancelAndAbortRectify}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-950/90 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal / Cancel</span>
              </button>

              {affineModel && (
                <button
                  type="button"
                  onClick={handleDownloadWorldFile}
                  className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5"
                >
                  <FileDown className="w-3.5 h-3.5 text-cyan-400" />
                  <span>World File (.TFW)</span>
                </button>
              )}

              <button
                type="button"
                data-testid="rectify-save-300dpi-btn"
                disabled={activeGcps.length < 3 || isSaving300Dpi}
                onClick={handleSaveRectified300Dpi}
                className={`px-4 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg transition-all ${
                  activeGcps.length >= 3
                    ? editingMap
                      ? 'bg-violet-600 hover:bg-violet-500 text-white cursor-pointer'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                    : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSaving300Dpi
                    ? 'Merender OffscreenCanvas 300 DPI...'
                    : editingMap
                    ? `Perbarui & Simpan Re-Rectify (ID: ${editingMap.id} • 300 DPI)`
                    : `Simpan & Terapkan Hasil Rectify (300 DPI • ${originalDimensions.w}×${originalDimensions.h} px)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ProUpgradeModal
      isOpen={isProLimitModalOpen}
      onClose={() => setIsProLimitModalOpen(false)}
      onOpenLicenseModal={() => {
        setIsProLimitModalOpen(false);
        openLicenseSettingsPanel();
      }}
      title="Batas Peta Raster & GeoPDF Mode FREE (PRO)"
      message="Mode FREE dibatasi maksimal 3 peta pada daftar 1. PETA RASTER (OVERLAY) (termasuk GeoPDF Tergeoreferensi & raster). Hapus salah satu peta atau aktifkan lisensi PRO di Pengaturan → Lisensi Aplikasi untuk menambah lebih banyak peta."
    />
  </div>
</div>
  );
};
