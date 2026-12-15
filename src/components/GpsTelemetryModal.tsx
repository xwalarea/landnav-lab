import React, { useState, useEffect, useMemo } from 'react';
import {
  Radio,
  LocateFixed,
  Satellite,
  Compass,
  Clock,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  X,
  Plus,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';
import {
  GpsLocationFoundEvent,
  GpsLocationErrorEvent,
  computeGpsHdop,
  evaluateGpsSignalQuality,
  formatGpsFixTimestamp,
  formatDDMMSS,
} from '../utils/geo';
import { GeodeticDatum } from '../types/map';

export interface GpsTelemetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  gpsLocation: GpsLocationFoundEvent | null;
  gpsLocationError: GpsLocationErrorEvent | null;
  onTriggerLocateMe: () => void;
  isLocatingGps?: boolean;
  onSaveLocationAsWaypoint?: (loc: GpsLocationFoundEvent) => void;
  currentDatum?: GeodeticDatum;
}

export const GpsTelemetryModal: React.FC<GpsTelemetryModalProps> = ({
  isOpen,
  onClose,
  gpsLocation,
  gpsLocationError,
  onTriggerLocateMe,
  isLocatingGps = false,
  onSaveLocationAsWaypoint,
  currentDatum = 'WGS84',
}) => {
  const [copied, setCopied] = useState(false);
  const [showTroubleshooting, setShowTroubleshooting] = useState(true);
  const [nowTime, setNowTime] = useState(Date.now());

  // Update relative elapsed time tick every 1 second when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => {
      setNowTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Derived telemetry metrics
  const telemetry = useMemo(() => {
    if (!gpsLocation) return null;

    const hdop =
      typeof gpsLocation.hdop === 'number'
        ? gpsLocation.hdop
        : computeGpsHdop(gpsLocation.accuracy);

    const quality = evaluateGpsSignalQuality(gpsLocation.accuracy, hdop);
    const fixTime = formatGpsFixTimestamp(gpsLocation.timestamp, nowTime);

    const dmsLat = formatDDMMSS(gpsLocation.latitude, true);
    const dmsLon = formatDDMMSS(gpsLocation.longitude, false);

    const speedKmH =
      typeof gpsLocation.speed === 'number' && Number.isFinite(gpsLocation.speed)
        ? Math.round(gpsLocation.speed * 3.6 * 10) / 10
        : null;

    const headingDeg =
      typeof gpsLocation.heading === 'number' && Number.isFinite(gpsLocation.heading)
        ? Math.round(gpsLocation.heading)
        : null;

    return {
      hdop,
      quality,
      fixTime,
      dmsLat,
      dmsLon,
      speedKmH,
      headingDeg,
    };
  }, [gpsLocation, nowTime]);

  const handleCopyTelemetry = () => {
    if (!gpsLocation || !telemetry) return;
    const text = [
      '=== TELEMETRI GPS LANDNAV LAB ===',
      `Status Sinyal: ${telemetry.quality.label}`,
      `HDOP: ${telemetry.hdop} (Akurasi: ±${Math.round(gpsLocation.accuracy)} m)`,
      `Satelit Terkunci: ${gpsLocation.satelliteCount} satelit ${gpsLocation.satelliteCountEstimated ? '(Estimasi Geometri GNSS)' : '(Data Sensor)'}`,
      `Waktu Kunci Posisi: ${telemetry.fixTime.fullStr} (${telemetry.fixTime.relativeStr})`,
      `Geografis (DD): ${gpsLocation.latitude.toFixed(6)}°, ${gpsLocation.longitude.toFixed(6)}°`,
      `Geografis (DMS): ${telemetry.dmsLat}, ${telemetry.dmsLon}`,
      `Militer UTM: Zona ${gpsLocation.utmZone}${gpsLocation.hemisphere} ${gpsLocation.utmEasting}mE, ${gpsLocation.utmNorthing}mN (${currentDatum})`,
      gpsLocation.altitude !== null && gpsLocation.altitude !== undefined
        ? `Elevasi: ${Math.round(gpsLocation.altitude)} m dpl ${gpsLocation.altitudeAccuracy ? `(±${Math.round(gpsLocation.altitudeAccuracy)}m)` : ''}`
        : 'Elevasi: N/A',
      telemetry.speedKmH !== null ? `Kecepatan: ${telemetry.speedKmH} km/jam` : 'Kecepatan: Stasioner',
      telemetry.headingDeg !== null ? `Arah (Heading): ${telemetry.headingDeg}°` : 'Arah: N/A',
      '================================',
    ].join('\n');

    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-telemetry-title"
      data-testid="gps-telemetry-modal"
      style={{ zIndex: 2000 }}
      className="fixed inset-0 z-[2000] flex items-center justify-center p-3 sm:p-4 bg-black/60 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-blue-400 animate-pulse" />
            </div>
            <div className="min-w-0">
              <h2
                id="gps-telemetry-title"
                className="font-black text-sm text-white tracking-tight flex items-center gap-2 truncate"
              >
                <span>Telemetri GPS & Kualitas Sinyal</span>
                <span className="px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[9.5px] font-mono">
                  GNSS
                </span>
              </h2>
              <p className="text-[10.5px] text-slate-400 truncate">
                Horizontal Dilution of Precision (HDOP), Satelit & Kunci Posisi
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="gps-telemetry-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Tutup Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 text-xs">
          {/* If No GPS Fix acquired yet */}
          {!gpsLocation ? (
            <div
              data-testid="gps-no-fix-state"
              className="p-4 rounded-xl bg-slate-800/60 border border-slate-700 text-center space-y-3"
            >
              <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-slate-400">
                <Satellite className="w-6 h-6 animate-spin duration-3000" />
              </div>
              <div className="space-y-1">
                <div className="font-extrabold text-sm text-slate-200">
                  Belum Ada Kunci Posisi GPS (No Fix)
                </div>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Perangkat belum mengunci koordinat satelit GPS saat ini. Klik tombol di bawah
                  untuk mengaktifkan sensor lokasi dan membaca telemetri sinyal.
                </p>
              </div>

              {gpsLocationError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-left text-[11px] text-rose-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-bold">Error Terakhir: </span>
                    <span>{gpsLocationError.message}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="gps-telemetry-trigger-locate-btn"
                onClick={onTriggerLocateMe}
                disabled={isLocatingGps}
                className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer disabled:opacity-50"
              >
                <LocateFixed className={`w-4 h-4 ${isLocatingGps ? 'animate-spin' : ''}`} />
                <span>
                  {isLocatingGps ? 'Sedang Mencari Satelit GPS...' : 'Aktifkan GPS & Cari Posisi Sekarang'}
                </span>
              </button>
            </div>
          ) : (
            telemetry && (
              <>
                {/* 1. Status Kualitas Sinyal & Banner Utama */}
                <div
                  data-testid="gps-telemetry-quality-banner"
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 ${telemetry.quality.badgeClass}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="relative flex h-3 w-3">
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${telemetry.quality.dotColor}`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-3 w-3 ${telemetry.quality.dotColor}`}
                      />
                    </span>
                    <div>
                      <div className="font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                        <span>KUALITAS SINYAL: {telemetry.quality.label}</span>
                      </div>
                      <div className="text-[10.5px] opacity-90 leading-tight">
                        {telemetry.quality.description}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded bg-slate-900/60 border border-current/30">
                      ±{Math.round(gpsLocation.accuracy)} meter
                    </span>
                  </div>
                </div>

                {/* 2. Grid 4 Metrik Kunci Sinyal GPS */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {/* HDOP */}
                  <div
                    data-testid="gps-metric-hdop"
                    className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex flex-col justify-between"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                      <span>HDOP</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                    </div>
                    <div className="my-1">
                      <span className="text-lg font-mono font-black text-sky-300">
                        {telemetry.hdop}
                      </span>
                    </div>
                    <div className="text-[9.5px] text-slate-400 leading-tight">
                      {telemetry.hdop <= 2.0
                        ? 'Presisi Tinggi (< 2.0)'
                        : telemetry.hdop <= 5.0
                        ? 'Presisi Baik'
                        : 'Deviasi Cukup Tinggi'}
                    </div>
                  </div>

                  {/* Satellite Count */}
                  <div
                    data-testid="gps-metric-satellites"
                    className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex flex-col justify-between"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                      <span>Satelit</span>
                      <Satellite className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div className="my-1">
                      <span className="text-lg font-mono font-black text-emerald-300">
                        {gpsLocation.satelliteCount}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-1">Sats</span>
                    </div>
                    <div className="text-[9.5px] text-slate-400 leading-tight truncate">
                      {gpsLocation.satelliteCountEstimated ? 'Estimasi Geometri' : 'Sensor GNSS'}
                    </div>
                  </div>

                  {/* Last Fix Timestamp */}
                  <div
                    data-testid="gps-metric-timestamp"
                    className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex flex-col justify-between col-span-2 sm:col-span-2"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                      <span>Waktu Kunci Posisi Terakhir</span>
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div className="my-1 flex items-baseline justify-between gap-1">
                      <span className="text-base font-mono font-black text-amber-300">
                        {telemetry.fixTime.timeStr}
                      </span>
                      <span
                        data-testid="gps-metric-relative-time"
                        className="text-[10.5px] font-bold text-amber-200/90 font-mono"
                      >
                        {telemetry.fixTime.relativeStr}
                      </span>
                    </div>
                    <div className="text-[9.5px] text-slate-400 leading-tight truncate">
                      {telemetry.fixTime.dateStr} • Umur Data: {telemetry.fixTime.ageSeconds}s
                    </div>
                  </div>
                </div>

                {/* 3. Detail Posisi Koordinat & Elevasi */}
                <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-rose-400" />
                    <span>Koordinat Posisi Taktis</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-700/60">
                      <div className="text-[9.5px] text-slate-400 uppercase font-sans font-bold">
                        Geografis Desimal (DD)
                      </div>
                      <div className="text-white font-bold mt-0.5">
                        {gpsLocation.latitude.toFixed(6)}°, {gpsLocation.longitude.toFixed(6)}°
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {telemetry.dmsLat}, {telemetry.dmsLon}
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-700/60">
                      <div className="text-[9.5px] text-slate-400 uppercase font-sans font-bold">
                        Militer UTM ({currentDatum})
                      </div>
                      <div className="text-emerald-300 font-bold mt-0.5">
                        Zona {gpsLocation.utmZone}
                        {gpsLocation.hemisphere}: {gpsLocation.utmEasting}mE, {gpsLocation.utmNorthing}mN
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Karvak:{' '}
                        {Math.floor(gpsLocation.utmEasting / 1000)
                          .toString()
                          .slice(-2)}{' '}
                        /{' '}
                        {Math.floor(gpsLocation.utmNorthing / 1000)
                          .toString()
                          .slice(-2)}
                      </div>
                    </div>
                  </div>

                  {/* Elevasi, Kecepatan & Arah */}
                  <div className="grid grid-cols-3 gap-2 text-[10.5px] pt-1 border-t border-slate-700/60 font-mono">
                    <div>
                      <span className="text-slate-400 font-sans block text-[9.5px]">Elevasi (dpl):</span>
                      <span className="font-bold text-sky-200">
                        {gpsLocation.altitude !== null && gpsLocation.altitude !== undefined
                          ? `${Math.round(gpsLocation.altitude)} m ${gpsLocation.altitudeAccuracy ? `(±${Math.round(gpsLocation.altitudeAccuracy)}m)` : ''}`
                          : 'N/A (2D Fix)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-sans block text-[9.5px]">Kecepatan:</span>
                      <span className="font-bold text-slate-200">
                        {telemetry.speedKmH !== null ? `${telemetry.speedKmH} km/h` : '0 km/h (Diam)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-sans block text-[9.5px]">Arah / Heading:</span>
                      <span className="font-bold text-slate-200">
                        {telemetry.headingDeg !== null ? `${telemetry.headingDeg}°` : '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Troubleshooting Panduan Sinyal GPS (Field Troubleshooting) */}
                <div className="rounded-xl border border-slate-700/70 bg-slate-950/60 overflow-hidden">
                  <button
                    type="button"
                    data-testid="gps-telemetry-toggle-troubleshoot"
                    onClick={() => setShowTroubleshooting((prev) => !prev)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between text-xs font-bold text-slate-300 hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-amber-400">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Troubleshooting Sinyal & Pengaruh HDOP</span>
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {showTroubleshooting ? 'Tutup ▲' : 'Buka ▼'}
                    </span>
                  </button>

                  {showTroubleshooting && (
                    <div className="p-3 pt-1 border-t border-slate-800/80 space-y-2 text-[11px] text-slate-300 leading-relaxed">
                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                          1
                        </span>
                        <div>
                          <strong className="text-white">Apa itu HDOP?</strong> Nilai HDOP
                          (Horizontal Dilution of Precision) di bawah 2.0 berarti geometri konstelasi
                          satelit ideal dan minim deviasi. Jika HDOP &gt; 5.0, batas kesalahan
                          koordinat melebar.
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                          2
                        </span>
                        <div>
                          <strong className="text-white">Hindari Pantulan (Multipath):</strong> Kanopi
                          pohon lebat basah, tebing curam, atau lembah dalam memantulkan gelombang L1/L2
                          satelit. Pindahlah 10–20 meter ke area terbuka / igir punggungan.
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                          3
                        </span>
                        <div>
                          <strong className="text-white">Mode Akurasi Tinggi:</strong> Di smartphone,
                          pastikan setelah izin lokasi diberikan opsi "Akurasi Tinggi (Google Location
                          Accuracy / GNSS)" diaktifkan.
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-rose-500/20 text-rose-400 font-bold flex items-center justify-center shrink-0 text-[10px]">
                          4
                        </span>
                        <div>
                          <strong className="text-white">Kaidah Navigasi Darat:</strong> Jangan jadikan
                          GPS satu-satunya acuan di hutan rimba. Gunakan fitur Cetak Peta A4/A3 dan
                          Kompas Bidik sebagai konfirmasi navigasi primer.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="gps-telemetry-refresh-btn"
              onClick={onTriggerLocateMe}
              disabled={isLocatingGps}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              title="Perbarui Kunci Posisi GPS"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLocatingGps ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Perbarui Posisi</span>
              <span className="sm:hidden">Refresh</span>
            </button>

            {gpsLocation && (
              <button
                type="button"
                data-testid="gps-telemetry-copy-btn"
                onClick={handleCopyTelemetry}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Salin Rangkuman Telemetri GPS"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Salin Teks</span>
                    <span className="sm:hidden">Salin</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {gpsLocation && onSaveLocationAsWaypoint && (
              <button
                type="button"
                data-testid="gps-telemetry-save-wp-btn"
                onClick={() => {
                  onSaveLocationAsWaypoint(gpsLocation);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Simpan Waypoint</span>
              </button>
            )}
            <button
              type="button"
              data-testid="gps-telemetry-done-btn"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
