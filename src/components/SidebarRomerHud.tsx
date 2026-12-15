import React, { useState } from 'react';
import {
  Crosshair,
  Sliders,
  RotateCw,
  Compass,
  Ruler,
  MapPin,
  Target,
  Sparkles,
  Info,
  Maximize,
  ArrowRight,
  ArrowUp,
  Navigation,
  Lock,
  Unlock,
  Grid,
  Route,
  Pentagon,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react';
import {
  RomerState,
  RulerMeasurement,
  ProtractorAngleData,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
} from '../types/map';
import { RomerReading, formatDMS } from '../utils/geo';

interface SidebarRomerHudProps {
  romerState: RomerState;
  setRomerState: React.Dispatch<React.SetStateAction<RomerState>>;
  romerReading: RomerReading | null;
  romerLatLon: { lat: number; lon: number } | null;
  protractorAngleData: ProtractorAngleData | null;
  rulerData: RulerMeasurement | null;
  onSnapToGrid: () => void;
  onCenterRomer: () => void;
  onJumpToWaypoint: (wp: MapWaypoint) => void;
  onJumpToUtm?: (easting: number, northing: number) => void;
  activeTool: string;
  waypoints?: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  onToggleRouteVisibility?: (routeId: string) => void;
  onDeleteRoute?: (routeId: string) => void;
  onToggleAreaVisibility?: (areaId: string) => void;
  onDeleteArea?: (areaId: string) => void;
  mapTitle?: string;
  onOpenWaypointManager?: () => void;
  onOpenFeatureManagerTab?: (tab: 'waypoints' | 'routes' | 'areas') => void;
}

export const SidebarRomerHud: React.FC<SidebarRomerHudProps> = ({
  romerState,
  setRomerState,
  romerReading,
  romerLatLon,
  protractorAngleData,
  rulerData,
  onSnapToGrid,
  onCenterRomer,
  onJumpToWaypoint,
  onJumpToUtm,
  activeTool,
  waypoints,
  routes = [],
  areas = [],
  onToggleRouteVisibility,
  onDeleteRoute,
  onToggleAreaVisibility,
  onDeleteArea,
  mapTitle,
  onOpenWaypointManager,
  onOpenFeatureManagerTab,
}) => {
  const [sidebarTableFilter, setSidebarTableFilter] = useState<
    'all' | 'waypoint' | 'line_track_route' | 'area'
  >('all');
  const wpList = waypoints || [];
  return (
    <aside className="w-80 lg:w-88 bg-slate-900 border-l border-slate-800 flex flex-col h-full overflow-hidden select-none shrink-0 text-slate-200">
      {/* Panel Header with Dual-Function Mode Switcher */}
      <div className="p-3 border-b border-slate-800 bg-slate-950/70 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Protractor & Romer Scale
            </h2>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
            2 Fungsi
          </span>
        </div>

        {/* Function Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[11px] font-semibold">
          <button
            onClick={() => setRomerState((prev) => ({ ...prev, activeFunction: 'angle' }))}
            className={`py-1 rounded text-center transition-all ${
              romerState.activeFunction === 'angle'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            1. Sudut Peta
          </button>
          <button
            onClick={() => setRomerState((prev) => ({ ...prev, activeFunction: 'utm' }))}
            className={`py-1 rounded text-center transition-all ${
              romerState.activeFunction === 'utm'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            2. Koordinat UTM
          </button>
          <button
            onClick={() => setRomerState((prev) => ({ ...prev, activeFunction: 'dual' }))}
            className={`py-1 rounded text-center transition-all ${
              romerState.activeFunction === 'dual'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Kedua Fungsi
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {/* ========================================================= */}
        {/* FUNGSI 1: MENGUKUR SUDUT & AZIMUTH MENGGUNAKAN PROTRAKTOR */}
        {/* ========================================================= */}
        {(romerState.activeFunction === 'angle' || romerState.activeFunction === 'dual') && (
          <div className="p-3 bg-amber-950/25 border border-amber-600/40 rounded-lg shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 uppercase tracking-wide">
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                Fungsi 1: Pengukuran Sudut Peta
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">
                Pusat Protraktor
              </span>
            </div>

            {protractorAngleData ? (
              <div className="space-y-2">
                {/* Big Highlighted Azimuth Box */}
                <div className="bg-gradient-to-r from-amber-600/30 to-amber-500/10 border border-amber-500/50 rounded-md p-2.5 text-center">
                  <div className="text-[10px] uppercase font-semibold text-amber-300/80">
                    Sudut Azimuth Peta (Grid Azimuth)
                  </div>
                  <div className="text-2xl font-black font-mono tracking-wider text-amber-300">
                    {protractorAngleData.azimuthDeg.toFixed(1)}°
                  </div>
                  <div className="text-[11px] text-amber-200/90 font-mono mt-0.5 font-semibold">
                    Militer: {protractorAngleData.azimuthMils} mils (NATO 0-6400)
                  </div>
                </div>

                {/* Details Breakdown */}
                <div className="bg-slate-950/80 rounded p-2 border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between py-0.5 border-b border-slate-800">
                    <span className="text-slate-400">Sudut Balik (Back-Azimuth):</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {protractorAngleData.backAzimuthDeg.toFixed(1)}°
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-slate-800">
                    <span className="text-slate-400">Azimuth Magnetik:</span>
                    <span className="font-mono text-emerald-300">
                      {protractorAngleData.magneticAzimuthDeg.toFixed(1)}° (Koreksi +0°47')
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-400">Jarak ke Sasaran:</span>
                    <span className="font-mono font-bold text-slate-100">
                      {protractorAngleData.distanceMeters.toLocaleString(undefined, {
                        maximumFractionDigits: 1,
                      })}{' '}
                      m ({protractorAngleData.distanceKm.toFixed(2)} km)
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 italic flex items-center gap-1">
                  <Target className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>Tarik pin kuning <b>"Sasaran Sudut"</b> di peta untuk membidik sasaran.</span>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ========================================================= */}
        {/* FUNGSI 2: MENCARI KOORDINAT UTM (ROMER COORDINATE SCALE)  */}
        {/* ========================================================= */}
        {(romerState.activeFunction === 'utm' || romerState.activeFunction === 'dual') && (
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-red-400 flex items-center gap-1.5 uppercase tracking-wide">
                <Crosshair className="w-3.5 h-3.5 text-red-400" />
                Fungsi 2: Koordinat UTM (Romer)
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30">
                Corner Scale 1:25k
              </span>
            </div>

            {romerReading ? (
              <div className="space-y-2">
                {/* Highlighted 8-figure grid */}
                <div className="bg-gradient-to-r from-red-600/20 to-orange-500/10 border border-red-500/40 rounded-md p-2 text-center">
                  <div className="text-[10px] uppercase font-semibold text-red-300/80">
                    Koordinat Militer (8-Angka)
                  </div>
                  <div className="text-xl font-black font-mono tracking-widest text-red-300">
                    {romerReading.eightFigure}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    6-Angka: <span className="text-slate-200">{romerReading.sixFigure}</span> |
                    10-Angka: <span className="text-slate-200">{romerReading.tenFigure}</span>
                  </div>
                </div>

                {/* Read Right and Up breakdown */}
                <div className="bg-slate-900/80 rounded p-2 border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-400 text-[11px]">
                    <span>Kotak Grid (Grid Square):</span>
                    <span className="font-mono font-bold text-cyan-400">
                      {romerReading.gridSquareEasting} / {romerReading.gridSquareNorthing}
                    </span>
                  </div>

                  {/* Easting Bar (Right) */}
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-slate-300">
                        <ArrowRight className="w-3 h-3 text-emerald-400" />
                        Geser Kanan (E):
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        +{romerReading.offsetEastMeters} m
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-75"
                        style={{ width: `${(romerReading.offsetEastMeters / 1000) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Northing Bar (Up) */}
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 text-slate-300">
                        <ArrowUp className="w-3 h-3 text-sky-400" />
                        Baca ke Atas (N):
                      </span>
                      <span className="font-mono font-bold text-sky-400">
                        +{romerReading.offsetNorthMeters} m
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-sky-500 transition-all duration-75"
                        style={{ width: `${(romerReading.offsetNorthMeters / 1000) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* UTM & LatLon info */}
                <div className="grid grid-cols-1 gap-1 text-[11px] font-mono bg-slate-900/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between">
                    <span className="text-slate-400">UTM 49S (EPSG:32749):</span>
                    <span className="text-slate-200">
                      {Math.floor(
                        romerReading.gridSquareEasting * 1000 + romerReading.offsetEastMeters
                      ).toLocaleString()}{' '}
                      mE,{' '}
                      {Math.floor(
                        romerReading.gridSquareNorthing * 1000 + romerReading.offsetNorthMeters
                      ).toLocaleString()}{' '}
                      mN
                    </span>
                  </div>
                  {romerLatLon && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Geografis:</span>
                      <span className="text-slate-200">
                        {formatDMS(romerLatLon.lat, true)}, {formatDMS(romerLatLon.lon, false)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ========================================================= */}
        {/* KALIBRASI KARVAK (GRID 1KM) & KUNCI UKURAN (LOCK)        */}
        {/* ========================================================= */}
        <div
          className={`p-3 rounded-lg border space-y-2.5 transition-all ${
            romerState.isLockedToKarvak
              ? 'bg-emerald-950/20 border-emerald-500/40'
              : 'bg-amber-950/30 border-amber-500/60 ring-1 ring-amber-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold flex items-center gap-1.5 uppercase tracking-wide text-slate-200">
              {romerState.isLockedToKarvak ? (
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Unlock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              )}
              Kalibrasi Karvak & Lock
            </span>
            <span
              className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                romerState.isLockedToKarvak
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
              }`}
            >
              {romerState.isLockedToKarvak ? 'TERKUNCI (1:1)' : 'MODE KALIBRASI'}
            </span>
          </div>

          {/* Master Lock/Unlock Action Button */}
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
                <Unlock className="w-4 h-4 text-amber-400 group-hover:text-slate-950" />
                <span>🔓 Buka Kunci (Mode Kalibrasi)</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>🔒 Simpan & Kunci Karvak (Lock)</span>
              </>
            )}
          </button>

          {/* Scale Slider & Readout */}
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-300">Skala Protraktor:</span>
              <span className="font-mono font-bold text-amber-300">
                {(romerState.scaleFactor * 100).toFixed(1)}%{' '}
                <span className="text-slate-400 font-normal">
                  {romerState.scaleFactor === 1.0 ? '(Standar 1:25.000)' : ''}
                </span>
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

            {/* Fine Tuning Buttons */}
            <div className="grid grid-cols-4 gap-1 pt-1 text-[10px] font-mono">
              <button
                disabled={romerState.isLockedToKarvak}
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: Math.max(0.4, Number((prev.scaleFactor - 0.01).toFixed(3))),
                  }))
                }
                title="Kecilkan ukuran 1%"
                className="py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold transition-colors"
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
                title="Besarkan ukuran 1%"
                className="py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold transition-colors"
              >
                +1%
              </button>
              <button
                disabled={romerState.isLockedToKarvak}
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: Math.min(2.5, Number((prev.scaleFactor + 0.001).toFixed(3))),
                  }))
                }
                title="Penyesuaian mikro +0.1%"
                className="py-1 rounded bg-slate-800 hover:bg-slate-700 active:bg-amber-600 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold transition-colors"
              >
                +0.1%
              </button>
              <button
                disabled={romerState.isLockedToKarvak}
                onClick={() =>
                  setRomerState((prev) => ({
                    ...prev,
                    scaleFactor: 1.0,
                  }))
                }
                title="Reset ukuran ke 100%"
                className="py-1 rounded bg-slate-800 hover:bg-cyan-900/60 active:bg-cyan-600 disabled:opacity-40 disabled:hover:bg-slate-800 text-cyan-300 border border-slate-700 font-bold transition-colors"
              >
                Reset 100%
              </button>
            </div>
          </div>

          {/* Toggle Kotak Karvak 1km */}
          <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-xs">
            <span className="text-slate-300 flex items-center gap-1.5 text-[11px]">
              <Ruler className="w-3 h-3 text-cyan-400" />
              Garis Kotak Panduan 1km:
            </span>
            <button
              onClick={() =>
                setRomerState((prev) => ({
                  ...prev,
                  showKarvakGuide: !prev.showKarvakGuide,
                }))
              }
              className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border transition-colors ${
                romerState.showKarvakGuide
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {romerState.showKarvakGuide ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          {/* Tactical Explanation */}
          <div className="text-[10px] text-slate-400 leading-tight pt-0.5">
            {romerState.isLockedToKarvak ? (
              <p className="text-emerald-400/90">
                ✓ <strong>Terkunci:</strong> Protraktor membesar/mengecil 1:1 saat peta di-zoom in/out. 1km skala roamer selalu persis 1 kotak karvak.
              </p>
            ) : (
              <p className="text-amber-300/90">
                ⚠ <strong>Kalibrasi:</strong> Geser slider atau tarik sudut kanan-bawah protraktor hingga lengan 1.000m pas dengan garis grid karvak, lalu klik Kunci.
              </p>
            )}
          </div>
        </div>

        {/* Section 2: Kontrol Fisik Protraktor & Romer */}
        <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 uppercase">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              Kontrol Protraktor & Romer
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={romerState.visible}
                onChange={(e) =>
                  setRomerState((prev) => ({ ...prev, visible: e.target.checked }))
                }
                className="sr-only peer"
              />
              <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3.5 after:transition-all peer-checked:bg-amber-600"></div>
            </label>
          </div>

          {/* Opacity Slider */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span>Transparansi (Opacity):</span>
              <span className="font-mono text-cyan-400">
                {Math.round(romerState.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.15"
              max="1.0"
              step="0.05"
              value={romerState.opacity}
              onChange={(e) =>
                setRomerState((prev) => ({
                  ...prev,
                  opacity: parseFloat(e.target.value),
                }))
              }
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
          </div>

          {/* Rotation Slider & Degree Input */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span className="flex items-center gap-1">
                <RotateCw className="w-3 h-3 text-cyan-400" />
                Rotasi Sudut Romer:
              </span>
              <span className="font-mono font-bold text-amber-400">
                {romerState.rotationDeg.toFixed(1)}° (
                {Math.round((romerState.rotationDeg / 360) * 6400)} mils)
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
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            {/* Quick angle presets */}
            <div className="grid grid-cols-4 gap-1 mt-1 text-[10px]">
              {[0, 90, 180, 270].map((deg) => (
                <button
                  key={deg}
                  onClick={() => setRomerState((prev) => ({ ...prev, rotationDeg: deg }))}
                  className={`py-0.5 rounded border transition-colors ${
                    Math.round(romerState.rotationDeg) === deg
                      ? 'bg-amber-600/30 border-amber-500/60 text-amber-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>
          </div>

          {/* Action buttons: Snap to Grid & Center */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={onSnapToGrid}
              title="Tempelkan sudut roamer ke persimpangan grid 1km UTM terdekat"
              className="px-2 py-1.5 rounded bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-medium flex items-center justify-center gap-1"
            >
              <Target className="w-3.5 h-3.5" />
              Snap ke Grid
            </button>
            <button
              onClick={onCenterRomer}
              title="Pusatkan roamer di tengah layar peta"
              className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center justify-center gap-1"
            >
              <Maximize className="w-3.5 h-3.5" />
              Pusatkan
            </button>
          </div>

          {/* Precision Nudge D-Pad */}
          <div className="pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1.5">
              <span>Geser Posisi Presisi:</span>
              <span className="text-[10px] text-slate-400 font-mono">Langkah 50m</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <button
                onClick={() => setRomerState((prev) => ({ ...prev, y: prev.y - 15.75 }))}
                title="Geser Romer ke Atas (+50m Northing)"
                className="w-20 py-1 bg-slate-800 hover:bg-slate-700 active:bg-amber-600 rounded text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 border border-slate-700 transition-colors"
              >
                ▲ Atas
              </button>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setRomerState((prev) => ({ ...prev, x: prev.x - 15.75 }))}
                  title="Geser Romer ke Kiri (-50m Easting)"
                  className="w-18 py-1 bg-slate-800 hover:bg-slate-700 active:bg-amber-600 rounded text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 border border-slate-700 transition-colors"
                >
                  ◀ Kiri
                </button>
                <div className="w-8 h-6 flex items-center justify-center text-amber-400 font-mono text-[10px] font-bold">
                  50m
                </div>
                <button
                  onClick={() => setRomerState((prev) => ({ ...prev, x: prev.x + 15.75 }))}
                  title="Geser Romer ke Kanan (+50m Easting)"
                  className="w-18 py-1 bg-slate-800 hover:bg-slate-700 active:bg-amber-600 rounded text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 border border-slate-700 transition-colors"
                >
                  Kanan ▶
                </button>
              </div>
              <button
                onClick={() => setRomerState((prev) => ({ ...prev, y: prev.y + 15.75 }))}
                title="Geser Romer ke Bawah (-50m Northing)"
                className="w-20 py-1 bg-slate-800 hover:bg-slate-700 active:bg-amber-600 rounded text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1 border border-slate-700 transition-colors"
              >
                ▼ Bawah
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Tabel Manajemen Objek Spasial (Waypoint, Line/Track/Route, Area) */}
        <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 uppercase">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              Tabel Manajemen Spasial
            </span>
            {onOpenWaypointManager ? (
              <button
                onClick={onOpenWaypointManager}
                title="Buka Modal Tabel Manajemen Lengkap (Waypoint, Line/Track/Route & Area Poligon)"
                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold transition-colors"
              >
                Tabel / Edit
              </button>
            ) : (
              <span className="text-[10px] text-slate-400 font-mono">
                {mapTitle ? mapTitle.split(' ')[0] : 'Spasial'}
              </span>
            )}
          </div>

          {/* Filter Kategori Spasial */}
          <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-md border border-slate-800 text-[9.5px] font-bold">
            <button
              type="button"
              onClick={() => setSidebarTableFilter('all')}
              className={`py-1 px-1 rounded transition-colors truncate ${
                sidebarTableFilter === 'all'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Semua ({wpList.length + routes.length + areas.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarTableFilter('waypoint')}
              className={`py-1 px-1 rounded transition-colors truncate ${
                sidebarTableFilter === 'waypoint'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              WP ({wpList.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarTableFilter('line_track_route')}
              className={`py-1 px-1 rounded transition-colors truncate ${
                sidebarTableFilter === 'line_track_route'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Line/Route ({routes.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarTableFilter('area')}
              className={`py-1 px-1 rounded transition-colors truncate ${
                sidebarTableFilter === 'area'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Area ({areas.length})
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {/* KATEGORI 1: WAYPOINT & LANDMARK */}
            {(sidebarTableFilter === 'all' || sidebarTableFilter === 'waypoint') && (
              <div className="space-y-1">
                <div className="px-1.5 py-0.5 bg-slate-900/90 border border-slate-800 rounded text-[9.5px] font-bold uppercase tracking-wider text-amber-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-400" />
                    <span>Waypoint & Landmark</span>
                  </span>
                  <span className="font-mono text-slate-400">{wpList.length}</span>
                </div>
                {wpList.map((wp) => (
                  <div
                    key={wp.id}
                    className="p-1.5 rounded bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="overflow-hidden mr-1">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-slate-200 truncate">{wp.name}</span>
                        <span
                          className={`text-[8.5px] px-1 py-0.2 rounded font-mono font-bold shrink-0 ${
                            wp.isCustom
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {wp.isCustom ? 'WP' : 'LM'}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        E: {Math.round(wp.utmEasting)} | N: {Math.round(wp.utmNorthing)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onJumpToWaypoint(wp)}
                        title="Lihat / Zoom ke titik ini di peta"
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] transition-colors"
                      >
                        Lihat
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* KATEGORI 2: LINE / TRACK / ROUTE */}
            {(sidebarTableFilter === 'all' || sidebarTableFilter === 'line_track_route') && (
              <div className="space-y-1 pt-1">
                <div className="px-1.5 py-0.5 bg-slate-900/90 border border-slate-800 rounded text-[9.5px] font-bold uppercase tracking-wider text-cyan-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Route className="w-3 h-3 text-cyan-400" />
                    <span>Line / Track / Route</span>
                  </span>
                  <span className="font-mono text-slate-400">{routes.length}</span>
                </div>
                {routes.length === 0 ? (
                  <div className="text-[10px] text-slate-500 italic px-2 py-1">
                    Belum ada Line/Track/Route
                  </div>
                ) : (
                  routes.map((rt) => {
                    const midPt = rt.points[Math.floor(rt.points.length / 2)] || rt.points[0];
                    return (
                      <div
                        key={rt.id}
                        className="p-1.5 rounded bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div className="overflow-hidden mr-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: rt.color || '#06b6d4' }}
                            />
                            <span className="font-medium text-slate-200 truncate">{rt.name}</span>
                            <span className="text-[8.5px] px-1 py-0.2 rounded font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                              {rt.lineType === 'tracklog' ? 'TRACK' : 'ROUTE'}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-cyan-300 flex flex-wrap items-center gap-1.5">
                            <span>
                              {rt.totalDistanceMeters.toFixed(0)} m ({rt.points.length} titik)
                            </span>
                            {rt.slopeSummary?.maxSlopeAngleDeg !== null &&
                              rt.slopeSummary?.maxSlopeAngleDeg !== undefined && (
                                <span
                                  data-testid={`sidebar-route-max-slope-${rt.id}`}
                                  className="px-1 py-0.2 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-[9px]"
                                >
                                  Maks {Math.round(rt.slopeSummary.maxSlopeAngleDeg)}°
                                </span>
                              )}
                            {rt.slopeSummary?.hasDangerSlope && (
                              <span
                                data-testid={`sidebar-route-danger-warning-${rt.id}`}
                                className="px-1 py-0.2 rounded bg-red-500/20 border border-red-500/50 text-red-300 font-bold text-[9px]"
                              >
                                ⚠️ &gt;35°
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {onToggleRouteVisibility && (
                            <button
                              onClick={() => onToggleRouteVisibility(rt.id)}
                              title={rt.visible ? 'Sembunyikan Rute' : 'Tampilkan Rute'}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
                            >
                              {rt.visible ? (
                                <Eye className="w-3 h-3" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-slate-500" />
                              )}
                            </button>
                          )}
                          {midPt && onJumpToUtm && (
                            <button
                              onClick={() => onJumpToUtm(midPt.easting, midPt.northing)}
                              title="Lihat jalur di peta"
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                            >
                              Lihat
                            </button>
                          )}
                          {onOpenFeatureManagerTab && (
                            <button
                              onClick={() => onOpenFeatureManagerTab('routes')}
                              title="Edit Line/Track/Route"
                              className="px-1.5 py-0.5 rounded bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-300 text-[10px] font-bold border border-cyan-500/40"
                            >
                              Edit
                            </button>
                          )}
                          {onDeleteRoute && (
                            <button
                              onClick={() => onDeleteRoute(rt.id)}
                              title="Hapus Line/Track/Route"
                              className="p-1 rounded bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* KATEGORI 3: AREA (POLIGON) */}
            {(sidebarTableFilter === 'all' || sidebarTableFilter === 'area') && (
              <div className="space-y-1 pt-1">
                <div className="px-1.5 py-0.5 bg-slate-900/90 border border-slate-800 rounded text-[9.5px] font-bold uppercase tracking-wider text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Pentagon className="w-3 h-3 text-emerald-400" />
                    <span>Area (Poligon)</span>
                  </span>
                  <span className="font-mono text-slate-400">{areas.length}</span>
                </div>
                {areas.length === 0 ? (
                  <div className="text-[10px] text-slate-500 italic px-2 py-1">
                    Belum ada Area (Poligon)
                  </div>
                ) : (
                  areas.map((ar) => (
                    <div
                      key={ar.id}
                      className="p-1.5 rounded bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
                    >
                      <div className="overflow-hidden mr-1">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: ar.color || '#10b981' }}
                          />
                          <span className="font-medium text-slate-200 truncate">{ar.name}</span>
                          <span className="text-[8.5px] px-1 py-0.2 rounded font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                            AREA
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-emerald-300">
                          {ar.areaHectares.toFixed(2)} Ha • Kel: {Math.round(ar.perimeterMeters)} m
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {onToggleAreaVisibility && (
                          <button
                            onClick={() => onToggleAreaVisibility(ar.id)}
                            title={ar.visible ? 'Sembunyikan Area' : 'Tampilkan Area'}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300"
                          >
                            {ar.visible ? (
                              <Eye className="w-3 h-3" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-slate-500" />
                            )}
                          </button>
                        )}
                        {onJumpToUtm && (
                          <button
                            onClick={() => onJumpToUtm(ar.centroidUtm[0], ar.centroidUtm[1])}
                            title="Lihat Area di peta"
                            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                          >
                            Lihat
                          </button>
                        )}
                        {onOpenFeatureManagerTab && (
                          <button
                            onClick={() => onOpenFeatureManagerTab('areas')}
                            title="Edit Area (Poligon)"
                            className="px-1.5 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 text-[10px] font-bold border border-emerald-500/40"
                          >
                            Edit
                          </button>
                        )}
                        {onDeleteArea && (
                          <button
                            onClick={() => onDeleteArea(ar.id)}
                            title="Hapus Area (Poligon)"
                            className="p-1 rounded bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Educational Tip */}
        <div className="p-2.5 bg-blue-950/20 border border-blue-900/40 rounded-lg flex items-start gap-2 text-xs text-blue-200/90">
          <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <b>Dua Fungsi Protractor.png:</b><br />
            <b>1. Ukur Sudut:</b> Letakkan titik pusat di lokasi Anda, arahkan garis ke target untuk membaca sudut Azimuth (0-360°) dan Mils (0-6400).<br />
            <b>2. Koordinat UTM:</b> Gunakan sudut siku roamer 1:25.000 dengan prinsip "Read Right and Up" untuk mencari koordinat 8-angka.
          </p>
        </div>
      </div>
    </aside>
  );
};
