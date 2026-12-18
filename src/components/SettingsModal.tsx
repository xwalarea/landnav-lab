import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Settings,
  Globe,
  Ruler,
  Sun,
  Compass,
  Info,
  ShieldAlert,
  Database,
  HardDrive,
  Trash2,
  CheckCircle2,
  Loader2,
  Activity,
  RotateCcw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Layers,
  Crown,
  Key,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  useLicenseStatus,
  activateOfflineLicense,
  deactivateToFreeMode,
  setDevAccessStorage,
} from '../services/licenseService';
import {
  useSettings,
  AppLanguage,
  MeasurementUnits,
  NorthReferenceMode,
  TracklogRecordingProfile,
  OfflineStorageEstimate,
  estimateOfflineStorageUsage,
  clearMapAndDemCaches,
} from '../services/settingsService';
import {
  CompassCalibrationState,
  CompassSensorStatus,
  CompassOrientationEventLike,
  loadCompassCalibrationState,
  saveCompassOffsetDeg,
  markCompassCalibratedNow,
  resetCompassOffsetOnly,
  subscribeCompassCalibration,
  resolveCompassReadingFromEvent,
  evaluateCompassSensorStatus,
  applyCompassOffsetDeg,
  formatSignedCompassOffset,
  formatCardinalDirection,
  clampCompassOffsetDeg,
  isDeviceOrientationSupported,
  requiresIosOrientationPermission,
  requestCompassSensorPermission,
} from '../utils/compassCalibration';
import {
  VectorLabelVisibilitySettings,
  loadVectorLabelVisibilitySettings,
  updateVectorLabelVisibilitySettings,
  subscribeVectorLabelVisibilitySettings,
} from '../utils/vectorLabelSettings';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClearInMemoryTileCache?: () => void;
  initialFocusSection?: 'license' | null;
}

export function formatAppVersionBadge(rawVersion: string): string {
  const clean = rawVersion.trim().replace(/^v/i, '');
  if (!clean) return 'v0.0';
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);
  if (match) {
    const [, major, minor, patch, rest] = match;
    if (patch === '0' && !rest) {
      return `v${major}.${minor}`;
    }
    return `v${major}.${minor}.${patch}${rest}`;
  }
  return `v${clean}`;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onClearInMemoryTileCache,
  initialFocusSection = null,
}) => {
  const { settings, updateSettings, t } = useSettings();
  const isId = settings.language === 'id';
  const { isProActive, isDevAccessEnabled } = useLicenseStatus();

  const licenseSectionRef = useRef<HTMLElement | null>(null);
  const [licenseCodeInput, setLicenseCodeInput] = useState<string>('');
  const [licenseFeedback, setLicenseFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [licenseDevTapCount, setLicenseDevTapCount] = useState<number>(0);
  const [isDevButtonRevealed, setIsDevButtonRevealed] = useState<boolean>(false);

  const [storageEstimate, setStorageEstimate] = useState<OfflineStorageEstimate | null>(null);
  const [isEstimatingStorage, setIsEstimatingStorage] = useState(false);
  const [confirmClearStep, setConfirmClearStep] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [clearCacheStatusMsg, setClearCacheStatusMsg] = useState<string | null>(null);

  // Compass Sensor Calibration state
  const [compassState, setCompassState] = useState<CompassCalibrationState>(() =>
    loadCompassCalibrationState()
  );
  // Vector Data Label Visibility state
  const [vectorLabels, setVectorLabels] = useState<VectorLabelVisibilitySettings>(() =>
    loadVectorLabelVisibilitySettings()
  );
  const [compassStatus, setCompassStatus] = useState<CompassSensorStatus>('checking');
  const [rawHeadingDeg, setRawHeadingDeg] = useState<number | null>(null);
  const [sensorAccuracyDeg, setSensorAccuracyDeg] = useState<number | null>(null);
  const [isCalibrateGuideOpen, setIsCalibrateGuideOpen] = useState(false);
  const [calibratedFeedbackMsg, setCalibratedFeedbackMsg] = useState<string | null>(null);
  const receivedAbsoluteCompassRef = useRef(false);
  const receivedAnyCompassReadingRef = useRef(false);

  const refreshStorageEstimate = useCallback(async () => {
    setIsEstimatingStorage(true);
    try {
      const est = await estimateOfflineStorageUsage();
      setStorageEstimate(est);
    } finally {
      setIsEstimatingStorage(false);
    }
  }, []);

  useEffect(() => {
    return subscribeCompassCalibration((nextState) => {
      setCompassState(nextState);
    });
  }, []);

  useEffect(() => {
    return subscribeVectorLabelVisibilitySettings((nextLabels) => {
      setVectorLabels(nextLabels);
    });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setConfirmClearStep(false);
      setClearCacheStatusMsg(null);
      setCalibratedFeedbackMsg(null);
      setLicenseFeedback(null);
      setLicenseDevTapCount(0);
      setIsDevButtonRevealed(isDevAccessEnabled);
      setCompassState(loadCompassCalibrationState());
      setVectorLabels(loadVectorLabelVisibilitySettings());
      void refreshStorageEstimate();
      if (initialFocusSection === 'license') {
        const timer = window.setTimeout(() => {
          licenseSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 60);
        return () => window.clearTimeout(timer);
      }
    } else {
      setIsCalibrateGuideOpen(false);
    }
  }, [isOpen, refreshStorageEstimate, initialFocusSection, isDevAccessEnabled]);

  // Safe live compass sensor listener active ONLY while Settings modal is open
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      return;
    }

    if (!isDeviceOrientationSupported()) {
      setCompassStatus('unavailable');
      setRawHeadingDeg(null);
      setSensorAccuracyDeg(null);
      return;
    }

    let isMounted = true;
    receivedAbsoluteCompassRef.current = false;
    receivedAnyCompassReadingRef.current = false;
    setCompassStatus(requiresIosOrientationPermission() ? 'permission_required' : 'checking');

    const handleOrientation = (evt: Event) => {
      if (!isMounted) return;
      const orientationEvt = evt as unknown as CompassOrientationEventLike;
      const resolved = resolveCompassReadingFromEvent(orientationEvt);
      if (!resolved) return;

      if (orientationEvt.type === 'deviceorientationabsolute' || resolved.isAbsolute) {
        receivedAbsoluteCompassRef.current = true;
      } else if (receivedAbsoluteCompassRef.current) {
        return;
      }

      receivedAnyCompassReadingRef.current = true;
      setRawHeadingDeg(resolved.rawHeadingDeg);
      setSensorAccuracyDeg(resolved.accuracyDeg);
      setCompassStatus(evaluateCompassSensorStatus(resolved));
    };

    const hasAbsoluteEvent = 'ondeviceorientationabsolute' in window;
    try {
      if (hasAbsoluteEvent) {
        window.addEventListener('deviceorientationabsolute', handleOrientation, true);
      }
      window.addEventListener('deviceorientation', handleOrientation, true);
    } catch {
      setCompassStatus('unavailable');
      return;
    }

    const probeTimeoutId = window.setTimeout(() => {
      if (!isMounted) return;
      if (!receivedAnyCompassReadingRef.current) {
        setCompassStatus(
          requiresIosOrientationPermission() ? 'permission_required' : 'unavailable'
        );
      }
    }, 2000);

    return () => {
      isMounted = false;
      window.clearTimeout(probeTimeoutId);
      try {
        if (hasAbsoluteEvent) {
          window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
        }
        window.removeEventListener('deviceorientation', handleOrientation, true);
      } catch {
        // Ignore cleanup errors in restricted environments
      }
    };
  }, [isOpen]);

  const handleToggleCalibrateGuide = useCallback(async () => {
    setCalibratedFeedbackMsg(null);
    if (requiresIosOrientationPermission() && compassStatus === 'permission_required') {
      const perm = await requestCompassSensorPermission();
      if (perm === 'granted') {
        setCompassStatus('checking');
      } else if (perm === 'denied') {
        setCompassStatus('unavailable');
      }
    }
    setIsCalibrateGuideOpen((prev) => !prev);
  }, [compassStatus]);

  const handleChangeCompassOffset = useCallback((nextValue: number) => {
    const nextState = saveCompassOffsetDeg(clampCompassOffsetDeg(nextValue));
    setCompassState(nextState);
  }, []);

  const handleResetCompassOffset = useCallback(() => {
    const nextState = resetCompassOffsetOnly();
    setCompassState(nextState);
  }, []);

  const handleMarkCalibrated = useCallback(() => {
    const nextState = markCompassCalibratedNow();
    setCompassState(nextState);
    if (receivedAnyCompassReadingRef.current && compassStatus === 'needs_calibration') {
      setCompassStatus('active');
    }
    setCalibratedFeedbackMsg(
      isId
        ? 'Kalibrasi kompas dicatat. Periksa kesesuaian arah utara.'
        : 'Compass calibration recorded. Verify heading alignment.'
    );
  }, [compassStatus, isId]);

  const handleActivateOfflineLicense = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const result = activateOfflineLicense(licenseCodeInput);
      setLicenseFeedback({ ok: result.ok, text: result.message });
      if (result.ok) {
        setLicenseCodeInput('');
      }
    },
    [licenseCodeInput]
  );

  const handleSwitchToFreeMode = useCallback(() => {
    deactivateToFreeMode();
    setIsDevButtonRevealed(false);
    setLicenseDevTapCount(0);
    setLicenseFeedback({
      ok: true,
      text: isId
        ? 'Berhasil beralih ke Mode FREE (lisensi dinonaktifkan).'
        : 'Switched to FREE Mode (license deactivated).',
    });
  }, [isId]);

  const handleActivateDeveloperPro = useCallback(() => {
    setDevAccessStorage(true);
    setIsDevButtonRevealed(true);
    setLicenseFeedback({
      ok: true,
      text: isId
        ? 'Akses Pengembang (PRO) diaktifkan dan tersimpan secara lokal.'
        : 'Developer Access (PRO) enabled and persisted locally.',
    });
  }, [isId]);

  const handleLicenseStatusVersionTap = useCallback(() => {
    setLicenseDevTapCount((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        setIsDevButtonRevealed(true);
        setLicenseFeedback({
          ok: true,
          text: isId
            ? 'Opsi akses pengembang lokal terbuka di bawah.'
            : 'Local developer access button unlocked below.',
        });
        return 0;
      }
      return next;
    });
  }, [isId]);

  const handleConfirmClearCaches = useCallback(async () => {
    setIsClearingCache(true);
    setClearCacheStatusMsg(null);
    try {
      onClearInMemoryTileCache?.();
      const result = await clearMapAndDemCaches();
      setStorageEstimate(result.estimateAfter);
      setConfirmClearStep(false);
      setClearCacheStatusMsg(
        isId
          ? 'Cache peta & DEM berhasil dibersihkan. Waypoint, Rute, Tracklog & Peta Kustom Anda tetap aman.'
          : 'Map & DEM tile caches cleared. Your Waypoints, Routes, Tracklogs & Custom Maps remain safe.'
      );
    } finally {
      setIsClearingCache(false);
    }
  }, [isId, onClearInMemoryTileCache]);

  if (!isOpen) return null;

  const languageOptions: Array<{ id: AppLanguage; label: string }> = [
    { id: 'id', label: 'Indonesia' },
    { id: 'en', label: 'English' },
  ];

  const unitOptions: Array<{ id: MeasurementUnits; label: string }> = [
    { id: 'metric', label: 'Metric (km, m)' },
    { id: 'imperial', label: 'Imperial (mi, ft)' },
  ];

  const northRefOptions: Array<{ id: NorthReferenceMode; label: string }> = [
    { id: 'true', label: 'True North' },
    { id: 'magnetic', label: 'Magnetic North' },
  ];

  const recordingProfileOptions: Array<{ id: TracklogRecordingProfile; label: string }> = [
    { id: 'walking', label: t('recordingProfileWalking') },
    { id: 'cycling', label: t('recordingProfileCycling') },
    { id: 'driving', label: t('recordingProfileDriving') },
    { id: 'ultra_saver', label: t('recordingProfileUltraSaver') },
  ];

  const modalContent = (
    <div
      data-testid="settings-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[1500] bg-black/60 flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('Settings')}
        data-testid="settings-modal"
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 text-white border border-neutral-800 sm:rounded-2xl shadow-2xl w-full max-w-lg h-full sm:h-auto sm:max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Minimalist Dark Top Header matching Gaia-style "Data" menu */}
        <div className="px-4 py-3 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2
              data-testid="settings-modal-title"
              className="text-base sm:text-lg font-bold tracking-tight text-white"
            >
              {t('Settings')}
            </h2>
          </div>

          <button
            type="button"
            data-testid="settings-modal-close-btn"
            aria-label={t('Close')}
            title={t('Close')}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white border border-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {/* SECTION 1: GENERAL (UMUM) */}
          <section
            data-testid="settings-section-general"
            className="space-y-3 bg-neutral-950/60 border border-neutral-800/90 rounded-xl p-3.5"
          >
            <div className="flex items-center justify-between border-b border-neutral-800/80 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {isId ? '1. UMUM (GENERAL)' : '1. GENERAL (UMUM)'}
              </span>
            </div>

            {/* Language Selector: [Indonesia] / [English] */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{t('Language')}</span>
                </span>
                <span className="text-[10px] font-mono text-neutral-400 uppercase">
                  {settings.language}
                </span>
              </div>
              <div
                role="group"
                aria-label={t('Language')}
                className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800"
              >
                {languageOptions.map((opt) => {
                  const active = settings.language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`settings-lang-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => updateSettings({ language: opt.id })}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Units Selector: [Metric (km, m)] / [Imperial (mi, ft)] */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{t('Units')}</span>
                </span>
              </div>
              <div
                role="group"
                aria-label={t('Units')}
                className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800"
              >
                {unitOptions.map((opt) => {
                  const active = settings.units === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`settings-units-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => updateSettings({ units: opt.id })}
                      className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 2: DISPLAY & GPS (LAYAR & GPS) */}
          <section
            data-testid="settings-section-display-gps"
            className="space-y-3 bg-neutral-950/60 border border-neutral-800/90 rounded-xl p-3.5"
          >
            <div className="flex items-center justify-between border-b border-neutral-800/80 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                {isId ? '2. LAYAR & GPS (DISPLAY & GPS)' : '2. DISPLAY & GPS (LAYAR & GPS)'}
              </span>
            </div>

            {/* Toggle Switch: Keep Screen On (Layar Tetap Menyala) during active REC or NavTo */}
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-semibold text-neutral-200">
                  <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Keep Screen On (Layar Tetap Menyala)</span>
                </div>
                <p className="text-[11px] text-neutral-400">
                  {isId
                    ? 'Cegah layar mati otomatis saat perekaman REC atau navigasi NavTo aktif.'
                    : 'Prevent screen sleep during active REC tracklog recording or NavTo guidance.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                data-testid="settings-keep-screen-on-toggle"
                aria-checked={settings.keepScreenOn}
                aria-label="Keep Screen On (Layar Tetap Menyala)"
                onClick={() => updateSettings({ keepScreenOn: !settings.keepScreenOn })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.keepScreenOn ? 'bg-emerald-600' : 'bg-neutral-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    settings.keepScreenOn ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* North Reference Selector: [True North] / [Magnetic North] */}
            <div className="space-y-1.5 pt-1 border-t border-neutral-800/60">
              <div className="flex items-center justify-between text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{t('North Reference')}</span>
                </span>
              </div>
              <div
                role="group"
                aria-label={t('North Reference')}
                className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800"
              >
                {northRefOptions.map((opt) => {
                  const active = settings.northReference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`settings-north-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => updateSettings({ northReference: opt.id })}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compass Sensor Calibration Card (Right below North Reference) */}
            {(() => {
              const calibratedHeading = applyCompassOffsetDeg(
                rawHeadingDeg,
                compassState.offsetDeg
              );
              const headingCardinal = formatCardinalDirection(
                calibratedHeading,
                settings.language
              );
              const statusMeta: Record<
                CompassSensorStatus,
                { label: string; badgeClass: string; dotClass: string }
              > = {
                active: {
                  label: isId ? 'Sensor Aktif' : 'Sensor Active',
                  badgeClass:
                    'bg-emerald-950/80 border-emerald-700/70 text-emerald-300',
                  dotClass: 'bg-emerald-400',
                },
                needs_calibration: {
                  label: isId ? 'Perlu Kalibrasi' : 'Needs Calibration',
                  badgeClass: 'bg-amber-950/80 border-amber-700/70 text-amber-300',
                  dotClass: 'bg-amber-400',
                },
                permission_required: {
                  label: isId ? 'Perlu Izin Sensor' : 'Permission Required',
                  badgeClass: 'bg-sky-950/80 border-sky-700/70 text-sky-300',
                  dotClass: 'bg-sky-400',
                },
                checking: {
                  label: isId ? 'Memeriksa Sensor...' : 'Checking Sensor...',
                  badgeClass: 'bg-neutral-800 border-neutral-700 text-neutral-300',
                  dotClass: 'bg-neutral-400 animate-pulse',
                },
                unavailable: {
                  label: isId ? 'Sensor Tidak Tersedia' : 'Sensor Unavailable',
                  badgeClass: 'bg-neutral-900 border-neutral-700 text-neutral-400',
                  dotClass: 'bg-neutral-500',
                },
              };
              const activeBadge = statusMeta[compassStatus];

              return (
                <div
                  data-testid="settings-compass-calibration-card"
                  className="space-y-2.5 pt-2 border-t border-neutral-800/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-neutral-200 font-semibold">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span data-testid="settings-compass-calibration-title">
                        {isId ? 'Kalibrasi Sensor Kompas' : 'Compass Calibration'}
                      </span>
                    </span>
                    <span
                      data-testid="settings-compass-status-badge"
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${activeBadge.badgeClass}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${activeBadge.dotClass}`}
                      />
                      <span>{activeBadge.label}</span>
                    </span>
                  </div>

                  <div className="bg-neutral-900/90 border border-neutral-800 rounded-xl p-2.5 space-y-2.5">
                    {/* Live Heading Readout & Calibrate Toggle */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold">
                          {isId ? 'Pembacaan Heading Langsung' : 'Live Compass Heading'}
                        </div>
                        <div
                          data-testid="settings-compass-live-heading"
                          className="flex items-baseline gap-2 font-mono"
                        >
                          <span className="text-base font-bold text-white">
                            {calibratedHeading !== null
                              ? `${Math.round(calibratedHeading)
                                  .toString()
                                  .padStart(3, '0')}°`
                              : '---°'}
                          </span>
                          <span className="text-xs font-bold text-emerald-400">
                            {calibratedHeading !== null ? headingCardinal : '--'}
                          </span>
                          {rawHeadingDeg !== null && (
                            <span className="text-[10px] text-neutral-400 truncate">
                              ({isId ? 'Sensor' : 'Raw'}{' '}
                              {Math.round(rawHeadingDeg).toString().padStart(3, '0')}°
                              {sensorAccuracyDeg !== null
                                ? ` ±${Math.round(Math.abs(sensorAccuracyDeg))}°`
                                : ''}
                              )
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="settings-compass-calibrate-toggle-btn"
                        aria-expanded={isCalibrateGuideOpen}
                        onClick={() => void handleToggleCalibrateGuide()}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                          isCalibrateGuideOpen
                            ? 'bg-sky-600 border-sky-500 text-white'
                            : 'bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-sky-300'
                        }`}
                      >
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>{isId ? 'Kalibrasi' : 'Calibrate'}</span>
                        {isCalibrateGuideOpen ? (
                          <ChevronUp className="w-3 h-3 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3 h-3 shrink-0" />
                        )}
                      </button>
                    </div>

                    {compassStatus === 'unavailable' && (
                      <p
                        data-testid="settings-compass-unavailable-note"
                        className="text-[10.5px] text-neutral-400 leading-snug"
                      >
                        {isId
                          ? 'Sensor magnetometer tidak aktif pada browser/perangkat ini. Anda tetap dapat mengatur offset heading manual di bawah.'
                          : 'Compass sensor events are unavailable on this browser or device. You can still save a manual heading offset below.'}
                      </p>
                    )}

                    {/* Toggleable Figure-8 Calibration Guide Panel */}
                    {isCalibrateGuideOpen && (
                      <div
                        data-testid="settings-compass-guide-panel"
                        className="p-2.5 rounded-lg bg-neutral-950/90 border border-sky-800/60 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-sky-300">
                            {isId
                              ? 'Panduan Kalibrasi Pola Angka 8'
                              : 'Figure-8 Sensor Calibration Guide'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-800/70 font-mono text-[10px] font-bold text-sky-300">
                            ∞ / 8
                          </span>
                        </div>

                        <ol className="space-y-1 text-[11px] text-neutral-300 list-decimal list-inside leading-snug">
                          <li>
                            {isId
                              ? 'Pegang perangkat secara horizontal menjauhi tubuh dan meja besi.'
                              : 'Hold your device flat, away from your body and metal surfaces.'}
                          </li>
                          <li>
                            {isId
                              ? 'Gerakkan perangkat perlahan membentuk pola angka delapan (8) di udara sebanyak 3–5 kali.'
                              : 'Move the device smoothly in a figure-eight (8) pattern in the air 3–5 times.'}
                          </li>
                          <li>
                            {isId
                              ? 'Miringkan dan putar pergelangan tangan di ketiga sumbu hingga akurasi sensor stabil.'
                              : 'Tilt and rotate gently across all 3 axes until the live heading stabilizes.'}
                          </li>
                        </ol>

                        <div
                          data-testid="settings-compass-interference-warning"
                          className="p-2 rounded-lg bg-amber-950/40 border border-amber-700/50 flex items-start gap-1.5 text-[10.5px] text-amber-200/95"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            {isId
                              ? 'Hindari interferensi magnetik: jauhkan dari magnet casing HP, jam pintar, logam kendaraan, speaker, atau kabel listrik.'
                              : 'Magnetic interference reminder: keep away from magnetic phone cases, metal gear, speakers, vehicles, or power lines.'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            data-testid="settings-compass-mark-calibrated-btn"
                            onClick={handleMarkCalibrated}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>
                              {isId ? 'Tandai Terkalibrasi' : 'Mark Calibrated'}
                            </span>
                          </button>
                          {compassState.lastCalibratedAt && (
                            <span className="text-[10px] text-neutral-400 font-mono">
                              {isId ? 'Tercatat' : 'Saved'}
                            </span>
                          )}
                        </div>

                        {calibratedFeedbackMsg && (
                          <div
                            data-testid="settings-compass-calibrated-feedback"
                            className="text-[10.5px] text-emerald-300 font-medium"
                          >
                            {calibratedFeedbackMsg}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Manual Heading Offset (-180° to +180°, step 1°) + Reset */}
                    <div className="space-y-1.5 pt-1.5 border-t border-neutral-800/80">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="settings-compass-offset-slider"
                          className="text-[11px] font-semibold text-neutral-300"
                        >
                          {isId ? 'Offset Heading Manual' : 'Manual Heading Offset'}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span
                            data-testid="settings-compass-offset-value"
                            className="font-mono text-[11px] font-bold text-sky-300 min-w-[44px] text-right"
                          >
                            {formatSignedCompassOffset(compassState.offsetDeg)}
                          </span>
                          <button
                            type="button"
                            data-testid="settings-compass-offset-reset-btn"
                            onClick={handleResetCompassOffset}
                            disabled={compassState.offsetDeg === 0}
                            className="px-2 py-0.5 rounded-md bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed border border-neutral-700 text-[10px] font-bold text-neutral-200 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                            <span>{t('Reset')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid="settings-compass-offset-dec-btn"
                          aria-label={isId ? 'Kurangi offset 1 derajat' : 'Decrease offset by 1 degree'}
                          onClick={() =>
                            handleChangeCompassOffset(compassState.offsetDeg - 1)
                          }
                          className="px-2 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 font-mono text-[10.5px] font-bold text-neutral-200 cursor-pointer shrink-0"
                        >
                          -1°
                        </button>
                        <input
                          id="settings-compass-offset-slider"
                          data-testid="settings-compass-offset-slider"
                          type="range"
                          min={-180}
                          max={180}
                          step={1}
                          value={compassState.offsetDeg}
                          onChange={(e) =>
                            handleChangeCompassOffset(Number(e.target.value))
                          }
                          aria-label={
                            isId ? 'Offset Heading Manual' : 'Manual Heading Offset'
                          }
                          className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-neutral-800 rounded-lg"
                        />
                        <button
                          type="button"
                          data-testid="settings-compass-offset-inc-btn"
                          aria-label={isId ? 'Tambah offset 1 derajat' : 'Increase offset by 1 degree'}
                          onClick={() =>
                            handleChangeCompassOffset(compassState.offsetDeg + 1)
                          }
                          className="px-2 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 font-mono text-[10.5px] font-bold text-neutral-200 cursor-pointer shrink-0"
                        >
                          +1°
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                        <span>-180°</span>
                        <span>0°</span>
                        <span>+180°</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Tracklog Recording Interval (Battery-Saving Profile Selector) */}
            <div className="space-y-1.5 pt-2 border-t border-neutral-800/60">
              <div className="flex items-center justify-between text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span data-testid="settings-recording-profile-title">
                    {t('tracklogRecordingInterval')}
                  </span>
                </span>
              </div>
              <div
                role="group"
                aria-label={t('tracklogRecordingInterval')}
                data-testid="settings-recording-profile-selector"
                className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800"
              >
                {recordingProfileOptions.map((opt) => {
                  const active = settings.recordingProfile === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`settings-recording-profile-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => updateSettings({ recordingProfile: opt.id })}
                      className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer text-left truncate ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p
                data-testid="settings-recording-profile-helper"
                className="text-[10.5px] text-neutral-400 leading-snug"
              >
                {t('tracklogRecordingHelper')}
              </p>
            </div>

            {/* Vector Data Label Visibility (Point, Line, Polygon) */}
            <div
              data-testid="settings-vector-labels-card"
              className="space-y-2 pt-2 border-t border-neutral-800/60"
            >
              <div className="flex items-center justify-between text-neutral-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span data-testid="settings-vector-labels-title">
                    {isId ? 'Visibilitas Label Data Vektor' : 'Vector Label Visibility'}
                  </span>
                </span>
              </div>

              <div className="bg-neutral-900/90 border border-neutral-800 rounded-xl p-2.5 space-y-2">
                <p className="text-[10.5px] text-neutral-400 leading-snug">
                  {isId
                    ? 'Tampilkan atau sembunyikan nama/label fitur peta (GPX, KML/KMZ, GeoJSON, waypoint, rute, tracklog & poligon) menurut jenis geometri.'
                    : 'Show or hide map feature name labels (GPX, KML/KMZ, GeoJSON, waypoints, routes, tracklogs & polygons) by geometry type.'}
                </p>

                <div className="space-y-1.5">
                  {/* Point / Titik (checked true by default) */}
                  <label
                    htmlFor="settings-vector-label-point-checkbox"
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-neutral-950/70 hover:bg-neutral-800/70 border border-neutral-800/90 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-100">
                        Point / Titik
                      </div>
                      <div className="text-[10.5px] text-neutral-400">
                        {isId
                          ? 'Label nama pada titik, waypoint & landmark'
                          : 'Show name labels on Points, Waypoints & Landmarks'}
                      </div>
                    </div>
                    <input
                      id="settings-vector-label-point-checkbox"
                      data-testid="settings-vector-label-point-checkbox"
                      type="checkbox"
                      checked={vectorLabels.point}
                      onChange={(e) => {
                        const next = updateVectorLabelVisibilitySettings({
                          point: e.target.checked,
                        });
                        setVectorLabels(next);
                      }}
                      className="w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                    />
                  </label>

                  {/* Line / Garis (unchecked false by default) */}
                  <label
                    htmlFor="settings-vector-label-line-checkbox"
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-neutral-950/70 hover:bg-neutral-800/70 border border-neutral-800/90 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-100">
                        Line / Garis
                      </div>
                      <div className="text-[10.5px] text-neutral-400">
                        {isId
                          ? 'Label nama pada rute, tracklog & garis GPX/KML'
                          : 'Show name labels on Routes, Tracklogs & GPX/KML Lines'}
                      </div>
                    </div>
                    <input
                      id="settings-vector-label-line-checkbox"
                      data-testid="settings-vector-label-line-checkbox"
                      type="checkbox"
                      checked={vectorLabels.line}
                      onChange={(e) => {
                        const next = updateVectorLabelVisibilitySettings({
                          line: e.target.checked,
                        });
                        setVectorLabels(next);
                      }}
                      className="w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                    />
                  </label>

                  {/* Polygon / Area (unchecked false by default) */}
                  <label
                    htmlFor="settings-vector-label-polygon-checkbox"
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-neutral-950/70 hover:bg-neutral-800/70 border border-neutral-800/90 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-100">
                        Polygon / Area
                      </div>
                      <div className="text-[10.5px] text-neutral-400">
                        {isId
                          ? 'Label nama pada poligon & area taktis'
                          : 'Show name labels on Polygons & Tactical Areas'}
                      </div>
                    </div>
                    <input
                      id="settings-vector-label-polygon-checkbox"
                      data-testid="settings-vector-label-polygon-checkbox"
                      type="checkbox"
                      checked={vectorLabels.polygon}
                      onChange={(e) => {
                        const next = updateVectorLabelVisibilitySettings({
                          polygon: e.target.checked,
                        });
                        setVectorLabels(next);
                      }}
                      className="w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: OFFLINE STORAGE & CACHE */}
          <section
            data-testid="settings-section-storage"
            className="space-y-3 bg-neutral-950/60 border border-neutral-800/90 rounded-xl p-3.5"
          >
            <div className="flex items-center justify-between border-b border-neutral-800/80 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isId ? '3. PENYIMPANAN & CACHE' : '3. STORAGE & CACHE'}
                </span>
              </span>
              <span
                data-testid="settings-storage-usage-text"
                className="font-mono text-[11px] font-bold text-cyan-300"
              >
                {isEstimatingStorage
                  ? isId
                    ? 'Menghitung...'
                    : 'Estimating...'
                  : storageEstimate
                  ? `${storageEstimate.usageText} ${isId ? 'terpakai' : 'used'}`
                  : '0.00 MB'}
              </span>
            </div>

            <p className="text-[11px] text-neutral-400 leading-relaxed">
              {isId
                ? 'Hanya menghapus cache ubin peta basemap & ubin elevasi DEM Terrarium. Waypoint, Rute, Tracklog, Poligon, Proyek, dan Peta Kustom Anda tidak akan dihapus.'
                : 'Clears only cached basemap tiles and Terrarium DEM tiles. Saved Waypoints, Routes, Tracklogs, Polygons, Projects, and Custom Maps are never deleted.'}
            </p>

            {!confirmClearStep ? (
              <button
                type="button"
                data-testid="settings-clear-cache-btn"
                onClick={() => {
                  setClearCacheStatusMsg(null);
                  setConfirmClearStep(true);
                }}
                className="w-full py-2 px-3 rounded-xl bg-neutral-900 hover:bg-rose-950/70 border border-neutral-700 hover:border-rose-500/60 text-rose-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isId ? 'Hapus Cache Peta & DEM' : 'Clear Map & DEM Cache'}</span>
              </button>
            ) : (
              <div
                data-testid="settings-clear-cache-confirm-box"
                className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/50 space-y-2"
              >
                <p className="text-[11px] font-semibold text-rose-200">
                  {isId
                    ? 'Konfirmasi hapus cache ubin peta & DEM offline? Data survei Anda tetap aman.'
                    : 'Confirm clearing offline map & DEM tile caches? Your field survey data stays intact.'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="settings-confirm-clear-cache-btn"
                    disabled={isClearingCache}
                    onClick={() => void handleConfirmClearCaches()}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isClearingCache && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isId ? 'Ya, Hapus Cache' : 'Confirm Clear'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings-cancel-clear-cache-btn"
                    disabled={isClearingCache}
                    onClick={() => setConfirmClearStep(false)}
                    className="py-1.5 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    {t('Cancel')}
                  </button>
                </div>
              </div>
            )}

            {clearCacheStatusMsg && (
              <div
                data-testid="settings-clear-cache-success-msg"
                className="p-2 rounded-lg bg-emerald-950/50 border border-emerald-600/50 text-emerald-300 text-[11px] flex items-start gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{clearCacheStatusMsg}</span>
              </div>
            )}
          </section>

          {/* DEDICATED APPLICATION LICENSE SECTION: LISENSI APLIKASI (FREE / PRO) */}
          <section
            ref={licenseSectionRef}
            data-testid="settings-section-license"
            className="space-y-3 bg-neutral-950/75 border border-amber-500/35 rounded-xl p-3.5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-neutral-800/80 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span data-testid="settings-license-section-title">
                  {isId ? 'LISENSI APLIKASI (FREE / PRO)' : 'APPLICATION LICENSE (FREE / PRO)'}
                </span>
              </span>
              <span
                data-testid="settings-license-status-badge"
                className={`px-2 py-0.5 rounded-full border font-mono text-[10.5px] font-extrabold uppercase shrink-0 ${
                  isProActive
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                    : 'bg-emerald-950/80 border-emerald-700/70 text-emerald-300'
                }`}
              >
                {isProActive ? 'PRO' : 'FREE'}
              </span>
            </div>

            {/* Active License Status Card */}
            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                isProActive
                  ? 'bg-amber-950/35 border-amber-600/45 text-amber-100'
                  : 'bg-neutral-900/90 border-neutral-800 text-neutral-200'
              }`}
            >
              {isProActive ? (
                <Crown className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-bold">
                  {isId ? 'Status Aktif:' : 'Active Status:'}{' '}
                  <span className={isProActive ? 'text-amber-300' : 'text-emerald-400'}>
                    {isProActive ? 'PRO' : 'FREE'}
                  </span>
                  {isDevAccessEnabled && (
                    <span className="ml-1.5 text-[10px] font-mono text-sky-300">
                      ({isId ? 'Akses Pengembang' : 'Developer'})
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-400 leading-snug">
                  {isProActive
                    ? isId
                      ? 'Seluruh fitur PRO aktif tanpa batas (foto dokumentasi waypoint tanpa batas & georeferensi peta raster tanpa batas).'
                      : 'All PRO features unlocked (unlimited waypoint photos & unlimited raster georeferencing).'
                    : isId
                    ? 'Peta RBI/OpenTopo, koordinat UTM, Trail, GeoPDF A4 hingga 300 DPI & unduhan peta offline aktif. Batas FREE: maks. 1 foto per Waypoint & 3 peta raster georeferensi.'
                    : 'RBI/OpenTopo maps, UTM coords, Trail routing, A4 GeoPDF up to 300 DPI & offline map packs active. FREE limit: max 1 photo per Waypoint & 3 georeferenced rasters.'}
                </p>
              </div>
            </div>

            {/* Offline License Code Input + Activate Button */}
            <form onSubmit={handleActivateOfflineLicense} className="space-y-2">
              <label
                htmlFor="settings-license-code-input"
                className="block text-[11px] font-semibold text-neutral-300"
              >
                {isId ? 'Kode Lisensi Offline (PRO)' : 'Offline License Code (PRO)'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="settings-license-code-input"
                  type="text"
                  data-testid="settings-license-code-input"
                  value={licenseCodeInput}
                  onChange={(e) => setLicenseCodeInput(e.target.value)}
                  placeholder={isId ? 'Tempel kode lisensi offline...' : 'Paste offline license code...'}
                  className="flex-1 px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-xs font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  data-testid="settings-license-activate-btn"
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Key className="w-3.5 h-3.5 shrink-0" />
                  <span>Aktifkan Lisensi</span>
                </button>
              </div>
            </form>

            {/* Quick FREE Switch & Tap-Unlocked Local Developer Access */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                data-testid="settings-license-free-btn"
                onClick={handleSwitchToFreeMode}
                className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-[11px] font-bold transition-colors cursor-pointer"
              >
                Mode FREE (Nonaktifkan)
              </button>

              <button
                type="button"
                data-testid="settings-license-dev-tap-target"
                onClick={handleLicenseStatusVersionTap}
                className="text-[10.5px] font-mono text-neutral-400 hover:text-neutral-200 cursor-pointer select-none px-1.5 py-1 rounded"
              >
                Status: {isProActive ? 'PRO' : 'FREE'} •{' '}
                {formatAppVersionBadge(
                  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.4.0'
                )}
              </button>
            </div>

            {(isDevButtonRevealed || isDevAccessEnabled) && (
              <div className="pt-1">
                <button
                  type="button"
                  data-testid="settings-license-dev-activate-btn"
                  onClick={handleActivateDeveloperPro}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border ${
                    isDevAccessEnabled
                      ? 'bg-emerald-700/90 hover:bg-emerald-600 border-emerald-500/70 text-white'
                      : 'bg-sky-700 hover:bg-sky-600 border-sky-500/70 text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Aktifkan Akses Pengembang (PRO)</span>
                </button>
              </div>
            )}

            {licenseFeedback && (
              <div
                data-testid="settings-license-feedback"
                className={`p-2 rounded-lg border text-[11px] flex items-start gap-1.5 ${
                  licenseFeedback.ok
                    ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-300'
                    : 'bg-rose-950/50 border-rose-600/50 text-rose-300'
                }`}
              >
                {licenseFeedback.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{licenseFeedback.text}</span>
              </div>
            )}
          </section>

          {/* SECTION 4: ABOUT, CREDITS & SPATIAL DATA ATTRIBUTIONS (TENTANG & LISENSI DATA) */}
          <section
            data-testid="settings-section-about"
            className="space-y-3.5 bg-neutral-950/60 border border-neutral-800/90 rounded-xl p-3.5"
          >
            <div className="flex items-center justify-between border-b border-neutral-800/80 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isId ? '4. TENTANG & LISENSI DATA (ABOUT & CREDITS)' : '4. ABOUT & CREDITS (TENTANG & LISENSI DATA)'}
                </span>
              </span>
            </div>

            {/* App Name & Version Badge */}
            <div className="flex items-center justify-between gap-2 bg-neutral-900/90 border border-neutral-800 rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-2">
                <img
                  src="/landnav.png"
                  alt="LANDNAV LAB"
                  className="w-6 h-6 object-contain rounded shrink-0"
                />
                <div>
                  <div
                    data-testid="settings-about-app-name"
                    className="font-black text-sm tracking-tight text-white"
                  >
                    LANDNAV <span className="text-red-500">LAB</span>
                  </div>
                  <div
                    data-testid="settings-about-app-tagline"
                    className="text-[10.5px] text-neutral-400"
                  >
                    Field GPS, Slope-based Routing &amp; Topographic Map Studio
                  </div>
                </div>
              </div>
              <span
                data-testid="settings-about-version-badge"
                className="px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-700/70 text-emerald-300 font-mono text-[10.5px] font-bold shrink-0"
              >
                {formatAppVersionBadge(
                  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'
                )}
              </span>
            </div>

            {/* Developer Credit */}
            <div className="bg-neutral-900/80 border border-neutral-800/80 rounded-xl p-2.5 space-y-1 text-neutral-200">
              <div className="text-[10.5px] font-bold text-amber-300 uppercase tracking-wide">
                {isId ? 'Pengembang / Developer' : 'Developer & Author'}
              </div>
              <div data-testid="settings-developer-credit" className="text-xs font-semibold text-white">
                LANDNAV LAB — Dikembangkan oleh Ihwal Praja (LANDNAV ENTHUSIAST)
              </div>
            </div>

            {/* Spatial Data Attributions & Credits List */}
            <div
              data-testid="settings-about-credits"
              className="space-y-2.5 bg-neutral-900/80 border border-neutral-800/80 rounded-xl p-2.5"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-400">
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>{isId ? 'Lisensi & Atribusi Data Spasial' : 'Spatial Data Attributions & Credits'}</span>
              </div>

              {/* 1. Basemap Credits */}
              <div className="space-y-1">
                <div className="text-[10.5px] font-semibold text-neutral-300">
                  {isId ? '1. Atribusi Basemap (Peta Dasar)' : '1. Basemap Attributions'}
                </div>
                <ul className="space-y-1 text-[10.5px] text-neutral-400 pl-3 list-disc">
                  <li>Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia (RBI)</li>
                  <li>OpenTopoMap &amp; OpenStreetMap contributors, SRTM (CC-BY-SA 3.0)</li>
                  <li>Esri — Source: Esri, Maxar, Earthstar Geographics, USGS, NOAA, and the GIS User Community</li>
                </ul>
              </div>

              {/* 2. Elevation (DEM) Credits */}
              <div className="space-y-1 pt-1 border-t border-neutral-800/60">
                <div className="text-[10.5px] font-semibold text-neutral-300">
                  {isId ? '2. Kredit Elevasi &amp; Model Medan (DEM)' : '2. Elevation (DEM) Credits'}
                </div>
                <ul className="space-y-1 text-[10.5px] text-neutral-400 pl-3 list-disc">
                  <li>DEMNAS © Badan Informasi Geospasial (BIG)</li>
                  <li>AWS Terrarium DEM (Mapzen Terrain Tiles ~30m)</li>
                  <li>Copernicus DEM (DLR e.V. / Airbus Defence and Space, EU &amp; ESA)</li>
                </ul>
              </div>

              {/* 3. Open-Source Libraries */}
              <div className="space-y-1 pt-1 border-t border-neutral-800/60">
                <div className="text-[10.5px] font-semibold text-neutral-300">
                  {isId ? '3. Pustaka Perangkat Lunak Terbuka (Open Source)' : '3. Open-Source Libraries'}
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
                    Leaflet
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
                    Proj4js
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
                    Turf.js
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
                    D3-contour
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-800 text-neutral-300 font-mono text-[10px]">
                    BRouter
                  </span>
                </div>
              </div>
            </div>

            {/* Concise Field Safety Disclaimer (Dynamic Bilingual via i18n + Navigation Aids Note) */}
            <div
              data-testid="settings-about-disclaimer"
              className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-800/60 flex items-start gap-2 text-amber-200/95"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-[11px] leading-relaxed">
                <p>{t('fieldSafetyDisclaimer')}</p>
                <p className="text-[10px] text-amber-300/90 italic">
                  {isId
                    ? 'Peta digital dan estimasi waktu Naismith adalah alat bantu navigasi; selalu bawa peta topografi cetak dan kompas di lapangan.'
                    : 'Digital maps and Naismith time estimates are navigation aids; always carry printed topographic maps and a compass in the field.'}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
