import React, { useState, useEffect, useMemo } from 'react';
import {
  Crosshair,
  Edit3,
  Share2,
  Trash2,
  X,
  Check,
  Route as RouteIcon,
  Mountain,
  ArrowUpRight,
  Ruler,
  Clock,
} from 'lucide-react';
import { TacticalRoute } from '../types/map';
import { RouteTopographyAnalysis } from '../utils/navigateToEngine';
import { ElevationScrubMapMarkerState } from '../utils/elevationProfileMarker';
import {
  isGpxTrackOrRoute,
  computeTrackBottomSheetStats,
  TrackBottomSheetStats,
} from '../utils/tracklogEngine';
import {
  NaismithPaceProfile,
  NAISMITH_PACE_PROFILE_OPTIONS,
  calculateNaismithTime,
  getStoredNaismithProfile,
  setStoredNaismithProfile,
  isValidNaismithPaceProfile,
} from '../utils/naismith';
import { ElevationProfileSheet } from './ElevationProfileSheet';

export { computeTrackBottomSheetStats };
export type { TrackBottomSheetStats };

interface TrackBottomSheetProps {
  track: TacticalRoute;
  topography: RouteTopographyAnalysis | null;
  isLoadingTopography?: boolean;
  onClose: () => void;
  onFocusTrack: (track: TacticalRoute) => void;
  onUpdateTrack: (updated: TacticalRoute) => void;
  onShareTrackGpx: (track: TacticalRoute) => void;
  onDeleteTrack: (trackId: string) => void;
  onScrubPointChange?: (point: ElevationScrubMapMarkerState | null) => void;
  onExpandedChange?: (expanded: boolean) => void;
}

export const TrackBottomSheet: React.FC<TrackBottomSheetProps> = ({
  track,
  topography,
  isLoadingTopography = false,
  onClose,
  onFocusTrack,
  onUpdateTrack,
  onShareTrackGpx,
  onDeleteTrack,
  onScrubPointChange,
  onExpandedChange,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(track.name);
  const [draftNotes, setDraftNotes] = useState(track.description || '');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [paceProfile, setPaceProfile] = useState<NaismithPaceProfile>(() =>
    getStoredNaismithProfile()
  );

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
    setDraftName(track.name);
    setDraftNotes(track.description || '');
    setIsEditing(false);
    setIsConfirmingDelete(false);
  }, [track.id, track.name, track.description]);

  const isGpx = isGpxTrackOrRoute(track);
  const sourceBadgeLabel = isGpx
    ? track.lineType === 'tracklog' || track.id.startsWith('trk-')
      ? 'GPX TRACK'
      : 'GPX RUTE'
    : 'RUTE';

  const stats = useMemo(
    () => computeTrackBottomSheetStats(track, topography),
    [track, topography]
  );

  const naismithEstimate = useMemo(
    () => calculateNaismithTime(stats.distanceKm, stats.ascentMeters, paceProfile),
    [stats.distanceKm, stats.ascentMeters, paceProfile]
  );

  const handleSelectPaceProfile = (nextProfile: NaismithPaceProfile) => {
    setPaceProfile(nextProfile);
    setStoredNaismithProfile(nextProfile);
  };

  // Build fallback topography from GPX <ele> tags (or 2D flat distance fallback) if DEM topography is not yet available
  const effectiveTopography = useMemo<RouteTopographyAnalysis | null>(() => {
    if (topography && topography.points.length >= 2) {
      return topography;
    }
    if (!track.points || track.points.length < 2) {
      return topography;
    }
    const hasVertexElev = track.points.some(
      (p) => typeof p.elevationMeters === 'number' && Number.isFinite(p.elevationMeters)
    );
    let cumDist = 0;
    let gain = 0;
    let loss = 0;
    let minE = Infinity;
    let maxE = -Infinity;
    const pts = track.points.map((pt, idx) => {
      if (idx > 0) {
        const prev = track.points[idx - 1];
        const segD = Math.hypot(pt.easting - prev.easting, pt.northing - prev.northing);
        cumDist += segD;
        if (
          typeof pt.elevationMeters === 'number' &&
          typeof prev.elevationMeters === 'number'
        ) {
          const dE = pt.elevationMeters - prev.elevationMeters;
          if (dE > 0) gain += dE;
          else loss += Math.abs(dE);
        }
      }
      const elev =
        typeof pt.elevationMeters === 'number' && Number.isFinite(pt.elevationMeters)
          ? pt.elevationMeters
          : null;
      if (elev !== null) {
        if (elev < minE) minE = elev;
        if (elev > maxE) maxE = elev;
      }
      return {
        index: idx,
        lat: pt.lat ?? 0,
        lng: pt.lon ?? 0,
        dist2D: cumDist,
        dist3D: cumDist,
        elev,
        rawElev: elev,
        slopeDeg: 0,
        pathSlopeDeg: 0,
        terrainSlopeDeg: null,
        isSteepCrossSlope: false,
        severity: 'safe' as const,
        colorHex: '#22c55e',
      };
    });

    return {
      points: pts,
      totalDistance2D: cumDist || track.totalDistanceMeters || 0,
      totalDistance3D: cumDist || track.totalDistanceMeters || 0,
      elevationGain: Math.round(gain),
      elevationLoss: Math.round(loss),
      minElev: hasVertexElev && Number.isFinite(minE) ? Math.round(minE) : null,
      maxElev: hasVertexElev && Number.isFinite(maxE) ? Math.round(maxE) : null,
      maxSlopeDeg: track.slopeSummary?.maxSlopeAngleDeg ?? 0,
      maxPathSlopeDeg: track.slopeSummary?.maxSlopeAngleDeg ?? 0,
      maxTerrainSlopeDeg: null,
      hasDangerSlope: Boolean(track.slopeSummary?.hasDangerSlope),
      hasSteepCrossSlope: false,
      hasElevationData: hasVertexElev,
      offlineNotice: null,
      demSourceBadge: hasVertexElev ? 'GPX <ele>' : 'DEM: Terrarium ~30m',
      steepCrossSlopeWarning: null,
    };
  }, [topography, track]);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = draftName.trim() || track.name;
    onUpdateTrack({
      ...track,
      name: cleanedName,
      description: draftNotes.trim(),
    });
    setIsEditing(false);
  };

  return (
    <div
      data-testid="gaia-track-bottom-sheet"
      data-track-id={track.id}
      data-interactive-ui="true"
      style={{ zIndex: 1050 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-0 left-0 right-0 z-[1050] w-full pb-[env(safe-area-inset-bottom)] pointer-events-auto bg-neutral-900 border-t border-neutral-700 shadow-2xl text-white select-none"
    >
      {/* 1. HEADER: Track/Route Name, Source/Type Badge, and Close (×) Button */}
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-neutral-800">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400 shrink-0">
            <RouteIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                data-testid="track-bottom-sheet-title"
                className="text-xs sm:text-sm font-bold text-white truncate max-w-[200px] sm:max-w-[340px]"
              >
                {track.name}
              </span>
              <span
                data-testid="track-bottom-sheet-badge"
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider border shrink-0 ${
                  isGpx
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700/80'
                    : 'bg-sky-950 text-sky-300 border-sky-700/80'
                }`}
              >
                {sourceBadgeLabel}
              </span>
            </div>
            {track.description && !isEditing && (
              <p
                data-testid="track-bottom-sheet-notes"
                className="text-[10px] text-neutral-400 truncate mt-0.5"
              >
                {track.description}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          data-testid="track-bottom-sheet-close-btn"
          aria-label="Tutup Detail Track"
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inline Rename / Notes Editor (when Edit is active) */}
      {isEditing && (
        <form
          data-testid="track-bottom-sheet-edit-form"
          onSubmit={handleSaveEdit}
          className="px-3 py-2 bg-neutral-950 border-b border-neutral-800 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Nama Track / Rute
              </label>
              <input
                type="text"
                data-testid="track-bottom-sheet-edit-name-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Nama Track / Rute"
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Catatan / Keterangan
              </label>
              <input
                type="text"
                data-testid="track-bottom-sheet-edit-notes-input"
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Tambahkan catatan..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              data-testid="track-bottom-sheet-edit-cancel-btn"
              onClick={() => {
                setDraftName(track.name);
                setDraftNotes(track.description || '');
                setIsEditing(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              data-testid="track-bottom-sheet-edit-save-btn"
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      )}

      {/* Inline Delete Confirmation Bar (when Hapus is tapped) */}
      {isConfirmingDelete && (
        <div
          data-testid="track-bottom-sheet-delete-confirm-bar"
          className="px-3 py-2 bg-rose-950 border-b border-rose-800 flex items-center justify-between gap-2"
        >
          <span className="text-xs font-semibold text-rose-200 truncate">
            Hapus &ldquo;{track.name}&rdquo; dari peta?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="track-bottom-sheet-cancel-delete-btn"
              onClick={() => setIsConfirmingDelete(false)}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              data-testid="track-bottom-sheet-confirm-delete-btn"
              onClick={() => onDeleteTrack(track.id)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      )}

      {/* 2. FOUR QUICK ACTION BUTTONS: Fokus Peta | Edit | Bagikan / GPX | Hapus */}
      <div className="px-3 py-2 bg-neutral-900 border-b border-neutral-800 grid grid-cols-4 gap-1.5">
        <button
          type="button"
          data-testid="track-bottom-sheet-focus-btn"
          onClick={() => onFocusTrack(track)}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-sky-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Fokus Peta</span>
        </button>

        <button
          type="button"
          data-testid="track-bottom-sheet-edit-btn"
          onClick={() => {
            setIsConfirmingDelete(false);
            setIsEditing((prev) => !prev);
          }}
          className={`px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate ${
            isEditing
              ? 'bg-amber-600 text-white border-amber-500'
              : 'bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-amber-300'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Edit</span>
        </button>

        <button
          type="button"
          data-testid="track-bottom-sheet-share-gpx-btn"
          onClick={() => onShareTrackGpx(track)}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Bagikan / GPX</span>
        </button>

        <button
          type="button"
          data-testid="track-bottom-sheet-delete-btn"
          onClick={() => {
            setIsEditing(false);
            setIsConfirmingDelete((prev) => !prev);
          }}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-rose-950/90 hover:bg-rose-900 active:bg-rose-800 border border-rose-800/80 text-rose-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Hapus</span>
        </button>
      </div>

      {/* 3. KEY STATS ROW: Total Distance (km), Total Ascent (m), Min/Max Elevation (mdpl), and Estimasi Waktu (Naismith) */}
      <div
        data-testid="track-bottom-sheet-stats-row"
        className="px-3 py-1.5 bg-neutral-950 border-b border-neutral-800 space-y-1.5"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="flex flex-col items-center justify-center bg-neutral-900/70 rounded-lg py-1 px-1.5 border border-neutral-800/80">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Ruler className="w-3 h-3 text-sky-400" />
              <span>Total Jarak</span>
            </span>
            <span
              data-testid="track-bottom-sheet-stat-distance"
              className="text-xs sm:text-sm font-mono font-bold text-white tabular-nums"
            >
              {stats.distanceKmText}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center bg-neutral-900/70 rounded-lg py-1 px-1.5 border border-neutral-800/80">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3 text-emerald-400" />
              <span>Total Tanjakan</span>
            </span>
            <span
              data-testid="track-bottom-sheet-stat-ascent"
              className="text-xs sm:text-sm font-mono font-bold text-emerald-400 tabular-nums"
            >
              {stats.ascentMetersText}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center bg-neutral-900/70 rounded-lg py-1 px-1.5 border border-neutral-800/80">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Mountain className="w-3 h-3 text-amber-400" />
              <span>Min / Maks Elevasi</span>
            </span>
            <span
              data-testid="track-bottom-sheet-stat-elevation"
              className="text-xs sm:text-sm font-mono font-bold text-amber-300 tabular-nums truncate max-w-full"
            >
              {stats.minMaxElevMdplText}
            </span>
          </div>

          <div
            data-testid="track-bottom-sheet-naismith-block"
            className="flex flex-col items-center justify-center bg-neutral-900/70 rounded-lg py-1 px-1.5 border border-cyan-500/30"
          >
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" />
              <span>Estimasi Waktu (Naismith)</span>
            </span>
            <span
              data-testid="track-bottom-sheet-stat-naismith"
              className="text-xs sm:text-sm font-mono font-bold text-cyan-300 tabular-nums"
            >
              {naismithEstimate.formatted}
            </span>
            <span
              data-testid="track-bottom-sheet-naismith-subtitle"
              className="text-[9px] font-mono text-neutral-400 truncate max-w-full"
            >
              Jarak + Tanjakan • Naismith Rule
            </span>
          </div>
        </div>

        {/* Compact 3-Pill Pace Profile Toggle + Breakdown */}
        <div
          data-testid="track-bottom-sheet-naismith-controls"
          className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-800"
        >
          <span className="text-[10px] font-mono text-neutral-400">
            Jarak ({naismithEstimate.horizontalMinutes} mnt) + Tanjakan ({naismithEstimate.ascentMinutes} mnt) • Naismith Rule
          </span>
          <div className="flex items-center gap-1">
            {NAISMITH_PACE_PROFILE_OPTIONS.map((opt) => {
              const isSelected = paceProfile === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`naismith-profile-${opt.id}`}
                  aria-pressed={isSelected}
                  title={opt.fullLabel}
                  onClick={() => handleSelectPaceProfile(opt.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold transition-colors cursor-pointer ${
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
      </div>

      {/* 4. ON-DEMAND ELEVATION PROFILE CHART */}
      <ElevationProfileSheet
        topography={effectiveTopography}
        routeTitle={track.name}
        isLoading={isLoadingTopography}
        isRouteBuilderMode={false}
        isNavigateToMode={false}
        onScrubPointChange={onScrubPointChange}
        onExpandedChange={onExpandedChange}
        embeddedInTrackSheet={true}
      />
    </div>
  );
};
