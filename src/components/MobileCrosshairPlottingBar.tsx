import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, X } from 'lucide-react';
import { ActiveTool } from '../types/map';
import { RoutingMode } from '../services/routingService';
import { WaypointPhotoGallery } from './WaypointPhotoGallery';
import {
  getWaypointPhotos,
  WAYPOINT_PHOTOS_CHANGED_EVENT,
} from '../services/waypointPhotoStorage';

export type CrosshairPlottingMode = 'waypoint' | 'route' | 'area';

export interface CrosshairRoutingModePillMeta {
  mode: RoutingMode;
  icon: string;
  label: 'Trail ⇄' | 'Lurus ⇄' | 'Road ⇄';
  fullLabel: string;
  pillClassName: string;
}

/**
 * Cycles cleanly through the 3 existing route modes in exact order:
 * 1) Snap to Trail ('trail') -> 2) Garis Lurus ('straight') -> 3) Snap to Road ('road') -> 1) Snap to Trail ('trail')
 */
export function getNextCrosshairRoutingMode(currentMode: RoutingMode): RoutingMode {
  if (currentMode === 'trail') return 'straight';
  if (currentMode === 'straight') return 'road';
  return 'trail';
}

export function getCrosshairRoutingModePillMeta(mode: RoutingMode): CrosshairRoutingModePillMeta {
  if (mode === 'straight') {
    return {
      mode: 'straight',
      icon: '📏',
      label: 'Lurus ⇄',
      fullLabel: 'Garis Lurus',
      pillClassName:
        'bg-amber-950 hover:bg-amber-900 active:bg-amber-800 border-amber-500 text-amber-300',
    };
  }
  if (mode === 'road') {
    return {
      mode: 'road',
      icon: '🚗',
      label: 'Road ⇄',
      fullLabel: 'Snap to Road',
      pillClassName:
        'bg-sky-950 hover:bg-sky-900 active:bg-sky-800 border-sky-500 text-sky-300',
    };
  }
  return {
    mode: 'trail',
    icon: '🥾',
    label: 'Trail ⇄',
    fullLabel: 'Snap to Trail',
    pillClassName:
      'bg-emerald-950 hover:bg-emerald-900 active:bg-emerald-800 border-emerald-500 text-emerald-300',
  };
}

export interface CrosshairPlottingBarState {
  isActive: boolean;
  mode: CrosshairPlottingMode | null;
  pointCount: number;
  distanceMeters: number;
  formattedDistance: string;
  statusText: string;
  canUndo: boolean;
  canFinish: boolean;
}

export interface BoundingRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Detects whether the current device is a mobile/touch PWA or Capacitor Android APK.
 * Uses the exact required detection rule:
 * `const isTouchOrNative = Capacitor.isNativePlatform() || window.matchMedia('(pointer: coarse)').matches;`
 */
export function detectIsTouchOrNative(): boolean {
  if (typeof window === 'undefined') {
    return typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function'
      ? Capacitor.isNativePlatform()
      : false;
  }
  const winOverride = (
    window as unknown as { __LANDNAV_FORCE_TOUCH_OR_NATIVE__?: boolean }
  ).__LANDNAV_FORCE_TOUCH_OR_NATIVE__;
  if (typeof winOverride === 'boolean') {
    return winOverride;
  }
  const isTouchOrNative =
    Capacitor.isNativePlatform() || window.matchMedia('(pointer: coarse)').matches;
  return isTouchOrNative;
}

export function isCrosshairPlottingTool(
  tool: ActiveTool
): tool is 'add_waypoint' | 'draw_route' | 'draw_area' {
  return tool === 'add_waypoint' || tool === 'draw_route' || tool === 'draw_area';
}

export function formatCrosshairPlottingDistance(distanceMeters: number): string {
  const safeMeters = Number.isFinite(distanceMeters) ? Math.max(0, distanceMeters) : 0;
  return `${(safeMeters / 1000).toFixed(2).replace('.', ',')} km`;
}

export function computeCrosshairPlottingBarState(params: {
  activeTool: ActiveTool;
  stagedWaypointCount: number;
  routePointCount: number;
  routeDistanceMeters: number;
  areaPointCount: number;
}): CrosshairPlottingBarState {
  const {
    activeTool,
    stagedWaypointCount,
    routePointCount,
    routeDistanceMeters,
    areaPointCount,
  } = params;

  if (activeTool === 'add_waypoint') {
    const count = Math.max(0, Math.floor(stagedWaypointCount));
    return {
      isActive: true,
      mode: 'waypoint',
      pointCount: count,
      distanceMeters: 0,
      formattedDistance: '0 m',
      statusText: `Waypoint · ${count} titik`,
      canUndo: count > 0,
      canFinish: count >= 1,
    };
  }

  if (activeTool === 'draw_route') {
    const count = Math.max(0, Math.floor(routePointCount));
    const safeDist = Number.isFinite(routeDistanceMeters) ? Math.max(0, routeDistanceMeters) : 0;
    const formattedDistance = formatCrosshairPlottingDistance(safeDist);
    return {
      isActive: true,
      mode: 'route',
      pointCount: count,
      distanceMeters: safeDist,
      formattedDistance,
      statusText: `Rute · ${count} titik · ${formattedDistance}`,
      canUndo: count > 0,
      canFinish: count >= 2,
    };
  }

  if (activeTool === 'draw_area') {
    const count = Math.max(0, Math.floor(areaPointCount));
    return {
      isActive: true,
      mode: 'area',
      pointCount: count,
      distanceMeters: 0,
      formattedDistance: '0 m',
      statusText: `Area · ${count} titik`,
      canUndo: count > 0,
      canFinish: count >= 3,
    };
  }

  return {
    isActive: false,
    mode: null,
    pointCount: 0,
    distanceMeters: 0,
    formattedDistance: '0 m',
    statusText: '',
    canUndo: false,
    canFinish: false,
  };
}

/**
 * Resolves the exact visual screen center `(cx, cy)` of the red center crosshair DOM element
 * relative to the map container's `getBoundingClientRect()`, falling back to the map container center
 * (`map.getCenter()`) only if the crosshair DOM rect is unavailable.
 */
export function resolveVisualCrosshairContainerPoint(
  containerRect: BoundingRectLike | null | undefined,
  crosshairRect: BoundingRectLike | null | undefined
): { cx: number; cy: number; usedCrosshairDomRect: boolean } {
  const containerW =
    containerRect && Number.isFinite(containerRect.width) && containerRect.width > 0
      ? containerRect.width
      : 1280;
  const containerH =
    containerRect && Number.isFinite(containerRect.height) && containerRect.height > 0
      ? containerRect.height
      : 720;

  if (
    containerRect &&
    containerRect.width > 0 &&
    containerRect.height > 0 &&
    crosshairRect &&
    Number.isFinite(crosshairRect.left) &&
    Number.isFinite(crosshairRect.top) &&
    Number.isFinite(crosshairRect.width) &&
    Number.isFinite(crosshairRect.height) &&
    (crosshairRect.width > 0 || crosshairRect.height > 0)
  ) {
    const cx = crosshairRect.left + crosshairRect.width / 2 - containerRect.left;
    const cy = crosshairRect.top + crosshairRect.height / 2 - containerRect.top;
    if (
      Number.isFinite(cx) &&
      Number.isFinite(cy) &&
      cx >= 0 &&
      cx <= containerW &&
      cy >= 0 &&
      cy <= containerH
    ) {
      return { cx, cy, usedCrosshairDomRect: true };
    }
  }

  return {
    cx: containerW / 2,
    cy: containerH / 2,
    usedCrosshairDomRect: false,
  };
}

export interface MobileCrosshairPlottingBarProps {
  activeTool: ActiveTool;
  stagedWaypointCount: number;
  activeStagedWaypointId?: string | null;
  activeStagedWaypointName?: string | null;
  routePointCount: number;
  routeDistanceMeters: number;
  areaPointCount: number;
  isRouteSegmentLoading?: boolean;
  routingMode?: RoutingMode;
  onChangeRoutingMode?: (nextMode: RoutingMode) => void;
  onCancel: () => void;
  onUndo: () => void;
  onAddPointAtCrosshair: () => void;
  onFinish: () => void;
}

const MobileCrosshairPlottingBarComponent: React.FC<MobileCrosshairPlottingBarProps> = ({
  activeTool,
  stagedWaypointCount,
  activeStagedWaypointId = null,
  activeStagedWaypointName = null,
  routePointCount,
  routeDistanceMeters,
  areaPointCount,
  isRouteSegmentLoading = false,
  routingMode = 'trail',
  onChangeRoutingMode,
  onCancel,
  onUndo,
  onAddPointAtCrosshair,
  onFinish,
}) => {
  const [isWaypointPhotoDrawerOpen, setIsWaypointPhotoDrawerOpen] = useState(false);
  const [stagedPhotoCount, setStagedPhotoCount] = useState(0);

  const barState = computeCrosshairPlottingBarState({
    activeTool,
    stagedWaypointCount,
    routePointCount,
    routeDistanceMeters,
    areaPointCount,
  });

  useEffect(() => {
    if (barState.mode !== 'waypoint' || !activeStagedWaypointId) {
      setIsWaypointPhotoDrawerOpen(false);
      setStagedPhotoCount(0);
      return;
    }
    let cancelled = false;
    const syncCount = () => {
      void getWaypointPhotos(activeStagedWaypointId)
        .then((list) => {
          if (!cancelled) {
            setStagedPhotoCount(list.length);
          }
        })
        .catch(() => null);
    };
    syncCount();
    const handleChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ waypointId?: string }>).detail;
      if (!detail?.waypointId || detail.waypointId === activeStagedWaypointId) {
        syncCount();
      }
    };
    window.addEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    };
  }, [barState.mode, activeStagedWaypointId]);

  if (!barState.isActive || !barState.mode) {
    return null;
  }

  const routingModeMeta = getCrosshairRoutingModePillMeta(routingMode);

  const handleCycleRoutingMode = () => {
    if (!onChangeRoutingMode) return;
    onChangeRoutingMode(getNextCrosshairRoutingMode(routingMode));
  };

  return (
    <div
      data-testid="mobile-crosshair-plotting-bar"
      data-plotting-mode={barState.mode}
      data-routing-mode={barState.mode === 'route' ? routingMode : undefined}
      data-point-count={String(barState.pointCount)}
      data-can-undo={barState.canUndo ? 'true' : 'false'}
      data-can-finish={barState.canFinish ? 'true' : 'false'}
      data-interactive-ui="true"
      role="region"
      aria-label="Kontrol Plotting Presisi Crosshair"
      style={{ zIndex: 1000 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-[calc(100%-16px)] max-w-[388px] z-[1000] pointer-events-auto bg-slate-950 border border-slate-700 text-slate-100 rounded-2xl shadow-2xl px-3 py-2.5 select-none"
    >
      {/* Compact Waypoint Photo Drawer anchored cleanly above the crosshair plotting bar */}
      {isWaypointPhotoDrawerOpen &&
        barState.mode === 'waypoint' &&
        activeStagedWaypointId && (
          <div
            data-testid="crosshair-waypoint-photo-drawer"
            className="absolute bottom-full mb-2 left-0 right-0 max-h-[45vh] overflow-y-auto rounded-2xl bg-slate-950 border border-amber-500/60 shadow-2xl p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs font-bold text-amber-300 truncate">
                Foto {activeStagedWaypointName || 'Waypoint Aktif'}
              </span>
              <button
                type="button"
                data-testid="crosshair-waypoint-photo-drawer-close"
                aria-label="Tutup Panel Foto Waypoint"
                onClick={() => setIsWaypointPhotoDrawerOpen(false)}
                className="p-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <WaypointPhotoGallery
              waypointId={activeStagedWaypointId}
              waypointLabel={activeStagedWaypointName || undefined}
              compact
              onPhotoCountChange={setStagedPhotoCount}
            />
          </div>
        )}
      {/* Top compact status line */}
      <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              barState.mode === 'waypoint'
                ? 'bg-amber-400'
                : barState.mode === 'route'
                ? 'bg-cyan-400'
                : 'bg-orange-400'
            }`}
          />
          <span
            data-testid="crosshair-plotting-status-line"
            className="text-xs font-mono font-bold tracking-tight text-slate-100 truncate"
          >
            {barState.statusText}
          </span>
        </div>
        {barState.mode === 'route' ? (
          <button
            type="button"
            data-testid="crosshair-route-mode-cycle-pill"
            data-routing-mode={routingModeMeta.mode}
            aria-label={`Mode Rute Per Segmen: ${routingModeMeta.fullLabel}. Ketuk untuk mengganti mode segmen berikutnya.`}
            title={`Mode Segmen Berikutnya: ${routingModeMeta.fullLabel}`}
            onClick={handleCycleRoutingMode}
            className={`h-5 px-2 rounded-lg border text-[10px] font-mono font-bold leading-none inline-flex items-center gap-1 shrink-0 cursor-pointer ${routingModeMeta.pillClassName}`}
          >
            <span aria-hidden="true">{routingModeMeta.icon}</span>
            <span>{routingModeMeta.label}</span>
          </button>
        ) : barState.mode === 'waypoint' && activeStagedWaypointId ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="crosshair-waypoint-photo-toggle-btn"
              aria-expanded={isWaypointPhotoDrawerOpen}
              onClick={() => setIsWaypointPhotoDrawerOpen((prev) => !prev)}
              className={`h-6 px-2 rounded-lg border text-[10.5px] font-bold leading-none inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                isWaypointPhotoDrawerOpen || stagedPhotoCount > 0
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-600 text-amber-300'
              }`}
            >
              <Camera className="w-3 h-3 shrink-0" />
              <span>Foto{stagedPhotoCount > 0 ? ` (${stagedPhotoCount})` : ''}</span>
            </button>
          </div>
        ) : (
          <span className="text-[10px] font-mono text-slate-400 shrink-0">
            {isRouteSegmentLoading ? 'Memproses...' : 'Bidik Crosshair'}
          </span>
        )}
      </div>

      {/* Four crisp horizontal action buttons: Batal | Undo | + Titik | Selesai */}
      <div className="grid grid-cols-4 gap-1.5">
        {/* 1) Batal */}
        <button
          type="button"
          data-testid="crosshair-plotting-cancel-btn"
          aria-label="Batal Plotting"
          onClick={onCancel}
          className="h-9 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-700 border border-slate-700 text-rose-400 font-bold text-xs flex items-center justify-center cursor-pointer"
        >
          Batal
        </button>

        {/* 2) Undo */}
        <button
          type="button"
          data-testid="crosshair-plotting-undo-btn"
          aria-label="Undo Titik Terakhir"
          disabled={!barState.canUndo}
          onClick={onUndo}
          className={`h-9 px-2 rounded-xl border font-bold text-xs flex items-center justify-center ${
            barState.canUndo
              ? 'bg-slate-900 hover:bg-slate-800 active:bg-slate-700 border-slate-600 text-slate-100 cursor-pointer'
              : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
          }`}
        >
          Undo
        </button>

        {/* 3) + Titik (primary high-contrast accent button) */}
        <button
          type="button"
          data-testid="crosshair-plotting-add-point-btn"
          aria-label="+ Titik pada Crosshair"
          onClick={onAddPointAtCrosshair}
          className="h-9 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 border border-amber-300 text-slate-950 font-extrabold text-xs flex items-center justify-center shadow-md cursor-pointer"
        >
          + Titik
        </button>

        {/* 4) Selesai (green confirm button) */}
        <button
          type="button"
          data-testid="crosshair-plotting-finish-btn"
          aria-label="Selesai dan Simpan Plotting"
          disabled={!barState.canFinish}
          onClick={onFinish}
          className={`h-9 px-2 rounded-xl border font-extrabold text-xs flex items-center justify-center ${
            barState.canFinish
              ? 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 border-emerald-400 text-white shadow-md cursor-pointer'
              : 'bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed'
          }`}
        >
          Selesai
        </button>
      </div>
    </div>
  );
};

export const MobileCrosshairPlottingBar = React.memo(MobileCrosshairPlottingBarComponent);
