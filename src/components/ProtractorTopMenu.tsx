import React, { useState } from 'react';
import {
  Compass,
  Crosshair,
  RotateCw,
  Move,
  Maximize2,
  Grid,
  Target,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Eye,
  EyeOff,
  X,
  Layers,
  HelpCircle,
  ChevronRight,
  Navigation,
  Lock,
  Unlock,
  Ruler,
} from 'lucide-react';
import {
  RomerState,
  ProtractorAngleData,
  MapWaypoint,
} from '../types/map';
import { RomerReading, formatDMS } from '../utils/geo';

interface ProtractorTopMenuProps {
  isOpen: boolean;
  onClose: () => void;
  romerState: RomerState;
  setRomerState: React.Dispatch<React.SetStateAction<RomerState>>;
  romerReading: RomerReading | null;
  romerLatLon: { lat: number; lon: number } | null;
  protractorAngleData: ProtractorAngleData | null;
  onSnapToGrid: () => void;
  onCenterRomer: () => void;
  onJumpToWaypoint: (wp: MapWaypoint) => void;
  waypoints?: MapWaypoint[];
}

export const ProtractorTopMenu: React.FC<ProtractorTopMenuProps> = ({
  isOpen,
  onClose,
  romerState,
  setRomerState,
  romerReading,
  romerLatLon,
  protractorAngleData,
  onSnapToGrid,
  onCenterRomer,
  onJumpToWaypoint,
  waypoints,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'info' | 'functions' | 'controls' | 'settings'>('info');

  if (!isOpen) return null;

  // Precision nudge distance (pixels in map space)
  const handleNudge = (dx: number, dy: number) => {
    setRomerState((prev) => ({
      ...prev,
      x: prev.x + dx,
      y: prev.y + dy,
    }));
  };

  const showAngleMode = romerState.activeFunction === 'angle' || romerState.activeFunction === 'dual';
  const showUtmMode = romerState.activeFunction === 'utm' || romerState.activeFunction === 'dual';

  return (
    <>
      {/* Backdrop overlay (Strictly Desktop-Only) */}
      <div
        data-testid="protractor-top-menu-backdrop"
        style={{ zIndex: 2000 }}
        className="hidden lg:block fixed inset-0 bg-black/60 z-[2000] transition-opacity"
        onClick={onClose}
      />

      {/* Centered Modal / Popover Container (Strictly Desktop-Only) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu & Opsi Protraktor"
        data-testid="protractor-top-menu-dialog"
        style={{ zIndex: 2010 }}
        className="hidden lg:flex fixed z-50 z-[2010] top-14 sm:top-16 left-1/2 -translate-x-1/2 w-[calc(100vw-16px)] sm:w-[580px] md:w-[640px] max-w-[640px] max-h-[calc(100vh-76px)] sm:max-h-[calc(100vh-90px)] bg-slate-900/98 border border-amber-500/60 rounded-2xl shadow-2xl flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-slate-100"
      >
        {/* Top Header Bar of Popover */}
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="font-bold text-xs sm:text-sm text-slate-100 truncate">
                  Menu & Opsi Protraktor
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700 shrink-0">
                  protractor.png
                </span>
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-400 truncate">
                Alat 2 Fungsi: 1. Ukur Sudut & Azimuth | 2. Koordinat UTM (1:25.000)
              </p>
            </div>
          </div>

          {/* Visibility Toggle & Close */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => {
                if (!romerState.visible) {
                  onCenterRomer();
                } else {
                  setRomerState((prev) => ({ ...prev, visible: false }));
                }
              }}
              title={
                romerState.visible
                  ? 'Sembunyikan protractor.png dari peta (Kembali ke tampilan default)'
                  : 'Munculkan protractor.png di atas peta untuk belajar sudut atau koordinat'
              }
              className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm ${
                romerState.visible
                  ? 'bg-emerald-600 text-white border border-emerald-400 hover:bg-emerald-500'
                  : 'bg-amber-500 text-slate-950 border border-amber-300 hover:bg-amber-400 animate-pulse'
              }`}
            >
              {romerState.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>
                {romerState.visible ? 'Protractor.png: TAMPIL (Sembunyikan)' : 'Munculkan Protractor.png'}
              </span>
            </button>

            <button
              onClick={onClose}
              title="Tutup Menu Protraktor"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Callout Banner when protractor.png is hidden (Default View) */}
        {!romerState.visible && (
          <div className="px-3.5 py-2.5 bg-amber-950/40 border-b border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs shrink-0">
            <div className="text-amber-200">
              <strong className="text-amber-300">Tampilan Default (Tanpa Protractor):</strong> Pilih salah satu tombol di bawah untuk memunculkan{' '}
              <code className="px-1 py-0.5 rounded bg-slate-900 text-amber-300 font-mono text-[10.5px]">
                protractor.png
              </code>{' '}
              di atas peta.
            </div>
          </div>
        )}

        {/* Function Selector Pills (Fungsi 1: Belajar Sudut vs Fungsi 2: Belajar Koordinat vs Dual) */}
        <div className="p-2 sm:p-2.5 bg-slate-950/60 border-b border-slate-800 flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => {
              if (!romerState.visible) onCenterRomer();
              setRomerState((prev) => ({ ...prev, activeFunction: 'angle', visible: true }));
            }}
            className={`flex-1 py-1.5 px-1 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all border ${
              romerState.visible && romerState.activeFunction === 'angle'
                ? 'bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-600/30'
                : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-amber-600/30 hover:border-amber-500/50'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">1. Belajar Sudut (Azimuth)</span>
          </button>

          <button
            onClick={() => {
              if (!romerState.visible) onCenterRomer();
              setRomerState((prev) => ({ ...prev, activeFunction: 'utm', visible: true }));
            }}
            className={`flex-1 py-1.5 px-1 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all border ${
              romerState.visible && romerState.activeFunction === 'utm'
                ? 'bg-red-600 text-white border-red-400 shadow-md shadow-red-600/30'
                : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-red-600/30 hover:border-red-500/50'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 text-red-300 shrink-0" />
            <span className="truncate">2. Belajar Koordinat (UTM)</span>
          </button>

          <button
            onClick={() => {
              if (!romerState.visible) onCenterRomer();
              setRomerState((prev) => ({ ...prev, activeFunction: 'dual', visible: true }));
            }}
            className={`flex-1 py-1.5 px-1 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all border ${
              romerState.visible && romerState.activeFunction === 'dual'
                ? 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-600/30'
                : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-emerald-600/30 hover:border-emerald-500/50'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span className="truncate">Dual (Sudut + Koordinat)</span>
          </button>
        </div>

        {/* Sub Tabs: Keterangan & Info | Kontrol & Rotasi | Pengaturan */}
        <div className="flex border-b border-slate-800 bg-slate-900/90 text-xs font-semibold px-2 sm:px-3 pt-1 gap-1 sm:gap-2 overflow-x-auto no-scrollbar shrink-0">
          <button
            onClick={() => setActiveSubTab('info')}
            className={`pb-2 px-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSubTab === 'info'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Keterangan & Informasi</span>
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
          </button>

          <button
            onClick={() => setActiveSubTab('controls')}
            className={`pb-2 px-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSubTab === 'controls'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Rotasi & Posisi</span>
          </button>

          <button
            onClick={() => setActiveSubTab('settings')}
            className={`pb-2 px-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeSubTab === 'settings'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Tampilan & Panduan</span>
          </button>
        </div>

      {/* Main Body Content Scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 max-h-[60vh]">
        {/* SUBTAB 1: KETERANGAN & INFORMASI TERKINI */}
        {activeSubTab === 'info' && (
          <div className="space-y-3">
            {/* FUNGSI 1 LIVE OUTPUT: KETERANGAN SUDUT & AZIMUTH */}
            {showAngleMode && (
              <div className="p-3 bg-amber-950/30 border border-amber-500/50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Informasi Sudut & Azimuth (Fungsi 1)
                    </span>
                  </div>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono">
                    Garis A → B
                  </span>
                </div>

                {protractorAngleData ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Sudut Azimuth (Kompas):</div>
                      <div className="text-lg font-mono font-bold text-amber-400">
                        {protractorAngleData.azimuthDeg.toFixed(1)}°
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {protractorAngleData.azimuthMils} Mils (6400)
                      </div>
                    </div>

                    <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Back-Azimuth (Arah Balik):</div>
                      <div className="text-lg font-mono font-bold text-cyan-300">
                        {protractorAngleData.backAzimuthDeg.toFixed(1)}°
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Jarak Ground: {Math.round(protractorAngleData.distanceMeters)} m ({protractorAngleData.distanceKm.toFixed(2)} km)
                      </div>
                    </div>

                    <div className="col-span-2 p-2 rounded bg-slate-950/60 border border-slate-800 text-[11px] font-mono space-y-0.5">
                      <div className="text-slate-400">
                        Titik Pusat (A): {Math.round(protractorAngleData.centerEasting)} mE, {Math.round(protractorAngleData.centerNorthing)} mN
                      </div>
                      <div className="text-amber-300">
                        Titik Sasaran (B): {Math.round(protractorAngleData.targetEasting)} mE, {Math.round(protractorAngleData.targetNorthing)} mN
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 italic">
                    Tarik pin sasaran pada peta untuk membaca sudut azimuth.
                  </div>
                )}
                <p className="text-[10px] text-slate-400">
                  * Keterangan sudut dan azimuth juga ditampilkan di luar protraktor pada layar peta untuk kemudahan membaca.
                </p>
              </div>
            )}

            {/* FUNGSI 2 LIVE OUTPUT: KETERANGAN KOORDINAT UTM */}
            {showUtmMode && (
              <div className="p-3 bg-red-950/30 border border-red-500/50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-red-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-red-300">
                      Informasi Koordinat UTM Romer (Fungsi 2)
                    </span>
                  </div>
                  <span className="text-[10px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded font-mono">
                    Sudut Siku 1:25.000
                  </span>
                </div>

                {romerReading ? (
                  <div className="space-y-2 text-xs">
                    {/* Primary Grid References */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                        <div className="text-[10px] text-slate-400">8-Figure Grid (10m):</div>
                        <div className="text-lg font-mono font-bold text-red-400">
                          {romerReading.eightFigure}
                        </div>
                      </div>
                      <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                        <div className="text-[10px] text-slate-400">6-Figure Grid (100m):</div>
                        <div className="text-lg font-mono font-bold text-amber-300">
                          {romerReading.sixFigure}
                        </div>
                      </div>
                    </div>

                    {/* Breakdown */}
                    <div className="p-2 rounded bg-slate-950/70 border border-slate-800 text-[11px] font-mono space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Kotak Grid 1km (SW):</span>
                        <span className="text-slate-200 font-bold">
                          {romerReading.gridSquareEasting} / {romerReading.gridSquareNorthing}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Offset Easting (Geser Kanan):</span>
                        <span className="text-emerald-400 font-bold">
                          +{romerReading.offsetEastMeters} m
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Offset Northing (Geser Atas):</span>
                        <span className="text-cyan-400 font-bold">
                          +{romerReading.offsetNorthMeters} m
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-800 pt-1 text-slate-300">
                        <span>UTM Lengkap:</span>
                        <span className="text-amber-300 font-mono">
                          {romerReading.fullUtmString}
                        </span>
                      </div>
                      {romerLatLon && (
                        <div className="flex justify-between text-slate-400 text-[10px]">
                          <span>Geografis (DMS):</span>
                          <span className="font-mono">{formatDMS(romerLatLon.lat, true)}, {formatDMS(romerLatLon.lon, false)}</span>
                        </div>
                      )}
                    </div>

                    {/* Georeference Coordinate System Information */}
                    <div className="p-2.5 rounded bg-slate-950/90 border border-slate-800 space-y-1 text-[10.5px]">
                      <div className="font-bold text-amber-300 flex items-center justify-between">
                        <span>Sistem Koordinat Acuan Peta</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">EPSG:32749</span>
                      </div>
                      <div className="text-slate-300 font-mono text-[10px] space-y-0.5">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Peta:</span>
                          <span className="text-slate-200">Claket 2025 edit.pdf - Jawa Timur</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Proyeksi:</span>
                          <span className="text-slate-200">UTM Zone -49 / WGS84 / meters</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Area BBox:</span>
                          <span className="text-emerald-400">95.994 km²</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Batas UL (Kiri-Atas):</span>
                          <span className="text-slate-300">X: 669593.295 | Y: 9153450.684</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Batas LR (Kanan-Bawah):</span>
                          <span className="text-slate-300">X: 677594.685 | Y: 9141453.482</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Rentang Bujur:</span>
                          <span className="text-cyan-300">112° 32' 15.1" E - 112° 36' 37.7" E</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Rentang Lintang:</span>
                          <span className="text-cyan-300">7° 39' 19.9" S - 7° 45' 51.4" S</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 italic">
                    Posisikan protraktor di atas peta untuk membaca koordinat UTM.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: KONTROL ROTASI & POSISI */}
        {activeSubTab === 'controls' && (
          <div className="space-y-3.5">
            {/* Rotation Control */}
            <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                  Rotasi Sudut Protraktor:
                </span>
                <span className="font-mono font-bold text-amber-400 text-sm">
                  {romerState.rotationDeg.toFixed(1)}° ({Math.round((romerState.rotationDeg / 360) * 6400)} mils)
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="360"
                step="0.5"
                value={romerState.rotationDeg}
                onChange={(e) =>
                  setRomerState((prev) => ({
                    ...prev,
                    rotationDeg: parseFloat(e.target.value),
                  }))
                }
                className="w-full accent-amber-500 cursor-pointer"
              />

              {/* Quick Rotation Buttons */}
              <div className="grid grid-cols-6 gap-1 text-[11px] pt-1">
                <button
                  onClick={() => setRomerState((prev) => ({ ...prev, rotationDeg: 0 }))}
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  0° (Utara)
                </button>
                <button
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      rotationDeg: (prev.rotationDeg + 90) % 360,
                    }))
                  }
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  +90°
                </button>
                <button
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      rotationDeg: (prev.rotationDeg - 90 + 360) % 360,
                    }))
                  }
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  -90°
                </button>
                <button
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      rotationDeg: (prev.rotationDeg + 45) % 360,
                    }))
                  }
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  +45°
                </button>
                <button
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      rotationDeg: (prev.rotationDeg + 1) % 360,
                    }))
                  }
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  +1°
                </button>
                <button
                  onClick={() =>
                    setRomerState((prev) => ({
                      ...prev,
                      rotationDeg: (prev.rotationDeg - 1 + 360) % 360,
                    }))
                  }
                  className="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  -1°
                </button>
              </div>
            </div>

            {/* Quick Alignment Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onCenterRomer}
                className="py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Pusatkan ke Layar</span>
              </button>

              <button
                onClick={onSnapToGrid}
                className="py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Grid className="w-3.5 h-3.5 text-emerald-400" />
                <span>Kunci Grid 1km (Snap)</span>
              </button>
            </div>

            {/* Precision Nudge D-Pad */}
            <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-semibold flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-amber-400" />
                  Geser Presisi (D-Pad):
                </span>
                <span className="text-[10px] text-slate-400">Step: 10 pixel</span>
              </div>

              <div className="flex flex-col items-center gap-1 py-1">
                <button
                  onClick={() => handleNudge(0, -10)}
                  className="p-1.5 w-14 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200"
                  title="Geser ke Atas"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleNudge(-10, 0)}
                    className="p-1.5 w-14 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200"
                    title="Geser ke Kiri"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-14 text-center font-mono text-[10px] text-amber-400">PAN</div>
                  <button
                    onClick={() => handleNudge(10, 0)}
                    className="p-1.5 w-14 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200"
                    title="Geser ke Kanan"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => handleNudge(0, 10)}
                  className="p-1.5 w-14 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200"
                  title="Geser ke Bawah"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Aim / Jump to Landmarks */}
            <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-lg space-y-2">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-400" />
                Arahkan Sasaran / Posisikan ke Landmark:
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-1">
                {(waypoints || []).slice(0, 8).map((wp) => (
                  <div
                    key={wp.id}
                    className="p-1.5 rounded bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px]"
                  >
                    <span className="truncate pr-1 text-slate-300">{wp.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onJumpToWaypoint(wp)}
                        title="Lihat / Zoom ke titik ini di peta"
                        className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 text-[10px]"
                      >
                        Lihat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 3: TAMPILAN & PANDUAN PENGGUNAAN */}
        {activeSubTab === 'settings' && (
          <div className="space-y-3.5">
            {/* Opacity slider */}
            <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Transparansi Protraktor:</span>
                <span className="font-mono font-bold text-amber-400">
                  {Math.round(romerState.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={romerState.opacity}
                onChange={(e) =>
                  setRomerState((prev) => ({
                    ...prev,
                    opacity: parseFloat(e.target.value),
                  }))
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Kalibrasi Karvak (Grid 1km) & Kunci (Lock) */}
            <div
              className={`p-3 rounded-lg border space-y-2.5 transition-all ${
                romerState.isLockedToKarvak
                  ? 'bg-emerald-950/20 border-emerald-500/40'
                  : 'bg-amber-950/30 border-amber-500/60 ring-1 ring-amber-500/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                    {romerState.isLockedToKarvak ? (
                      <Lock className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Unlock className="w-4 h-4 text-amber-400 animate-pulse" />
                    )}
                    <span>Kalibrasi Karvak (1km) & Kunci (Lock)</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Kunci ukuran protraktor agar sinkron 1:1 dengan karvak peta saat zoom in/out
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                    romerState.isLockedToKarvak
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                  }`}
                >
                  {romerState.isLockedToKarvak ? 'TERKUNCI' : 'KALIBRASI'}
                </span>
              </div>

              {/* Lock / Unlock Toggle Button */}
              <button
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    isLockedToKarvak: !prev.isLockedToKarvak,
                    showKarvakGuide: !prev.isLockedToKarvak ? true : prev.showKarvakGuide,
                  }))
                }
                title={
                  romerState.isLockedToKarvak
                    ? 'Klik untuk membuka mode kalibrasi ukuran protraktor'
                    : 'Klik untuk mengunci ukuran protraktor setelah pas dengan karvak peta'
                }
                className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md ${
                  romerState.isLockedToKarvak
                    ? 'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/50 hover:border-amber-400'
                    : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black border border-amber-300 shadow-amber-500/20'
                }`}
              >
                {romerState.isLockedToKarvak ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-amber-400 group-hover:text-slate-950" />
                    <span>🔓 Buka Kunci (Mode Kalibrasi)</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>🔒 Simpan & Kunci Ukuran Karvak</span>
                  </>
                )}
              </button>

              {/* Calibration Slider & Quick Controls */}
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300">Skala Ukuran Protraktor:</span>
                  <span className="font-mono font-bold text-amber-300">
                    {(romerState.scaleFactor * 100).toFixed(1)}%
                  </span>
                </div>

                <input
                  type="range"
                  min="0.5"
                  max="1.8"
                  step="0.005"
                  disabled={romerState.isLockedToKarvak}
                  value={romerState.scaleFactor}
                  onChange={(e) =>
                    setRomerState((prev) => ({
                      ...prev,
                      scaleFactor: parseFloat(e.target.value),
                    }))
                  }
                  className={`w-full h-1.5 rounded-lg appearance-none transition-all ${
                    romerState.isLockedToKarvak
                      ? 'bg-slate-800 opacity-50 cursor-not-allowed accent-slate-500'
                      : 'bg-slate-800 cursor-pointer accent-amber-500'
                  }`}
                />

                <div className="flex items-center gap-1 text-[11px] font-mono">
                  <button
                    disabled={romerState.isLockedToKarvak}
                    onClick={() =>
                      setRomerState((prev) => ({
                        ...prev,
                        scaleFactor: Math.max(0.4, Number((prev.scaleFactor - 0.01).toFixed(3))),
                      }))
                    }
                    className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 disabled:opacity-40 text-slate-200 border border-slate-700 font-bold"
                  >
                    -1%
                  </button>
                  <button
                    disabled={romerState.isLockedToKarvak}
                    onClick={() =>
                      setRomerState((prev) => ({
                        ...prev,
                        scaleFactor: Math.min(2.5, Number((prev.scaleFactor + 0.01).toFixed(3))),
                      }))
                    }
                    className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 disabled:opacity-40 text-slate-200 border border-slate-700 font-bold"
                  >
                    +1%
                  </button>
                  <button
                    disabled={romerState.isLockedToKarvak}
                    onClick={() =>
                      setRomerState((prev) => ({
                        ...prev,
                        scaleFactor: 1.0,
                      }))
                    }
                    className="flex-1 py-1 rounded bg-slate-800 hover:bg-cyan-900/60 active:bg-cyan-600 disabled:opacity-40 text-cyan-300 border border-slate-700 font-bold"
                  >
                    Reset 100%
                  </button>
                  <button
                    onClick={() =>
                      setRomerState((prev) => ({
                        ...prev,
                        showKarvakGuide: !prev.showKarvakGuide,
                      }))
                    }
                    className={`px-2 py-1 rounded text-xs font-semibold border transition-colors ${
                      romerState.showKarvakGuide
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    📐 Kotak 1km
                  </button>
                </div>
              </div>
            </div>

            {/* User instructions */}
            <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg space-y-1.5 text-xs text-slate-300">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" />
                Panduan Praktis 2 Fungsi Protraktor:
              </div>
              <div className="space-y-1 text-[11px] leading-relaxed text-slate-400">
                <p>
                  <strong className="text-amber-400">1. Ukur Sudut & Azimuth:</strong> Letakkan titik pusat protraktor (A) pada posisi pengamat. Tarik Pin Sasaran (B) ke objek tujuan. Keterangan sudut azimuth (derajat & mils) otomatis muncul di luar protraktor dan di menu ini.
                </p>
                <p>
                  <strong className="text-red-400">2. Koordinat UTM:</strong> Letakkan sudut siku roamer 1:25.000 tepat pada objek. Baca angka kotak grid garis tegak (ke kanan) dan garis mendatar (ke atas) dengan prinsip militer <em>"Read Right and Up"</em>.
                </p>
                <p>
                  <strong className="text-cyan-400">3. Geser & Putar:</strong> Klik dan tarik badan protraktor untuk menggeser. Tarik tombol putar di atas atau gunakan slider rotasi untuk memutar ke utara atau sudut yang diinginkan.
                </p>
                <p>
                  <strong className="text-emerald-400">4. Skala Zoom Sinkron:</strong> Protraktor secara otomatis mengikuti skala zoom in/out peta secara presisi (1km skala roamer selalu persis 1km pada grid peta). Gunakan tombol zoom (+ / -), shortcut keyboard (+ / - / 0), atau scroll mouse.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Quick Summary */}
      <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span>Mode:</span>
          <span className="font-semibold text-amber-300 capitalize">
            {romerState.activeFunction === 'dual' ? 'Dual (Sudut + UTM)' : romerState.activeFunction === 'angle' ? '1. Ukur Sudut' : '2. Koordinat UTM'}
          </span>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold rounded-md text-xs transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  </>
);
};
