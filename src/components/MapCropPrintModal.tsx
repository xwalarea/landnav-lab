import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Printer,
  Download,
  X,
  Compass,
  FileText,
  Eye,
  EyeOff,
  Type,
  Grid,
  Crosshair,
  Columns,
  Move,
  Globe,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Hand,
  Layers,
  Wifi,
  WifiOff,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Unlock,
  Loader2,
  Check,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import {
  MapCatalogItem,
  GeodeticDatum,
  MapWaypoint,
  MapLayerConfig,
  TacticalRoute,
  TacticalArea,
  KmlFeature,
} from '../types/map';
import {
  calculateA4PrintCoverage,
  utmToPixel,
  formatDMS,
  formatAngleDms,
  utmToLatLon,
  latLonToUtm,
  getDatumInfo,
  A4PrintCoverage,
  calculateGridConvergence,
  calculateHighDpiPrintDimensions,
  buildIsoGeoPdfMetadata,
  injectGeoPdfViewportIntoPdfBytes,
  getVisibleOpenTopoTiles,
  getOpenTopoTilesForUtmBounds,
  getOpenTopoPrintAttribution,
  getProviderMaxNativeZoom,
  resolvePrintTileWithParentFallback,
  buildFallbackParentTileSpecsForPrint,
  parseTileProviderFromKey,
  getPrintCornerCoordinates,
  PrintPaperSize,
  OpenTopoPrintTileSpec,
  detectUtmZoneFromLatLon,
  MainMapPrintBoxSyncState,
  MapCalibration,
  FIXED_TACTICAL_PRINT_SCALES,
  normalizeFixedTacticalPrintScale,
  calculateBoundsZoom,
  calculateDynamicZoomForcing,
  resolveLineWeight,
  calculatePrintStrokeScaleFactor,
  computeProportionalGpxStrokeWeight,
  adjustSvgPathStrokeWidthsForExport,
  STANDARD_SCREEN_DPI,
  computePrintStudioPureViewportCropSpec,
  extractPureCroppedCanvasDataUrl,
  releaseCanvasMemory,
  resolvePrintSupersamplingConfig,
  resolvePrintCanvasGeodeticBounds,
  projectUtmToPrintNeatlineNorm,
  projectLatLonToPrintNeatlineNorm,
  computeUtmGridLineSegmentsInNeatline,
  computeGeoGraticuleLineSegmentsInNeatline,
  applyPaperPrintClarityToCanvasRegion,
  extractHighQualityPdfBasemapCanvasDataUrl,
  buildUnifiedPrintGeometry,
  PDF_BASEMAP_JPEG_QUALITY,
  PAPER_PRINT_CLARITY_DEFAULT_CONTRAST,
  PAPER_PRINT_CLARITY_DEFAULT_SHARPEN,
  MM_TO_PT,
} from '../utils/geo';
import {
  renderPrintSheetNativePdfBackground,
  renderPrintSheetNativePdfVectors,
  resolvePrintRouteSlopeRuns,
  resolvePrintRouteStrokeSpec,
} from '../utils/pdfVectorPrintRenderer';
import {
  TRACK_BASE_CASING_COLOR,
  TRACK_BASE_CASING_OPACITY,
} from '../utils/tracklogEngine';
import { getOrLoadOpenTopoTile, openTopoTileCache } from './TacticalMapCanvas';
import {
  ProjectedContourLabelCandidate,
  awaitDemContourTilesLoaded,
  drawDemContourLabels,
  drawDemContourTileToContext,
  getDemContourTilesForUtmBounds,
  getOrLoadDemContourTile,
} from '../utils/contourTileOverlay';
import { saveMapToUnifiedCatalog, formatCatalogSizeBytes } from '../utils/mapStorage';
import { saveCustomMap } from '../data/mapCatalog';
import { useSettings } from '../services/settingsService';
import {
  exportPrintBlobFile,
  shareNativeExportedFile,
  shareOrSaveWebBlobFile,
} from '../services/fileExportService';

export interface ModalPreviewLayer {
  id: string;
  type: 'polyline' | 'polygon' | 'gpx' | 'kml';
  feature?: any;
  style: {
    weight: number;
    color: string;
    opacity?: number;
    fillColor?: string;
    fillOpacity?: number;
  };
  setStyle: (newStyle: Partial<{
    weight: number;
    color: string;
    opacity: number;
    fillColor: string;
    fillOpacity: number;
  }>) => void;
  getStyle: () => { weight: number; color: string; opacity?: number };
}

export interface ModalPreviewMapInstance {
  id: 'left-overview-map' | 'right-print-sheet-map';
  setView: (
    centerLatLon: { lat: number; lon: number },
    zoom: number,
    centerUtm?: [number, number]
  ) => void;
  fitBounds: (
    boundsUtm: { minE: number; maxE: number; minN: number; maxN: number },
    options?: {
      scaleRatio?: number;
      paperSize?: PrintPaperSize;
      orientation?: 'landscape' | 'portrait';
      utmZone?: number;
      hemisphere?: 'N' | 'S';
    }
  ) => void;
  invalidateSize?: () => void;
  getBoundsZoom?: (boundsUtm: { minE: number; maxE: number; minN: number; maxN: number }) => number;
  // State Synchronization for GPX / Vector Layers
  getLayers?: () => ModalPreviewLayer[];
  getLayerById?: (id: string) => ModalPreviewLayer | undefined;
  setStyle?: (style: Partial<{ weight: number; color: string }>) => void;
  updateGpxStyle?: (routeId: string, style: Partial<{ weight: number; color: string }>) => void;
  syncVectorStyles?: (routes: TacticalRoute[], scaleFactor?: number) => void;
}

interface MapCropPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBackToMap?: () => void;
  activeMap: MapCatalogItem;
  activeOnlineMap?: MapCatalogItem | null;
  activeRasterMap?: MapCatalogItem | null;
  rasterOpacity?: number;
  printBoxSyncState?: MainMapPrintBoxSyncState | null;
  currentDatum: GeodeticDatum;
  romerCenterUtm: [number, number] | null;
  viewportCenterUtm?: [number, number] | null;
  mainMapBoundsUtm?: { minE: number; maxE: number; minN: number; maxN: number } | null;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  mainMapDimensions?: { width: number; height: number };
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  kmlFeatures?: KmlFeature[];
  isOnline?: boolean;
  layers?: MapLayerConfig;
  onUpdateLayers?: React.Dispatch<React.SetStateAction<MapLayerConfig>>;
  onCatalogUpdated?: (message?: string) => void;
}

export type PrintCoordDisplayMode = 'UTM' | 'GEO' | 'BOTH' | 'NONE';
export type PrintFontFamilyMode = 'tactical_sans' | 'technical_mono' | 'classic_serif';
export type PrintFontSizePreset = 'standard' | 'large' | 'extra_clear';
export type PrintMapSourceMode = 'raster_only' | 'raster_overlay_opentopo' | 'opentopo_only';

/**
 * Formats arc-seconds into compact DMS string (e.g. 07°39'30"S or 112°34'00"E)
 */
function formatArcSecDms(totalArcSec: number, isLat: boolean): string {
  const dir = isLat ? (totalArcSec < 0 ? 'S' : 'N') : totalArcSec < 0 ? 'W' : 'E';
  const absSec = Math.round(Math.abs(totalArcSec));
  const deg = Math.floor(absSec / 3600);
  const rem = absSec % 3600;
  const min = Math.floor(rem / 60);
  const sec = rem % 60;
  const dStr = String(deg).padStart(isLat ? 2 : 3, '0');
  const mStr = String(min).padStart(2, '0');
  const sStr = String(sec).padStart(2, '0');
  return `${dStr}°${mStr}'${sStr}"${dir}`;
}

const tileImageCleanCache = new WeakMap<HTMLImageElement, boolean>();
let tileProbeCanvas: HTMLCanvasElement | null = null;

/**
 * Verifies that an HTMLImageElement has valid pixel dimensions and does NOT taint a 2D canvas
 * (protects mosaicCanvas / PDF basemap extraction from SecurityError if any single tile fails CORS).
 */
export function isCanvasTileImageClean(img: HTMLImageElement | null | undefined): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return false;
  const cached = tileImageCleanCache.get(img);
  if (cached !== undefined) return cached;
  if (typeof document === 'undefined') return true;
  try {
    if (!tileProbeCanvas) {
      tileProbeCanvas = document.createElement('canvas');
      tileProbeCanvas.width = 1;
      tileProbeCanvas.height = 1;
    }
    const pCtx = tileProbeCanvas.getContext('2d');
    if (!pCtx) return true;
    pCtx.clearRect(0, 0, 1, 1);
    pCtx.drawImage(img, 0, 0, 1, 1);
    pCtx.getImageData(0, 0, 1, 1);
    tileImageCleanCache.set(img, true);
    return true;
  } catch {
    tileImageCleanCache.set(img, false);
    return false;
  }
}

function isUsablePrintTileCacheEntry(
  entry: { status: 'loading' | 'loaded' | 'error'; img: HTMLImageElement } | undefined
): boolean {
  return Boolean(
    entry &&
      entry.status === 'loaded' &&
      entry.img &&
      entry.img.complete &&
      entry.img.naturalWidth > 0 &&
      isCanvasTileImageClean(entry.img)
  );
}

/**
 * Ensures all tiles for the print bounding box are loaded (retrying any stale failed tiles via
 * Cache Storage / CORS Blob recovery and warming parent-zoom fallbacks if high-res tiles stall)
 * before generating PDF/PNG.
 */
export async function awaitAllPrintTilesLoaded(
  tiles: OpenTopoPrintTileSpec[],
  timeoutMs: number = 10000,
  onProgress?: (loaded: number, total: number) => void
): Promise<{ loaded: number; total: number; allLoaded: boolean }> {
  if (!tiles || tiles.length === 0) {
    if (onProgress) onProgress(0, 0);
    return { loaded: 0, total: 0, allLoaded: true };
  }

  const expandedTiles: Array<{ key: string; url: string; fallbackUrl?: string }> = [];
  for (const t of tiles) {
    expandedTiles.push(t);
    if (t.hillshadeUrl && t.hillshadeKey) {
      expandedTiles.push({
        key: t.hillshadeKey,
        url: t.hillshadeUrl,
        fallbackUrl: t.hillshadeUrl,
      });
    }
  }

  const waitBatch = async (
    batch: Array<{ key: string; url: string; fallbackUrl?: string }>,
    waitTimeoutMs: number,
    reportProgress: boolean
  ): Promise<number> => {
    const pendingPromises: Promise<void>[] = [];
    let loadedCount = 0;

    for (const t of batch) {
      const entry = getOrLoadOpenTopoTile(t, () => {}, { retryError: true });
      if (isUsablePrintTileCacheEntry(entry)) {
        loadedCount++;
      } else if (entry.status === 'loading') {
        const p = new Promise<void>((resolve) => {
          let isDone = false;
          const markDone = () => {
            if (isDone) return;
            isDone = true;
            const cacheEntry = openTopoTileCache.get(t.key);
            if (isUsablePrintTileCacheEntry(cacheEntry)) {
              loadedCount++;
            }
            if (reportProgress && onProgress) onProgress(loadedCount, batch.length);
            resolve();
          };

          const cacheEntry = openTopoTileCache.get(t.key);
          if (!cacheEntry || cacheEntry.status === 'loaded' || cacheEntry.status === 'error') {
            markDone();
            return;
          }

          // Subscribe ONLY to cacheEntry.listeners (NOT raw img 'error') so async Cache Storage
          // and CORS fetch-to-Blob recovery inside getOrLoadOpenTopoTile finish before settling.
          cacheEntry.listeners.add(markDone);
        });
        pendingPromises.push(p);
      }
    }

    if (reportProgress && onProgress) onProgress(loadedCount, batch.length);

    if (pendingPromises.length > 0) {
      const timeoutPromise = new Promise<void>((resolve) => {
        setTimeout(resolve, waitTimeoutMs);
      });
      await Promise.race([Promise.all(pendingPromises), timeoutPromise]);
    }

    return loadedCount;
  };

  let loadedCount = await waitBatch(expandedTiles, timeoutMs, true);

  // If some high-res tiles (e.g. Z15/Z16 BIG RBI) failed or timed out and have no already-cached
  // parent zoom tile in openTopoTileCache, warm up a coarser parent zoom level as safety fallback.
  const uncoveredMissing = tiles.filter((t) => {
    const provider = parseTileProviderFromKey(t.key);
    return !resolvePrintTileWithParentFallback(
      t,
      provider,
      (k) => openTopoTileCache.get(k),
      isUsablePrintTileCacheEntry
    );
  });

  if (uncoveredMissing.length > 0) {
    const parentFallbacks = buildFallbackParentTileSpecsForPrint(uncoveredMissing, 2);
    if (parentFallbacks.length > 0) {
      await waitBatch(
        parentFallbacks,
        Math.min(5000, Math.max(2500, Math.round(timeoutMs * 0.35))),
        false
      );
    }
  }

  loadedCount = expandedTiles.filter((t) =>
    isUsablePrintTileCacheEntry(openTopoTileCache.get(t.key))
  ).length;
  if (onProgress) onProgress(loadedCount, expandedTiles.length);

  return {
    loaded: loadedCount,
    total: expandedTiles.length,
    allLoaded: loadedCount === expandedTiles.length,
  };
}

export const MapCropPrintModal: React.FC<MapCropPrintModalProps> = ({
  isOpen,
  onClose,
  onBackToMap,
  activeMap,
  activeOnlineMap = null,
  activeRasterMap = null,
  rasterOpacity = 1.0,
  printBoxSyncState = null,
  currentDatum,
  romerCenterUtm,
  viewportCenterUtm,
  mainMapBoundsUtm,
  onlineCamera,
  mainMapDimensions,
  waypoints = [],
  routes = [],
  areas = [],
  kmlFeatures = [],
  isOnline = true,
  layers,
  onUpdateLayers,
  onCatalogUpdated,
}) => {
  const { t } = useSettings();
  // Core Print Settings
  const [paperSize, setPaperSize] = useState<PrintPaperSize>(
    () => printBoxSyncState?.paperSize || 'A4'
  );
  const [scaleRatio, setScaleRatio] = useState<number>(
    () => normalizeFixedTacticalPrintScale(printBoxSyncState?.scaleRatio)
  );
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>(
    () => printBoxSyncState?.orientation || 'landscape'
  );
  const [datum, setDatum] = useState<GeodeticDatum>(currentDatum);
  // Default snapTo1km = false so user can smoothly drag/pan any exact map area
  const [snapTo1km, setSnapTo1km] = useState<boolean>(false);
  // High-Resolution Print & Export DPI (75, 150 default on Mobile/APK, 200, 300 DPI for Desktop/6GB+ RAM)
  const [printDpi, setPrintDpi] = useState<number>(150);
  const [autoSaveToCatalog, setAutoSaveToCatalog] = useState<boolean>(true);
  // Enhance for Paper Print (default ON: subtle ~1.10 contrast boost + mild 3x3 unsharp mask on stitched basemap)
  const [enhanceForPaperPrint, setEnhanceForPaperPrint] = useState<boolean>(true);

  // Synced UTM Zone, Hemisphere & Zoom from Main Map
  const [syncedUtmZone, setSyncedUtmZone] = useState<number>(
    () => printBoxSyncState?.utmZone || activeMap.calibration.zone || 49
  );
  const [syncedHemisphere, setSyncedHemisphere] = useState<'N' | 'S'>(
    () => printBoxSyncState?.hemisphere || activeMap.calibration.hemisphere || 'S'
  );
  const [syncedZoom, setSyncedZoom] = useState<number>(
    () => printBoxSyncState?.zoom || onlineCamera?.zoom || 14
  );

  // Effective online provider & layer flags replicated 1:1 from Main Map
  const effectiveOnlineProvider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big' =
    printBoxSyncState?.onlineProvider ||
    activeOnlineMap?.onlineTileProvider ||
    activeMap.onlineTileProvider ||
    'opentopomap';

  const hasMainOnlineBasemap =
    printBoxSyncState !== null
      ? printBoxSyncState.hasOnlineBasemap
      : Boolean(activeOnlineMap || activeMap.isOnlineTopo || layers?.showOnlineTopoOverlay);
  const shouldRenderDemContoursForPrint =
    layers?.showContourOverlay ?? effectiveOnlineProvider === 'rbi_big';

  const hasMainRasterOverlay =
    printBoxSyncState !== null
      ? printBoxSyncState.hasRasterOverlay
      : Boolean(activeRasterMap || (!activeMap.isOnlineTopo && layers?.showRasterMap !== false));

  // Viewport Lock (WYSIWYG 1:1 sync with Main Map - prevents accidental panning)
  const [isViewportLocked, setIsViewportLocked] = useState<boolean>(true);
  const [tileLoadingStatus, setTileLoadingStatus] = useState<{
    isLoading: boolean;
    loaded: number;
    total: number;
  }>({ isLoading: false, loaded: 0, total: 0 });

  // Print Map Source Mode:
  // - 'raster_only': Peta Raster saja
  // - 'raster_overlay_opentopo': Peta Raster meng-overlay dasar OpenTopoMap
  // - 'opentopo_only': Hanya Peta Online OpenTopoMap (opsi jika peta raster tidak tersedia / dimatikan)
  const [printMapSourceMode, setPrintMapSourceMode] = useState<PrintMapSourceMode>(() => {
    if (hasMainOnlineBasemap && hasMainRasterOverlay) return 'raster_overlay_opentopo';
    if (hasMainOnlineBasemap && !hasMainRasterOverlay) return 'opentopo_only';
    if (activeMap.isOnlineTopo || layers?.showRasterMap === false) return 'opentopo_only';
    if (layers?.showOnlineTopoOverlay && isOnline) return 'raster_overlay_opentopo';
    return 'raster_only';
  });
  const [printRasterOverlayOpacity, setPrintRasterOverlayOpacity] = useState<number>(
    printBoxSyncState?.rasterOpacity ?? rasterOpacity ?? layers?.rasterOverlayOpacity ?? 0.85
  );
  const [printTileTick, setPrintTileTick] = useState<number>(0);
  const printTileRafRef = useRef<number | null>(null);
  const schedulePrintTileTick = useCallback(() => {
    if (printTileRafRef.current !== null) return;
    printTileRafRef.current = window.requestAnimationFrame(() => {
      printTileRafRef.current = null;
      setPrintTileTick((prev) => (prev + 1) % 100000);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (printTileRafRef.current !== null) {
        window.cancelAnimationFrame(printTileRafRef.current);
      }
    };
  }, []);

  // High-Legibility Print Typography Settings (Font Jelas & Terbaca)
  const [printFontFamily, setPrintFontFamily] = useState<PrintFontFamilyMode>('tactical_sans');
  const [printFontSizePreset, setPrintFontSizePreset] = useState<PrintFontSizePreset>('large');
  const [showPrintWaypoints, setShowPrintWaypoints] = useState<boolean>(true);
  // Android / Mobile (< lg) dedicated settings drawer toggle so canvases get full height on Android browsers
  const [mobileShowSettings, setMobileShowSettings] = useState<boolean>(false);

  // Verdana & DejaVu Sans have wide character apertures, tall x-height, and generous letter spacing
  // specifically designed for maximum legibility on both screen previews and printed maps.
  const fontPrimaryStack =
    printFontFamily === 'technical_mono'
      ? '"DejaVu Sans Mono", "JetBrains Mono", "Consolas", monospace'
      : printFontFamily === 'classic_serif'
      ? 'Georgia, "Liberation Serif", "Times New Roman", serif'
      : 'Verdana, "DejaVu Sans", "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

  const fontMonoStack =
    printFontFamily === 'tactical_sans'
      ? 'Verdana, "DejaVu Sans", "Segoe UI", Arial, sans-serif'
      : '"DejaVu Sans Mono", "JetBrains Mono", "Consolas", monospace';

  const fontScaleMul =
    printFontSizePreset === 'extra_clear' ? 1.15 : printFontSizePreset === 'large' ? 1.06 : 0.96;

  // View Mode: 'split' (Wilayah Area Print + Pratinjau Cetak A4 sekaligus), 'frame', or 'preview'
  const [viewMode, setViewMode] = useState<'split' | 'frame' | 'preview'>('split');

  // Coordinate Overlay Mode (Tampak pada layar & pada hasil cetak)
  const [coordDisplayMode, setCoordDisplayModeState] = useState<PrintCoordDisplayMode>('UTM');
  const setCoordDisplayMode = useCallback(
    (mode: PrintCoordDisplayMode) => {
      setCoordDisplayModeState(mode);
      onUpdateLayers?.((prev) => ({
        ...prev,
        showNeatlineGrid: mode === 'UTM' || mode === 'BOTH',
        showGraticule: mode === 'GEO' || mode === 'BOTH',
      }));
    },
    [onUpdateLayers]
  );
  const showUtmGrid = coordDisplayMode === 'UTM' || coordDisplayMode === 'BOTH';
  const showDmsGraticule = coordDisplayMode === 'GEO' || coordDisplayMode === 'BOTH';

  // Marginalia / Layout Info & Automatic Grid Convergence Toggle
  const [mapTitle, setMapTitle] = useState<string>(
    `PETA TOPOGRAFI ${activeMap.title.toUpperCase()}`
  );
  const [mapSubtitle, setMapSubtitle] = useState<string>(
    `LEMBAR PETA CETAK A4`
  );
  const [sheetNumber, setSheetNumber] = useState<string>('LEMBAR 5087-IV');
  const [showBarScale] = useState<boolean>(true);
  const [showNorthArrow] = useState<boolean>(true);
  const [showGridConvergence, setShowGridConvergence] = useState<boolean>(true);

  useEffect(() => {
    setMapTitle(`PETA TOPOGRAFI ${activeMap.title.toUpperCase()}`);
    setSheetNumber('LEMBAR 5087-IV');
  }, [activeMap.title]);

  useEffect(() => {
    setMapSubtitle((prev) =>
      prev.startsWith('LEMBAR PETA CETAK ') ? `LEMBAR PETA CETAK ${paperSize}` : prev
    );
  }, [paperSize]);

  // Compute exact active map bounds and center in UTM
  const getActiveMapBoundsAndCenter = useCallback(() => {
    const minE = Math.min(activeMap.calibration.upperLeftX, activeMap.calibration.lowerRightX);
    const maxE = Math.max(activeMap.calibration.upperLeftX, activeMap.calibration.lowerRightX);
    const minN = Math.min(activeMap.calibration.upperLeftY, activeMap.calibration.lowerRightY);
    const maxN = Math.max(activeMap.calibration.upperLeftY, activeMap.calibration.lowerRightY);
    const centerE = Math.round((minE + maxE) / 2);
    const centerN = Math.round((minN + maxN) / 2);
    return { minE, maxE, minN, maxN, centerE, centerN };
  }, [
    activeMap.calibration.upperLeftX,
    activeMap.calibration.upperLeftY,
    activeMap.calibration.lowerRightX,
    activeMap.calibration.lowerRightY,
  ]);

  // Center UTM of Print Area
  const defaultCenter = useRef<[number, number]>([
    Math.round((activeMap.calibration.upperLeftX + activeMap.calibration.lowerRightX) / 2),
    Math.round((activeMap.calibration.upperLeftY + activeMap.calibration.lowerRightY) / 2),
  ]);

  const [cropCenterUtm, setCropCenterUtm] = useState<[number, number]>(() => {
    if (printBoxSyncState) {
      return [
        Math.round(printBoxSyncState.centerUtm[0]),
        Math.round(printBoxSyncState.centerUtm[1]),
      ];
    }
    const b = getActiveMapBoundsAndCenter();
    if (
      romerCenterUtm &&
      romerCenterUtm[0] >= b.minE &&
      romerCenterUtm[0] <= b.maxE &&
      romerCenterUtm[1] >= b.minN &&
      romerCenterUtm[1] <= b.maxN
    ) {
      return [Math.round(romerCenterUtm[0]), Math.round(romerCenterUtm[1])];
    }
    return [b.centerE, b.centerN];
  });

  // Overview Map Zoom & Pan + Drag Mode ('crop-box' moves print frame, 'pan-map' pans overview map)
  const [overviewZoom, setOverviewZoom] = useState<number>(1);
  const [overviewPan, setOverviewPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [overviewDragMode, setOverviewDragMode] = useState<'crop-box' | 'pan-map'>('crop-box');

  // Callback refs to decouple invalidateSize from declaration order
  const invalidateCallbacksRef = useRef<{
    left?: () => void;
    right?: () => void;
  }>({});

  // Imperative Map Instance Controllers for Left Overview Map & Right Print Sheet Map
  const leftMapInstanceRef = useRef<ModalPreviewMapInstance>({
    id: 'left-overview-map',
    setView: (centerLatLonArg, zoomArg, centerUtmArg) => {
      setSyncedZoom(zoomArg);
      const autoZ = detectUtmZoneFromLatLon(centerLatLonArg.lat, centerLatLonArg.lon);
      setSyncedUtmZone(autoZ.zone);
      setSyncedHemisphere(autoZ.hemisphere);
      if (centerUtmArg) {
        setCropCenterUtm([Math.round(centerUtmArg[0]), Math.round(centerUtmArg[1])]);
        defaultCenter.current = [Math.round(centerUtmArg[0]), Math.round(centerUtmArg[1])];
      } else {
        const [e, n] = latLonToUtm(
          centerLatLonArg.lat,
          centerLatLonArg.lon,
          autoZ.zone,
          autoZ.hemisphere === 'S',
          datum
        );
        setCropCenterUtm([Math.round(e), Math.round(n)]);
        defaultCenter.current = [Math.round(e), Math.round(n)];
      }
      setOverviewPan({ x: 0, y: 0 });
      setOverviewZoom(1);
    },
    fitBounds: (boundsUtmArg, opts) => {
      const cE = Math.round((boundsUtmArg.minE + boundsUtmArg.maxE) / 2);
      const cN = Math.round((boundsUtmArg.minN + boundsUtmArg.maxN) / 2);
      setCropCenterUtm([cE, cN]);
      defaultCenter.current = [cE, cN];
      if (opts?.utmZone) setSyncedUtmZone(opts.utmZone);
      if (opts?.hemisphere) setSyncedHemisphere(opts.hemisphere);
      if (opts?.paperSize) setPaperSize(opts.paperSize);
      if (opts?.orientation) setOrientation(opts.orientation);
      if (opts?.scaleRatio) setScaleRatio(opts.scaleRatio);
      setOverviewPan({ x: 0, y: 0 });
      setOverviewZoom(1);
    },
    invalidateSize: () => {
      invalidateCallbacksRef.current.left?.();
    },
    getBoundsZoom: (boundsUtmArg) => {
      const targetMapW = Math.round(printDims.mapFrameLogical.width * printDims.dpiScale);
      const targetMapH = Math.round(printDims.mapFrameLogical.height * printDims.dpiScale);
      return Math.floor(
        calculateBoundsZoom(
          boundsUtmArg,
          targetMapW,
          targetMapH,
          mapZone,
          isSouthHemi,
          datum
        )
      );
    },
  });

  const previewLayersRef = useRef<Map<string, ModalPreviewLayer>>(new Map());
  const restoreSvgStrokesRef = useRef<(() => void) | null>(null);

  const rightMapInstanceRef = useRef<ModalPreviewMapInstance>({
    id: 'right-print-sheet-map',
    setView: (centerLatLonArg, zoomArg, centerUtmArg) => {
      setSyncedZoom(zoomArg);
      const autoZ = detectUtmZoneFromLatLon(centerLatLonArg.lat, centerLatLonArg.lon);
      setSyncedUtmZone(autoZ.zone);
      setSyncedHemisphere(autoZ.hemisphere);
      if (centerUtmArg) {
        setCropCenterUtm([Math.round(centerUtmArg[0]), Math.round(centerUtmArg[1])]);
      } else {
        const [e, n] = latLonToUtm(
          centerLatLonArg.lat,
          centerLatLonArg.lon,
          autoZ.zone,
          autoZ.hemisphere === 'S',
          datum
        );
        setCropCenterUtm([Math.round(e), Math.round(n)]);
      }
      setPreviewZoom(1);
    },
    fitBounds: (boundsUtmArg, opts) => {
      const cE = Math.round((boundsUtmArg.minE + boundsUtmArg.maxE) / 2);
      const cN = Math.round((boundsUtmArg.minN + boundsUtmArg.maxN) / 2);
      setCropCenterUtm([cE, cN]);
      if (opts?.utmZone) setSyncedUtmZone(opts.utmZone);
      if (opts?.hemisphere) setSyncedHemisphere(opts.hemisphere);
      if (opts?.paperSize) setPaperSize(opts.paperSize);
      if (opts?.orientation) setOrientation(opts.orientation);
      if (opts?.scaleRatio) setScaleRatio(opts.scaleRatio);
      setPreviewZoom(1);
    },
    invalidateSize: () => {
      invalidateCallbacksRef.current.right?.();
    },
    getBoundsZoom: (boundsUtmArg) => {
      const targetMapW = Math.round(printDims.mapFrameLogical.width * printDims.dpiScale);
      const targetMapH = Math.round(printDims.mapFrameLogical.height * printDims.dpiScale);
      return Math.floor(
        calculateBoundsZoom(
          boundsUtmArg,
          targetMapW,
          targetMapH,
          mapZone,
          isSouthHemi,
          datum
        )
      );
    },
    // State Synchronization: binds print preview map instance to GPX style state (stroke width, color)
    getLayers: () => Array.from(previewLayersRef.current.values()),
    getLayerById: (id: string) => previewLayersRef.current.get(id),
    setStyle: (style: Partial<{ weight: number; color: string }>) => {
      previewLayersRef.current.forEach((layer) => {
        layer.setStyle(style);
      });
      drawPrintPreview(false);
    },
    updateGpxStyle: (routeId: string, style: Partial<{ weight: number; color: string }>) => {
      const layer = previewLayersRef.current.get(routeId);
      if (layer) {
        layer.setStyle(style);
        drawPrintPreview(false);
      }
    },
    syncVectorStyles: (routesList: TacticalRoute[], scaleFactor?: number) => {
      const mult = scaleFactor ?? calculatePrintStrokeScaleFactor(150, STANDARD_SCREEN_DPI);
      if (routesList && routesList.length > 0) {
        for (const rt of routesList) {
          const baseWeight = resolveLineWeight(rt);
          const scaledWeight = Math.max(1, Math.round(baseWeight * mult * 10) / 10);
          const existing = previewLayersRef.current.get(rt.id);
          if (existing) {
            existing.setStyle({ weight: scaledWeight, color: rt.color || existing.style.color });
          } else {
            const newLayer: ModalPreviewLayer = {
              id: rt.id,
              type: 'gpx',
              feature: rt,
              style: {
                weight: scaledWeight,
                color: rt.color || '#f59e0b',
              },
              setStyle: function (newStyle) {
                if (newStyle.weight !== undefined) this.style.weight = newStyle.weight;
                if (newStyle.color !== undefined) this.style.color = newStyle.color;
                if (newStyle.opacity !== undefined) this.style.opacity = newStyle.opacity;
              },
              getStyle: function () {
                return { ...this.style };
              },
            };
            previewLayersRef.current.set(rt.id, newLayer);
          }
        }
      }
    },
  });

  const lastModalSyncKeyRef = useRef<string | null>(null);

  // STEP 2: Imperative useEffect that reads active location props (printBoxSyncState / mainMapBoundsUtm / onlineCamera)
  // and applies .setView() & .fitBounds() on BOTH map instances (left overview & right print sheet)
  useEffect(() => {
    if (!isOpen) {
      lastModalSyncKeyRef.current = null;
      return;
    }

    const syncKey = `${activeMap.id}_${activeOnlineMap?.id || ''}_${activeRasterMap?.id || ''}_${
      printBoxSyncState
        ? `${printBoxSyncState.capturedAt}_${printBoxSyncState.scaleRatio}_${printBoxSyncState.paperSize}_${printBoxSyncState.orientation}`
        : ''
    }_${mainMapBoundsUtm ? `${mainMapBoundsUtm.minE}_${mainMapBoundsUtm.maxN}` : ''}_${
      onlineCamera ? `${onlineCamera.centerLat}_${onlineCamera.centerLon}_${onlineCamera.zoom}` : ''
    }_${datum}_${layers?.showNeatlineGrid}_${layers?.showGraticule}_${layers?.showWaypoints}`;

    if (lastModalSyncKeyRef.current === syncKey) {
      return;
    }
    lastModalSyncKeyRef.current = syncKey;

    if (printBoxSyncState) {
      leftMapInstanceRef.current.setView(
        printBoxSyncState.centerLatLon,
        printBoxSyncState.zoom,
        printBoxSyncState.centerUtm
      );
      leftMapInstanceRef.current.fitBounds(printBoxSyncState.boundsUtm, {
        scaleRatio: printBoxSyncState.scaleRatio,
        paperSize: printBoxSyncState.paperSize,
        orientation: printBoxSyncState.orientation,
        utmZone: printBoxSyncState.utmZone,
        hemisphere: printBoxSyncState.hemisphere,
      });

      rightMapInstanceRef.current.setView(
        printBoxSyncState.centerLatLon,
        printBoxSyncState.zoom,
        printBoxSyncState.centerUtm
      );
      rightMapInstanceRef.current.fitBounds(printBoxSyncState.boundsUtm, {
        scaleRatio: printBoxSyncState.scaleRatio,
        paperSize: printBoxSyncState.paperSize,
        orientation: printBoxSyncState.orientation,
        utmZone: printBoxSyncState.utmZone,
        hemisphere: printBoxSyncState.hemisphere,
      });

      if (printBoxSyncState.hasOnlineBasemap && printBoxSyncState.hasRasterOverlay) {
        setPrintMapSourceMode('raster_overlay_opentopo');
      } else if (printBoxSyncState.hasOnlineBasemap) {
        setPrintMapSourceMode('opentopo_only');
      } else {
        setPrintMapSourceMode('raster_only');
      }
      setPrintRasterOverlayOpacity(printBoxSyncState.rasterOpacity);
    } else if ((activeMap.isOnlineTopo || activeOnlineMap) && onlineCamera) {
      const autoZone = detectUtmZoneFromLatLon(onlineCamera.centerLat, onlineCamera.centerLon);
      const isSouth = autoZone.hemisphere === 'S';
      const [cE, cN] = latLonToUtm(
        onlineCamera.centerLat,
        onlineCamera.centerLon,
        autoZone.zone,
        isSouth,
        datum
      );
      const centerUtmPair: [number, number] = [Math.round(cE), Math.round(cN)];
      leftMapInstanceRef.current.setView(
        { lat: onlineCamera.centerLat, lon: onlineCamera.centerLon },
        onlineCamera.zoom,
        centerUtmPair
      );
      rightMapInstanceRef.current.setView(
        { lat: onlineCamera.centerLat, lon: onlineCamera.centerLon },
        onlineCamera.zoom,
        centerUtmPair
      );
      if (mainMapBoundsUtm) {
        leftMapInstanceRef.current.fitBounds(mainMapBoundsUtm, {
          utmZone: autoZone.zone,
          hemisphere: autoZone.hemisphere,
        });
        rightMapInstanceRef.current.fitBounds(mainMapBoundsUtm, {
          utmZone: autoZone.zone,
          hemisphere: autoZone.hemisphere,
        });
      }
      setPrintMapSourceMode(activeRasterMap ? 'raster_overlay_opentopo' : 'opentopo_only');
    } else if (mainMapBoundsUtm) {
      leftMapInstanceRef.current.fitBounds(mainMapBoundsUtm, {
        utmZone: activeMap.calibration.zone || 49,
        hemisphere: activeMap.calibration.hemisphere || 'S',
      });
      rightMapInstanceRef.current.fitBounds(mainMapBoundsUtm, {
        utmZone: activeMap.calibration.zone || 49,
        hemisphere: activeMap.calibration.hemisphere || 'S',
      });
    } else if (viewportCenterUtm) {
      const b = getActiveMapBoundsAndCenter();
      const targetCenter: [number, number] = [
        Math.round(viewportCenterUtm[0]),
        Math.round(viewportCenterUtm[1]),
      ];
      setCropCenterUtm(targetCenter);
      defaultCenter.current = [b.centerE, b.centerN];
    } else {
      const b = getActiveMapBoundsAndCenter();
      setCropCenterUtm([b.centerE, b.centerN]);
      defaultCenter.current = [b.centerE, b.centerN];
    }

    // Sync grid & graticule layers
    const hasUtm = Boolean(layers?.showNeatlineGrid);
    const hasGeo = Boolean(layers?.showGraticule);
    if (hasUtm && hasGeo) {
      setCoordDisplayModeState('BOTH');
    } else if (hasUtm) {
      setCoordDisplayModeState('UTM');
    } else if (hasGeo) {
      setCoordDisplayModeState('GEO');
    } else {
      setCoordDisplayModeState('NONE');
    }

    // Sync waypoints visibility
    setShowPrintWaypoints(layers?.showWaypoints !== false);
    setIsViewportLocked(true);
  }, [
    isOpen,
    printBoxSyncState,
    activeMap.id,
    activeOnlineMap?.id,
    activeRasterMap?.id,
    mainMapBoundsUtm,
    viewportCenterUtm,
    onlineCamera?.centerLat,
    onlineCamera?.centerLon,
    onlineCamera?.zoom,
    datum,
    getActiveMapBoundsAndCenter,
    layers?.showNeatlineGrid,
    layers?.showGraticule,
    layers?.showWaypoints,
  ]);

  // STATE SYNCHRONIZATION: Ensure the print preview map instance binds to the GPX style state (stroke width, color).
  // When the user changes the size on the main map, trigger a .setStyle({ weight: baseWeight * printScaleFactor }) update on preview layers.
  useEffect(() => {
    if (!isOpen) return;
    const logicalScaleFactor = calculatePrintStrokeScaleFactor(150, STANDARD_SCREEN_DPI);
    rightMapInstanceRef.current.syncVectorStyles?.(routes, logicalScaleFactor);
    drawPrintPreview(false);
  }, [isOpen, routes, paperSize, orientation, printDpi]);

  // A4 Print Sheet Preview Zoom (allows zooming into the A4 sheet to inspect Grid Convergence & collar details)
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  // Interactive Frame Canvas & Preview Canvas Refs
  const frameContainerRef = useRef<HTMLDivElement | null>(null);
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [frameCanvasSize, setFrameCanvasSize] = useState<{ w: number; h: number }>({
    w: 560,
    h: 460,
  });

  const printCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dragging State (works on BOTH the Area Print Frame Canvas AND directly inside the A4 Preview Canvas!)
  const [isDraggingArea, setIsDraggingArea] = useState(false);
  const dragInfoRef = useRef<{
    source: 'frame' | 'preview' | 'overview-pan';
    startClientX: number;
    startClientY: number;
    startCenterUtm: [number, number];
    startOverviewPan: { x: number; y: number };
  } | null>(null);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [lastNativeExportInfo, setLastNativeExportInfo] = useState<{
    filename: string;
    uri: string;
  } | null>(null);
  const [lastWebExportInfo, setLastWebExportInfo] = useState<{
    filename: string;
    blobUrl: string;
    blob: Blob;
    mimeType: string;
    kind: 'GeoPDF' | 'PNG';
    sizeLabel: string;
  } | null>(null);

  const clearLastWebExportInfo = useCallback(() => {
    setLastWebExportInfo((prev) => {
      if (prev?.blobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(prev.blobUrl);
        } catch {
          // ignore
        }
      }
      return null;
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearLastWebExportInfo();
      setExportMessage(null);
      setLastNativeExportInfo(null);
    }
  }, [isOpen, clearLastWebExportInfo]);

  useEffect(() => {
    return () => {
      clearLastWebExportInfo();
    };
  }, [clearLastWebExportInfo]);

  // Loaded full map image & LandNav header logo
  const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const logo = new Image();
    logo.crossOrigin = 'anonymous';
    logo.src = '/landnav.png';
    logo.onload = () => setLogoImage(logo);
  }, []);

  const rasterCalibration: MapCalibration =
    activeRasterMap?.calibration || activeMap.calibration;

  useEffect(() => {
    if (!isOpen) return;
    const rasterSrc =
      activeRasterMap?.imageSrc || (!activeMap.isOnlineTopo ? activeMap.imageSrc : '');
    if (!rasterSrc) {
      setMapImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = rasterSrc;
    img.onload = () => setMapImage(img);
  }, [isOpen, activeRasterMap?.imageSrc, activeMap.imageSrc, activeMap.isOnlineTopo]);

  useEffect(() => {
    setDatum(currentDatum);
  }, [currentDatum]);

  // ResizeObserver for 1:1 Frame Canvas resolution
  useEffect(() => {
    if (!isOpen) return;
    const container = frameContainerRef.current;
    if (!container) return;

    const updateSize = () => {
      const r = container.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const nextW = Math.round(r.width);
        const nextH = Math.round(r.height);
        setFrameCanvasSize((prev) =>
          prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
        );
      }
    };

    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(container);
    window.addEventListener('resize', updateSize);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isOpen, viewMode, mobileShowSettings, mapImage]);

  // Calculate A4 / A3 Coverage at current scale, orientation, and paper size
  const coverage: A4PrintCoverage = useMemo(
    () =>
      calculateA4PrintCoverage(
        cropCenterUtm,
        scaleRatio,
        orientation,
        snapTo1km,
        paperSize
      ),
    [cropCenterUtm, scaleRatio, orientation, snapTo1km, paperSize]
  );

  const datumInfo = useMemo(() => getDatumInfo(datum), [datum]);
  const mapZone = syncedUtmZone || rasterCalibration.zone || 49;
  const isSouthHemi = (syncedHemisphere || rasterCalibration.hemisphere || 'S') === 'S';

  // Dynamic Overview Calibration for Layar Kiri (Wilayah / Area Print):
  // Uses rasterCalibration when a raster map is active and cropCenterUtm is near the raster sheet;
  // otherwise builds a dynamic UTM calibration centered on coverage.centerUtm (1.45x of print coverage)
  // so Layar Kiri always locks onto the exact Main Map location at any coordinate or zoom!
  const overviewCalibration: MapCalibration = useMemo(() => {
    const rMinE = Math.min(rasterCalibration.upperLeftX, rasterCalibration.lowerRightX);
    const rMaxE = Math.max(rasterCalibration.upperLeftX, rasterCalibration.lowerRightX);
    const rMinN = Math.min(rasterCalibration.upperLeftY, rasterCalibration.lowerRightY);
    const rMaxN = Math.max(rasterCalibration.upperLeftY, rasterCalibration.lowerRightY);
    const margin = 2500;
    const isNearRaster =
      hasMainRasterOverlay &&
      printMapSourceMode !== 'opentopo_only' &&
      coverage.centerUtm[0] >= rMinE - margin &&
      coverage.centerUtm[0] <= rMaxE + margin &&
      coverage.centerUtm[1] >= rMinN - margin &&
      coverage.centerUtm[1] <= rMaxN + margin;

    if (isNearRaster) {
      return rasterCalibration;
    }

    const spanW = Math.max(400, coverage.groundWidthMeters * 1.45);
    const spanH = Math.max(400, coverage.groundHeightMeters * 1.45);
    const logicalW = 2400;
    const logicalH = Math.max(
      1400,
      Math.round(logicalW * (spanH / Math.max(1, spanW)))
    );
    return {
      ...rasterCalibration,
      upperLeftX: coverage.centerUtm[0] - spanW / 2,
      upperLeftY: coverage.centerUtm[1] + spanH / 2,
      lowerRightX: coverage.centerUtm[0] + spanW / 2,
      lowerRightY: coverage.centerUtm[1] - spanH / 2,
      widthPixels: logicalW,
      heightPixels: logicalH,
      pixelsPerKm: logicalW / (spanW / 1000),
      scaleRatio,
      zone: mapZone,
      hemisphere: isSouthHemi ? 'S' : 'N',
      magneticDeclinationDeg: rasterCalibration.magneticDeclinationDeg ?? 0.7833,
    };
  }, [
    rasterCalibration,
    hasMainRasterOverlay,
    printMapSourceMode,
    coverage.centerUtm,
    coverage.groundWidthMeters,
    coverage.groundHeightMeters,
    scaleRatio,
    mapZone,
    isSouthHemi,
  ]);

  // Center & Corner Geographic coordinates for live readout and print collar
  const centerLatLon = useMemo(
    () =>
      utmToLatLon(
        coverage.centerUtm[0],
        coverage.centerUtm[1],
        mapZone,
        isSouthHemi,
        datum
      ),
    [coverage.centerUtm, mapZone, isSouthHemi, datum]
  );
  const ulLatLon = useMemo(
    () =>
      utmToLatLon(
        coverage.boundsUtm.minE,
        coverage.boundsUtm.maxN,
        mapZone,
        isSouthHemi,
        datum
      ),
    [coverage.boundsUtm.minE, coverage.boundsUtm.maxN, mapZone, isSouthHemi, datum]
  );
  const lrLatLon = useMemo(
    () =>
      utmToLatLon(
        coverage.boundsUtm.maxE,
        coverage.boundsUtm.minN,
        mapZone,
        isSouthHemi,
        datum
      ),
    [coverage.boundsUtm.maxE, coverage.boundsUtm.minN, mapZone, isSouthHemi, datum]
  );
  const activeUseOpenTopoForPrint =
    isOnline &&
    (printMapSourceMode === 'opentopo_only' ||
      printMapSourceMode === 'raster_overlay_opentopo' ||
      !mapImage);
  const activeCanvasProjectionMode: 'EPSG:3857' | 'UTM' =
    activeUseOpenTopoForPrint || rasterCalibration.projectionMode === 'EPSG:3857'
      ? 'EPSG:3857'
      : 'UTM';
  const activeCanvasGeoBounds = useMemo(
    () =>
      resolvePrintCanvasGeodeticBounds(
        coverage.boundsUtm,
        mapZone,
        isSouthHemi,
        datum,
        activeCanvasProjectionMode
      ),
    [coverage.boundsUtm, mapZone, isSouthHemi, datum, activeCanvasProjectionMode]
  );
  const cornerCoords = useMemo(
    () =>
      getPrintCornerCoordinates(
        coverage.boundsUtm,
        mapZone,
        isSouthHemi,
        datum,
        coordDisplayMode,
        activeCanvasProjectionMode === 'EPSG:3857'
          ? activeCanvasGeoBounds.corners
          : undefined
      ),
    [
      coverage.boundsUtm,
      mapZone,
      isSouthHemi,
      datum,
      coordDisplayMode,
      activeCanvasProjectionMode,
      activeCanvasGeoBounds.corners,
    ]
  );

  // Automatic Geodetic Grid Convergence (γ) & Grid-Magnetic (G-M) Angle at the Print Area Center
  const gridConvergenceInfo = useMemo(
    () =>
      calculateGridConvergence(
        centerLatLon.lat,
        centerLatLon.lon,
        mapZone,
        rasterCalibration.magneticDeclinationDeg ?? 0.7833
      ),
    [
      centerLatLon.lat,
      centerLatLon.lon,
      mapZone,
      rasterCalibration.magneticDeclinationDeg,
    ]
  );

  // Snap shortcuts
  const handleSnapToRomer = () => {
    if (romerCenterUtm) {
      setCropCenterUtm([Math.round(romerCenterUtm[0]), Math.round(romerCenterUtm[1])]);
    }
  };

  const handleSnapToWaypoint = (wp: MapWaypoint) => {
    setCropCenterUtm([Math.round(wp.utmEasting), Math.round(wp.utmNorthing)]);
  };

  // ============================================================================
  // 1. RENDER ON-SCREEN PRINT AREA SELECTION CANVAS (WILAYAH / AREA PRINT - HIGH-DPI)
  // ============================================================================
  const drawFrameCanvas = useCallback(() => {
    const canvas = frameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = frameCanvasSize.w;
    const h = frameCanvasSize.h;
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const imgW = overviewCalibration.widthPixels || 2400;
    const imgH = overviewCalibration.heightPixels || 2400;
    const baseScale = Math.min((w - 24) / imgW, (h - 24) / imgH);
    const scale = baseScale * overviewZoom;
    const offsetX = (w - imgW * scale) / 2 + overviewPan.x;
    const offsetY = (h - imgH * scale) / 2 + overviewPan.y;

    const useOpenTopoBase =
      isOnline &&
      (printMapSourceMode === 'opentopo_only' ||
        printMapSourceMode === 'raster_overlay_opentopo' ||
        !mapImage);
    const showRasterLayer =
      printMapSourceMode !== 'opentopo_only' && hasMainRasterOverlay && Boolean(mapImage);

    // 1A. Draw Online Basemap Layer in Overview Panel (OpenTopoMap / Esri World Imagery) at exact synced bounds
    if (useOpenTopoBase) {
      const ovBoundsUtm = {
        minE: Math.min(overviewCalibration.upperLeftX, overviewCalibration.lowerRightX),
        maxE: Math.max(overviewCalibration.upperLeftX, overviewCalibration.lowerRightX),
        minN: Math.min(overviewCalibration.upperLeftY, overviewCalibration.lowerRightY),
        maxN: Math.max(overviewCalibration.upperLeftY, overviewCalibration.lowerRightY),
      };
      const ovZoom = Math.max(
        2,
        Math.min(
          17,
          (activeMap.isOnlineTopo || activeOnlineMap) && syncedZoom
            ? Math.round(syncedZoom)
            : scaleRatio <= 10000
            ? 15
            : scaleRatio <= 25000
            ? 14
            : scaleRatio <= 50000
            ? 13
            : scaleRatio <= 100000
            ? 12
            : scaleRatio <= 250000
            ? 11
            : scaleRatio <= 1000000
            ? 8
            : scaleRatio <= 3000000
            ? 6
            : 5
        )
      );
      const overviewTiles = getOpenTopoTilesForUtmBounds(
        ovBoundsUtm,
        mapZone,
        isSouthHemi,
        ovZoom,
        effectiveOnlineProvider
      );
      for (const pt of overviewTiles) {
        getOrLoadOpenTopoTile(pt, schedulePrintTileTick);
        const resolved = resolvePrintTileWithParentFallback(
          pt,
          effectiveOnlineProvider,
          (k) => openTopoTileCache.get(k),
          isUsablePrintTileCacheEntry
        );
        if (resolved) {
          const dx = offsetX + pt.normLeft * imgW * scale;
          const dy = offsetY + pt.normTop * imgH * scale;
          const dw = pt.normWidth * imgW * scale + 0.8;
          const dh = pt.normHeight * imgH * scale + 0.8;
          try {
            if (resolved.kind === 'exact') {
              ctx.drawImage(resolved.entry.img, dx, dy, dw, dh);
            } else {
              const iw = resolved.entry.img.naturalWidth || 256;
              const ih = resolved.entry.img.naturalHeight || 256;
              ctx.drawImage(
                resolved.entry.img,
                resolved.sxNorm * iw,
                resolved.syNorm * ih,
                resolved.swNorm * iw,
                resolved.shNorm * ih,
                dx,
                dy,
                dw,
                dh
              );
            }
          } catch {
            // ignore broken frame tile
          }
          if (pt.hillshadeUrl && pt.hillshadeKey) {
            getOrLoadOpenTopoTile(
              { key: pt.hillshadeKey, url: pt.hillshadeUrl, fallbackUrl: pt.hillshadeUrl },
              schedulePrintTileTick
            );
            const hillResolved = resolvePrintTileWithParentFallback(
              { key: pt.hillshadeKey, z: pt.z, x: pt.x, y: pt.y },
              'terrain_hillshade_relief',
              (k) => openTopoTileCache.get(k),
              isUsablePrintTileCacheEntry
            );
            if (hillResolved) {
              ctx.save();
              ctx.globalCompositeOperation = 'multiply';
              ctx.globalAlpha = 0.42;
              try {
                if (hillResolved.kind === 'exact') {
                  ctx.drawImage(hillResolved.entry.img, dx, dy, dw, dh);
                } else {
                  const hiw = hillResolved.entry.img.naturalWidth || 256;
                  const hih = hillResolved.entry.img.naturalHeight || 256;
                  ctx.drawImage(
                    hillResolved.entry.img,
                    hillResolved.sxNorm * hiw,
                    hillResolved.syNorm * hih,
                    hillResolved.swNorm * hiw,
                    hillResolved.shNorm * hih,
                    dx,
                    dy,
                    dw,
                    dh
                  );
                }
              } catch {
                // ignore
              }
              ctx.restore();
            }
          }
        }
      }
      if (shouldRenderDemContoursForPrint && ovZoom >= 10) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(offsetX, offsetY, imgW * scale, imgH * scale);
        ctx.clip();
        const ovContours = getDemContourTilesForUtmBounds(
          ovBoundsUtm,
          mapZone,
          isSouthHemi,
          ovZoom,
          datum
        );
        for (const ct of ovContours) {
          const cEntry = getOrLoadDemContourTile(
            ct.z,
            ct.x,
            ct.y,
            ct.interval,
            schedulePrintTileTick
          );
          if (cEntry.status === 'loaded' && cEntry.data) {
            drawDemContourTileToContext(
              ctx,
              cEntry.data,
              offsetX + ct.normLeft * imgW * scale,
              offsetY + ct.normTop * imgH * scale,
              ct.normWidth * imgW * scale,
              ct.normHeight * imgH * scale,
              { strokeScale: 0.65 }
            );
          }
        }
        ctx.restore();
      }
    }

    // 1B. Draw Peta Raster Layer (when available, Peta Raster OVERLAYS Online Basemap!)
    if (showRasterLayer && mapImage) {
      const [rMinPx, rMaxPy] = utmToPixel(
        Math.min(rasterCalibration.upperLeftX, rasterCalibration.lowerRightX),
        Math.min(rasterCalibration.upperLeftY, rasterCalibration.lowerRightY),
        overviewCalibration
      );
      const [rMaxPx, rMinPy] = utmToPixel(
        Math.max(rasterCalibration.upperLeftX, rasterCalibration.lowerRightX),
        Math.max(rasterCalibration.upperLeftY, rasterCalibration.lowerRightY),
        overviewCalibration
      );
      const rX = offsetX + rMinPx * scale;
      const rY = offsetY + rMinPy * scale;
      const rW = (rMaxPx - rMinPx) * scale;
      const rH = (rMaxPy - rMinPy) * scale;
      ctx.save();
      ctx.globalAlpha =
        printMapSourceMode === 'raster_overlay_opentopo' && useOpenTopoBase
          ? printRasterOverlayOpacity
          : 1.0;
      ctx.drawImage(mapImage, rX, rY, rW, rH);
      ctx.restore();
    } else if (!useOpenTopoBase && mapImage) {
      ctx.drawImage(mapImage, offsetX, offsetY, imgW * scale, imgH * scale);
    }

    // 1C. Draw Areas (Polygons) on Overview Frame (1px weight, preserves dynamic color)
    if (areas && areas.length > 0) {
      for (const ar of areas) {
        if (ar.visible === false || !ar.points || ar.points.length < 3) continue;
        ctx.save();
        ctx.beginPath();
        ar.points.forEach((pt, idx) => {
          const [px, py] = utmToPixel(pt.easting, pt.northing, overviewCalibration);
          const sx = offsetX + px * scale;
          const sy = offsetY + py * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        const arFillColor = ar.fillColor || ar.color || '#FFA500';
        ctx.save();
        ctx.globalAlpha = Math.max(0.35, Math.min(0.85, ar.fillOpacity ?? 0.35));
        ctx.fillStyle = arFillColor;
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = ar.color || '#FFA500';
        ctx.lineWidth = Math.max(1, resolveLineWeight(ar));
        ctx.stroke();
        ctx.restore();
      }
    }

    // 1D. Draw Routes / Tracks on Overview Frame (preserves user-defined weight & dynamic color)
    if (routes && routes.length > 0) {
      for (const rt of routes) {
        if (rt.visible === false || !rt.points || rt.points.length < 2) continue;
        ctx.save();
        ctx.beginPath();
        rt.points.forEach((pt, idx) => {
          const [px, py] = utmToPixel(pt.easting, pt.northing, overviewCalibration);
          const sx = offsetX + px * scale;
          const sy = offsetY + py * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = rt.color || '#f59e0b';
        ctx.lineWidth = Math.max(1, resolveLineWeight(rt));
        ctx.stroke();
        ctx.restore();
      }
    }

    // 1E. Draw KML / KMZ Vector Features on Overview Frame (preserves user-defined weight & dynamic color)
    if (layers?.showKmlVectors && kmlFeatures && kmlFeatures.length > 0) {
      for (const feat of kmlFeatures) {
        if (!feat.coordinates || feat.coordinates.length === 0) continue;
        if (feat.type === 'Polygon' || feat.type === 'LineString') {
          ctx.save();
          ctx.beginPath();
          feat.coordinates.forEach(([lon, lat], idx) => {
            const [eUtm, nUtm] = latLonToUtm(lat, lon, mapZone, isSouthHemi, datum);
            const [px, py] = utmToPixel(eUtm, nUtm, overviewCalibration);
            const sx = offsetX + px * scale;
            const sy = offsetY + py * scale;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          if (feat.type === 'Polygon') {
            ctx.closePath();
            ctx.save();
            ctx.globalAlpha = Math.max(0.35, Math.min(0.85, feat.fillOpacity ?? 0.35));
            ctx.fillStyle = feat.fillColor || feat.color || '#FFA500';
            ctx.fill();
            ctx.restore();
          }
          ctx.strokeStyle = feat.color || (feat.type === 'Polygon' ? '#FFA500' : '#0ea5e9');
          ctx.lineWidth = Math.max(1, resolveLineWeight(feat));
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 1F. Draw Waypoints / Landmarks on Overview Frame
    if (showPrintWaypoints && waypoints && waypoints.length > 0) {
      for (const wp of waypoints) {
        if (wp.visible === false) continue;
        const [px, py] = utmToPixel(wp.utmEasting, wp.utmNorthing, overviewCalibration);
        const wx = offsetX + px * scale;
        const wy = offsetY + py * scale;
        if (wx < -20 || wx > w + 20 || wy < -20 || wy > h + 20) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = wp.color || '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Calculate Print Area Crop Bounds in screen coordinates
    const [minPx, maxPy] = utmToPixel(
      coverage.boundsUtm.minE,
      coverage.boundsUtm.minN,
      overviewCalibration
    );
    const [maxPx, minPy] = utmToPixel(
      coverage.boundsUtm.maxE,
      coverage.boundsUtm.maxN,
      overviewCalibration
    );

    const cropX = offsetX + minPx * scale;
    const cropY = offsetY + minPy * scale;
    const cropW = (maxPx - minPx) * scale;
    const cropH = (maxPy - minPy) * scale;

    // 3. Dim area outside the A4 Print Area Frame so the print region stands out clearly
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(cropX, cropY, cropW, cropH);
    ctx.fill('evenodd');
    ctx.restore();

    // 4. Draw Coordinate Grid & Labels INSIDE the On-Screen Print Area (UTM Northing/Easting and/or Geografis Lat/Long)
    ctx.save();
    ctx.beginPath();
    ctx.rect(cropX, cropY, cropW, cropH);
    ctx.clip();

    // 4A. UTM Northing & Easting Grid Lines on Screen
    if (showUtmGrid) {
      const utmStep =
        scaleRatio <= 10000
          ? 500
          : scaleRatio <= 35000
          ? 1000
          : scaleRatio <= 75000
          ? 2000
          : scaleRatio <= 150000
          ? 5000
          : scaleRatio <= 350000
          ? 10000
          : scaleRatio <= 1000000
          ? 50000
          : scaleRatio <= 3000000
          ? 100000
          : 250000;
      const startE = Math.ceil(coverage.boundsUtm.minE / utmStep) * utmStep;
      const startN = Math.ceil(coverage.boundsUtm.minN / utmStep) * utmStep;

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
      ctx.lineWidth = 1.3;

      let eIdx = 0;
      for (let e = startE; e <= coverage.boundsUtm.maxE; e += utmStep) {
        const [px] = utmToPixel(e, coverage.boundsUtm.minN, overviewCalibration);
        const canvasX = offsetX + px * scale;
        ctx.beginPath();
        ctx.moveTo(canvasX, cropY);
        ctx.lineTo(canvasX, cropY + cropH);
        ctx.stroke();

        // On-screen Easting label inside print area top edge (guarded away from 4 inner-corner boundary labels)
        if (canvasX > cropX + 112 && canvasX < cropX + cropW - 112) {
          const labelText = `${e}mE`;
          ctx.font = `bold 10px ${fontMonoStack}`;
          const tw = ctx.measureText(labelText).width;
          const labelTop = cropY + (eIdx % 2 === 0 ? 4 : 20);
          ctx.fillStyle = 'rgba(6, 78, 59, 0.96)';
          ctx.strokeStyle = 'rgba(167, 243, 208, 0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(canvasX - tw / 2 - 4, labelTop, tw + 8, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ecfdf5';
          ctx.fillText(labelText, canvasX - tw / 2, labelTop + 11);
          eIdx++;
        }
      }

      for (let n = startN; n <= coverage.boundsUtm.maxN; n += utmStep) {
        const [, py] = utmToPixel(coverage.boundsUtm.minE, n, overviewCalibration);
        const canvasY = offsetY + py * scale;
        ctx.beginPath();
        ctx.moveTo(cropX, canvasY);
        ctx.lineTo(cropX + cropW, canvasY);
        ctx.stroke();

        // On-screen Northing label inside print area left edge (guarded away from top & bottom inner-corner labels)
        if (canvasY > cropY + 42 && canvasY < cropY + cropH - 36) {
          const labelText = `${n}mN`;
          ctx.font = `bold 10px ${fontMonoStack}`;
          const tw = ctx.measureText(labelText).width;
          ctx.fillStyle = 'rgba(6, 78, 59, 0.96)';
          ctx.strokeStyle = 'rgba(167, 243, 208, 0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(cropX + 4, canvasY - 8, tw + 8, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ecfdf5';
          ctx.fillText(labelText, cropX + 8, canvasY + 3);
        }
      }
    }

    // 4B. Geographic Lat/Long (DMS) Graticule Lines on Screen
    if (showDmsGraticule) {
      const minLat = Math.min(ulLatLon.lat, lrLatLon.lat);
      const maxLat = Math.max(ulLatLon.lat, lrLatLon.lat);
      const minLon = Math.min(ulLatLon.lon, lrLatLon.lon);
      const maxLon = Math.max(ulLatLon.lon, lrLatLon.lon);

      const stepSec =
        scaleRatio <= 10000
          ? 15
          : scaleRatio <= 35000
          ? 30
          : scaleRatio <= 75000
          ? 60
          : scaleRatio <= 150000
          ? 120
          : scaleRatio <= 350000
          ? 300
          : scaleRatio <= 1000000
          ? 600
          : scaleRatio <= 3000000
          ? 1800
          : 3600;
      const startLonSec = Math.ceil((minLon * 3600) / stepSec) * stepSec;
      const endLonSec = Math.min(
        Math.floor((maxLon * 3600) / stepSec) * stepSec,
        startLonSec + stepSec * 120
      );
      const startLatSec = Math.ceil((minLat * 3600) / stepSec) * stepSec;
      const endLatSec = Math.min(
        Math.floor((maxLat * 3600) / stepSec) * stepSec,
        startLatSec + stepSec * 120
      );

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.4;

      let lonIdx = 0;
      for (let lonSec = startLonSec; lonSec <= endLonSec; lonSec += stepSec) {
        const lonDeg = lonSec / 3600;
        const [eUtm, nUtm] = latLonToUtm(centerLatLon.lat, lonDeg, mapZone, isSouthHemi, datum);
        const [px] = utmToPixel(eUtm, nUtm, overviewCalibration);
        const canvasX = offsetX + px * scale;

        ctx.beginPath();
        ctx.moveTo(canvasX, cropY);
        ctx.lineTo(canvasX, cropY + cropH);
        ctx.stroke();

        if (canvasX > cropX + 34 && canvasX < cropX + cropW - 34) {
          const labelText = formatArcSecDms(lonSec, false);
          ctx.font = `bold 9.5px ${fontMonoStack}`;
          const tw = ctx.measureText(labelText).width;
          const labelY = cropY + cropH - (lonIdx % 2 === 0 ? 17 : 33);
          ctx.fillStyle = 'rgba(12, 74, 110, 0.96)';
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(canvasX - tw / 2 - 4, labelY, tw + 8, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f0f9ff';
          ctx.fillText(labelText, canvasX - tw / 2, labelY + 11);
          lonIdx++;
        }
      }

      for (let latSec = startLatSec; latSec <= endLatSec; latSec += stepSec) {
        const latDeg = latSec / 3600;
        const [eUtm, nUtm] = latLonToUtm(latDeg, centerLatLon.lon, mapZone, isSouthHemi, datum);
        const [, py] = utmToPixel(eUtm, nUtm, overviewCalibration);
        const canvasY = offsetY + py * scale;

        ctx.beginPath();
        ctx.moveTo(cropX, canvasY);
        ctx.lineTo(cropX + cropW, canvasY);
        ctx.stroke();

        if (canvasY > cropY + 42 && canvasY < cropY + cropH - 36) {
          const labelText = formatArcSecDms(latSec, true);
          ctx.font = `bold 9.5px ${fontMonoStack}`;
          const tw = ctx.measureText(labelText).width;
          const labelX = cropX + cropW - tw - 12;
          ctx.fillStyle = 'rgba(12, 74, 110, 0.96)';
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(labelX, canvasY - 8, tw + 8, 15, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f0f9ff';
          ctx.fillText(labelText, labelX + 4, canvasY + 3);
        }
      }
    }

    // 4C. Draw Inner-Corner Boundary Coordinates inside the On-Screen Overview Crop Frame (Smaller than Graticule font, High-Contrast Bold + Halo/Shadow)
    if (coordDisplayMode !== 'NONE' && cropW > 90 && cropH > 70) {
      const ovCorners = getPrintCornerCoordinates(
        coverage.boundsUtm,
        mapZone,
        isSouthHemi,
        datum,
        coordDisplayMode
      );
      // Main overview graticule labels are 9.5px–10px; corner font is smaller (8.5px) with extra-bold weight & shadow/halo
      const ovFontPx = 8.5;
      const ovLineStep = ovFontPx + 3;
      const ovPad = 10;
      ctx.font = `${ovCorners.fontWeight} ${ovFontPx}px ${fontMonoStack}`;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      const drawOvHalo = (txt: string, tx: number, ty: number, col: string) => {
        ctx.save();
        ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
        ctx.shadowBlur = 2.5;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.96)';
        ctx.lineWidth = 3.6;
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = col;
        ctx.fillText(txt, tx, ty);
        ctx.restore();
      };

      const ovCol = coordDisplayMode === 'GEO' ? '#bae6fd' : '#a7f3d0';

      // Horizontal Northing/Lat at 4 inner corners
      if (ovCorners.nw.horizontalTexts[0]) {
        ctx.textAlign = 'left';
        drawOvHalo(ovCorners.nw.horizontalTexts[0], cropX + ovPad, cropY + ovLineStep, ovCol);
      }
      if (ovCorners.ne.horizontalTexts[0]) {
        ctx.textAlign = 'right';
        drawOvHalo(
          ovCorners.ne.horizontalTexts[0],
          cropX + cropW - ovPad,
          cropY + ovLineStep,
          ovCol
        );
      }
      if (ovCorners.sw.horizontalTexts[0]) {
        ctx.textAlign = 'left';
        drawOvHalo(
          ovCorners.sw.horizontalTexts[0],
          cropX + ovPad,
          cropY + cropH - 6,
          ovCol
        );
      }
      if (ovCorners.se.horizontalTexts[0]) {
        ctx.textAlign = 'right';
        drawOvHalo(
          ovCorners.se.horizontalTexts[0],
          cropX + cropW - ovPad,
          cropY + cropH - 6,
          ovCol
        );
      }
      ctx.textAlign = 'left';
    }

    ctx.restore();

    // 5. Draw A4 Print Area Frame Border & Corner Grab Handles
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cropX, cropY, cropW, cropH);

    // Outer dashed paper guide
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cropX - 3, cropY - 3, cropW + 6, cropH + 6);
    ctx.setLineDash([]);

    // Corner handles
    const corners = [
      [cropX, cropY],
      [cropX + cropW, cropY],
      [cropX, cropY + cropH],
      [cropX + cropW, cropY + cropH],
    ];
    ctx.fillStyle = '#f59e0b';
    corners.forEach(([cx, cy]) => {
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    });

    // 6. Draw Center Crosshair & Drag Indicator
    const [cPx, cPy] = utmToPixel(cropCenterUtm[0], cropCenterUtm[1], overviewCalibration);
    const centerX = offsetX + cPx * scale;
    const centerY = offsetY + cPy * scale;

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5, 0, 2 * Math.PI);
    ctx.moveTo(centerX - 11, centerY);
    ctx.lineTo(centerX + 11, centerY);
    ctx.moveTo(centerX, centerY - 11);
    ctx.lineTo(centerX, centerY + 11);
    ctx.stroke();

    // 7. Header Badge on Top of the Print Area Frame
    const badgeText = `AREA CETAK ${paperSize} (${orientation.toUpperCase()}) • 1:${scaleRatio.toLocaleString()} • ${(
      coverage.groundWidthMeters / 1000
    ).toFixed(1)}×${(coverage.groundHeightMeters / 1000).toFixed(1)} km`;
    ctx.font = `bold 11px ${fontPrimaryStack}`;
    const textW = ctx.measureText(badgeText).width;
    const badgeX = Math.max(6, Math.min(w - textW - 20, cropX));
    const badgeY = Math.max(24, cropY - 6);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY - 19, textW + 16, 21, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillText(badgeText, badgeX + 8, badgeY - 5);
    ctx.restore();
  }, [
    mapImage,
    activeMap,
    activeOnlineMap,
    overviewCalibration,
    rasterCalibration,
    hasMainRasterOverlay,
    effectiveOnlineProvider,
    syncedZoom,
    coverage,
    paperSize,
    orientation,
    scaleRatio,
    cropCenterUtm,
    showUtmGrid,
    showDmsGraticule,
    ulLatLon,
    lrLatLon,
    centerLatLon,
    mapZone,
    isSouthHemi,
    datum,
    overviewZoom,
    overviewPan,
    frameCanvasSize,
    fontPrimaryStack,
    fontMonoStack,
    printMapSourceMode,
    printRasterOverlayOpacity,
    isOnline,
    printTileTick,
    routes,
    areas,
    kmlFeatures,
    waypoints,
    showPrintWaypoints,
    layers?.showKmlVectors,
    shouldRenderDemContoursForPrint,
  ]);

  // ============================================================================
  // 2. RENDER ULTRA-HIGH-RESOLUTION A4 / A3 PRINT LAYOUT CANVAS (300/450/600 DPI LOSSLESS)
  // ============================================================================
  const printDims = useMemo(
    () => calculateHighDpiPrintDimensions(orientation, printDpi, paperSize),
    [orientation, printDpi, paperSize]
  );

  const drawPrintPreview = useCallback((
    forHighDpiExport: boolean = false,
    overrideZoom?: number,
    overrideTiles?: OpenTopoPrintTileSpec[],
    targetCanvas?: HTMLCanvasElement,
    vectorMultiplier: number = 1.0,
    basemapOnly: boolean = false
  ) => {
    const canvas = targetCanvas || printCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Base logical A4/A3 layout units (A4: 1754x1240, A3: 2480x1754)
    // On-screen interactive preview uses 1x logical scale for instant 60fps responsiveness;
    // High-DPI exports apply safeMultiplier to proportionally supersample container dimensions for Zoom 15+ forcing.
    const isLand = orientation === 'landscape';
    const canvasW = printDims.baseWidthPx;
    const canvasH = printDims.baseHeightPx;
    const safeMultiplier = vectorMultiplier > 0 ? vectorMultiplier : 1.0;
    const hasExplicitTargetSize = Boolean(
      targetCanvas && forHighDpiExport && targetCanvas.width > 0 && targetCanvas.height > 0
    );
    const targetPixelW = hasExplicitTargetSize
      ? targetCanvas!.width
      : forHighDpiExport
      ? Math.round(printDims.widthPx * safeMultiplier)
      : canvasW;
    const targetPixelH = hasExplicitTargetSize
      ? targetCanvas!.height
      : forHighDpiExport
      ? Math.round(printDims.heightPx * safeMultiplier)
      : canvasH;
    const activeScaleX = forHighDpiExport ? targetPixelW / canvasW : 1;
    const activeScaleY = forHighDpiExport ? targetPixelH / canvasH : 1;

    if (canvas.width !== targetPixelW) canvas.width = targetPixelW;
    if (canvas.height !== targetPixelH) canvas.height = targetPixelH;

    ctx.save();
    ctx.scale(activeScaleX, activeScaleY);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Helper for crisp, high-legibility font sizing with white stroke halo
    const fp = (sizePx: number, weight: string = 'bold', mono: boolean = false) =>
      `${weight} ${Number((sizePx * fontScaleMul).toFixed(1))}px ${
        mono ? fontMonoStack : fontPrimaryStack
      }`;

    const drawHaloText = (
      text: string,
      x: number,
      y: number,
      fillColor: string,
      haloColor: string = '#ffffff',
      haloWidth: number = 4
    ) => {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = haloWidth;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = fillColor;
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    // 1. Fill A4 paper sheet background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Outer page margin & collar space for Northing/Easting and Lat/Long labels
    const outerMarginPx = 38;
    const collarSizePx = 36; // Dedicated neatline collar for coordinate labels on all 4 sides

    // Top Header / Title Block (Minimalist: LandNav Logo + Title/Subtitle on left, Sheet Number on right; fixed 62px height)
    const headerHeight = 62;
    const headerW = canvasW - 2 * outerMarginPx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(outerMarginPx, outerMarginPx, headerW, headerHeight);

    const displayTitle =
      mapTitle.trim() || `PETA TOPOGRAFI ${activeMap.title.toUpperCase()}`;
    const displaySubtitle =
      mapSubtitle.trim() ||
      `LEMBAR PETA CETAK ${paperSize}`;
    const displaySheetNumber = sheetNumber.trim() || 'LEMBAR 5087-IV';

    // Render LandNav.png logo fitted cleanly inside the 62px header bar (54x54px badge)
    const logoSize = 54;
    const logoX = outerMarginPx + 6;
    const logoY = outerMarginPx + 4;
    if (logoImage) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(logoX, logoY, logoSize, logoSize, 5);
      ctx.fill();
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImage, logoX + 1, logoY + 1, logoSize - 2, logoSize - 2);
      ctx.restore();

      // Subtle vertical separator between logo and title text
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(logoX + logoSize + 8, outerMarginPx + 10);
      ctx.lineTo(logoX + logoSize + 8, outerMarginPx + headerHeight - 10);
      ctx.stroke();
    }

    const titleStartX = logoImage ? logoX + logoSize + 18 : outerMarginPx + 16;
    const rightColReserve = isLand ? 235 : 195;
    const maxHeaderLeftW = headerW - (titleStartX - outerMarginPx) - rightColReserve;

    ctx.fillStyle = '#ffffff';
    ctx.font = fp(isLand ? 20.5 : 17.5, 'bold', false);
    ctx.fillText(displayTitle, titleStartX, outerMarginPx + 27, maxHeaderLeftW);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = fp(isLand ? 12 : 11, 'bold', false);
    ctx.fillText(displaySubtitle, titleStartX, outerMarginPx + 47, maxHeaderLeftW);

    ctx.fillStyle = '#fbbf24';
    ctx.font = fp(isLand ? 14.5 : 13, 'bold', true);
    ctx.textAlign = 'right';
    ctx.fillText(
      displaySheetNumber,
      canvasW - outerMarginPx - 16,
      outerMarginPx + 36,
      rightColReserve - 20
    );
    ctx.textAlign = 'left';

    // Map Body Frame (Inside the Coordinate Collar)
    const footerHeight = isLand ? 168 : 178;
    const mapLeft = outerMarginPx + collarSizePx;
    const mapTop = outerMarginPx + headerHeight + 6 + collarSizePx;
    const mapWidth = canvasW - 2 * (outerMarginPx + collarSizePx);
    const mapHeight =
      canvasH - mapTop - outerMarginPx - footerHeight - collarSizePx;

    // White collar background band around map
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(
      mapLeft - collarSizePx,
      mapTop - collarSizePx,
      mapWidth + 2 * collarSizePx,
      mapHeight + 2 * collarSizePx
    );

    // Calculate raster pixel bounds for the selected crop region
    const [minPx, maxPy] = utmToPixel(
      coverage.boundsUtm.minE,
      coverage.boundsUtm.minN,
      rasterCalibration
    );
    const [maxPx, minPy] = utmToPixel(
      coverage.boundsUtm.maxE,
      coverage.boundsUtm.maxN,
      rasterCalibration
    );

    const cropW_px = maxPx - minPx;
    const cropH_px = maxPy - minPy;

    // 2. Draw Map Body: OpenTopoMap Base Layer and/or Calibrated Raster Overlay
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapLeft, mapTop, mapWidth, mapHeight);
    ctx.clip();

    // Fill light background in case user drags slightly past raster edge
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(mapLeft, mapTop, mapWidth, mapHeight);

    const scaleX = mapWidth / (cropW_px || 1);
    const scaleY = mapHeight / (cropH_px || 1);
    const drawX = mapLeft - minPx * scaleX;
    const drawY = mapTop - minPy * scaleY;
    const logicalImgW =
      rasterCalibration.widthPixels ||
      activeRasterMap?.dimensions?.w ||
      activeMap.dimensions.w ||
      mapImage?.naturalWidth ||
      2519;
    const logicalImgH =
      rasterCalibration.heightPixels ||
      activeRasterMap?.dimensions?.h ||
      activeMap.dimensions.h ||
      mapImage?.naturalHeight ||
      3779;
    const drawW = logicalImgW * scaleX;
    const drawH = logicalImgH * scaleY;

    const useOpenTopoForPrint =
      (isOnline || openTopoTileCache.size > 0) &&
      (printMapSourceMode === 'opentopo_only' ||
        printMapSourceMode === 'raster_overlay_opentopo' ||
        !mapImage);
    const showRasterForPrint =
      printMapSourceMode !== 'opentopo_only' && hasMainRasterOverlay && Boolean(mapImage);
    const renderedCanvasProjectionMode: 'EPSG:3857' | 'UTM' =
      useOpenTopoForPrint || rasterCalibration.projectionMode === 'EPSG:3857'
        ? 'EPSG:3857'
        : 'UTM';
    const canvasGeoBounds = resolvePrintCanvasGeodeticBounds(
      coverage.boundsUtm,
      mapZone,
      isSouthHemi,
      datum,
      renderedCanvasProjectionMode
    );

    // 2A. Draw Online Basemap Slippy Tiles as Base Layer inside the A4 Neatline
    if (useOpenTopoForPrint) {
      const providerMaxNativeZoom = getProviderMaxNativeZoom(effectiveOnlineProvider);
      let preferredZoom: number;
      if (overrideZoom !== undefined) {
        preferredZoom = Math.min(providerMaxNativeZoom, overrideZoom);
      } else if (forHighDpiExport) {
        const highDpiZoomOffset = Math.max(1, Math.round(Math.log2(printDims.dpiScale)));
        if ((activeMap.isOnlineTopo || activeOnlineMap) && syncedZoom) {
          const zoomDelta = Math.log2(
            (printDims.mapFrameLogical.width * printDims.dpiScale) / (mainMapDimensions?.width || 1200)
          );
          preferredZoom = Math.max(2, Math.min(providerMaxNativeZoom, Math.round(syncedZoom + zoomDelta)));
        } else {
          const baseTacticalZoom = scaleRatio <= 10000 ? 16 : scaleRatio <= 25000 ? 15 : 14;
          preferredZoom = Math.min(providerMaxNativeZoom, baseTacticalZoom + highDpiZoomOffset);
        }
      } else if ((activeMap.isOnlineTopo || activeOnlineMap) && syncedZoom) {
        const zoomDelta = mainMapDimensions?.width
          ? Math.log2(mapWidth / mainMapDimensions.width)
          : 0;
        preferredZoom = Math.max(2, Math.min(providerMaxNativeZoom, Math.round(syncedZoom + zoomDelta)));
      } else {
        preferredZoom = Math.min(
          providerMaxNativeZoom,
          scaleRatio <= 10000
            ? 16
            : scaleRatio <= 25000
            ? 15
            : scaleRatio <= 50000
            ? 14
            : scaleRatio <= 100000
            ? 13
            : scaleRatio <= 250000
            ? 12
            : scaleRatio <= 1000000
            ? 9
            : scaleRatio <= 3000000
            ? 7
            : 5
        );
      }
      const printTiles =
        overrideTiles && overrideTiles.length > 0
          ? overrideTiles
          : getOpenTopoTilesForUtmBounds(
              coverage.boundsUtm,
              mapZone,
              isSouthHemi,
              preferredZoom,
              effectiveOnlineProvider,
              forHighDpiExport ? 256 : 49,
              undefined,
              datum
            );

      let anyTileLoaded = false;
      type ResolvedTileItem = {
        pt: OpenTopoPrintTileSpec;
        resolved: NonNullable<
          ReturnType<
            typeof resolvePrintTileWithParentFallback<{
              status: 'loading' | 'loaded' | 'error';
              img: HTMLImageElement;
            }>
          >
        >;
      };
      const loadedPrintTiles: ResolvedTileItem[] = [];
      let exactTileNaturalSize = 256;

      for (const pt of printTiles) {
        getOrLoadOpenTopoTile(pt, schedulePrintTileTick);
        const resolved = resolvePrintTileWithParentFallback(
          pt,
          effectiveOnlineProvider,
          (k) => openTopoTileCache.get(k),
          isUsablePrintTileCacheEntry
        );
        if (resolved) {
          anyTileLoaded = true;
          if (resolved.kind === 'exact' && resolved.entry.img.naturalWidth > 0) {
            exactTileNaturalSize = resolved.entry.img.naturalWidth;
          }
          loadedPrintTiles.push({ pt, resolved });
        }
      }

      if (loadedPrintTiles.length > 0 && printTiles.length > 0) {
        let minTx = Infinity;
        let maxTx = -Infinity;
        let minTy = Infinity;
        let maxTy = -Infinity;
        for (const pt of printTiles) {
          if (pt.x < minTx) minTx = pt.x;
          if (pt.x > maxTx) maxTx = pt.x;
          if (pt.y < minTy) minTy = pt.y;
          if (pt.y > maxTy) maxTy = pt.y;
        }
        const tileZ = printTiles[0].z;
        const tileSize = exactTileNaturalSize || 256;
        const mosaicW = (maxTx - minTx + 1) * tileSize;
        const mosaicH = (maxTy - minTy + 1) * tileSize;
        const tileGeoBounds = resolvePrintCanvasGeodeticBounds(
          coverage.boundsUtm,
          mapZone,
          isSouthHemi,
          datum,
          'EPSG:3857'
        );

        let drewViaMosaic = false;
        if (
          mosaicW > 0 &&
          mosaicH > 0 &&
          mosaicW <= 6144 &&
          mosaicH <= 6144 &&
          typeof document !== 'undefined'
        ) {
          const mosaicCanvas = document.createElement('canvas');
          mosaicCanvas.width = mosaicW;
          mosaicCanvas.height = mosaicH;
          try {
            const mosaicCtx = mosaicCanvas.getContext('2d');
            if (mosaicCtx) {
              for (const { pt, resolved } of loadedPrintTiles) {
                const txPx = (pt.x - minTx) * tileSize;
                const tyPx = (pt.y - minTy) * tileSize;
                try {
                  if (resolved.kind === 'exact') {
                    mosaicCtx.imageSmoothingEnabled = false;
                    mosaicCtx.drawImage(resolved.entry.img, txPx, tyPx, tileSize, tileSize);
                  } else {
                    const iw = resolved.entry.img.naturalWidth || 256;
                    const ih = resolved.entry.img.naturalHeight || 256;
                    mosaicCtx.imageSmoothingEnabled = true;
                    mosaicCtx.imageSmoothingQuality = 'high';
                    mosaicCtx.drawImage(
                      resolved.entry.img,
                      resolved.sxNorm * iw,
                      resolved.syNorm * ih,
                      resolved.swNorm * iw,
                      resolved.shNorm * ih,
                      txPx,
                      tyPx,
                      tileSize,
                      tileSize
                    );
                  }
                } catch {
                  // skip individual bad tile without blanking mosaic
                }
                if (pt.hillshadeUrl && pt.hillshadeKey) {
                  getOrLoadOpenTopoTile(
                    { key: pt.hillshadeKey, url: pt.hillshadeUrl, fallbackUrl: pt.hillshadeUrl },
                    schedulePrintTileTick
                  );
                  const hillResolved = resolvePrintTileWithParentFallback(
                    { key: pt.hillshadeKey, z: pt.z, x: pt.x, y: pt.y },
                    'terrain_hillshade_relief',
                    (k) => openTopoTileCache.get(k),
                    isUsablePrintTileCacheEntry
                  );
                  if (hillResolved) {
                    mosaicCtx.save();
                    mosaicCtx.globalCompositeOperation = 'multiply';
                    mosaicCtx.globalAlpha = 0.42;
                    try {
                      if (hillResolved.kind === 'exact') {
                        mosaicCtx.drawImage(hillResolved.entry.img, txPx, tyPx, tileSize, tileSize);
                      } else {
                        const hiw = hillResolved.entry.img.naturalWidth || 256;
                        const hih = hillResolved.entry.img.naturalHeight || 256;
                        mosaicCtx.drawImage(
                          hillResolved.entry.img,
                          hillResolved.sxNorm * hiw,
                          hillResolved.syNorm * hih,
                          hillResolved.swNorm * hiw,
                          hillResolved.shNorm * hih,
                          txPx,
                          tyPx,
                          tileSize,
                          tileSize
                        );
                      }
                    } catch {
                      // ignore
                    }
                    mosaicCtx.restore();
                  }
                }
              }
              const worldTiles = Math.pow(2, tileZ);
              const srcX = (tileGeoBounds.mercatorNorm.minX * worldTiles - minTx) * tileSize;
              const srcY = (tileGeoBounds.mercatorNorm.minY * worldTiles - minTy) * tileSize;
              const srcW = tileGeoBounds.mercatorNorm.spanX * worldTiles * tileSize;
              const srcH = tileGeoBounds.mercatorNorm.spanY * worldTiles * tileSize;

              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(
                mosaicCanvas,
                srcX,
                srcY,
                srcW,
                srcH,
                mapLeft,
                mapTop,
                mapWidth,
                mapHeight
              );
              ctx.restore();
              drewViaMosaic = true;
            }
          } catch {
            drewViaMosaic = false;
          } finally {
            mosaicCanvas.width = 0;
            mosaicCanvas.height = 0;
          }
        }

        if (!drewViaMosaic) {
          // Safe fallback (>6144px mosaic): shared integer boundary edges prevent sub-pixel white seams
          for (const { pt, resolved } of loadedPrintTiles) {
            const rawX0 = (mapLeft + pt.normLeft * mapWidth) * activeScaleX;
            const rawX1 = (mapLeft + (pt.normLeft + pt.normWidth) * mapWidth) * activeScaleX;
            const rawY0 = (mapTop + pt.normTop * mapHeight) * activeScaleY;
            const rawY1 = (mapTop + (pt.normTop + pt.normHeight) * mapHeight) * activeScaleY;
            const x0 = Math.floor(rawX0);
            const x1 = Math.ceil(rawX1);
            const y0 = Math.floor(rawY0);
            const y1 = Math.ceil(rawY1);
            const dx = x0 / activeScaleX;
            const dy = y0 / activeScaleY;
            const dw = (x1 - x0) / activeScaleX;
            const dh = (y1 - y0) / activeScaleY;
            try {
              if (resolved.kind === 'exact') {
                ctx.drawImage(resolved.entry.img, dx, dy, dw, dh);
              } else {
                const iw = resolved.entry.img.naturalWidth || 256;
                const ih = resolved.entry.img.naturalHeight || 256;
                ctx.drawImage(
                  resolved.entry.img,
                  resolved.sxNorm * iw,
                  resolved.syNorm * ih,
                  resolved.swNorm * iw,
                  resolved.shNorm * ih,
                  dx,
                  dy,
                  dw,
                  dh
                );
              }
            } catch {
              // ignore individual broken tile
            }
            if (pt.hillshadeUrl && pt.hillshadeKey) {
              getOrLoadOpenTopoTile(
                { key: pt.hillshadeKey, url: pt.hillshadeUrl, fallbackUrl: pt.hillshadeUrl },
                schedulePrintTileTick
              );
              const hillResolved = resolvePrintTileWithParentFallback(
                { key: pt.hillshadeKey, z: pt.z, x: pt.x, y: pt.y },
                'terrain_hillshade_relief',
                (k) => openTopoTileCache.get(k),
                isUsablePrintTileCacheEntry
              );
              if (hillResolved) {
                ctx.save();
                ctx.globalCompositeOperation = 'multiply';
                ctx.globalAlpha = 0.42;
                try {
                  if (hillResolved.kind === 'exact') {
                    ctx.drawImage(hillResolved.entry.img, dx, dy, dw, dh);
                  } else {
                    const hiw = hillResolved.entry.img.naturalWidth || 256;
                    const hih = hillResolved.entry.img.naturalHeight || 256;
                    ctx.drawImage(
                      hillResolved.entry.img,
                      hillResolved.sxNorm * hiw,
                      hillResolved.syNorm * hih,
                      hillResolved.swNorm * hiw,
                      hillResolved.shNorm * hih,
                      dx,
                      dy,
                      dw,
                      dh
                    );
                  }
                } catch {
                  // ignore
                }
                ctx.restore();
              }
            }
          }
        }
      }

      // While tiles are still streaming in 'opentopo_only' mode, show light raster fallback if available
      if (!anyTileLoaded && !showRasterForPrint && mapImage) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.drawImage(mapImage, drawX, drawY, drawW, drawH);
        ctx.restore();
      }

      // 2A-Contours. Dynamic DEM contour lines + mdpl elevation labels clipped cleanly inside print neatline
      if (shouldRenderDemContoursForPrint) {
        const printContours = getDemContourTilesForUtmBounds(
          coverage.boundsUtm,
          mapZone,
          isSouthHemi,
          preferredZoom,
          datum
        );
        if (printContours.length > 0) {
          const contourLabels: ProjectedContourLabelCandidate[] = [];
          const contourStrokeScale = 0.85;
          for (const ct of printContours) {
            const cEntry = getOrLoadDemContourTile(
              ct.z,
              ct.x,
              ct.y,
              ct.interval,
              schedulePrintTileTick
            );
            if (cEntry.status === 'loaded' && cEntry.data) {
              drawDemContourTileToContext(
                ctx,
                cEntry.data,
                mapLeft + ct.normLeft * mapWidth,
                mapTop + ct.normTop * mapHeight,
                ct.normWidth * mapWidth,
                ct.normHeight * mapHeight,
                {
                  strokeScale: contourStrokeScale,
                  collectLabels: contourLabels,
                }
              );
            }
          }
          if (contourLabels.length > 0) {
            drawDemContourLabels(ctx, contourLabels, {
              fontScale: 0.82 * fontScaleMul,
              minSpacingPx: 110,
              bounds: {
                left: mapLeft,
                top: mapTop,
                right: mapLeft + mapWidth,
                bottom: mapTop + mapHeight,
              },
            });
          }
        }
      }
    }

    // 2B. Draw Peta Raster Layer (When available, Peta Raster OVERLAYS Peta OpenTopoMap!)
    if (showRasterForPrint && mapImage) {
      ctx.save();
      ctx.globalAlpha =
        printMapSourceMode === 'raster_overlay_opentopo' && useOpenTopoForPrint
          ? printRasterOverlayOpacity
          : 1.0;
      ctx.drawImage(mapImage, drawX, drawY, drawW, drawH);

      // Draw crisp boundary line if Raster Map partially covers the A4 sheet over OpenTopoMap
      if (printMapSourceMode === 'raster_overlay_opentopo' && useOpenTopoForPrint) {
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(drawX, drawY, drawW, drawH);
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else if (!useOpenTopoForPrint && mapImage) {
      ctx.drawImage(mapImage, drawX, drawY, drawW, drawH);
    }

    // 2B-CLARITY: When "Pertajam untuk Cetak Kertas (Enhance for Paper Print)" is ON during high-DPI export,
    // apply a subtle print-clarity pass (~1.10 contrast + mild 3x3 unsharp mask) strictly to the stitched basemap canvas region.
    if (forHighDpiExport && enhanceForPaperPrint) {
      applyPaperPrintClarityToCanvasRegion(
        ctx,
        Math.round(mapLeft * activeScaleX),
        Math.round(mapTop * activeScaleY),
        Math.round(mapWidth * activeScaleX),
        Math.round(mapHeight * activeScaleY),
        {
          contrast: PAPER_PRINT_CLARITY_DEFAULT_CONTRAST,
          sharpenAmount: PAPER_PRINT_CLARITY_DEFAULT_SHARPEN,
        }
      );
    }

    // For GeoPDF native vector export, stop here after rendering the pure stitched basemap
    // so all grids, coordinate numbers, neatline, headers, scalebars, north diagram, legend, and routes
    // are rendered exclusively as crisp native jsPDF vectors without raster duplication.
    if (basemapOnly) {
      ctx.restore();
      ctx.restore();
      return;
    }

    // 2C. Draw Areas (Polygons from KML/GPX/CAD - proportionally scaled border weight)
    if (areas && areas.length > 0) {
      const logicalPrintScaleFactor = calculatePrintStrokeScaleFactor(150, STANDARD_SCREEN_DPI);
      for (const ar of areas) {
        if (ar.visible === false || !ar.points || ar.points.length < 3) continue;
        ctx.save();
        ctx.beginPath();
        let anyVisible = false;
        ar.points.forEach((pt, idx) => {
          const [normX, normY] = projectUtmToPrintNeatlineNorm(
            pt.easting,
            pt.northing,
            coverage.boundsUtm,
            canvasGeoBounds,
            mapZone,
            isSouthHemi,
            datum,
            renderedCanvasProjectionMode
          );
          const sx = mapLeft + normX * mapWidth;
          const sy = mapTop + normY * mapHeight;
          if (normX >= -0.15 && normX <= 1.15 && normY >= -0.15 && normY <= 1.15) {
            anyVisible = true;
          }
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        if (anyVisible) {
          ctx.save();
          ctx.globalAlpha = Math.max(0.35, Math.min(0.85, ar.fillOpacity ?? 0.35));
          ctx.fillStyle = ar.fillColor || ar.color || '#FFA500';
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = ar.color || '#FFA500';
          ctx.lineWidth = Math.max(1, Math.round(resolveLineWeight(ar) * logicalPrintScaleFactor * 10) / 10);
          ctx.stroke();

          // Centroid badge label
          const cE = ar.centroidUtm ? ar.centroidUtm[0] : (ar.points.reduce((s, p) => s + p.easting, 0) / ar.points.length);
          const cN = ar.centroidUtm ? ar.centroidUtm[1] : (ar.points.reduce((s, p) => s + p.northing, 0) / ar.points.length);
          const [cNormX, cNormY] = projectUtmToPrintNeatlineNorm(
            cE,
            cN,
            coverage.boundsUtm,
            canvasGeoBounds,
            mapZone,
            isSouthHemi,
            datum,
            renderedCanvasProjectionMode
          );
          if (cNormX >= 0.05 && cNormX <= 0.95 && cNormY >= 0.05 && cNormY <= 0.95) {
            const csx = mapLeft + cNormX * mapWidth;
            const csy = mapTop + cNormY * mapHeight;
            const arText = ar.areaHectares ? `${ar.name} (${ar.areaHectares.toFixed(1)} ha)` : ar.name;
            ctx.font = fp(11.5, 'bold', false);
            drawHaloText(arText, csx, csy, ar.color || '#065f46', '#ffffff', 4);
          }
        }
        ctx.restore();
      }
    }

    // 2D. Draw Routes / Tracks (3-Color Slope-Graded Polylines + Crisp Casing matching Main Map & GeoPDF)
    if (routes && routes.length > 0) {
      const projectRoutePointToPx = (pt: {
        easting: number;
        northing: number;
        lat?: number;
        lon?: number;
        lng?: number;
      }): { sx: number; sy: number; normX: number; normY: number } => {
        const latVal = pt.lat;
        const lonVal = pt.lon ?? pt.lng;
        const [normX, normY] =
          renderedCanvasProjectionMode === 'EPSG:3857' &&
          typeof latVal === 'number' &&
          Number.isFinite(latVal) &&
          typeof lonVal === 'number' &&
          Number.isFinite(lonVal)
            ? projectLatLonToPrintNeatlineNorm(
                latVal,
                lonVal,
                coverage.boundsUtm,
                canvasGeoBounds,
                mapZone,
                isSouthHemi,
                datum,
                'EPSG:3857'
              )
            : projectUtmToPrintNeatlineNorm(
                pt.easting,
                pt.northing,
                coverage.boundsUtm,
                canvasGeoBounds,
                mapZone,
                isSouthHemi,
                datum,
                renderedCanvasProjectionMode
              );
        return {
          sx: mapLeft + normX * mapWidth,
          sy: mapTop + normY * mapHeight,
          normX,
          normY,
        };
      };

      for (const rt of routes) {
        if (rt.visible === false || !rt.points || rt.points.length < 2) continue;
        const layerStyle = rightMapInstanceRef.current.getLayerById?.(rt.id)?.getStyle();
        const strokeSpec = resolvePrintRouteStrokeSpec(rt);
        const fallbackColor = layerStyle?.color || rt.color || '#ef4444';
        const slopeRuns = resolvePrintRouteSlopeRuns(rt, fallbackColor);

        ctx.save();
        let anyVisible = false;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([]);

        if (slopeRuns.length > 0) {
          const projectedRuns = slopeRuns.map((run) => {
            const ptsPx = run.points.map((p) => {
              const res = projectRoutePointToPx(p);
              if (res.normX >= -0.15 && res.normX <= 1.15 && res.normY >= -0.15 && res.normY <= 1.15) {
                anyVisible = true;
              }
              return res;
            });
            return { colorHex: run.colorHex || fallbackColor, ptsPx };
          });

          if (anyVisible) {
            const casingPts = projectedRuns.flatMap((run, rIdx) =>
              rIdx === 0 ? run.ptsPx : run.ptsPx.slice(1)
            );
            if (casingPts.length >= 2) {
              ctx.save();
              ctx.globalAlpha = TRACK_BASE_CASING_OPACITY;
              ctx.beginPath();
              casingPts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
              );
              ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
              ctx.lineWidth = strokeSpec.casingLogicalPx;
              ctx.stroke();
              ctx.restore();
            }

            ctx.lineWidth = strokeSpec.innerLogicalPx;
            for (const run of projectedRuns) {
              if (run.ptsPx.length < 2) continue;
              ctx.beginPath();
              run.ptsPx.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
              );
              ctx.strokeStyle = run.colorHex;
              ctx.stroke();
            }
          }
        } else {
          const ptsPx = rt.points.map((pt) => {
            const res = projectRoutePointToPx(pt);
            if (res.normX >= -0.15 && res.normX <= 1.15 && res.normY >= -0.15 && res.normY <= 1.15) {
              anyVisible = true;
            }
            return res;
          });

          if (anyVisible) {
            ctx.save();
            ctx.globalAlpha = TRACK_BASE_CASING_OPACITY;
            ctx.beginPath();
            ptsPx.forEach((p, idx) =>
              idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
            );
            ctx.strokeStyle = TRACK_BASE_CASING_COLOR;
            ctx.lineWidth = strokeSpec.casingLogicalPx;
            ctx.stroke();
            ctx.restore();

            ctx.beginPath();
            ptsPx.forEach((p, idx) =>
              idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
            );
            ctx.strokeStyle = fallbackColor;
            ctx.lineWidth = strokeSpec.innerLogicalPx;
            ctx.stroke();
          }
        }

        if (anyVisible) {
          // Route label at start point
          const firstPt = rt.points[0];
          const [fNormX, fNormY] = projectUtmToPrintNeatlineNorm(
            firstPt.easting,
            firstPt.northing,
            coverage.boundsUtm,
            canvasGeoBounds,
            mapZone,
            isSouthHemi,
            datum,
            renderedCanvasProjectionMode
          );
          if (fNormX >= 0.03 && fNormX <= 0.97 && fNormY >= 0.03 && fNormY <= 0.97) {
            const fsx = mapLeft + fNormX * mapWidth;
            const fsy = mapTop + fNormY * mapHeight;
            ctx.font = fp(11, 'bold', false);
            drawHaloText(rt.name, fsx + 8, fsy - 6, '#0f172a', '#ffffff', 4);
          }
        }
        ctx.restore();
      }
    }

    // 2E. Draw KML / KMZ Vector Features (proportionally scaled stroke width)
    if (layers?.showKmlVectors && kmlFeatures && kmlFeatures.length > 0) {
      const logicalPrintScaleFactor = calculatePrintStrokeScaleFactor(150, STANDARD_SCREEN_DPI);
      for (const feat of kmlFeatures) {
        if (!feat.coordinates || feat.coordinates.length === 0) continue;
        if (feat.type === 'Polygon') {
          ctx.save();
          ctx.beginPath();
          feat.coordinates.forEach(([lon, lat], idx) => {
            const [normX, normY] = projectLatLonToPrintNeatlineNorm(
              lat,
              lon,
              coverage.boundsUtm,
              canvasGeoBounds,
              mapZone,
              isSouthHemi,
              datum,
              renderedCanvasProjectionMode
            );
            const sx = mapLeft + normX * mapWidth;
            const sy = mapTop + normY * mapHeight;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.closePath();
          ctx.save();
          ctx.globalAlpha = Math.max(0.35, Math.min(0.85, feat.fillOpacity ?? 0.35));
          ctx.fillStyle = feat.fillColor || feat.color || '#FFA500';
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = feat.color || '#FFA500';
          ctx.lineWidth = Math.max(1, Math.round(resolveLineWeight(feat) * logicalPrintScaleFactor * 10) / 10);
          ctx.stroke();
          ctx.restore();
        } else if (feat.type === 'LineString') {
          ctx.save();
          ctx.beginPath();
          feat.coordinates.forEach(([lon, lat], idx) => {
            const [normX, normY] = projectLatLonToPrintNeatlineNorm(
              lat,
              lon,
              coverage.boundsUtm,
              canvasGeoBounds,
              mapZone,
              isSouthHemi,
              datum,
              renderedCanvasProjectionMode
            );
            const sx = mapLeft + normX * mapWidth;
            const sy = mapTop + normY * mapHeight;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.strokeStyle = feat.color || '#0ea5e9';
          ctx.lineWidth = Math.max(1, Math.round(resolveLineWeight(feat) * logicalPrintScaleFactor * 10) / 10);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3A. Draw UTM Grid Lines (Northing & Easting) inside Map Body
    const utmStep =
      scaleRatio <= 10000
        ? 500
        : scaleRatio <= 35000
        ? 1000
        : scaleRatio <= 75000
        ? 2000
        : scaleRatio <= 150000
        ? 5000
        : scaleRatio <= 350000
        ? 10000
        : scaleRatio <= 1000000
        ? 50000
        : scaleRatio <= 3000000
        ? 100000
        : 250000;
    const { eastingLines: utmLinesE, northingLines: utmLinesN } =
      computeUtmGridLineSegmentsInNeatline({
        boundsUtm: coverage.boundsUtm,
        canvasGeoBounds,
        utmStep,
        zone: mapZone,
        isSouthHemi,
        datum,
        projectionMode: renderedCanvasProjectionMode,
      });

    if (showUtmGrid) {
      ctx.strokeStyle = 'rgba(21, 128, 61, 0.85)'; // Crisp topographic green
      ctx.lineWidth = 1.6;

      for (const line of utmLinesE) {
        for (const [nx0, ny0, nx1, ny1] of line.segments) {
          ctx.beginPath();
          ctx.moveTo(mapLeft + nx0 * mapWidth, mapTop + ny0 * mapHeight);
          ctx.lineTo(mapLeft + nx1 * mapWidth, mapTop + ny1 * mapHeight);
          ctx.stroke();
        }
      }

      for (const line of utmLinesN) {
        for (const [nx0, ny0, nx1, ny1] of line.segments) {
          ctx.beginPath();
          ctx.moveTo(mapLeft + nx0 * mapWidth, mapTop + ny0 * mapHeight);
          ctx.lineTo(mapLeft + nx1 * mapWidth, mapTop + ny1 * mapHeight);
          ctx.stroke();
        }
      }
    }

    // 3B. Draw Geographic Graticule Lines (Latitude & Longitude DMS) inside Map Body
    const stepSec =
      scaleRatio <= 10000
        ? 15
        : scaleRatio <= 35000
        ? 30
        : scaleRatio <= 75000
        ? 60
        : scaleRatio <= 150000
        ? 120
        : scaleRatio <= 350000
        ? 300
        : scaleRatio <= 1000000
        ? 600
        : scaleRatio <= 3000000
        ? 1800
        : 3600;
    const { lonLines: geoLinesLon, latLines: geoLinesLat } =
      computeGeoGraticuleLineSegmentsInNeatline({
        boundsUtm: coverage.boundsUtm,
        canvasGeoBounds,
        stepSec,
        zone: mapZone,
        isSouthHemi,
        datum,
        projectionMode: renderedCanvasProjectionMode,
      });

    if (showDmsGraticule) {
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.85)'; // Cartographic graticule blue
      ctx.lineWidth = 1.5;
      if (showUtmGrid) {
        ctx.setLineDash([6, 4]);
      }

      for (const item of geoLinesLon) {
        for (const [nx0, ny0, nx1, ny1] of item.segments) {
          ctx.beginPath();
          ctx.moveTo(mapLeft + nx0 * mapWidth, mapTop + ny0 * mapHeight);
          ctx.lineTo(mapLeft + nx1 * mapWidth, mapTop + ny1 * mapHeight);
          ctx.stroke();
        }
      }

      for (const item of geoLinesLat) {
        for (const [nx0, ny0, nx1, ny1] of item.segments) {
          ctx.beginPath();
          ctx.moveTo(mapLeft + nx0 * mapWidth, mapTop + ny0 * mapHeight);
          ctx.lineTo(mapLeft + nx1 * mapWidth, mapTop + ny1 * mapHeight);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    }

    // 3C. Draw High-Legibility Landmark / Waypoint Labels inside the Printed Map Area
    if (showPrintWaypoints && waypoints.length > 0) {
      for (const wp of waypoints) {
        if (wp.visible === false) continue;
        const [normX, normY] = projectUtmToPrintNeatlineNorm(
          wp.utmEasting,
          wp.utmNorthing,
          coverage.boundsUtm,
          canvasGeoBounds,
          mapZone,
          isSouthHemi,
          datum,
          renderedCanvasProjectionMode
        );
        if (normX < 0 || normX > 1 || normY < 0 || normY > 1) {
          continue;
        }
        const wx = mapLeft + normX * mapWidth;
        const wy = mapTop + normY * mapHeight;

        const markerColor =
          wp.color ||
          (wp.category === 'summit'
            ? '#dc2626'
            : wp.category === 'waterfall'
            ? '#0284c7'
            : wp.category === 'camp'
            ? '#d97706'
            : '#7c3aed');

        // Crisp tactical marker with white border
        ctx.save();
        ctx.beginPath();
        ctx.arc(wx, wy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = markerColor;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // High-contrast readable label with thick white halo
        const wpLabel = wp.elevationMeters ? `${wp.name} (${wp.elevationMeters}m)` : wp.name;
        ctx.font = fp(13.5, 'bold', false);
        ctx.textAlign = wx > mapLeft + mapWidth * 0.75 ? 'right' : 'left';
        const labelX = wx > mapLeft + mapWidth * 0.75 ? wx - 10 : wx + 10;
        drawHaloText(wpLabel, labelX, wy + 5, '#0f172a', '#ffffff', 5.5);
        ctx.restore();
      }
    }

    // 3D. Non-Intrusive OpenTopoMap Origin & Usage License Watermark Strip (Bottom-Right Inner Neatline Corner)
    const openTopoAttribution = getOpenTopoPrintAttribution({
      useOpenTopoForPrint,
      printMapSourceMode,
      provider: effectiveOnlineProvider,
      hasRasterOverlay: showRasterForPrint,
    });

    if (openTopoAttribution.active) {
      ctx.save();
      ctx.font = fp(9.2, 'bold', false);
      const wmText = openTopoAttribution.watermarkText;
      const measuredW = ctx.measureText(wmText).width;
      const maxTextW = Math.min(mapWidth - 20, measuredW);
      const padX = 7;
      const badgeH = 16;
      const badgeW = maxTextW + padX * 2;
      const badgeX = mapLeft + mapWidth - badgeW - 5;
      const badgeY = mapTop + mapHeight - badgeH - 4;

      // Translucent cartographic strip (72% opacity) so underlying contours remain visible
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.textAlign = 'right';
      ctx.fillText(wmText, badgeX + badgeW - padX, badgeY + 11.5, maxTextW);
      ctx.restore();
    }

    ctx.restore();

    // 4. Draw Neatline Borders & Exterior Coordinate Collar Ticks/Labels
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(mapLeft, mapTop, mapWidth, mapHeight);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(
      mapLeft - collarSizePx,
      mapTop - collarSizePx,
      mapWidth + 2 * collarSizePx,
      mapHeight + 2 * collarSizePx
    );

    // 4A. Render UTM Northing & Easting Labels in the Collar (ONLY Easting & Northing values, NO karvak sequence number, NO parentheses)
    if (showUtmGrid) {
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 2;

      // Easting labels along Top & Bottom Collar
      ctx.textAlign = 'center';
      ctx.font = fp(12.5, 'bold', true);
      for (const line of utmLinesE) {
        const eastingLabel = `${line.value} mE`;
        if (line.topEdgeNormX !== null) {
          const lineX = mapLeft + line.topEdgeNormX * mapWidth;
          if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
            ctx.beginPath();
            ctx.moveTo(lineX, mapTop);
            ctx.lineTo(lineX, mapTop - 6);
            ctx.stroke();
            if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
              drawHaloText(
                eastingLabel,
                lineX,
                mapTop - (showDmsGraticule ? 21 : 11),
                '#064e3b',
                '#ffffff',
                3.5
              );
            }
          }
        }
        if (line.bottomEdgeNormX !== null) {
          const lineX = mapLeft + line.bottomEdgeNormX * mapWidth;
          if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
            ctx.beginPath();
            ctx.moveTo(lineX, mapTop + mapHeight);
            ctx.lineTo(lineX, mapTop + mapHeight + 6);
            ctx.stroke();
            if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
              drawHaloText(
                eastingLabel,
                lineX,
                mapTop + mapHeight + (showDmsGraticule ? 29 : 21),
                '#064e3b',
                '#ffffff',
                3.5
              );
            }
          }
        }
      }

      // Northing labels along Left & Right Collar
      for (const line of utmLinesN) {
        const northingLabel = `${line.value} mN`;
        if (line.leftEdgeNormY !== null) {
          const lineY = mapTop + line.leftEdgeNormY * mapHeight;
          if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
            ctx.beginPath();
            ctx.moveTo(mapLeft, lineY);
            ctx.lineTo(mapLeft - 6, lineY);
            ctx.stroke();

            ctx.save();
            ctx.translate(mapLeft - (showDmsGraticule ? 22 : 12), lineY);
            ctx.rotate(-Math.PI / 2);
            ctx.font = fp(12, 'bold', true);
            ctx.textAlign = 'center';
            drawHaloText(northingLabel, 0, 0, '#064e3b', '#ffffff', 3.5);
            ctx.restore();
          }
        }
        if (line.rightEdgeNormY !== null) {
          const lineY = mapTop + line.rightEdgeNormY * mapHeight;
          if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
            ctx.beginPath();
            ctx.moveTo(mapLeft + mapWidth, lineY);
            ctx.lineTo(mapLeft + mapWidth + 6, lineY);
            ctx.stroke();

            ctx.save();
            ctx.translate(mapLeft + mapWidth + (showDmsGraticule ? 24 : 15), lineY);
            ctx.rotate(Math.PI / 2);
            ctx.font = fp(12, 'bold', true);
            ctx.textAlign = 'center';
            drawHaloText(northingLabel, 0, 0, '#064e3b', '#ffffff', 3.5);
            ctx.restore();
          }
        }
      }
      ctx.textAlign = 'left';
    }

    // 4B. Render Geographic (Lat / Long DMS) Labels in the Collar (Top, Bottom, Left, Right)
    if (showDmsGraticule) {
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;

      // Longitude labels along Top & Bottom Collar
      ctx.textAlign = 'center';
      ctx.font = fp(12, 'bold', true);
      for (const item of geoLinesLon) {
        const dmsLabel = formatArcSecDms(item.value, false);
        if (item.topEdgeNormX !== null) {
          const lineX = mapLeft + item.topEdgeNormX * mapWidth;
          if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
            ctx.beginPath();
            ctx.moveTo(lineX, mapTop);
            ctx.lineTo(lineX, mapTop - 5);
            ctx.stroke();
            if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
              drawHaloText(dmsLabel, lineX, mapTop - 7, '#0c4a6e', '#ffffff', 3.5);
            }
          }
        }
        if (item.bottomEdgeNormX !== null) {
          const lineX = mapLeft + item.bottomEdgeNormX * mapWidth;
          if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
            ctx.beginPath();
            ctx.moveTo(lineX, mapTop + mapHeight);
            ctx.lineTo(lineX, mapTop + mapHeight + 5);
            ctx.stroke();
            if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
              drawHaloText(dmsLabel, lineX, mapTop + mapHeight + 15, '#0c4a6e', '#ffffff', 3.5);
            }
          }
        }
      }

      // Latitude labels along Left & Right Collar
      for (const item of geoLinesLat) {
        const dmsLabel = formatArcSecDms(item.value, true);
        if (item.leftEdgeNormY !== null) {
          const lineY = mapTop + item.leftEdgeNormY * mapHeight;
          if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
            ctx.beginPath();
            ctx.moveTo(mapLeft, lineY);
            ctx.lineTo(mapLeft - 5, lineY);
            ctx.stroke();

            ctx.save();
            ctx.translate(mapLeft - 8, lineY);
            ctx.rotate(-Math.PI / 2);
            ctx.font = fp(11.5, 'bold', true);
            ctx.textAlign = 'center';
            drawHaloText(dmsLabel, 0, 0, '#0c4a6e', '#ffffff', 3.5);
            ctx.restore();
          }
        }
        if (item.rightEdgeNormY !== null) {
          const lineY = mapTop + item.rightEdgeNormY * mapHeight;
          if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
            ctx.beginPath();
            ctx.moveTo(mapLeft + mapWidth, lineY);
            ctx.lineTo(mapLeft + mapWidth + 5, lineY);
            ctx.stroke();

            ctx.save();
            ctx.translate(mapLeft + mapWidth + 10, lineY);
            ctx.rotate(Math.PI / 2);
            ctx.font = fp(11.5, 'bold', true);
            ctx.textAlign = 'center';
            drawHaloText(dmsLabel, 0, 0, '#0c4a6e', '#ffffff', 3.5);
            ctx.restore();
          }
        }
      }
      ctx.textAlign = 'left';
    }

    // 4C. Inner-Corner Boundary Coordinate Annotations at All 4 Corners (NW, NE, SW, SE)
    // Rendered ONLY in Print Mode (Menu Peta Print preview & exported PDF/PNG output).
    // Font size is smaller than the main Graticule font (cornerFontPx = 10px vs 11.5px–12.5px main Graticule),
    // styled with extra-bold weight ('800'), crisp white halo casing, and drop shadow so it remains clearly legible without zooming.
    if (coordDisplayMode !== 'NONE') {
      const cornerItems = getPrintCornerCoordinates(
        coverage.boundsUtm,
        mapZone,
        isSouthHemi,
        datum,
        coordDisplayMode,
        renderedCanvasProjectionMode === 'EPSG:3857' ? canvasGeoBounds.corners : undefined
      );

      // cornerItems.cornerFontPx is 10px (80% of 12.5px main graticule font, strictly smaller than 11.5px–12.5px graticule labels)
      const cornerFontPx = cornerItems.cornerFontPx;
      const lineStepPx = cornerFontPx + 4;
      const innerTickLen = 14;

      const drawCornerTextWithShadowAndHalo = (
        txt: string,
        x: number,
        y: number,
        fillColor: string
      ) => {
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.98)';
        ctx.shadowBlur = cornerItems.shadowBlurPx;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = cornerItems.haloStrokeWidthPx;
        ctx.strokeText(txt, x, y);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.fillStyle = fillColor;
        ctx.fillText(txt, x, y);
        ctx.restore();
      };

      ctx.save();
      ctx.beginPath();
      ctx.rect(mapLeft, mapTop, mapWidth, mapHeight);
      ctx.clip();

      // Crisp inner L-shaped corner boundary ticks inside the 4 map corners
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      // NW inner tick
      ctx.moveTo(mapLeft + 2, mapTop + innerTickLen + 2);
      ctx.lineTo(mapLeft + 2, mapTop + 2);
      ctx.lineTo(mapLeft + innerTickLen + 2, mapTop + 2);
      // NE inner tick
      ctx.moveTo(mapLeft + mapWidth - innerTickLen - 2, mapTop + 2);
      ctx.lineTo(mapLeft + mapWidth - 2, mapTop + 2);
      ctx.lineTo(mapLeft + mapWidth - 2, mapTop + innerTickLen + 2);
      // SW inner tick
      ctx.moveTo(mapLeft + 2, mapTop + mapHeight - innerTickLen - 2);
      ctx.lineTo(mapLeft + 2, mapTop + mapHeight - 2);
      ctx.lineTo(mapLeft + innerTickLen + 2, mapTop + mapHeight - 2);
      // SE inner tick
      ctx.moveTo(mapLeft + mapWidth - innerTickLen - 2, mapTop + mapHeight - 2);
      ctx.lineTo(mapLeft + mapWidth - 2, mapTop + mapHeight - 2);
      ctx.lineTo(mapLeft + mapWidth - 2, mapTop + mapHeight - innerTickLen - 2);
      ctx.stroke();

      ctx.font = fp(cornerFontPx, cornerItems.fontWeight, true);
      ctx.textBaseline = 'alphabetic';

      const getLineColor = (idx: number) => {
        if (coordDisplayMode === 'GEO') return '#082f49';
        if (coordDisplayMode === 'UTM') return '#022c22';
        return idx === 0 ? '#022c22' : '#082f49';
      };

      const hPadFromCornerX = 10;
      const vPadFromCornerY = 10 + cornerItems.nw.horizontalTexts.length * lineStepPx;

      // 1. HORIZONTAL inner-corner labels (Northing & Latitude) along Top & Bottom inner edges
      cornerItems.nw.horizontalTexts.forEach((txt, idx) => {
        ctx.textAlign = 'left';
        drawCornerTextWithShadowAndHalo(
          txt,
          mapLeft + hPadFromCornerX,
          mapTop + 14 + idx * lineStepPx,
          getLineColor(idx)
        );
      });

      cornerItems.ne.horizontalTexts.forEach((txt, idx) => {
        ctx.textAlign = 'right';
        drawCornerTextWithShadowAndHalo(
          txt,
          mapLeft + mapWidth - hPadFromCornerX,
          mapTop + 14 + idx * lineStepPx,
          getLineColor(idx)
        );
      });

      cornerItems.sw.horizontalTexts.forEach((txt, idx) => {
        const revIdx = cornerItems.sw.horizontalTexts.length - 1 - idx;
        ctx.textAlign = 'left';
        drawCornerTextWithShadowAndHalo(
          txt,
          mapLeft + hPadFromCornerX,
          mapTop + mapHeight - 7 - revIdx * lineStepPx,
          getLineColor(idx)
        );
      });

      cornerItems.se.horizontalTexts.forEach((txt, idx) => {
        const revIdx = cornerItems.se.horizontalTexts.length - 1 - idx;
        ctx.textAlign = 'right';
        drawCornerTextWithShadowAndHalo(
          txt,
          mapLeft + mapWidth - hPadFromCornerX,
          mapTop + mapHeight - 7 - revIdx * lineStepPx,
          getLineColor(idx)
        );
      });

      // 2. VERTICAL inner-corner labels (Easting & Longitude) along Left & Right inner edges
      // NW vertical (Left-Top inner edge, rotated -90 deg)
      cornerItems.nw.verticalTexts.forEach((txt, idx) => {
        ctx.save();
        ctx.translate(mapLeft + 14 + idx * lineStepPx, mapTop + vPadFromCornerY);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'right';
        drawCornerTextWithShadowAndHalo(txt, 0, 0, getLineColor(idx));
        ctx.restore();
      });

      // SW vertical (Left-Bottom inner edge, rotated -90 deg)
      cornerItems.sw.verticalTexts.forEach((txt, idx) => {
        ctx.save();
        ctx.translate(
          mapLeft + 14 + idx * lineStepPx,
          mapTop + mapHeight - vPadFromCornerY
        );
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'left';
        drawCornerTextWithShadowAndHalo(txt, 0, 0, getLineColor(idx));
        ctx.restore();
      });

      // NE vertical (Right-Top inner edge, rotated +90 deg)
      cornerItems.ne.verticalTexts.forEach((txt, idx) => {
        ctx.save();
        ctx.translate(
          mapLeft + mapWidth - 14 - idx * lineStepPx,
          mapTop + vPadFromCornerY
        );
        ctx.rotate(Math.PI / 2);
        ctx.textAlign = 'left';
        drawCornerTextWithShadowAndHalo(txt, 0, 0, getLineColor(idx));
        ctx.restore();
      });

      // SE vertical (Right-Bottom inner edge, rotated +90 deg)
      cornerItems.se.verticalTexts.forEach((txt, idx) => {
        ctx.save();
        ctx.translate(
          mapLeft + mapWidth - 14 - idx * lineStepPx,
          mapTop + mapHeight - vPadFromCornerY
        );
        ctx.rotate(Math.PI / 2);
        ctx.textAlign = 'right';
        drawCornerTextWithShadowAndHalo(txt, 0, 0, getLineColor(idx));
        ctx.restore();
      });

      ctx.restore();
      ctx.textAlign = 'left';
    }

    // ==========================================================================
    // 5. MINIMALIST 3-BOX CARTOGRAPHIC FOOTER (IDENTICAL LAYOUT ON A4 & A3)
    // ==========================================================================
    const footerTop = mapTop + mapHeight + collarSizePx + 8;
    const totalFooterW = canvasW - 2 * outerMarginPx;
    const boxH = footerHeight - 6;
    const gap = isLand ? 10 : 8;
    const footerWidthScale = totalFooterW / (isLand ? 1678 : 1164);

    // Controlled font scale inside the fixed-size footer boxes so text never clips in Portrait
    const boxScaleMul = isLand ? Math.min(fontScaleMul, 1.08) : Math.min(fontScaleMul, 1.0);
    const fpBox = (sizePx: number, weight: string = 'bold', mono: boolean = false) =>
      `${weight} ${Number((sizePx * boxScaleMul).toFixed(1))}px ${
        mono ? fontMonoStack : fontPrimaryStack
      }`;

    // 3 strictly separated minimalist boxes across the bottom of the A4 / A3 sheet:
    // Box 1 (Left): Skala Angka, Perbandingan 1 cm, & Skala Batang ONLY
    // Box 2 (Center): Diagram Utara, Deklinasi, Grid Convergence, GMA & Contoh Penggunaan (DMS ONLY)
    // Box 3 (Right): Sistem Koordinat, Datum, & Pusat Lembar Peta ONLY
    const box1W = Math.round((isLand ? 356 : 280) * footerWidthScale);
    const box2W = Math.round((isLand ? 886 : 588) * footerWidthScale);
    const box3W = totalFooterW - box1W - box2W - 2 * gap;

    const box1X = outerMarginPx;
    const box2X = box1X + box1W + gap;
    const box3X = box2X + box2W + gap;

    // --------------------------------------------------------------------------
    // BOX 1 (LEFT): SKALA ANGKA, PERBANDINGAN 1 CM & SKALA BATANG (MINIMALIS)
    // --------------------------------------------------------------------------
    if (showBarScale) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box1X, footerTop, box1W, boxH);
      ctx.clip();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(box1X, footerTop, box1W, boxH);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(box1X, footerTop, box1W, boxH);

      // Box 1 Header Bar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(box1X, footerTop, box1W, 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = fpBox(12, 'bold', false);
      ctx.fillText(`SKALA PETA`, box1X + 12, footerTop + 16, box1W - 24);

      const box1ContentW = box1W - 24;

      // 1. Skala Angka
      ctx.fillStyle = '#0f172a';
      ctx.font = fpBox(isLand ? 19.5 : 17.5, 'bold', false);
      ctx.fillText(
        `SKALA 1:${scaleRatio.toLocaleString('id-ID')}`,
        box1X + 12,
        footerTop + 56,
        box1ContentW
      );

      // 2. Perbandingan 1 cm di Peta
      const cmToMeters = Math.round(scaleRatio / 100);
      const kmToCm = (100000 / scaleRatio).toFixed(1).replace(/\.0$/, '');
      ctx.font = fpBox(isLand ? 12.5 : 11.5, 'bold', false);
      ctx.fillStyle = '#1e293b';
      ctx.fillText(
        `1 cm = ${cmToMeters.toLocaleString('id-ID')} m (1 km = ${kmToCm} cm)`,
        box1X + 12,
        footerTop + 82,
        box1ContentW
      );

      // 3. Skala Batang (Graphic Bar Scale)
      const barStartY = footerTop + 124;
      const barStartX = box1X + 16;
      const metersPerPxCanvas = coverage.groundWidthMeters / mapWidth;

      // 1 cm on paper = (scaleRatio / 100) meters -> 4 cm total bar length
      const stepUnit = Math.round(scaleRatio / 100);
      const barSteps = [stepUnit, stepUnit, stepUnit * 2];
      let currentX = barStartX;
      let currentDist = 0;

      ctx.fillStyle = '#0f172a';
      ctx.font = fpBox(11, 'bold', true);
      ctx.textAlign = 'center';
      ctx.fillText('0', currentX, barStartY - 7);

      for (let i = 0; i < barSteps.length; i++) {
        const stepMeters = barSteps[i];
        const stepPx = stepMeters / metersPerPxCanvas;
        currentDist += stepMeters;

        // Alternating black & white topographic bar scale
        ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.fillRect(currentX, barStartY, stepPx, 11);
        ctx.strokeRect(currentX, barStartY, stepPx, 11);

        // Tick mark
        ctx.beginPath();
        ctx.moveTo(currentX + stepPx, barStartY - 4);
        ctx.lineTo(currentX + stepPx, barStartY + 11);
        ctx.stroke();

        currentX += stepPx;
        const distLabel =
          currentDist >= 1000
            ? `${(currentDist / 1000).toFixed(currentDist % 1000 === 0 ? 0 : 1)} km`
            : `${currentDist} m`;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(distLabel, currentX, barStartY - 7);
      }

      ctx.textAlign = 'left';
      ctx.restore();
    }

    // --------------------------------------------------------------------------
    // BOX 2 (CENTER): DIAGRAM UTARA, DEKLINASI, GRID CONVERGENCE & GMA (DMS ONLY)
    // --------------------------------------------------------------------------
    if (showNorthArrow) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box2X, footerTop, box2W, boxH);
      ctx.clip();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(box2X, footerTop, box2W, boxH);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(box2X, footerTop, box2W, boxH);

      // Box 2 Header Bar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(box2X, footerTop, box2W, 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = fpBox(12, 'bold', false);
      ctx.fillText(
        `DIAGRAM UTARA, DEKLINASI, GRID CONVERGENCE & GMA`,
        box2X + 10,
        footerTop + 16,
        box2W - 20
      );

      // Pure DMS helper values (NO mils, NO decimal degrees)
      const formatSecToDms = (totalSec: number) => {
        const abs = Math.max(0, Math.round(Math.abs(totalSec)));
        const d = Math.floor(abs / 3600);
        const m = Math.floor((abs % 3600) / 60);
        const s = abs % 60;
        return `${d}° ${String(m).padStart(2, '0')}' ${String(s).padStart(2, '0')}"`;
      };

      const declDirLabel =
        gridConvergenceInfo.magneticDeclinationDeg >= 0 ? 'Timur (E)' : 'Barat (W)';
      const convDirLabel =
        gridConvergenceInfo.direction === 'W' ? 'Barat (W)' : 'Timur (E)';
      const gmaDirLabel =
        gridConvergenceInfo.gmAngleDeg >= 0 ? 'Timur (E)' : 'Barat (W)';

      const declDmsPure = `${formatAngleDms(
        Math.abs(gridConvergenceInfo.magneticDeclinationDeg),
        0
      )} ${declDirLabel}`;
      const convDmsPure = `${formatAngleDms(
        gridConvergenceInfo.convergenceAbsDeg,
        0
      )} ${convDirLabel}`;
      const gmaDmsOnly = formatAngleDms(gridConvergenceInfo.gmAngleAbsDeg, 0);
      const gmaDmsPure = `${gmaDmsOnly} ${gmaDirLabel}`;

      const gmaTotalSec = Math.round(gridConvergenceInfo.gmAngleAbsDeg * 3600);
      const signedGmaSec = gridConvergenceInfo.gmAngleDeg >= 0 ? gmaTotalSec : -gmaTotalSec;
      const sampleGridSec = 70 * 3600; // 70° 00' 00"
      const sampleMagSec = sampleGridSec - signedGmaSec; // e.g. 69° 00' 14"
      const sampleGridDms = formatSecToDms(sampleGridSec);
      const sampleMagDms = formatSecToDms(sampleMagSec);

      // Left Sub-Card inside Box 2: Clean Visual Vector Diagram (GN, TN, MN, Tgt)
      const diagX = box2X + 6;
      const diagY = footerTop + 28;
      const diagW = isLand ? 210 : 144;
      const diagH = boxH - 34;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(diagX, diagY, diagW, diagH);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(diagX, diagY, diagW, diagH);

      // Diagram Mini Title
      ctx.fillStyle = '#0f172a';
      ctx.font = fpBox(9.2, 'bold', false);
      ctx.textAlign = 'center';
      ctx.fillText(`DIAGRAM UTARA`, diagX + diagW / 2, diagY + 12, diagW - 8);

      // Common Vertex V at bottom-center-left of the diagram
      const vx = diagX + Math.round(diagW * 0.45);
      const vy = diagY + diagH - 12;

      const gnSign = gridConvergenceInfo.direction === 'W' ? -1 : 1;
      const mnSign = gridConvergenceInfo.magneticDeclinationDeg >= 0 ? 1 : -1;
      const gnAngle = gnSign * 0.18;
      const mnAngle = mnSign * 0.20;
      const tgtAngle = (70 * Math.PI) / 180;

      const tnLen = diagH - 38;
      const gnLen = tnLen - 6;
      const mnLen = tnLen - 14;
      const tgtLen = tnLen - 12;

      const polarPt = (angRad: number, r: number): [number, number] => [
        vx + Math.sin(angRad) * r,
        vy - Math.cos(angRad) * r,
      ];

      // 1. Red Arc (GN -> Tgt) & Blue Arc (MN -> Tgt)
      const rRedArc = 26;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(vx, vy, rRedArc, -Math.PI / 2 + gnAngle, -Math.PI / 2 + tgtAngle);
      ctx.stroke();

      const rBlueArc = 15;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(vx, vy, rBlueArc, -Math.PI / 2 + mnAngle, -Math.PI / 2 + tgtAngle);
      ctx.stroke();

      // 2. Green GMA Arc (GN <-> MN)
      const rGmaArc = 36;
      const minNorthAng = Math.min(gnAngle, mnAngle);
      const maxNorthAng = Math.max(gnAngle, mnAngle);
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(vx, vy, rGmaArc, -Math.PI / 2 + minNorthAng, -Math.PI / 2 + maxNorthAng);
      ctx.stroke();

      const [gx1, gy1] = polarPt((gnAngle + mnAngle) / 2, rGmaArc);
      const gx2 = vx - 22;
      const gy2 = vy - 36;
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx1, gy1);
      ctx.lineTo(gx2, gy2);
      ctx.stroke();
      ctx.font = fpBox(9.2, 'bold', false);
      ctx.textAlign = 'right';
      drawHaloText('GMA', gx2 - 2, gy2 + 3, '#15803d', '#ffffff', 3);

      // 3. Tick & Symbol Callout for Magnetic Declination (δ)
      const rMnTick = 48;
      const [mx1, my1] = polarPt(0, rMnTick);
      const [mx2, my2] = polarPt(mnAngle, rMnTick);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mx1, my1);
      ctx.lineTo(mx2, my2);
      ctx.stroke();

      const dlx2 = vx - 22;
      const dly2 = vy - 53;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo((mx1 + mx2) / 2, (my1 + my2) / 2);
      ctx.lineTo(dlx2, dly2);
      ctx.stroke();
      drawHaloText('δ', dlx2 - 2, dly2 + 3, '#0f172a', '#ffffff', 3);

      // 4. Tick & Symbol Callout for Grid Convergence (γ)
      const rGnTick = 60;
      const [cx1, cy1] = polarPt(gnAngle, rGnTick);
      const [cx2, cy2] = polarPt(0, rGnTick);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx1, cy1);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();

      const clx2 = vx - 22;
      const cly2 = vy - 70;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo((cx1 + cx2) / 2, (cy1 + cy2) / 2);
      ctx.lineTo(clx2, cly2);
      ctx.stroke();
      drawHaloText('γ', clx2 - 2, cly2 + 3, '#0369a1', '#ffffff', 3);

      // 5. Draw the 4 Main Rays: GN (UP), TN (US), MN (UM), Tgt
      const [gnTipX, gnTipY] = polarPt(gnAngle, gnLen);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(gnTipX, gnTipY);
      ctx.stroke();
      ctx.font = fpBox(9.8, 'bold', false);
      ctx.textAlign = 'right';
      drawHaloText('GN', gnTipX - 2, gnTipY - 2, '#0369a1', '#ffffff', 3);

      const [tnTipX, tnTipY] = polarPt(0, tnLen);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(tnTipX, tnTipY);
      ctx.stroke();
      ctx.textAlign = 'center';
      drawHaloText('TN', tnTipX + 1, tnTipY - 3, '#0f172a', '#ffffff', 3);

      const [mnTipX, mnTipY] = polarPt(mnAngle, mnLen);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(mnTipX, mnTipY);
      ctx.stroke();
      ctx.textAlign = 'left';
      drawHaloText('MN', mnTipX + 3, mnTipY, '#0f172a', '#ffffff', 3);

      const [tgtTipX, tgtTipY] = polarPt(tgtAngle, tgtLen);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(tgtTipX, tgtTipY);
      ctx.stroke();
      ctx.textAlign = 'left';
      drawHaloText('Tgt', tgtTipX + 3, tgtTipY + 2, '#0f172a', '#ffffff', 3);

      // Right Sub-Panel inside Box 2: Only Deklinasi, Grid Convergence, GMA & Usage Example in DMS ONLY
      const infoX = diagX + diagW + 10;
      const infoW = box2W - diagW - 22;
      const maxInfoTextW = infoW - 12;

      ctx.textAlign = 'left';
      ctx.font = fpBox(isLand ? 11.5 : 10.5, 'bold', true);

      ctx.fillStyle = '#0f172a';
      ctx.fillText(
        `• Deklinasi Magnetik (δ): ${declDmsPure}`,
        infoX,
        footerTop + 44,
        maxInfoTextW
      );

      ctx.fillStyle = '#0369a1';
      ctx.fillText(
        `• Grid Convergence (γ): ${convDmsPure}`,
        infoX,
        footerTop + 62,
        maxInfoTextW
      );

      ctx.fillStyle = '#064e3b';
      ctx.fillText(
        `• Grid Magnetic Angle (GMA): ${gmaDmsPure}`,
        infoX,
        footerTop + 80,
        maxInfoTextW
      );

      // Minimalist Usage Box (DMS ONLY — zero mils, zero decimal degrees)
      const guideBoxY = footerTop + 90;
      const guideBoxH = boxH - 96;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(infoX, guideBoxY, infoW, guideBoxH);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(infoX, guideBoxY, infoW, guideBoxH);

      const opC2G = gridConvergenceInfo.gmAngleDeg >= 0 ? '+' : '-';
      const opG2C = gridConvergenceInfo.gmAngleDeg >= 0 ? '-' : '+';

      ctx.font = fpBox(isLand ? 10.5 : 9.8, 'bold', false);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(
        `CONTOH CARA PENGGUNAAN (SATUAN DMS):`,
        infoX + 6,
        guideBoxY + 15,
        maxInfoTextW
      );

      ctx.font = fpBox(isLand ? 10.2 : 9.5, 'bold', true);
      ctx.fillStyle = '#15803d';
      ctx.fillText(
        `• Kompas → Peta: Azimut MN ${opC2G} ${gmaDmsOnly} (${sampleMagDms} → ${sampleGridDms})`,
        infoX + 6,
        guideBoxY + 34,
        maxInfoTextW
      );

      ctx.fillStyle = '#1d4ed8';
      ctx.fillText(
        `• Peta → Kompas: Azimut GN ${opG2C} ${gmaDmsOnly} (${sampleGridDms} → ${sampleMagDms})`,
        infoX + 6,
        guideBoxY + 52,
        maxInfoTextW
      );

      ctx.restore();
    }

    // --------------------------------------------------------------------------
    // BOX 3 (RIGHT): SISTEM KOORDINAT, DATUM & PUSAT LEMBAR PETA (MINIMALIS)
    // --------------------------------------------------------------------------
    ctx.save();
    ctx.beginPath();
    ctx.rect(box3X, footerTop, box3W, boxH);
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(box3X, footerTop, box3W, boxH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(box3X, footerTop, box3W, boxH);

    // Box 3 Header Bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(box3X, footerTop, box3W, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = fpBox(12, 'bold', false);
    ctx.fillText(`KOORDINAT & DATUM`, box3X + 10, footerTop + 16, box3W - 20);

    const box3ContentW = box3W - 20;
    const coordSysValue =
      coordDisplayMode === 'UTM'
        ? `UTM Zona ${mapZone}${isSouthHemi ? 'S' : 'N'}`
        : coordDisplayMode === 'GEO'
        ? `Geografis (Lat/Long DMS)`
        : coordDisplayMode === 'BOTH'
        ? `UTM ${mapZone}${isSouthHemi ? 'S' : 'N'} & Geografis DMS`
        : `Tanpa Grid Koordinat`;

    // 1. Sistem Koordinat
    const yRow1 = openTopoAttribution.active ? footerTop + 43 : footerTop + 48;
    const yRow2 = openTopoAttribution.active ? footerTop + 63 : footerTop + 72;
    const yRow3 = openTopoAttribution.active ? footerTop + 84 : footerTop + 98;
    const yRow4 = openTopoAttribution.active ? footerTop + 102 : footerTop + 118;
    const yRow5 = openTopoAttribution.active ? footerTop + 120 : footerTop + 138;

    ctx.font = fpBox(isLand ? 11.5 : 10.5, 'bold', false);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(
      `• SISTEM KOORDINAT: ${coordSysValue}`,
      box3X + 10,
      yRow1,
      box3ContentW
    );

    // 2. Datum Geodesi
    ctx.fillStyle = '#1e293b';
    ctx.fillText(
      `• DATUM: ${datumInfo.name}`,
      box3X + 10,
      yRow2,
      box3ContentW
    );

    // 3. Pusat Lembar Peta
    ctx.fillStyle = '#0f172a';
    ctx.fillText(
      `• PUSAT LEMBAR PETA:`,
      box3X + 10,
      yRow3,
      box3ContentW
    );

    ctx.font = fpBox(isLand ? 11 : 10.2, 'bold', true);
    ctx.fillStyle = '#064e3b';
    ctx.fillText(
      `  UTM: ${Math.round(coverage.centerUtm[0])} mE, ${Math.round(
        coverage.centerUtm[1]
      )} mN`,
      box3X + 10,
      yRow4,
      box3ContentW
    );

    ctx.fillStyle = '#0c4a6e';
    ctx.fillText(
      `  DMS: ${formatDMS(centerLatLon.lat, true)}, ${formatDMS(
        centerLatLon.lon,
        false
      )}`,
      box3X + 10,
      yRow5,
      box3ContentW
    );

    // 4. OpenTopoMap Origin & Usage License Credit (Only when OpenTopoMap is used for printing)
    if (openTopoAttribution.active) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box3X + 10, footerTop + 131);
      ctx.lineTo(box3X + box3W - 10, footerTop + 131);
      ctx.stroke();

      ctx.font = fpBox(isLand ? 9.8 : 9.2, 'bold', false);
      ctx.fillStyle = '#047857';
      ctx.fillText(
        openTopoAttribution.footerCreditText,
        box3X + 10,
        footerTop + 148,
        box3ContentW
      );
    }

    ctx.restore();
    // Restore High-DPI root scaling
    ctx.restore();
  }, [
    mapImage,
    logoImage,
    paperSize,
    orientation,
    printDims.baseWidthPx,
    printDims.baseHeightPx,
    printDims.widthPx,
    printDims.heightPx,
    printDims.dpiScale,
    mapTitle,
    mapSubtitle,
    sheetNumber,
    coordDisplayMode,
    datumInfo,
    mapZone,
    isSouthHemi,
    coverage,
    rasterCalibration,
    activeRasterMap,
    activeOnlineMap,
    hasMainRasterOverlay,
    effectiveOnlineProvider,
    syncedZoom,
    activeMap.dimensions,
    scaleRatio,
    showUtmGrid,
    showDmsGraticule,
    ulLatLon,
    lrLatLon,
    centerLatLon,
    datum,
    showBarScale,
    showNorthArrow,
    showGridConvergence,
    gridConvergenceInfo,
    fontPrimaryStack,
    fontMonoStack,
    fontScaleMul,
    showPrintWaypoints,
    waypoints,
    printMapSourceMode,
    printRasterOverlayOpacity,
    isOnline,
    printTileTick,
    activeMap.isOnlineTopo,
    routes,
    areas,
    kmlFeatures,
    layers,
    shouldRenderDemContoursForPrint,
    enhanceForPaperPrint,
  ]);

  useEffect(() => {
    invalidateCallbacksRef.current.left = () => drawFrameCanvas();
    invalidateCallbacksRef.current.right = () => drawPrintPreview(false);
  }, [drawFrameCanvas, drawPrintPreview]);

  useEffect(() => {
    if (!isOpen) return;
    drawFrameCanvas();
    drawPrintPreview(false);
  }, [isOpen, drawFrameCanvas, drawPrintPreview]);

  // ============================================================================
  // DRAG / PAN & WHEEL ZOOM HANDLERS FOR BOTH OVERVIEW FRAME & A4 PREVIEW SHEET
  // ============================================================================
  const handleOverviewWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    setOverviewZoom((prev) => Math.max(0.5, Math.min(5.0, Number((prev * factor).toFixed(2)))));
  };

  const handlePreviewWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setPreviewZoom((prev) => Math.max(0.75, Math.min(3.0, Number((prev * factor).toFixed(2)))));
  };

  const handleStartDrag = (
    e: React.MouseEvent<HTMLCanvasElement>,
    source: 'frame' | 'preview'
  ) => {
    if (e.button !== 0 && e.button !== 1) return;
    setIsDraggingArea(true);

    const effectiveSource: 'frame' | 'preview' | 'overview-pan' =
      source === 'frame' && (overviewDragMode === 'pan-map' || e.shiftKey || e.button === 1)
        ? 'overview-pan'
        : source;

    dragInfoRef.current = {
      source: effectiveSource,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCenterUtm: [cropCenterUtm[0], cropCenterUtm[1]],
      startOverviewPan: { x: overviewPan.x, y: overviewPan.y },
    };
  };

  const handleMoveDrag = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingArea || !dragInfoRef.current) return;
    const info = dragInfoRef.current;
    const dxClient = e.clientX - info.startClientX;
    const dyClient = e.clientY - info.startClientY;

    if (info.source === 'overview-pan') {
      // Panning the overview map itself
      const canvas = frameCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssToCanvasX = frameCanvasSize.w / (rect.width || 1);
      const cssToCanvasY = frameCanvasSize.h / (rect.height || 1);
      setOverviewPan({
        x: info.startOverviewPan.x + dxClient * cssToCanvasX,
        y: info.startOverviewPan.y + dyClient * cssToCanvasY,
      });
      return;
    }

    if (info.source === 'frame') {
      if (isViewportLocked) return;
      // Dragging the orange Print Area box across the Overview Map
      const canvas = frameCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssToCanvasX = frameCanvasSize.w / (rect.width || 1);
      const cssToCanvasY = frameCanvasSize.h / (rect.height || 1);

      const dxCanvas = dxClient * cssToCanvasX;
      const dyCanvas = dyClient * cssToCanvasY;

      const imgW = overviewCalibration.widthPixels || 2400;
      const imgH = overviewCalibration.heightPixels || 2400;
      const baseScale = Math.min(
        (frameCanvasSize.w - 24) / imgW,
        (frameCanvasSize.h - 24) / imgH
      );
      const scale = baseScale * overviewZoom;

      const metersPerPixelX =
        (overviewCalibration.lowerRightX - overviewCalibration.upperLeftX) /
        overviewCalibration.widthPixels;
      const metersPerPixelY =
        (overviewCalibration.upperLeftY - overviewCalibration.lowerRightY) /
        overviewCalibration.heightPixels;

      const dUtmE = (dxCanvas / scale) * metersPerPixelX;
      const dUtmN = -(dyCanvas / scale) * metersPerPixelY;

      setCropCenterUtm([
        Math.round(info.startCenterUtm[0] + dUtmE),
        Math.round(info.startCenterUtm[1] + dUtmN),
      ]);
    } else {
      if (isViewportLocked) return;
      // Dragging/panning the map directly inside the A4 Print Sheet Preview!
      const canvas = printCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const metersPerCssPxX = coverage.groundWidthMeters / (rect.width * 0.85 || 1);
      const metersPerCssPxY = coverage.groundHeightMeters / (rect.height * 0.75 || 1);

      // Grabbing and dragging the map inside the A4 frame pans the terrain naturally
      const dUtmE = -dxClient * metersPerCssPxX;
      const dUtmN = dyClient * metersPerCssPxY;

      setCropCenterUtm([
        Math.round(info.startCenterUtm[0] + dUtmE),
        Math.round(info.startCenterUtm[1] + dUtmN),
      ]);
    }
  };

  const handleEndDrag = () => {
    setIsDraggingArea(false);
    dragInfoRef.current = null;
    touchPinchDistRef.current = null;
  };

  // Touch Drag (1 finger) & Pinch-to-Zoom (2 fingers) for Android / Mobile Browsers
  const touchPinchDistRef = useRef<{
    source: 'frame' | 'preview';
    initialDist: number;
    initialZoom: number;
  } | null>(null);

  const applyClientDeltaDrag = (dxClient: number, dyClient: number) => {
    if (!dragInfoRef.current) return;
    const info = dragInfoRef.current;

    if (info.source === 'overview-pan') {
      const canvas = frameCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssToCanvasX = frameCanvasSize.w / (rect.width || 1);
      const cssToCanvasY = frameCanvasSize.h / (rect.height || 1);
      setOverviewPan({
        x: info.startOverviewPan.x + dxClient * cssToCanvasX,
        y: info.startOverviewPan.y + dyClient * cssToCanvasY,
      });
      return;
    }

    if (info.source === 'frame') {
      if (isViewportLocked) return;
      const canvas = frameCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssToCanvasX = frameCanvasSize.w / (rect.width || 1);
      const cssToCanvasY = frameCanvasSize.h / (rect.height || 1);

      const dxCanvas = dxClient * cssToCanvasX;
      const dyCanvas = dyClient * cssToCanvasY;

      const imgW = overviewCalibration.widthPixels || 2400;
      const imgH = overviewCalibration.heightPixels || 2400;
      const baseScale = Math.min(
        (frameCanvasSize.w - 24) / imgW,
        (frameCanvasSize.h - 24) / imgH
      );
      const scale = baseScale * overviewZoom;

      const metersPerPixelX =
        (overviewCalibration.lowerRightX - overviewCalibration.upperLeftX) /
        overviewCalibration.widthPixels;
      const metersPerPixelY =
        (overviewCalibration.upperLeftY - overviewCalibration.lowerRightY) /
        overviewCalibration.heightPixels;

      const dUtmE = (dxCanvas / scale) * metersPerPixelX;
      const dUtmN = -(dyCanvas / scale) * metersPerPixelY;

      setCropCenterUtm([
        Math.round(info.startCenterUtm[0] + dUtmE),
        Math.round(info.startCenterUtm[1] + dUtmN),
      ]);
    } else {
      if (isViewportLocked) return;
      const canvas = printCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const metersPerCssPxX = coverage.groundWidthMeters / (rect.width * 0.85 || 1);
      const metersPerCssPxY = coverage.groundHeightMeters / (rect.height * 0.75 || 1);

      const dUtmE = -dxClient * metersPerCssPxX;
      const dUtmN = dyClient * metersPerCssPxY;

      setCropCenterUtm([
        Math.round(info.startCenterUtm[0] + dUtmE),
        Math.round(info.startCenterUtm[1] + dUtmN),
      ]);
    }
  };

  const handleTouchStart = (
    e: React.TouchEvent<HTMLCanvasElement>,
    source: 'frame' | 'preview'
  ) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      touchPinchDistRef.current = {
        source,
        initialDist: Math.max(dist, 10),
        initialZoom: source === 'frame' ? overviewZoom : previewZoom,
      };
      setIsDraggingArea(false);
      dragInfoRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDraggingArea(true);
      const effectiveSource: 'frame' | 'preview' | 'overview-pan' =
        source === 'frame' && overviewDragMode === 'pan-map' ? 'overview-pan' : source;

      dragInfoRef.current = {
        source: effectiveSource,
        startClientX: touch.clientX,
        startClientY: touch.clientY,
        startCenterUtm: [cropCenterUtm[0], cropCenterUtm[1]],
        startOverviewPan: { x: overviewPan.x, y: overviewPan.y },
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && touchPinchDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / touchPinchDistRef.current.initialDist;
      if (touchPinchDistRef.current.source === 'frame') {
        setOverviewZoom(
          Math.max(0.5, Math.min(5.0, Number((touchPinchDistRef.current.initialZoom * ratio).toFixed(2))))
        );
      } else {
        setPreviewZoom(
          Math.max(0.75, Math.min(3.0, Number((touchPinchDistRef.current.initialZoom * ratio).toFixed(2))))
        );
      }
      return;
    }

    if (e.touches.length === 1 && isDraggingArea && dragInfoRef.current) {
      const touch = e.touches[0];
      const dxClient = touch.clientX - dragInfoRef.current.startClientX;
      const dyClient = touch.clientY - dragInfoRef.current.startClientY;
      applyClientDeltaDrag(dxClient, dyClient);
    }
  };

  const handleNudgePrintArea = (dEastingMeters: number, dNorthingMeters: number) => {
    setCropCenterUtm((prev) => [
      Math.round(prev[0] + dEastingMeters),
      Math.round(prev[1] + dNorthingMeters),
    ]);
  };

  // Direct Print via Browser Print API
  const handleDirectPrint = () => {
    window.print();
  };

  /**
   * Generates automatic filename format: "JudulPeta_Tanggal" (e.g. PETA_TOPOGRAFI_ONLINE_2026-10-31.png)
   */
  const formatExportFilename = (extension: 'pdf' | 'png') => {
    const rawTitle = mapTitle.trim() || `PETA_${activeMap.title.toUpperCase()}`;
    const cleanTitle = rawTitle
      .replace(/[/\\?%*:|"<>]/g, '')
      .trim()
      .replace(/\s+/g, '_');
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    return `${cleanTitle}_${dateStr}.${extension}`;
  };

  /**
   * Real High-Res Dynamic Zoom Forcing Workflow for Ultra-Crisp Basemaps (PNG / GeoPDF)
   * 1. PAKSA MINIMAL ZOOM 15 (OVERRIDE RESOLUTION):
   *    Kalkulasi map.getBoundsZoom(printBounds). Jika zoom yang didapat kurang dari 15 (misal pada skala 1:25.000 / 1:50.000),
   *    perbesar dimensi piksel container cetak tersembunyi secara proporsional (multiplier) hingga kanvas cukup besar
   *    untuk merender minimal di Level Zoom 15.
   * 2. PENYESUAIAN VEKTOR & FONT:
   *    Karena ukuran container diperbesar secara proporsional untuk memancing Zoom 15, kalikan ukuran font (label),
   *    ketebalan garis (weight Polyline), dan ukuran ikon (Marker) berdasarkan nilai multiplier tersebut.
   * 3. SCALE DOWN KE TARGET DPI:
   *    Setelah instance peta merender tile dari Zoom 15+, scale down (padatkan/resize) dimensi hasil akhir kanvas
   *    tersebut agar persis sama dengan ukuran piksel target DPI (misal: 75 / 150 / 200 DPI A4/A3) sebelum diekspor.
   * 4. LOADING STATE:
   *    Gunakan state isExporting (teks "Memproses..." dan tombol disable) serta tunggu event tileload selesai
   *    sepenuhnya (dibungkus Promise) sebelum mengeksekusi penangkapan gambar.
   */
  const prepareHighResExportCanvas = async (options?: {
    basemapOnly?: boolean;
  }): Promise<{
    canvas: HTMLCanvasElement;
    highResZoom: number;
    printTiles: OpenTopoPrintTileSpec[];
    zoomForcing: ReturnType<typeof calculateDynamicZoomForcing>;
  }> => {
    const basemapOnly = Boolean(options?.basemapOnly);
    // 1. PAKSA MINIMAL ZOOM 15 (OVERRIDE RESOLUTION):
    // Kalkulasi natural getBoundsZoom & dynamic zoom forcing multiplier
    const naturalBoundsZoom = rightMapInstanceRef.current.getBoundsZoom
      ? rightMapInstanceRef.current.getBoundsZoom(coverage.boundsUtm)
      : Math.floor(
          calculateBoundsZoom(
            coverage.boundsUtm,
            Math.round(printDims.mapFrameLogical.width * printDims.dpiScale),
            Math.round(printDims.mapFrameLogical.height * printDims.dpiScale),
            mapZone,
            isSouthHemi,
            datum
          )
        );

    const rawZoomForcing = calculateDynamicZoomForcing(
      coverage.boundsUtm,
      printDims,
      mapZone,
      isSouthHemi,
      datum,
      15 // Paksa minimal Zoom 15 agar kontur & label elevasi OpenTopoMap tidak blur
    );

    // Optimasi RAM Android WebView / Mobile (< 4 GB RAM): nonaktifkan supersampling berlebih
    const isNativeCapacitor =
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform();
    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 1024 ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(
          typeof navigator !== 'undefined' ? navigator.userAgent : ''
        ));
    const deviceMemoryGb =
      typeof navigator !== 'undefined' &&
      typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number'
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory!
        : null;

    const safeSupersampling = resolvePrintSupersamplingConfig({
      forcedZoom: rawZoomForcing.forcedZoom,
      multiplier: rawZoomForcing.multiplier,
      supersampledWidthPx: rawZoomForcing.supersampledWidthPx,
      supersampledHeightPx: rawZoomForcing.supersampledHeightPx,
      targetWidthPx: printDims.widthPx,
      targetHeightPx: printDims.heightPx,
      isNativeCapacitor,
      isMobileViewport,
      deviceMemoryGb,
    });

    const zoomForcing = {
      ...rawZoomForcing,
      multiplier: safeSupersampling.multiplier,
      supersampledWidthPx: safeSupersampling.supersampledWidthPx,
      supersampledHeightPx: safeSupersampling.supersampledHeightPx,
    };

    const useOpenTopoForPrint =
      (isOnline || openTopoTileCache.size > 0) &&
      (printMapSourceMode === 'opentopo_only' ||
        printMapSourceMode === 'raster_overlay_opentopo' ||
        !mapImage);

    const providerMaxNativeZoom = getProviderMaxNativeZoom(effectiveOnlineProvider);
    const highResZoom = Math.min(providerMaxNativeZoom, Math.max(15, zoomForcing.forcedZoom));
    let printTiles: OpenTopoPrintTileSpec[] = [];

    if (useOpenTopoForPrint) {
      // Unduh tile basemap pada minimal Zoom 15 (minZoom=15 mencegah downgrade zoom ke 14/13/12)
      printTiles = getOpenTopoTilesForUtmBounds(
        coverage.boundsUtm,
        mapZone,
        isSouthHemi,
        highResZoom,
        effectiveOnlineProvider,
        300, // Safe tile cap untuk area 1:25k dan 1:50k pada Zoom 15
        15,  // minZoom: 15 memastikan tidak ada penurunan zoom level
        datum
      );

      // 4. LOADING STATE: Bungkus dengan Promise dan tunggu seluruh tile selesai dimuat
      setExportMessage(
        `Dynamic Zoom Forcing: Memuat basemap Zoom ${highResZoom} (Alami: Zoom ${naturalBoundsZoom} • Multiplier: ${zoomForcing.multiplier}x • ${printTiles.length} tile)...`
      );
      await awaitAllPrintTilesLoaded(printTiles, 15000, (loaded, total) => {
        setExportMessage(
          `Memproses unduhan basemap (${printDpi} DPI • Zoom ${highResZoom}): ${loaded}/${total} tile selesai (${Math.round((loaded / total) * 100)}%)...`
        );
      });

      if (shouldRenderDemContoursForPrint) {
        const contourSpecs = getDemContourTilesForUtmBounds(
          coverage.boundsUtm,
          mapZone,
          isSouthHemi,
          highResZoom,
          datum
        );
        if (contourSpecs.length > 0) {
          setExportMessage(
            `Menghasilkan kontur elevasi DEM (${contourSpecs.length} tile)...`
          );
          await awaitDemContourTilesLoaded(contourSpecs, 8000);
        }
      }
    }

    // EXPORT RENDERER ADJUSTMENT: Ensure SVG path elements receive explicit inline stroke-width attributes scaled to target dimensions
    const exportStrokeScaleFactor = calculatePrintStrokeScaleFactor(printDpi, STANDARD_SCREEN_DPI) * (zoomForcing.multiplier || 1.0);
    restoreSvgStrokesRef.current = adjustSvgPathStrokeWidthsForExport(document, exportStrokeScaleFactor);

    // Uniform X/Y effectivePxPerMm canvas sizing prevents single-axis clamping on A3 across mobile & desktop
    const maxSafeExportPx = isNativeCapacitor || isMobileViewport ? 4096 : 6144;
    const uniformTargetPxPerMm = Math.min(
      printDpi / 25.4,
      maxSafeExportPx / Math.max(printDims.paperWidthMm, printDims.paperHeightMm)
    );
    const uniformTargetW = Math.max(1, Math.round(printDims.paperWidthMm * uniformTargetPxPerMm));
    const uniformTargetH = Math.max(1, Math.round(printDims.paperHeightMm * uniformTargetPxPerMm));

    const finalTargetCanvas = document.createElement('canvas');
    finalTargetCanvas.width = uniformTargetW;
    finalTargetCanvas.height = uniformTargetH;
    finalTargetCanvas.setAttribute('data-export-active', 'true');
    finalTargetCanvas.setAttribute('data-target-dpi', String(printDpi));
    finalTargetCanvas.setAttribute('data-target-resolution', `${uniformTargetW}x${uniformTargetH}`);
    finalTargetCanvas.setAttribute('data-rendered-zoom', String(highResZoom));
    finalTargetCanvas.setAttribute('data-multiplier', String(zoomForcing.multiplier));
    finalTargetCanvas.setAttribute('data-natural-zoom', String(naturalBoundsZoom));

    if (
      safeSupersampling.bypassSupersampling ||
      (zoomForcing.multiplier <= 1 &&
        zoomForcing.supersampledWidthPx === printDims.widthPx &&
        zoomForcing.supersampledHeightPx === printDims.heightPx)
    ) {
      // Single-canvas direct render path (RAM-safe for Capacitor Android / Mobile < 4 GB RAM)
      drawPrintPreview(
        true,
        highResZoom,
        printTiles,
        finalTargetCanvas,
        1,
        basemapOnly
      );
    } else {
      // Desktop supersampling path with uniform X/Y scaling and guaranteed RAM cleanup
      const maxSupersamplePx = 8192;
      const uniformSuperPxPerMm = Math.min(
        (printDpi / 25.4) * zoomForcing.multiplier,
        maxSupersamplePx / Math.max(printDims.paperWidthMm, printDims.paperHeightMm)
      );
      const hiddenCloneCanvas = document.createElement('canvas');
      hiddenCloneCanvas.width = Math.max(1, Math.round(printDims.paperWidthMm * uniformSuperPxPerMm));
      hiddenCloneCanvas.height = Math.max(1, Math.round(printDims.paperHeightMm * uniformSuperPxPerMm));
      hiddenCloneCanvas.setAttribute('data-supersampled-zoom', String(highResZoom));
      hiddenCloneCanvas.setAttribute('data-multiplier', String(zoomForcing.multiplier));
      hiddenCloneCanvas.setAttribute('data-natural-zoom', String(naturalBoundsZoom));

      try {
        drawPrintPreview(
          true,
          highResZoom,
          printTiles,
          hiddenCloneCanvas,
          zoomForcing.multiplier, // Multiplier untuk penskalaan proporsional font dan vektor
          basemapOnly
        );

        const finalCtx = finalTargetCanvas.getContext('2d');
        if (finalCtx) {
          finalCtx.imageSmoothingEnabled = true;
          finalCtx.imageSmoothingQuality = 'high';
          finalCtx.drawImage(
            hiddenCloneCanvas,
            0,
            0,
            hiddenCloneCanvas.width,
            hiddenCloneCanvas.height,
            0,
            0,
            finalTargetCanvas.width,
            finalTargetCanvas.height
          );
        }
      } finally {
        releaseCanvasMemory(hiddenCloneCanvas);
      }
    }

    // Perbarui kanvas on-screen pratinjau agar menampilkan hasil render tajam
    const onScreenCanvas = printCanvasRef.current;
    if (onScreenCanvas) {
      onScreenCanvas.width = printDims.widthPx;
      onScreenCanvas.height = printDims.heightPx;
      const oscCtx = onScreenCanvas.getContext('2d');
      if (oscCtx) {
        oscCtx.drawImage(finalTargetCanvas, 0, 0);
      }
    }

    return {
      canvas: finalTargetCanvas,
      highResZoom,
      printTiles,
      zoomForcing,
    };
  };

  /**
   * 4. REVERT & CLEANUP: Setelah canvas/blob dihasilkan, kembalikan ukuran container peta ke ukuran aslinya
   */
  const cleanupHighResExportCanvas = () => {
    if (restoreSvgStrokesRef.current) {
      restoreSvgStrokesRef.current();
      restoreSvgStrokesRef.current = null;
    }
    const canvas = printCanvasRef.current;
    if (canvas) {
      canvas.width = printDims.baseWidthPx;
      canvas.height = printDims.baseHeightPx;
      canvas.removeAttribute('data-export-active');
    }
    drawPrintPreview(false);
    rightMapInstanceRef.current.invalidateSize?.();
    rightMapInstanceRef.current.fitBounds(coverage.boundsUtm, {
      scaleRatio,
      paperSize,
      orientation,
      utmZone: mapZone,
      hemisphere: isSouthHemi ? 'S' : 'N',
    });
    setIsExporting(false);
  };

  // Export to High-Resolution GeoPDF (ISO 32000-1 /VP & /Measure + High-Quality 0.95 JPEG/PNG Basemap + Crisp Native jsPDF Vector Overlays)
  const handleExportPdf = async () => {
    clearLastWebExportInfo();
    setLastNativeExportInfo(null);
    setIsExporting(true);
    setExportMessage(
      `Memproses GeoPDF ${paperSize} (${printDpi} DPI • ${printDims.widthPx}×${printDims.heightPx} px)...`
    );
    try {
      // Render ONLY the pure stitched basemap tiles (+ calibrated raster overlay & optional Paper Print Clarity pass)
      // onto the high-DPI canvas; all grids, ticks, labels, header, scalebar, north diagram, legend, and routes
      // are drawn below as crisp native jsPDF vectors.
      const { canvas, highResZoom, zoomForcing } = await prepareHighResExportCanvas({
        basemapOnly: true,
      });

      const isLand = orientation === 'landscape';
      const pdf = new jsPDF({
        orientation: isLand ? 'landscape' : 'portrait',
        unit: 'mm',
        // Keep proven A4 preset untouched; use exact ISO millimeter page box for A3 (420x297 mm)
        // so jsPDF /MediaBox, addImage placement, and GeoPDF /BBox match with 0.0000 pt drift.
        format: paperSize === 'A3' ? (isLand ? [420, 297] : [297, 420]) : 'a4',
        compress: false,
      });

      const useOpenTopoForPrint =
        (isOnline || openTopoTileCache.size > 0) &&
        (printMapSourceMode === 'opentopo_only' ||
          printMapSourceMode === 'raster_overlay_opentopo' ||
          !mapImage);
      const showRasterForPrint =
        printMapSourceMode !== 'opentopo_only' && hasMainRasterOverlay && Boolean(mapImage);
      const renderedCanvasProjectionMode: 'EPSG:3857' | 'UTM' =
        useOpenTopoForPrint || rasterCalibration.projectionMode === 'EPSG:3857'
          ? 'EPSG:3857'
          : 'UTM';

      // ONE unified PrintGeometry single source of truth read directly from actual pdf.internal.pageSize
      const actualPageW_mm = pdf.internal.pageSize.getWidth();
      const actualPageH_mm = pdf.internal.pageSize.getHeight();
      const printGeometry = buildUnifiedPrintGeometry({
        pageW_mm: actualPageW_mm,
        pageH_mm: actualPageH_mm,
        printDims,
        coverage,
        mapZone,
        isSouthHemi,
        datum,
        projectionMode: renderedCanvasProjectionMode,
        targetDpi: printDpi,
        maxSafePx: Math.max(canvas.width, canvas.height),
      });

      renderPrintSheetNativePdfBackground(pdf, {
        paperSize,
        orientation,
      });

      // Exact floating-point pixel rectangle of the map frame on the actual uniform export canvas (canvasW x canvasH)
      const exportCanvasW = Math.max(1, canvas.width);
      const exportCanvasH = Math.max(1, canvas.height);
      const exactCanvasMapRect = {
        sx: (printDims.mapFrameLogical.left / printDims.baseWidthPx) * exportCanvasW,
        sy: (printDims.mapFrameLogical.top / printDims.baseHeightPx) * exportCanvasH,
        sw: (printDims.mapFrameLogical.width / printDims.baseWidthPx) * exportCanvasW,
        sh: (printDims.mapFrameLogical.height / printDims.baseHeightPx) * exportCanvasH,
      };

      // Exact inner map viewport rectangle (neatX_mm, neatY_mm, neatW_mm, neatH_mm) matching /BBox [llx lly urx ury]
      const mapX = printGeometry.neatX_mm;
      const mapY = printGeometry.neatY_mm;
      const mapW = printGeometry.neatW_mm;
      const mapH = printGeometry.neatH_mm;

      // Embed high-quality (0.95 JPEG or PNG fallback) pure basemap canvas at exact (mapX, mapY, mapW, mapH)
      const pdfBasemap = extractHighQualityPdfBasemapCanvasDataUrl(
        canvas,
        exactCanvasMapRect,
        {
          format: 'JPEG',
          jpegQuality: PDF_BASEMAP_JPEG_QUALITY,
        }
      );
      pdf.addImage(
        pdfBasemap.dataUrl,
        pdfBasemap.jsPdfFormat,
        mapX,
        mapY,
        mapW,
        mapH,
        undefined,
        'FAST'
      );

      // Extract optional logo data URL for native PDF header rendering
      let logoDataUrl: string | null = null;
      if (logoImage) {
        try {
          const lc = document.createElement('canvas');
          lc.width = logoImage.naturalWidth || 64;
          lc.height = logoImage.naturalHeight || 64;
          const lctx = lc.getContext('2d');
          if (lctx) {
            lctx.drawImage(logoImage, 0, 0, lc.width, lc.height);
            logoDataUrl = lc.toDataURL('image/png');
          }
          releaseCanvasMemory(lc);
        } catch {
          logoDataUrl = null;
        }
      }

      // Render all overlays (blue DMS grid, green UTM grid, ticks, coordinate labels, neatline border,
      // title header, scalebar, north diagram, legend text, and user routes/waypoints) as native jsPDF vectors
      renderPrintSheetNativePdfVectors(pdf, {
        paperSize,
        orientation,
        printDims,
        scaleRatio,
        mapTitle,
        mapSubtitle,
        sheetNumber,
        activeMapTitle: activeMap.title,
        coordDisplayMode,
        datum,
        datumName: datumInfo.name,
        mapZone,
        isSouthHemi,
        coverage,
        centerLatLon,
        renderedCanvasProjectionMode,
        showUtmGrid,
        showDmsGraticule,
        showBarScale,
        showNorthArrow,
        gridConvergenceInfo,
        fontScaleMul,
        showPrintWaypoints,
        waypoints,
        routes,
        areas,
        kmlFeatures,
        layers,
        useOpenTopoForPrint,
        printMapSourceMode,
        effectiveOnlineProvider,
        showRasterForPrint,
        logoDataUrl,
        unifiedGeometry: printGeometry,
      });

      const canvasGeoBounds = printGeometry.geoBounds;
      const geoPdfMeta = buildIsoGeoPdfMetadata(
        coverage,
        mapZone,
        isSouthHemi,
        datum,
        printDpi,
        paperSize,
        {
          projectionMode: renderedCanvasProjectionMode,
          canvasBounds: {
            north: canvasGeoBounds.north,
            south: canvasGeoBounds.south,
            east: canvasGeoBounds.east,
            west: canvasGeoBounds.west,
          },
          canvasViewport: {
            mapX: exactCanvasMapRect.sx,
            mapY: exactCanvasMapRect.sy,
            mapW: exactCanvasMapRect.sw,
            mapH: exactCanvasMapRect.sh,
            canvasW: exportCanvasW,
            canvasH: exportCanvasH,
            pageWidthPt: printGeometry.pageWidthPt,
            pageHeightPt: printGeometry.pageHeightPt,
          },
        }
      );

      console.info(
        '[GeoPDF Export]',
        JSON.stringify({
          paperSize,
          orientation,
          pageMm: [
            Number(printGeometry.pageW_mm.toFixed(4)),
            Number(printGeometry.pageH_mm.toFixed(4)),
          ],
          neatMm: [
            Number(printGeometry.neatX_mm.toFixed(4)),
            Number(printGeometry.neatY_mm.toFixed(4)),
            Number(printGeometry.neatW_mm.toFixed(4)),
            Number(printGeometry.neatH_mm.toFixed(4)),
          ],
          canvasPx: [pdfBasemap.width, pdfBasemap.height],
          aspectDiff: Number(
            Math.abs(
              pdfBasemap.width / Math.max(1, pdfBasemap.height) -
                printGeometry.neatW_mm / Math.max(1e-6, printGeometry.neatH_mm)
            ).toFixed(6)
          ),
          BBoxPt: geoPdfMeta.bbox,
        })
      );

      const rawPdfBuffer = pdf.output('arraybuffer');
      const geoPdfBytes = injectGeoPdfViewportIntoPdfBytes(new Uint8Array(rawPdfBuffer), geoPdfMeta);

      const filename = formatExportFilename('pdf');
      const blob = new Blob([geoPdfBytes as unknown as BlobPart], { type: 'application/pdf' });

      let catalogSuffix = '';
      if (autoSaveToCatalog) {
        const cleanTitle = mapTitle.trim() || `GeoPDF ${activeMap.title}`;
        const catalogId = `geopdf-export-${Date.now()}`;
        // Exclude A3/A4 paper margins, top title header, coordinate collar, and bottom legend:
        // crop ONLY the pure map viewport image paired with its exact Web Mercator-aligned LatLngBounds.
        const viewportSpec = computePrintStudioPureViewportCropSpec(
          printDims,
          coverage.boundsUtm,
          mapZone,
          isSouthHemi,
          datum,
          highResZoom
        );
        const pureViewport = extractPureCroppedCanvasDataUrl(canvas, viewportSpec.cropRect);
        const viewportScaleAdjust = pureViewport.width / Math.max(1, viewportSpec.cropRect.sw);

        const catalogItem: MapCatalogItem = {
          ...activeMap,
          id: catalogId,
          title: `${cleanTitle} (GeoPDF ${paperSize})`,
          subtitle: `${mapSubtitle || `Lembar Cetak ${paperSize}`} • 1:${scaleRatio.toLocaleString('id-ID')}`,
          category: 'custom',
          scaleLabel: `1:${scaleRatio.toLocaleString('id-ID')}`,
          scaleRatio,
          imageSrc: pureViewport.dataUrl,
          thumbnailSrc: pureViewport.dataUrl,
          fileSizeLabel: `${formatCatalogSizeBytes(geoPdfBytes.byteLength)} (${printDpi} DPI)`,
          dimensions: { w: pureViewport.width, h: pureViewport.height },
          calibration: {
            ...activeMap.calibration,
            ...viewportSpec.calibrationPatch,
            widthPixels: pureViewport.width,
            heightPixels: pureViewport.height,
            pixelRef0: [0, 0],
            pixelRef1: [pureViewport.width, pureViewport.height],
            pixelsPerKm: Number(
              (viewportSpec.calibrationPatch.pixelsPerKm * viewportScaleAdjust).toFixed(3)
            ),
          },
          isCustom: true,
          isOnlineTopo: false,
          onlineTileProvider: undefined,
          uploadedAt: new Date().toLocaleDateString('id-ID'),
        };

        try {
          saveCustomMap(catalogItem);
        } catch {
          // ignore if storage quota reached
        }

        await saveMapToUnifiedCatalog({
          id: catalogId,
          name: `${cleanTitle} (GeoPDF ${paperSize})`,
          type: 'geopdf',
          bounds: viewportSpec.bounds,
          sizeBytes: geoPdfBytes.byteLength,
          thumbnailDataUrl: pureViewport.dataUrl,
          binaryData: geoPdfBytes,
          fileName: filename,
          mimeType: 'application/pdf',
          mapCatalogItem: catalogItem,
          autoSaveToCatalog: true,
        });

        const sizeLabel = formatCatalogSizeBytes(geoPdfBytes.byteLength);
        catalogSuffix = ` • Disimpan ke Manajemen & Katalog Peta (${sizeLabel})`;
      }

      const exportRes = await exportPrintBlobFile({
        fileName: filename,
        blob,
        savedToCatalog: autoSaveToCatalog,
        keepBlobUrlAlive: true,
      });

      if (exportRes.savedToNativeDocuments || exportRes.usedCacheFallback) {
        clearLastWebExportInfo();
        onCatalogUpdated?.(exportRes.humanReadableToast || exportRes.toastMessage);
        setExportMessage(`✓ ${exportRes.humanReadableToast || exportRes.toastMessage}`);
        if (exportRes.uri) {
          setLastNativeExportInfo({
            filename: exportRes.sanitizedFilename || filename,
            uri: exportRes.uri,
          });
        }
      } else {
        setLastNativeExportInfo(null);
        const sizeLabel = formatCatalogSizeBytes(geoPdfBytes.byteLength);
        const webBlobUrl =
          exportRes.blobUrl ||
          (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(blob)
            : '');
        if (webBlobUrl) {
          setLastWebExportInfo({
            filename,
            blobUrl: webBlobUrl,
            blob,
            mimeType: 'application/pdf',
            kind: 'GeoPDF',
            sizeLabel,
          });
        }
        if (autoSaveToCatalog) {
          const cleanTitle = mapTitle.trim() || `GeoPDF ${activeMap.title}`;
          onCatalogUpdated?.(
            `✓ GeoPDF "${cleanTitle}" (${sizeLabel}) otomatis disimpan ke Manajemen & Katalog Peta.`
          );
        }
        const needsTapHint = exportRes.userActivationActive === false || exportRes.isEmbeddedFrame;
        setExportMessage(
          needsTapHint
            ? `✓ GeoPDF ${paperSize} siap (${sizeLabel} • ${printDpi} DPI): ${filename}${catalogSuffix} — Ketuk "Simpan File" di samping jika belum otomatis tersimpan.`
            : `✓ Berhasil mengunduh GeoPDF ${paperSize} (${printDpi} DPI • Zoom ${highResZoom} • Multiplier ${zoomForcing.multiplier}x): ${filename}${catalogSuffix}`
        );
      }
    } catch (err: any) {
      console.error('GeoPDF export error:', err);
      clearLastWebExportInfo();
      setLastNativeExportInfo(null);
      setExportMessage(`Gagal export GeoPDF: ${err?.message || 'Error tidak diketahui'}`);
    } finally {
      cleanupHighResExportCanvas();
    }
  };

  // Export to Ultra-High-Resolution Lossless PNG Image (75 / 150 / 200 DPI)
  const handleExportPng = async () => {
    clearLastWebExportInfo();
    setLastNativeExportInfo(null);
    setIsExporting(true);
    setExportMessage(
      `Memproses PNG ${paperSize} (${printDpi} DPI • ${printDims.widthPx}×${printDims.heightPx} px)...`
    );
    try {
      const { canvas, highResZoom, zoomForcing } = await prepareHighResExportCanvas();

      const filename = formatExportFilename('png');
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        const fallbackToDataUrl = () => {
          try {
            const pngDataUrl = canvas.toDataURL('image/png');
            fetch(pngDataUrl)
              .then((r) => r.blob())
              .then(resolve)
              .catch(reject);
          } catch (err) {
            reject(err);
          }
        };
        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((b) => {
            if (b && b.size > 0) {
              resolve(b);
            } else {
              fallbackToDataUrl();
            }
          }, 'image/png');
        } else {
          fallbackToDataUrl();
        }
      });

      let catalogSuffix = '';
      if (autoSaveToCatalog) {
        const cleanTitle = mapTitle.trim() || `PNG ${activeMap.title}`;
        const catalogId = `png-export-${Date.now()}`;
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        // Exclude A3/A4 paper margins, top title header, coordinate collar, and bottom legend:
        // crop ONLY the pure map viewport image paired with its exact Web Mercator-aligned LatLngBounds.
        const viewportSpec = computePrintStudioPureViewportCropSpec(
          printDims,
          coverage.boundsUtm,
          mapZone,
          isSouthHemi,
          datum,
          highResZoom
        );
        const pureViewport = extractPureCroppedCanvasDataUrl(canvas, viewportSpec.cropRect);
        const viewportScaleAdjust = pureViewport.width / Math.max(1, viewportSpec.cropRect.sw);

        const catalogItem: MapCatalogItem = {
          ...activeMap,
          id: catalogId,
          title: `${cleanTitle} (PNG ${paperSize})`,
          subtitle: `${mapSubtitle || `Lembar Cetak ${paperSize}`} • 1:${scaleRatio.toLocaleString('id-ID')}`,
          category: 'custom',
          scaleLabel: `1:${scaleRatio.toLocaleString('id-ID')}`,
          scaleRatio,
          imageSrc: pureViewport.dataUrl,
          thumbnailSrc: pureViewport.dataUrl,
          fileSizeLabel: `${formatCatalogSizeBytes(pngBytes.byteLength)} (${printDpi} DPI)`,
          dimensions: { w: pureViewport.width, h: pureViewport.height },
          calibration: {
            ...activeMap.calibration,
            ...viewportSpec.calibrationPatch,
            widthPixels: pureViewport.width,
            heightPixels: pureViewport.height,
            pixelRef0: [0, 0],
            pixelRef1: [pureViewport.width, pureViewport.height],
            pixelsPerKm: Number(
              (viewportSpec.calibrationPatch.pixelsPerKm * viewportScaleAdjust).toFixed(3)
            ),
          },
          isCustom: true,
          isOnlineTopo: false,
          onlineTileProvider: undefined,
          uploadedAt: new Date().toLocaleDateString('id-ID'),
        };

        try {
          saveCustomMap(catalogItem);
        } catch {
          // ignore if storage quota reached
        }

        await saveMapToUnifiedCatalog({
          id: catalogId,
          name: `${cleanTitle} (PNG ${paperSize})`,
          type: 'geotiff',
          bounds: viewportSpec.bounds,
          sizeBytes: pngBytes.byteLength,
          thumbnailDataUrl: pureViewport.dataUrl,
          binaryData: pngBytes,
          fileName: filename,
          mimeType: 'image/png',
          mapCatalogItem: catalogItem,
          autoSaveToCatalog: true,
        });

        const sizeLabel = formatCatalogSizeBytes(pngBytes.byteLength);
        catalogSuffix = ` • Disimpan ke Manajemen & Katalog Peta (${sizeLabel})`;
      }

      const exportRes = await exportPrintBlobFile({
        fileName: filename,
        blob: pngBlob,
        savedToCatalog: autoSaveToCatalog,
        keepBlobUrlAlive: true,
      });

      if (exportRes.savedToNativeDocuments || exportRes.usedCacheFallback) {
        clearLastWebExportInfo();
        onCatalogUpdated?.(exportRes.humanReadableToast || exportRes.toastMessage);
        setExportMessage(`✓ ${exportRes.humanReadableToast || exportRes.toastMessage}`);
        if (exportRes.uri) {
          setLastNativeExportInfo({
            filename: exportRes.sanitizedFilename || filename,
            uri: exportRes.uri,
          });
        }
      } else {
        setLastNativeExportInfo(null);
        const sizeLabel = formatCatalogSizeBytes(pngBlob.size);
        const webBlobUrl =
          exportRes.blobUrl ||
          (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(pngBlob)
            : '');
        if (webBlobUrl) {
          setLastWebExportInfo({
            filename,
            blobUrl: webBlobUrl,
            blob: pngBlob,
            mimeType: 'image/png',
            kind: 'PNG',
            sizeLabel,
          });
        }
        if (autoSaveToCatalog) {
          const cleanTitle = mapTitle.trim() || `PNG ${activeMap.title}`;
          onCatalogUpdated?.(
            `✓ PNG "${cleanTitle}" (${sizeLabel}) otomatis disimpan ke Manajemen & Katalog Peta.`
          );
        }
        const needsTapHint = exportRes.userActivationActive === false || exportRes.isEmbeddedFrame;
        setExportMessage(
          needsTapHint
            ? `✓ PNG ${paperSize} siap (${sizeLabel} • ${printDpi} DPI): ${filename}${catalogSuffix} — Ketuk "Simpan File" di samping jika belum otomatis tersimpan.`
            : `✓ Berhasil mengunduh PNG ${paperSize} (${printDpi} DPI • Zoom ${highResZoom} • Multiplier ${zoomForcing.multiplier}x): ${filename}${catalogSuffix}`
        );
      }
    } catch (err: any) {
      console.error('PNG export error:', err);
      clearLastWebExportInfo();
      setLastNativeExportInfo(null);
      setExportMessage(`Gagal export PNG: ${err?.message || 'Error tidak diketahui'}`);
    } finally {
      cleanupHighResExportCanvas();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Dan Cetak"
      className="fixed inset-x-0 top-12 bottom-0 z-[1050] flex items-center justify-center bg-black/60 p-0 lg:p-2 text-slate-100 animate-in fade-in duration-150 select-none"
    >
      <div className="w-full max-w-full lg:max-w-[98vw] xl:max-w-7xl h-full lg:h-full bg-slate-900 border-0 lg:border border-slate-700 rounded-none lg:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Panel: Menu "Pratinjau Dan Cetak" (Header + Resolusi & Ekspor + View Toolbar) */}
        <div
          data-testid="pratinjau-dan-cetak-top-panel"
          className="px-2.5 lg:px-4 py-1.5 lg:py-2 bg-slate-950 border-b border-slate-800 flex flex-col gap-1.5 shrink-0 sticky top-0 z-30"
        >
          {/* Row 1: Sticky Back to Map Button + Modal Title "Pratinjau Dan Cetak" + Close Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="print-modal-back-to-map-btn"
                onClick={() => (onBackToMap ? onBackToMap() : onClose())}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-colors shrink-0 cursor-pointer"
                title={t('backToMap')}
              >
                <span>{t('backToMap')}</span>
              </button>
              <div className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 shrink-0 hidden sm:flex">
                <Printer className="w-4 h-4 lg:w-4.5 lg:h-4.5" />
              </div>
              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                <h2
                  data-testid="print-modal-header-title"
                  className="font-bold text-xs sm:text-sm lg:text-base text-slate-100 truncate"
                >
                  Pratinjau Dan Cetak
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-amber-600/30 text-amber-300 border border-amber-500/40 text-[10px] font-mono font-bold">
                  {paperSize} • 1:{scaleRatio.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <button
              onClick={() => (onBackToMap ? onBackToMap() : onClose())}
              aria-label="Tutup Pratinjau Dan Cetak"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Row 2: Responsive Container for "Judul Peta Cetak (Kustom)" + "Resolusi GeoPDF & PNG (No Compress)" & Export Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-1.5 w-full">
            {/* Sub-menu: Judul Peta Cetak (Kustom) */}
            <div
              data-testid="print-custom-title-panel"
              className="lg:col-span-5 w-full p-1.5 bg-slate-900/95 border border-amber-500/40 rounded-xl flex flex-col justify-between gap-1"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <label
                  htmlFor="custom-print-map-title"
                  className="font-bold text-amber-300 text-[10px] sm:text-[11px] flex items-center gap-1.5"
                >
                  <Type className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Judul Peta Cetak (Kustom):</span>
                </label>
                <button
                  type="button"
                  data-testid="reset-print-title-btn"
                  onClick={() => {
                    setMapTitle(`PETA TOPOGRAFI ${activeMap.title.toUpperCase()}`);
                    setMapSubtitle(`LEMBAR PETA CETAK ${paperSize}`);
                    setSheetNumber('LEMBAR 5087-IV (CLAKET)');
                  }}
                  className="text-[9.5px] sm:text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors shrink-0"
                  title="Kembalikan judul peta ke default"
                >
                  Reset Judul
                </button>
              </div>

              <div className="flex flex-col gap-1 w-full">
                <input
                  id="custom-print-map-title"
                  type="text"
                  value={mapTitle}
                  onChange={(e) => setMapTitle(e.target.value)}
                  placeholder="Ketik judul peta sesuai keinginan..."
                  aria-label="Judul Peta Cetak"
                  className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 font-bold text-[11px] sm:text-xs"
                />
                <div className="grid grid-cols-2 gap-1 w-full">
                  <input
                    type="text"
                    value={mapSubtitle}
                    onChange={(e) => setMapSubtitle(e.target.value)}
                    placeholder="Subjudul / Keterangan..."
                    aria-label="Subjudul Peta Cetak"
                    className="w-full px-2 py-0.5 rounded bg-slate-950 border border-slate-800 focus:border-amber-400 focus:outline-none text-slate-300 text-[10px]"
                  />
                  <input
                    type="text"
                    value={sheetNumber}
                    onChange={(e) => setSheetNumber(e.target.value)}
                    placeholder="Nomor / Kode Lembar..."
                    aria-label="Nomor Lembar Peta Cetak"
                    className="w-full px-2 py-0.5 rounded bg-slate-950 border border-slate-800 focus:border-amber-400 focus:outline-none text-amber-300 font-mono text-[10px]"
                  />
                </div>
              </div>
            </div>

            {/* Sub-menu: "5. Resolusi GeoPDF & PNG (75, 150, 200, 300 DPI)" & Export Actions */}
            <div
              data-testid="print-resolution-export-panel"
              className="lg:col-span-7 w-full p-1.5 bg-slate-900/95 border border-emerald-500/40 rounded-xl flex flex-col justify-between gap-1"
            >
              {/* Top: Resolution Label + 75/150/200/300 DPI Selector Grid */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 w-full">
                <div className="flex items-center justify-between sm:justify-start gap-2 text-[10px] sm:text-[11px] shrink-0">
                  <span className="font-bold text-emerald-300">
                    Resolusi GeoPDF &amp; PNG (75–300 DPI):
                  </span>
                  <span className="font-mono text-[10px] text-amber-300">
                    {printDims.widthPx}×{printDims.heightPx} px
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1 font-semibold text-[10px] sm:text-[11px] w-full sm:w-auto">
                  {[
                    {
                      dpi: 75,
                      label: '75 DPI',
                      sub: paperSize === 'A3' ? (orientation === 'landscape' ? '1240×877' : '877×1240') : orientation === 'landscape' ? '877×620' : '620×877',
                    },
                    {
                      dpi: 150,
                      label: '150 DPI',
                      sub: paperSize === 'A3' ? (orientation === 'landscape' ? '2480×1754' : '1754×2480') : orientation === 'landscape' ? '1754×1240' : '1240×1754',
                    },
                    {
                      dpi: 200,
                      label: '200 DPI',
                      sub: paperSize === 'A3' ? (orientation === 'landscape' ? '3307×2339' : '2339×3307') : orientation === 'landscape' ? '2339×1654' : '1654×2339',
                    },
                    {
                      dpi: 300,
                      label: '300 DPI',
                      sub: paperSize === 'A3' ? (orientation === 'landscape' ? '4960×3508' : '3508×4960') : orientation === 'landscape' ? '3508×2480' : '2480×3508',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.dpi}
                      type="button"
                      data-testid={`print-dpi-${opt.dpi}-btn`}
                      disabled={isExporting}
                      onClick={() => setPrintDpi(opt.dpi)}
                      className={`py-0.5 px-1.5 rounded-lg border text-center leading-tight transition-all ${
                        printDpi === opt.dpi
                          ? 'bg-emerald-600 text-white border-emerald-400 shadow'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                      } ${isExporting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div>{opt.label}</div>
                      <div className="text-[8px] font-mono opacity-85">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {printDpi === 300 && (
                <div
                  data-testid="print-dpi-300-note"
                  className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-200 text-[9.5px] font-semibold leading-tight"
                >
                  💡 300 DPI direkomendasikan untuk PC/Desktop atau perangkat RAM 6GB+ (Default aman Mobile/APK: 150 DPI).
                </div>
              )}

              {/* Compact Toggles Row: Enhance for Paper Print (Default ON) & Auto-Save to Unified Offline Map Catalog */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                <label
                  data-testid="print-enhance-paper-toggle"
                  className="flex items-center gap-2 px-2 py-1 rounded-lg bg-amber-950/40 border border-amber-500/40 cursor-pointer hover:bg-amber-950/70 transition-colors"
                >
                  <input
                    type="checkbox"
                    data-testid="print-enhance-paper-checkbox"
                    checked={enhanceForPaperPrint}
                    onChange={(e) => setEnhanceForPaperPrint(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-amber-500 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] sm:text-[11px] font-bold text-amber-200 leading-tight truncate">
                    Pertajam untuk Cetak Kertas (Enhance for Paper Print)
                  </span>
                </label>

                <label
                  data-testid="print-auto-save-catalog-label"
                  className="flex items-center gap-2 px-2 py-1 rounded-lg bg-emerald-950/50 border border-emerald-500/40 cursor-pointer hover:bg-emerald-950/80 transition-colors"
                >
                  <input
                    type="checkbox"
                    data-testid="print-auto-save-catalog-checkbox"
                    checked={autoSaveToCatalog}
                    onChange={(e) => setAutoSaveToCatalog(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] sm:text-[11px] font-bold text-emerald-200 leading-tight truncate">
                    Simpan otomatis ke Manajemen &amp; Katalog Peta (Offline)
                  </span>
                </label>
              </div>

              {/* Bottom: Export GeoPDF, Export PNG & Browser Print Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-[10px] sm:text-[11px] w-full">
                <button
                  type="button"
                  data-testid="export-geopdf-btn"
                  onClick={handleExportPdf}
                  disabled={isExporting}
                  className={`py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1 shadow transition-colors ${
                    isExporting ? 'opacity-60 cursor-not-allowed' : ''
                  }`}
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                      <span className="truncate">Memproses...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3 shrink-0" />
                      <span className="truncate">Unduh GeoPDF ({printDpi} DPI)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="export-png-btn"
                  onClick={handleExportPng}
                  disabled={isExporting}
                  className={`py-1 px-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center justify-center gap-1 shadow transition-colors ${
                    isExporting ? 'opacity-60 cursor-not-allowed' : ''
                  }`}
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                      <span className="truncate">Memproses...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3 shrink-0" />
                      <span className="truncate">Unduh PNG ({printDpi} DPI)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="direct-browser-print-btn"
                  onClick={handleDirectPrint}
                  disabled={isExporting}
                  className={`col-span-2 sm:col-span-1 py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-1 transition-colors ${
                    isExporting ? 'opacity-60 cursor-not-allowed' : ''
                  }`}
                >
                  <Printer className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">Cetak Langsung (Browser Print)</span>
                </button>
              </div>
            </div>
          </div>

          {exportMessage && (
            <div className="px-2.5 py-1.5 bg-slate-900 border border-emerald-500/50 rounded-lg text-emerald-300 text-[10.5px] flex items-center justify-between gap-2 flex-wrap">
              <span className="min-w-0 flex-1 break-words">{exportMessage}</span>
              {lastNativeExportInfo?.uri && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="print-export-share-btn"
                    onClick={() =>
                      void shareNativeExportedFile(
                        lastNativeExportInfo.filename,
                        lastNativeExportInfo.uri
                      )
                    }
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-[10.5px] font-bold transition-colors cursor-pointer"
                  >
                    Bagikan / Buka
                  </button>
                  <button
                    type="button"
                    aria-label="Tutup pesan ekspor"
                    onClick={() => {
                      setExportMessage(null);
                      setLastNativeExportInfo(null);
                    }}
                    className="px-1.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10.5px] font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}
              {!lastNativeExportInfo?.uri && lastWebExportInfo && (
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <a
                    href={lastWebExportInfo.blobUrl}
                    download={lastWebExportInfo.filename}
                    data-testid="print-export-manual-download-btn"
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-[10.5px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3 shrink-0" />
                    <span>Simpan File ({lastWebExportInfo.sizeLabel})</span>
                  </a>
                  <button
                    type="button"
                    data-testid="print-export-web-share-btn"
                    onClick={() => {
                      void shareOrSaveWebBlobFile({
                        fileName: lastWebExportInfo.filename,
                        blob: lastWebExportInfo.blob,
                        mimeType: lastWebExportInfo.mimeType,
                        blobUrl: lastWebExportInfo.blobUrl,
                      }).then((outcome) => {
                        if (outcome === 'shared' || outcome === 'saved_picker') {
                          setExportMessage(
                            `✓ ${lastWebExportInfo.kind} berhasil disimpan/dibagikan: ${lastWebExportInfo.filename}`
                          );
                        }
                      });
                    }}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-[10.5px] font-bold transition-colors cursor-pointer"
                  >
                    Bagikan / Simpan ke HP
                  </button>
                  <button
                    type="button"
                    aria-label="Tutup pesan ekspor"
                    onClick={() => {
                      setExportMessage(null);
                      clearLastWebExportInfo();
                    }}
                    className="px-1.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10.5px] font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Row 3: View Mode Tabs & Viewport Lock */}
          <div className="flex items-center justify-between text-xs gap-1 flex-wrap">
            {/* View Mode Tabs */}
            <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-900 p-0.5 rounded-xl border border-slate-800 flex-wrap">
              <button
                onClick={() => {
                  setViewMode('split');
                  setMobileShowSettings(false);
                }}
                className={`py-1 px-1.5 sm:px-2.5 rounded-lg flex items-center gap-1 text-[10px] sm:text-xs font-semibold transition-all ${
                  viewMode === 'split' && !mobileShowSettings
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Columns className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Tampilan Kembar (Wilayah Area Print + Hasil Cetak {paperSize})</span>
                <span className="sm:hidden">Kembar</span>
              </button>

              <button
                onClick={() => {
                  setViewMode('frame');
                  setMobileShowSettings(false);
                }}
                className={`py-1 px-1.5 sm:px-2.5 rounded-lg flex items-center gap-1 text-[10px] sm:text-xs font-semibold transition-all ${
                  viewMode === 'frame' && !mobileShowSettings
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Fokus Wilayah / Area Print</span>
                <span className="sm:hidden">Area Peta</span>
              </button>

              <button
                onClick={() => {
                  setViewMode('preview');
                  setMobileShowSettings(false);
                }}
                className={`py-1 px-1.5 sm:px-2.5 rounded-lg flex items-center gap-1 text-[10px] sm:text-xs font-semibold transition-all ${
                  viewMode === 'preview' && !mobileShowSettings
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Fokus Lembar Hasil Cetak {paperSize}</span>
                <span className="sm:hidden">Hasil {paperSize}</span>
              </button>

              {/* Dedicated Android / Mobile (< lg) Settings Toggle Button so Canvases are never crushed */}
              <button
                type="button"
                onClick={() => setMobileShowSettings((prev) => !prev)}
                className={`lg:hidden py-1 px-1.5 sm:px-2.5 rounded-lg flex items-center gap-1 text-[10px] sm:text-xs font-bold transition-all ${
                  mobileShowSettings
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-800 text-amber-300 hover:text-white border border-amber-500/40'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>{mobileShowSettings ? 'Tutup' : 'Pengaturan'}</span>
              </button>
            </div>

            {/* Lock / Unlock Viewport Synchronization & Tile Loading Status */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="print-lock-viewport-btn"
                onClick={() => setIsViewportLocked((prev) => !prev)}
                title={
                  isViewportLocked
                    ? 'Terkunci 1:1 ke Layar Utama (WYSIWYG). Klik untuk membuka kunci dan menggeser bebas.'
                    : 'Bebas Geser. Klik untuk mengunci kembali ke posisi layar utama.'
                }
                className={`px-1.5 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition-all ${
                  isViewportLocked
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 hover:bg-amber-500/30'
                    : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700'
                }`}
              >
                {isViewportLocked ? (
                  <>
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span className="hidden sm:inline">Terkunci (Layar Utama)</span>
                    <span className="sm:hidden">Terkunci</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3 text-slate-400" />
                    <span className="hidden sm:inline">Bebas Geser</span>
                    <span className="sm:hidden">Bebas</span>
                  </>
                )}
              </button>

              {tileLoadingStatus.isLoading && (
                <span className="flex items-center gap-1 text-[10px] sm:text-[10.5px] font-bold text-sky-400 bg-sky-950/80 px-2 py-0.5 rounded border border-sky-800/80">
                  <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
                  <span>Memuat tile ({tileLoadingStatus.loaded}/{tileLoadingStatus.total})...</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Main Workspace: Interactive Canvases (Left/Center) + Settings Sidebar (Right) */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row min-h-0">
          {/* Interactive Visual Workspace — Full Height on Android (< lg) when Settings Drawer is closed */}
          <div
            className={`${
              mobileShowSettings ? 'hidden lg:grid' : 'grid'
            } flex-1 overflow-hidden min-h-0 ${
              viewMode === 'split'
                ? 'grid-cols-1 lg:grid-cols-2 grid-rows-2 lg:grid-rows-1 divide-y lg:divide-y-0 lg:divide-x divide-slate-800'
                : 'grid-cols-1 grid-rows-1'
            }`}
          >
            {/* ============================================================== */}
            {/* PANEL 1: WILAYAH / AREA PRINT (DRAG / PAN KOTAK BINGKAI CETAK) */}
            {/* ============================================================== */}
            <div
              className={`flex flex-col bg-slate-950 relative overflow-hidden min-h-0 ${
                viewMode === 'preview' ? 'hidden' : ''
              }`}
            >
              <div className="px-2 sm:px-3 py-1 sm:py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-1.5 sm:gap-2 text-xs shrink-0 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono font-bold text-[9.5px] sm:text-[10px]">
                    WILAYAH / AREA PRINT
                  </span>
                  <span className="hidden sm:inline font-semibold text-slate-200">
                    Drag & Zoom Wilayah Peta
                  </span>
                </div>

                {/* Toggle Drag Mode: Move Crop Box vs Pan Overview Map + Quick Center Button */}
                <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                  <button
                    onClick={() => {
                      const b = getActiveMapBoundsAndCenter();
                      setCropCenterUtm([b.centerE, b.centerN]);
                      setOverviewPan({ x: 0, y: 0 });
                      setOverviewZoom(1);
                    }}
                    className="px-1.5 sm:px-2 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 text-emerald-200 text-[10px] font-bold flex items-center gap-1 transition-colors"
                    title="Langsung pusatkan kotak cetak A4 ke koordinat tengah peta aktif"
                  >
                    <Crosshair className="w-3 h-3 text-emerald-300" />
                    <span className="hidden sm:inline">Pusatkan ke Peta ({defaultCenter.current[0]}E, {defaultCenter.current[1]}N)</span>
                    <span className="sm:hidden">Pusatkan</span>
                  </button>

                  <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                    <button
                      onClick={() => setOverviewDragMode('crop-box')}
                      className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        overviewDragMode === 'crop-box'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Geser kotak oranye untuk memilih wilayah cetak A4"
                    >
                      <Move className="w-3 h-3" />
                      <span className="hidden sm:inline">Geser Kotak Cetak</span>
                      <span className="sm:hidden">Kotak</span>
                    </button>
                    <button
                      onClick={() => setOverviewDragMode('pan-map')}
                      className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        overviewDragMode === 'pan-map'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Geser (Pan) tampilan keseluruhan peta wilayah"
                    >
                      <Hand className="w-3 h-3" />
                      <span className="hidden sm:inline">Pan Peta Wilayah</span>
                      <span className="sm:hidden">Pan Peta</span>
                    </button>
                  </div>
                </div>
              </div>

              <div
                ref={frameContainerRef}
                className={`flex-1 relative overflow-hidden bg-slate-950 touch-none ${
                  overviewDragMode === 'pan-map' ? 'cursor-grab active:cursor-grabbing' : 'cursor-move'
                }`}
              >
                <canvas
                  ref={frameCanvasRef}
                  data-testid="print-modal-left-overview-canvas"
                  data-synced-center-utm={`${Math.round(coverage.centerUtm[0])},${Math.round(coverage.centerUtm[1])}`}
                  data-synced-bounds-utm={`${Math.round(coverage.boundsUtm.minE)},${Math.round(coverage.boundsUtm.minN)},${Math.round(coverage.boundsUtm.maxE)},${Math.round(coverage.boundsUtm.maxN)}`}
                  data-synced-scale={String(scaleRatio)}
                  data-synced-zoom={String(syncedZoom)}
                  data-synced-provider={effectiveOnlineProvider}
                  data-synced-source-mode={printMapSourceMode}
                  width={frameCanvasSize.w}
                  height={frameCanvasSize.h}
                  onMouseDown={(e) => handleStartDrag(e, 'frame')}
                  onMouseMove={handleMoveDrag}
                  onMouseUp={handleEndDrag}
                  onMouseLeave={handleEndDrag}
                  onTouchStart={(e) => handleTouchStart(e, 'frame')}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleEndDrag}
                  onTouchCancel={handleEndDrag}
                  onWheel={handleOverviewWheel}
                  className="block w-full h-full touch-none"
                />

                {/* Touch-Friendly Directional Nudge Pad for Precise Print Area Positioning */}
                <div className="absolute bottom-2 sm:bottom-3 right-2 sm:right-3 bg-slate-900/95 border border-slate-700 rounded-xl p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1 shadow-lg z-10">
                  <button
                    type="button"
                    onClick={() => handleNudgePrintArea(-250, 0)}
                    title="Geser Area Cetak ke Barat (-250m)"
                    className="p-1 sm:p-1.5 hover:bg-slate-800 active:bg-amber-600 rounded-lg text-slate-200 transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <div className="flex flex-col gap-0.5 sm:gap-1">
                    <button
                      type="button"
                      onClick={() => handleNudgePrintArea(0, 250)}
                      title="Geser Area Cetak ke Utara (+250m)"
                      className="p-1 sm:p-1.5 hover:bg-slate-800 active:bg-amber-600 rounded-lg text-slate-200 transition-colors"
                    >
                      <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNudgePrintArea(0, -250)}
                      title="Geser Area Cetak ke Selatan (-250m)"
                      className="p-1 sm:p-1.5 hover:bg-slate-800 active:bg-amber-600 rounded-lg text-slate-200 transition-colors"
                    >
                      <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNudgePrintArea(250, 0)}
                    title="Geser Area Cetak ke Timur (+250m)"
                    className="p-1 sm:p-1.5 hover:bg-slate-800 active:bg-amber-600 rounded-lg text-slate-200 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </div>

                {/* Overview Drag & Zoom Controls */}
                <div className="absolute bottom-2 sm:bottom-3 left-2 sm:left-3 bg-slate-900/95 border border-slate-700 rounded-lg px-1.5 sm:px-2 py-0.5 sm:py-1 flex items-center gap-1 sm:gap-1.5 shadow-lg z-10 text-xs">
                  <button
                    onClick={() => setOverviewZoom((z) => Math.max(0.5, Number((z * 0.8).toFixed(2))))}
                    title="Perkecil Tampilan Wilayah Peta"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={50}
                    max={400}
                    value={Math.round(overviewZoom * 100)}
                    onChange={(e) => setOverviewZoom(Number(e.target.value) / 100)}
                    title="Slider Zoom Wilayah Peta"
                    className="w-12 sm:w-16 accent-amber-500 cursor-pointer"
                  />
                  <button
                    onClick={() => setOverviewZoom((z) => Math.min(5, Number((z * 1.25).toFixed(2))))}
                    title="Perbesar Tampilan Wilayah Peta"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono px-0.5 sm:px-1 text-[10px] text-amber-300">
                    {Math.round(overviewZoom * 100)}%
                  </span>
                  <button
                    onClick={() => {
                      setOverviewZoom(1);
                      setOverviewPan({ x: 0, y: 0 });
                    }}
                    title="Reset Zoom Wilayah"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Live On-Screen Coordinate & Grid Convergence Badge at Top Left of Area Print */}
                <div className="absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 bg-slate-900/90 border border-slate-700 rounded-lg px-2 sm:px-2.5 py-0.5 sm:py-1 text-[9.5px] sm:text-[10px] font-mono shadow-lg pointer-events-none space-y-0.5">
                  {(coordDisplayMode === 'UTM' || coordDisplayMode === 'BOTH') && (
                    <div className="text-emerald-300 font-semibold">
                      UTM Pusat: {Math.round(coverage.centerUtm[0])} mE,{' '}
                      {Math.round(coverage.centerUtm[1])} mN
                    </div>
                  )}
                  {(coordDisplayMode === 'GEO' || coordDisplayMode === 'BOTH') && (
                    <div className="text-sky-300 font-semibold">
                      Lat/Long: {formatDMS(centerLatLon.lat, true)}{' '}
                      {formatDMS(centerLatLon.lon, false)}
                    </div>
                  )}
                  {coordDisplayMode === 'NONE' && (
                    <div className="text-rose-300 font-semibold">
                      Mode: Tanpa Lat/Long & Tanpa Easting/Northing
                    </div>
                  )}
                  <div className="hidden sm:block text-amber-300 text-[9.5px]">
                    Konvergensi Grid (γ): {formatAngleDms(gridConvergenceInfo.convergenceAbsDeg, 0)}{' '}
                    {gridConvergenceInfo.direction === 'W' ? 'B' : 'T'}
                  </div>
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* PANEL 2: PRATINJAU LEMBAR HASIL CETAK A4 (ALWAYS MOUNTED!)     */}
            {/* ============================================================== */}
            <div
              className={`flex flex-col bg-slate-950 relative overflow-hidden min-h-0 ${
                viewMode === 'frame' ? 'hidden' : ''
              }`}
            >
              <div className="px-2 sm:px-3 py-1 sm:py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-1.5 sm:gap-2 text-xs shrink-0 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-bold text-[9.5px] sm:text-[10px]">
                    HASIL CETAK {paperSize}
                  </span>
                  <span className="hidden sm:flex font-semibold text-slate-200 items-center gap-1">
                    <Move className="w-3.5 h-3.5 text-amber-400" />
                    Drag & Zoom Peta Langsung di Lembar {paperSize}
                  </span>
                </div>
                <span className="font-mono text-[10px] sm:text-[10.5px] text-emerald-300">
                  γ = {formatAngleDms(gridConvergenceInfo.convergenceAbsDeg, 0)}{' '}
                  {gridConvergenceInfo.direction === 'W' ? 'B' : 'T'} •{' '}
                  {coordDisplayMode === 'UTM'
                    ? 'Northing & Easting (mN/mE)'
                    : coordDisplayMode === 'GEO'
                    ? 'Lat / Long (DMS)'
                    : coordDisplayMode === 'BOTH'
                    ? 'UTM + Lat/Long'
                    : 'Tanpa Lat/Long & Easting/Northing'}
                </span>
              </div>

              <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-auto p-1.5 sm:p-3 bg-slate-950/90 touch-none">
                <div
                  className="w-full h-full transition-transform duration-75 origin-center flex items-center justify-center"
                  style={{ transform: `scale(${previewZoom})` }}
                >
                  <canvas
                    ref={printCanvasRef}
                    data-testid="print-modal-right-sheet-canvas"
                    data-synced-center-utm={`${Math.round(coverage.centerUtm[0])},${Math.round(coverage.centerUtm[1])}`}
                    data-synced-bounds-utm={`${Math.round(coverage.boundsUtm.minE)},${Math.round(coverage.boundsUtm.minN)},${Math.round(coverage.boundsUtm.maxE)},${Math.round(coverage.boundsUtm.maxN)}`}
                    data-synced-scale={String(scaleRatio)}
                    data-synced-zoom={String(syncedZoom)}
                    data-synced-provider={effectiveOnlineProvider}
                    data-synced-source-mode={printMapSourceMode}
                    onMouseDown={(e) => handleStartDrag(e, 'preview')}
                    onMouseMove={handleMoveDrag}
                    onMouseUp={handleEndDrag}
                    onMouseLeave={handleEndDrag}
                    onTouchStart={(e) => handleTouchStart(e, 'preview')}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleEndDrag}
                    onTouchCancel={handleEndDrag}
                    onWheel={handlePreviewWheel}
                    title="Klik dan geser (drag/pan) untuk menggeser wilayah peta, atau gunakan roda mouse untuk zoom lembar A4"
                    style={{
                      maxHeight: '100%',
                      maxWidth: '100%',
                      aspectRatio: `${printDims.baseWidthPx} / ${printDims.baseHeightPx}`,
                    }}
                    className="w-auto h-auto max-w-full max-h-full object-contain rounded-lg shadow-2xl border border-slate-700 bg-white cursor-grab active:cursor-grabbing touch-none"
                  />
                </div>

                {/* A4 Sheet Preview Zoom Controls */}
                <div className="absolute top-2 sm:top-3 right-2 sm:right-3 bg-slate-900/95 border border-slate-700 rounded-lg px-1.5 sm:px-2 py-0.5 sm:py-1 flex items-center gap-1 sm:gap-1.5 shadow-lg z-10 text-xs">
                  <button
                    onClick={() => setPreviewZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                    title="Perkecil Tampilan Lembar A4"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={75}
                    max={250}
                    value={Math.round(previewZoom * 100)}
                    onChange={(e) => setPreviewZoom(Number(e.target.value) / 100)}
                    title="Slider Zoom Lembar Cetak A4"
                    className="w-12 sm:w-16 accent-emerald-500 cursor-pointer"
                  />
                  <button
                    onClick={() => setPreviewZoom((z) => Math.min(3.0, Number((z + 0.25).toFixed(2))))}
                    title="Perbesar Tampilan Lembar A4 (Inspeksi Detail Grid Convergence)"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono px-0.5 sm:px-1 text-[10px] text-emerald-300">
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <button
                    onClick={() => setPreviewZoom(1)}
                    title="Reset Zoom Lembar A4"
                    className="p-1 hover:bg-slate-800 rounded text-slate-200"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ================================================================ */}
          {/* CONTROLS & CONFIGURATION SIDEBAR (RIGHT ON DESKTOP, DRAWER ON ANDROID) */}
          {/* ================================================================ */}
          <div
            className={`${
              mobileShowSettings ? 'flex flex-1' : 'hidden'
            } lg:flex lg:flex-none w-full lg:w-88 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex-col gap-2 shrink-0 overflow-y-auto p-2.5 text-xs`}
          >
            {/* Mobile/Android Sticky Return Bar inside Settings Drawer */}
            <div className="lg:hidden sticky top-0 z-20 bg-slate-950/95 border border-emerald-500/50 rounded-xl p-2 flex items-center justify-between gap-2 shadow-lg">
              <span className="font-bold text-emerald-300 text-xs flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Pengaturan Lanjutan</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileShowSettings(false)}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow"
              >
                ✓ Selesai & Lihat Peta
              </button>
            </div>

            {/* 1. Panel Utama: Area Cetak Peta (Kertas A4/A3, Skala Baku & Koordinat Layar/Cetak) */}
            <div
              data-testid="modal-area-cetak-peta-panel"
              className="p-3 bg-slate-950/95 border border-amber-500/50 rounded-xl flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Area Cetak Peta (Kertas, Skala &amp; Koordinat)</span>
                </span>
                <span className="text-[10px] text-amber-400 font-mono">
                  {paperSize} • 1:{scaleRatio.toLocaleString('id-ID')}
                </span>
              </div>

              {/* A. Pengaturan Kertas (A4 / A3) & Orientasi */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-slate-200 flex items-center justify-between">
                  <span>Kertas (A4 / A3) &amp; Orientasi:</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {coverage.paperWidthMm}×{coverage.paperHeightMm} mm
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-1.5 font-semibold">
                  <button
                    type="button"
                    data-testid="print-paper-a4-btn"
                    onClick={() => setPaperSize('A4')}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      paperSize === 'A4'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-md'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Kertas A4 (297×210)
                  </button>
                  <button
                    type="button"
                    data-testid="print-paper-a3-btn"
                    onClick={() => setPaperSize('A3')}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      paperSize === 'A3'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-md'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Kertas A3 (420×297)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      orientation === 'landscape'
                        ? 'bg-blue-600 text-white border-blue-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Landscape ({paperSize === 'A3' ? '420×297' : '297×210'})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      orientation === 'portrait'
                        ? 'bg-blue-600 text-white border-blue-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Portrait ({paperSize === 'A3' ? '297×420' : '210×297'})
                  </button>
                </div>
              </div>

              {/* B. Pengaturan Skala Baku (1:10.000, 1:25.000, 1:50.000) */}
              <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-800/80">
                <label className="text-[11px] font-bold text-slate-200 flex items-center justify-between">
                  <span>Skala Baku Taktis:</span>
                  <span className="text-[10px] text-amber-400 font-mono">
                    1:{scaleRatio.toLocaleString('id-ID')}
                  </span>
                </label>
                <div className="grid grid-cols-3 gap-1.5 font-semibold">
                  {FIXED_TACTICAL_PRINT_SCALES.map((sVal) => (
                    <button
                      key={sVal}
                      type="button"
                      data-testid={`print-modal-scale-${sVal}-btn`}
                      onClick={() => setScaleRatio(sVal)}
                      className={`py-1.5 px-2 rounded-lg border text-center font-mono transition-all ${
                        scaleRatio === sVal
                          ? 'bg-yellow-400 text-slate-950 border-yellow-300 font-extrabold shadow-md'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      1:{sVal.toLocaleString('id-ID')}
                    </button>
                  ))}
                </div>
              </div>

              {/* C. Pengaturan Koordinat (Layar & Cetak) — Responsive 2-Col Grid */}
              <div
                data-testid="modal-coord-selector"
                className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-800/80"
              >
                <label className="text-[11px] font-bold text-emerald-300 flex items-center justify-between">
                  <span>Koordinat (Layar &amp; Cetak):</span>
                  <span className="text-[10px] font-mono bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-500/40">
                    {coordDisplayMode}
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-1.5 font-semibold">
                  <button
                    type="button"
                    data-testid="modal-coord-utm-btn"
                    onClick={() => setCoordDisplayMode('UTM')}
                    className={`py-1.5 px-2 rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                      coordDisplayMode === 'UTM'
                        ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5 shrink-0" />
                    <span>UTM</span>
                  </button>

                  <button
                    type="button"
                    data-testid="modal-coord-geo-btn"
                    onClick={() => setCoordDisplayMode('GEO')}
                    className={`py-1.5 px-2 rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                      coordDisplayMode === 'GEO'
                        ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>Geografis</span>
                  </button>

                  <button
                    type="button"
                    data-testid="modal-coord-both-btn"
                    onClick={() => setCoordDisplayMode('BOTH')}
                    className={`py-1.5 px-2 rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                      coordDisplayMode === 'BOTH'
                        ? 'bg-purple-600 text-white border-purple-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>Keduanya</span>
                  </button>

                  <button
                    type="button"
                    data-testid="modal-coord-none-btn"
                    onClick={() => setCoordDisplayMode('NONE')}
                    className={`py-1.5 px-2 rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                      coordDisplayMode === 'NONE'
                        ? 'bg-rose-600 text-white border-rose-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                    <span>Tanpa Lat/Long</span>
                  </button>
                </div>

                {/* Live Coordinate Summary of the Selected Print Area & All 4 Corners */}
                <div
                  data-testid="print-four-corners-summary"
                  className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg font-mono text-[10px] space-y-1"
                >
                  <div className="text-slate-300 font-sans font-semibold text-[10px] flex items-center justify-between">
                    <span>
                      {coordDisplayMode === 'NONE'
                        ? 'Mode Cetak: Tanpa Garis & Label Koordinat (Polos)'
                        : 'Koordinat Batas 4 Pojok Dalam Peta:'}
                    </span>
                    {coordDisplayMode !== 'NONE' && (
                      <span className="text-[9px] font-mono text-emerald-400">
                        Vert: E/Lon • Horiz: N/Lat
                      </span>
                    )}
                  </div>
                  {coordDisplayMode !== 'NONE' && (
                    <div className="grid grid-cols-1 gap-0.5 pt-0.5">
                      {cornerCoords.all.map((c) => (
                        <div
                          key={c.cornerId}
                          data-testid={`print-corner-${c.cornerId.toLowerCase()}`}
                          className="flex flex-col bg-slate-950/80 px-1.5 py-1 rounded border border-slate-800/80"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-amber-300 font-bold text-[9.5px]">
                              {c.cornerNameId}:
                            </span>
                            <span
                              className={`text-[9.5px] font-bold ${
                                coordDisplayMode === 'GEO' ? 'text-sky-300' : 'text-emerald-300'
                              }`}
                            >
                              {c.primaryText}
                            </span>
                          </div>
                          {c.secondaryText && (
                            <div className="text-right text-[9px] text-sky-300">
                              {c.secondaryText}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* D. Datum Geodesi (WGS 84 / DGN 95) */}
              <div className="grid grid-cols-2 gap-1.5 font-semibold pt-1.5 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setDatum('WGS84')}
                  className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                    datum === 'WGS84'
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  WGS 84 (Global)
                </button>
                <button
                  type="button"
                  onClick={() => setDatum('DGN95')}
                  className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                    datum === 'DGN95'
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  DGN 95 (Indonesia)
                </button>
              </div>

              {/* Smooth Drag vs Snap Toggle & Direct Coordinate Inputs */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <label className="flex items-center justify-between cursor-pointer text-[11px] text-slate-300">
                  <span>Kunci (Snap) Geseran ke Grid 500m</span>
                  <input
                    type="checkbox"
                    checked={snapTo1km}
                    onChange={(e) => setSnapTo1km(e.target.checked)}
                    className="rounded accent-amber-500"
                  />
                </label>

                {/* Direct Easting / Northing Coordinate Inputs for Print Area Center */}
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-semibold text-emerald-300">Koordinat Pusat Jendela Print (UTM):</span>
                    <span className="font-mono text-[9.5px]">Zona {mapZone}{isSouthHemi ? 'S' : 'N'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[9.5px] text-slate-400 block">Easting (mE)</label>
                      <input
                        type="number"
                        value={Math.round(cropCenterUtm[0])}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val)) {
                            setCropCenterUtm([val, cropCenterUtm[1]]);
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-emerald-300 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9.5px] text-slate-400 block">Northing (mN)</label>
                      <input
                        type="number"
                        value={Math.round(cropCenterUtm[1])}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val)) {
                            setCropCenterUtm([cropCenterUtm[0], val]);
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-emerald-300 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => {
                      const b = getActiveMapBoundsAndCenter();
                      setCropCenterUtm([b.centerE, b.centerN]);
                      setOverviewPan({ x: 0, y: 0 });
                      setOverviewZoom(1);
                    }}
                    className="py-1.5 px-2 rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 font-semibold text-[11px] truncate"
                    title="Pusatkan area cetak langsung ke koordinat tengah peta aktif"
                  >
                    📍 Koordinat Peta
                  </button>
                  <button
                    onClick={handleSnapToRomer}
                    disabled={!romerCenterUtm}
                    className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-[11px] truncate"
                  >
                    🎯 Posisi Protraktor
                  </button>
                </div>

                {waypoints.length > 0 && (
                  <select
                    onChange={(e) => {
                      const wp = waypoints.find((w) => w.id === e.target.value);
                      if (wp) handleSnapToWaypoint(wp);
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-1 text-[11px] text-slate-200"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Pusatkan Area Cetak ke Landmark...
                    </option>
                    {waypoints.map((wp) => (
                      <option key={wp.id} value={wp.id}>
                        {wp.name} ({wp.utmEasting}mE, {wp.utmNorthing}mN)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* 0. High-Legibility Print Font Family & Size Selector */}
            <div className="p-2.5 bg-slate-950/90 border border-amber-500/40 rounded-xl space-y-1.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-bold text-emerald-300">
                    Jenis & Ukuran Font Peta Cetak (Jelas & Terbaca):
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-mono text-[9.5px]">
                    HALO KONTRAS TINGGI
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 font-semibold text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setPrintFontFamily('tactical_sans')}
                    className={`py-1 px-1.5 rounded-lg border text-center transition-all ${
                      printFontFamily === 'tactical_sans'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                    title="Plus Jakarta Sans / Arial Bold — Paling tegas & mudah dibaca di lapangan"
                  >
                    Sans Taktis
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFontFamily('technical_mono')}
                    className={`py-1 px-1.5 rounded-lg border text-center font-mono transition-all ${
                      printFontFamily === 'technical_mono'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                    title="JetBrains Mono Bold — Angka koordinat tabular presisi"
                  >
                    Mono Teknis
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFontFamily('classic_serif')}
                    className={`py-1 px-1.5 rounded-lg border text-center font-serif transition-all ${
                      printFontFamily === 'classic_serif'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                    title="Georgia / Serif Bold — Gaya peta topografi RBI klasik"
                  >
                    Serif RBI
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1 font-semibold text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPrintFontSizePreset('standard')}
                    className={`py-1 px-1.5 rounded border text-center transition-all ${
                      printFontSizePreset === 'standard'
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Ukuran Standar
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFontSizePreset('large')}
                    className={`py-1 px-1.5 rounded border text-center transition-all ${
                      printFontSizePreset === 'large'
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Besar & Tegas
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFontSizePreset('extra_clear')}
                    className={`py-1 px-1.5 rounded border text-center transition-all ${
                      printFontSizePreset === 'extra_clear'
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Ekstra Jelas
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPrintWaypoints}
                      onChange={(e) => setShowPrintWaypoints(e.target.checked)}
                      className="rounded accent-amber-500"
                    />
                    <span>Cetak Label Landmark</span>
                  </label>
                  <span className="font-mono text-[9.5px] text-emerald-400">
                    UTM: Hanya mE & mN
                  </span>
                </div>
              </div>
            </div>

            {/* 0B. Sumber Peta Cetak: Peta Raster & Peta Online OpenTopoMap (Overlay / Mandiri) */}
            <div className="p-2.5 bg-slate-950/95 border border-emerald-500/40 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sumber Peta Cetak (Raster & OpenTopoMap):</span>
                </span>
                <span
                  className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded flex items-center gap-1 border ${
                    isOnline
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-950 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {isOnline ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                  <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1">
                {!activeMap.isOnlineTopo && (
                  <button
                    type="button"
                    data-testid="print-source-raster-overlay-btn"
                    onClick={() => {
                      setPrintMapSourceMode('raster_overlay_opentopo');
                    }}
                    className={`py-1.5 px-2.5 rounded-lg border text-left transition-all flex items-center justify-between ${
                      printMapSourceMode === 'raster_overlay_opentopo'
                        ? 'bg-emerald-600 text-white border-emerald-400 font-bold shadow-sm'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>Overlay: Peta Raster di Atas OpenTopoMap</span>
                    </span>
                    <span className="text-[9.5px] font-mono opacity-90">Overlay</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="print-source-opentopo-only-btn"
                  onClick={() => {
                    setPrintMapSourceMode('opentopo_only');
                  }}
                  className={`py-1.5 px-2.5 rounded-lg border text-left transition-all flex items-center justify-between ${
                    printMapSourceMode === 'opentopo_only'
                      ? 'bg-emerald-600 text-white border-emerald-400 font-bold shadow-sm'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>Hanya OpenTopoMap (Tanpa Peta Raster)</span>
                  </span>
                  <span className="text-[9.5px] font-mono opacity-90">Online</span>
                </button>

                {!activeMap.isOnlineTopo && (
                  <button
                    type="button"
                    data-testid="print-source-raster-only-btn"
                    onClick={() => setPrintMapSourceMode('raster_only')}
                    className={`py-1.5 px-2.5 rounded-lg border text-left transition-all flex items-center justify-between ${
                      printMapSourceMode === 'raster_only'
                        ? 'bg-amber-600 text-white border-amber-400 font-bold shadow-sm'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                    }`}
                  >
                    <span>Hanya Peta Raster ({activeMap.title})</span>
                    <span className="text-[9.5px] font-mono opacity-90">Offline</span>
                  </button>
                )}
              </div>

              {printMapSourceMode === 'raster_overlay_opentopo' && !activeMap.isOnlineTopo && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[10.5px] text-slate-300 bg-slate-900/90 px-2.5 py-1.5 rounded-lg border border-slate-800">
                  <span>Opasitas Overlay Peta Raster:</span>
                  <div className="flex items-center gap-1">
                    {[
                      { label: '100%', val: 1 },
                      { label: '85%', val: 0.85 },
                      { label: '65%', val: 0.65 },
                      { label: '40%', val: 0.4 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => {
                          setPrintRasterOverlayOpacity(opt.val);
                          onUpdateLayers?.((prev) => ({
                            ...prev,
                            rasterOverlayOpacity: opt.val,
                          }));
                        }}
                        className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold transition-colors ${
                          Math.abs(printRasterOverlayOpacity - opt.val) < 0.05
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isOnline &&
                (printMapSourceMode === 'opentopo_only' ||
                  printMapSourceMode === 'raster_overlay_opentopo' ||
                  activeMap.isOnlineTopo) &&
                (() => {
                  const previewAttr = getOpenTopoPrintAttribution({
                    useOpenTopoForPrint: true,
                    printMapSourceMode,
                    provider: effectiveOnlineProvider,
                    hasRasterOverlay:
                      printMapSourceMode === 'raster_overlay_opentopo' && Boolean(mapImage),
                  });
                  const providerHeading =
                    effectiveOnlineProvider === 'terrain_hillshade'
                      ? 'Watermark & Izin Peta Terrain Hillshade (Aktif):'
                      : effectiveOnlineProvider === 'rbi_big'
                      ? 'Watermark & Izin Peta RBI Indonesia (BIG) (Aktif):'
                      : effectiveOnlineProvider === 'esri_world_imagery'
                      ? 'Watermark & Izin Peta Esri Imagery (Aktif):'
                      : 'Watermark & Izin Peta OpenTopoMap (Aktif):';
                  const licenseTag =
                    effectiveOnlineProvider === 'opentopomap'
                      ? 'CC-BY-SA / ODbL'
                      : effectiveOnlineProvider === 'rbi_big'
                      ? 'BIG Indonesia'
                      : 'Esri ArcGIS';
                  return (
                    <div
                      data-testid="print-opentopo-attribution-info"
                      className="p-2 bg-slate-900/90 border border-emerald-500/30 rounded-lg text-[10px] text-slate-300 space-y-0.5"
                    >
                      <div className="font-bold text-emerald-300 flex items-center justify-between">
                        <span>{providerHeading}</span>
                        <span className="font-mono text-[9px] text-emerald-400">{licenseTag}</span>
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-200">
                        {previewAttr.licenseSummary}
                      </div>
                      <div className="text-[9.5px] text-slate-400">
                        Ditempatkan secara minimalis di sudut kanan bawah bingkai peta &amp; kolom informasi agar tidak mengganggu visibilitas peta.
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* 4. Diagram Utara, Deklinasi (δ), Grid Convergence (γ) & Grid Magnetic Angle (GMA) */}
            <div className="p-2.5 bg-slate-950/90 border border-amber-500/40 rounded-xl space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-amber-300 flex items-center gap-1.5 text-[11px]">
                  <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>4. Diagram Utara, Deklinasi, γ & GMA</span>
                </span>
                <label className="flex items-center gap-1 cursor-pointer text-[10px] text-emerald-300 font-semibold shrink-0">
                  <input
                    type="checkbox"
                    checked={showGridConvergence}
                    onChange={(e) => setShowGridConvergence(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>Cetak A4</span>
                </label>
              </div>

              {/* Visual Declination Reference Card (Minimalist, DMS-only without mils or decimal degrees) */}
              <div className="bg-white text-slate-900 rounded-lg p-2.5 border border-slate-300 shadow-inner">
                <div className="text-center leading-tight mb-1">
                  <div className="text-[10px] font-bold text-slate-800">
                    DIAGRAM UTARA (GN / TN / MN)
                  </div>
                  <div className="text-[10px] font-semibold text-slate-600 font-mono">
                    {formatDMS(centerLatLon.lat, true)}, {formatDMS(centerLatLon.lon, false)}
                  </div>
                </div>

                {/* SVG Vector Diagram of TN, GN, MN, GMA, and Target (Tgt) */}
                <svg
                  viewBox="0 0 260 155"
                  className="w-full h-36 mx-auto block select-none"
                  aria-label="Diagram Utara TN GN MN Deklinasi Grid Convergence dan GMA"
                >
                  {/* Red Arc: GN to Tgt */}
                  <path
                    d="M 103 87 A 52 52 0 0 1 159 117"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="1.8"
                  />
                  <line x1="138" y1="95" x2="154" y2="73" stroke="#dc2626" strokeWidth="1" />
                  <text
                    x="146"
                    y="69"
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="3.5"
                    paintOrder="stroke"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    70° 00&apos; 00&quot;
                  </text>

                  {/* Blue Arc: MN to Tgt */}
                  <path
                    d="M 114 111 A 28 28 0 0 1 136 125"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="1.8"
                  />
                  <line x1="127" y1="115" x2="137" y2="96" stroke="#2563eb" strokeWidth="1" />
                  <text
                    x="124"
                    y="92"
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth="3.5"
                    paintOrder="stroke"
                    fontSize="9.5"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {formatAngleDms(70 - gridConvergenceInfo.gmAngleDeg, 0)}
                  </text>

                  {/* Green GMA Arc between GN and MN */}
                  <path
                    d="M 101 70 A 66 66 0 0 1 118 70"
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="2"
                  />
                  <line x1="109" y1="70" x2="72" y2="49" stroke="#16a34a" strokeWidth="1.1" />
                  <text
                    x="68"
                    y="48"
                    textAnchor="end"
                    fill="#16a34a"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    GMA ({formatAngleDms(gridConvergenceInfo.gmAngleAbsDeg, 0)})
                  </text>

                  {/* Magnetic Declination Tick between TN and MN */}
                  <line x1="110" y1="53" x2="120" y2="54" stroke="#0f172a" strokeWidth="1.5" />
                  <line x1="115" y1="53.5" x2="76" y2="31" stroke="#0f172a" strokeWidth="1" />
                  <text
                    x="72"
                    y="31"
                    textAnchor="end"
                    fill="#0f172a"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    δ ({formatAngleDms(Math.abs(gridConvergenceInfo.magneticDeclinationDeg), 0)})
                  </text>

                  {/* Grid Convergence Tick between GN and TN */}
                  <line x1="99" y1="36" x2="110" y2="36" stroke="#0f172a" strokeWidth="1.5" />
                  <line x1="104" y1="36" x2="70" y2="15" stroke="#0f172a" strokeWidth="1" />
                  <text
                    x="66"
                    y="16"
                    textAnchor="end"
                    fill="#0369a1"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    γ ({formatAngleDms(gridConvergenceInfo.convergenceAbsDeg, 0)})
                  </text>

                  {/* GN (Grid North / UP) Ray - Cyan */}
                  <line x1="110" y1="135" x2="97" y2="27" stroke="#0284c7" strokeWidth="2" />
                  <text
                    x="95"
                    y="23"
                    textAnchor="middle"
                    fill="#0284c7"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    GN
                  </text>

                  {/* TN (True North / US) Ray - Vertical Black */}
                  <line x1="110" y1="135" x2="110" y2="16" stroke="#0f172a" strokeWidth="2" />
                  <text
                    x="111"
                    y="12"
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    TN
                  </text>

                  {/* MN (Magnetic North / UM) Ray - Tilted East Black */}
                  <line x1="110" y1="135" x2="122" y2="41" stroke="#0f172a" strokeWidth="2" />
                  <text
                    x="126"
                    y="39"
                    textAnchor="start"
                    fill="#0f172a"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    MN
                  </text>

                  {/* Tgt (Target Bearing) Ray - Black */}
                  <line x1="110" y1="135" x2="194" y2="104" stroke="#0f172a" strokeWidth="2" />
                  <text
                    x="198"
                    y="103"
                    textAnchor="start"
                    fill="#0f172a"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    Tgt
                  </text>
                </svg>
              </div>

              {/* Minimalist DMS Breakdown of Declination, Grid Convergence & GMA + Usage Example */}
              <div className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg font-mono text-[10px] space-y-1">
                <div className="text-amber-300 font-bold">
                  • Deklinasi Magnetik (δ):{' '}
                  {formatAngleDms(Math.abs(gridConvergenceInfo.magneticDeclinationDeg), 0)}{' '}
                  {gridConvergenceInfo.magneticDeclinationDeg >= 0 ? 'Timur (E)' : 'Barat (W)'}
                </div>
                <div className="text-sky-300 font-bold">
                  • Grid Convergence (γ):{' '}
                  {formatAngleDms(gridConvergenceInfo.convergenceAbsDeg, 0)}{' '}
                  {gridConvergenceInfo.direction === 'W' ? 'Barat (W)' : 'Timur (E)'}
                </div>
                <div className="text-emerald-300 font-bold">
                  • Grid Magnetic Angle (GMA):{' '}
                  {formatAngleDms(gridConvergenceInfo.gmAngleAbsDeg, 0)}{' '}
                  {gridConvergenceInfo.gmAngleDeg >= 0 ? 'Timur (E)' : 'Barat (W)'}
                </div>
              </div>

              <div className="text-[10px] text-slate-300 leading-snug bg-slate-900/75 p-2 rounded-lg border border-slate-800 space-y-1">
                <div className="font-bold text-amber-200">
                  Contoh Cara Penggunaan (Satuan DMS):
                </div>
                <div className="font-mono text-[9.5px] text-emerald-300 space-y-1">
                  <div>
                    • Kompas → Peta (GN): Azimut MN {gridConvergenceInfo.gmAngleDeg >= 0 ? '+' : '-'}{' '}
                    {formatAngleDms(gridConvergenceInfo.gmAngleAbsDeg, 0)} (Contoh:{' '}
                    {formatAngleDms(70 - gridConvergenceInfo.gmAngleDeg, 0)} → 70° 00&apos; 00&quot;)
                  </div>
                  <div className="text-sky-300">
                    • Peta → Kompas (MN): Azimut GN {gridConvergenceInfo.gmAngleDeg >= 0 ? '-' : '+'}{' '}
                    {formatAngleDms(gridConvergenceInfo.gmAngleAbsDeg, 0)} (Contoh: 70° 00&apos; 00&quot; →{' '}
                    {formatAngleDms(70 - gridConvergenceInfo.gmAngleDeg, 0)})
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
