import React, { useState, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Map as MapIcon,
  Check,
  Compass,
  FileText,
  Upload,
  Info,
  Maximize2,
  Trash2,
  Download,
  Layers,
  Sparkles,
  ExternalLink,
  Navigation,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Image as ImageIcon,
  Globe,
  Wifi,
  WifiOff,
  Plus,
  Crosshair,
  RotateCcw,
  SquareDashedMousePointer,
  Hand,
  ZoomIn,
  ZoomOut,
  FileArchive,
  RefreshCw,
} from 'lucide-react';
import {
  MapCatalogItem,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  KmlFeature,
  MapLayerConfig,
  GeodeticDatum,
} from '../types/map';
import {
  BUILTIN_MAPS,
  getStoredCustomMaps,
  getStoredCustomMapsAsync,
  saveCustomMap,
  deleteCustomMap,
  getDeletedBuiltinMapIds,
  restoreDeletedBuiltinMaps,
  undoDeleteCatalogMap,
  purgeInvalidMapsAndClearGarbageAsync,
  markMapImageBroken,
  revokeBlobUrlSafely,
  registerSessionBlobUrl,
  OPENTOPO_REGIONAL_PRESETS,
  buildOpenTopoCatalogItem,
  createGlobalOnlineBasemapItem,
} from '../data/mapCatalog';
import {
  mergeCatalogMapsWithDeletions,
  isDeletableCatalogMap,
  GeographicBBox,
  computeBBoxFromMiniMapScreenRect,
  projectBBoxToMiniMapScreenRect,
  panMiniMapAndBBox,
  getVisibleMiniMapSlippyTiles,
  zoomOnlineCameraAtPoint,
  computeTacticalFootprintBBox,
  calculateBBoxDimensionsKm,
  KmzFootprintPreset,
  validateKmzExportTileSafety,
  DEFAULT_KMZ_MAX_TILE_LIMIT,
  BBoxTileGridCalculation,
  ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS,
  DesktopKmzExportZoom,
  DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD,
  DESKTOP_KMZ_MAX_TILE_HARDCAP,
  clampDesktopKmzZoom,
  evaluateDesktopKmzZoomAndTileStatus,
  KmzActiveRasterLayerDescriptor,
  buildOrderedActiveKmzRasterLayers,
  computeCalibrationLatLonBounds,
  UNIVERSAL_UPLOAD_ACCEPT_ATTR,
  UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR,
  resolveUniversalMapUploadRoute,
} from '../utils/geo';
import {
  renderPdfFileToRaster,
  renderGeoTiffFileToRaster,
  GeoPdfExtractionResult,
  resolveDefaultRasterImportDpi,
} from '../utils/geoPdfRenderer';
import { forceUnregisterServiceWorkersAndClearCaches } from '../utils/pwa';
import { Capacitor } from '@capacitor/core';
import {
  LeafletMapBoundsProvider,
  createLeafletBoundsFromOnlineMapState,
  downloadActiveOnlineMapAsKml,
  parseKmlOrKmzToLeafletGeoJsonLayer,
  ParsedMobileKmlGeoJsonLayerResult,
  KmzMapSourceOption,
  resolveKmzExportMapSource,
  exportOnlineMapBBoxToKmzUint8Array,
  renderDeMercatorCroppedKmzOverlayBytes,
  triggerDownloadFile,
  formatKmzTileDownloadProgress,
  extractIntersectingKmzVectorFeatures,
  detectVectorFileFormatFromBuffer,
  readFileAsArrayBuffer,
  importGpxKmlKmzFile,
  exportTacticalDataToKml,
} from '../utils/kmlParser';
import { getOrLoadOpenTopoTile } from './TacticalMapCanvas';
import { PendingRectifyRasterData } from './RectifyModal';
import {
  UnifiedCatalogEntry,
  UnifiedCatalogBounds,
  saveMapToUnifiedCatalog,
  listUnifiedCatalogEntries,
  getUnifiedCatalogEntriesSync,
  loadUnifiedCatalogBinary,
  deleteMapFromUnifiedCatalog,
  formatCatalogSizeBytes,
  getUnifiedFormatBadgeMeta,
  formatUnifiedCatalogBoundsInfo,
  buildDefaultCatalogThumbnailDataUrl,
  getAllTilePacks,
  deleteTilePack,
  OfflineTilePackMeta,
} from '../utils/mapStorage';
import {
  buildMapCatalogItemFromOfflineTilePack,
  formatOfflineTilePackBadge,
  formatOfflineTilePackSizeMb,
  clearOfflinePackTileImageCache,
} from '../utils/offlineTileLayer';
import {
  canAddRasterOverlayMap,
  openLicenseSettingsPanel,
} from '../services/licenseService';
import { ProUpgradeModal } from './LicenseModal';

const KMZ_PREVIEW_WIDTH = 440;
const KMZ_PREVIEW_HEIGHT = 260;

interface MapManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeMapId: string;
  activeOnlineMap?: MapCatalogItem | null;
  activeRasterMap?: MapCatalogItem | null;
  rasterOpacity?: number;
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  kmlFeatures?: KmlFeature[];
  layers?: Partial<MapLayerConfig> & { showRoutes?: boolean; showAreas?: boolean };
  currentDatum?: GeodeticDatum;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  leafletMapInstance?: (LeafletMapBoundsProvider & { addLayer?: (layer: any) => any; eachLayer?: (cb: (layer: any) => void) => void }) | null;
  onSelectMap: (mapItem: MapCatalogItem) => void;
  onSelectOnlineMap?: (mapItem: MapCatalogItem | null) => void;
  onSelectRasterMap?: (mapItem: MapCatalogItem | null) => void;
  onImportMobileKmlGeoJson?: (result: ParsedMobileKmlGeoJsonLayerResult) => void;
  onOpenGeoreferencer?: (pendingRaster?: PendingRectifyRasterData) => void;
  onEditGeoreferenceMap?: (mapItem: MapCatalogItem) => void;
  onDeleteMap?: (mapId: string) => void;
  onClearCacheAndGarbage?: () => Promise<string | void> | string | void;
  onFlyToBounds?: (bounds: UnifiedCatalogBounds, zoomHint?: number, provider?: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big') => void;
  isOnline?: boolean;
}

export const MapManagerModal: React.FC<MapManagerModalProps> = ({
  isOpen,
  onClose,
  activeMapId,
  activeOnlineMap = null,
  activeRasterMap = null,
  rasterOpacity = 1.0,
  waypoints = [],
  routes = [],
  areas = [],
  kmlFeatures = [],
  layers,
  currentDatum = 'WGS84',
  onlineCamera = null,
  leafletMapInstance = null,
  onSelectMap,
  onSelectOnlineMap,
  onSelectRasterMap,
  onImportMobileKmlGeoJson,
  onOpenGeoreferencer,
  onEditGeoreferenceMap,
  onDeleteMap,
  onClearCacheAndGarbage,
  onFlyToBounds,
  isOnline = true,
}) => {
  const [activeTab, setActiveTab] = useState<
    'catalog' | 'online_topo' | 'details' | 'upload' | 'export_kmz'
  >('catalog');
  const [customMaps, setCustomMaps] = useState<MapCatalogItem[]>(() => getStoredCustomMaps());
  const [unifiedEntries, setUnifiedEntries] = useState<UnifiedCatalogEntry[]>(() =>
    getUnifiedCatalogEntriesSync()
  );
  const [offlineTilePacks, setOfflineTilePacks] = useState<OfflineTilePackMeta[]>([]);
  const [autoSaveToCatalog, setAutoSaveToCatalog] = useState<boolean>(true);
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState<string[]>(() =>
    getDeletedBuiltinMapIds()
  );
  const [lastDeletedMap, setLastDeletedMap] = useState<MapCatalogItem | null>(null);
  const [uncalibratedWarningData, setUncalibratedWarningData] =
    useState<PendingRectifyRasterData | null>(null);
  const [selectedMapForDetail, setSelectedMapForDetail] = useState<MapCatalogItem | null>(null);
  const [cacheCleanupStatus, setCacheCleanupStatus] = useState<string | null>(null);
  const [isCleaningCache, setIsCleaningCache] = useState<boolean>(false);

  // Online OpenTopoMap Custom Region State
  const [onlineTitle, setOnlineTitle] = useState('OpenTopoMap: Area Operasi Taktis');
  const [onlineRegion, setOnlineRegion] = useState('Jawa Timur / Indonesia');
  const [onlineLat, setOnlineLat] = useState('-7.7055');
  const [onlineLon, setOnlineLon] = useState('112.5675');
  const [onlineWidthKm, setOnlineWidthKm] = useState('8');
  const [onlineHeightKm, setOnlineHeightKm] = useState('12');

  // Upload Form State (Desktop Raster/GeoPDF & Mobile KML/KMZ)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const desktopRasterInputRef = useRef<HTMLInputElement>(null);
  const mobileKmlInputRef = useRef<HTMLInputElement>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubtitle, setUploadSubtitle] = useState('');
  const [uploadScale, setUploadScale] = useState('1:25.000');
  const [uploadZone, setUploadZone] = useState('UTM Zone 49S WGS84');
  const [uploadArea, setUploadArea] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [geoPdfResult, setGeoPdfResult] = useState<GeoPdfExtractionResult | null>(null);
  const [naturalRasterDim, setNaturalRasterDim] = useState<{ w: number; h: number } | null>(null);
  const [renderDpi, setRenderDpi] = useState<number>(() => resolveDefaultRasterImportDpi());
  const [isImportingMobileKml, setIsImportingMobileKml] = useState<boolean>(false);
  const [isProLimitModalOpen, setIsProLimitModalOpen] = useState<boolean>(false);

  // Desktop-Only "Export Online Map to KMZ" BBox & Tactical Footprint State (Scaleless Digital Format)
  const [kmzExportName, setKmzExportName] = useState<string>('Ekspor Taktis Peta Online (KMZ)');
  const [kmzMapSourceOption, setKmzMapSourceOption] = useState<KmzMapSourceOption>('active_map');
  const [kmzFootprintPreset, setKmzFootprintPreset] = useState<KmzFootprintPreset>('center_5x5_km');
  const [kmzExportZoom, setKmzExportZoom] = useState<number>(14);
  const [kmzPreviewInteractionMode, setKmzPreviewInteractionMode] = useState<
    'draw_bbox' | 'pan_map'
  >('draw_bbox');
  const [kmzPreviewCamera, setKmzPreviewCamera] = useState<{
    centerLat: number;
    centerLon: number;
    zoom: number;
  }>(() => ({
    centerLat: onlineCamera?.centerLat ?? -7.685,
    centerLon: onlineCamera?.centerLon ?? 112.56,
    zoom: onlineCamera?.zoom ? Math.max(9, Math.min(16, Math.round(onlineCamera.zoom))) : 13,
  }));
  const [kmzBBox, setKmzBBox] = useState<GeographicBBox>(() =>
    computeTacticalFootprintBBox(
      onlineCamera?.centerLat ?? -7.685,
      onlineCamera?.centerLon ?? 112.56,
      5,
      5
    )
  );
  const [kmzTileRenderTick, setKmzTileRenderTick] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number | string>('');
  const [exportProgressPercent, setExportProgressPercent] = useState<number>(0);
  const [kmzExportProgressText, setKmzExportProgressText] = useState<string | null>(null);
  const [kmzMemoryWarning, setKmzMemoryWarning] = useState<string | null>(null);

  const kmzPreviewMapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const kmzPreviewBBoxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const kmzDragRef = useRef<{
    type: 'draw' | 'pan';
    startX: number;
    startY: number;
    startCamera: { centerLat: number; centerLon: number; zoom: number };
    startBBox: GeographicBBox;
  } | null>(null);

  // Automatic Validation on Open: reload & filter custom maps from localStorage + IndexedDB + Unified Catalog + Offline Tile Packs
  const refreshUnifiedCatalogList = useCallback(() => {
    setUnifiedEntries(getUnifiedCatalogEntriesSync());
    void listUnifiedCatalogEntries().then((items) => {
      setUnifiedEntries(items);
    });
    void getAllTilePacks()
      .then((packs) => {
        setOfflineTilePacks(packs);
      })
      .catch(() => {
        // ignore
      });
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    setCustomMaps(getStoredCustomMaps());
    setDeletedBuiltinIds(getDeletedBuiltinMapIds());
    refreshUnifiedCatalogList();
    let cancelled = false;
    getStoredCustomMapsAsync().then((validMaps) => {
      if (!cancelled) {
        setCustomMaps(validMaps);
        setDeletedBuiltinIds(getDeletedBuiltinMapIds());
      }
    });
    const handleCatalogUpdateEvent = () => {
      if (!cancelled) {
        setCustomMaps(getStoredCustomMaps());
        refreshUnifiedCatalogList();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('landnav:unified-catalog-updated', handleCatalogUpdateEvent);
      window.addEventListener('landnav:offline-tile-packs-updated', handleCatalogUpdateEvent);
    }
    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('landnav:unified-catalog-updated', handleCatalogUpdateEvent);
        window.removeEventListener('landnav:offline-tile-packs-updated', handleCatalogUpdateEvent);
      }
    };
  }, [isOpen, refreshUnifiedCatalogList]);

  const handleAbortStagedUpload = React.useCallback(() => {
    if (uncalibratedWarningData?.imageSrc?.startsWith('blob:')) {
      revokeBlobUrlSafely(uncalibratedWarningData.imageSrc);
    }
    if (uploadPreview?.startsWith('blob:')) {
      revokeBlobUrlSafely(uploadPreview);
    }
    setUncalibratedWarningData(null);
    setUploadFile(null);
    setUploadPreview(null);
    setGeoPdfResult(null);
    setNaturalRasterDim(null);
    setUploadStatus(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [uncalibratedWarningData, uploadPreview]);

  const handleCloseModalSafely = React.useCallback(() => {
    handleAbortStagedUpload();
    onClose();
  }, [handleAbortStagedUpload, onClose]);

  const handleManualClearCache = async () => {
    setIsCleaningCache(true);
    try {
      const swResult = await forceUnregisterServiceWorkersAndClearCaches();
      const report = await purgeInvalidMapsAndClearGarbageAsync();
      let extraMsg = '';
      if (onClearCacheAndGarbage) {
        const res = await onClearCacheAndGarbage();
        if (typeof res === 'string' && res.trim().length > 0) {
          extraMsg = ` • ${res}`;
        }
      }
      const swMsg = ` • SW Unregistered (${swResult.unregisteredCount}) & Cache Storage Cleared (${swResult.clearedCachesCount})`;
      setCustomMaps(getStoredCustomMaps());
      setCacheCleanupStatus(`${report.summaryMessage}${swMsg}${extraMsg}`);
    } catch {
      setCustomMaps(getStoredCustomMaps());
      setCacheCleanupStatus('✓ Pembersihan cache & Service Worker selesai.');
    } finally {
      setIsCleaningCache(false);
    }
  };

  const handleForceResetPwaAndWorkerCache = async () => {
    setIsCleaningCache(true);
    try {
      const { unregisteredCount, clearedCachesCount } =
        await forceUnregisterServiceWorkersAndClearCaches();
      setCacheCleanupStatus(
        `✓ Service Worker di-unregister (${unregisteredCount}) & Cache Storage (${clearedCachesCount} bucket) dibersihkan. Worker PDF.js versi terbaru tersinkronisasi.`
      );
    } catch {
      setCacheCleanupStatus('✓ Cache PWA & Service Worker berhasil di-reset.');
    } finally {
      setIsCleaningCache(false);
    }
  };

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModalSafely();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, handleCloseModalSafely]);

  const [pendingDeleteMapId, setPendingDeleteMapId] = useState<string | null>(null);

  const allMaps = useMemo(() => {
    const baseMerged = mergeCatalogMapsWithDeletions({
      builtinMaps: BUILTIN_MAPS,
      customMaps,
      deletedBuiltinIds,
    });
    const seenIds = new Set<string>();
    const tilePackMaps: MapCatalogItem[] = [];
    for (const pack of offlineTilePacks) {
      if (!seenIds.has(pack.id)) {
        seenIds.add(pack.id);
        tilePackMaps.push(buildMapCatalogItemFromOfflineTilePack(pack));
      }
    }
    const filteredBase: MapCatalogItem[] = [];
    for (const m of baseMerged) {
      if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        filteredBase.push(m);
      }
    }
    const unifiedRasters: MapCatalogItem[] = [];
    for (const entry of unifiedEntries) {
      if (
        entry.mapCatalogItem &&
        !entry.mapCatalogItem.isOnlineTopo &&
        !seenIds.has(entry.mapCatalogItem.id)
      ) {
        seenIds.add(entry.mapCatalogItem.id);
        unifiedRasters.push(entry.mapCatalogItem);
      }
    }
    return [...tilePackMaps, ...filteredBase, ...unifiedRasters];
  }, [customMaps, deletedBuiltinIds, unifiedEntries, offlineTilePacks]);
  const activeMap =
    activeOnlineMap ||
    activeRasterMap ||
    allMaps.find((m) => m.id === activeMapId) ||
    allMaps[0] ||
    createGlobalOnlineBasemapItem('opentopomap');
  const detailMap = selectedMapForDetail || activeMap;

  const handleSelect = (mapItem: MapCatalogItem) => {
    onSelectMap(mapItem);
    onClose();
  };

  const handleDeleteMap = (e: React.MouseEvent, mapItem: MapCatalogItem) => {
    e.stopPropagation();
    e.preventDefault();
    if (!mapItem.isOfflineTilePack && !isDeletableCatalogMap(mapItem)) {
      return;
    }
    const mapId = mapItem.id;
    const packId = mapItem.offlineTilePackId || mapId;
    setPendingDeleteMapId(null);
    deleteCustomMap(mapId);
    void Promise.all([
      deleteMapFromUnifiedCatalog(mapId),
      deleteTilePack(packId),
    ]).then(() => {
      clearOfflinePackTileImageCache(packId);
      setOfflineTilePacks((prev) => prev.filter((p) => p.id !== packId && p.id !== mapId));
      refreshUnifiedCatalogList();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('landnav:offline-tile-packs-updated'));
      }
    });
    setCustomMaps(getStoredCustomMaps());
    setDeletedBuiltinIds(getDeletedBuiltinMapIds());
    setLastDeletedMap(mapItem.isOfflineTilePack ? null : mapItem);
    setCacheCleanupStatus(`✓ Peta "${mapItem.title}" berhasil dihapus dari katalog & penyimpanan perangkat.`);

    if (selectedMapForDetail?.id === mapId) {
      setSelectedMapForDetail(null);
    }
    if (activeRasterMap?.id === mapId) {
      onSelectRasterMap?.(null);
    }
    onDeleteMap?.(mapId);
  };

  const handleActivateUnifiedCatalogEntry = async (entry: UnifiedCatalogEntry) => {
    try {
      if (entry.type === 'offline_tiles') {
        const targetProvider = entry.provider || 'opentopomap';
        const matchingPackMeta = offlineTilePacks.find((p) => p.id === entry.id);
        const tilePackItem =
          entry.mapCatalogItem && entry.mapCatalogItem.isOfflineTilePack
            ? entry.mapCatalogItem
            : matchingPackMeta
            ? buildMapCatalogItemFromOfflineTilePack(matchingPackMeta)
            : allMaps.find((m) => m.id === entry.id && m.isOfflineTilePack) || null;

        if (tilePackItem) {
          if (onSelectRasterMap) {
            onSelectRasterMap(tilePackItem);
          } else {
            onSelectMap(tilePackItem);
          }
        } else {
          const matchingOnline =
            allMaps.find((m) => m.onlineTileProvider === targetProvider) ||
            BUILTIN_MAPS.find((m) => m.onlineTileProvider === targetProvider) ||
            createGlobalOnlineBasemapItem(targetProvider);
          if (matchingOnline) {
            if (onSelectOnlineMap) {
              onSelectOnlineMap(matchingOnline);
            } else {
              onSelectMap(matchingOnline);
            }
          }
        }
        onFlyToBounds?.(entry.bounds, entry.minZoom || 14, targetProvider);
        setCacheCleanupStatus(
          `✓ ${formatOfflineTilePackBadge(entry.minZoom, entry.maxZoom)} "${entry.name}" diaktifkan (100% Offline, nol pergeseran koordinat).`
        );
        onClose();
        return;
      }

      if (entry.type === 'kmz' || entry.type === 'kml') {
        const bytes = await loadUnifiedCatalogBinary(entry);
        if (bytes) {
          const mime =
            entry.type === 'kmz'
              ? 'application/vnd.google-earth.kmz'
              : 'application/vnd.google-earth.kml+xml';
          const ext = entry.type === 'kmz' ? '.kmz' : '.kml';
          const fileName = entry.fileName || `${entry.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}${ext}`;
          const fileObj = new File([bytes.slice().buffer as ArrayBuffer], fileName, { type: mime });
          const parsed = await parseKmlOrKmzToLeafletGeoJsonLayer(fileObj, {
            fileName,
            map: leafletMapInstance || null,
            zone: activeMap.calibration?.zone || 49,
            isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
            datum: 'WGS84',
          });
          onImportMobileKmlGeoJson?.(parsed);
        }
        onFlyToBounds?.(entry.bounds, entry.maxZoom || 14, entry.provider);
        setCacheCleanupStatus(`✓ Overlay ${entry.type.toUpperCase()} "${entry.name}" berhasil dimuat ke peta utama.`);
        onClose();
        return;
      }

      // geopdf or geotiff
      const existingMap =
        allMaps.find((m) => m.id === entry.id) || entry.mapCatalogItem;
      if (existingMap) {
        onSelectMap(existingMap);
        onFlyToBounds?.(entry.bounds, 14);
        onClose();
        return;
      }

      const bytes = await loadUnifiedCatalogBinary(entry);
      if (bytes) {
        const ext = entry.type === 'geotiff' ? '.tif' : '.pdf';
        const mime = entry.type === 'geotiff' ? 'image/tiff' : 'application/pdf';
        const fileName = entry.fileName || `${entry.name}${ext}`;
        const fileObj = new File([bytes.slice().buffer as ArrayBuffer], fileName, { type: mime });
        await handleProcessFile(fileObj, undefined, { existingEntryId: entry.id });
        onFlyToBounds?.(entry.bounds, 14);
      }
    } catch (err: any) {
      setCacheCleanupStatus(`Gagal mengaktifkan peta "${entry.name}": ${err?.message || 'Error'}`);
    }
  };

  const handleDeleteUnifiedCatalogEntry = async (
    e: React.MouseEvent,
    entry: UnifiedCatalogEntry
  ) => {
    e.stopPropagation();
    e.preventDefault();
    await Promise.all([
      deleteMapFromUnifiedCatalog(entry.id),
      deleteTilePack(entry.id),
    ]);
    clearOfflinePackTileImageCache(entry.id);
    deleteCustomMap(entry.id);
    setCustomMaps(getStoredCustomMaps());
    setOfflineTilePacks((prev) => prev.filter((p) => p.id !== entry.id));
    refreshUnifiedCatalogList();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('landnav:offline-tile-packs-updated'));
    }
    if (activeRasterMap?.id === entry.id) {
      onSelectRasterMap?.(null);
    }
    onDeleteMap?.(entry.id);
    setCacheCleanupStatus(
      `✓ "${entry.name}" (${formatCatalogSizeBytes(entry.sizeBytes)}) dihapus dari Katalog & penyimpanan perangkat dibebaskan.`
    );
  };

  const handleUndoDeleteMap = () => {
    if (!lastDeletedMap) return;
    const restoredTitle = lastDeletedMap.title;
    undoDeleteCatalogMap(lastDeletedMap);
    setCustomMaps(getStoredCustomMaps());
    setDeletedBuiltinIds(getDeletedBuiltinMapIds());
    setLastDeletedMap(null);
    setCacheCleanupStatus(`✓ Penghapusan peta "${restoredTitle}" dibatalkan (dikembalikan ke katalog).`);
    onDeleteMap?.('');
  };

  const handleRestoreBuiltinMaps = () => {
    restoreDeletedBuiltinMaps();
    setCustomMaps(getStoredCustomMaps());
    setDeletedBuiltinIds(getDeletedBuiltinMapIds());
    setLastDeletedMap(null);
    setCacheCleanupStatus('✓ Semua peta bawaan (default) telah dipulihkan ke katalog.');
    onDeleteMap?.('');
  };

  const saveAndActivateGeoreferencedRaster = (
    file: File,
    result: GeoPdfExtractionResult,
    cleanTitle: string,
    subtitle: string,
    zoneLabel: string,
    existingEntryId?: string
  ) => {
    const offlineIds = offlineTilePacks.map((p) => p.id);
    if (
      !existingEntryId &&
      !canAddRasterOverlayMap({ extraOfflineTilePackIds: offlineIds })
    ) {
      if (result.imageSrc?.startsWith('blob:')) {
        revokeBlobUrlSafely(result.imageSrc);
      }
      setUploadPreview(null);
      setIsProLimitModalOpen(true);
      return;
    }

    const newMapId = existingEntryId || `custom-map-${Date.now()}`;
    const dimensions = { w: result.width, h: result.height };
    const newCustomMap: MapCatalogItem = {
      id: newMapId,
      title: cleanTitle || file.name || 'Peta Raster Baru',
      subtitle,
      category: 'custom',
      scaleLabel: uploadScale || '1:25.000',
      scaleRatio: 25000,
      contourIntervalMeters: 12.5,
      declinationText: "+0°47' E",
      declinationDeg: 0.7833,
      zoneText: zoneLabel,
      areaRegion: uploadArea || 'Jawa Timur / Indonesia',
      imageSrc: result.imageSrc,
      thumbnailSrc: result.imageSrc,
      fileSizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB (${dimensions.w}×${dimensions.h} px Lossless)`,
      dimensions,
      calibration: result.calibration,
      landmarks: [],
      isCustom: true,
      uploadedAt: new Date().toLocaleDateString('id-ID'),
    };
    saveCustomMap(newCustomMap);
    setCustomMaps(getStoredCustomMaps());

    // Also persist to Unified Offline Map Catalog (Filesystem on APK / IndexedDB on Web)
    if (autoSaveToCatalog) {
      const bounds = computeCalibrationLatLonBounds(result.calibration, currentDatum);
      const isTiff = file.name.toLowerCase().endsWith('.tif') || file.name.toLowerCase().endsWith('.tiff');
      void file.arrayBuffer().then((buf) =>
        saveMapToUnifiedCatalog({
          id: newMapId,
          name: newCustomMap.title,
          type: isTiff ? 'geotiff' : 'geopdf',
          bounds,
          sizeBytes: file.size || buf.byteLength,
          thumbnailDataUrl: result.imageSrc,
          binaryData: new Uint8Array(buf),
          fileName: file.name,
          mimeType: isTiff ? 'image/tiff' : 'application/pdf',
          mapCatalogItem: newCustomMap,
          autoSaveToCatalog: true,
        }).then(() => {
          refreshUnifiedCatalogList();
        })
      );
    }

    const successMsg = `✓ Berhasil memuat & menyimpan peta "${newCustomMap.title}" (${dimensions.w}×${dimensions.h} px) ke katalog!`;
    setUploadStatus(successMsg);
    setCacheCleanupStatus(successMsg);
    setTimeout(() => {
      onSelectMap(newCustomMap);
      onClose();
    }, 450);
  };

  const handleProcessFile = async (
    file: File,
    overrideDpi?: number,
    options?: { existingEntryId?: string }
  ) => {
    const dpiToUse = overrideDpi ?? renderDpi;
    setUploadFile(file);
    setUploadStatus(null);
    setGeoPdfResult(null);
    setNaturalRasterDim(null);
    setUploadPreview(null);
    setUncalibratedWarningData(null);

    const name = file.name.toLowerCase();
    const isPdfOrTiff = name.endsWith('.pdf') || name.endsWith('.tif') || name.endsWith('.tiff');
    if (
      isPdfOrTiff &&
      !options?.existingEntryId &&
      !canAddRasterOverlayMap({
        extraOfflineTilePackIds: offlineTilePacks.map((p) => p.id),
      })
    ) {
      setIsProLimitModalOpen(true);
      return;
    }

    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    setUploadTitle(cleanTitle);

    if (name.endsWith('.pdf')) {
      setIsProcessingFile(true);
      const startMsg = `Membaca & memeriksa metadata GeoPDF pada ${dpiToUse} DPI...`;
      setUploadStatus(startMsg);
      setCacheCleanupStatus(startMsg);
      try {
        const result = await renderPdfFileToRaster(file, dpiToUse, (msg) => {
          setUploadStatus(msg);
          setCacheCleanupStatus(msg);
        });
        if (result.isGeoPdf && result.calibration && result.calibration.pixelRef1[0] > 0) {
          const subtitle = `GeoPDF Tergeoreferensi (${result.width}×${result.height} px, ${result.renderDpi} DPI Tanpa Kompresi)`;
          const zoneLabel = `UTM Zone ${result.calibration.zone}${result.calibration.hemisphere} ${result.calibration.projDatum}`;
          setGeoPdfResult(result);
          setUploadPreview(result.imageSrc);
          setUploadSubtitle(subtitle);
          setUploadZone(zoneLabel);
          saveAndActivateGeoreferencedRaster(
            file,
            result,
            cleanTitle,
            subtitle,
            zoneLabel,
            options?.existingEntryId
          );
        } else {
          // HALT UPLOAD: Lacks georeferencing metadata
          setUploadPreview(null);
          setUploadStatus('⚠ Georeference data not found in this file.');
          setCacheCleanupStatus('⚠ Georeference data not found in this file.');
          setUncalibratedWarningData({
            fileName: file.name,
            imageSrc: result.imageSrc,
            originalWidth: result.width,
            originalHeight: result.height,
            warningTitle: 'Georeference data not found in this file.',
            warningMessage:
              'Data georeferensi tidak ditemukan pada file PDF ini. File tidak memiliki metadata geospasial (/GPTS atau /BBox). Peta tidak dapat dimuat ke kanvas peta utama tanpa kalibrasi spasial.',
          });
        }
      } catch (err: any) {
        console.error('PDF render error:', err);
        const errMsg = `Gagal merender PDF: ${err?.message || 'Format fail tidak didukung'}`;
        setUploadStatus(errMsg);
        setCacheCleanupStatus(errMsg);
      } finally {
        setIsProcessingFile(false);
      }
    } else if (name.endsWith('.tif') || name.endsWith('.tiff')) {
      setIsProcessingFile(true);
      const startMsg = 'Mendekode piksel asli GeoTIFF 1:1 & memeriksa tag spasial...';
      setUploadStatus(startMsg);
      setCacheCleanupStatus(startMsg);
      try {
        const result = await renderGeoTiffFileToRaster(file, (msg) => {
          setUploadStatus(msg);
          setCacheCleanupStatus(msg);
        });
        if (result.isGeoTiff && result.calibration && result.calibration.pixelRef1[0] > 0) {
          const subtitle = `GeoTIFF Tergeoreferensi (${result.width}×${result.height} px, 1:1 Tanpa Kompresi)`;
          const zoneLabel = `UTM Zone ${result.calibration.zone}${result.calibration.hemisphere} ${result.calibration.projDatum} (${result.calibration.epsgCode})`;
          setGeoPdfResult(result);
          setUploadPreview(result.imageSrc);
          setUploadSubtitle(subtitle);
          setUploadZone(zoneLabel);
          saveAndActivateGeoreferencedRaster(
            file,
            result,
            cleanTitle,
            subtitle,
            zoneLabel,
            options?.existingEntryId
          );
        } else {
          // HALT UPLOAD: Lacks GeoTIFF metadata
          setUploadPreview(null);
          setUploadStatus('⚠ Georeference data not found in this file.');
          setCacheCleanupStatus('⚠ Georeference data not found in this file.');
          setUncalibratedWarningData({
            fileName: file.name,
            imageSrc: result.imageSrc,
            originalWidth: result.width,
            originalHeight: result.height,
            warningTitle: 'Georeference data not found in this file.',
            warningMessage:
              'Data georeferensi tidak ditemukan pada file TIFF ini. File tidak memiliki tag georeferensi (ModelTiepoint / ModelPixelScale). Peta tidak dapat dimuat ke kanvas peta utama tanpa kalibrasi spasial.',
          });
        }
      } catch (err: any) {
        console.error('GeoTIFF decode error:', err);
        const errMsg = `Gagal mendekode GeoTIFF: ${err?.message || 'Format fail tidak didukung'}`;
        setUploadStatus(errMsg);
        setCacheCleanupStatus(errMsg);
      } finally {
        setIsProcessingFile(false);
      }
    } else {
      setUploadStatus(UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR);
      setCacheCleanupStatus(UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR);
    }
  };

  // Resolved Map Source ("Active Map", "OpenTopoMap", "Esri Imagery")
  const resolvedKmzMapSource = useMemo(
    () =>
      resolveKmzExportMapSource(
        kmzMapSourceOption,
        activeOnlineMap ||
          allMaps.find((m) => m.id === activeMapId && m.isOnlineTopo) ||
          BUILTIN_MAPS.find((m) => m.isOnlineTopo) ||
          activeMap ||
          createGlobalOnlineBasemapItem('opentopomap')
      ),
    [kmzMapSourceOption, activeOnlineMap, allMaps, activeMapId, activeMap]
  );

  // Live BBox real-world dimensions in km (Scaleless digital footprint — no A4/A3 paper sizes)
  const kmzBBoxDimensions = useMemo(() => calculateBBoxDimensionsKm(kmzBBox), [kmzBBox]);

  // Live Zoom (Z13–Z16), Dynamic Tile Count ("Mengekspor X Tile"), PC RAM Warning (>200 tiles), & Garmin 1024x1024 Grid
  const kmzResolutionStatus = useMemo(
    () =>
      evaluateDesktopKmzZoomAndTileStatus({
        bbox: kmzBBox,
        zoom: kmzExportZoom,
        provider: resolvedKmzMapSource.provider,
        heavyRamThreshold: DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD,
        maxTilesLimit: DESKTOP_KMZ_MAX_TILE_HARDCAP,
      }),
    [kmzBBox, kmzExportZoom, resolvedKmzMapSource.provider]
  );

  const kmzTileSafety = kmzResolutionStatus.safety;

  // Step 1: Ordered Active Raster Layers (Online TileLayer [z=10] + Georeferenced GeoTIFF/GeoPDF ImageOverlay [z=20])
  const activeKmzRasterLayers = useMemo(
    () =>
      buildOrderedActiveKmzRasterLayers({
        provider: resolvedKmzMapSource.provider,
        onlineTitle: resolvedKmzMapSource.displayLabel,
        onlineZIndex: 10,
        onlineOpacity: 1.0,
        activeRasterMap:
          layers?.showRasterMap === false
            ? null
            : activeRasterMap && !activeRasterMap.isOnlineTopo
            ? activeRasterMap
            : null,
        rasterOpacity,
        rasterZIndex: 20,
        datum: currentDatum,
      }),
    [resolvedKmzMapSource, activeRasterMap, rasterOpacity, layers?.showRasterMap, currentDatum]
  );

  // Step 2: Active Native KML Vector Layers intersecting the user's Export BBox
  const kmzVectorPayload = useMemo(
    () => ({
      waypoints,
      routes,
      areas,
      kmlFeatures,
      showWaypoints: layers?.showWaypoints ?? true,
      showRoutes: layers?.showRoutes ?? true,
      showAreas: layers?.showAreas ?? true,
      showKmlVectors: layers?.showKmlVectors ?? true,
      zone: activeMap.calibration?.zone || 49,
      isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
      datum: currentDatum,
      leafletMap: leafletMapInstance || null,
    }),
    [
      waypoints,
      routes,
      areas,
      kmlFeatures,
      layers,
      activeMap.calibration,
      currentDatum,
      leafletMapInstance,
    ]
  );

  const intersectingKmzVectors = useMemo(
    () => extractIntersectingKmzVectorFeatures(kmzBBox, kmzVectorPayload),
    [kmzBBox, kmzVectorPayload]
  );

  // Apply a fixed tactical footprint (e.g., "Center 5x5 km Grid") centered on the preview map camera
  const handleSelectKmzFootprintPreset = useCallback(
    (
      preset: KmzFootprintPreset,
      camOverride?: { centerLat: number; centerLon: number; zoom: number }
    ) => {
      const cam = camOverride || kmzPreviewCamera;
      setKmzFootprintPreset(preset);
      setKmzMemoryWarning(null);
      if (preset === 'center_5x5_km') {
        setKmzBBox(computeTacticalFootprintBBox(cam.centerLat, cam.centerLon, 5, 5));
        setKmzPreviewInteractionMode('pan_map');
      } else if (preset === 'center_2x2_km') {
        setKmzBBox(computeTacticalFootprintBBox(cam.centerLat, cam.centerLon, 2, 2));
        setKmzPreviewInteractionMode('pan_map');
      } else if (preset === 'center_10x10_km') {
        setKmzBBox(computeTacticalFootprintBBox(cam.centerLat, cam.centerLon, 10, 10));
        setKmzPreviewInteractionMode('pan_map');
      } else {
        setKmzPreviewInteractionMode('draw_bbox');
      }
    },
    [kmzPreviewCamera]
  );

  // Sync KMZ Preview Camera with active raster calibration or main online camera when opening the export_kmz tab
  React.useEffect(() => {
    if (!isOpen || activeTab !== 'export_kmz') return;
    const rasterBounds =
      activeRasterMap && !activeRasterMap.isOnlineTopo && activeRasterMap.calibration
        ? computeCalibrationLatLonBounds(activeRasterMap.calibration, currentDatum)
        : null;
    const useRasterCenter =
      Boolean(rasterBounds) && (!onlineCamera || onlineCamera.zoom <= 6 || !activeOnlineMap);
    const cLat = useRasterCenter && rasterBounds
      ? (rasterBounds.north + rasterBounds.south) / 2
      : onlineCamera?.centerLat ?? -7.685;
    const cLon = useRasterCenter && rasterBounds
      ? (rasterBounds.east + rasterBounds.west) / 2
      : onlineCamera?.centerLon ?? 112.56;
    const cZoom = useRasterCenter
      ? 13
      : onlineCamera?.zoom
      ? Math.max(9, Math.min(16, Math.round(onlineCamera.zoom) - 1))
      : 12;
    setKmzPreviewCamera({
      centerLat: cLat,
      centerLon: cLon,
      zoom: cZoom,
    });
    if (kmzFootprintPreset === 'center_5x5_km') {
      setKmzBBox(computeTacticalFootprintBBox(cLat, cLon, 5, 5));
    } else if (kmzFootprintPreset === 'center_2x2_km') {
      setKmzBBox(computeTacticalFootprintBBox(cLat, cLon, 2, 2));
    } else if (kmzFootprintPreset === 'center_10x10_km') {
      setKmzBBox(computeTacticalFootprintBBox(cLat, cLon, 10, 10));
    }
  }, [isOpen, activeTab, activeRasterMap, activeOnlineMap, currentDatum]);

  // Render live slippy tiles onto KMZ Map Preview Window (Base Layer)
  React.useEffect(() => {
    if (!isOpen || activeTab !== 'export_kmz') return;
    const canvas = kmzPreviewMapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const prov = resolvedKmzMapSource.provider;
    ctx.fillStyle =
      prov === 'esri_world_imagery'
        ? '#0b192c'
        : prov === 'terrain_hillshade'
        ? '#e8ece4'
        : prov === 'rbi_big'
        ? '#f2efe9'
        : '#e2e8f0';
    ctx.fillRect(0, 0, w, h);

    const visibleTiles = getVisibleMiniMapSlippyTiles(kmzPreviewCamera, w, h, prov);
    visibleTiles.forEach((tile) => {
      const entry = getOrLoadOpenTopoTile(
        {
          key: tile.cacheKey,
          url: tile.primaryUrl,
          fallbackUrl: tile.fallbackUrl,
        },
        () => {
          setKmzTileRenderTick((t) => t + 1);
        }
      );

      if (entry.status === 'loaded' && entry.img.naturalWidth > 0) {
        try {
          ctx.drawImage(
            entry.img,
            Math.round(tile.drawX),
            Math.round(tile.drawY),
            256,
            256
          );
          if (tile.hillshadeUrl && tile.hillshadeKey) {
            const hillEntry = getOrLoadOpenTopoTile(
              {
                key: tile.hillshadeKey,
                url: tile.hillshadeUrl,
                fallbackUrl: tile.hillshadeUrl,
              },
              () => {
                setKmzTileRenderTick((t) => t + 1);
              }
            );
            if (hillEntry.status === 'loaded' && hillEntry.img.naturalWidth > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'multiply';
              ctx.globalAlpha = 0.42;
              ctx.drawImage(
                hillEntry.img,
                Math.round(tile.drawX),
                Math.round(tile.drawY),
                256,
                256
              );
              ctx.restore();
            }
          }
        } catch {
          // ignore cross-origin draw error
        }
      } else {
        ctx.strokeStyle =
          prov === 'esri_world_imagery' ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          Math.round(tile.drawX),
          Math.round(tile.drawY),
          256,
          256
        );
      }
    });

    // Draw subtle center crosshair for fixed tactical grid alignment
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
    ctx.restore();
  }, [isOpen, activeTab, kmzPreviewCamera, resolvedKmzMapSource.provider, kmzTileRenderTick]);

  // Render BBox & Tactical Footprint overlay onto KMZ Map Preview Window (Overlay Layer)
  React.useEffect(() => {
    if (!isOpen || activeTab !== 'export_kmz') return;
    const canvas = kmzPreviewBBoxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const projected = projectBBoxToMiniMapScreenRect(kmzBBox, kmzPreviewCamera, w, h);
    const rx = Math.max(2, Math.min(w - 6, projected.x));
    const ry = Math.max(2, Math.min(h - 6, projected.y));
    const rw = Math.max(6, Math.min(w - rx - 2, projected.width));
    const rh = Math.max(6, Math.min(h - ry - 2, projected.height));

    // Dim outside BBox
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.fillRect(0, 0, w, ry);
    ctx.fillRect(0, ry + rh, w, h - (ry + rh));
    ctx.fillRect(0, ry, rx, rh);
    ctx.fillRect(rx + rw, ry, w - (rx + rw), rh);

    const isBlocked = kmzTileSafety.blocked;
    ctx.fillStyle = isBlocked ? 'rgba(244, 63, 94, 0.16)' : 'rgba(16, 185, 129, 0.14)';
    ctx.fillRect(rx, ry, rw, rh);

    // Draw 1x1 km internal grid lines when 5x5 km or 2x2 km tactical footprint is active
    if (kmzFootprintPreset !== 'manual_bbox' && rw > 25 && rh > 25) {
      const divisions =
        kmzFootprintPreset === 'center_5x5_km'
          ? 5
          : kmzFootprintPreset === 'center_2x2_km'
          ? 2
          : 10;
      ctx.save();
      ctx.strokeStyle = isBlocked ? 'rgba(251, 113, 133, 0.32)' : 'rgba(52, 211, 153, 0.32)';
      ctx.lineWidth = 0.8;
      for (let i = 1; i < divisions; i++) {
        const gx = rx + (rw * i) / divisions;
        const gy = ry + (rh * i) / divisions;
        ctx.beginPath();
        ctx.moveTo(gx, ry);
        ctx.lineTo(gx, ry + rh);
        ctx.moveTo(rx, gy);
        ctx.lineTo(rx + rw, gy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dashed BBox border
    ctx.save();
    ctx.strokeStyle = isBlocked ? '#f43f5e' : '#10b981';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();

    // Corner handles
    const corners = [
      [rx, ry],
      [rx + rw, ry],
      [rx, ry + rh],
      [rx + rw, ry + rh],
    ];
    ctx.fillStyle = isBlocked ? '#f43f5e' : '#10b981';
    corners.forEach(([cx, cy]) => {
      ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
    });

    // Label badge inside BBox
    const badgeLabel = `${kmzBBoxDimensions.widthKm}×${kmzBBoxDimensions.heightKm} km • ${kmzTileSafety.totalTiles}/${kmzTileSafety.maxTilesLimit} Tile (Z${kmzExportZoom})`;
    ctx.font = 'bold 10px monospace';
    const textW = ctx.measureText(badgeLabel).width + 12;
    const bx = Math.max(4, Math.min(w - textW - 4, rx + rw / 2 - textW / 2));
    const by = Math.max(4, Math.min(h - 22, ry + rh / 2 - 9));
    ctx.fillStyle = isBlocked ? 'rgba(136, 19, 55, 0.92)' : 'rgba(2, 6, 23, 0.86)';
    ctx.fillRect(bx, by, textW, 18);
    ctx.strokeStyle = isBlocked ? '#fb7185' : '#34d399';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, textW, 18);
    ctx.fillStyle = isBlocked ? '#ffe4e6' : '#6ee7b7';
    ctx.fillText(badgeLabel, bx + 6, by + 12);
  }, [
    isOpen,
    activeTab,
    kmzBBox,
    kmzPreviewCamera,
    kmzFootprintPreset,
    kmzBBoxDimensions,
    kmzTileSafety,
    kmzExportZoom,
  ]);

  const toKmzCanvasCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = kmzPreviewBBoxCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: Math.max(0, Math.min(canvas.width, (clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (clientY - rect.top) * scaleY)),
    };
  };

  const handleKmzPreviewMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const pt = toKmzCanvasCoords(e.clientX, e.clientY);
    const shouldPan = e.shiftKey || kmzPreviewInteractionMode === 'pan_map';

    if (shouldPan) {
      kmzDragRef.current = {
        type: 'pan',
        startX: pt.x,
        startY: pt.y,
        startCamera: { ...kmzPreviewCamera },
        startBBox: { ...kmzBBox },
      };
      return;
    }

    setKmzFootprintPreset('manual_bbox');
    setKmzMemoryWarning(null);
    const endX = Math.min(KMZ_PREVIEW_WIDTH - 4, pt.x + 16);
    const endY = Math.min(KMZ_PREVIEW_HEIGHT - 4, pt.y + 16);
    kmzDragRef.current = {
      type: 'draw',
      startX: pt.x,
      startY: pt.y,
      startCamera: { ...kmzPreviewCamera },
      startBBox: { ...kmzBBox },
    };
    const nextBBox = computeBBoxFromMiniMapScreenRect(
      { x1: pt.x, y1: pt.y, x2: endX, y2: endY },
      kmzPreviewCamera,
      KMZ_PREVIEW_WIDTH,
      KMZ_PREVIEW_HEIGHT
    );
    setKmzBBox(nextBBox);
  };

  const handleKmzPreviewMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const active = kmzDragRef.current;
    if (!active) return;
    const pt = toKmzCanvasCoords(e.clientX, e.clientY);

    if (active.type === 'pan') {
      const dx = pt.x - active.startX;
      const dy = pt.y - active.startY;
      const panned = panMiniMapAndBBox({
        startCamera: active.startCamera,
        startBBox: active.startBBox,
        deltaScreenX: dx,
        deltaScreenY: dy,
        viewportWidth: KMZ_PREVIEW_WIDTH,
        viewportHeight: KMZ_PREVIEW_HEIGHT,
        bboxMode: kmzFootprintPreset !== 'manual_bbox' ? 'follow_pan' : 'geo_lock',
      });
      setKmzPreviewCamera(panned.camera);
      setKmzBBox(panned.bbox);
      return;
    }

    const nextBBox = computeBBoxFromMiniMapScreenRect(
      { x1: active.startX, y1: active.startY, x2: pt.x, y2: pt.y },
      active.startCamera,
      KMZ_PREVIEW_WIDTH,
      KMZ_PREVIEW_HEIGHT
    );
    setKmzBBox(nextBBox);
  };

  const handleKmzPreviewMouseUp = () => {
    kmzDragRef.current = null;
  };

  const handleZoomKmzPreview = (deltaZoom: number) => {
    setKmzPreviewCamera((prev) => {
      const next = zoomOnlineCameraAtPoint(prev, deltaZoom, 0, 0, 5, 17);
      const updated = {
        centerLat: next.centerLat,
        centerLon: next.centerLon,
        zoom: Math.round(next.zoom),
      };
      return updated;
    });
  };

  // Requirement 1, 2 & 3: Multi-Layer Raster Merging + Native KML Vector Export + Unified KMZ Packaging
  const handleExecuteKmzGroundOverlayExport = async () => {
    const clampedZoom = clampDesktopKmzZoom(kmzExportZoom);
    const safety = validateKmzExportTileSafety({
      bbox: kmzBBox,
      zoom: clampedZoom,
      minZoom: clampedZoom,
      maxZoom: clampedZoom,
      maxTilesLimit: DESKTOP_KMZ_MAX_TILE_HARDCAP,
      provider: resolvedKmzMapSource.provider,
    });

    if (safety.blocked && safety.warningMessage) {
      setKmzMemoryWarning(safety.warningMessage);
      setCacheCleanupStatus(safety.warningMessage);
      return;
    }

    setKmzMemoryWarning(null);
    setIsExporting(true);
    const initialProgress = formatKmzTileDownloadProgress(0, safety.totalTiles);
    setExportProgress(initialProgress.progressString);
    setExportProgressPercent(initialProgress.percent);
    setKmzExportProgressText(null);

    try {
      const exportResult = await exportOnlineMapBBoxToKmzUint8Array({
        name:
          kmzExportName.trim() ||
          `${resolvedKmzMapSource.displayLabel} (${kmzBBoxDimensions.widthKm}x${kmzBBoxDimensions.heightKm}km Z${clampedZoom})`,
        bbox: kmzBBox,
        zoom: clampedZoom,
        minZoom: clampedZoom,
        maxZoom: clampedZoom,
        provider: resolvedKmzMapSource.provider,
        maxTilesLimit: DESKTOP_KMZ_MAX_TILE_HARDCAP,
        rasterLayers: activeKmzRasterLayers,
        activeRasterMap:
          layers?.showRasterMap === false
            ? null
            : activeRasterMap && !activeRasterMap.isOnlineTopo
            ? activeRasterMap
            : null,
        rasterOpacity,
        vectorPayload: kmzVectorPayload,
        renderDeMercatorAndGarminSlices: async (
          grid: BBoxTileGridCalculation,
          orderedRasterLayers: KmzActiveRasterLayerDescriptor[]
        ) => {
          const prov = resolvedKmzMapSource.provider;
          const { pngBytes, garminJpegSlices } = await renderDeMercatorCroppedKmzOverlayBytes({
            grid,
            provider: prov,
            rasterLayers: orderedRasterLayers,
            resolveTileImage: (tile) =>
              getOrLoadOpenTopoTile(
                {
                  key: tile.cacheKey,
                  url: tile.primaryUrl,
                  fallbackUrl: tile.fallbackUrl,
                },
                () => {}
              ),
            onTileProgress: async (doneCount, totalCount) => {
              const stepProgress = formatKmzTileDownloadProgress(doneCount, totalCount);
              setExportProgress(stepProgress.progressString);
              setExportProgressPercent(stepProgress.percent);
              if (doneCount === 1 || doneCount === totalCount || doneCount % 4 === 0) {
                await new Promise((resolve) => setTimeout(resolve, 15));
              }
            },
          });
          return { pngBytes, garminJpegSlices };
        },
      });

      if (exportResult.blocked && exportResult.warningMessage) {
        setKmzMemoryWarning(exportResult.warningMessage);
        setCacheCleanupStatus(exportResult.warningMessage);
        setIsExporting(false);
        setExportProgress('');
        setExportProgressPercent(0);
        return;
      }

      if (exportResult.ok && exportResult.kmzBytes) {
        const safeSlug = (kmzExportName.trim() || `peta_online_${resolvedKmzMapSource.provider}`)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_');
        const filename = `${safeSlug}_z${clampedZoom}.kmz`;
        const kmzBlob = new Blob([exportResult.kmzBytes as unknown as BlobPart], {
          type: 'application/vnd.google-earth.kmz',
        });
        triggerDownloadFile(
          kmzBlob,
          filename,
          'application/vnd.google-earth.kmz'
        );
        // Reset export loading state immediately after .kmz file download is triggered
        setIsExporting(false);
        setExportProgress('');
        setExportProgressPercent(0);

        const sb = exportResult.stitchedBounds || {
          north: kmzBBox.northLat,
          south: kmzBBox.southLat,
          east: kmzBBox.eastLon,
          west: kmzBBox.westLon,
        };

        let catalogSavedSuffix = '';
        if (autoSaveToCatalog) {
          let thumbUrl = '';
          try {
            if (kmzPreviewMapCanvasRef.current) {
              thumbUrl = kmzPreviewMapCanvasRef.current.toDataURL('image/png');
            }
          } catch {
            thumbUrl = '';
          }
          const finalTitle =
            kmzExportName.trim() ||
            `KMZ ${resolvedKmzMapSource.displayLabel} Z${clampedZoom}`;
          await saveMapToUnifiedCatalog({
            name: finalTitle,
            type: 'kmz',
            bounds: {
              north: sb.north,
              south: sb.south,
              east: sb.east,
              west: sb.west,
            },
            sizeBytes: exportResult.kmzBytes.byteLength,
            thumbnailDataUrl:
              thumbUrl || buildDefaultCatalogThumbnailDataUrl('kmz', finalTitle),
            binaryData: exportResult.kmzBytes,
            fileName: filename,
            mimeType: 'application/vnd.google-earth.kmz',
            minZoom: clampedZoom,
            maxZoom: clampedZoom,
            provider: resolvedKmzMapSource.provider,
            tileCount: exportResult.totalTiles,
            autoSaveToCatalog: true,
          });
          refreshUnifiedCatalogList();
          catalogSavedSuffix = ` • Disimpan ke Manajemen & Katalog Peta (${formatCatalogSizeBytes(
            exportResult.kmzBytes.byteLength
          )})`;
        }

        const sliceCount = exportResult.garminGrid?.totalSlices || 1;
        const rasterCount = exportResult.mergedRasterLayers?.length || activeKmzRasterLayers.length;
        const vec = exportResult.extractedVectors || intersectingKmzVectors;
        const msg = `✓ Ekspor KMZ Terpadu berhasil (${filename} • Z${clampedZoom} • ${exportResult.totalTiles} tile • ${rasterCount} Layer Raster Z-Index • ${sliceCount} Grid JPEG 1024×1024 Garmin • Vektor KML Native: ${vec.points.length} Point, ${vec.lines.length} LineString, ${vec.polygons.length} Polygon • LatLonBox: N ${sb.north.toFixed(4)}°, S ${sb.south.toFixed(4)}°, E ${sb.east.toFixed(4)}°, W ${sb.west.toFixed(4)}°${catalogSavedSuffix}).`;
        setKmzExportProgressText(msg);
        setCacheCleanupStatus(msg);
      }
    } catch (err: any) {
      const errMsg = `Gagal mengekspor KMZ GroundOverlay: ${err?.message || 'Error'}`;
      setKmzExportProgressText(errMsg);
      setCacheCleanupStatus(errMsg);
    } finally {
      setIsExporting(false);
      setExportProgress('');
      setExportProgressPercent(0);
    }
  };

  // Desktop-Only Feature 2: Export currently active online basemap area to KML/KMZ
  const handleDesktopExportOnlineMapToKml = () => {
    setActiveTab('export_kmz');
    const onlineTarget =
      activeOnlineMap ||
      allMaps.find((m) => m.isOnlineTopo) ||
      BUILTIN_MAPS.find((m) => m.isOnlineTopo) ||
      createGlobalOnlineBasemapItem('opentopomap');
    const provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big' =
      onlineTarget?.onlineTileProvider === 'esri_world_imagery'
        ? 'esri_world_imagery'
        : onlineTarget?.onlineTileProvider === 'terrain_hillshade'
        ? 'terrain_hillshade'
        : onlineTarget?.onlineTileProvider === 'rbi_big'
        ? 'rbi_big'
        : 'opentopomap';

    const mapAdapter: LeafletMapBoundsProvider =
      leafletMapInstance && typeof leafletMapInstance.getBounds === 'function'
        ? leafletMapInstance
        : createLeafletBoundsFromOnlineMapState({
            onlineCamera,
            viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
            viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 720,
          });

    const exported = downloadActiveOnlineMapAsKml(mapAdapter, {
      title: onlineTarget?.title || 'OpenTopoMap Active Area',
      provider,
      zoom: onlineCamera?.zoom,
    });

    let kmlCatalogMsg = '';
    if (autoSaveToCatalog) {
      const kmlBytes = new TextEncoder().encode(exported.kmlString);
      const kmlTitle = `${onlineTarget?.title || 'OpenTopoMap'} (KML Area)`;
      void saveMapToUnifiedCatalog({
        name: kmlTitle,
        type: 'kml',
        bounds: {
          north: exported.bounds.north,
          south: exported.bounds.south,
          east: exported.bounds.east,
          west: exported.bounds.west,
        },
        sizeBytes: kmlBytes.byteLength,
        thumbnailDataUrl: buildDefaultCatalogThumbnailDataUrl('kml', kmlTitle),
        binaryData: kmlBytes,
        fileName: exported.filename,
        mimeType: 'application/vnd.google-earth.kml+xml',
        provider,
        autoSaveToCatalog: true,
      }).then(() => {
        refreshUnifiedCatalogList();
      });
      kmlCatalogMsg = ` & disimpan ke Manajemen & Katalog Peta (${formatCatalogSizeBytes(kmlBytes.byteLength)})`;
    }

    setCacheCleanupStatus(
      `✓ Ekspor KML Peta Online berhasil (${exported.filename}${kmlCatalogMsg} • Bounds: ${exported.bounds.north.toFixed(4)}°, ${exported.bounds.west.toFixed(4)}° s/d ${exported.bounds.south.toFixed(4)}°, ${exported.bounds.east.toFixed(4)}°). Gunakan studio BBox di bawah untuk ekspor arsip .kmz GroundOverlay.`
    );
  };

  // Universal Upload Auto-Router: Direct File Picker for .pdf, .tif, .tiff, .kml, .kmz
  const handleUniversalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let routeDecision = resolveUniversalMapUploadRoute(file.name);
    if (routeDecision.target === 'unsupported' || !routeDecision.isSupported) {
      try {
        const buf = await readFileAsArrayBuffer(file);
        const sniffed = detectVectorFileFormatFromBuffer(buf, file.name);
        if (sniffed.format !== 'unknown') {
          routeDecision = {
            fileName: file.name,
            extension: `.${sniffed.format}`,
            isSupported: true,
            target: 'kml_kmz_parser',
            errorMessage: null,
          };
        }
      } catch {
        // fall through to unsupported error
      }
    }

    if (routeDecision.target === 'unsupported' || !routeDecision.isSupported) {
      const errorMsg = routeDecision.errorMessage || UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR;
      setUploadStatus(errorMsg);
      setCacheCleanupStatus(errorMsg);
      e.target.value = '';
      return;
    }

    if (routeDecision.target === 'kml_kmz_parser') {
      setIsImportingMobileKml(true);
      setUploadStatus(`Sedang mengekstrak berkas vektor "${file.name}"...`);
      try {
        const buf = await readFileAsArrayBuffer(file);
        const sniffed = detectVectorFileFormatFromBuffer(buf, file.name);
        let parsed: ParsedMobileKmlGeoJsonLayerResult;
        if (sniffed.format === 'gpx' || sniffed.format === 'geojson') {
          const tacticalData = await importGpxKmlKmzFile(file, {
            zone: activeMap.calibration?.zone || 49,
            isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
            datum: 'WGS84',
          });
          const kmlStr = exportTacticalDataToKml(
            {
              waypoints: tacticalData.waypoints,
              routes: tacticalData.routes,
              areas: tacticalData.areas,
            },
            {
              zone: activeMap.calibration?.zone || 49,
              isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
              datum: 'WGS84',
              documentTitle: file.name,
            }
          );
          parsed = await parseKmlOrKmzToLeafletGeoJsonLayer(kmlStr, {
            fileName: file.name,
            map: leafletMapInstance || null,
            zone: activeMap.calibration?.zone || 49,
            isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
            datum: 'WGS84',
          });
          parsed.tacticalData = tacticalData;
        } else {
          parsed = await parseKmlOrKmzToLeafletGeoJsonLayer(file, {
            fileName: file.name,
            map: leafletMapInstance || null,
            zone: activeMap.calibration?.zone || 49,
            isSouthHemi: activeMap.calibration?.hemisphere !== 'N',
            datum: 'WGS84',
          });
        }

        onImportMobileKmlGeoJson?.(parsed);

        if (autoSaveToCatalog) {
          const isKmz = file.name.toLowerCase().endsWith('.kmz');
          const buf = await file.arrayBuffer();
          const b = {
            north: onlineCamera ? onlineCamera.centerLat + 0.02 : -7.66,
            south: onlineCamera ? onlineCamera.centerLat - 0.02 : -7.71,
            east: onlineCamera ? onlineCamera.centerLon + 0.02 : 112.59,
            west: onlineCamera ? onlineCamera.centerLon - 0.02 : 112.53,
          };
          await saveMapToUnifiedCatalog({
            name: file.name.replace(/\.[^/.]+$/, ''),
            type: isKmz ? 'kmz' : 'kml',
            bounds: {
              north: b.north,
              south: b.south,
              east: b.east,
              west: b.west,
            },
            sizeBytes: file.size || buf.byteLength,
            thumbnailDataUrl: buildDefaultCatalogThumbnailDataUrl(
              isKmz ? 'kmz' : 'kml',
              file.name
            ),
            binaryData: new Uint8Array(buf),
            fileName: file.name,
            mimeType: isKmz
              ? 'application/vnd.google-earth.kmz'
              : 'application/vnd.google-earth.kml+xml',
            autoSaveToCatalog: true,
          });
          refreshUnifiedCatalogList();
        }

        const msg = `✓ Berhasil mengimpor "${file.name}" ke layer L.geoJSON (${parsed.geoJson.features.length} fitur vektor) & terdaftar di Katalog Peta.`;
        setUploadStatus(msg);
        setCacheCleanupStatus(msg);
        setTimeout(() => {
          onClose();
        }, 450);
      } catch (err: any) {
        const errMsg = `Gagal membaca berkas KML/KMZ: ${err?.message || 'Arsip tidak valid'}`;
        setUploadStatus(errMsg);
        setCacheCleanupStatus(errMsg);
      } finally {
        setIsImportingMobileKml(false);
        e.target.value = '';
      }
      return;
    }

    // .pdf -> geopdf_parser, .tif / .tiff -> geotiff_parser
    try {
      await handleProcessFile(file);
    } finally {
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseModalSafely();
      }}
      className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-3 sm:p-5 select-none animate-fadeIn"
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-amber-600 flex items-center justify-center shadow-lg shadow-red-600/20 text-white">
              <MapIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg text-white tracking-wide">
                  Manajemen & Katalog Peta Raster
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-red-600/20 border border-red-500/30 text-red-300 font-mono text-[10px] font-bold">
                  {allMaps.length} Peta
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pilih lembar peta topografi aktif atau unggah peta GeoPDF / citra raster baru
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {deletedBuiltinIds.length > 0 && (
              <button
                type="button"
                data-testid="restore-builtin-maps-btn"
                onClick={handleRestoreBuiltinMaps}
                title="Pulihkan semua peta bawaan (default) yang sebelumnya dihapus"
                className="px-3 py-1.5 rounded-xl bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 text-amber-200 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Pulihkan Peta Bawaan ({deletedBuiltinIds.length})</span>
              </button>
            )}
            <button
              type="button"
              data-testid="force-reset-pwa-worker-btn"
              disabled={isCleaningCache}
              onClick={handleForceResetPwaAndWorkerCache}
              title="Unregister paksa Service Worker aktif dan hapus seluruh caches.keys() agar browser memuat PDF.js Worker versi terbaru yang sinkron"
              className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span>Reset SW & Worker Cache</span>
            </button>
            <button
              type="button"
              data-testid="map-catalog-clear-cache-btn"
              disabled={isCleaningCache}
              onClick={handleManualClearCache}
              title="Pindai katalog peta, hapus entri peta rusak/kosong (ghost entries), cabut Blob URL kadaluarsa (URL.revokeObjectURL), dan bersihkan data spasial korup"
              className="px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>
                {isCleaningCache
                  ? 'Membersihkan Cache...'
                  : 'Bersihkan Cache / Hapus Sampah'}
              </span>
            </button>
            <button
              onClick={handleCloseModalSafely}
              title="Tutup Modal (Esc)"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap border-b border-slate-800 bg-slate-950/50 px-6 gap-2 pt-2">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'catalog'
                ? 'border-amber-400 text-amber-300 bg-slate-900/60 rounded-t-lg'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Katalog Peta ({allMaps.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('online_topo')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'online_topo'
                ? 'border-emerald-400 text-emerald-300 bg-slate-900/60 rounded-t-lg'
                : 'border-transparent text-emerald-400/80 hover:text-emerald-300'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>+ Add Peta Online (OpenTopoMap)</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-mono ${
                isOnline
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('details')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'details'
                ? 'border-cyan-400 text-cyan-300 bg-slate-900/60 rounded-t-lg'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Detail Georeferensi ({detailMap.title.split(' ')[0]})</span>
          </button>

          {/* Desktop/PWA-Only Tab: Export Online Map to KMZ (Hidden on Capacitor Android APK) */}
          {!Capacitor.isNativePlatform() && (
            <button
              type="button"
              data-testid="tab-desktop-export-kmz"
              onClick={() => setActiveTab('export_kmz')}
              className={`hidden md:flex px-4 py-2 text-xs font-bold border-b-2 transition-all items-center gap-2 ${
                activeTab === 'export_kmz'
                  ? 'border-emerald-400 text-emerald-300 bg-slate-900/60 rounded-t-lg'
                  : 'border-transparent text-emerald-400/90 hover:text-emerald-300'
              }`}
            >
              <FileArchive className="w-3.5 h-3.5" />
              <span>Ekspor Peta Online ke KMZ (BBox)</span>
            </button>
          )}
        </div>

        {/* Single Universal Upload & Desktop Export Toolbar */}
        <div
          data-testid="catalog-device-specific-toolbar"
          className="px-6 py-2.5 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2"
        >
          {/* Single Hidden File Input with Auto-Router for .pdf, .tif, .tiff, .kml, .kmz */}
          <input
            ref={fileInputRef}
            data-testid="universal-upload-input"
            type="file"
            accept={UNIVERSAL_UPLOAD_ACCEPT_ATTR}
            onChange={handleUniversalFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between w-full gap-2">
            <button
              type="button"
              data-testid="universal-upload-btn"
              disabled={isProcessingFile || isImportingMobileKml}
              onClick={() => {
                if (fileInputRef.current) {
                  if (Capacitor.isNativePlatform()) {
                    fileInputRef.current.accept = '*/*';
                  }
                  fileInputRef.current.value = '';
                  fileInputRef.current.click();
                }
              }}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              title="Unggah berkas GeoPDF (.pdf), GeoTIFF (.tif, .tiff), atau Vektor (.kml, .kmz) langsung dari file picker"
            >
              {isProcessingFile || isImportingMobileKml ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{uploadStatus || 'Sedang Memproses Berkas...'}</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Unggah Peta &amp; Data (.pdf, .tif, .kml, .kmz)</span>
                </>
              )}
            </button>

            {!Capacitor.isNativePlatform() && (
              <button
                type="button"
                data-testid="catalog-desktop-export-online-kml-btn"
                onClick={handleDesktopExportOnlineMapToKml}
                className="hidden md:flex px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                title="Tangkap batas tampilan peta online saat ini (map.getBounds()) dan unduh sebagai berkas .kml (GroundOverlay & NetworkLink)"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Peta Online ke KML/KMZ</span>
              </button>
            )}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {cacheCleanupStatus && (
            <div
              data-testid="map-catalog-cleanup-status"
              className={`p-3 rounded-xl text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
                cacheCleanupStatus === UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR ||
                cacheCleanupStatus.startsWith('Gagal') ||
                cacheCleanupStatus.startsWith('⚠')
                  ? 'bg-red-950/80 border border-red-500/50 text-red-200'
                  : 'bg-emerald-950/80 border border-emerald-500/50 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {cacheCleanupStatus === UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR ||
                cacheCleanupStatus.startsWith('Gagal') ||
                cacheCleanupStatus.startsWith('⚠') ? (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span>{cacheCleanupStatus}</span>
              </div>
              <div className="flex items-center gap-2">
                {lastDeletedMap && (
                  <button
                    type="button"
                    data-testid="undo-delete-map-btn"
                    onClick={handleUndoDeleteMap}
                    className="text-amber-200 hover:text-white text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-900/70 hover:bg-amber-800 border border-amber-500/40 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Urungkan (Undo)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCacheCleanupStatus(null);
                    setLastDeletedMap(null);
                  }}
                  className="text-emerald-300 hover:text-white text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-900/50"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: KATALOG PETA */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              {/* Active Map Banner */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-amber-950/30 border border-amber-500/40 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-amber-400/50 shrink-0 shadow-md bg-slate-950 flex items-center justify-center">
                    {(activeMap.thumbnailSrc || activeMap.imageSrc)?.trim() ? (
                      <img
                        src={(activeMap.thumbnailSrc || activeMap.imageSrc).trim()}
                        alt={activeMap.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Globe className="w-6 h-6 text-emerald-400" />
                    )}
                    <div className="absolute top-1 left-1 px-1 py-0.2 bg-emerald-600 rounded text-[8px] font-bold text-white shadow">
                      AKTIF
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-300 font-mono uppercase tracking-wider">
                        PETA YANG SEDANG DIGUNAKAN:
                      </span>
                    </div>
                    <h4 className="font-extrabold text-base text-white">{activeMap.title}</h4>
                    <p className="text-xs text-slate-300 mt-0.5">{activeMap.subtitle}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono text-slate-400">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold border border-slate-700">
                        {activeMap.scaleLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-bold border border-slate-700">
                        {activeMap.zoneText.split(' ')[0]} {activeMap.zoneText.split(' ')[1]} {activeMap.zoneText.split(' ')[2]}
                      </span>
                      <span className="text-slate-400">
                        Resolusi: {activeMap.dimensions.w} × {activeMap.dimensions.h} px
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                  {!activeMap.isOnlineTopo && onEditGeoreferenceMap && (
                    <button
                      type="button"
                      data-testid="active-map-edit-georef-btn"
                      onClick={() => {
                        onEditGeoreferenceMap(activeMap);
                      }}
                      className="hidden lg:flex flex-1 sm:flex-none px-3 py-2 rounded-lg bg-violet-600/90 hover:bg-violet-500 border border-violet-400/50 text-white text-xs font-bold items-center justify-center gap-1.5 shadow-md shadow-violet-950/50 transition-all cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Edit / Re-Rectify</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSelectedMapForDetail(activeMap);
                      setActiveTab('details');
                    }}
                    className="flex-1 sm:flex-none px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Info className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Lihat Koordinat</span>
                  </button>
                  <button
                    onClick={onClose}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-600/30 transition-all"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lanjutkan Kerja</span>
                  </button>
                </div>
              </div>

              {/* Desktop-Only Integration Point: Studio Georeferensi Peta Raster */}
              <div
                data-testid="georeferencer-access-card"
                className="hidden lg:block p-3.5 bg-gradient-to-r from-violet-950/70 via-slate-900 to-slate-950 border border-violet-500/40 rounded-xl shadow-lg"
              >
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-violet-600/30 text-violet-300 border border-violet-500/50 rounded-xl shrink-0">
                      <Crosshair className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h5 className="font-bold text-sm text-white">Studio Georeferensi Peta Raster</h5>
                        <span className="px-1.5 py-0.5 rounded bg-violet-900/80 border border-violet-400/50 text-[10px] font-mono text-violet-200 font-bold">
                          GCP CALIBRATION
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Punya citra peta topografi/scan mentah tanpa metadata spasial? Buka Studio Georeferensi untuk mengikat Ground Control Point (GCP) dengan panduan peta satelit/topografi.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="open-georeferencer-from-upload-tab-btn"
                    onClick={() => {
                      onClose();
                      onOpenGeoreferencer?.();
                    }}
                    className="hidden lg:flex w-full sm:w-auto px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white font-bold text-xs items-center justify-center gap-1.5 shadow-md shadow-violet-900/40 transition-all shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>Buka Studio Georeferensi</span>
                  </button>
                </div>
              </div>

              {/* Unified Offline Map Catalog Cards (GeoPDF, GeoTIFF, KMZ, KML, Offline Tile Areas) */}
              {unifiedEntries.length > 0 && (
                <div
                  data-testid="unified-offline-catalog-section"
                  className="space-y-3 p-4 rounded-xl bg-slate-950/90 border border-emerald-500/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <WifiOff className="w-4 h-4 text-emerald-400" />
                      <h5 className="font-extrabold text-xs sm:text-sm text-emerald-300 uppercase tracking-wider">
                        Katalog Peta Offline Terpadu (GeoPDF • GeoTIFF • KMZ • KML • Area Tile Offline)
                      </h5>
                    </div>
                    <span
                      data-testid="unified-offline-catalog-count"
                      className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-mono text-[10px] font-bold"
                    >
                      {unifiedEntries.length} Item Offline
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {unifiedEntries.map((entry) => {
                      const badgeMeta = getUnifiedFormatBadgeMeta(entry.type);
                      const isOfflineTilesEntry = entry.type === 'offline_tiles';
                      const displayBadgeLabel = isOfflineTilesEntry
                        ? formatOfflineTilePackBadge(entry.minZoom, entry.maxZoom)
                        : badgeMeta.label;
                      const sizeLabel = isOfflineTilesEntry
                        ? formatOfflineTilePackSizeMb(entry.sizeBytes)
                        : formatCatalogSizeBytes(entry.sizeBytes);
                      const boundsInfo = formatUnifiedCatalogBoundsInfo(entry.bounds);
                      const isConfirmingUnifiedDelete = pendingDeleteMapId === `unified:${entry.id}`;
                      return (
                        <div
                          key={entry.id}
                          data-testid={`unified-catalog-card-${entry.id}`}
                          data-map-type={entry.type}
                          className="rounded-xl border border-slate-800 hover:border-emerald-500/50 bg-slate-900/90 p-3.5 flex flex-col justify-between gap-3 transition-all"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <span
                                data-testid={`unified-card-format-badge-${entry.id}`}
                                className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${badgeMeta.badgeClass}`}
                              >
                                {displayBadgeLabel}
                              </span>
                              <span
                                data-testid={`unified-card-size-${entry.id}`}
                                className="text-[11px] font-mono font-bold text-slate-300"
                              >
                                {sizeLabel}
                              </span>
                            </div>

                            <div className="flex gap-3">
                              <div className="w-20 h-20 rounded-lg overflow-hidden border border-slate-700 bg-slate-950 shrink-0 flex items-center justify-center">
                                {(
                                  entry.thumbnailDataUrl ||
                                  buildDefaultCatalogThumbnailDataUrl(entry.type, entry.name)
                                )?.trim() ? (
                                  <img
                                    src={(
                                      entry.thumbnailDataUrl ||
                                      buildDefaultCatalogThumbnailDataUrl(entry.type, entry.name)
                                    ).trim()}
                                    alt={entry.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <MapIcon className="w-6 h-6 text-slate-500" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <h6
                                      data-testid={`unified-card-title-${entry.id}`}
                                      className="font-extrabold text-xs sm:text-sm text-white truncate"
                                    >
                                      {entry.name}
                                    </h6>
                                    <p
                                      data-testid={`unified-card-bounds-${entry.id}`}
                                      className="text-[10.5px] font-mono text-cyan-300 mt-1 leading-snug truncate"
                                    >
                                      {boundsInfo}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Hapus ${entry.name}`}
                                    title={`Hapus "${entry.name}" dari Katalog`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPendingDeleteMapId(`unified:${entry.id}`);
                                    }}
                                    className="shrink-0 p-1.5 rounded-lg bg-red-950/70 hover:bg-red-800/80 text-red-300 hover:text-white border border-red-800/50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                {entry.type === 'offline_tiles' && (
                                  <div className="text-[10px] font-mono text-emerald-300 mt-0.5 truncate">
                                    Zoom Z{entry.minZoom ?? 12}–Z{entry.maxZoom ?? 15} •{' '}
                                    {entry.tileCount ?? 0} Tile Cache
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                            {isConfirmingUnifiedDelete ? (
                              <div
                                className="flex items-center gap-1.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[11px] font-bold text-rose-300">Hapus?</span>
                                <button
                                  type="button"
                                  data-testid={`confirm-delete-unified-map-${entry.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(null);
                                    void handleDeleteUnifiedCatalogEntry(e, entry);
                                  }}
                                  className="shrink-0 px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  data-testid={`cancel-delete-unified-map-${entry.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(null);
                                  }}
                                  className="shrink-0 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                data-testid={`delete-unified-map-${entry.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDeleteMapId(`unified:${entry.id}`);
                                }}
                                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-800/80 text-red-300 hover:text-white border border-red-800/50 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            )}

                            <button
                              type="button"
                              data-testid={`activate-unified-map-${entry.id}`}
                              onClick={() => handleActivateUnifiedCatalogEntry(entry)}
                              className="flex-1 min-w-0 py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer truncate"
                            >
                              <Layers className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Aktifkan / Jadikan Overlay</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Grid of Available Maps */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {allMaps.map((mapItem) => {
                  const isActive =
                    mapItem.id === activeMapId ||
                    mapItem.id === activeOnlineMap?.id ||
                    mapItem.id === activeRasterMap?.id;
                  const isRasterMapItem = !mapItem.isOnlineTopo;
                  const isDeletable = isRasterMapItem || isDeletableCatalogMap(mapItem);
                  const isConfirmingCardDelete = pendingDeleteMapId === mapItem.id;
                  return (
                    <div
                      key={mapItem.id}
                      onClick={() => setSelectedMapForDetail(mapItem)}
                      className={`relative rounded-xl border p-4 transition-all cursor-pointer flex flex-col justify-between ${
                        isActive
                          ? 'bg-slate-900 border-amber-500 shadow-xl shadow-amber-950/20 ring-1 ring-amber-400/50'
                          : 'bg-slate-950/60 hover:bg-slate-900/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        {/* Card Header & Badges */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono tracking-wider uppercase ${
                                isActive
                                  ? 'bg-amber-500 text-slate-950 shadow'
                                  : mapItem.isOfflineTilePack
                                  ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {isActive
                                ? 'PETA AKTIF'
                                : mapItem.isOfflineTilePack
                                ? formatOfflineTilePackBadge(
                                    mapItem.minNativeZoom,
                                    mapItem.maxNativeZoom
                                  )
                                : mapItem.category === 'military'
                                ? 'MILITER 2D'
                                : 'TOPOGRAFI'}
                            </span>
                            {isActive && mapItem.isOfflineTilePack && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-950/90 text-emerald-300 border border-emerald-500/50">
                                {formatOfflineTilePackBadge(
                                  mapItem.minNativeZoom,
                                  mapItem.maxNativeZoom
                                )}
                              </span>
                            )}
                            {mapItem.isCustom && !mapItem.isOfflineTilePack && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-purple-900/60 text-purple-300 border border-purple-700/50">
                                KUSTOM
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 shrink-0">
                            <span>{mapItem.fileSizeLabel}</span>
                          </div>
                        </div>

                        {/* Thumbnail & Title */}
                        <div className="flex gap-3">
                          <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-slate-700 shrink-0 bg-slate-950 flex items-center justify-center">
                            {(mapItem.thumbnailSrc || mapItem.imageSrc)?.trim() ? (
                              <img
                                src={(mapItem.thumbnailSrc || mapItem.imageSrc).trim()}
                                alt={mapItem.title}
                                onError={() => {
                                  if (mapItem.isCustom) {
                                    markMapImageBroken(mapItem.id, mapItem.imageSrc);
                                    setCustomMaps(getStoredCustomMaps());
                                  }
                                }}
                                className="w-full h-full object-cover transition-transform hover:scale-110"
                              />
                            ) : (
                              <MapIcon className="w-7 h-7 text-slate-500" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <h5 className="font-extrabold text-sm text-white truncate">
                                  {mapItem.title}
                                </h5>
                                <p className="text-[11px] text-slate-400 truncate mt-0.5 leading-snug">
                                  {mapItem.subtitle}
                                </p>
                              </div>
                              {isDeletable && (
                                <button
                                  type="button"
                                  aria-label={`Hapus Peta ${mapItem.title}`}
                                  title={`Hapus Peta "${mapItem.title}" dari Katalog`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(mapItem.id);
                                  }}
                                  className="shrink-0 p-1.5 rounded-lg bg-red-950/60 hover:bg-red-800/70 text-red-400 hover:text-red-200 border border-red-800/40 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="mt-2 space-y-1 text-[11px] font-mono text-slate-300">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">Skala:</span>
                                <span className="font-bold text-amber-300">{mapItem.scaleLabel}</span>
                                <span className="text-slate-500">| Selang:</span>
                                <span className="text-cyan-300">{mapItem.contourIntervalMeters}m</span>
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                Wilayah: {mapItem.areaRegion}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMapForDetail(mapItem);
                              setActiveTab('details');
                            }}
                            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <Info className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Detail</span>
                          </button>

                          {!mapItem.isOnlineTopo && !mapItem.isOfflineTilePack && onEditGeoreferenceMap && (
                            <button
                              type="button"
                              data-testid={`edit-georef-map-${mapItem.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditGeoreferenceMap(mapItem);
                              }}
                              title="Edit Georeference / Re-Rectify peta ini di Studio Georeferensi (memuat ulang gambar asli & titik GCP tersimpan)"
                              className="hidden lg:flex px-2.5 py-1.5 rounded bg-violet-950/90 hover:bg-violet-700 border border-violet-500/50 text-violet-200 hover:text-white text-xs font-bold items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5 text-violet-300" />
                              <span>Edit / Re-Rectify</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {mapItem.pdfSrc && (
                            <a
                              href={mapItem.pdfSrc}
                              download
                              onClick={(e) => e.stopPropagation()}
                              title="Unduh File Asli GeoPDF"
                              className="shrink-0 p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {isDeletable && (
                            isConfirmingCardDelete ? (
                              <div
                                className="flex items-center gap-1 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[11px] font-bold text-rose-300">Hapus?</span>
                                <button
                                  type="button"
                                  data-testid={`confirm-delete-map-${mapItem.id}`}
                                  onClick={(e) => handleDeleteMap(e, mapItem)}
                                  className="shrink-0 px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  Ya
                                </button>
                                <button
                                  type="button"
                                  data-testid={`cancel-delete-map-${mapItem.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(null);
                                  }}
                                  className="shrink-0 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                data-testid={`delete-map-${mapItem.id}`}
                                aria-label={`Hapus Peta ${mapItem.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDeleteMapId(mapItem.id);
                                }}
                                title={`Hapus Peta "${mapItem.title}" dari Katalog`}
                                className="shrink-0 p-1.5 rounded bg-red-950/60 hover:bg-red-800/70 text-red-400 hover:text-red-200 border border-red-800/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}

                          {isActive ? (
                            <div className="flex items-center gap-1.5">
                              <div className="px-3 py-1.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 font-bold text-xs flex items-center gap-1">
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>
                                  {mapItem.isOnlineTopo ? 'Basemap Aktif' : 'Overlay Aktif'}
                                </span>
                              </div>
                              {(onSelectOnlineMap || onSelectRasterMap) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (mapItem.isOnlineTopo) {
                                      onSelectOnlineMap?.(null);
                                    } else {
                                      onSelectRasterMap?.(null);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-rose-900/80 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 font-bold text-xs transition-colors"
                                >
                                  Matikan
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelect(mapItem);
                              }}
                              className="px-3.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 active:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-600/30 transition-all hover:scale-102"
                            >
                              <span>
                                {mapItem.isOnlineTopo
                                  ? 'Jadikan Basemap Online'
                                  : 'Jadikan Overlay Raster'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: DETAIL GEOREFERENSI PETA */}
          {activeTab === 'details' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-extrabold text-base text-white">{detailMap.title}</h4>
                    <p className="text-xs text-slate-400">{detailMap.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDeletableCatalogMap(detailMap) && (
                      <button
                        type="button"
                        data-testid="detail-map-delete-btn"
                        aria-label={`Hapus Peta ${detailMap.title}`}
                        onClick={(e) => {
                          handleDeleteMap(e, detailMap);
                          setActiveTab('catalog');
                        }}
                        title={`Hapus Peta "${detailMap.title}" dari Katalog`}
                        className="px-3 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-800 border border-red-700/60 text-red-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Peta</span>
                      </button>
                    )}
                    {!detailMap.isOnlineTopo && onEditGeoreferenceMap && (
                      <button
                        type="button"
                        data-testid="detail-map-edit-georef-btn"
                        onClick={() => onEditGeoreferenceMap(detailMap)}
                        className="hidden lg:flex px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs items-center gap-1.5 transition-all shadow-md shadow-violet-900/30 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>Edit / Re-Rectify</span>
                      </button>
                    )}
                    {detailMap.id !== activeMapId && (
                      <button
                        onClick={() => handleSelect(detailMap)}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-600/20"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Gunakan Peta Ini Sekarang</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Coordinate Grid Table */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="font-bold text-amber-300">Batas Kiri-Atas (Upper-Left):</div>
                    <div className="text-slate-200">
                      UTM 49S: <span className="font-bold">{Math.round(detailMap.calibration.upperLeftX)} mE</span>,{' '}
                      <span className="font-bold">{Math.round(detailMap.calibration.upperLeftY)} mN</span>
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Geografis: {detailMap.calibration.northLatitude}, {detailMap.calibration.westLongitude}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="font-bold text-amber-300">Batas Kanan-Bawah (Lower-Right):</div>
                    <div className="text-slate-200">
                      UTM 49S: <span className="font-bold">{Math.round(detailMap.calibration.lowerRightX)} mE</span>,{' '}
                      <span className="font-bold">{Math.round(detailMap.calibration.lowerRightY)} mN</span>
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      Geografis: {detailMap.calibration.southLatitude}, {detailMap.calibration.eastLongitude}
                    </div>
                  </div>
                </div>

                {/* Parameters Table */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono pt-1">
                  <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Sistem Proyeksi</div>
                    <div className="font-bold text-slate-200">{detailMap.calibration.projDesc}</div>
                  </div>
                  <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                    <div className="text-slate-400 text-[10px]">EPSG Geodesi</div>
                    <div className="font-bold text-emerald-400">{detailMap.calibration.epsgCode}</div>
                  </div>
                  <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Skala Romer</div>
                    <div className="font-bold text-amber-300">{detailMap.calibration.pixelsPerKm.toFixed(1)} px / 1km</div>
                  </div>
                  <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                    <div className="text-slate-400 text-[10px]">Deklinasi Magnetik</div>
                    <div className="font-bold text-cyan-300">{detailMap.declinationText}</div>
                  </div>
                </div>
              </div>

              {/* Waypoints of this map */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-amber-400" />
                    Titik Landmark & Waypoint Peta ({detailMap.landmarks.length} Lokasi):
                  </span>
                  <span className="text-slate-400">Koordinat UTM Zone 49S</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
                  {detailMap.landmarks.map((wp) => (
                    <div
                      key={wp.id}
                      className="p-2 rounded bg-slate-900 border border-slate-800 text-[11px] space-y-0.5"
                    >
                      <div className="font-bold text-amber-300 truncate">{wp.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {wp.utmEasting} mE, {wp.utmNorthing} mN
                      </div>
                      {wp.elevationMeters && (
                        <div className="text-[10px] text-emerald-400 font-mono">
                          Elevasi: {wp.elevationMeters} mdpl
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ADD PETA ONLINE OPENTOPOMAP (SAAT ONLINE) */}
          {activeTab === 'online_topo' && (
            <div className="space-y-5">
              {/* Online Status Banner */}
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  isOnline
                    ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                    : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {isOnline ? (
                    <Wifi className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <WifiOff className="w-5 h-5 text-amber-400 shrink-0" />
                  )}
                  <div>
                    <div className="font-bold text-sm flex items-center gap-2">
                      <span>
                        {isOnline
                          ? 'Koneksi Online Aktif — Server Tile OpenTopoMap Siap'
                          : 'Perangkat Sedang Offline — Gunakan Peta Lokal atau Aktifkan Internet'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300/90 mt-0.5">
                      Tambahkan lembar peta topografi online <strong>OpenTopoMap (1:25.000)</strong>{' '}
                      lengkap dengan garis kontur, elevasi, dan kalibrasi otomatis Grid UTM / Karvak
                      serta Protractor Romer.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const liveBuiltIn =
                      allMaps.find((m) => m.id === 'opentopomap-online-live') ||
                      BUILTIN_MAPS.find((m) => m.id === 'opentopomap-online-live') ||
                      createGlobalOnlineBasemapItem('opentopomap');
                    if (liveBuiltIn) {
                      onSelectMap(liveBuiltIn);
                      onClose();
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shrink-0 flex items-center gap-1.5 shadow-md"
                >
                  <Globe className="w-4 h-4" />
                  <span>Buka Live OpenTopoMap Sekarang</span>
                </button>
              </div>

              {/* Regional Presets */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-emerald-400" />
                  <span>Pilih Cepat Wilayah Pegunungan (Preset OpenTopoMap 1:25.000)</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {OPENTOPO_REGIONAL_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      className="bg-slate-950/90 border border-slate-800 hover:border-emerald-500/50 rounded-xl p-3 flex flex-col justify-between gap-2.5 transition-all"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-100 text-xs">{preset.title}</span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[9px] font-bold shrink-0">
                            1:25.000 LIVE
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{preset.areaRegion}</p>
                        <div className="text-[10px] font-mono text-sky-300 mt-1">
                          Pusat: {preset.centerLat.toFixed(4)}°, {preset.centerLon.toFixed(4)}° •
                          Cakupan: {preset.widthMeters / 1000}×{preset.heightMeters / 1000} km
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          const newItem = buildOpenTopoCatalogItem(preset);
                          saveCustomMap(newItem);
                          setCustomMaps(getStoredCustomMaps());
                          onSelectMap(newItem);
                          onClose();
                        }}
                        className="w-full py-1.5 px-3 rounded-lg bg-emerald-600/25 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add & Buka Peta Online Ini</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Coordinate OpenTopoMap Generator */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="font-bold text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Add Peta Online OpenTopoMap pada Koordinat Kustom</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Judul Lembar Peta Online:</label>
                    <input
                      type="text"
                      value={onlineTitle}
                      onChange={(e) => setOnlineTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Nama Wilayah / Gunung:</label>
                    <input
                      type="text"
                      value={onlineRegion}
                      onChange={(e) => setOnlineRegion(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">
                      Lintang Pusat (Latitude °DD):
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={onlineLat}
                      onChange={(e) => setOnlineLat(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-emerald-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">
                      Bujur Pusat (Longitude °DD):
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={onlineLon}
                      onChange={(e) => setOnlineLon(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-emerald-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Lebar Lembar Barat–Timur (km):</label>
                    <input
                      type="number"
                      min="2"
                      max="30"
                      value={onlineWidthKm}
                      onChange={(e) => setOnlineWidthKm(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">
                      Tinggi Lembar Utara–Selatan (km):
                    </label>
                    <input
                      type="number"
                      min="2"
                      max="30"
                      value={onlineHeightKm}
                      onChange={(e) => setOnlineHeightKm(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => {
                      const lat = parseFloat(onlineLat);
                      const lon = parseFloat(onlineLon);
                      if (isNaN(lat) || isNaN(lon)) return;
                      const wM = Math.max(2000, Math.min(30000, (parseFloat(onlineWidthKm) || 8) * 1000));
                      const hM = Math.max(2000, Math.min(30000, (parseFloat(onlineHeightKm) || 12) * 1000));
                      const customItem = buildOpenTopoCatalogItem({
                        id: `custom-topo-${Date.now()}`,
                        title: onlineTitle.trim() || 'OpenTopoMap Kustom',
                        subtitle: 'Peta Topografi Online OpenTopoMap 1:25.000 (Terkalibrasi UTM)',
                        areaRegion: onlineRegion.trim() || 'Wilayah Operasi Kustom',
                        centerLat: lat,
                        centerLon: lon,
                        widthMeters: wM,
                        heightMeters: hM,
                      });
                      saveCustomMap(customItem);
                      setCustomMaps(getStoredCustomMaps());
                      onSelectMap(customItem);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md"
                  >
                    <Globe className="w-4 h-4" />
                    <span>Buat & Buka Peta Online OpenTopoMap</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: DESKTOP-ONLY EXPORT ONLINE MAP TO KMZ (BBOX & TACTICAL FOOTPRINT STUDIO) */}
          {!Capacitor.isNativePlatform() && activeTab === 'export_kmz' && (
            <div
              data-testid="desktop-only-kmz-export-panel"
              className="hidden md:block space-y-5"
            >
              {/* Header Banner: Scaleless Digital KMZ GroundOverlay (No Physical Paper Sizes) */}
              <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/40 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shrink-0">
                    <FileArchive className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-slate-300 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-emerald-300 text-sm">
                        Ekspor Peta Online ke KMZ GroundOverlay (Khusus Desktop)
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-mono text-[10px] font-bold">
                        FORMAT DIGITAL SCALELESS (TANPA UKURAN KERTAS)
                      </span>
                    </div>
                    <p className="text-slate-400 leading-relaxed">
                      Pilih sumber peta online (<strong className="text-white">Active Map</strong>,{' '}
                      <strong className="text-white">OpenTopoMap</strong>, atau{' '}
                      <strong className="text-white">Esri Imagery</strong>), tentukan area melalui{' '}
                      <strong className="text-emerald-300">Gambar BBox Manual</strong> atau{' '}
                      <strong className="text-amber-300">Fixed Tactical Footprint (Center 5×5 km Grid)</strong>, lalu kemas menjadi arsip{' '}
                      <code className="text-emerald-300">.kmz</code> berisi citra gabungan dan{' '}
                      <code className="text-emerald-300">doc.kml</code> (<code className="text-cyan-300">&lt;GroundOverlay&gt;</code>).
                    </p>
                  </div>
                </div>
              </div>

              {/* Desktop PC Heavy RAM Safeguard Banner (> 200 tiles, e.g. large BBox at Z16) */}
              {kmzResolutionStatus.isHeavyOnPcRam && kmzResolutionStatus.pcRamWarningMessage && (
                <div
                  data-testid="kmz-pc-heavy-ram-warning"
                  role="alert"
                  className="p-3.5 rounded-xl bg-amber-950/90 border-2 border-amber-500 text-amber-100 text-xs font-bold flex items-start gap-2.5 shadow-lg"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div>{kmzResolutionStatus.pcRamWarningMessage}</div>
                  </div>
                </div>
              )}

              {/* RAM Safety Warning Banner if tile count exceeds hardcap */}
              {(kmzMemoryWarning || kmzTileSafety.blocked) && (
                <div
                  data-testid="catalog-kmz-memory-warning"
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-950/90 border-2 border-rose-500 text-rose-100 text-xs font-bold flex items-start gap-2.5 shadow-lg"
                >
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div>
                      {kmzMemoryWarning || kmzTileSafety.warningMessage}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* LEFT COLUMN (7 cols): Interactive BBox Map Preview Window & Footprint Controls */}
                <div className="lg:col-span-7 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <SquareDashedMousePointer className="w-4 h-4 text-emerald-400" />
                        <span>Jendela Pratinjau BBox Digital (Scaleless Preview)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Tarik kursor untuk menggambar BBox kustom atau klik tombol Footprint Taktis 5×5 km.
                      </p>
                    </div>

                    {/* Map Preview Mode Toggle: Gambar BBox vs Geser Peta + Zoom */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="kmz-preview-mode-draw-btn"
                        onClick={() => {
                          setKmzPreviewInteractionMode('draw_bbox');
                          setKmzFootprintPreset('manual_bbox');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                          kmzPreviewInteractionMode === 'draw_bbox'
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <SquareDashedMousePointer className="w-3.5 h-3.5" />
                        <span>Gambar BBox</span>
                      </button>
                      <button
                        type="button"
                        data-testid="kmz-preview-mode-pan-btn"
                        onClick={() => setKmzPreviewInteractionMode('pan_map')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                          kmzPreviewInteractionMode === 'pan_map'
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <Hand className="w-3.5 h-3.5" />
                        <span>Geser Peta</span>
                      </button>
                      <button
                        type="button"
                        data-testid="kmz-preview-zoom-in-btn"
                        onClick={() => handleZoomKmzPreview(1)}
                        title="Perbesar Pratinjau"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid="kmz-preview-zoom-out-btn"
                        onClick={() => handleZoomKmzPreview(-1)}
                        title="Perkecil Pratinjau"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Tactical Footprint Quick Buttons (No Paper Sizes — Pure Digital Grid Footprints) */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[11px] font-semibold text-slate-400">
                      Footprint Taktis:
                    </span>
                    <button
                      type="button"
                      data-testid="kmz-footprint-5x5km-btn"
                      onClick={() => handleSelectKmzFootprintPreset('center_5x5_km')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        kmzFootprintPreset === 'center_5x5_km'
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-sm'
                          : 'bg-slate-900 text-amber-300 border-amber-500/40 hover:bg-slate-800'
                      }`}
                    >
                      Center 5x5 km Grid
                    </button>
                    <button
                      type="button"
                      data-testid="kmz-footprint-2x2km-btn"
                      onClick={() => handleSelectKmzFootprintPreset('center_2x2_km')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        kmzFootprintPreset === 'center_2x2_km'
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-sm'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      Center 2x2 km Grid
                    </button>
                    <button
                      type="button"
                      data-testid="kmz-footprint-10x10km-btn"
                      onClick={() => handleSelectKmzFootprintPreset('center_10x10_km')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        kmzFootprintPreset === 'center_10x10_km'
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-sm'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      Center 10x10 km Grid
                    </button>
                    <button
                      type="button"
                      data-testid="kmz-footprint-manual-btn"
                      onClick={() => handleSelectKmzFootprintPreset('manual_bbox')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        kmzFootprintPreset === 'manual_bbox'
                          ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      Manual Draw BBox
                    </button>
                  </div>

                  {/* Dual-Layer Map Preview Canvas */}
                  <div
                    data-testid="kmz-bbox-preview-container"
                    className="relative w-full h-[260px] rounded-xl border border-slate-700 overflow-hidden bg-slate-950 shadow-inner select-none"
                  >
                    <canvas
                      ref={kmzPreviewMapCanvasRef}
                      width={KMZ_PREVIEW_WIDTH}
                      height={KMZ_PREVIEW_HEIGHT}
                      className="absolute inset-0 w-full h-full z-10 block pointer-events-none"
                    />
                    <canvas
                      ref={kmzPreviewBBoxCanvasRef}
                      data-testid="kmz-bbox-preview-canvas"
                      width={KMZ_PREVIEW_WIDTH}
                      height={KMZ_PREVIEW_HEIGHT}
                      onMouseDown={handleKmzPreviewMouseDown}
                      onMouseMove={handleKmzPreviewMouseMove}
                      onMouseUp={handleKmzPreviewMouseUp}
                      onMouseLeave={handleKmzPreviewMouseUp}
                      className={`absolute inset-0 w-full h-full z-20 block ${
                        kmzPreviewInteractionMode === 'pan_map'
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-crosshair'
                      }`}
                    />
                    <div className="absolute bottom-2 left-2.5 right-2.5 z-30 pointer-events-none flex items-center justify-between text-[10px] font-mono bg-slate-950/85 border border-slate-800 px-2.5 py-1 rounded-lg text-slate-300">
                      <span>
                        Sumber: <strong className="text-emerald-300">{resolvedKmzMapSource.displayLabel}</strong>
                      </span>
                      <span>
                        Cakupan: <strong className="text-amber-300">{kmzBBoxDimensions.widthKm} × {kmzBBoxDimensions.heightKm} km</strong> ({kmzBBoxDimensions.areaSqKm} km²)
                      </span>
                    </div>

                    {/* Requirement 3: Semi-Transparent Loading Overlay & Progress Bar over the Map Preview Box */}
                    {isExporting && (
                      <div
                        data-testid="kmz-preview-progress-overlay"
                        className="absolute inset-0 z-40 bg-black/60 flex flex-col items-center justify-center p-6 text-center select-none"
                      >
                        <div className="w-full max-w-xs bg-slate-900/95 border border-emerald-500/50 rounded-2xl p-4 shadow-2xl space-y-3">
                          <div className="flex items-center justify-center gap-2 text-emerald-300 font-extrabold text-xs">
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                            <span data-testid="kmz-preview-progress-text">
                              {exportProgress || 'Downloading Tiles: 0/0'}
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                            <div
                              data-testid="kmz-preview-progress-bar"
                              style={{ width: `${exportProgressPercent}%` }}
                              className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-150"
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>Canvas Stitching &amp; JSZip</span>
                            <span className="text-emerald-300 font-bold">
                              {exportProgressPercent}%
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live LatLonBox Coordinates Readout (North, South, East, West) */}
                  <div
                    data-testid="kmz-latlonbox-readout"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono bg-slate-900/90 border border-slate-800 rounded-xl p-2.5"
                  >
                    <div>
                      <span className="text-slate-400 block text-[10px]">NORTH (Utara)</span>
                      <span className="text-emerald-300 font-bold" data-testid="kmz-bound-north">
                        {kmzBBox.northLat.toFixed(5)}°
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">SOUTH (Selatan)</span>
                      <span className="text-emerald-300 font-bold" data-testid="kmz-bound-south">
                        {kmzBBox.southLat.toFixed(5)}°
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">EAST (Timur)</span>
                      <span className="text-cyan-300 font-bold" data-testid="kmz-bound-east">
                        {kmzBBox.eastLon.toFixed(5)}°
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">WEST (Barat)</span>
                      <span className="text-cyan-300 font-bold" data-testid="kmz-bound-west">
                        {kmzBBox.westLon.toFixed(5)}°
                      </span>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN (5 cols): Map Source Selector, Footprint Dropdown, Zoom & KMZ Packaging Button */}
                <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-4">
                  <div className="space-y-3.5 text-xs">
                    <div>
                      <label className="block text-slate-300 font-bold mb-1">
                        Nama Dokumen GroundOverlay (.kmz):
                      </label>
                      <input
                        type="text"
                        data-testid="kmz-export-name-input"
                        value={kmzExportName}
                        onChange={(e) => setKmzExportName(e.target.value)}
                        placeholder="Contoh: Peta Taktis Sektor Claket"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-semibold"
                      />
                    </div>

                    {/* Requirement 2: MAP SOURCE SELECTOR DROPDOWN */}
                    <div>
                      <label
                        htmlFor="kmz-export-map-source-select"
                        className="block text-slate-300 font-bold mb-1"
                      >
                        Pilih Sumber Peta (Map Source Selector):
                      </label>
                      <select
                        id="kmz-export-map-source-select"
                        data-testid="kmz-export-map-source-select"
                        value={kmzMapSourceOption}
                        onChange={(e) =>
                          setKmzMapSourceOption(e.target.value as KmzMapSourceOption)
                        }
                        className="w-full bg-slate-900 border border-emerald-500/50 rounded-xl px-3 py-2 text-emerald-300 font-bold cursor-pointer"
                      >
                        <option value="active_map">Active Map</option>
                        <option value="opentopomap">OpenTopoMap</option>
                        <option value="esri_world_imagery">Esri Imagery</option>
                        <option value="terrain_hillshade">Terrain Hillshade</option>
                        <option value="rbi_big">RBI Indonesia (BIG)</option>
                      </select>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Sumber tile aktif: <strong className="text-slate-200">{resolvedKmzMapSource.displayLabel}</strong>
                      </p>
                    </div>

                    {/* Requirement 1: BBox Mode / Fixed Tactical Footprint Dropdown */}
                    <div>
                      <label
                        htmlFor="kmz-footprint-preset-select"
                        className="block text-slate-300 font-bold mb-1"
                      >
                        Mode Area BBox / Footprint Taktis:
                      </label>
                      <select
                        id="kmz-footprint-preset-select"
                        data-testid="kmz-footprint-preset-select"
                        value={kmzFootprintPreset}
                        onChange={(e) =>
                          handleSelectKmzFootprintPreset(e.target.value as KmzFootprintPreset)
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-amber-300 font-bold cursor-pointer"
                      >
                        <option value="center_5x5_km">Center 5x5 km Grid (Footprint Taktis)</option>
                        <option value="center_2x2_km">Center 2x2 km Grid (Footprint Taktis)</option>
                        <option value="center_10x10_km">Center 10x10 km Grid (Footprint Taktis)</option>
                        <option value="manual_bbox">Manually Draw BBox (Gambar Manual)</option>
                      </select>
                    </div>

                    {/* Requirement 1 & 2: Map Resolution / Zoom Level Selector (Strictly Z13–Z16) & Dynamic Tile Calculation */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="kmz-export-zoom-select"
                          className="text-slate-300 font-bold"
                        >
                          Resolusi Zoom Tile KMZ (Z13 – Z16):
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span
                            data-testid="kmz-dynamic-tile-count-label"
                            className={`px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-extrabold ${
                              kmzResolutionStatus.isHeavyOnPcRam
                                ? 'bg-amber-500/25 text-amber-200 border border-amber-400/60'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {kmzResolutionStatus.dynamicTileLabel}
                          </span>
                          <span
                            data-testid="kmz-tile-count-badge"
                            className="px-2 py-0.5 rounded font-mono text-[10px] font-semibold bg-slate-900 text-slate-400 border border-slate-700"
                          >
                            {kmzTileSafety.grid.cols}×{kmzTileSafety.grid.rows} XYZ
                          </span>
                        </div>
                      </div>

                      {/* Radio Buttons for Z13, Z14, Z15, Z16 */}
                      <div
                        role="radiogroup"
                        aria-label="Pilih Resolusi Zoom KMZ Z13 sampai Z16"
                        data-testid="kmz-export-zoom-radiogroup"
                        className="grid grid-cols-4 gap-1.5"
                      >
                        {ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS.map((zVal) => {
                          const isSelected = kmzResolutionStatus.zoom === zVal;
                          return (
                            <label
                              key={zVal}
                              data-testid={`kmz-zoom-radio-label-${zVal}`}
                              className={`relative flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border text-xs font-extrabold font-mono cursor-pointer transition-all ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                              }`}
                            >
                              <input
                                type="radio"
                                name="kmz-export-zoom-radio"
                                data-testid={`kmz-zoom-radio-${zVal}`}
                                value={zVal}
                                checked={isSelected}
                                onChange={() => {
                                  setKmzExportZoom(zVal);
                                  setKmzMemoryWarning(null);
                                }}
                                className="w-3 h-3 accent-emerald-400 cursor-pointer"
                              />
                              <span>Z{zVal}</span>
                            </label>
                          );
                        })}
                      </div>

                      {/* Dropdown Menu strictly between Z13 and Z16 */}
                      <select
                        id="kmz-export-zoom-select"
                        data-testid="kmz-export-zoom-select"
                        value={kmzResolutionStatus.zoom}
                        onChange={(e) => {
                          setKmzExportZoom(clampDesktopKmzZoom(Number(e.target.value)));
                          setKmzMemoryWarning(null);
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono cursor-pointer"
                      >
                        <option value={13}>Z13 — Ikhtisar Menengah (~19m/px)</option>
                        <option value={14}>Z14 — Taktis Standar 1:25.000 (~9.5m/px)</option>
                        <option value={15}>Z15 — Detail Kontur Tinggi (~4.7m/px)</option>
                        <option value={16}>Z16 — Detail Presisi Maksimal (~2.4m/px)</option>
                      </select>
                    </div>

                    {/* KMZ GroundOverlay & Garmin 1024x1024 JPEG Grid Packaging Spec Summary */}
                    <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1 text-[11px] text-slate-300">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Struktur Paket JSZip:</span>
                        <code className="text-emerald-300 font-bold">doc.kml + files/tile_r*c*.jpg</code>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Ukuran Kanvas XYZ (Z{kmzResolutionStatus.zoom}):</span>
                        <span className="font-mono text-white">
                          {kmzTileSafety.grid.canvasWidthPx} × {kmzTileSafety.grid.canvasHeightPx} px ({kmzTileSafety.grid.cols}×{kmzTileSafety.grid.rows} tile)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Koreksi De-Mercator (EPSG:4326):</span>
                        <span
                          data-testid="kmz-demercator-dimensions-readout"
                          className="font-mono text-emerald-300 font-bold"
                        >
                          {kmzTileSafety.grid.deMercatorSpec.finalWidthPx} × {kmzTileSafety.grid.deMercatorSpec.finalHeightPx} px (AR {kmzTileSafety.grid.deMercatorSpec.geoAspectRatio.toFixed(3)})
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Grid Garmin Custom Maps:</span>
                        <span
                          data-testid="kmz-garmin-grid-readout"
                          className="font-mono text-amber-300 font-bold"
                        >
                          {kmzTileSafety.grid.garminGrid.cols}×{kmzTileSafety.grid.garminGrid.rows} Grid ({kmzTileSafety.grid.garminGrid.totalSlices} JPEG ≤1024×1024)
                        </span>
                      </div>
                      <div className="pt-1.5 mt-1 border-t border-slate-800 space-y-1" data-testid="kmz-multilayer-gis-summary">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">1. Multi-Layer Raster (Z-Index):</span>
                          <span
                            data-testid="kmz-active-raster-layers-readout"
                            className="font-mono text-cyan-300 font-bold text-right truncate max-w-[230px]"
                            title={activeKmzRasterLayers
                              .map((l) => `[Z${l.zIndex}] ${l.title} (${Math.round(l.opacity * 100)}%)`)
                              .join(' + ')}
                          >
                            {activeKmzRasterLayers.length} Layer ({activeKmzRasterLayers.map((l) => `Z${l.zIndex}`).join(' → ')})
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">2. Vektor KML Native (BBox):</span>
                          <span
                            data-testid="kmz-intersecting-vectors-readout"
                            className="font-mono text-emerald-300 font-bold"
                          >
                            {intersectingKmzVectors.points.length} Point • {intersectingKmzVectors.lines.length} Line • {intersectingKmzVectors.polygons.length} Poly
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">3. Urutan doc.kml Garmin:</span>
                          <span
                            data-testid="kmz-unified-order-readout"
                            className="font-mono text-amber-200 font-semibold"
                          >
                            &lt;GroundOverlay&gt; → &lt;Placemark&gt;
                          </span>
                        </div>
                      </div>
                    </div>

                    {kmzExportProgressText && (
                      <div
                        data-testid="kmz-export-progress-banner"
                        className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold"
                      >
                        {kmzExportProgressText}
                      </div>
                    )}
                  </div>

                  {/* Requirement 2 & 3: Execute KMZ GroundOverlay Packaging Button with Disable & Spinner */}
                  <div className="space-y-2 pt-2">
                    <label
                      data-testid="catalog-kmz-auto-save-label"
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 cursor-pointer hover:bg-emerald-950/90 transition-colors"
                    >
                      <input
                        type="checkbox"
                        data-testid="catalog-kmz-auto-save-checkbox"
                        checked={autoSaveToCatalog}
                        onChange={(e) => setAutoSaveToCatalog(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                      />
                      <span className="text-[11.5px] font-bold text-emerald-200 leading-snug">
                        Simpan otomatis ke Manajemen &amp; Katalog Peta (Offline)
                      </span>
                    </label>

                    <button
                      type="button"
                      data-testid="execute-catalog-kmz-export-btn"
                      disabled={isExporting}
                      onClick={handleExecuteKmzGroundOverlayExport}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
                    >
                      {isExporting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Mengekspor KMZ...</span>
                        </>
                      ) : (
                        <>
                          <FileArchive className="w-4 h-4" />
                          <span>Ekspor &amp; Unduh KMZ GroundOverlay (.kmz)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <span>Peta aktif: <strong className="text-amber-300">{activeMap.title}</strong></span>
          <span className="font-mono text-[11px]">Protraktor & Romer 1:25.000 Otomatis Dikalibrasikan</span>
        </div>
      </div>

      {/* Strict Warning Modal: Georeference Data Not Found & Direct Forward to Georeferencing Studio */}
      {uncalibratedWarningData && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Georeference data not found in this file"
          data-testid="uncalibrated-raster-warning-modal"
          className="fixed inset-0 z-[1150] bg-black/60 flex items-center justify-center p-4 select-none animate-in fade-in duration-150"
        >
          <div className="bg-slate-900 border-2 border-amber-500 rounded-2xl max-w-lg w-full p-5 shadow-2xl flex flex-col gap-4 text-slate-100">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-500/50 text-amber-400 shrink-0">
                <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div className="flex-1">
                <h4 className="font-extrabold text-base text-amber-300 tracking-tight">
                  Georeference data not found in this file.
                </h4>
                <p className="text-xs text-amber-200/90 font-medium mt-0.5">
                  Data georeferensi tidak ditemukan pada file ini
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs space-y-2">
              <div className="flex items-center gap-2 text-slate-300">
                <span className="text-slate-400 font-mono text-[11px]">Nama Berkas:</span>
                <span className="font-bold text-white truncate max-w-[280px]">
                  {uncalibratedWarningData.fileName}
                </span>
              </div>
              <p className="text-slate-300 leading-relaxed text-[11.5px]">
                Berkas raster ini tidak memiliki metadata georeferensi atau batas koordinat spasial (GeoPDF / GeoTIFF tags / World File). Peta tidak dapat dimuat langsung ke kanvas peta utama karena belum memiliki sistem koordinat yang valid.
              </p>
              <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Untuk menggunakan peta ini, buka file di <b>Studio Georeferensi</b> guna mengikat titik kontrol medan (GCP) dan menghasilkan matriks kalibrasi spasial.
                </span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="cancel-uncalibrated-warning-btn"
                onClick={handleAbortStagedUpload}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="forward-to-georeferencer-btn"
                onClick={() => {
                  const pending = uncalibratedWarningData;
                  setUncalibratedWarningData(null);
                  setUploadFile(null);
                  setUploadPreview(null);
                  onClose();
                  onOpenGeoreferencer?.(pending);
                }}
                className="hidden lg:flex w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-extrabold text-xs items-center justify-center gap-2 shadow-lg shadow-amber-500/30 transition-all cursor-pointer"
              >
                <Crosshair className="w-4 h-4 stroke-[2.5]" />
                <span>Buka di Studio Georeferensi (Atur Titik GCP)</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
  );
};
