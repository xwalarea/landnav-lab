import React, { useRef, useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Compass,
  FolderOpen,
  Code2,
  GraduationCap,
  Layers,
  RotateCcw,
  Crosshair,
  HelpCircle,
  ChevronDown,
  Map as MapIcon,
  Check,
  Lock,
  Unlock,
  MoreHorizontal,
  Printer,
  Globe,
  Trash2,
  SlidersHorizontal,
  Download,
  FolderKanban,
  Radio,
  MapPin,
  Database,
  Settings,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsModal } from './SettingsModal';
import { useSettings } from '../services/settingsService';
import { OPEN_LICENSE_SETTINGS_EVENT } from '../services/licenseService';
import { openTopoTileCache } from './TacticalMapCanvas';
import { createGlobalOnlineBasemapItem, deleteCustomMap } from '../data/mapCatalog';
import {
  getUnifiedCatalogEntriesSync,
  deleteMapFromUnifiedCatalog,
  getAllTilePacks,
  deleteTilePack,
  OfflineTilePackMeta,
} from '../utils/mapStorage';
import {
  buildMapCatalogItemFromOfflineTilePack,
  formatOfflineTilePackBadge,
  clearOfflinePackTileImageCache,
} from '../utils/offlineTileLayer';
import type { PrintPaperSize } from '../utils/printLayoutSpec';
import {
  ActiveTool,
  MapLayerConfig,
  RomerState,
  ProtractorAngleData,
  MapWaypoint,
  MapCatalogItem,
  GeodeticDatum,
} from '../types/map';
import {
  RomerReading,
  INDONESIA_DEFAULT_VIEW,
  isDeletableCatalogMap,
  computeHeaderMobileToolbarSpec,
} from '../utils/geo';
import { ProtractorTopMenu } from './ProtractorTopMenu';

interface HeaderProps {
  activeTool: ActiveTool;
  setActiveTool: (tool: ActiveTool) => void;
  romerVisible: boolean;
  setRomerVisible: (v: boolean | ((prev: boolean) => boolean)) => void;
  romerState: RomerState;
  setRomerState: React.Dispatch<React.SetStateAction<RomerState>>;
  romerReading: RomerReading | null;
  romerLatLon: { lat: number; lon: number } | null;
  protractorAngleData: ProtractorAngleData | null;
  onSnapToGrid: () => void;
  onCenterRomer: () => void;
  onJumpToWaypoint: (wp: MapWaypoint) => void;
  isProtractorMenuOpen: boolean;
  setIsProtractorMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  layers: MapLayerConfig;
  setLayers: React.Dispatch<React.SetStateAction<MapLayerConfig>>;
  onResetView: () => void;
  onOpenImportModal: () => void;
  onOpenPythonModal: () => void;
  onOpenSimulatorModal: () => void;
  onOpenHelpModal: () => void;
  mapTitle: string;
  activeMapItem: MapCatalogItem | null;
  activeOnlineMap: MapCatalogItem | null;
  activeRasterMap: MapCatalogItem | null;
  rasterOpacity: number;
  onSelectOnlineMap: (mapItem: MapCatalogItem | null) => void;
  onSelectRasterMap: (mapItem: MapCatalogItem | null) => void;
  onChangeRasterOpacity: (opacity: number) => void;
  allMaps: MapCatalogItem[];
  onSelectMap: (mapItem: MapCatalogItem) => void;
  onOpenMapManager: () => void;
  waypoints?: MapWaypoint[];
  currentDatum: GeodeticDatum;
  onToggleDatum: () => void;
  onOpenCropPrintModal?: () => void;
  onOpenGeoreferencer: () => void;
  onOpenCoordinateInspector: () => void;
  onOpenDeclinationCalculator?: () => void;
  onOpenFeatureManager: (tab?: 'waypoints' | 'routes' | 'areas') => void;
  isOnline?: boolean;
  onToggleOnlineTopoOverlay?: () => void;
  isMapLoaded?: boolean;
  onOpenOfflineManager?: () => void;
  isPrintModeActive?: boolean;
  printPaperSize?: PrintPaperSize;
  printOrientation?: 'landscape' | 'portrait';
  onTogglePrintMode?: () => void;
  onChangePrintPaperSize?: (size: PrintPaperSize) => void;
  onChangePrintOrientation?: (orient: 'landscape' | 'portrait') => void;
  onlineCamera?: { centerLat: number; centerLon: number; zoom: number };
  isFlyingToCamera?: boolean;
  onFlyToIndonesia?: () => void;
  onClearCacheAndGarbage?: () => void;
  onEditGeoreferenceMap?: (mapItem: MapCatalogItem) => void;
  onDeleteMap?: (mapId: string) => void;
  onOpenProjectManager?: () => void;
  activeProjectName?: string;
  onOpenGpsTelemetry?: () => void;
  isDesktopLearningAllowed?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTool,
  setActiveTool,
  romerVisible,
  setRomerVisible,
  romerState,
  setRomerState,
  romerReading,
  romerLatLon,
  protractorAngleData,
  onSnapToGrid,
  onCenterRomer,
  onJumpToWaypoint,
  isProtractorMenuOpen,
  setIsProtractorMenuOpen,
  layers,
  setLayers,
  onResetView,
  onOpenImportModal,
  onOpenPythonModal,
  onOpenSimulatorModal,
  onOpenHelpModal,
  activeMapItem,
  activeOnlineMap,
  activeRasterMap,
  rasterOpacity,
  onSelectOnlineMap,
  onSelectRasterMap,
  onChangeRasterOpacity,
  allMaps,
  onSelectMap,
  onOpenMapManager,
  waypoints,
  currentDatum,
  onToggleDatum,
  onOpenCropPrintModal,
  onOpenGeoreferencer,
  onOpenCoordinateInspector,
  onOpenDeclinationCalculator,
  onOpenFeatureManager,
  isOnline = true,
  onToggleOnlineTopoOverlay,
  isMapLoaded = false,
  onOpenOfflineManager,
  isPrintModeActive = false,
  printPaperSize = 'A4',
  printOrientation = 'landscape',
  onTogglePrintMode,
  onChangePrintPaperSize,
  onChangePrintOrientation,
  onlineCamera,
  isFlyingToCamera = false,
  onFlyToIndonesia,
  onClearCacheAndGarbage,
  onEditGeoreferenceMap,
  onDeleteMap,
  onOpenProjectManager,
  onOpenGpsTelemetry,
  isDesktopLearningAllowed = true,
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const [openTabDropdown, setOpenTabDropdown] = useState<
    'map' | 'layers' | 'more' | null
  >(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<'license' | null>(null);
  const [pendingDeleteMapId, setPendingDeleteMapId] = useState<string | null>(null);
  const [unifiedCatalogTick, setUnifiedCatalogTick] = useState<number>(0);
  const [offlineTilePacks, setOfflineTilePacks] = useState<OfflineTilePackMeta[]>([]);
  const { t } = useSettings();

  useEffect(() => {
    let cancelled = false;
    const refreshTilePacks = () => {
      setUnifiedCatalogTick((prev) => prev + 1);
      void getAllTilePacks()
        .then((packs) => {
          if (!cancelled) {
            setOfflineTilePacks(packs);
          }
        })
        .catch(() => {
          // ignore
        });
    };
    refreshTilePacks();
    if (typeof window !== 'undefined') {
      window.addEventListener('landnav:unified-catalog-updated', refreshTilePacks);
      window.addEventListener('landnav:offline-tile-packs-updated', refreshTilePacks);
    }
    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('landnav:unified-catalog-updated', refreshTilePacks);
        window.removeEventListener('landnav:offline-tile-packs-updated', refreshTilePacks);
      }
    };
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        openTabDropdown &&
        headerRef.current &&
        !headerRef.current.contains(e.target as Node)
      ) {
        setOpenTabDropdown(null);
        setPendingDeleteMapId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, [openTabDropdown]);

  // Allow Android hardware back button to dismiss Settings modal or active header dropdown first
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onAndroidBackCheck = (ev: Event) => {
      const detail = (ev as CustomEvent<{ handled: boolean }>).detail;
      if (!detail || detail.handled) return;
      if (isSettingsOpen) {
        setIsSettingsOpen(false);
        detail.handled = true;
      } else if (openTabDropdown !== null) {
        setOpenTabDropdown(null);
        setPendingDeleteMapId(null);
        detail.handled = true;
      }
    };
    window.addEventListener('landnav:android-back-check', onAndroidBackCheck);
    const onOpenLicenseSettings = () => {
      setOpenTabDropdown(null);
      setSettingsFocusSection('license');
      setIsSettingsOpen(true);
    };
    window.addEventListener(OPEN_LICENSE_SETTINGS_EVENT, onOpenLicenseSettings);
    return () => {
      window.removeEventListener('landnav:android-back-check', onAndroidBackCheck);
      window.removeEventListener(OPEN_LICENSE_SETTINGS_EVENT, onOpenLicenseSettings);
    };
  }, [isSettingsOpen, openTabDropdown]);

  const customOnlineMaps = allMaps.filter((m) => Boolean(m.isOnlineTopo));
  const onlineCatalogMaps: MapCatalogItem[] = [
    ...(customOnlineMaps.some((m) => m.id === 'opentopomap-online-live')
      ? []
      : [createGlobalOnlineBasemapItem('opentopomap')]),
    ...(customOnlineMaps.some((m) => m.id === 'terrain-hillshade-online')
      ? []
      : [createGlobalOnlineBasemapItem('terrain_hillshade')]),
    ...(customOnlineMaps.some((m) => m.id === 'rbi-big-online')
      ? []
      : [createGlobalOnlineBasemapItem('rbi_big')]),
    ...(customOnlineMaps.some((m) => m.id === 'esri-world-imagery-online')
      ? []
      : [createGlobalOnlineBasemapItem('esri_world_imagery')]),
    ...customOnlineMaps,
  ];
  const rasterCatalogMaps: MapCatalogItem[] = React.useMemo(() => {
    const tilePackItems = offlineTilePacks.map((pack) =>
      buildMapCatalogItemFromOfflineTilePack(pack)
    );
    const seenIds = new Set<string>();
    const merged: MapCatalogItem[] = [];

    for (const tp of tilePackItems) {
      if (!seenIds.has(tp.id)) {
        seenIds.add(tp.id);
        merged.push(tp);
      }
    }
    for (const m of allMaps) {
      if (!m.isOnlineTopo && !seenIds.has(m.id)) {
        seenIds.add(m.id);
        merged.push(m);
      }
    }
    for (const entry of getUnifiedCatalogEntriesSync()) {
      if (
        entry.mapCatalogItem &&
        !entry.mapCatalogItem.isOnlineTopo &&
        !seenIds.has(entry.mapCatalogItem.id)
      ) {
        seenIds.add(entry.mapCatalogItem.id);
        merged.push(entry.mapCatalogItem);
      }
    }
    return merged;
  }, [allMaps, unifiedCatalogTick, offlineTilePacks]);
  const hasAnyActiveMap = Boolean(activeOnlineMap !== null || activeRasterMap !== null);
  const activeHeaderMapLabel =
    activeRasterMap && activeOnlineMap
      ? `${activeRasterMap.title} + ${activeOnlineMap.title.split(' ')[0]}`
      : activeRasterMap
      ? activeRasterMap.title
      : activeOnlineMap
      ? activeOnlineMap.title
      : isMapLoaded && activeMapItem
      ? activeMapItem.title
      : 'Pilih Peta';
  const mobileToolbarSpec = computeHeaderMobileToolbarSpec(isPrintModeActive);

  return (
    <>
      <header
        ref={headerRef}
        data-testid="compact-single-header"
        style={{ position: 'relative', zIndex: 1000 }}
        className="relative w-full max-w-full h-12 bg-white/95 border-b border-slate-200/90 px-1.5 sm:px-3 flex items-center justify-between z-[1000] select-none shadow-2xs shrink-0 gap-1"
      >
        {/* 1. LEFT: Compact Brand & Active Map Switcher */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 min-w-0">
          <div className="flex items-center gap-1.5 px-1.5 sm:px-2 py-1 bg-white border border-red-200 rounded-lg shadow-2xs shrink-0">
            <img
              src="/landnav.png"
              alt="LANDNAV LAB"
              className="w-4 h-4 sm:w-5 sm:h-5 object-contain rounded shrink-0"
            />
            <span className="hidden sm:inline font-black text-xs tracking-tight text-slate-900 whitespace-nowrap">
              LANDNAV <span className="text-red-600">LAB</span>
            </span>
          </div>

          {/* Active Map Selector Tab */}
          <div className="relative min-w-0">
            <button
              type="button"
              data-testid="header-active-map-btn"
              onClick={() =>
                setOpenTabDropdown((prev) => (prev === 'map' ? null : 'map'))
              }
              title="Pilih Basemap Peta Online & Overlay Peta Raster"
              className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs transition-all cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  hasAnyActiveMap ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              <span className="font-bold text-slate-800 truncate max-w-[44px] sm:max-w-[180px]">
                {activeHeaderMapLabel}
              </span>
              <ChevronDown
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 shrink-0 transition-transform ${
                  openTabDropdown === 'map' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openTabDropdown === 'map' && (
              <div
                data-testid="header-map-selector-dropdown"
                style={{ zIndex: 1100 }}
                className="absolute left-0 mt-1.5 w-88 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[1100] overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
              >
                <div className="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-700">
                  <span className="font-bold flex items-center gap-1.5 text-slate-900">
                    <MapIcon className="w-3.5 h-3.5 text-emerald-600" />
                    Basemap Online & Overlay Raster
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {activeOnlineMap && activeRasterMap
                      ? 'Dual Layer Aktif'
                      : activeRasterMap
                      ? 'Hanya Raster'
                      : activeOnlineMap
                      ? 'Hanya Basemap'
                      : 'Kosong'}
                  </span>
                </div>

                <div className="max-h-[72vh] overflow-y-auto p-2 space-y-2.5">
                  {/* SECTION 1: PETA RASTER (OVERLAY - Z-INDEX TINGGI) */}
                  <div className="space-y-1">
                    <div className="px-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      <span>1. Peta Raster (Overlay • Z-Index Atas)</span>
                      <span className="font-mono text-[9px] text-slate-500">
                        {activeRasterMap ? 'AKTIF' : 'NULL'}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="select-raster-map-null"
                      onClick={() => {
                        onSelectRasterMap(null);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center justify-between text-xs transition-all ${
                        activeRasterMap === null
                          ? 'bg-slate-100 border border-slate-300 text-slate-900 font-bold'
                          : 'hover:bg-slate-50 text-slate-600 border border-transparent'
                      }`}
                    >
                      <span>Tidak Ada Peta Raster (Null)</span>
                      {activeRasterMap === null && (
                        <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                      )}
                    </button>

                    {rasterCatalogMaps.map((m) => {
                      const isSelected = Boolean(activeRasterMap && m.id === activeRasterMap.id);
                      const isConfirmingDelete = pendingDeleteMapId === m.id;
                      const isTilePack = Boolean(m.isOfflineTilePack);
                      const tilePackBadgeLabel = isTilePack
                        ? formatOfflineTilePackBadge(m.minNativeZoom, m.maxNativeZoom)
                        : 'OVERLAY';
                      return (
                        <div
                          key={m.id}
                          className={`w-full p-2 rounded-xl flex items-center justify-between gap-2 text-xs transition-all ${
                            isSelected
                              ? isTilePack
                                ? 'bg-emerald-50 border border-emerald-300 text-slate-900 shadow-2xs'
                                : 'bg-amber-50 border border-amber-300 text-slate-900 shadow-2xs'
                              : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                          }`}
                        >
                          <button
                            type="button"
                            data-testid={`select-raster-map-${m.id}`}
                            onClick={() => {
                              setPendingDeleteMapId(null);
                              onSelectRasterMap(m);
                            }}
                            className="flex-1 min-w-0 text-left overflow-hidden cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold truncate">{m.title}</span>
                              <span
                                data-testid={
                                  isTilePack
                                    ? `header-tile-pack-badge-${m.id}`
                                    : undefined
                                }
                                className={`shrink-0 text-[9px] px-1 py-0.2 rounded font-bold font-mono border ${
                                  isTilePack
                                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                    : 'bg-amber-100 border-amber-300 text-amber-800'
                                }`}
                              >
                                {tilePackBadgeLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 min-w-0">
                              <span className="truncate">{m.subtitle}</span>
                              {isTilePack && m.fileSizeLabel && (
                                <span className="shrink-0 font-mono font-bold text-emerald-700">
                                  {m.fileSizeLabel}
                                </span>
                              )}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {isConfirmingDelete ? (
                              <div
                                className="flex items-center gap-1 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[10px] font-bold text-rose-700">Hapus?</span>
                                <button
                                  type="button"
                                  data-testid={`confirm-header-delete-map-${m.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(null);
                                    const packIdToDelete = m.offlineTilePackId || m.id;
                                    deleteCustomMap(m.id);
                                    void deleteMapFromUnifiedCatalog(m.id);
                                    void deleteTilePack(packIdToDelete).then(() => {
                                      clearOfflinePackTileImageCache(packIdToDelete);
                                      setOfflineTilePacks((prev) =>
                                        prev.filter((p) => p.id !== packIdToDelete && p.id !== m.id)
                                      );
                                      if (typeof window !== 'undefined') {
                                        window.dispatchEvent(
                                          new CustomEvent('landnav:offline-tile-packs-updated')
                                        );
                                      }
                                    });
                                    if (isSelected) {
                                      onSelectRasterMap(null);
                                    }
                                    onDeleteMap?.(m.id);
                                  }}
                                  className="shrink-0 px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Ya
                                </button>
                                <button
                                  type="button"
                                  data-testid={`cancel-header-delete-map-${m.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(null);
                                  }}
                                  className="shrink-0 px-1.5 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <>
                                {onEditGeoreferenceMap && !isTilePack && (
                                  <button
                                    type="button"
                                    data-testid={`header-edit-georef-map-${m.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenTabDropdown(null);
                                      onEditGeoreferenceMap(m);
                                    }}
                                    title="Edit Georeference / Re-Rectify peta ini di Studio Georeferensi"
                                    className="hidden lg:flex shrink-0 px-1.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-600 border border-violet-300 text-violet-800 hover:text-white text-[10px] font-bold items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Crosshair className="w-3 h-3" />
                                    <span>Edit / Re-Rectify</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  data-testid={`header-delete-map-${m.id}`}
                                  aria-label={`Hapus Peta ${m.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteMapId(m.id);
                                  }}
                                  title={`Hapus Peta "${m.title}" dari Katalog`}
                                  className="shrink-0 p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 border border-rose-200 text-rose-600 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                {isSelected && (
                                  <Check
                                    className={`w-4 h-4 shrink-0 ${
                                      isTilePack ? 'text-emerald-600' : 'text-amber-600'
                                    }`}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Real-Time Raster Opacity Slider inside Map Dropdown when Raster Map is Active */}
                    {activeRasterMap && (
                      <div className="mt-1 p-2 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
                        <div className="flex items-center justify-between text-[10.5px] font-bold text-amber-900">
                          <span>Opacity / Transparansi Peta Raster</span>
                          <span
                            data-testid="dropdown-raster-opacity-value"
                            className="font-mono px-1.5 py-0.2 rounded bg-white border border-amber-300 text-amber-800"
                          >
                            {Math.round(rasterOpacity * 100)}% ({rasterOpacity.toFixed(2)})
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label="Opacity / Transparansi Peta Raster"
                          data-testid="dropdown-raster-opacity-slider"
                          min="0"
                          max="1"
                          step="0.01"
                          value={rasterOpacity}
                          onChange={(e) => onChangeRasterOpacity( parseFloat(e.target.value) )}
                          className="w-full accent-amber-600 cursor-pointer h-1.5 bg-amber-200 rounded-lg"
                        />
                      </div>
                    )}
                  </div>

                  <div className="h-px bg-slate-200" />

                  {/* SECTION 2: PETA ONLINE (MUTUALLY EXCLUSIVE BASEMAP - Z-INDEX TERENDAH) */}
                  <div className="space-y-1.5">
                    <div className="px-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      <span>2. Peta Online (Basemap • Hanya 1 Aktif)</span>
                      <span className="font-mono text-[9px] text-slate-500">
                        {activeOnlineMap ? activeOnlineMap.onlineTileProvider?.toUpperCase() : 'NULL'}
                      </span>
                    </div>

                    <select
                      aria-label="Pilih Basemap Peta Online"
                      data-testid="left-dropdown-online-map-select"
                      value={activeOnlineMap?.id || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          onSelectOnlineMap(null);
                        } else {
                          const found = onlineCatalogMaps.find((m) => m.id === val);
                          if (found) onSelectOnlineMap(found);
                        }
                      }}
                      className="w-full bg-emerald-50/60 border border-emerald-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      <option value="">-- Tidak Ada Peta Online (Null) --</option>
                      {onlineCatalogMaps.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      data-testid="select-online-map-null"
                      onClick={() => {
                        onSelectOnlineMap(null);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center justify-between text-xs transition-all ${
                        activeOnlineMap === null
                          ? 'bg-slate-100 border border-slate-300 text-slate-900 font-bold'
                          : 'hover:bg-slate-50 text-slate-600 border border-transparent'
                      }`}
                    >
                      <span>Tidak Ada Peta Online (Null)</span>
                      {activeOnlineMap === null && (
                        <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                      )}
                    </button>

                    {onlineCatalogMaps.map((m) => {
                      const isSelected = Boolean(activeOnlineMap && m.id === activeOnlineMap.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`select-online-map-${m.id}`}
                          onClick={() => {
                            onSelectOnlineMap(m);
                          }}
                          className={`w-full text-left p-2 rounded-xl flex items-center justify-between text-xs transition-all ${
                            isSelected
                              ? 'bg-emerald-50 border border-emerald-300 text-slate-900 shadow-2xs'
                              : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                          }`}
                        >
                          <div className="overflow-hidden mr-2">
                            <div className="font-bold truncate flex items-center gap-1.5">
                              <span>{m.title}</span>
                              <span className="text-[9px] bg-emerald-100 border border-emerald-300 text-emerald-800 px-1 py-0.2 rounded font-bold font-mono">
                                BASEMAP
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {m.subtitle}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-2 border-t border-slate-100 bg-slate-50 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onOpenMapManager();
                    }}
                    className="w-full py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Kelola Katalog & Tambah Peta...</span>
                  </button>
                  {onClearCacheAndGarbage && (
                    <button
                      type="button"
                      data-testid="header-dropdown-clear-cache-btn"
                      onClick={() => {
                        onClearCacheAndGarbage();
                        setOpenTabDropdown(null);
                      }}
                      title="Pindai katalog peta, hapus entri hantu/kosong, cabut Blob URL kadaluarsa, dan bersihkan data spasial korup"
                      className="w-full py-1.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Bersihkan Cache / Hapus Sampah</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. CENTER: Scrollable Secondary Map Tools Section */}
        <div
          role="menubar"
          aria-label="Tab Menu Utama Header"
          data-testid="header-scrollable-tools"
          className={mobileToolbarSpec.scrollableToolsClassName}
        >
          {/* Map Interaction Tools moved to Floating Vertical Left Side Menu (LeftMapToolsMenu) */}

          {/* TAB 2: DATA (SAVED WAYPOINTS, ROUTES, TRACKLOGS & AREAS) */}
          <button
            type="button"
            data-testid="header-data-gpx-kml-btn"
            id="header-btn-data-gpx-kml"
            onClick={() => {
              setOpenTabDropdown(null);
              const targetTab =
                activeTool === 'draw_route' ||
                activeTool === 'route_cut' ||
                activeTool === 'route_split' ||
                activeTool === 'route_divide'
                  ? 'routes'
                  : activeTool === 'draw_area'
                  ? 'areas'
                  : 'waypoints';
              onOpenFeatureManager(targetTab);
            }}
            title="Data Tersimpan: Titik (Waypoint), Garis (Rute/Tracklog), Area, serta Impor & Ekspor GPX/KML/KMZ/GeoJSON"
            className="shrink-0 px-2 sm:px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 active:bg-yellow-500 text-slate-950 border-2 border-amber-500 text-[11px] font-black flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shadow-xs cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-slate-950 shrink-0" />
            <span>Data</span>
          </button>

          {/* TAB 3: PROTRACTOR & ROMER (Strictly Desktop-Only: Hidden & Disabled on Smartphones / Mobile Web / Capacitor Android APK) */}
          {isDesktopLearningAllowed && (
            <div
              data-testid="header-protractor-desktop-guard"
              className="hidden lg:flex items-center shrink-0"
            >
              <button
                type="button"
                data-testid="header-tab-protractor"
                onClick={() => {
                  if (!isDesktopLearningAllowed) return;
                  if (!romerVisible) {
                    onCenterRomer();
                  } else {
                    setRomerVisible(false);
                  }
                }}
                title="Tampilkan / Sembunyikan Protractor.png di Atas Peta"
                className={`hidden lg:flex px-1.5 sm:px-2 py-1.5 rounded-xl sm:rounded-r-none text-[11px] font-bold items-center gap-1 transition-all border whitespace-nowrap ${
                  romerVisible
                    ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-slate-700 hover:bg-amber-50/60 border-slate-200'
                }`}
              >
                <Compass
                  className={`w-3.5 h-3.5 shrink-0 ${
                    romerVisible ? 'text-white' : 'text-amber-500'
                  }`}
                />
                <span className="hidden sm:inline">Protractor</span>
                <span
                  className={`hidden sm:inline px-1 py-0.2 rounded text-[9px] font-mono font-bold ${
                    romerVisible
                      ? 'bg-white text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {romerVisible ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                data-testid="header-tab-protractor-menu-btn"
                onClick={() => {
                  if (!isDesktopLearningAllowed) return;
                  setIsProtractorMenuOpen((prev) => !prev);
                }}
                title="Pengaturan Mode Belajar Protractor (Sudut & Koordinat UTM)"
                className={`hidden lg:flex px-1.5 py-1.5 rounded-r-xl -ml-px text-[11px] font-bold border transition-all ${
                  isProtractorMenuOpen
                    ? 'bg-amber-600 text-white border-amber-600'
                    : romerVisible
                    ? 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    isProtractorMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {romerVisible && (
                <button
                  type="button"
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      isLockedToKarvak: !prev.isLockedToKarvak,
                      showKarvakGuide: !prev.isLockedToKarvak ? true : prev.showKarvakGuide,
                    }))
                  }
                  title="Kunci / Buka Kunci Ukuran Protractor terhadap Karvak Peta"
                  className={`hidden lg:flex ml-1 p-1.5 rounded-xl border text-xs font-bold transition-all ${
                    romerState.isLockedToKarvak
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-amber-500 text-white border-amber-600 animate-pulse'
                  }`}
                >
                  {romerState.isLockedToKarvak ? (
                    <Unlock className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-white" />
                  )}
                </button>
              )}
            </div>
          )}

          {/* TAB 4: LAYER MANAGER & DATUM */}
          <div className="relative flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="header-tab-layers"
              onClick={() =>
                setOpenTabDropdown((prev) => (prev === 'layers' ? null : 'layers'))
              }
              title="Layer Manager: Kelola Grid Geodesi, Vektor KML/KMZ, Rute/Area & Datum Geodesi"
              className={`px-1.5 sm:px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                openTabDropdown === 'layers'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="hidden xl:inline">Layer</span>
            </button>

            {openTabDropdown === 'layers' && (
              <div
                data-testid="header-layers-dropdown-menu"
                aria-label="Layer Manager"
                style={{ zIndex: 1100 }}
                className="fixed top-14 right-2 left-2 sm:left-auto sm:right-4 w-auto sm:w-80 max-w-[95vw] max-h-[75vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl p-3 shadow-2xl z-[1100] text-xs text-slate-700 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150"
              >
                {/* COMPACT LAYER MANAGER HEADER */}
                <div className="pb-2 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <Layers className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Layer Manager</span>
                  </div>

                  <button
                    type="button"
                    data-testid="layer-manager-datum-badge"
                    onClick={onToggleDatum}
                    title="Ganti Datum Geodesi (WGS84 / DGN95)"
                    className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold cursor-pointer transition-colors"
                  >
                    {currentDatum}
                  </button>
                </div>

                {/* GRID GEODESI & VEKTOR TAKTIS */}
                <div className="space-y-1">
                  <div
                    data-testid="layer-manager-grids-heading"
                    className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    GRID GEODESI &amp; VEKTOR TAKTIS
                  </div>
                  <label className="flex items-center justify-between cursor-pointer font-semibold text-emerald-800 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Grid UTM</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-neatline-grid"
                      checked={Boolean(layers.showNeatlineGrid)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showNeatlineGrid: checked }));
                      }}
                      className="rounded accent-emerald-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer font-semibold text-sky-800 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Graticule Lat/Lon</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-graticule"
                      checked={Boolean(layers.showGraticule)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showGraticule: checked }));
                      }}
                      className="rounded accent-sky-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer font-semibold text-amber-800 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Kontur Topografi (DEM)</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-contour-overlay"
                      checked={Boolean(layers.showContourOverlay)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showContourOverlay: checked }));
                      }}
                      className="rounded accent-amber-700 cursor-pointer"
                    />
                  </label>
                  {(() => {
                    const isDesktopPwa =
                      typeof window !== 'undefined' &&
                      window.innerWidth >= 1024 &&
                      !(typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()) &&
                      !(typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
                    if (!isDesktopPwa) return null;
                    return (
                      <div className="border-t border-slate-200 pt-1.5 mt-1.5 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700 px-1">
                          Desktop PWA Overlays
                        </div>
                        <label className="flex items-center justify-between cursor-pointer font-semibold text-purple-900 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                          <span>Terrain Hillshade Overlay</span>
                          <input
                            type="checkbox"
                            data-testid="layer-checkbox-terrain-hillshade"
                            checked={Boolean(layers.showTerrainHillshadeOverlay)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setLayers((prev) => ({ ...prev, showTerrainHillshadeOverlay: checked }));
                            }}
                            className="rounded accent-purple-600 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between cursor-pointer font-semibold text-emerald-900 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                          <span>Waymarked Trails (Hiking)</span>
                          <input
                            type="checkbox"
                            data-testid="layer-checkbox-waymarked-trails"
                            checked={Boolean(layers.showWaymarkedTrailsOverlay)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setLayers((prev) => ({ ...prev, showWaymarkedTrailsOverlay: checked }));
                            }}
                            className="rounded accent-emerald-600 cursor-pointer"
                          />
                        </label>
                      </div>
                    );
                  })()}
                  <label className="flex items-center justify-between cursor-pointer py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Pin Waypoint &amp; Landmark</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-waypoints"
                      checked={Boolean(layers.showWaypoints)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showWaypoints: checked }));
                      }}
                      className="rounded accent-blue-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Vektor KML/KMZ &amp; Rute/Area</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-kml"
                      checked={Boolean(layers.showKmlVectors)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showKmlVectors: checked }));
                      }}
                      className="rounded accent-blue-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer font-semibold text-rose-700 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                    <span>Tracklog &amp; Rute GPX</span>
                    <input
                      type="checkbox"
                      data-testid="layer-checkbox-gpx"
                      checked={layers.showGpxLayer !== false}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLayers((prev) => ({ ...prev, showGpxLayer: checked }));
                      }}
                      className="rounded accent-rose-600 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* TAB 4B: OFFLINE MANAGER (DOWNLOAD AREA) */}
          {onOpenOfflineManager && (
            <button
              type="button"
              data-testid="header-offline-manager-btn"
              onClick={onOpenOfflineManager}
              title="Offline Manager: Gambar Bounding Box & Download Tile Peta Offline (Zoom 12–16)"
              className="shrink-0 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Offline Manager</span>
            </button>
          )}

          {/* TAB 6: MENU UTILITAS LENGKAP */}
          <div className="relative shrink-0">
            <button
              type="button"
              data-testid="header-tab-more"
              onClick={() =>
                setOpenTabDropdown((prev) => (prev === 'more' ? null : 'more'))
              }
              title="Menu Utilitas Lengkap (Inspektur Koordinat, Georeferensi, Katalog Peta, Buka File, Latihan Romer, Panduan)"
              className="px-1.5 sm:px-2 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <MoreHorizontal className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            {openTabDropdown === 'more' && (
              <div
                style={{ zIndex: 1100 }}
                className="fixed top-13 right-2 left-2 sm:left-auto sm:right-3 sm:w-72 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[1100] text-xs space-y-1 animate-in fade-in slide-in-from-top-1 duration-150 whitespace-normal"
              >
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-600">
                  Data Taktis & Koordinat
                </div>
                {onOpenProjectManager && (
                  <button
                    type="button"
                    data-testid="header-more-projects-btn"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onOpenProjectManager();
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-indigo-50 text-indigo-700 flex items-center gap-2 font-bold"
                  >
                    <FolderKanban className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Project Manager (Create, Save, Load, Delete)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenFeatureManager('waypoints');
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-amber-50 text-slate-800 flex items-center gap-2 font-semibold"
                >
                  <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Kelola Data: GPX, KML, KMZ, GeoJSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    if (onTogglePrintMode) {
                      onTogglePrintMode();
                    } else {
                      onOpenCropPrintModal?.();
                    }
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-amber-50 text-amber-700 flex items-center gap-2 font-bold"
                >
                  <Printer className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Cetak Peta A4 & A3 (Skala 1:25.000)</span>
                </button>
                {onOpenGpsTelemetry && (
                  <button
                    type="button"
                    data-testid="header-more-gps-telemetry-btn"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onOpenGpsTelemetry();
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-sky-50 text-sky-700 flex items-center gap-2 font-semibold"
                  >
                    <Radio className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>Telemetri GPS &amp; Sinyal (HDOP, Satelit)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenCoordinateInspector();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-sky-50 text-sky-700 flex items-center gap-2 font-semibold"
                >
                  <Crosshair className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Inspektur Koordinat (DMS & UTM)</span>
                </button>
                {onOpenDeclinationCalculator && (
                  <button
                    type="button"
                    data-testid="header-more-declination-calc-btn"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onOpenDeclinationCalculator();
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-amber-50 text-amber-800 flex items-center gap-2 font-semibold"
                  >
                    <Compass className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Kalkulator Deklinasi &amp; GMA</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onToggleDatum();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-emerald-50 text-emerald-700 flex items-center gap-2 font-semibold"
                >
                  <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Ganti Datum: {currentDatum} (WGS84 / DGN95)</span>
                </button>
                <div className="h-px bg-slate-100 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenMapManager();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-100 text-slate-700 flex items-center gap-2 font-medium"
                >
                  <MapIcon className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Kelola Katalog Peta</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenImportModal();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-100 text-slate-700 flex items-center gap-2 font-medium"
                >
                  <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Buka File (PDF, TIFF, GPX, KML/KMZ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenSimulatorModal();
                  }}
                  className="hidden lg:flex w-full text-left p-2 rounded-xl hover:bg-slate-100 text-slate-700 items-center gap-2 font-medium"
                >
                  <GraduationCap className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Simulasi Latihan Romer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabDropdown(null);
                    onOpenPythonModal();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-100 text-slate-700 flex items-center gap-2 font-medium"
                >
                  <Code2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Kode Desktop Python PyQt</span>
                </button>
                <div className="h-px bg-slate-100 my-1" />
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onResetView();
                    }}
                    className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center gap-1.5 font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTabDropdown(null);
                      onOpenHelpModal();
                    }}
                    className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center gap-1.5 font-semibold"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Panduan</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* In-App PWA Install Button */}
          <PWAInstallButton />
        </div>

        {/* 3. RIGHT: Pinned High-Priority Print (Cetak) Button & Far-Right Settings (⚙️) Icon Button */}
        <div
          data-testid="header-pinned-print-container"
          className={mobileToolbarSpec.pinnedPrintContainerClassName}
        >
          <button
            type="button"
            data-testid="header-tab-print"
            onClick={() => {
              if (onTogglePrintMode) {
                onTogglePrintMode();
              } else {
                onOpenCropPrintModal?.();
              }
            }}
            title="Cetak Peta: Tampilkan Bounding Box Area Cetak (Proporsi A4 / A3) di Atas Peta Utama"
            className={mobileToolbarSpec.pinnedPrintButtonClassName}
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Cetak Peta</span>
            <span className="sm:hidden text-[10px]">Cetak</span>
            {isPrintModeActive && (
              <span className="hidden sm:inline px-1 py-0.2 rounded text-[8.5px] bg-white text-amber-900 font-extrabold uppercase ml-0.5 animate-pulse">
                ON
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="header-settings-btn"
            aria-label={t('Settings')}
            title={`${t('Settings')} (⚙️)`}
            onClick={() => {
              setOpenTabDropdown(null);
              setIsSettingsOpen(true);
            }}
            className="shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 border border-slate-200 text-slate-700 hover:text-slate-950 flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          </button>
        </div>
      </header>

      {/* Gaia-Style Dark Settings Modal / Drawer */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          setSettingsFocusSection(null);
        }}
        initialFocusSection={settingsFocusSection}
        onClearInMemoryTileCache={() => openTopoTileCache.clear()}
      />

      {/* Full Interactive Popover / Modal for Protractor (protractor.png) — Strictly Desktop-Only */}
      {isDesktopLearningAllowed && (
        <ProtractorTopMenu
          isOpen={isProtractorMenuOpen}
          onClose={() => setIsProtractorMenuOpen(false)}
          romerState={romerState}
          setRomerState={setRomerState}
          romerReading={romerReading}
          romerLatLon={romerLatLon}
          protractorAngleData={protractorAngleData}
          onSnapToGrid={onSnapToGrid}
          onCenterRomer={onCenterRomer}
          waypoints={waypoints}
          onJumpToWaypoint={onJumpToWaypoint}
        />
      )}
    </>
  );
};
