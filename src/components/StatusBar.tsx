import React from 'react';
import { Compass, Crosshair, Map, Globe, Printer, MapPin } from 'lucide-react';
import { formatDMS, getDatumInfo, calculateGridConvergence } from '../utils/geo';
import { useSettings, formatCoordinates } from '../services/settingsService';
import { GeodeticDatum } from '../types/map';
import type { PrintPaperSize } from '../utils/printLayoutSpec';

interface StatusBarProps {
  cursorUtm: [number, number] | null;
  cursorLatLon: { lat: number; lon: number } | null;
  crosshairLatLon?: { lat: number; lon: number } | null;
  zoomScale: number;
  activeTool: string;
  currentDatum: GeodeticDatum;
  onToggleDatum: () => void;
  onOpenCoordinateInspector: () => void;
  onOpenCropPrintModal?: () => void;
  onOpenGeoreferencer?: () => void;
  romerVisible?: boolean;
  onToggleRomer?: () => void;
  isPrintModeActive?: boolean;
  printPaperSize?: PrintPaperSize;
  onTogglePrintMode?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  cursorUtm,
  cursorLatLon,
  crosshairLatLon,
  zoomScale,
  activeTool,
  currentDatum,
  onToggleDatum,
  onOpenCoordinateInspector,
  onOpenCropPrintModal,
  onOpenGeoreferencer,
  romerVisible = false,
  onToggleRomer,
  isPrintModeActive = false,
  printPaperSize = 'A4',
  onTogglePrintMode,
}) => {
  const { settings } = useSettings();
  const coordFormat = settings.coordFormat;

  const effectiveLatLon = cursorLatLon || crosshairLatLon || null;

  const easting = cursorUtm ? Math.round(cursorUtm[0]) : null;
  const northing = cursorUtm ? Math.round(cursorUtm[1]) : null;

  const gridSquare =
    easting && northing
      ? `${Math.floor(easting / 1000)} / ${Math.floor(northing / 1000)}`
      : '-';

  const datumInfo = getDatumInfo(currentDatum);
  const liveConvergence = effectiveLatLon
    ? calculateGridConvergence(effectiveLatLon.lat, effectiveLatLon.lon)
    : null;

  const primaryFormatLabel =
    coordFormat === 'dd'
      ? 'DD:'
      : coordFormat === 'dms'
      ? 'DMS:'
      : coordFormat === 'ddm'
      ? 'DDM:'
      : coordFormat === 'mgrs'
      ? 'MGRS:'
      : 'UTM:';

  const primaryCoordText = (() => {
    if (cursorLatLon && Number.isFinite(cursorLatLon.lat) && Number.isFinite(cursorLatLon.lon)) {
      return formatCoordinates(cursorLatLon.lat, cursorLatLon.lon, coordFormat);
    }
    if (
      crosshairLatLon &&
      Number.isFinite(crosshairLatLon.lat) &&
      Number.isFinite(crosshairLatLon.lon)
    ) {
      return formatCoordinates(crosshairLatLon.lat, crosshairLatLon.lon, coordFormat);
    }
    if (coordFormat === 'utm' && easting !== null && northing !== null) {
      return `${easting.toLocaleString()} mE, ${northing.toLocaleString()} mN`;
    }
    return '-';
  })();

  return (
    <footer
      data-testid="bottom-telemetry-bar"
      data-coord-format={coordFormat}
      style={{ position: 'relative', zIndex: 1000 }}
      className="relative hidden md:flex h-8 w-full max-w-full overflow-x-hidden bg-white border-t border-slate-200 px-2 sm:px-3.5 items-center justify-between text-[11px] font-mono text-slate-600 select-none shrink-0 z-[1000] gap-1.5 sm:gap-2 shadow-2xs"
    >
      {/* Left side: Live Cursor Coordinates synced with Settings coordFormat (DD / DMS / DDM / MGRS / UTM) */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 overflow-x-auto no-scrollbar">
        {/* Coordinate Mode Toggle / Inspector */}
        <button
          onClick={onOpenCoordinateInspector}
          title="Klik untuk membuka Inspektur & Konverter Koordinat (DMS, UTM & Konvergensi Grid)"
          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 transition-colors shrink-0"
        >
          <Crosshair className="w-3 h-3 text-amber-600" />
          <span className="text-[10px] text-amber-800 font-bold hidden xs:inline">KOORDINAT</span>
        </button>

        {/* Primary Live Coordinate Reading synced to Settings coordFormat */}
        <div
          data-testid="statusbar-primary-coord"
          data-format={coordFormat}
          onClick={onOpenCoordinateInspector}
          className="flex items-center gap-1 text-slate-700 cursor-pointer hover:text-slate-950 shrink-0"
          title={`Format Koordinat Aktif (${coordFormat.toUpperCase()}). Klik untuk konverter koordinat.`}
        >
          <span className="text-slate-400 font-semibold">{primaryFormatLabel}</span>
          <span
            className={`font-bold ${
              coordFormat === 'dd'
                ? 'text-violet-700'
                : coordFormat === 'dms' || coordFormat === 'ddm'
                ? 'text-amber-700'
                : coordFormat === 'mgrs'
                ? 'text-emerald-700'
                : 'text-sky-700'
            }`}
          >
            {primaryCoordText}
          </span>
        </div>

        {/* 1km Grid Karvak Square */}
        {coordFormat === 'utm' && (
          <div className="hidden sm:flex items-center gap-1 text-slate-700 shrink-0">
            <span className="text-slate-400 font-semibold">Karvak:</span>
            <span className="text-emerald-700 font-bold">{gridSquare}</span>
          </div>
        )}

        {/* Secondary DMS reference when primary is UTM on wide desktop */}
        {coordFormat === 'utm' && (
          <div
            onClick={onOpenCoordinateInspector}
            className="hidden lg:flex items-center gap-1 text-slate-700 cursor-pointer hover:text-slate-950 shrink-0"
            title="Koordinat Geografis Derajat Menit Detik (DMS)"
          >
            <span className="text-slate-400 font-semibold">DMS:</span>
            {cursorLatLon ? (
              <span className="text-amber-700 font-bold">
                {formatDMS(cursorLatLon.lat, true)} {formatDMS(cursorLatLon.lon, false)}
              </span>
            ) : (
              <span>-</span>
            )}
          </div>
        )}

        {/* Live Automatic Grid Convergence (γ) */}
        <div
          onClick={onOpenCoordinateInspector}
          className="hidden xl:flex items-center gap-1 text-slate-700 cursor-pointer hover:text-slate-950 shrink-0"
          title={liveConvergence ? liveConvergence.explanation : 'Konvergensi Grid (γ) Otomatis'}
        >
          <span className="text-slate-400 font-semibold">γ (Grid Conv):</span>
          <span className="text-emerald-700 font-bold">
            {liveConvergence ? liveConvergence.convergenceCompactDms : "-0° 12' 37\" B"}
          </span>
        </div>
      </div>

      {/* Right side: Protractor.png Toggle, Datum Toggle (WGS84 / DGN95), Scale, Print A4, Zoom */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Quick Protractor.png Toggle Button */}
        {onToggleRomer && (
          <button
            onClick={onToggleRomer}
            title={
              romerVisible
                ? 'Sembunyikan protractor.png dari peta (Kembali ke tampilan default)'
                : 'Munculkan protractor.png di atas peta untuk belajar protractor sudut atau koordinat'
            }
            className={`hidden sm:flex px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono items-center gap-1 transition-all border ${
              romerVisible
                ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
            }`}
          >
            <Compass className={`w-3 h-3 ${romerVisible ? 'text-white' : 'text-amber-500'}`} />
            <span>PROTRACTOR.PNG: {romerVisible ? 'ON' : 'OFF'}</span>
          </button>
        )}

        {/* Datum Selector Button (WGS 84 / DGN 95) */}
        <button
          onClick={onToggleDatum}
          title={`Datum Aktif: ${datumInfo.name} (${datumInfo.fullName}). Klik untuk mengganti datum antara WGS 84 dan DGN 95.`}
          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono flex items-center gap-1 transition-all border ${
            currentDatum === 'DGN95'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
          }`}
        >
          <Globe className="w-3 h-3" />
          <span>DATUM: {currentDatum}</span>
        </button>

        {/* Quick Print Peta button */}
        {(onTogglePrintMode || onOpenCropPrintModal) && (
          <button
            type="button"
            data-testid="status-bar-print-mode-btn"
            onClick={onTogglePrintMode || onOpenCropPrintModal}
            title="Aktifkan / Nonaktifkan Kotak Area Cetak Peta Kertas A4 / A3 di Layar Utama"
            className={`hidden lg:flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all border ${
              isPrintModeActive
                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
            }`}
          >
            <Printer className={`w-3 h-3 ${isPrintModeActive ? 'text-white' : 'text-amber-600'}`} />
            <span>Cetak Peta ({printPaperSize})</span>
            {isPrintModeActive && (
              <span className="text-[8px] bg-white text-amber-900 font-extrabold px-1 rounded">
                AKTIF
              </span>
            )}
          </button>
        )}

        {/* Quick Georeference button */}
        {onOpenGeoreferencer && (
          <button
            onClick={onOpenGeoreferencer}
            title="Georeferensi Peta Raster Non-Geografis"
            className="hidden xl:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 text-[10px] font-bold transition-colors"
          >
            <MapPin className="w-3 h-3 text-violet-600" />
            <span>Georeference</span>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-1 text-slate-600 font-semibold">
          <Map className="w-3 h-3 text-blue-600" />
          <span>1:25.000</span>
        </div>

        <div className="h-3 w-px bg-slate-200" />

        <div className="text-slate-600 font-semibold">
          Zoom: <span className="text-blue-600 font-bold">{Math.round(zoomScale * 100)}%</span>
        </div>
      </div>
    </footer>
  );
};
