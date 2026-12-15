import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import L from 'leaflet';
import { ChevronUp, ChevronDown, AlertTriangle, Footprints, Route, Loader2, Check } from 'lucide-react';
import {
  RouteTopographyAnalysis,
  RouteTopographyProfilePoint,
  NavigateToPathMode,
  formatSurfaceDistance3D,
  computeGaiaXAxisKilometerTicks,
  formatGaiaElevationYAxisLabel,
  formatGaiaCompactSummaryMetrics,
  OFFLINE_ELEVATION_FALLBACK_NOTICE,
  DEM_SOURCE_BADGE_TEXT,
  DEM_SOURCE_BADGE_GPX,
  DEM_SOURCE_PREF_OPTIONS,
  DEM_SOURCE_PREF_CHANGED_EVENT,
  getStoredDemSourcePref,
  setStoredDemSourcePref,
  isValidDemSourcePref,
  DemSourcePref,
  STEEP_CROSS_SLOPE_WARNING_TEXT,
  SLOPE_COLOR_SAFE_GREEN,
  SLOPE_COLOR_MEDIUM_YELLOW,
  SLOPE_COLOR_DANGER_RED,
} from '../utils/navigateToEngine';
import {
  ElevationScrubMapMarkerState,
  syncLeafletScrubCircleMarker,
} from '../utils/elevationProfileMarker';
import {
  RoutingMode,
  NavigateToRoutingMode,
  ROUTING_MODE_OPTIONS,
  NAV_TO_MODE_OPTIONS,
  getRoutingModeOptionMeta,
  getNavToModeOptionMeta,
  cycleRoutingMode,
} from '../services/routingService';
import {
  useSettings,
  formatDistance,
  formatElevation,
} from '../services/settingsService';
import {
  NaismithPaceProfile,
  NAISMITH_PACE_PROFILE_OPTIONS,
  calculateNaismithTime,
  getStoredNaismithProfile,
  setStoredNaismithProfile,
  isValidNaismithPaceProfile,
} from '../utils/naismith';

interface ElevationProfileSheetProps {
  topography: RouteTopographyAnalysis | null;
  routeTitle: string;
  isLoading?: boolean;
  isRouteBuilderMode?: boolean;
  isNavigateToMode?: boolean;
  pathMode?: NavigateToPathMode;
  onChangePathMode?: (mode: NavigateToPathMode) => void;
  navRoutingMode?: NavigateToRoutingMode;
  onChangeNavRoutingMode?: (mode: NavigateToRoutingMode) => void;
  onRecalculateNavRoute?: () => void;
  routingMode?: RoutingMode;
  onChangeRoutingMode?: (mode: RoutingMode) => void;
  isRoutingSegmentLoading?: boolean;
  routeBuilderMode?: 'rute_bebas' | 'direct';
  onChangeRouteBuilderMode?: (mode: 'rute_bebas' | 'direct') => void;
  onScrubPointChange?: (point: ElevationScrubMapMarkerState | null) => void;
  onExpandedChange?: (expanded: boolean) => void;
  embeddedInTrackSheet?: boolean;
}

const CHART_WIDTH = 560;
const CHART_HEIGHT = 104;
const PAD_LEFT = 8;
const PAD_RIGHT = 8;
const PAD_TOP = 12;
const PAD_BOTTOM = 10;

export const ElevationProfileSheet: React.FC<ElevationProfileSheetProps> = ({
  topography,
  routeTitle,
  isLoading = false,
  isRouteBuilderMode = false,
  isNavigateToMode = false,
  pathMode = 'direct',
  onChangePathMode,
  navRoutingMode,
  onChangeNavRoutingMode,
  onRecalculateNavRoute,
  routingMode = 'trail',
  onChangeRoutingMode,
  isRoutingSegmentLoading = false,
  onScrubPointChange,
  onExpandedChange,
  embeddedInTrackSheet = false,
}) => {
  const { settings } = useSettings();
  const activeUnits = settings.units;
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [localRoutingMode, setLocalRoutingMode] = useState<RoutingMode>(routingMode);
  const [isModeSelectorOpen, setIsModeSelectorOpen] = useState<boolean>(false);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [paceProfile, setPaceProfile] = useState<NaismithPaceProfile>(() =>
    getStoredNaismithProfile()
  );
  const [demSourcePref, setDemSourcePref] = useState<DemSourcePref>(() =>
    getStoredDemSourcePref()
  );
  const [isDemSelectorOpen, setIsDemSelectorOpen] = useState<boolean>(false);
  const [demFallbackToast, setDemFallbackToast] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const leafletMarkerRef = useRef<L.CircleMarker | null>(null);
  const demSelectorRef = useRef<HTMLDivElement | null>(null);
  const demToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleProfileSync = (ev: Event) => {
      const customEv = ev as CustomEvent<{ profile?: unknown }>;
      const next = customEv.detail?.profile;
      if (isValidNaismithPaceProfile(next)) {
        setPaceProfile(next);
      } else {
        setPaceProfile(getStoredNaismithProfile());
      }
    };
    window.addEventListener('landnav:naismith-profile-changed', handleProfileSync);
    return () => {
      window.removeEventListener('landnav:naismith-profile-changed', handleProfileSync);
    };
  }, []);

  useEffect(() => {
    const handleDemPrefSync = (ev: Event) => {
      const customEv = ev as CustomEvent<{ pref?: unknown }>;
      const next = customEv.detail?.pref;
      if (isValidDemSourcePref(next)) {
        setDemSourcePref(next);
      } else {
        setDemSourcePref(getStoredDemSourcePref());
      }
    };
    window.addEventListener(DEM_SOURCE_PREF_CHANGED_EVENT, handleDemPrefSync);
    return () => {
      window.removeEventListener(DEM_SOURCE_PREF_CHANGED_EVENT, handleDemPrefSync);
    };
  }, []);

  useEffect(() => {
    if (!isDemSelectorOpen) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        demSelectorRef.current &&
        event.target instanceof Node &&
        !demSelectorRef.current.contains(event.target)
      ) {
        setIsDemSelectorOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDemSelectorOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDemSelectorOpen]);

  useEffect(() => {
    const toastMsg =
      demSourcePref === 'demnas' || demSourcePref === 'gpx'
        ? (topography?.fallbackToast ?? null)
        : null;
    if (demToastTimerRef.current) {
      clearTimeout(demToastTimerRef.current);
      demToastTimerRef.current = null;
    }
    if (!toastMsg) {
      setDemFallbackToast(null);
      return;
    }
    setDemFallbackToast(toastMsg);
    demToastTimerRef.current = setTimeout(() => {
      setDemFallbackToast(null);
      demToastTimerRef.current = null;
    }, 4200);
    return () => {
      if (demToastTimerRef.current) {
        clearTimeout(demToastTimerRef.current);
        demToastTimerRef.current = null;
      }
    };
  }, [topography?.fallbackToast, topography, demSourcePref]);

  const handleSelectDemSourcePref = useCallback((nextPref: DemSourcePref) => {
    setDemFallbackToast(null);
    setDemSourcePref(nextPref);
    setStoredDemSourcePref(nextPref);
    setIsDemSelectorOpen(false);
  }, []);

  useEffect(() => {
    setLocalRoutingMode(routingMode);
  }, [routingMode]);

  useEffect(() => {
    onExpandedChange?.(isExpanded);
  }, [isExpanded, onExpandedChange]);

  const toggleExpanded = useCallback(() => {
    setIsExpanded((prev) => {
      const next = !prev;
      onExpandedChange?.(next);
      if (!next) {
        setScrubIndex(null);
      }
      return next;
    });
  }, [onExpandedChange]);

  const points = topography?.points ?? [];
  const hasElevationData = Boolean(topography?.hasElevationData);

  const validPoints = useMemo(
    () => points.filter((p) => p.elev !== null && Number.isFinite(p.elev)),
    [points]
  );

  // Sync live scrub marker on both Leaflet map (`L.circleMarker`) and TacticalMapCanvas
  const activeScrubPoint: RouteTopographyProfilePoint | null =
    scrubIndex !== null && scrubIndex >= 0 && scrubIndex < points.length
      ? points[scrubIndex]
      : null;

  useEffect(() => {
    const markerState: ElevationScrubMapMarkerState | null = activeScrubPoint
      ? {
          lat: activeScrubPoint.lat,
          lng: activeScrubPoint.lng,
          dist3D: activeScrubPoint.dist3D,
          elev: activeScrubPoint.elev,
          slopeDeg: activeScrubPoint.slopeDeg,
          colorHex: activeScrubPoint.colorHex,
        }
      : null;

    syncLeafletScrubCircleMarker(markerState, leafletMarkerRef);
    onScrubPointChange?.(markerState);
  }, [activeScrubPoint, onScrubPointChange]);

  // Remove temporary L.circleMarker when unmounting or route disappears
  useEffect(() => {
    return () => {
      syncLeafletScrubCircleMarker(null, leafletMarkerRef);
      onScrubPointChange?.(null);
    };
  }, [onScrubPointChange]);

  // Reset scrub index if route changes
  useEffect(() => {
    setScrubIndex(null);
  }, [routeTitle, points.length]);

  const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const { minY, maxY, rawMinElev, rawMaxElev, maxDist } = useMemo(() => {
    if (!topography || validPoints.length === 0) {
      return {
        minY: 0,
        maxY: 100,
        rawMinElev: 0,
        rawMaxElev: 100,
        maxDist: Math.max(1, topography?.totalDistance3D || topography?.totalDistance2D || 1000),
      };
    }
    const rawMin = topography.minElev ?? 0;
    const rawMax = topography.maxElev ?? rawMin + 10;
    const span = Math.max(12, rawMax - rawMin);
    const pad = span * 0.14;
    return {
      minY: rawMin - pad,
      maxY: rawMax + pad,
      rawMinElev: rawMin,
      rawMaxElev: rawMax,
      maxDist: Math.max(1, topography.totalDistance3D || topography.totalDistance2D || 1),
    };
  }, [topography, validPoints.length]);

  const mapDistToX = useCallback(
    (dist: number) => PAD_LEFT + Math.max(0, Math.min(1, dist / maxDist)) * plotWidth,
    [maxDist, plotWidth]
  );

  const mapElevToY = useCallback(
    (elev: number) => {
      const ratio = (elev - minY) / Math.max(1, maxY - minY);
      return PAD_TOP + (1 - Math.max(0, Math.min(1, ratio))) * plotHeight;
    },
    [minY, maxY, plotHeight]
  );

  const updateScrubFromClientX = useCallback(
    (clientX: number) => {
      if (!svgRef.current || points.length < 2) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;

      const svgX = ((clientX - rect.left) / rect.width) * CHART_WIDTH;
      const ratio = Math.max(0, Math.min(1, (svgX - PAD_LEFT) / plotWidth));
      const targetDist = ratio * maxDist;

      let bestIdx = 0;
      let bestDelta = Infinity;
      for (let i = 0; i < points.length; i++) {
        const d = Math.abs(points[i].dist3D - targetDist);
        if (d < bestDelta) {
          bestDelta = d;
          bestIdx = i;
        }
      }
      setScrubIndex(bestIdx);
    },
    [points, plotWidth, maxDist]
  );

  const xAxisTicks = useMemo(
    () => computeGaiaXAxisKilometerTicks(maxDist, activeUnits),
    [maxDist, activeUnits]
  );

  const totalDistMeters = topography
    ? hasElevationData
      ? topography.totalDistance3D
      : topography.totalDistance2D
    : 0;
  const gainMeters = topography && hasElevationData ? topography.elevationGain : 0;
  const lossMeters = topography && hasElevationData ? topography.elevationLoss : 0;

  const compactMetrics = useMemo(
    () =>
      formatGaiaCompactSummaryMetrics({
        totalDistanceMeters: totalDistMeters,
        elevationGainMeters: gainMeters,
        elevationLossMeters: lossMeters,
        units: activeUnits,
      }),
    [totalDistMeters, gainMeters, lossMeters, activeUnits]
  );

  const primaryDistText = formatSurfaceDistance3D(totalDistMeters, hasElevationData, activeUnits);
  const flatDistText = formatDistance(topography?.totalDistance2D ?? 0, activeUnits);

  const gainLossText = hasElevationData
    ? `+${formatElevation(gainMeters, activeUnits)} / -${formatElevation(lossMeters, activeUnits)}`
    : '2D Datar';

  const naismithEstimate = useMemo(
    () => calculateNaismithTime(totalDistMeters / 1000, gainMeters, paceProfile),
    [totalDistMeters, gainMeters, paceProfile]
  );

  const handleSelectPaceProfile = useCallback((nextProfile: NaismithPaceProfile) => {
    setPaceProfile(nextProfile);
    setStoredNaismithProfile(nextProfile);
  }, []);

  const scrubX = activeScrubPoint ? mapDistToX(activeScrubPoint.dist3D) : null;
  const scrubY =
    activeScrubPoint && activeScrubPoint.elev !== null
      ? mapElevToY(activeScrubPoint.elev)
      : PAD_TOP + plotHeight * 0.5;

  const effectiveRoutingMode: RoutingMode = onChangeRoutingMode
    ? routingMode
    : localRoutingMode;
  const activeRoutingMeta = getRoutingModeOptionMeta(effectiveRoutingMode);

  const effectiveNavRoutingMode: NavigateToRoutingMode =
    navRoutingMode ?? (pathMode === 'safe_path' ? 'safe_path' : 'straight');
  const activeNavMeta = getNavToModeOptionMeta(effectiveNavRoutingMode);

  const handleSelectRoutingMode = useCallback(
    (nextMode: RoutingMode) => {
      setLocalRoutingMode(nextMode);
      onChangeRoutingMode?.(nextMode);
      setIsModeSelectorOpen(false);
    },
    [onChangeRoutingMode]
  );

  const handleSelectNavRoutingMode = useCallback(
    (nextMode: NavigateToRoutingMode) => {
      if (onChangeNavRoutingMode) {
        onChangeNavRoutingMode(nextMode);
      } else if (onChangePathMode) {
        onChangePathMode(nextMode === 'safe_path' ? 'safe_path' : 'direct');
      }
      setIsModeSelectorOpen(false);
    },
    [onChangeNavRoutingMode, onChangePathMode]
  );

  const handleCycleRoutingMode = useCallback(() => {
    const nextMode = cycleRoutingMode(effectiveRoutingMode);
    setLocalRoutingMode(nextMode);
    onChangeRoutingMode?.(nextMode);
  }, [effectiveRoutingMode, onChangeRoutingMode]);

  const handleToggleMode = () => {
    setIsModeSelectorOpen((prev) => !prev);
  };

  const activeModeLabel = isNavigateToMode
    ? activeNavMeta.fullLabel
    : activeRoutingMeta.fullLabel;

  const maxSlopeDeg =
    topography?.maxSlopeDeg !== null && topography?.maxSlopeDeg !== undefined
      ? topography.maxSlopeDeg
      : null;

  // CRITICAL: All React hooks MUST be declared above this early return so hook count never changes between renders.
  if (!topography && !isLoading && !isRouteBuilderMode && !isNavigateToMode) {
    return null;
  }

  return (
    <div
      data-testid="elevation-profile-sheet"
      data-expanded={isExpanded ? 'true' : 'false'}
      data-has-elevation={hasElevationData ? 'true' : 'false'}
      data-has-steep-cross-slope={topography?.hasSteepCrossSlope ? 'true' : 'false'}
      data-routing-mode={effectiveRoutingMode}
      data-routing-loading={isRoutingSegmentLoading ? 'true' : 'false'}
      data-interactive-ui="true"
      style={embeddedInTrackSheet ? undefined : { zIndex: 1002 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className={
        embeddedInTrackSheet
          ? 'relative w-full pointer-events-auto bg-neutral-950 text-white overflow-visible transition-all duration-200 select-none'
          : 'absolute bottom-0 left-0 right-0 z-[1002] w-full pointer-events-auto bg-neutral-900/95 border-t border-white/15 shadow-2xl text-white overflow-visible transition-all duration-200 select-none'
      }
    >
      {/* Non-blocking DEM Fallback Toast (shown in manual 'demnas' or 'gpx' mode) */}
      {demFallbackToast &&
        (demSourcePref === 'demnas' || demSourcePref === 'gpx') && (
        <div
          data-testid="dem-source-fallback-toast"
          role="status"
          aria-live="polite"
          className="absolute bottom-full left-2.5 right-2.5 sm:right-auto mb-1.5 z-[1060] max-w-md px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-amber-400/50 text-amber-200 text-[10.5px] font-medium shadow-2xl flex items-center gap-1.5 pointer-events-none"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="leading-snug">{demFallbackToast}</span>
        </div>
      )}

      {/* Top Grabber / Collapse-Expand Header + Interactive DEM Source Selector */}
      <div className="relative w-full px-2.5 py-1 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 text-left hover:bg-white/5 transition-colors">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <button
            type="button"
            data-testid="elevation-profile-toggle-btn"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Tutup Profil Elevasi' : 'Buka Profil Elevasi'}
            onClick={toggleExpanded}
            className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
          >
            <span className="text-[10px] font-semibold text-neutral-200 whitespace-nowrap shrink-0">
              📈 Profil Elevasi
            </span>
            <span
              data-testid="elevation-profile-collapsed-dist3d"
              className="text-[10px] font-mono font-bold tabular-nums text-emerald-400 whitespace-nowrap shrink-0"
            >
              {primaryDistText}
            </span>
            <span
              data-testid="elevation-profile-collapsed-gain-loss"
              className="hidden sm:inline text-[10px] font-mono tabular-nums text-neutral-300 whitespace-nowrap truncate"
            >
              {gainLossText}
            </span>
          </button>

          {/* Interactive Clickable DEM Source Selector Badge + Solid z-[1060] Popover */}
          <div ref={demSelectorRef} className="relative shrink-0">
            <button
              type="button"
              data-testid="elevation-profile-dem-source-badge"
              data-dem-pref={demSourcePref}
              data-loading={isLoading ? 'true' : 'false'}
              aria-haspopup="menu"
              aria-expanded={isDemSelectorOpen}
              aria-label="Pilih Sumber Data Elevasi (DEM)"
              title="Ketuk untuk memilih sumber data elevasi (Auto, DEMNAS BIG ~8m, Terrarium ~30m, atau GPX Asli)"
              onClick={(e) => {
                e.stopPropagation();
                setIsDemSelectorOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 active:bg-white/25 border border-white/15 text-[9px] font-mono text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {isLoading && (
                <Loader2
                  data-testid="dem-source-badge-spinner"
                  className="w-2.5 h-2.5 text-emerald-400 animate-spin shrink-0"
                />
              )}
              <span>
                {topography?.demSourceBadge === 'GPX <ele>'
                  ? DEM_SOURCE_BADGE_GPX
                  : topography?.demSourceBadge || DEM_SOURCE_BADGE_TEXT}
              </span>
              <span
                aria-hidden="true"
                className={`text-[9px] leading-none text-neutral-300 transition-transform duration-150 ${
                  isDemSelectorOpen ? 'rotate-180 text-emerald-400' : ''
                }`}
              >
                ▾
              </span>
            </button>

            {isDemSelectorOpen && (
              <div
                data-testid="dem-source-selector-menu"
                role="menu"
                aria-label="Pilih Sumber Data Elevasi (DEM)"
                className="absolute bottom-full left-0 mb-1.5 z-[1060] w-56 rounded-xl bg-neutral-900 border border-neutral-700 shadow-2xl p-1.5 space-y-1 text-white"
              >
                <div className="px-2 py-0.5 text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 border-b border-neutral-800">
                  Sumber Elevasi (DEM)
                </div>
                {DEM_SOURCE_PREF_OPTIONS.map((opt) => {
                  const isSelected = demSourcePref === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      data-testid={`dem-source-option-${opt.id}`}
                      data-dem-pref-option={opt.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectDemSourcePref(opt.id);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-600/25 border border-emerald-400/50 text-white'
                          : 'hover:bg-neutral-800 border border-transparent text-neutral-200'
                      }`}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold leading-tight text-white truncate">
                          {opt.label}
                        </span>
                        <span className="text-[9.5px] text-neutral-400 leading-tight truncate">
                          {opt.sublabel}
                        </span>
                      </div>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {isLoading && (
            <span className="text-[9.5px] font-mono text-emerald-300/90 truncate">
              • Memuat DEM...
            </span>
          )}
          {!hasElevationData && !isLoading && points.length >= 2 && (
            <span
              data-testid="elevation-profile-offline-notice-bar"
              className="text-[9.5px] text-amber-300/95 truncate"
            >
              • {topography?.offlineNotice || OFFLINE_ELEVATION_FALLBACK_NOTICE}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-expanded={isExpanded}
          aria-label={isExpanded ? 'Lipat grafik elevasi' : 'Bentangkan grafik elevasi'}
          onClick={toggleExpanded}
          className="flex items-center gap-1 shrink-0 ml-auto cursor-pointer"
        >
          {/* Max Slope Readout */}
          {maxSlopeDeg !== null && hasElevationData && (
            <span
              data-testid="elevation-profile-max-slope-badge"
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold tabular-nums whitespace-nowrap border ${
                maxSlopeDeg > 35
                  ? 'bg-red-500/20 text-red-300 border-red-400/40'
                  : maxSlopeDeg > 20
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
              }`}
            >
              Maks {Math.round(maxSlopeDeg)}°
            </span>
          )}
          {/* Conditional Cross-Slope Warning Pill: ⚠️ Lereng Melintang >35° */}
          {topography?.hasSteepCrossSlope && (
            <span
              data-testid="elevation-profile-cross-slope-warning"
              title="Jalur melintasi lereng tebing terjal (>35°) meskipun tanjakan jalur tampak landai (≤20°)"
              className="px-1.5 py-0.5 rounded-full bg-amber-500/25 border border-red-400/50 text-amber-200 text-[9px] font-semibold whitespace-nowrap shrink-0"
            >
              {STEEP_CROSS_SLOPE_WARNING_TEXT}
            </span>
          )}
          {topography?.hasDangerSlope && !topography?.hasSteepCrossSlope && (
            <span
              title="Melewati lereng >35°"
              className="text-red-400 flex items-center"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="text-[10px] text-neutral-400 hidden sm:inline truncate max-w-[120px]">
            {routeTitle}
          </span>
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-neutral-300 shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-neutral-300 shrink-0" />
          )}
        </button>
      </div>

      {/* Expanded Gaia-Style Chart + X-Axis Ticks */}
      {isExpanded && (
        <div
          data-testid="elevation-profile-expanded-body"
          className="px-3 pt-0.5 pb-1 space-y-1"
        >
          {/* Hidden/Compact Telemetry Hooks for backward compatibility */}
          <div
            data-testid="elevation-profile-metrics-row"
            className="sr-only"
          >
            <span data-testid="elevation-profile-metric-dist3d">{primaryDistText}</span>
            <span data-testid="elevation-profile-metric-dist2d">Datar: {flatDistText}</span>
            <span data-testid="elevation-profile-metric-gain">Naik +{formatElevation(gainMeters, activeUnits)}</span>
            <span data-testid="elevation-profile-metric-loss">Turun -{formatElevation(lossMeters, activeUnits)}</span>
            <span data-testid="elevation-profile-metric-minmax">
              {topography?.minElev !== null && topography?.maxElev !== null && topography
                ? `${formatElevation(topography.minElev, activeUnits)}–${formatElevation(topography.maxElev, activeUnits)}`
                : activeUnits === 'imperial'
                ? '- ft'
                : '- m mdpl'}
            </span>
            <span data-testid="elevation-profile-metric-maxslope">
              Maks {topography?.maxSlopeDeg !== null && topography?.maxSlopeDeg !== undefined ? `${Math.round(topography.maxSlopeDeg)}°` : '-°'}
            </span>
          </div>

          <div className="relative">
            {/* Live Scrubbing Readout Tooltip */}
            {activeScrubPoint && (
              <div
                data-testid="elevation-profile-scrub-tooltip"
                className="absolute top-1 left-2 z-10 px-2 py-0.5 rounded bg-neutral-950/90 border border-white/20 text-[10px] font-mono tabular-nums text-white flex items-center gap-1.5 shadow-lg pointer-events-none"
              >
                <span className="text-emerald-400 font-bold">
                  {formatDistance(activeScrubPoint.dist3D, activeUnits)}
                </span>
                <span className="text-neutral-500">·</span>
                <span className="text-white font-bold">
                  {activeScrubPoint.elev !== null
                    ? formatElevation(activeScrubPoint.elev, activeUnits)
                    : activeUnits === 'imperial'
                    ? '- ft'
                    : '- m'}
                </span>
                <span className="text-neutral-500">·</span>
                <span
                  style={{ color: activeScrubPoint.colorHex }}
                  className="font-bold"
                >
                  {activeScrubPoint.slopeDeg !== null
                    ? `${activeScrubPoint.slopeDeg.toFixed(1)}°`
                    : '-°'}
                </span>
              </div>
            )}

            {/* Offline Notice Pill if points exist but offline DEM is missing */}
            {!hasElevationData && points.length >= 2 && (
              <div
                data-testid="elevation-profile-offline-fallback"
                className="sr-only"
              >
                {topography?.offlineNotice || OFFLINE_ELEVATION_FALLBACK_NOTICE}
              </div>
            )}

            {/* Responsive Gaia-Style SVG Elevation Chart */}
            <svg
              ref={svgRef}
              data-testid="elevation-profile-svg-chart"
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              preserveAspectRatio="none"
              className="w-full h-[84px] sm:h-[96px] block select-none touch-none cursor-crosshair"
              onMouseMove={(e) => updateScrubFromClientX(e.clientX)}
              onMouseLeave={() => setScrubIndex(null)}
              onTouchStart={(e) => {
                if (e.touches[0]) {
                  updateScrubFromClientX(e.touches[0].clientX);
                }
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  updateScrubFromClientX(e.touches[0].clientX);
                }
              }}
              onTouchEnd={() => setScrubIndex(null)}
            >
              {/* Subtle Horizontal Dashed Gridlines (stroke-white/15) */}
              {[0, 0.33, 0.66, 1].map((frac, idx) => {
                const y = PAD_TOP + frac * plotHeight;
                return (
                  <line
                    key={`grid-${idx}`}
                    x1={PAD_LEFT}
                    y1={y}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={y}
                    className="stroke-white/15"
                    stroke="rgba(255, 255, 255, 0.15)"
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Thick Smooth Elevation Curve (stroke-width="3", colored by slope severity Green/Yellow/Red with subtle dark-tinted area fill underneath) */}
              {points.length >= 2 ? (
                points.slice(0, -1).map((p1, idx) => {
                  const p2 = points[idx + 1];
                  const e1 = p1.elev !== null && Number.isFinite(p1.elev) ? p1.elev : (minY + maxY) / 2;
                  const e2 = p2.elev !== null && Number.isFinite(p2.elev) ? p2.elev : (minY + maxY) / 2;
                  const x1 = mapDistToX(p1.dist3D);
                  const y1 = mapElevToY(e1);
                  const x2 = mapDistToX(p2.dist3D);
                  const y2 = mapElevToY(e2);
                  const baseY = PAD_TOP + plotHeight;
                  const segColor = hasElevationData
                    ? p2.colorHex || SLOPE_COLOR_SAFE_GREEN
                    : SLOPE_COLOR_SAFE_GREEN;

                  return (
                    <g key={`elev-seg-${idx}`} data-testid={`elevation-profile-seg-${idx}`}>
                      <polygon
                        points={`${x1},${baseY} ${x1},${y1} ${x2},${y2} ${x2},${baseY}`}
                        fill={segColor}
                        fillOpacity={0.18}
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={segColor}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })
              ) : (
                /* Flat baseline curve when < 2 points drawn yet in Route Builder */
                <g data-testid="elevation-profile-baseline">
                  <polygon
                    points={`${PAD_LEFT},${PAD_TOP + plotHeight} ${PAD_LEFT},${PAD_TOP + plotHeight * 0.65} ${CHART_WIDTH - PAD_RIGHT},${PAD_TOP + plotHeight * 0.65} ${CHART_WIDTH - PAD_RIGHT},${PAD_TOP + plotHeight}`}
                    fill={SLOPE_COLOR_SAFE_GREEN}
                    fillOpacity={0.12}
                  />
                  <line
                    x1={PAD_LEFT}
                    y1={PAD_TOP + plotHeight * 0.65}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={PAD_TOP + plotHeight * 0.65}
                    stroke={SLOPE_COLOR_SAFE_GREEN}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Active Vertical Crosshair & Highlight Dot */}
              {activeScrubPoint && scrubX !== null && (
                <g data-testid="elevation-profile-scrub-crosshair">
                  <line
                    x1={scrubX}
                    y1={PAD_TOP}
                    x2={scrubX}
                    y2={PAD_TOP + plotHeight}
                    stroke="#ffffff"
                    strokeWidth={1.3}
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={scrubX}
                    cy={scrubY}
                    r={4.8}
                    fill={activeScrubPoint.colorHex || SLOPE_COLOR_SAFE_GREEN}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                </g>
              )}

              {/* Right-Aligned Y-Axis Labels Inside Chart: Max Elevation (Top-Right) & Min Elevation (Bottom-Right) */}
              <text
                data-testid="elevation-profile-yaxis-max"
                x={CHART_WIDTH - PAD_RIGHT - 4}
                y={PAD_TOP + 9}
                textAnchor="end"
                fill="rgba(255, 255, 255, 0.85)"
                fontSize={10}
                fontWeight="700"
                fontFamily="monospace"
              >
                {hasElevationData
                  ? formatGaiaElevationYAxisLabel(rawMaxElev, activeUnits)
                  : activeUnits === 'imperial'
                  ? '0 ft'
                  : '0 m'}
              </text>
              <text
                data-testid="elevation-profile-yaxis-min"
                x={CHART_WIDTH - PAD_RIGHT - 4}
                y={PAD_TOP + plotHeight - 3}
                textAnchor="end"
                fill="rgba(255, 255, 255, 0.78)"
                fontSize={10}
                fontWeight="700"
                fontFamily="monospace"
              >
                {hasElevationData
                  ? formatGaiaElevationYAxisLabel(rawMinElev, activeUnits)
                  : activeUnits === 'imperial'
                  ? '0 ft'
                  : '0 m'}
              </text>
            </svg>

            {/* Clean Evenly Spaced X-Axis Distance Ticks Directly Below Chart: km / mi */}
            <div
              data-testid="elevation-profile-xaxis-ticks"
              className="flex items-center justify-between px-1 pt-0.5 text-[10px] font-mono tabular-nums text-neutral-300 border-t border-white/10"
            >
              <span className="font-semibold text-neutral-400 shrink-0">
                {activeUnits === 'imperial' ? 'mi' : 'km'}
              </span>
              {xAxisTicks.map((tick, idx) => (
                <span
                  key={`xtick-${idx}`}
                  data-testid={`elevation-profile-xtick-${idx}`}
                  className="text-neutral-200 font-medium"
                >
                  {tick.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. COMPACT BOTTOM SUMMARY STRIP (INSIDE THE DARK PANEL) */}
      <div
        data-testid="elevation-profile-summary-strip"
        className="relative px-3 py-1.5 bg-neutral-950/60 border-t border-white/10 flex items-center justify-between gap-2"
      >
        {/* Left side: Interactive Routing Mode Selector Pill + Compact Selector Popover */}
        <div className="relative flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="elevation-profile-mode-toggle-btn"
            data-active-mode={activeModeLabel}
            data-routing-mode={isNavigateToMode ? effectiveNavRoutingMode : effectiveRoutingMode}
            data-loading={isRoutingSegmentLoading ? 'true' : 'false'}
            aria-expanded={isModeSelectorOpen}
            aria-haspopup="menu"
            onClick={handleToggleMode}
            title={
              isNavigateToMode
                ? `Mode Navigasi: ${activeNavMeta.fullLabel} — Ketuk untuk memilih Snap to Trail, Snap to Road, Garis Lurus, atau Safe Path`
                : `Mode Rute per Segmen: ${activeRoutingMeta.indonesianFullLabel} — Ketuk untuk memilih mode`
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 active:bg-white/20 border border-white/15 text-xs font-semibold text-emerald-400 transition-colors cursor-pointer shrink-0"
          >
            {isRoutingSegmentLoading ? (
              <Loader2
                data-testid="routing-mode-loading-spinner"
                className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0"
              />
            ) : (
              <span className="text-xs leading-none shrink-0" aria-hidden="true">
                {isNavigateToMode ? activeNavMeta.emoji : activeRoutingMeta.emoji}
              </span>
            )}
            <span className="text-white text-[11px] font-bold tracking-tight whitespace-nowrap">
              {isNavigateToMode ? activeNavMeta.label : activeRoutingMeta.label}
            </span>
            <span className="text-[10px] text-neutral-400 whitespace-nowrap hidden sm:inline">
              ({isNavigateToMode ? activeNavMeta.sublabel : activeRoutingMeta.sublabel})
            </span>
            <ChevronUp
              className={`w-3 h-3 text-neutral-300 transition-transform duration-150 ${
                isModeSelectorOpen ? 'rotate-180 text-emerald-400' : ''
              }`}
            />
          </button>

          {/* Compact "↻ Hitung Ulang" button in bottom panel during Navigate To mode */}
          {isNavigateToMode && onRecalculateNavRoute && (
            <button
              type="button"
              data-testid="elevation-profile-nav-recalculate-btn"
              disabled={isRoutingSegmentLoading}
              onClick={onRecalculateNavRoute}
              title="Hitung Ulang rute dari posisi GPS terbaru saat ini (One-Shot)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 active:bg-cyan-500/35 border border-cyan-400/40 text-[10.5px] font-bold text-cyan-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <span>↻ Hitung Ulang</span>
            </button>
          )}

          {/* Compact Selector Popover: 3 options for Route Builder, 4 options for Navigate To */}
          {isModeSelectorOpen && (
            <div
              data-testid="routing-mode-selector-menu"
              role="menu"
              aria-label={
                isNavigateToMode
                  ? 'Pilih Mode Rute Navigasi'
                  : 'Pilih Mode Pembuatan Segmen Rute'
              }
              className="absolute bottom-full left-0 mb-1.5 z-[1015] w-56 rounded-xl bg-neutral-900/95 border border-white/20 shadow-2xl p-1.5 space-y-1 text-white"
            >
              <div className="px-2 py-0.5 flex items-center justify-between text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 border-b border-white/10">
                <span>{isNavigateToMode ? 'Mode Navigasi' : 'Mode Rute (Per Segmen)'}</span>
                {!isNavigateToMode && (
                  <button
                    type="button"
                    data-testid="routing-mode-cycle-btn"
                    onClick={handleCycleRoutingMode}
                    className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                  >
                    Ganti ↻
                  </button>
                )}
              </div>
              {(isNavigateToMode ? NAV_TO_MODE_OPTIONS : ROUTING_MODE_OPTIONS).map((opt) => {
                const isSelected = isNavigateToMode
                  ? effectiveNavRoutingMode === opt.id
                  : effectiveRoutingMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    data-testid={`routing-mode-option-${opt.id}`}
                    data-mode-id={opt.id}
                    onClick={() => {
                      if (isNavigateToMode) {
                        handleSelectNavRoutingMode(opt.id as NavigateToRoutingMode);
                      } else {
                        handleSelectRoutingMode(opt.id as RoutingMode);
                      }
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-white'
                        : 'hover:bg-white/10 border border-transparent text-neutral-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm leading-none shrink-0">{opt.emoji}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold leading-tight text-white truncate">
                          {opt.label}
                        </span>
                        <span className="text-[9.5px] text-neutral-400 leading-tight truncate">
                          {opt.sublabel}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right side: Bold, high-contrast summary metrics + live Naismith travel time estimate & 3-pill toggle */}
        <div
          data-testid="elevation-profile-compact-summary-metrics"
          className="flex flex-wrap items-center justify-end gap-2 text-xs sm:text-sm font-mono font-bold tabular-nums text-white shrink-0"
        >
          <span
            data-testid="elevation-profile-footer-distance"
            className="text-white font-extrabold whitespace-nowrap"
          >
            {compactMetrics.distanceText}
          </span>
          <span
            data-testid="elevation-profile-footer-gain-loss"
            className="text-emerald-400 font-bold whitespace-nowrap"
          >
            {compactMetrics.gainText}{' '}
            <span className="text-neutral-300 font-semibold">
              {compactMetrics.lossText}
            </span>
          </span>
          {!embeddedInTrackSheet && (
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-white/15">
              <span
                data-testid="elevation-profile-naismith-time"
                title={`Estimasi Waktu (Naismith): ${naismithEstimate.breakdownSubtitle}`}
                className="text-cyan-300 font-extrabold whitespace-nowrap"
              >
                ⏱ {naismithEstimate.formatted}
              </span>
              <div
                data-testid="elevation-profile-naismith-pills"
                className="flex items-center gap-0.5"
              >
                {NAISMITH_PACE_PROFILE_OPTIONS.map((opt) => {
                  const isSelected = paceProfile === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`route-creator-naismith-profile-${opt.id}`}
                      aria-pressed={isSelected}
                      title={opt.fullLabel}
                      onClick={() => handleSelectPaceProfile(opt.id)}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-600 text-white border border-cyan-400'
                          : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

