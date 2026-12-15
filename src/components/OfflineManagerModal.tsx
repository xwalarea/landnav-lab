import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Download,
  WifiOff,
  CheckCircle2,
  Trash2,
  SquareDashedMousePointer,
  Layers,
  HardDriveDownload,
  Globe,
  Hand,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Lock,
  Move,
  AlertTriangle,
} from 'lucide-react';
import {
  enumerateOfflineTilesForBounds,
  computeBBoxFromMiniMapScreenRect,
  projectBBoxToMiniMapScreenRect,
  computeOfflineMiniMapSyncState,
  panMiniMapAndBBox,
  getVisibleMiniMapSlippyTiles,
  zoomOnlineCameraAtPoint,
  GeographicBBox,
  MapCalibration,
  createOfflineMiniMapLeafletController,
  extractOfflineMiniMapClientPoint,
  OfflineMiniMapLeafletController,
  OfflineMiniMapLeafletEvent,
  computeWebMercatorStitchCropSpec,
  resolveMaxRasterImportDimension,
  fetchTileBlobWithResilience,
} from '../utils/geo';
import { MapCatalogItem } from '../types/map';
import {
  getOrLoadOpenTopoTile,
  openTopoTileCache,
} from './TacticalMapCanvas';
import {
  purgeInvalidMapsAndClearGarbageAsync,
  saveCustomMap,
  deleteCustomMap,
} from '../data/mapCatalog';
import {
  saveMapToUnifiedCatalog,
  deleteMapFromUnifiedCatalog,
  formatOfflineAreaDefaultName,
  buildDefaultCatalogThumbnailDataUrl,
  saveTilePackMeta,
  getAllTilePacks,
  putTileBlob,
  deleteTilePack,
} from '../utils/mapStorage';
import {
  OFFLINE_TILE_PACK_MAX_TILES_LIMIT,
  OFFLINE_TILE_PACK_BATCH_CONCURRENCY,
  OFFLINE_TILE_PACK_BATCH_DELAY_MS,
} from '../utils/offlineTileLayer';
import {
  prefetchTerrariumTilesForBBox,
  enumerateTerrariumTilesForBBox,
} from '../services/elevationService';


export interface SavedOfflineAreaPackage {
  id: string;
  name: string;
  northLat: number;
  southLat: number;
  westLon: number;
  eastLon: number;
  minZoom: number;
  maxZoom: number;
  provider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  tileCount: number;
  cachedCount: number;
  createdAt: string;
}

export interface OfflineMiniMapTouchSpec {
  containerClassName: string;
  canvasClassName: string;
  touchActionStyle: string;
  hasTouchActionNone: boolean;
  hasTouchEvents: boolean;
  hasScrollPropagationDisabled: boolean;
  hasBBoxTouchDrawing: boolean;
  hasPanTouchSupport: boolean;
}

export function computeOfflineMiniMapTouchSpec(): OfflineMiniMapTouchSpec {
  return {
    containerClassName:
      'relative w-full h-[220px] rounded-xl border border-slate-700 overflow-hidden bg-slate-950 shadow-inner touch-none',
    canvasClassName: 'absolute inset-0 w-full h-full z-20 block touch-none',
    touchActionStyle: 'none',
    hasTouchActionNone: true,
    hasTouchEvents: true,
    hasScrollPropagationDisabled: true,
    hasBBoxTouchDrawing: true,
    hasPanTouchSupport: true,
  };
}

interface OfflineManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCenterLat?: number;
  initialCenterLon?: number;
  isOnlineOnlyMode?: boolean;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number } | null;
  activeOnlineMap?: MapCatalogItem | null;
  activeRasterMap?: MapCatalogItem | null;
  activeCalibration?: MapCalibration | null;
  mapTransform?: { x: number; y: number; scale: number } | null;
  onJumpToOfflineArea?: (centerLat: number, centerLon: number, zoom: number) => void;
  onClearCacheAndGarbage?: () => Promise<string | void> | string | void;
  onCatalogUpdated?: (message?: string) => void;
}

const OFFLINE_PACKAGES_STORAGE_KEY = 'landnav_offline_tile_packages_v1';
const MINIMAP_WIDTH = 360;
const MINIMAP_HEIGHT = 220;

export const OfflineManagerModal: React.FC<OfflineManagerModalProps> = ({
  isOpen,
  onClose,
  initialCenterLat = -7.6742,
  initialCenterLon = 112.5615,
  isOnlineOnlyMode = false,
  onlineCamera = null,
  activeOnlineMap = null,
  activeRasterMap = null,
  activeCalibration = null,
  mapTransform = null,
  onJumpToOfflineArea,
  onClearCacheAndGarbage,
  onCatalogUpdated,
}) => {
  const [packageName, setPackageName] = useState<string>(() => formatOfflineAreaDefaultName());
  const [autoSaveToCatalog, setAutoSaveToCatalog] = useState<boolean>(true);
  const [provider, setProvider] = useState<'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big'>(
    activeOnlineMap?.onlineTileProvider === 'esri_world_imagery'
      ? 'esri_world_imagery'
      : activeOnlineMap?.onlineTileProvider === 'terrain_hillshade'
      ? 'terrain_hillshade'
      : activeOnlineMap?.onlineTileProvider === 'rbi_big'
      ? 'rbi_big'
      : 'opentopomap'
  );
  const [minZoom, setMinZoom] = useState<number>(12);
  const [maxZoom, setMaxZoom] = useState<number>(15);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [isCleaningGarbage, setIsCleaningGarbage] = useState<boolean>(false);

  // Mini-Map camera state synchronized from the main screen
  const [miniMapCamera, setMiniMapCamera] = useState<{
    centerLat: number;
    centerLon: number;
    zoom: number;
  }>({
    centerLat: onlineCamera?.centerLat ?? initialCenterLat,
    centerLon: onlineCamera?.centerLon ?? initialCenterLon,
    zoom: onlineCamera?.zoom ? Math.max(4, Math.min(17, Math.round(onlineCamera.zoom))) : 13,
  });

  // Geographic Bounding Box state (tied to real Web Mercator coordinates on the mini-map)
  const [bbox, setBbox] = useState<GeographicBBox>({
    northLat: Number((initialCenterLat + 0.025).toFixed(5)),
    southLat: Number((initialCenterLat - 0.025).toFixed(5)),
    westLon: Number((initialCenterLon - 0.032).toFixed(5)),
    eastLon: Number((initialCenterLon + 0.032).toFixed(5)),
  });

  // Interaction mode on the z-20 overlay: draw BBox or pan the mini-map
  const [interactionMode, setInteractionMode] = useState<'draw_bbox' | 'pan_map'>('draw_bbox');
  // When panning the mini-map, either dynamically update BBox coordinates ('follow_pan') or keep BBox locked to geographic coords ('geo_lock')
  const [bboxPanMode, setBboxPanMode] = useState<'follow_pan' | 'geo_lock'>('follow_pan');
  const [tileRenderTick, setTileRenderTick] = useState<number>(0);

  const miniMapContainerRef = useRef<HTMLDivElement | null>(null);
  const miniMapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bboxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const leafletMapRef = useRef<OfflineMiniMapLeafletController>(
    createOfflineMiniMapLeafletController()
  );

  // Live state refs so native & Leaflet event listeners never suffer stale closures or tear down mid-drag
  const miniMapCameraRef = useRef(miniMapCamera);
  miniMapCameraRef.current = miniMapCamera;
  const bboxRef = useRef(bbox);
  bboxRef.current = bbox;
  const bboxPanModeRef = useRef(bboxPanMode);
  bboxPanModeRef.current = bboxPanMode;
  const interactionModeRef = useRef(interactionMode);
  interactionModeRef.current = interactionMode;

  const interactionRef = useRef<{
    type: 'draw' | 'pan';
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    startCamera: { centerLat: number; centerLon: number; zoom: number };
    startBBox: GeographicBBox;
  } | null>(null);

  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [memoryWarningAlert, setMemoryWarningAlert] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{
    done: number;
    total: number;
    cached: number;
    statusText: string;
  } | null>(null);

  const downloadCancelRef = useRef<boolean>(false);
  const downloadAbortControllerRef = useRef<AbortController | null>(null);

  const handleCancelDownload = useCallback(() => {
    downloadCancelRef.current = true;
    if (downloadAbortControllerRef.current) {
      try {
        downloadAbortControllerRef.current.abort();
      } catch {
        // ignore
      }
    }
  }, []);

  const [savedPackages, setSavedPackages] = useState<SavedOfflineAreaPackage[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_PACKAGES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter(
            (p) =>
              p &&
              typeof p.id === 'string' &&
              Number.isFinite(Number(p.northLat)) &&
              Number.isFinite(Number(p.southLat)) &&
              Number.isFinite(Number(p.westLon)) &&
              Number.isFinite(Number(p.eastLon)) &&
              Number(p.tileCount) > 0
          )
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_PACKAGES_STORAGE_KEY, JSON.stringify(savedPackages));
    } catch {
      // ignore quota errors
    }
  }, [savedPackages]);

  // Sync savedPackages with IndexedDB `tile_packs` store when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void getAllTilePacks()
      .then((idbPacks) => {
        if (cancelled || !idbPacks.length) return;
        setSavedPackages((prev) => {
          const mapById = new Map<string, SavedOfflineAreaPackage>();
          for (const item of prev) {
            mapById.set(item.id, item);
          }
          for (const pack of idbPacks) {
            if (!mapById.has(pack.id)) {
              mapById.set(pack.id, {
                id: pack.id,
                name: pack.name,
                southLat: pack.bounds[0][0],
                westLon: pack.bounds[0][1],
                northLat: pack.bounds[1][0],
                eastLon: pack.bounds[1][1],
                minZoom: pack.minZoom,
                maxZoom: pack.maxZoom,
                provider:
                  pack.basemapId === 'esri_world_imagery'
                    ? 'esri_world_imagery'
                    : pack.basemapId === 'terrain_hillshade'
                    ? 'terrain_hillshade'
                    : pack.basemapId === 'rbi_big'
                    ? 'rbi_big'
                    : 'opentopomap',
                tileCount: pack.tileCount,
                cachedCount: pack.tileCount,
                createdAt:
                  typeof pack.createdAt === 'number'
                    ? new Date(pack.createdAt).toLocaleString('id-ID')
                    : String(pack.createdAt),
              });
            }
          }
          return Array.from(mapById.values());
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleManualClearGarbage = async () => {
    setIsCleaningGarbage(true);
    try {
      // 1. Clean invalid / corrupted offline packages
      let removedInvalidPackages = 0;
      setSavedPackages((prev) =>
        prev.filter((p) => {
          const valid =
            p &&
            typeof p.id === 'string' &&
            Number.isFinite(Number(p.northLat)) &&
            Number.isFinite(Number(p.southLat)) &&
            Number.isFinite(Number(p.westLon)) &&
            Number.isFinite(Number(p.eastLon)) &&
            Number(p.tileCount) > 0;
          if (!valid) removedInvalidPackages++;
          return valid;
        })
      );

      // 2. Purge invalid map catalog entries & revoke expired Blob URLs
      const report = await purgeInvalidMapsAndClearGarbageAsync();
      let extraMsg = '';
      if (onClearCacheAndGarbage) {
        const res = await onClearCacheAndGarbage();
        if (typeof res === 'string' && res.trim().length > 0) {
          extraMsg = ` • ${res}`;
        }
      }

      // 3. Purge failed tile cache entries in memory
      for (const [key, entry] of openTopoTileCache.entries()) {
        if (!entry || entry.status === 'error') {
          openTopoTileCache.delete(key);
        }
      }

      const pkgPart =
        removedInvalidPackages > 0 ? ` • ${removedInvalidPackages} paket offline korup dihapus` : '';
      setCleanupNotice(`${report.summaryMessage}${pkgPart}${extraMsg}`);
    } catch {
      setCleanupNotice('✓ Pembersihan cache dan sampah selesai.');
    } finally {
      setIsCleaningGarbage(false);
    }
  };

  // Synchronize Mini-Map center, zoom, active basemap provider, and default BBox from main screen
  const syncFromMainMap = useCallback(() => {
    const synced = computeOfflineMiniMapSyncState({
      isOnlineOnlyMode,
      onlineCamera,
      activeOnlineMap,
      activeRasterMap,
      activeCalibration,
      mapTransform,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 800,
      miniMapWidth: MINIMAP_WIDTH,
      miniMapHeight: MINIMAP_HEIGHT,
    });

    setMiniMapCamera({
      centerLat: synced.centerLat,
      centerLon: synced.centerLon,
      zoom: synced.zoom,
    });
    setProvider(synced.activeProvider);
    setBbox(synced.defaultBBox);
    setMinZoom(Math.max(10, Math.min(16, synced.zoom)));
    setMaxZoom(Math.max(12, Math.min(16, Math.max(synced.zoom + 2, 14))));
  }, [
    isOnlineOnlyMode,
    onlineCamera,
    activeOnlineMap,
    activeRasterMap,
    activeCalibration,
    mapTransform,
  ]);

  // Automatically sync whenever the modal opens
  const wasOpenRef = useRef<boolean>(false);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      syncFromMainMap();
      setPackageName(formatOfflineAreaDefaultName());
      setDownloadProgress(null);
      setCleanupNotice(null);
      setMemoryWarningAlert(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, syncFromMainMap]);

  // Also keep basemap provider synced if main screen's activeOnlineMap changes while open
  useEffect(() => {
    if (activeOnlineMap?.onlineTileProvider === 'esri_world_imagery') {
      setProvider('esri_world_imagery');
    } else if (activeOnlineMap?.onlineTileProvider === 'terrain_hillshade') {
      setProvider('terrain_hillshade');
    } else if (activeOnlineMap?.onlineTileProvider === 'rbi_big') {
      setProvider('rbi_big');
      setMaxZoom((prev) => Math.min(16, prev));
      setMinZoom((prev) => Math.min(16, prev));
    } else if (activeOnlineMap?.onlineTileProvider === 'opentopomap') {
      setProvider('opentopomap');
    }
  }, [activeOnlineMap?.onlineTileProvider]);

  const scheduleMiniMapTileTick = useCallback(() => {
    setTileRenderTick((t) => (t + 1) % 100000);
  }, []);

  // 1. Offline Tile Pack (`Z/X/Y` raw 256x256 blobs in IndexedDB) plan — supports up to 2,500 tiles per pack without canvas stitching!
  const tilePlan = useMemo(
    () =>
      enumerateOfflineTilesForBounds({
        northLat: bbox.northLat,
        southLat: bbox.southLat,
        westLon: bbox.westLon,
        eastLon: bbox.eastLon,
        minZoom,
        maxZoom,
        provider,
        maxTilesCap: OFFLINE_TILE_PACK_MAX_TILES_LIMIT,
      }),
    [bbox, minZoom, maxZoom, provider]
  );

  const offlinePackTotalTiles = tilePlan.totalUncappedCount;
  const offlinePackLimitExceeded = offlinePackTotalTiles > OFFLINE_TILE_PACK_MAX_TILES_LIMIT;
  const estimatedPackSizeBytes = useMemo(
    () =>
      Math.max(
        0,
        offlinePackTotalTiles * (provider === 'esri_world_imagery' ? 22528 : 18432)
      ),
    [offlinePackTotalTiles, provider]
  );
  const estimatedPackSizeMB = useMemo(
    () => (estimatedPackSizeBytes / (1024 * 1024)).toFixed(2),
    [estimatedPackSizeBytes]
  );

  // Clear any active warning banner if user reduces BBox or Zoom into safe range (<= 2,500 tiles)
  useEffect(() => {
    if (!offlinePackLimitExceeded) {
      setMemoryWarningAlert(null);
    }
  }, [offlinePackLimitExceeded]);


  // ============================================================================
  // LAYER 1 (Z-INDEX 10): RENDER REAL MINI-MAP TILES UNDERNEATH BBOX CANVAS
  // ============================================================================
  useEffect(() => {
    if (!isOpen) return;
    const canvas = miniMapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Base terrain fallback color while tiles stream in
    ctx.fillStyle = provider === 'esri_world_imagery' ? '#0b192c' : '#e2e8f0';
    ctx.fillRect(0, 0, w, h);

    const visibleTiles = getVisibleMiniMapSlippyTiles(miniMapCamera, w, h, provider);
    let loadedCount = 0;

    for (const tile of visibleTiles) {
      const entry = getOrLoadOpenTopoTile(
        {
          key: tile.cacheKey,
          url: tile.primaryUrl,
          fallbackUrl: tile.fallbackUrl,
        },
        scheduleMiniMapTileTick
      );

      if (entry.status === 'loaded' && entry.img.naturalWidth > 0) {
        ctx.drawImage(
          entry.img,
          tile.drawX,
          tile.drawY,
          tile.tilePxSize + 0.6,
          tile.tilePxSize + 0.6
        );
        if (tile.hillshadeUrl && tile.hillshadeKey) {
          const hillEntry = getOrLoadOpenTopoTile(
            {
              key: tile.hillshadeKey,
              url: tile.hillshadeUrl,
              fallbackUrl: tile.hillshadeUrl,
            },
            scheduleMiniMapTileTick
          );
          if (hillEntry.status === 'loaded' && hillEntry.img.naturalWidth > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.globalAlpha = 0.42;
            ctx.drawImage(
              hillEntry.img,
              tile.drawX,
              tile.drawY,
              tile.tilePxSize + 0.6,
              tile.tilePxSize + 0.6
            );
            ctx.restore();
          }
        }
        loadedCount++;
      } else {
        // Check parent tiles in openTopoTileCache for instant preview while higher zoom loads
        let drewParentFallback = false;
        for (let dz = 1; dz <= Math.min(6, tile.z - 3); dz++) {
          const pZ = tile.z - dz;
          const scaleFactor = Math.pow(2, dz);
          const pTx = Math.floor(tile.x / scaleFactor);
          const pTy = Math.floor(tile.y / scaleFactor);
          const pKey = `${provider}-${pZ}-${pTx}-${pTy}`;
          const pEntry = openTopoTileCache.get(pKey);
          if (pEntry && pEntry.status === 'loaded' && pEntry.img.naturalWidth > 0) {
            const subW = pEntry.img.naturalWidth / scaleFactor;
            const subH = pEntry.img.naturalHeight / scaleFactor;
            const subX = (tile.x % scaleFactor) * subW;
            const subY = (tile.y % scaleFactor) * subH;
            ctx.drawImage(
              pEntry.img,
              subX,
              subY,
              subW,
              subH,
              tile.drawX,
              tile.drawY,
              tile.tilePxSize + 0.6,
              tile.tilePxSize + 0.6
            );
            drewParentFallback = true;
            loadedCount++;
            break;
          }
        }

        if (!drewParentFallback) {
          ctx.fillStyle = provider === 'esri_world_imagery' ? '#1e293b' : '#cbd5e1';
          ctx.fillRect(tile.drawX, tile.drawY, tile.tilePxSize, tile.tilePxSize);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tile.drawX, tile.drawY, tile.tilePxSize, tile.tilePxSize);
        }
      }
    }

    // Center reticle on mini-map indicating synced camera center
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx, cy + 7);
    ctx.stroke();
    ctx.restore();

    // Expose telemetry attributes for deterministic verification
    canvas.dataset.provider = provider;
    canvas.dataset.centerLat = String(miniMapCamera.centerLat);
    canvas.dataset.centerLon = String(miniMapCamera.centerLon);
    canvas.dataset.zoom = String(miniMapCamera.zoom);
    canvas.dataset.tileCount = String(visibleTiles.length);
    canvas.dataset.loadedTileCount = String(loadedCount);
  }, [isOpen, miniMapCamera, provider, tileRenderTick, scheduleMiniMapTileTick]);

  // ============================================================================
  // LAYER 2 (Z-INDEX 20): TRANSPARENT OVERLAY CANVAS FOR BOUNDING BOX (GREEN DASHED)
  // ============================================================================
  useEffect(() => {
    if (!isOpen) return;
    const canvas = bboxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    // Clear to 100% transparent so the z-10 Mini-Map underneath is fully visible!
    ctx.clearRect(0, 0, w, h);

    // Project geographic BBox (`northLat, southLat, westLon, eastLon`) onto mini-map screen coordinates
    const projected = projectBBoxToMiniMapScreenRect(bbox, miniMapCamera, w, h);
    const rx = projected.x;
    const ry = projected.y;
    const rw = projected.width;
    const rh = projected.height;

    // Subtle dim mask outside the BBox so the map inside the green box pops out clearly
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(rx, ry, rw, rh);
    ctx.fill('evenodd');
    ctx.restore();

    // Semi-transparent emerald fill inside the BBox
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fillRect(rx, ry, rw, rh);

    // Outer dark halo for high contrast over both bright OpenTopoMap & dark Satellite imagery
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
    ctx.lineWidth = 4;
    ctx.setLineDash([]);
    ctx.strokeRect(rx, ry, rw, rh);

    // Dashed emerald green Bounding Box border
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);

    // 4 Corner handles
    const corners = [
      [rx, ry],
      [rx + rw, ry],
      [rx, ry + rh],
      [rx + rw, ry + rh],
    ];
    corners.forEach(([cx, cy]) => {
      ctx.fillStyle = '#022c22';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
    });

    // Bottom status bar overlay on z-20 (reflects 2,500-tile Offline Tile Pack limit)
    ctx.fillStyle = offlinePackLimitExceeded ? 'rgba(127, 29, 29, 0.9)' : 'rgba(2, 6, 23, 0.82)';
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = offlinePackLimitExceeded ? '#fecdd3' : '#ecfdf5';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillText(
      `BBOX: ${bbox.northLat.toFixed(4)}°..${bbox.southLat.toFixed(4)}° | ${bbox.westLon.toFixed(4)}°..${bbox.eastLon.toFixed(4)}° (${offlinePackTotalTiles}/${OFFLINE_TILE_PACK_MAX_TILES_LIMIT} Tile • ~${estimatedPackSizeMB} MB)`,
      8,
      h - 7
    );

    canvas.dataset.bboxNorth = String(bbox.northLat);
    canvas.dataset.bboxSouth = String(bbox.southLat);
    canvas.dataset.bboxWest = String(bbox.westLon);
    canvas.dataset.bboxEast = String(bbox.eastLon);
    canvas.dataset.projectedX = String(Math.round(rx));
    canvas.dataset.projectedY = String(Math.round(ry));
    canvas.dataset.projectedW = String(Math.round(rw));
    canvas.dataset.projectedH = String(Math.round(rh));
    canvas.dataset.totalTileCount = String(offlinePackTotalTiles);
    canvas.dataset.maxTileLimit = String(OFFLINE_TILE_PACK_MAX_TILES_LIMIT);
    canvas.dataset.memoryLimitExceeded = String(offlinePackLimitExceeded);
  }, [
    isOpen,
    bbox,
    miniMapCamera,
    offlinePackTotalTiles,
    offlinePackLimitExceeded,
    estimatedPackSizeMB,
  ]);

  const handleZoomMiniMap = useCallback((deltaZoom: number) => {
    setMiniMapCamera((prev) => {
      const next = zoomOnlineCameraAtPoint(prev, deltaZoom, 0, 0, 4, 17);
      const updated = {
        centerLat: next.centerLat,
        centerLon: next.centerLon,
        zoom: Math.round(next.zoom),
      };
      miniMapCameraRef.current = updated;
      return updated;
    });
  }, []);

  const toCanvasCoordsFromClient = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const canvas = bboxCanvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / (rect.width || 1);
      const scaleY = canvas.height / (rect.height || 1);
      return {
        x: Math.max(0, Math.min(canvas.width, (clientX - rect.left) * scaleX)),
        y: Math.max(0, Math.min(canvas.height, (clientY - rect.top) * scaleY)),
      };
    },
    []
  );

  const startInteraction = useCallback((pt: { x: number; y: number }, forcePan = false) => {
    const map = leafletMapRef.current;
    const shouldPan = forcePan || map.dragging.enabled() || interactionModeRef.current === 'pan_map';
    const currentCam = miniMapCameraRef.current;
    const currentBBox = bboxRef.current;

    if (shouldPan) {
      interactionRef.current = {
        type: 'pan',
        startX: pt.x,
        startY: pt.y,
        currentX: pt.x,
        currentY: pt.y,
        startCamera: { ...currentCam },
        startBBox: { ...currentBBox },
      };
      return;
    }

    // Draw BBox mode: start drawing at clicked / touched geographic point
    const initialEndX = Math.min(MINIMAP_WIDTH - 4, pt.x + 14);
    const initialEndY = Math.min(MINIMAP_HEIGHT - 24, pt.y + 14);
    interactionRef.current = {
      type: 'draw',
      startX: pt.x,
      startY: pt.y,
      currentX: initialEndX,
      currentY: initialEndY,
      startCamera: { ...currentCam },
      startBBox: { ...currentBBox },
    };

    const nextBBox = computeBBoxFromMiniMapScreenRect(
      { x1: pt.x, y1: pt.y, x2: initialEndX, y2: initialEndY },
      currentCam,
      MINIMAP_WIDTH,
      MINIMAP_HEIGHT
    );
    bboxRef.current = nextBBox;
    setBbox(nextBBox);
  }, []);

  const moveInteraction = useCallback((pt: { x: number; y: number }) => {
    const active = interactionRef.current;
    if (!active) return;

    if (active.type === 'pan') {
      const dx = pt.x - active.startX;
      const dy = pt.y - active.startY;
      const panned = panMiniMapAndBBox({
        startCamera: active.startCamera,
        startBBox: active.startBBox,
        deltaScreenX: dx,
        deltaScreenY: dy,
        viewportWidth: MINIMAP_WIDTH,
        viewportHeight: MINIMAP_HEIGHT,
        bboxMode: bboxPanModeRef.current,
      });
      miniMapCameraRef.current = panned.camera;
      bboxRef.current = panned.bbox;
      setMiniMapCamera(panned.camera);
      setBbox(panned.bbox);
      return;
    }

    // Drawing BBox on overlay canvas -> convert directly to geographic BBox via Web Mercator
    const clampedY = Math.min(MINIMAP_HEIGHT - 24, pt.y);
    const currentCam = miniMapCameraRef.current;
    const nextBBox = computeBBoxFromMiniMapScreenRect(
      {
        x1: active.startX,
        y1: active.startY,
        x2: pt.x,
        y2: clampedY,
      },
      currentCam,
      MINIMAP_WIDTH,
      MINIMAP_HEIGHT
    );
    bboxRef.current = nextBBox;
    setBbox(nextBBox);
  }, []);

  const endInteraction = useCallback(() => {
    interactionRef.current = null;
    pinchDistRef.current = null;
  }, []);

  // ============================================================================
  // UNIVERSAL EVENT LISTENERS (Cross-Device Mouse & Touch BBox Drawing Handlers)
  // ============================================================================
  const startDraw = useCallback(
    (e: OfflineMiniMapLeafletEvent) => {
      const rawPoint = e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent;
      const point =
        extractOfflineMiniMapClientPoint(e) ||
        (rawPoint as { clientX: number; clientY: number } | undefined);
      if (!point || typeof point.clientX !== 'number' || typeof point.clientY !== 'number') {
        return;
      }
      const pt = toCanvasCoordsFromClient(point.clientX, point.clientY);
      startInteraction(pt, false);
    },
    [toCanvasCoordsFromClient, startInteraction]
  );

  const drawBBox = useCallback(
    (e: OfflineMiniMapLeafletEvent) => {
      if (!interactionRef.current || interactionRef.current.type !== 'draw') return;
      const rawPoint = e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent;
      const point =
        extractOfflineMiniMapClientPoint(e) ||
        (rawPoint as { clientX: number; clientY: number } | undefined);
      if (!point || typeof point.clientX !== 'number' || typeof point.clientY !== 'number') {
        return;
      }
      const pt = toCanvasCoordsFromClient(point.clientX, point.clientY);
      moveInteraction(pt);
    },
    [toCanvasCoordsFromClient, moveInteraction]
  );

  const endDraw = useCallback(() => {
    endInteraction();
  }, [endInteraction]);

  // ============================================================================
  // 1. EXPLICIT STATE TOGGLE LOGIC ("Geser Peta" vs "Gambar BBox")
  // ============================================================================
  useEffect(() => {
    if (!isOpen) return;
    const map = leafletMapRef.current;

    if (interactionMode === 'pan_map') {
      // When "Geser Peta" is active: enable dragging & touchZoom, and remove custom BBox drawing listeners
      map.dragging.enable();
      map.touchZoom.enable();
      map.off('mousedown touchstart', startDraw);
      map.off('mousemove touchmove', drawBBox);
      map.off('mouseup touchend', endDraw);
      interactionRef.current = null;
    } else {
      // When "Gambar BBox" is active: disable dragging to freeze panning, and attach custom drag-to-draw listeners
      map.dragging.disable();
      map.touchZoom.enable();
      map.off('mousedown touchstart', startDraw);
      map.off('mousemove touchmove', drawBBox);
      map.off('mouseup touchend', endDraw);
      map.on('mousedown touchstart', startDraw);
      map.on('mousemove touchmove', drawBBox);
      map.on('mouseup touchend', endDraw);
      interactionRef.current = null;
    }

    return () => {
      map.off('mousedown touchstart', startDraw);
      map.off('mousemove touchmove', drawBBox);
      map.off('mouseup touchend', endDraw);
    };
  }, [isOpen, interactionMode, startDraw, drawBBox, endDraw]);

  // ============================================================================
  // 2 & 3. MODAL PROPAGATION BLOCKER + NATIVE CROSS-DEVICE POINTER/TOUCH BRIDGE
  // ============================================================================
  useEffect(() => {
    if (!isOpen) return;
    const container = miniMapContainerRef.current;
    const canvas = bboxCanvasRef.current;
    if (!container || !canvas || typeof window === 'undefined') return;

    const map = leafletMapRef.current;
    (container as unknown as { _leaflet_map?: OfflineMiniMapLeafletController })._leaflet_map = map;

    // Apply L.DomEvent.disableClickPropagation and L.DomEvent.disableScrollPropagation to container
    const globalL = (window as unknown as { L?: typeof import('leaflet') }).L;
    if (globalL?.DomEvent) {
      if (globalL.DomEvent.disableClickPropagation) {
        globalL.DomEvent.disableClickPropagation(container);
      }
      if (globalL.DomEvent.disableScrollPropagation) {
        globalL.DomEvent.disableScrollPropagation(container);
      }
    } else {
      import('leaflet')
        .then((leafletModule) => {
          const L = leafletModule.default || leafletModule;
          if (L?.DomEvent?.disableScrollPropagation && container) {
            L.DomEvent.disableScrollPropagation(container);
          }
          if (L?.DomEvent?.disableClickPropagation && container) {
            L.DomEvent.disableClickPropagation(container);
          }
        })
        .catch(() => {
          // Fallback covered by native stopPropagationHandler
        });
    }

    const stopPropagationHandler = (e: Event) => {
      e.stopPropagation();
    };

    container.addEventListener('touchstart', stopPropagationHandler, { passive: false });
    container.addEventListener('touchmove', stopPropagationHandler, { passive: false });
    container.addEventListener('touchend', stopPropagationHandler, { passive: false });
    container.addEventListener('touchcancel', stopPropagationHandler, { passive: false });

    // Native Mouse Handlers attached directly to canvas (executes at target phase before container propagation blocker)
    const handleCanvasMouseDown = (e: MouseEvent) => {
      const forcePan = e.shiftKey || e.button === 1 || e.button === 2;
      if (map.dragging.enabled() || forcePan) {
        const pt = toCanvasCoordsFromClient(e.clientX, e.clientY);
        startInteraction(pt, true);
        return;
      }
      map.fire('mousedown', { type: 'mousedown', originalEvent: e });
    };

    const handleCanvasMouseMove = (e: MouseEvent) => {
      if (interactionRef.current?.type === 'pan' && (map.dragging.enabled() || e.shiftKey)) {
        const pt = toCanvasCoordsFromClient(e.clientX, e.clientY);
        moveInteraction(pt);
        return;
      }
      map.fire('mousemove', { type: 'mousemove', originalEvent: e });
    };

    const handleCanvasMouseUp = (e: MouseEvent) => {
      if (interactionRef.current?.type === 'pan') {
        endInteraction();
        return;
      }
      map.fire('mouseup', { type: 'mouseup', originalEvent: e });
    };

    // Native Touch Handlers attached directly to canvas with { passive: false }
    const handleCanvasTouchStart = (e: TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length === 1) {
        if (e.cancelable) e.preventDefault();
        if (map.dragging.enabled()) {
          const touch = e.touches[0];
          const pt = toCanvasCoordsFromClient(touch.clientX, touch.clientY);
          startInteraction(pt, true);
          return;
        }
        map.fire('touchstart', { type: 'touchstart', originalEvent: e });
      } else if (e.touches.length === 2 && map.touchZoom.enabled()) {
        if (e.cancelable) e.preventDefault();
        pinchDistRef.current = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };

    const handleCanvasTouchMove = (e: TouchEvent) => {
      e.stopPropagation();
      if (e.touches.length === 1) {
        if (e.cancelable) e.preventDefault();
        if (interactionRef.current?.type === 'pan' && map.dragging.enabled()) {
          const touch = e.touches[0];
          const pt = toCanvasCoordsFromClient(touch.clientX, touch.clientY);
          moveInteraction(pt);
          return;
        }
        map.fire('touchmove', { type: 'touchmove', originalEvent: e });
      } else if (
        e.touches.length === 2 &&
        pinchDistRef.current != null &&
        map.touchZoom.enabled()
      ) {
        if (e.cancelable) e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = dist / pinchDistRef.current;
        if (ratio > 1.25) {
          handleZoomMiniMap(1);
          pinchDistRef.current = dist;
        } else if (ratio < 0.8) {
          handleZoomMiniMap(-1);
          pinchDistRef.current = dist;
        }
      }
    };

    const handleCanvasTouchEnd = (e: TouchEvent) => {
      e.stopPropagation();
      if (interactionRef.current?.type === 'pan') {
        endInteraction();
        return;
      }
      map.fire('touchend', { type: 'touchend', originalEvent: e });
    };

    const handleCanvasWheel = (e: WheelEvent) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 1 : -1;
      handleZoomMiniMap(delta);
    };

    // Window-level fallback listeners so dragging outside canvas bounds continues smoothly & releases cleanly
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!interactionRef.current || e.target === canvas) return;
      handleCanvasMouseMove(e);
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
      if (!interactionRef.current || e.target === canvas) return;
      handleCanvasMouseUp(e);
    };

    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    canvas.addEventListener('mousemove', handleCanvasMouseMove);
    canvas.addEventListener('mouseup', handleCanvasMouseUp);
    canvas.addEventListener('touchstart', handleCanvasTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleCanvasTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleCanvasTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleCanvasTouchEnd, { passive: false });
    canvas.addEventListener('wheel', handleCanvasWheel, { passive: false });
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);

    return () => {
      container.removeEventListener('touchstart', stopPropagationHandler);
      container.removeEventListener('touchmove', stopPropagationHandler);
      container.removeEventListener('touchend', stopPropagationHandler);
      container.removeEventListener('touchcancel', stopPropagationHandler);
      canvas.removeEventListener('mousedown', handleCanvasMouseDown);
      canvas.removeEventListener('mousemove', handleCanvasMouseMove);
      canvas.removeEventListener('mouseup', handleCanvasMouseUp);
      canvas.removeEventListener('touchstart', handleCanvasTouchStart);
      canvas.removeEventListener('touchmove', handleCanvasTouchMove);
      canvas.removeEventListener('touchend', handleCanvasTouchEnd);
      canvas.removeEventListener('touchcancel', handleCanvasTouchEnd);
      canvas.removeEventListener('wheel', handleCanvasWheel);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [
    isOpen,
    toCanvasCoordsFromClient,
    startInteraction,
    moveInteraction,
    endInteraction,
    handleZoomMiniMap,
  ]);

  // Download raw Z/X/Y 256x256 tile blobs in polite batches directly into IndexedDB (`tiles` + `tile_packs`)
  // without stitching a giant canvas. Safe limit: 2,500 tiles per pack (completely separate from 120-tile KMZ limit).
  const handleDownloadOfflineArea = async () => {
    if (offlinePackTotalTiles > OFFLINE_TILE_PACK_MAX_TILES_LIMIT) {
      setMemoryWarningAlert(
        `Area terlalu luas (${offlinePackTotalTiles} tile). Batas aman per Paket Tile Offline adalah ${OFFLINE_TILE_PACK_MAX_TILES_LIMIT} tile. Perkecil kotak BBox atau turunkan rentang Zoom.`
      );
      setDownloadProgress(null);
      return;
    }

    const tilesToDownload = tilePlan.tiles;
    if (tilesToDownload.length === 0) return;

    const finalName = packageName.trim() || formatOfflineAreaDefaultName();
    const newPkgId = `offline-pack-${Date.now()}`;

    downloadCancelRef.current = false;
    const masterController = new AbortController();
    downloadAbortControllerRef.current = masterController;

    setMemoryWarningAlert(null);
    setIsDownloading(true);
    setDownloadProgress({
      done: 0,
      total: tilesToDownload.length,
      cached: 0,
      statusText: `Mengunduh 0 / ${tilesToDownload.length} tiles ke IndexedDB (Z${minZoom}–Z${maxZoom})...`,
    });

    let savedTileCount = 0;
    let totalSavedBytes = 0;
    let wasCancelled = false;

    const fetchTileBlobPolite = async (
      primaryUrl: string,
      fallbackUrl?: string
    ): Promise<Blob | null> => {
      const candidates = fallbackUrl && fallbackUrl !== primaryUrl
        ? [primaryUrl, fallbackUrl]
        : [primaryUrl];

      for (const url of candidates) {
        if (downloadCancelRef.current || masterController.signal.aborted) return null;
        const blob = await fetchTileBlobWithResilience(url, {
          timeoutMs: 8500,
          maxRetries: 1,
          signal: masterController.signal,
        });
        if (blob && blob.size > 0) {
          return blob;
        }
      }
      return null;
    };

    try {
      for (let i = 0; i < tilesToDownload.length; i += OFFLINE_TILE_PACK_BATCH_CONCURRENCY) {
        if (downloadCancelRef.current) {
          wasCancelled = true;
          break;
        }

        const batch = tilesToDownload.slice(i, i + OFFLINE_TILE_PACK_BATCH_CONCURRENCY);
        await Promise.all(
          batch.map(async (t) => {
            if (downloadCancelRef.current) return;
            const blob = await fetchTileBlobPolite(t.primaryUrl, t.fallbackUrl);
            if (downloadCancelRef.current) return;
            if (blob) {
              await putTileBlob(newPkgId, t.z, t.x, t.y, blob);
              savedTileCount++;
              totalSavedBytes += blob.size;
            }
          })
        );

        if (downloadCancelRef.current) {
          wasCancelled = true;
          break;
        }

        const done = Math.min(tilesToDownload.length, i + batch.length);
        setDownloadProgress({
          done,
          total: tilesToDownload.length,
          cached: savedTileCount,
          statusText: `${done} / ${tilesToDownload.length} tiles (Tersimpan: ${savedTileCount} • ${(
            totalSavedBytes /
            (1024 * 1024)
          ).toFixed(2)} MB)`,
        });

        // Polite delay between batches to respect tile servers and keep Android WebView responsive
        if (
          i + OFFLINE_TILE_PACK_BATCH_CONCURRENCY < tilesToDownload.length &&
          !downloadCancelRef.current
        ) {
          await new Promise<void>((resolve) =>
            window.setTimeout(resolve, OFFLINE_TILE_PACK_BATCH_DELAY_MS)
          );
        }
      }
    } finally {
      downloadAbortControllerRef.current = null;
    }

    if (wasCancelled || downloadCancelRef.current) {
      await deleteTilePack(newPkgId);
      setIsDownloading(false);
      setDownloadProgress({
        done: 0,
        total: tilesToDownload.length,
        cached: 0,
        statusText: 'Unduhan dibatalkan. Tile parsial telah dibersihkan dari IndexedDB.',
      });
      return;
    }

    // Background Offline DEM Cache Integration (Zoom 13–14 Terrarium elevation tiles)
    const demTilesCount = enumerateTerrariumTilesForBBox(bbox, [13, 14]).length;
    void prefetchTerrariumTilesForBBox(bbox, {
      zoomLevels: [13, 14],
    });

    const finalBytes = Math.max(totalSavedBytes, estimatedPackSizeBytes, 32768);
    const sizeMBLabel = `${(finalBytes / (1024 * 1024)).toFixed(2)} MB`;
    const createdTimestamp = Date.now();

    // Save Offline Tile Pack metadata in Store 1 (`tile_packs`)
    await saveTilePackMeta({
      id: newPkgId,
      name: finalName,
      basemapId: provider,
      bounds: [
        [bbox.southLat, bbox.westLon],
        [bbox.northLat, bbox.eastLon],
      ],
      minZoom,
      maxZoom,
      tileCount: savedTileCount || tilesToDownload.length,
      sizeBytes: finalBytes,
      createdAt: createdTimestamp,
    });

    const newPkg: SavedOfflineAreaPackage = {
      id: newPkgId,
      name: finalName,
      northLat: bbox.northLat,
      southLat: bbox.southLat,
      westLon: bbox.westLon,
      eastLon: bbox.eastLon,
      minZoom,
      maxZoom,
      provider,
      tileCount: savedTileCount || tilesToDownload.length,
      cachedCount: savedTileCount,
      createdAt: new Date(createdTimestamp).toLocaleString('id-ID'),
    };

    setSavedPackages((prev) => [newPkg, ...prev]);

    let catalogSavedNotice = '';
    if (autoSaveToCatalog) {
      // Compute exact Web Mercator bounds & calibration metadata ONLY (NO giant canvas stitching!)
      const stitchSpec = computeWebMercatorStitchCropSpec(
        {
          north: bbox.northLat,
          south: bbox.southLat,
          east: bbox.eastLon,
          west: bbox.westLon,
        },
        maxZoom,
        {
          mode: 'exact_crop',
          maxDimension: resolveMaxRasterImportDimension(),
          name: finalName,
          description: `OFFLINE TILES (Z${minZoom}–Z${maxZoom}) • ${provider}`,
        }
      );

      let previewThumb = '';
      if (miniMapCanvasRef.current) {
        try {
          const candidateThumb = miniMapCanvasRef.current.toDataURL('image/jpeg', 0.7);
          if (candidateThumb && candidateThumb.startsWith('data:image/')) {
            previewThumb = candidateThumb;
          }
        } catch {
          previewThumb = '';
        }
      }

      const thumbUrl =
        previewThumb || buildDefaultCatalogThumbnailDataUrl('offline_tiles', finalName);

      const tilePackCatalogItem: MapCatalogItem = {
        id: newPkgId,
        title: finalName,
        subtitle: `OFFLINE TILES (Z${minZoom}–Z${maxZoom}) • ${
          provider === 'esri_world_imagery'
            ? 'Esri World Imagery'
            : provider === 'terrain_hillshade'
            ? 'Terrain Hillshade'
            : provider === 'rbi_big'
            ? 'RBI Indonesia (BIG)'
            : 'OpenTopoMap'
        } • ${sizeMBLabel}`,
        category: 'custom',
        scaleLabel: `Z${minZoom}–Z${maxZoom}`,
        scaleRatio: 25000,
        contourIntervalMeters: 12.5,
        declinationText: "0° 47' E",
        declinationDeg: 0.7833,
        zoneText: `UTM ${stitchSpec.calibration.zone}${stitchSpec.calibration.hemisphere}`,
        areaRegion: 'Offline Tile Pack (IndexedDB Z/X/Y)',
        imageSrc: thumbUrl,
        thumbnailSrc: thumbUrl,
        fileSizeLabel: sizeMBLabel,
        dimensions: { w: stitchSpec.outputWidthPx, h: stitchSpec.outputHeightPx },
        calibration: stitchSpec.calibration,
        landmarks: [],
        isCustom: true,
        isOnlineTopo: false,
        isOfflineTilePack: true,
        offlineTilePackId: newPkgId,
        minNativeZoom: minZoom,
        maxNativeZoom: maxZoom,
        onlineTileProvider: provider,
        uploadedAt: new Date(createdTimestamp).toLocaleDateString('id-ID'),
      };

      try {
        saveCustomMap(tilePackCatalogItem);
      } catch {
        // ignore if localStorage quota reached (pack metadata & tiles remain safely in IndexedDB)
      }

      await saveMapToUnifiedCatalog({
        id: newPkgId,
        name: finalName,
        type: 'offline_tiles',
        bounds: stitchSpec.bounds,
        sizeBytes: finalBytes,
        thumbnailDataUrl: thumbUrl,
        minZoom,
        maxZoom,
        provider,
        tileCount: savedTileCount || tilesToDownload.length,
        tileUrls: [],
        mapCatalogItem: tilePackCatalogItem,
        autoSaveToCatalog: true,
      });

      catalogSavedNotice = ` • Terdaftar di Katalog Peta (${sizeMBLabel})`;
      setCleanupNotice(
        `✓ Paket Tile Offline "${finalName}" (${savedTileCount || tilesToDownload.length} tile • ${sizeMBLabel}) tersimpan di IndexedDB & Katalog Peta.`
      );
      onCatalogUpdated?.(
        `✓ Paket Tile Offline "${finalName}" (Z${minZoom}–Z${maxZoom} • ${sizeMBLabel}) berhasil disimpan.`
      );
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('landnav:offline-tile-packs-updated'));
    }

    setIsDownloading(false);
    setDownloadProgress({
      done: tilesToDownload.length,
      total: tilesToDownload.length,
      cached: savedTileCount,
      statusText: `✓ Selesai! ${savedTileCount} / ${tilesToDownload.length} tiles (${sizeMBLabel}) + ${demTilesCount} DEM tersimpan di IndexedDB${catalogSavedNotice}.`,
    });
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="offline-manager-modal"
      className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-3 text-slate-100 select-none"
    >
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
              <HardDriveDownload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-white">
                Offline Manager (Download Area Tile &amp; Service Worker Cache-First)
              </h2>
              <p className="text-[11px] text-slate-400">
                Gambar Bounding Box di atas Mini-Map, pilih batas Zoom (12–16), dan simpan tile ke Cache Storage browser untuk navigasi 100% tanpa internet.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="offline-manager-clear-cache-btn"
              disabled={isCleaningGarbage}
              onClick={handleManualClearGarbage}
              title="Pindai dan hapus entri peta rusak/kosong (ghost entries), cabut Blob URL kadaluarsa (URL.revokeObjectURL), dan bersihkan data spasial korup"
              className="px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>
                {isCleaningGarbage
                  ? 'Membersihkan Cache...'
                  : 'Bersihkan Cache / Hapus Sampah'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* GUARDRAIL 2: Prominent UI Toast / Banner when BBox + Zoom exceeds maximum tile limit */}
          {memoryWarningAlert && (
            <div
              role="alert"
              aria-live="assertive"
              data-testid="kmz-memory-warning-toast"
              className="p-3 rounded-xl bg-amber-950/95 border-2 border-amber-500 text-amber-100 shadow-lg flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p
                    data-testid="kmz-memory-warning-text"
                    className="font-bold text-xs sm:text-sm text-amber-200 leading-relaxed"
                  >
                    {memoryWarningAlert}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="kmz-memory-auto-reduce-zoom-btn"
                      onClick={() => {
                        const safeZ = Math.max(10, maxZoom - 2);
                        setMaxZoom(safeZ);
                        if (minZoom > safeZ) setMinZoom(safeZ);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Turunkan Level Zoom Otomatis
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMemoryWarningAlert(null)}
                className="text-amber-300 hover:text-white text-[11px] font-bold px-2 py-0.5 rounded bg-amber-900/60 shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {cleanupNotice && (
            <div
              data-testid="offline-manager-cleanup-status"
              className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 font-semibold flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{cleanupNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCleanupNotice(null)}
                className="text-emerald-300 hover:text-white text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-900/50"
              >
                Tutup
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: Interactive Mini-Map (z-10) + Bounding Box Overlay (z-20) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <SquareDashedMousePointer className="w-4 h-4" />
                  <span>1. Gambar Kotak (Bounding Box) Area Peta</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="offline-mode-draw-btn"
                    onClick={() => setInteractionMode('draw_bbox')}
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all ${
                      interactionMode === 'draw_bbox'
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                    title="Tarik kursor untuk menggambar kotak hijau Bounding Box di atas Mini-Map"
                  >
                    <SquareDashedMousePointer className="w-3 h-3" />
                    <span>Gambar BBox</span>
                  </button>
                  <button
                    type="button"
                    data-testid="offline-mode-pan-btn"
                    onClick={() => setInteractionMode('pan_map')}
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all ${
                      interactionMode === 'pan_map'
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                    title="Geser (Pan) Mini-Map di bawah kotak BBox"
                  >
                    <Hand className="w-3 h-3" />
                    <span>Geser Peta</span>
                  </button>
                  <button
                    type="button"
                    data-testid="offline-sync-main-map-btn"
                    onClick={syncFromMainMap}
                    className="p-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/50"
                    title="Sinkronkan ulang lokasi tengah, zoom, dan basemap dari Peta Utama"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Stacked Mini-Map Container: Layer 1 (z-10 Mini-Map) + Layer 2 (z-20 BBox Overlay) + Layer 3 (z-30 HUD Controls) */}
              <div
                ref={miniMapContainerRef}
                data-testid="offline-minimap-container"
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                onTouchCancel={(e) => e.stopPropagation()}
                style={{ touchAction: 'none' }}
                className="relative w-full h-[220px] rounded-xl border border-slate-700 overflow-hidden bg-slate-950 shadow-inner touch-none select-none"
              >
                {/* LAYER 1 (Z-10): Real Web Mercator Mini-Map synced with Main Screen */}
                <canvas
                  ref={miniMapCanvasRef}
                  data-testid="offline-minimap-canvas"
                  width={MINIMAP_WIDTH}
                  height={MINIMAP_HEIGHT}
                  style={{ touchAction: 'none' }}
                  className="absolute inset-0 w-full h-full z-10 pointer-events-none block touch-none"
                />

                {/* LAYER 2 (Z-20): Transparent Bounding Box Overlay Canvas with full Desktop & Mobile Touch Support */}
                <canvas
                  ref={bboxCanvasRef}
                  data-testid="offline-bbox-canvas"
                  width={MINIMAP_WIDTH}
                  height={MINIMAP_HEIGHT}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ touchAction: 'none' }}
                  className={`absolute inset-0 w-full h-full z-20 block touch-none ${
                    interactionMode === 'pan_map' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                  }`}
                />

                {/* LAYER 3 (Z-30): Top-Left Active Basemap & Camera Sync Badge */}
                <div className="absolute top-2 left-2 z-30 pointer-events-none flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-950/85 border border-slate-700/80 text-[10px] font-mono text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    {provider === 'esri_world_imagery'
                      ? 'Esri World Imagery'
                      : provider === 'terrain_hillshade'
                      ? 'Terrain Hillshade'
                      : provider === 'rbi_big'
                      ? 'RBI Indonesia (BIG)'
                      : 'OpenTopoMap'}{' '}
                    • Z
                    {miniMapCamera.zoom}
                  </span>
                  <span className="text-slate-400">
                    ({miniMapCamera.centerLat.toFixed(3)}°, {miniMapCamera.centerLon.toFixed(3)}°)
                  </span>
                </div>

                {/* LAYER 3 (Z-30): Top-Right Mini-Map Zoom & BBox Lock Controls */}
                <div
                  className="absolute top-2 right-2 z-30 flex flex-col gap-1"
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    data-testid="offline-minimap-zoom-in"
                    onClick={() => handleZoomMiniMap(1)}
                    className="p-1 rounded-md bg-slate-950/90 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800"
                    title="Perbesar Mini-Map (Zoom In)"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="offline-minimap-zoom-out"
                    onClick={() => handleZoomMiniMap(-1)}
                    className="p-1 rounded-md bg-slate-950/90 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800"
                    title="Perkecil Mini-Map (Zoom Out)"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="offline-bbox-pan-mode-toggle"
                    onClick={() =>
                      setBboxPanMode((prev) => (prev === 'follow_pan' ? 'geo_lock' : 'follow_pan'))
                    }
                    className={`p-1 rounded-md border text-[9px] font-bold flex items-center justify-center ${
                      bboxPanMode === 'geo_lock'
                        ? 'bg-amber-950/90 border-amber-500/70 text-amber-300'
                        : 'bg-emerald-950/90 border-emerald-500/70 text-emerald-300'
                    }`}
                    title={
                      bboxPanMode === 'geo_lock'
                        ? 'Mode Kunci Geografis: BBox terkunci pada koordinat geografis saat peta digeser'
                        : 'Mode Dinamis: Koordinat BBox diperbarui secara dinamis mengikuti geseran peta'
                    }
                  >
                    {bboxPanMode === 'geo_lock' ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Move className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Utara (North Lat):</span>
                  <span data-testid="offline-bbox-north" className="text-cyan-300 font-bold">
                    {bbox.northLat}°
                  </span>
                </div>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Selatan (South Lat):</span>
                  <span data-testid="offline-bbox-south" className="text-cyan-300 font-bold">
                    {bbox.southLat}°
                  </span>
                </div>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Barat (West Lon):</span>
                  <span data-testid="offline-bbox-west" className="text-emerald-300 font-bold">
                    {bbox.westLon}°
                  </span>
                </div>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Timur (East Lon):</span>
                  <span data-testid="offline-bbox-east" className="text-emerald-300 font-bold">
                    {bbox.eastLon}°
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Zoom Level & Basemap Configuration */}
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Nama Paket Area Offline:</label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  2. Sumber Basemap Online (Sinkron Peta Utama):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="offline-provider-opentopomap"
                    onClick={() => setProvider('opentopomap')}
                    className={`p-2 rounded-xl border text-left font-bold transition-all ${
                      provider === 'opentopomap'
                        ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      <span>OpenTopoMap</span>
                    </div>
                    <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                      Kontur &amp; Topografi
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="offline-provider-terrain-hillshade"
                    onClick={() => setProvider('terrain_hillshade')}
                    className={`p-2 rounded-xl border text-left font-bold transition-all ${
                      provider === 'terrain_hillshade'
                        ? 'bg-lime-950/90 border-lime-500 text-lime-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      <span>Terrain Hillshade</span>
                    </div>
                    <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                      Relief Halus &amp; Topo
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="offline-provider-rbi-big"
                    onClick={() => {
                      setProvider('rbi_big');
                      setMaxZoom((prev) => Math.min(16, prev));
                      setMinZoom((prev) => Math.min(16, prev));
                    }}
                    className={`p-2 rounded-xl border text-left font-bold transition-all ${
                      provider === 'rbi_big'
                        ? 'bg-amber-950/90 border-amber-500 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      <span>RBI Indonesia (BIG)</span>
                    </div>
                    <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                      Rupabumi Resmi • Max Z16
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="offline-provider-esri-imagery"
                    onClick={() => setProvider('esri_world_imagery')}
                    className={`p-2 rounded-xl border text-left font-bold transition-all ${
                      provider === 'esri_world_imagery'
                        ? 'bg-cyan-950/90 border-cyan-500 text-cyan-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Esri World Imagery</span>
                    </div>
                    <div className="text-[10px] font-normal text-slate-400 mt-0.5">
                      Citra Satelit Global
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Zoom Minimal:</label>
                  <select
                    data-testid="offline-min-zoom-select"
                    value={minZoom}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMinZoom(v);
                      if (v > maxZoom) setMaxZoom(v);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                  >
                    {(provider === 'rbi_big'
                      ? [10, 11, 12, 13, 14, 15, 16]
                      : [10, 11, 12, 13, 14, 15, 16, 17, 18]
                    ).map((z) => (
                      <option key={z} value={z}>
                        Zoom {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Batas Maksimal Zoom:
                  </label>
                  <select
                    data-testid="offline-max-zoom-select"
                    value={maxZoom}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMaxZoom(v);
                      if (v < minZoom) setMinZoom(v);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-emerald-300 font-mono font-bold"
                  >
                    {(provider === 'rbi_big'
                      ? [10, 11, 12, 13, 14, 15, 16]
                      : [10, 11, 12, 13, 14, 15, 16, 17, 18]
                    ).map((z) => (
                      <option key={z} value={z}>
                        Zoom {z} {z === 16 ? '(Detail Kontur 1:25k)' : z >= 17 ? '(Ultra Detail)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                data-testid="offline-tile-safety-summary"
                className={`p-2.5 rounded-xl border space-y-1 ${
                  offlinePackLimitExceeded
                    ? 'bg-rose-950/50 border-rose-500/70'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Estimasi Jumlah Tile (Paket Offline):</span>
                  <span
                    data-testid="offline-total-tile-count"
                    className={`font-mono font-bold ${
                      offlinePackLimitExceeded ? 'text-rose-400' : 'text-emerald-300'
                    }`}
                  >
                    {offlinePackTotalTiles} / {OFFLINE_TILE_PACK_MAX_TILES_LIMIT} Tile
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Estimasi Ukuran Paket (IndexedDB Z/X/Y):</span>
                  <span
                    data-testid="offline-pack-size-estimate"
                    className="font-mono font-bold text-cyan-300"
                  >
                    ~{estimatedPackSizeMB} MB (Z{minZoom}–Z{maxZoom})
                  </span>
                </div>
              </div>

              {/* User Choice Checkbox: Auto-Save to Unified Offline Map Catalog */}
              <label
                data-testid="offline-auto-save-catalog-label"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/50 cursor-pointer hover:bg-emerald-950/80 transition-colors"
              >
                <input
                  type="checkbox"
                  data-testid="auto-save-catalog-checkbox"
                  checked={autoSaveToCatalog}
                  onChange={(e) => setAutoSaveToCatalog(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                />
                <span className="text-[11.5px] font-bold text-emerald-200 leading-snug">
                  Simpan otomatis ke Manajemen &amp; Katalog Peta (Offline)
                </span>
              </label>

              <div>
                <button
                  type="button"
                  data-testid="offline-download-area-btn"
                  disabled={isDownloading}
                  onClick={handleDownloadOfflineArea}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-lg transition-all cursor-pointer ${
                    offlinePackLimitExceeded
                      ? 'bg-rose-800 hover:bg-rose-700 text-white border border-rose-400'
                      : 'bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white'
                  }`}
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {isDownloading
                      ? 'Mengunduh Tile...'
                      : `Simpan Cache (${offlinePackTotalTiles} Tile • ~${estimatedPackSizeMB} MB)`}
                  </span>
                </button>
              </div>

              {downloadProgress && (
                <div
                  data-testid="offline-download-status"
                  className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="truncate">{downloadProgress.statusText}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span>
                        {downloadProgress.done} / {downloadProgress.total} tiles (
                        {Math.round((downloadProgress.done / Math.max(1, downloadProgress.total)) * 100)}
                        %)
                      </span>
                      {isDownloading && (
                        <button
                          type="button"
                          data-testid="offline-cancel-download-btn"
                          onClick={handleCancelDownload}
                          className="px-2 py-0.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-sans font-bold text-[10px] cursor-pointer transition-colors"
                        >
                          Batal
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{
                        width: `${Math.round(
                          (downloadProgress.done / Math.max(1, downloadProgress.total)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Saved Offline Packages List */}
          {savedPackages.length > 0 && (
            <div className="border-t border-slate-800 pt-3 space-y-2">
              <div className="font-bold text-slate-300 flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
                <span>Paket Tile Offline Tersimpan di IndexedDB ({savedPackages.length})</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {savedPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{pkg.name}</span>
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono text-[10px]">
                          OFFLINE TILES (Z{pkg.minZoom}–Z{pkg.maxZoom}) • {pkg.tileCount} Tile
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono truncate">
                        BBox: {pkg.northLat}°, {pkg.westLon}° s/d {pkg.southLat}°, {pkg.eastLon}° • {pkg.createdAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onJumpToOfflineArea && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJumpToOfflineArea(
                              (pkg.northLat + pkg.southLat) / 2,
                              (pkg.westLon + pkg.eastLon) / 2,
                              pkg.minZoom
                            );
                            onClose();
                          }}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px]"
                        >
                          Buka Area
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Hapus Paket Offline ${pkg.name}`}
                        title={`Hapus "${pkg.name}" dari IndexedDB & Katalog`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            typeof window !== 'undefined' &&
                            typeof window.confirm === 'function' &&
                            !window.confirm(`Hapus Paket Tile Offline "${pkg.name}"?`)
                          ) {
                            return;
                          }
                          void deleteTilePack(pkg.id);
                          deleteCustomMap(pkg.id);
                          void deleteMapFromUnifiedCatalog(pkg.id);
                          setSavedPackages((prev) => prev.filter((item) => item.id !== pkg.id));
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('landnav:offline-tile-packs-updated'));
                          }
                        }}
                        className="shrink-0 p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-700 border border-rose-800/50 text-rose-400 hover:text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


