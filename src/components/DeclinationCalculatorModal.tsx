import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Compass,
  Crosshair,
  LocateFixed,
  Calendar,
  AlertCircle,
  ArrowRightLeft,
  Navigation,
  Copy,
  Check,
} from 'lucide-react';
import { GeodeticDatum } from '../types/map';
import {
  parseUniversalSearchInput,
  formatAngleDms,
  latLonToUtm,
  latLonToMgrs,
} from '../utils/geo';
import {
  calculateDeclinationAndGmaSnapshot,
  convertAzimuthWithGma,
  normalizeAzimuth360,
} from '../utils/wmmDeclination';

interface DeclinationCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapCenterLatLon: { lat: number; lon: number } | null;
  gpsLatLon: { lat: number; lon: number } | null;
  defaultUtmZone?: number;
  defaultHemisphere?: 'N' | 'S';
  currentDatum?: GeodeticDatum;
}

function getTodayIsoDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatInputFormatLabel(type: string): string {
  switch (type) {
    case 'mgrs':
      return 'MGRS';
    case 'utm':
      return 'UTM';
    case 'geographic_dms':
      return 'DMS';
    case 'geographic_ddm':
      return 'DDM';
    case 'geographic_dd':
      return 'DD';
    default:
      return 'COORDINATE';
  }
}

export const DeclinationCalculatorModal: React.FC<DeclinationCalculatorModalProps> = ({
  isOpen,
  onClose,
  mapCenterLatLon,
  gpsLatLon,
  defaultUtmZone = 49,
  defaultHemisphere = 'S',
  currentDatum = 'WGS84',
}) => {
  const [coordInput, setCoordInput] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>(() => getTodayIsoDateString());
  const [azimuthInput, setAzimuthInput] = useState<string>('70');
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  // Initialize coordinate input with current map crosshair when opening
  useEffect(() => {
    if (!isOpen) return;
    if (mapCenterLatLon && Number.isFinite(mapCenterLatLon.lat) && Number.isFinite(mapCenterLatLon.lon)) {
      setCoordInput(
        `${mapCenterLatLon.lat.toFixed(6)}, ${mapCenterLatLon.lon.toFixed(6)}`
      );
    } else if (gpsLatLon && Number.isFinite(gpsLatLon.lat) && Number.isFinite(gpsLatLon.lon)) {
      setCoordInput(`${gpsLatLon.lat.toFixed(6)}, ${gpsLatLon.lon.toFixed(6)}`);
    } else if (!coordInput.trim()) {
      setCoordInput('-7.705500, 112.567500');
    }
    setDateInput(getTodayIsoDateString());
    setCopiedSummary(false);
  }, [isOpen]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const parsedCoord = useMemo(() => {
    if (!coordInput.trim()) return null;
    const result = parseUniversalSearchInput(
      coordInput,
      defaultUtmZone,
      defaultHemisphere,
      currentDatum
    );
    if (!result.coordinate) return null;
    return {
      ...result.coordinate,
      formatLabel: formatInputFormatLabel(result.type),
    };
  }, [coordInput, defaultUtmZone, defaultHemisphere, currentDatum]);

  const snapshot = useMemo(() => {
    if (!parsedCoord) return null;
    return calculateDeclinationAndGmaSnapshot({
      lat: parsedCoord.lat,
      lon: parsedCoord.lon,
      dateStr: dateInput,
      overrideUtmZone: parsedCoord.utmZone,
    });
  }, [parsedCoord, dateInput]);

  const formattedUtmAndMgrs = useMemo(() => {
    if (!parsedCoord || !snapshot) return null;
    const zone = snapshot.gridConvergence.utmZone;
    const isSouth = snapshot.gridConvergence.hemisphere === 'S';
    const [easting, northing] = latLonToUtm(
      parsedCoord.lat,
      parsedCoord.lon,
      zone,
      isSouth,
      currentDatum
    );
    const mgrs = latLonToMgrs(parsedCoord.lat, parsedCoord.lon, 5);
    return {
      utmStr: `${zone}${snapshot.gridConvergence.hemisphere} ${Math.round(easting)} E ${Math.round(northing)} N`,
      mgrs,
    };
  }, [parsedCoord, snapshot, currentDatum]);

  const azimuthResult = useMemo(() => {
    if (!snapshot) return null;
    const normalizedText = azimuthInput.replace(',', '.').trim();
    const numeric = Number(normalizedText);
    if (normalizedText === '' || !Number.isFinite(numeric)) return null;
    const clampedInput = normalizeAzimuth360(numeric);
    const converted = convertAzimuthWithGma(
      clampedInput,
      snapshot.gridConvergence.gmAngleDeg
    );
    return {
      inputDeg: clampedInput,
      compassToMapDeg: converted.compassToMapDeg,
      mapToCompassDeg: converted.mapToCompassDeg,
      compassToMapDms: formatAngleDms(converted.compassToMapDeg, 0),
      mapToCompassDms: formatAngleDms(converted.mapToCompassDeg, 0),
    };
  }, [azimuthInput, snapshot]);

  if (!isOpen) return null;

  const handleFillMapCenter = () => {
    if (!mapCenterLatLon) return;
    setCoordInput(`${mapCenterLatLon.lat.toFixed(6)}, ${mapCenterLatLon.lon.toFixed(6)}`);
  };

  const handleFillGps = () => {
    if (!gpsLatLon) return;
    setCoordInput(`${gpsLatLon.lat.toFixed(6)}, ${gpsLatLon.lon.toFixed(6)}`);
  };

  const handleCopySummary = () => {
    if (!snapshot) return;
    const lines = [
      `LANDNAV LAB — Kalkulator Deklinasi & Grid Convergence (GMA)`,
      `Koordinat: ${snapshot.lat.toFixed(6)}, ${snapshot.lon.toFixed(6)} (${formattedUtmAndMgrs?.utmStr || ''})`,
      `Tanggal / Tahun: ${dateInput} (${snapshot.decimalYear.toFixed(2)} • ${snapshot.modelName})`,
      `Zona UTM: ${snapshot.gridConvergence.utmZone}${snapshot.gridConvergence.hemisphere} | Meridian Tengah: ${snapshot.centralMeridianLabel}`,
      `Deklinasi Magnetik (δ): ${snapshot.declinationDms} / ${snapshot.declinationDecimalStr}`,
      `Grid Convergence (γ): ${snapshot.convergenceDms} / ${snapshot.convergenceDecimalStr}`,
      `Grid Magnetic Angle (GMA): ${snapshot.gmaDms} / ${snapshot.gmaDecimalStr}`,
    ];
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(lines.join('\n')).then(() => {
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 1800);
      });
    }
  };

  // Dynamic visual north diagram angles (exaggerated slightly for visual clarity while preserving exact sign & order)
  const diagramAngles = (() => {
    if (!snapshot) return { gnDeg: -14, mnDeg: 18 };
    const clampVis = (deg: number) => {
      if (Math.abs(deg) < 0.02) return 0;
      const sign = deg >= 0 ? 1 : -1;
      const mag = Math.max(8, Math.min(34, Math.abs(deg) * 6 + 6));
      return sign * mag;
    };
    return {
      gnDeg: clampVis(snapshot.gridConvergence.convergenceDeg),
      mnDeg: clampVis(snapshot.gridConvergence.magneticDeclinationDeg),
    };
  })();

  const polarPoint = (angleDeg: number, length: number, ox = 72, oy = 84) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: ox + Math.cos(rad) * length,
      y: oy + Math.sin(rad) * length,
    };
  };

  const gnTip = polarPoint(diagramAngles.gnDeg, 62);
  const mnTip = polarPoint(diagramAngles.mnDeg, 62);
  const tnTip = { x: 72, y: 18 };

  const hasValidGps = Boolean(
    gpsLatLon && Number.isFinite(gpsLatLon.lat) && Number.isFinite(gpsLatLon.lon)
  );
  const hasValidMapCenter = Boolean(
    mapCenterLatLon &&
      Number.isFinite(mapCenterLatLon.lat) &&
      Number.isFinite(mapCenterLatLon.lon)
  );

  return (
    <div
      data-testid="declination-calculator-modal"
      className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                Kalkulator Deklinasi &amp; Grid Convergence (GMA)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                WMM2025 &amp; Proyeksi UTM WGS84 • Selaras 100% dengan Legenda Cetak GeoPDF
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {snapshot && (
              <button
                type="button"
                onClick={handleCopySummary}
                title="Salin ringkasan hasil perhitungan"
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline text-emerald-300">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="hidden sm:inline">Salin</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              data-testid="declination-modal-close-btn"
              onClick={onClose}
              aria-label="Tutup Kalkulator Deklinasi"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. COORDINATE & DATE INPUTS */}
          <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="declination-coord-input"
                className="text-xs font-bold uppercase tracking-wider text-cyan-300"
              >
                Koordinat Lokasi (DD • DMS • DDM • UTM • MGRS)
              </label>
              {parsedCoord ? (
                <span
                  data-testid="declination-detected-format"
                  className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold"
                >
                  TERDETEKSI: {parsedCoord.formatLabel}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/40 text-rose-300 font-mono text-[10px] font-bold">
                  FORMAT TIDAK VALID
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="declination-coord-input"
                data-testid="declination-coord-input"
                type="text"
                value={coordInput}
                onChange={(e) => setCoordInput(e.target.value)}
                placeholder="Contoh: -7.7055, 112.5675 atau 49M FM 93142 66248 atau 49S 672850 9147820"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:outline-none text-xs sm:text-sm font-mono text-white placeholder:text-slate-500"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="declination-fill-map-center-btn"
                  disabled={!hasValidMapCenter}
                  onClick={handleFillMapCenter}
                  title="Isi dengan koordinat crosshair pusat peta saat ini"
                  className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl bg-cyan-950/80 hover:bg-cyan-800/80 disabled:opacity-40 disabled:cursor-not-allowed border border-cyan-600/50 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>Pusat Peta</span>
                </button>
                <button
                  type="button"
                  data-testid="declination-fill-gps-btn"
                  disabled={!hasValidGps}
                  onClick={handleFillGps}
                  title={
                    hasValidGps
                      ? 'Isi dengan lokasi GPS perangkat saat ini'
                      : 'Sinyal GPS belum tersedia'
                  }
                  className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-800/80 disabled:opacity-40 disabled:cursor-not-allowed border border-emerald-600/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                  <span>GPS Saya</span>
                </button>
              </div>
            </div>

            {/* Optional Date / Year selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <label
                  htmlFor="declination-date-input"
                  className="text-xs font-semibold text-slate-300"
                >
                  Tanggal / Tahun (Model WMM2025):
                </label>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="declination-date-input"
                  data-testid="declination-date-input"
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs font-mono text-white"
                />
                <button
                  type="button"
                  onClick={() => setDateInput(getTodayIsoDateString())}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-300 cursor-pointer"
                >
                  Hari Ini
                </button>
              </div>
            </div>
          </div>

          {/* 2. VALIDATION ERROR OR CALCULATION OUTPUT */}
          {!snapshot ? (
            <div
              data-testid="declination-parse-error"
              className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Koordinat belum dikenali.</p>
                <p className="text-rose-200/80">
                  Masukkan format DD (<code className="font-mono">-7.7055, 112.5675</code>), DMS (
                  <code className="font-mono">7°42&apos;19.8&quot; S, 112°34&apos;03.0&quot; E</code>), DDM (
                  <code className="font-mono">7°42.330&apos; S, 112°34.050&apos; E</code>), UTM (
                  <code className="font-mono">49S 672850 9147820</code>), atau MGRS (
                  <code className="font-mono">49M FM 72850 47820</code>).
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* UTM Zone, Central Meridian & Mini North Diagram */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Zona UTM &amp; Meridian Tengah (Central Meridian)
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span
                      data-testid="declination-utm-zone"
                      className="text-lg font-extrabold font-mono text-cyan-300"
                    >
                      Zona {snapshot.gridConvergence.utmZone}
                      {snapshot.gridConvergence.hemisphere}
                    </span>
                    <span className="text-xs font-mono text-slate-400">•</span>
                    <span
                      data-testid="declination-central-meridian"
                      className="text-sm font-bold font-mono text-white"
                    >
                      CM {snapshot.centralMeridianLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1 pt-1 border-t border-slate-800/80 text-[11px] font-mono text-slate-300">
                    <div className="truncate">
                      <span className="text-slate-500">WGS84: </span>
                      {snapshot.lat.toFixed(6)}°, {snapshot.lon.toFixed(6)}°
                    </div>
                    {formattedUtmAndMgrs && (
                      <>
                        <div className="truncate">
                          <span className="text-slate-500">UTM: </span>
                          {formattedUtmAndMgrs.utmStr}
                        </div>
                        <div className="truncate">
                          <span className="text-slate-500">MGRS: </span>
                          {formattedUtmAndMgrs.mgrs}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Compact North Vector Diagram (TN / GN / MN) */}
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col items-center justify-center">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Diagram Utara
                  </div>
                  <svg
                    viewBox="0 0 144 96"
                    className="w-36 h-24"
                    aria-label="Diagram Utara TN, GN, MN"
                  >
                    {/* True North (TN) vertical line */}
                    <line
                      x1="72"
                      y1="84"
                      x2={tnTip.x}
                      y2={tnTip.y}
                      stroke="#f8fafc"
                      strokeWidth="1.8"
                    />
                    <text
                      x="72"
                      y="12"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="9.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      ★ TN
                    </text>

                    {/* Grid North (GN) line */}
                    <line
                      x1="72"
                      y1="84"
                      x2={gnTip.x}
                      y2={gnTip.y}
                      stroke="#38bdf8"
                      strokeWidth="1.8"
                    />
                    <text
                      x={gnTip.x}
                      y={Math.max(14, gnTip.y - 4)}
                      textAnchor="middle"
                      fill="#38bdf8"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      GN
                    </text>

                    {/* Magnetic North (MN) line */}
                    <line
                      x1="72"
                      y1="84"
                      x2={mnTip.x}
                      y2={mnTip.y}
                      stroke="#f59e0b"
                      strokeWidth="1.8"
                    />
                    <text
                      x={mnTip.x}
                      y={Math.max(14, mnTip.y - 4)}
                      textAnchor="middle"
                      fill="#f59e0b"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      MN
                    </text>

                    <circle cx="72" cy="84" r="3" fill="#94a3b8" />
                  </svg>
                </div>
              </div>

              {/* 3 Main Angle Output Cards: δ, γ, GMA */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Deklinasi Magnetik (δ) */}
                <div
                  data-testid="declination-result-card"
                  className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-1.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Deklinasi Magnetik (δ)
                  </div>
                  <div className="text-[10px] text-slate-400">
                    True North (TN) vs Magnetic North (MN)
                  </div>
                  <div
                    data-testid="declination-dms-value"
                    className="text-base font-extrabold font-mono text-white"
                  >
                    {snapshot.declinationDms}
                  </div>
                  <div
                    data-testid="declination-decimal-value"
                    className="text-xs font-mono font-bold text-amber-300"
                  >
                    {snapshot.declinationDecimalStr}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Perubahan: {snapshot.annualChangeDegPerYear >= 0 ? '+' : ''}
                    {(snapshot.annualChangeDegPerYear * 60).toFixed(1)}&apos;/thn (
                    {snapshot.decimalYear.toFixed(2)})
                  </div>
                </div>

                {/* Grid Convergence (γ) */}
                <div
                  data-testid="convergence-result-card"
                  className="p-3.5 rounded-xl bg-sky-950/30 border border-sky-500/40 space-y-1.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Grid Convergence (γ)
                  </div>
                  <div className="text-[10px] text-slate-400">
                    True North (TN) vs Grid North (GN)
                  </div>
                  <div
                    data-testid="convergence-dms-value"
                    className="text-base font-extrabold font-mono text-white"
                  >
                    {snapshot.convergenceDms}
                  </div>
                  <div
                    data-testid="convergence-decimal-value"
                    className="text-xs font-mono font-bold text-sky-300"
                  >
                    {snapshot.convergenceDecimalStr}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Δλ = {snapshot.gridConvergence.deltaLonDeg >= 0 ? '+' : ''}
                    {snapshot.gridConvergence.deltaLonDeg.toFixed(4)}° dari CM
                  </div>
                </div>

                {/* Grid Magnetic Angle (GMA) */}
                <div
                  data-testid="gma-result-card"
                  className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/50 space-y-1.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Grid Magnetic Angle (GMA)
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Grid North (GN) vs Magnetic North (MN)
                  </div>
                  <div
                    data-testid="gma-dms-value"
                    className="text-base font-extrabold font-mono text-white"
                  >
                    {snapshot.gmaDms}
                  </div>
                  <div
                    data-testid="gma-decimal-value"
                    className="text-xs font-mono font-bold text-emerald-300"
                  >
                    {snapshot.gmaDecimalStr}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    GMA = δ − γ ({snapshot.gridConvergence.gmAngleMils} mil)
                  </div>
                </div>
              </div>

              {/* 3. KONVERTER AZIMUT CEPAT */}
              <div
                data-testid="declination-azimuth-converter"
                className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Konverter Azimut Cepat (Menggunakan GMA {snapshot.gmaDecimalStr})
                    </h3>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <label
                    htmlFor="declination-azimuth-input"
                    className="text-xs font-semibold text-slate-300 whitespace-nowrap"
                  >
                    Masukkan Azimut (0°–360°):
                  </label>
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      id="declination-azimuth-input"
                      data-testid="declination-azimuth-input"
                      type="number"
                      min="0"
                      max="360"
                      step="0.1"
                      value={azimuthInput}
                      onChange={(e) => setAzimuthInput(e.target.value)}
                      className="w-32 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm font-mono font-bold text-white"
                    />
                    <span className="text-xs text-slate-400 font-mono">derajat (°)</span>
                  </div>
                </div>

                {azimuthResult ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/35 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300">
                        <Navigation className="w-3.5 h-3.5 shrink-0" />
                        <span>Kompas → Peta (MN ke GN)</span>
                      </div>
                      <div
                        data-testid="declination-compass-to-map-deg"
                        className="text-base font-extrabold font-mono text-white"
                      >
                        {azimuthResult.compassToMapDeg.toFixed(2)}°{' '}
                        <span className="text-xs font-normal text-cyan-300">
                          ({azimuthResult.compassToMapDms})
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Rumus: Azimut Kompas + GMA ({snapshot.gridConvergence.gmAngleDeg >= 0 ? '+' : ''}
                        {snapshot.gridConvergence.gmAngleDeg.toFixed(2)}°)
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/35 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>Peta → Kompas (GN ke MN)</span>
                      </div>
                      <div
                        data-testid="declination-map-to-compass-deg"
                        className="text-base font-extrabold font-mono text-white"
                      >
                        {azimuthResult.mapToCompassDeg.toFixed(2)}°{' '}
                        <span className="text-xs font-normal text-amber-300">
                          ({azimuthResult.mapToCompassDms})
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Rumus: Azimut Peta − GMA ({snapshot.gridConvergence.gmAngleDeg >= 0 ? '-' : '+'}
                        {snapshot.gridConvergence.gmAngleAbsDeg.toFixed(2)}°)
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 font-mono">
                    Masukkan angka azimut antara 0° hingga 360° untuk melihat hasil konversi.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
