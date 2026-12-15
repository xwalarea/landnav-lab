import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Crosshair,
  Edit3,
  Share2,
  Trash2,
  X,
  Check,
  Pentagon,
  Ruler,
  Maximize2,
  Hash,
  FileText,
} from 'lucide-react';
import { TacticalArea } from '../types/map';
import { calculatePolygonAreaAndPerimeter } from '../utils/geo';

export interface AreaBottomSheetStats {
  areaPrimaryText: string;
  areaSecondaryText: string;
  perimeterText: string;
  vertexCount: number;
  vertexCountText: string;
}

/**
 * Computes formatted polygon metrics for the Gaia-Style Area Bottom Sheet:
 * - Luas Area (Ha + m² / km²)
 * - Keliling / Perimeter (m / km)
 * - Jumlah Titik Sudut (vertex count)
 */
export function computeAreaBottomSheetStats(area: TacticalArea): AreaBottomSheetStats {
  const pts = area.points || [];
  // Exclude duplicate closing vertex if last vertex equals first vertex
  let vertexCount = pts.length;
  if (
    vertexCount > 3 &&
    Math.hypot(
      pts[vertexCount - 1].easting - pts[0].easting,
      pts[vertexCount - 1].northing - pts[0].northing
    ) < 0.5
  ) {
    vertexCount -= 1;
  }

  const fallbackMetrics =
    pts.length >= 3
      ? calculatePolygonAreaAndPerimeter(pts)
      : { areaSqMeters: 0, areaHectares: 0, areaSqKm: 0, perimeterMeters: 0 };

  const sqMeters =
    typeof area.areaSqMeters === 'number' &&
    Number.isFinite(area.areaSqMeters) &&
    area.areaSqMeters > 0
      ? area.areaSqMeters
      : fallbackMetrics.areaSqMeters;

  const hectares =
    typeof area.areaHectares === 'number' &&
    Number.isFinite(area.areaHectares) &&
    area.areaHectares > 0
      ? area.areaHectares
      : sqMeters / 10000;

  const sqKm =
    typeof area.areaSqKm === 'number' &&
    Number.isFinite(area.areaSqKm) &&
    area.areaSqKm > 0
      ? area.areaSqKm
      : sqMeters / 1_000_000;

  const perimeterMeters =
    typeof area.perimeterMeters === 'number' &&
    Number.isFinite(area.perimeterMeters) &&
    area.perimeterMeters > 0
      ? area.perimeterMeters
      : fallbackMetrics.perimeterMeters;

  const areaPrimaryText =
    hectares >= 100
      ? `${hectares.toFixed(1)} Ha`
      : hectares >= 0.1
      ? `${hectares.toFixed(2)} Ha`
      : `${Math.round(sqMeters).toLocaleString('id-ID')} m²`;

  const areaSecondaryText =
    sqKm >= 1
      ? `${sqKm.toFixed(2)} km² (${Math.round(sqMeters).toLocaleString('id-ID')} m²)`
      : `${Math.round(sqMeters).toLocaleString('id-ID')} m²`;

  const perimeterText =
    perimeterMeters >= 1000
      ? `${(perimeterMeters / 1000).toFixed(2)} km (${Math.round(perimeterMeters).toLocaleString(
          'id-ID'
        )} m)`
      : `${Math.round(perimeterMeters).toLocaleString('id-ID')} m`;

  return {
    areaPrimaryText,
    areaSecondaryText,
    perimeterText,
    vertexCount,
    vertexCountText: `${vertexCount} Titik`,
  };
}

const AREA_COLOR_SWATCHES = [
  '#10b981',
  '#f59e0b',
  '#38bdf8',
  '#ef4444',
  '#a855f7',
  '#ec4899',
];

interface AreaBottomSheetProps {
  area: TacticalArea;
  onClose: () => void;
  onFocusArea: (area: TacticalArea) => void;
  onUpdateArea: (updated: TacticalArea) => void;
  onShareAreaKml: (area: TacticalArea) => void;
  onDeleteArea: (areaId: string) => void;
}

export const AreaBottomSheet: React.FC<AreaBottomSheetProps> = ({
  area,
  onClose,
  onFocusArea,
  onUpdateArea,
  onShareAreaKml,
  onDeleteArea,
}) => {
  // CRITICAL: Declare all React hooks unconditionally at the top of the component
  const stats = useMemo(() => computeAreaBottomSheetStats(area), [area]);

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(area.name);
  const [draftColor, setDraftColor] = useState(area.color || '#10b981');
  const [draftNotes, setDraftNotes] = useState(area.description || '');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  useEffect(() => {
    setDraftName(area.name);
    setDraftColor(area.color || '#10b981');
    setDraftNotes(area.description || '');
    setIsEditing(false);
    setIsConfirmingDelete(false);
  }, [area.id, area.name, area.color, area.description]);

  const handleSaveEdit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      onUpdateArea({
        ...area,
        name: draftName.trim() || area.name,
        color: draftColor,
        fillColor: draftColor,
        description: draftNotes.trim(),
      });
      setIsEditing(false);
    },
    [area, draftName, draftColor, draftNotes, onUpdateArea]
  );

  const activeColor = area.color || '#10b981';

  return (
    <div
      data-testid="gaia-area-bottom-sheet"
      data-area-id={area.id}
      data-interactive-ui="true"
      style={{ zIndex: 1050 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-0 left-0 right-0 z-[1050] w-full max-h-[75vh] overflow-y-auto pointer-events-auto bg-neutral-900 border-t border-neutral-700 shadow-2xl text-white select-none"
    >
      {/* 1. HEADER: Area Name, Badge (AREA / POLYGON), and Close (×) Button */}
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-neutral-800">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            style={{
              backgroundColor: `${activeColor}26`,
              borderColor: activeColor,
              color: activeColor,
            }}
            className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
          >
            <Pentagon className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                data-testid="area-bottom-sheet-title"
                className="text-sm font-bold text-white truncate"
              >
                {area.name}
              </span>
              <span
                data-testid="area-bottom-sheet-badge"
                className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              >
                AREA / POLYGON
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="area-bottom-sheet-close-btn"
          aria-label="Tutup Detail Area"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inline Edit Form (when Edit is tapped) */}
      {isEditing && (
        <form
          data-testid="area-bottom-sheet-edit-form"
          onSubmit={handleSaveEdit}
          className="px-3 py-2.5 bg-neutral-950 border-b border-neutral-800 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Nama Area / Poligon
              </label>
              <input
                type="text"
                data-testid="area-bottom-sheet-edit-name-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Nama Area / Poligon"
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Warna Garis &amp; Isi (Fill)
              </label>
              <div className="flex items-center gap-1.5 pt-1">
                {AREA_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    data-testid={`area-bottom-sheet-color-${hex}`}
                    onClick={() => setDraftColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      draftColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-white scale-110 ring-2 ring-sky-400'
                        : 'border-neutral-700 opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Catatan / Keterangan
              </label>
              <input
                type="text"
                data-testid="area-bottom-sheet-edit-notes-input"
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Tambahkan catatan area..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              data-testid="area-bottom-sheet-edit-cancel-btn"
              onClick={() => {
                setDraftName(area.name);
                setDraftColor(area.color || '#10b981');
                setDraftNotes(area.description || '');
                setIsEditing(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              data-testid="area-bottom-sheet-edit-save-btn"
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
          data-testid="area-bottom-sheet-delete-confirm-bar"
          className="px-3 py-2 bg-rose-950 border-b border-rose-800 flex items-center justify-between gap-2"
        >
          <span className="text-xs font-semibold text-rose-200 truncate">
            Hapus area &ldquo;{area.name}&rdquo; dari peta?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="area-bottom-sheet-cancel-delete-btn"
              onClick={() => setIsConfirmingDelete(false)}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              data-testid="area-bottom-sheet-confirm-delete-btn"
              onClick={() => onDeleteArea(area.id)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      )}

      {/* 2. KEY STATS ROW: Luas Area (Ha & m²/km²), Keliling (Perimeter), Jumlah Titik Sudut + Notes */}
      <div
        data-testid="area-bottom-sheet-stats-row"
        className="px-3 py-2 bg-neutral-950 border-b border-neutral-800 space-y-1.5"
      >
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="flex flex-col items-center justify-center bg-neutral-900/90 border border-neutral-800 rounded-lg px-2 py-1.5">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Maximize2 className="w-3 h-3 text-emerald-400" />
              <span>Luas Area</span>
            </span>
            <span
              data-testid="area-bottom-sheet-stat-area"
              className="text-xs sm:text-sm font-mono font-bold text-emerald-400 tabular-nums"
            >
              {stats.areaPrimaryText}
            </span>
            <span className="text-[10px] font-mono text-neutral-400 tabular-nums truncate max-w-full">
              {stats.areaSecondaryText}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center bg-neutral-900/90 border border-neutral-800 rounded-lg px-2 py-1.5">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Ruler className="w-3 h-3 text-sky-400" />
              <span>Keliling</span>
            </span>
            <span
              data-testid="area-bottom-sheet-stat-perimeter"
              className="text-xs sm:text-sm font-mono font-bold text-white tabular-nums truncate max-w-full"
            >
              {stats.perimeterText}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center bg-neutral-900/90 border border-neutral-800 rounded-lg px-2 py-1.5">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Hash className="w-3 h-3 text-amber-400" />
              <span>Titik Sudut</span>
            </span>
            <span
              data-testid="area-bottom-sheet-stat-vertices"
              className="text-xs sm:text-sm font-mono font-bold text-amber-300 tabular-nums"
            >
              {stats.vertexCountText}
            </span>
          </div>
        </div>

        {/* Notes / Description Row (if available or default) */}
        <div className="flex items-start gap-1.5 px-1 text-xs text-neutral-300">
          <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
          <p
            data-testid="area-bottom-sheet-description"
            className="text-xs text-neutral-300 leading-snug break-words"
          >
            {area.description && area.description.trim()
              ? area.description
              : 'Tidak ada catatan tambahan.'}
          </p>
        </div>
      </div>

      {/* 3. QUICK ACTION ROW (4 BUTTONS): Fokus Peta | Edit | Bagikan / KML | Hapus */}
      <div className="px-3 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:py-2.5 bg-neutral-900 grid grid-cols-4 gap-1.5">
        <button
          type="button"
          data-testid="area-bottom-sheet-focus-btn"
          onClick={() => onFocusArea(area)}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-sky-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Fokus Peta</span>
        </button>

        <button
          type="button"
          data-testid="area-bottom-sheet-edit-btn"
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
          data-testid="area-bottom-sheet-share-kml-btn"
          onClick={() => onShareAreaKml(area)}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Bagikan / KML</span>
        </button>

        <button
          type="button"
          data-testid="area-bottom-sheet-delete-btn"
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
    </div>
  );
};
