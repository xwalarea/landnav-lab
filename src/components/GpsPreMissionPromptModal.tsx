import React from 'react';
import {
  Download,
  Upload,
  X,
  Compass,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import {
  GpsLocationFoundEvent,
  GPS_PRE_MISSION_OFFLINE_PROMPT_TEXT,
} from '../utils/geo';

interface GpsPreMissionPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenOfflineManager: () => void;
  onOpenMapManager: () => void;
  gpsLocation?: GpsLocationFoundEvent | null;
}

export const GpsPreMissionPromptModal: React.FC<GpsPreMissionPromptModalProps> = ({
  isOpen,
  onClose,
  onOpenOfflineManager,
  onOpenMapManager,
  gpsLocation,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-pre-mission-title"
      className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-4 bg-black/60 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-slate-900 border border-emerald-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Top Tactical Header Banner */}
        <div className="relative px-5 py-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-slate-900 border-b border-emerald-500/20 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-inner shrink-0">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span className="text-[11px] font-mono tracking-widest uppercase font-bold text-emerald-400">
                  LANDNAV LAB • GPS FIELD PROTOCOL
                </span>
              </div>
              <h3
                id="gps-pre-mission-title"
                className="text-base sm:text-lg font-bold text-white tracking-tight"
              >
                Persiapan Pra-Misi: Kesiapan Operasi Offline
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pesan persiapan pra-misi"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live GPS Lock Telemetry Chip */}
        {gpsLocation && (
          <div className="px-5 py-2 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                LOCK: {gpsLocation.latitude.toFixed(6)}°, {gpsLocation.longitude.toFixed(6)}°
              </span>
            </div>
            <div className="text-slate-400">
              UTM {gpsLocation.utmZone}
              {gpsLocation.hemisphere} {gpsLocation.utmEasting}mE, {gpsLocation.utmNorthing}mN • Akurasi ±{Math.round(gpsLocation.accuracy)}m
            </div>
          </div>
        )}

        {/* Modal Body with the exact prompt copy */}
        <div className="p-5 sm:p-6 space-y-4 text-sm leading-relaxed text-slate-200">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-emerald-500/30 text-slate-100 shadow-inner">
            <p className="font-medium text-emerald-200/90 text-sm sm:text-base leading-relaxed">
              📍 Posisi Terkunci! Persiapan Pra-Misi: Sebelum masuk hutan/blank spot, pastikan Anda{' '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOfflineManager();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 my-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-300 hover:text-emerald-200 font-bold underline transition-colors cursor-pointer"
              >
                [Mendownload Area Peta]
              </button>{' '}
              ini via Offline Manager, atau{' '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMapManager();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 my-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 hover:text-amber-200 font-bold underline transition-colors cursor-pointer"
              >
                [Unggah Peta Raster]
              </button>{' '}
              (GeoTIFF/GeoPDF) agar ruang kerja siap beroperasi 100% offline.
            </p>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-400 bg-slate-800/40 p-3 rounded-lg border border-slate-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p>
              Perangkat tidak akan memindahkan kamera peta secara paksa saat Anda bergerak, sehingga Anda bebas menggeser, mengukur jarak, dan menganalisis kontur target.
            </p>
          </div>
        </div>

        {/* Action Button Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOfflineManager();
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Mendownload Area Peta</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMapManager();
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-amber-950/50 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Unggah Peta Raster</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-300 hover:text-white font-semibold text-xs transition-colors"
          >
            Saya Mengerti / Siap
          </button>
        </div>
      </div>
    </div>
  );
};
