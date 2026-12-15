import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Square,
  MapPinPlus,
  Navigation,
  Mountain,
  Clock,
  Activity,
  Check,
  X,
  Download,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  TracklogSessionSnapshot,
  QuickWaypointSnapshot,
  QUICK_WAYPOINT_PRESET_CHIPS,
  formatTracklogDurationHMS,
  getTracklogElapsedMs,
  formatDefaultTracklogName,
  formatNextQuickWaypointDefaultName,
  resolveQuickWaypointPresetName,
} from '../utils/tracklogEngine';
import { MapWaypoint } from '../types/map';

interface TracklogRecorderHudProps {
  session: TracklogSessionSnapshot;
  liveGpsAccuracy: number | null;
  liveGpsAltitude: number | null;
  onStartOrResume: () => void;
  onPause: () => void;
  onOpenQuickWaypoint: () => void;
  onOpenStopSaveModal: () => void;
  onDiscardSession: () => void;
  // Quick Waypoint Modal State
  quickWpModalOpen: boolean;
  quickWpSnapshot: QuickWaypointSnapshot | null;
  onCloseQuickWpModal: () => void;
  onConfirmSaveQuickWaypoint: (payload: {
    name: string;
    note: string;
    presetChip?: string;
    category: MapWaypoint['category'];
    snapshot: QuickWaypointSnapshot;
  }) => void;
  // Stop & Save Modal State
  stopSaveModalOpen: boolean;
  onCloseStopSaveModal: () => void;
  onConfirmStopAndSaveGpx: (trackName: string) => void;
}

export const TracklogRecorderHud: React.FC<TracklogRecorderHudProps> = ({
  session,
  liveGpsAccuracy,
  liveGpsAltitude,
  onStartOrResume,
  onPause,
  onOpenQuickWaypoint,
  onOpenStopSaveModal,
  onDiscardSession,
  quickWpModalOpen,
  quickWpSnapshot,
  onCloseQuickWpModal,
  onConfirmSaveQuickWaypoint,
  stopSaveModalOpen,
  onCloseStopSaveModal,
  onConfirmStopAndSaveGpx,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 500ms while RECORDING so HH:MM:SS timer updates smoothly
  useEffect(() => {
    if (session.state !== 'RECORDING') {
      setNowMs(Date.now());
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [session.state]);

  // Quick Waypoint form state
  const [wpName, setWpName] = useState<string>('');
  const [wpNote, setWpNote] = useState<string>('');
  const [selectedChip, setSelectedChip] = useState<string | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<MapWaypoint['category']>('post');
  const wpNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (quickWpModalOpen) {
      const defaultName = formatNextQuickWaypointDefaultName(session.waypoints.length);
      setWpName(defaultName);
      setWpNote('');
      setSelectedChip(undefined);
      setSelectedCategory('post');
      // Auto-select input text for fast 1-tap overwrite in the field
      const timeoutId = window.setTimeout(() => {
        if (wpNameInputRef.current) {
          wpNameInputRef.current.focus();
          wpNameInputRef.current.select();
        }
      }, 30);
      return () => window.clearTimeout(timeoutId);
    }
  }, [quickWpModalOpen, session.waypoints.length]);

  // Stop & Save Track Name form state
  const [trackName, setTrackName] = useState<string>('');
  const trackNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (stopSaveModalOpen) {
      setTrackName(formatDefaultTracklogName(new Date()));
      const timeoutId = window.setTimeout(() => {
        if (trackNameInputRef.current) {
          trackNameInputRef.current.focus();
          trackNameInputRef.current.select();
        }
      }, 30);
      return () => window.clearTimeout(timeoutId);
    }
  }, [stopSaveModalOpen]);

  const elapsedMs = getTracklogElapsedMs(session, nowMs);
  const formattedDuration = formatTracklogDurationHMS(elapsedMs);
  const distanceKm = (session.totalDistanceMeters / 1000).toFixed(2);

  const effectiveElevation =
    liveGpsAltitude !== null && Number.isFinite(liveGpsAltitude)
      ? liveGpsAltitude
      : session.currentElevationMeters;
  const effectiveAccuracy =
    liveGpsAccuracy !== null && Number.isFinite(liveGpsAccuracy)
      ? liveGpsAccuracy
      : session.lastAccuracyMeters;

  const isAccuracyAcceptable =
    effectiveAccuracy !== null && effectiveAccuracy <= 15;

  const handleSelectPresetChip = (chip: string) => {
    const resolved = resolveQuickWaypointPresetName(chip, session.waypoints);
    setSelectedChip(chip);
    setWpName(resolved.name);
    setSelectedCategory(resolved.category);
  };

  const handleQuickWpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickWpSnapshot) return;
    const finalName =
      wpName.trim() || formatNextQuickWaypointDefaultName(session.waypoints.length);
    onConfirmSaveQuickWaypoint({
      name: finalName,
      note: wpNote.trim(),
      presetChip: selectedChip,
      category: selectedCategory,
      snapshot: quickWpSnapshot,
    });
  };

  const handleStopSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTrackName = trackName.trim() || formatDefaultTracklogName(new Date());
    onConfirmStopAndSaveGpx(finalTrackName);
  };

  const hasRecordedData =
    session.state !== 'IDLE' || session.points.length > 0 || session.waypoints.length > 0;

  const isHudActive = session.state === 'RECORDING' || session.state === 'PAUSED';

  return (
    <>
      {/* COMPACT FLOATING RECORDER HUD (Mobile/Tablet-Only: flex lg:hidden, shown only when RECORDING or PAUSED) */}
      {isHudActive && (
        <div
          data-testid="tracklog-recorder-hud"
          className="pointer-events-auto bg-neutral-900/95 border border-slate-700/80 rounded-xl shadow-2xl px-2.5 py-1.5 text-slate-100 flex lg:hidden flex-col gap-1 max-w-[94vw] sm:max-w-md transition-all"
        >
          {/* Top Row: Status Badge + Live Telemetry Metrics */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            {/* Status Indicator */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                data-testid="tracklog-state-badge"
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                  session.state === 'RECORDING'
                    ? 'bg-red-950/90 text-red-300 border-red-500/60'
                    : 'bg-amber-950/90 text-amber-300 border-amber-500/60'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    session.state === 'RECORDING'
                      ? 'bg-red-500 animate-ping'
                      : 'bg-amber-400'
                  }`}
                />
                {session.state === 'RECORDING' ? 'REC' : 'JEDA'}
              </span>
              {session.points.length > 0 && (
                <span
                  data-testid="tracklog-points-count"
                  className="text-[10px] text-slate-400 hidden sm:inline"
                  title="Jumlah titik tracklog yang lolos filter Anti-Spiderweb"
                >
                  {session.points.length} pt
                </span>
              )}
            </div>

            {/* 4 Live Metrics: Distance (km), Duration (HH:MM:SS), Elevation (m), Accuracy (±m) */}
            <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
              <div
                className="flex items-center gap-1 shrink-0"
                title="Jarak Tempuh Tracklog (km)"
              >
                <Navigation className="w-3 h-3 text-orange-400" />
                <span
                  data-testid="tracklog-metric-distance"
                  className="font-bold text-white"
                >
                  {distanceKm} km
                </span>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                title="Durasi Perekaman (HH:MM:SS)"
              >
                <Clock className="w-3 h-3 text-sky-400" />
                <span
                  data-testid="tracklog-metric-duration"
                  className="font-bold text-slate-200"
                >
                  {formattedDuration}
                </span>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                title="Elevasi Saat Ini (mdpl)"
              >
                <Mountain className="w-3 h-3 text-emerald-400" />
                <span
                  data-testid="tracklog-metric-elevation"
                  className="text-slate-200"
                >
                  {effectiveElevation !== null && Number.isFinite(effectiveElevation)
                    ? `${Math.round(effectiveElevation)} m`
                    : '- m'}
                </span>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                title="Akurasi GPS (Filter Anti-Spiderweb: <= 15m & jarak >= 5m)"
              >
                <Activity
                  className={`w-3 h-3 ${
                    effectiveAccuracy === null
                      ? 'text-slate-500'
                      : isAccuracyAcceptable
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                />
                <span
                  data-testid="tracklog-metric-accuracy"
                  className={`font-semibold ${
                    effectiveAccuracy === null
                      ? 'text-slate-400'
                      : isAccuracyAcceptable
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }`}
                >
                  {effectiveAccuracy !== null && Number.isFinite(effectiveAccuracy)
                    ? `±${Math.round(effectiveAccuracy)}m`
                    : '±-m'}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Row: 3 Action Buttons (Jeda/Lanjut, Selesai, + WP) */}
          <div className="flex items-center gap-1.5">
            {/* 1. Pause / Resume Button */}
            {session.state === 'RECORDING' ? (
              <button
                type="button"
                data-testid="tracklog-start-pause-btn"
                onClick={onPause}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 hover:bg-amber-500 text-white shadow transition-colors cursor-pointer"
                title="Jeda Perekaman Tracklog"
              >
                <Pause className="w-3 h-3 fill-current" />
                <span>Jeda</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="tracklog-start-pause-btn"
                onClick={onStartOrResume}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-600 hover:bg-red-500 text-white shadow transition-colors cursor-pointer"
                title="Lanjutkan Perekaman Tracklog"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Lanjut</span>
              </button>
            )}

            {/* 2. Stop & Save ("Selesai") Button */}
            <button
              type="button"
              data-testid="tracklog-stop-save-btn"
              onClick={onOpenStopSaveModal}
              disabled={!hasRecordedData}
              className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                hasRecordedData
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer'
                  : 'bg-slate-800/70 text-slate-500 border border-slate-700/60 cursor-not-allowed'
              }`}
              title="Selesai & Ekspor GPX 1.1 Gabungan (Track + Waypoint)"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Selesai</span>
            </button>

            {/* 3. Prominent Quick Waypoint ("+ WP") Button */}
            <button
              type="button"
              data-testid="tracklog-quick-wp-btn"
              onClick={onOpenQuickWaypoint}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-orange-600 hover:bg-orange-500 text-white shadow transition-colors cursor-pointer"
              title="Tandai Quick Waypoint Instan (1-Tap Snapshot Koordinat)"
            >
              <MapPinPlus className="w-3.5 h-3.5" />
              <span>+ WP</span>
              {session.waypoints.length > 0 && (
                <span
                  data-testid="tracklog-wp-count-badge"
                  className="ml-0.5 px-1 py-0.2 bg-black/30 rounded text-[10px] font-mono"
                >
                  {session.waypoints.length}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* MODULE 3: FAST "QUICK WAYPOINT" MODAL (1-Tap Field Entry) */}
      {quickWpModalOpen && quickWpSnapshot && (
        <div
          data-testid="quick-waypoint-modal"
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4 pointer-events-auto"
        >
          <div className="w-full sm:max-w-md bg-slate-900 border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-150">
            {/* Header with Instant Coordinate Snapshot badge */}
            <div className="flex items-center justify-between px-4 py-3 bg-slate-950/90 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                  <MapPinPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white leading-tight">
                    Quick Waypoint Lapangan
                  </h3>
                  <p
                    data-testid="quick-wp-snapshot-coords"
                    className="text-[11px] font-mono text-emerald-400"
                  >
                    Snapshot: {quickWpSnapshot.lat.toFixed(6)}, {quickWpSnapshot.lng.toFixed(6)}
                    {quickWpSnapshot.altitude !== null
                      ? ` • ${Math.round(quickWpSnapshot.altitude)}m`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseQuickWpModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Tutup Quick Waypoint"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickWpSubmit} className="p-4 space-y-3.5">
              {/* 1-Tap Quick Preset Chips */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Preset Cepat (1-Tap)
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_WAYPOINT_PRESET_CHIPS.map((chip) => {
                    const isSelected = selectedChip === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        data-testid={`quick-wp-chip-${chip.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                        onClick={() => handleSelectPresetChip(chip)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-orange-600 text-white border-orange-400 shadow-md'
                            : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-filled & Auto-selected Waypoint Name Input */}
              <div>
                <label
                  htmlFor="quick-wp-name-input"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                >
                  Nama Waypoint
                </label>
                <input
                  id="quick-wp-name-input"
                  ref={wpNameInputRef}
                  data-testid="quick-wp-name-input"
                  type="text"
                  value={wpName}
                  onChange={(e) => setWpName(e.target.value)}
                  placeholder="WP-01"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-orange-500 focus:outline-none text-sm font-bold text-white"
                />
              </div>

              {/* Optional single-line note input */}
              <div>
                <label
                  htmlFor="quick-wp-note-input"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                >
                  Catatan Singkat (Opsional)
                </label>
                <input
                  id="quick-wp-note-input"
                  data-testid="quick-wp-note-input"
                  type="text"
                  value={wpNote}
                  onChange={(e) => setWpNote(e.target.value)}
                  placeholder="Catatan singkat... (misal: Debit air deras / jalur bercabang)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-orange-500 focus:outline-none text-xs text-slate-200"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCloseQuickWpModal}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  data-testid="quick-wp-save-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white shadow-lg transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODULE 4: UNIFIED GPX 1.1 STOP & SAVE MODAL */}
      {stopSaveModalOpen && (
        <div
          data-testid="tracklog-save-modal"
          className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 pointer-events-auto"
        >
          <div className="w-full sm:max-w-md bg-slate-900 border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-950/90 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white leading-tight">
                    Simpan & Ekspor GPX 1.1
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Tracklog + Waypoint disimpan ke Layer Aktif & diunduh (.gpx)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseStopSaveModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStopSaveSubmit} className="p-4 space-y-3.5">
              {/* Summary Metrics Grid */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-center font-mono">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Jarak</div>
                  <div className="text-xs font-bold text-white">{distanceKm} km</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Durasi</div>
                  <div className="text-xs font-bold text-sky-400">{formattedDuration}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Titik / WP</div>
                  <div className="text-xs font-bold text-emerald-400">
                    {session.points.length} pt / {session.waypoints.length} WP
                  </div>
                </div>
              </div>

              {session.points.length === 0 && session.waypoints.length === 0 && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-950/60 border border-amber-700/50 text-amber-300 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Belum ada titik yang terekam. Anda tetap dapat mengunduh kerangka GPX atau menghapus sesi ini.
                  </span>
                </div>
              )}

              <div>
                <label
                  htmlFor="tracklog-name-input"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                >
                  Nama Tracklog (GPX 1.1)
                </label>
                <input
                  id="tracklog-name-input"
                  ref={trackNameInputRef}
                  data-testid="tracklog-name-input"
                  type="text"
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  placeholder="Track_YYYY-MM-DD_HHmm"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm font-bold text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-testid="tracklog-discard-btn"
                  onClick={onDiscardSession}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-red-950/70 hover:bg-red-900/80 text-red-300 border border-red-800/60 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Sesi</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCloseStopSaveModal}
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    data-testid="tracklog-confirm-save-gpx-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Simpan & Unduh GPX</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
