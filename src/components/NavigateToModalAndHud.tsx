import React from 'react';
import {
  Navigation2,
  Compass,
  MapPin,
  X,
  Square,
  Crosshair,
  ArrowUp,
  Mountain,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  RotateCw,
} from 'lucide-react';
import {
  NavigationTarget,
  NavigationTargetWithTelemetry,
  LiveNavigationHudTelemetry,
  DirectNavigationSlopeAnalysis,
  NavigateToPathMode,
  SafePathComputationResult,
  TacticalTurnGuidanceState,
  RouteTopographyAnalysis,
  formatSurfaceDistance3D,
  SAFE_PATH_SAFETY_DISCLAIMER,
  SLOPE_COLOR_SAFE_GREEN,
  SLOPE_COLOR_MEDIUM_YELLOW,
  SLOPE_COLOR_DANGER_RED,
} from '../utils/navigateToEngine';
import { NavigateToRoutingMode } from '../services/routingService';
import {
  useSettings,
  formatDistance,
  formatElevation,
} from '../services/settingsService';

interface NavigateToModalAndHudProps {
  isOpen: boolean;
  onClose: () => void;
  targets: NavigationTargetWithTelemetry[];
  activeTarget: NavigationTarget | null;
  liveTelemetry: LiveNavigationHudTelemetry | null;
  slopeAnalysis?: DirectNavigationSlopeAnalysis | null;
  topographyAnalysis?: RouteTopographyAnalysis | null;
  pathMode?: NavigateToPathMode;
  onChangePathMode?: (mode: NavigateToPathMode) => void;
  navRoutingMode?: NavigateToRoutingMode;
  onChangeNavRoutingMode?: (mode: NavigateToRoutingMode) => void;
  onRecalculateNavRoute?: () => void;
  isCalculatingSafePath?: boolean;
  isCalculatingNavRoute?: boolean;
  navRouteFallbackReason?: string | null;
  safePathResult?: SafePathComputationResult | null;
  turnGuidance?: TacticalTurnGuidanceState | null;
  isGpsActive: boolean;
  onSelectTarget: (target: NavigationTarget) => void;
  onStopNavigation: () => void;
  onOpenTargetListModal: () => void;
}

export const NavigateToModalAndHud: React.FC<NavigateToModalAndHudProps> = ({
  isOpen,
  onClose,
  targets,
  activeTarget,
  liveTelemetry,
  slopeAnalysis = null,
  topographyAnalysis = null,
  pathMode = 'direct',
  onChangePathMode,
  navRoutingMode,
  onChangeNavRoutingMode,
  onRecalculateNavRoute,
  isCalculatingSafePath = false,
  isCalculatingNavRoute = false,
  navRouteFallbackReason = null,
  safePathResult = null,
  turnGuidance = null,
  isGpsActive,
  onSelectTarget,
  onStopNavigation,
  onOpenTargetListModal,
}) => {
  const { settings } = useSettings();
  const activeUnits = settings.units;

  const effectiveNavMode: NavigateToRoutingMode =
    navRoutingMode ?? (pathMode === 'safe_path' ? 'safe_path' : 'straight');

  const isGuidedPolylineActive = Boolean(
    turnGuidance &&
      (effectiveNavMode === 'safe_path' ||
        effectiveNavMode === 'trail' ||
        effectiveNavMode === 'road')
  );

  const displayedRelativeBearingDeg =
    isGuidedPolylineActive && turnGuidance
      ? turnGuidance.relativeBearingToTurnDeg
      : liveTelemetry?.relativeBearingDeg ?? 0;

  const displayedTrueAzimuthDeg =
    isGuidedPolylineActive && turnGuidance
      ? turnGuidance.trueAzimuthToTurnDeg
      : liveTelemetry?.trueAzimuthDeg ?? 0;

  const displayedBackAzimuthDeg =
    isGuidedPolylineActive && turnGuidance
      ? turnGuidance.backAzimuthToTurnDeg
      : liveTelemetry?.backAzimuthDeg ?? 0;

  const displayedDistanceFormatted =
    isGuidedPolylineActive && turnGuidance
      ? formatDistance(turnGuidance.distanceToTurnMeters, activeUnits)
      : liveTelemetry
      ? formatDistance(liveTelemetry.distanceMeters, activeUnits)
      : topographyAnalysis && topographyAnalysis.totalDistance3D > 0
      ? formatSurfaceDistance3D(
          topographyAnalysis.hasElevationData
            ? topographyAnalysis.totalDistance3D
            : topographyAnalysis.totalDistance2D,
          topographyAnalysis.hasElevationData,
          activeUnits
        )
      : '-';

  const effectiveHasDangerSlope =
    effectiveNavMode === 'safe_path' && safePathResult?.success
      ? safePathResult.hasDangerSlope
      : Boolean(
          slopeAnalysis?.hasDangerSlope || topographyAnalysis?.hasDangerSlope
        );

  const effectiveHasElevationData =
    effectiveNavMode === 'safe_path' && safePathResult?.success
      ? safePathResult.hasElevationData
      : Boolean(
          slopeAnalysis?.hasElevationData || topographyAnalysis?.hasElevationData
        );

  const effectiveMaxSlopeDeg =
    effectiveNavMode === 'safe_path' && safePathResult?.success
      ? safePathResult.maxSlopeAngleDeg
      : slopeAnalysis?.maxSlopeAngleDeg ?? topographyAnalysis?.maxSlopeDeg ?? null;

  const handleSelectNavMode = (nextMode: NavigateToRoutingMode) => {
    if (onChangeNavRoutingMode) {
      onChangeNavRoutingMode(nextMode);
    } else if (onChangePathMode) {
      onChangePathMode(nextMode === 'safe_path' ? 'safe_path' : 'direct');
    }
  };

  return (
    <>
      {/* 1. LIVE "NAVIGATE TO" HUD (Displayed when navTarget is active) */}
      {activeTarget && liveTelemetry && (
        <div
          data-testid="navigate-to-hud"
          data-target-id={activeTarget.id}
          data-target-name={activeTarget.name}
          data-path-mode={pathMode}
          data-nav-routing-mode={effectiveNavMode}
          data-has-danger-slope={effectiveHasDangerSlope ? 'true' : 'false'}
          data-has-elevation-data={effectiveHasElevationData ? 'true' : 'false'}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          style={{ zIndex: 1004 }}
          className="absolute top-14 left-1/2 -translate-x-1/2 z-[1004] pointer-events-auto bg-neutral-900/95 border border-cyan-500/80 rounded-2xl shadow-2xl px-3.5 py-2 text-slate-100 flex flex-col gap-1.5 max-w-[95vw] sm:max-w-lg animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Top Row: Arrow + Target Info + Mode Toggle ([Direct] vs [Safe Path]) + Stop */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Live Relative Directional Arrow (Guides to Target in Direct mode, or Next Turn Waypoint in Safe Path mode) */}
            <div
              data-testid="navigate-to-hud-arrow-container"
              title={`Arah Relatif: ${Math.round(displayedRelativeBearingDeg)}° (Azimut Sejati: ${Math.round(displayedTrueAzimuthDeg)}°)`}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-inner ${
                pathMode === 'safe_path'
                  ? 'bg-emerald-500/20 border-emerald-400/70'
                  : 'bg-cyan-500/20 border-cyan-400/60'
              }`}
            >
              <ArrowUp
                data-testid="navigate-to-hud-directional-arrow"
                data-relative-bearing={String(Math.round(displayedRelativeBearingDeg))}
                data-true-azimuth={String(Math.round(displayedTrueAzimuthDeg))}
                style={{
                  transform: `rotate(${displayedRelativeBearingDeg.toFixed(1)}deg)`,
                }}
                className={`w-6 h-6 stroke-[2.5] transition-transform duration-150 ${
                  pathMode === 'safe_path' ? 'text-emerald-300' : 'text-cyan-300'
                }`}
              />
            </div>

            {/* Target Name & Live Distance / Azimuth Telemetry */}
            <div
              onClick={onOpenTargetListModal}
              className="min-w-0 flex-1 cursor-pointer group"
              title="Klik untuk mengganti atau melihat daftar target navigasi"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 border border-cyan-400/40 text-[9px] font-mono font-bold uppercase tracking-wider text-cyan-300 whitespace-nowrap shrink-0">
                  NAV TO
                </span>
                <span
                  data-testid="navigate-to-hud-target-name"
                  className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors"
                >
                  {activeTarget.name}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-mono">
                <span
                  data-testid="navigate-to-hud-distance"
                  className="font-bold text-emerald-300"
                >
                  {displayedDistanceFormatted}
                </span>
                <span className="text-slate-600">•</span>
                <span
                  data-testid="navigate-to-hud-azimuth"
                  className="font-bold text-amber-300"
                >
                  Az {Math.round(displayedTrueAzimuthDeg)}°
                </span>
                <span className="text-slate-500 text-[10px] hidden sm:inline">
                  (Back {Math.round(displayedBackAzimuthDeg)}°)
                </span>
                {isGuidedPolylineActive && turnGuidance && (
                  <span
                    data-testid="navigate-to-hud-turn-leg-badge"
                    data-active-turn-index={String(turnGuidance.activeTurnIndex)}
                    data-total-turns={String(turnGuidance.totalTurns)}
                    className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-bold text-emerald-200"
                  >
                    {turnGuidance.legLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Stop Navigation Button */}
            <button
              type="button"
              data-testid="navigate-to-hud-stop-btn"
              onClick={onStopNavigation}
              title="Hentikan Navigasi"
              className="px-2.5 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 active:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 shadow transition-colors cursor-pointer shrink-0"
            >
              <Square className="w-3 h-3 fill-current" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          </div>

          {/* 1. MODE SELECTOR ROW IN NAVIGATE TO HUD: Snap to Trail / Snap to Road / Garis Lurus / Safe Path + ↻ Hitung Ulang */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              data-testid="navigate-to-mode-toggle"
              className="flex flex-wrap items-center rounded-xl bg-slate-900/95 border border-slate-700/90 p-0.5 gap-0.5"
            >
              <button
                type="button"
                data-testid="navigate-to-mode-trail-btn"
                aria-pressed={effectiveNavMode === 'trail'}
                onClick={() => handleSelectNavMode('trail')}
                title="Snap to Trail (Jalur Setapak BRouter)"
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveNavMode === 'trail'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                🥾 Trail
              </button>
              <button
                type="button"
                data-testid="navigate-to-mode-road-btn"
                aria-pressed={effectiveNavMode === 'road'}
                onClick={() => handleSelectNavMode('road')}
                title="Snap to Road (Jalan Raya BRouter)"
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveNavMode === 'road'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                🚗 Road
              </button>
              <button
                type="button"
                data-testid="navigate-to-mode-direct-btn"
                aria-pressed={effectiveNavMode === 'straight'}
                onClick={() => handleSelectNavMode('straight')}
                title="Garis Lurus (Direct Bearing)"
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveNavMode === 'straight'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                📏 Garis Lurus
              </button>
              <button
                type="button"
                data-testid="navigate-to-mode-safe-path-btn"
                aria-pressed={effectiveNavMode === 'safe_path'}
                onClick={() => handleSelectNavMode('safe_path')}
                title="Safe Path (A* Hindari Lereng Curam)"
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveNavMode === 'safe_path'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>Safe Path</span>
              </button>
            </div>

            {/* Compact Manual One-Shot Recalculate Button (↻ Hitung Ulang) */}
            {onRecalculateNavRoute && (
              <button
                type="button"
                data-testid="navigate-to-recalculate-btn"
                disabled={isCalculatingNavRoute || isCalculatingSafePath}
                onClick={onRecalculateNavRoute}
                title="Hitung Ulang rute dari posisi GPS terbaru saat ini (One-Shot)"
                className="px-2 py-1 rounded-lg bg-slate-800/95 hover:bg-slate-700 active:bg-slate-600 border border-cyan-500/40 text-cyan-200 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RotateCw
                  className={`w-3 h-3 ${
                    isCalculatingNavRoute || isCalculatingSafePath ? 'animate-spin' : ''
                  }`}
                />
                <span>↻ Hitung Ulang</span>
              </button>
            )}
          </div>

          {/* Compact Loading Indicator while calculating Safe Path or Snap to Trail/Road */}
          {(isCalculatingSafePath || isCalculatingNavRoute) && (
            <div
              data-testid="navigate-to-safe-path-loading"
              className="px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 flex items-center gap-2 text-[10px] font-mono text-emerald-200"
            >
              <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
              <span>
                {isCalculatingSafePath
                  ? 'Mencari jalur aman...'
                  : 'Menghitung rute jalur...'}
              </span>
            </div>
          )}

          {/* Non-intrusive Fallback Indicator if Trail/Road fell back to Straight Line */}
          {!isCalculatingNavRoute &&
            !isCalculatingSafePath &&
            navRouteFallbackReason && (
              <div
                data-testid="navigate-to-fallback-notice"
                className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 flex items-center gap-1.5 text-[10px] text-amber-200"
              >
                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{navRouteFallbackReason}</span>
              </div>
            )}

          {/* 3. HUD SAFETY SUMMARY & TINY HIJAU/KUNING/MERAH COLOR LEGEND */}
          <div
            data-testid="navigate-to-hud-slope-footer"
            className="pt-1 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono"
          >
            {/* Tiny Hijau / Kuning / Merah Slope Legend */}
            <div
              data-testid="navigate-to-hud-slope-legend"
              className="flex items-center gap-2 text-slate-300"
              title="Legenda Kemiringan Lereng (Green 0–20°, Yellow 21–35°, Red >35°)"
            >
              <span className="inline-flex items-center gap-1">
                <span
                  data-testid="slope-legend-dot-green"
                  style={{ backgroundColor: SLOPE_COLOR_SAFE_GREEN }}
                  className="w-2 h-2 rounded-full inline-block shrink-0"
                />
                <span>0–20° Aman</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  data-testid="slope-legend-dot-yellow"
                  style={{ backgroundColor: SLOPE_COLOR_MEDIUM_YELLOW }}
                  className="w-2 h-2 rounded-full inline-block shrink-0"
                />
                <span>21–35° Waspada</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  data-testid="slope-legend-dot-red"
                  style={{ backgroundColor: SLOPE_COLOR_DANGER_RED }}
                  className="w-2 h-2 rounded-full inline-block shrink-0"
                />
                <span>&gt;35° Terjal</span>
              </span>
            </div>

            {/* Danger Warning Badge OR Offline Elevation Fallback Note */}
            {effectiveHasDangerSlope ? (
              <span
                data-testid="navigate-to-hud-danger-badge"
                className="px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/70 text-red-300 font-bold tracking-tight animate-pulse"
              >
                ⚠️ Melewati lereng &gt;35°
              </span>
            ) : (slopeAnalysis || safePathResult) && !effectiveHasElevationData ? (
              <span
                data-testid="navigate-to-hud-offline-elevation-note"
                className="text-slate-400 italic"
              >
                Elevasi offline belum tersedia
              </span>
            ) : effectiveMaxSlopeDeg !== null && effectiveMaxSlopeDeg !== undefined ? (
              <span
                data-testid="navigate-to-hud-max-slope"
                className="text-emerald-300/90 font-semibold"
              >
                Maks {Math.round(effectiveMaxSlopeDeg)}°
              </span>
            ) : null}
          </div>

          {/* 3. SAFE PATH SAFETY DISCLAIMER CARD */}
          {pathMode === 'safe_path' && safePathResult?.success && (
            <div
              data-testid="navigate-to-safe-path-disclaimer"
              className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 flex items-start gap-1.5 text-[10px] text-amber-200/95 leading-snug"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{SAFE_PATH_SAFETY_DISCLAIMER}</span>
            </div>
          )}
        </div>
      )}

      {/* 2. "PILIH TARGET NAVIGASI" BOTTOM SHEET / MODAL */}
      {isOpen && (
        <div
          data-testid="navigate-to-modal"
          onClick={onClose}
          className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[85vh] bg-slate-900 border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-slate-950/95 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                  <Navigation2 className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    data-testid="navigate-to-modal-title"
                    className="text-sm font-bold text-white leading-tight"
                  >
                    Pilih Target Navigasi
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isGpsActive
                      ? 'Diurutkan dari jarak terdekat ke posisi GPS aktif Anda'
                      : 'Aktifkan GPS ("Lokasi") untuk mengurutkan jarak & azimut otomatis'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="navigate-to-modal-close-btn"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Tutup Pilih Target Navigasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Target Highlight Card at Top (if a target is already active) */}
            {activeTarget && (
              <div
                data-testid="navigate-to-active-target-banner"
                className="mx-4 mt-3 p-3 rounded-xl bg-cyan-950/60 border border-cyan-500/60 flex items-center justify-between gap-3 shrink-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                      Target Navigasi Aktif
                    </span>
                  </div>
                  <div
                    data-testid="navigate-to-active-target-name"
                    className="text-sm font-bold text-white truncate mt-0.5"
                  >
                    {activeTarget.name}
                  </div>
                  {liveTelemetry && (
                    <div className="text-[11px] font-mono text-cyan-200/90 mt-0.5">
                      Jarak:{' '}
                      <strong>
                        {formatDistance(liveTelemetry.distanceMeters, activeUnits)}
                      </strong>{' '}
                      • Azimut Sejati: <strong>{Math.round(liveTelemetry.trueAzimuthDeg)}°</strong>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="navigate-to-stop-btn"
                  onClick={() => {
                    onStopNavigation();
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Hentikan Navigasi</span>
                </button>
              </div>
            )}

            {/* Scrollable Waypoints List */}
            <div
              data-testid="navigate-to-targets-list"
              className="p-4 overflow-y-auto space-y-2 flex-1"
            >
              {targets.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs space-y-1.5">
                  <MapPin className="w-7 h-7 mx-auto text-slate-600 stroke-[1.5]" />
                  <p className="font-semibold text-slate-300">
                    Belum ada Waypoint yang dimuat
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    Tambahkan Quick Waypoint (+ WP), impor file GPX/KML/KMZ, atau tekan-dan-tahan (Long-Press 600ms) titik mana pun di peta untuk mulai bernavigasi.
                  </p>
                </div>
              ) : (
                targets.map((item, idx) => {
                  const isCurrentTarget = activeTarget?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      data-testid={`navigate-to-item-${item.id}`}
                      data-target-name={item.name}
                      data-item-index={String(idx)}
                      onClick={() => {
                        onSelectTarget(item);
                        onClose();
                      }}
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isCurrentTarget
                          ? 'bg-cyan-950/80 border-cyan-400/80 shadow-md'
                          : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold uppercase ${
                              item.source === 'quick_wp'
                                ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                                : item.source === 'kml'
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {item.source === 'quick_wp'
                              ? 'Quick WP'
                              : item.source === 'kml'
                              ? 'KML/KMZ'
                              : 'Waypoint'}
                          </span>
                          <h3
                            data-testid={`navigate-to-item-name-${idx}`}
                            className="text-xs sm:text-sm font-bold text-white truncate"
                          >
                            {item.name}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] font-mono text-slate-300">
                          <span
                            data-testid={`navigate-to-item-distance-${idx}`}
                            className="inline-flex items-center gap-1 text-emerald-400 font-bold"
                          >
                            <Crosshair className="w-3 h-3" />
                            {item.distanceMeters !== null
                              ? formatDistance(item.distanceMeters, activeUnits)
                              : 'GPS Nonaktif'}
                          </span>

                          <span
                            data-testid={`navigate-to-item-azimuth-${idx}`}
                            className="inline-flex items-center gap-1 text-amber-300 font-bold"
                          >
                            <Compass className="w-3 h-3" />
                            {item.trueAzimuthDeg !== null
                              ? `${Math.round(item.trueAzimuthDeg)}°`
                              : '-°'}
                          </span>

                          {item.elevationMeters !== null &&
                            item.elevationMeters !== undefined && (
                              <span className="inline-flex items-center gap-0.5 text-slate-400">
                                <Mountain className="w-3 h-3" />
                                {formatElevation(item.elevationMeters, activeUnits)}
                              </span>
                            )}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`navigate-to-go-btn-${idx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTarget(item);
                          onClose();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                          isCurrentTarget
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow'
                        }`}
                      >
                        <Navigation2 className="w-3.5 h-3.5" />
                        <span>Go To</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
