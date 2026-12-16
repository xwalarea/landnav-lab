import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Crosshair,
  Edit3,
  Share2,
  Trash2,
  X,
  Check,
  MapPin,
  Mountain,
  Tent,
  Droplets,
  Home,
  Compass,
  FileText,
} from 'lucide-react';
import { GeodeticDatum, MapWaypoint } from '../types/map';
import {
  utmToLatLon,
  latLonToUtm,
  parseUniversalSearchInput,
} from '../utils/geo';
import {
  useSettings,
  formatCoordinates,
  CoordinateDisplayFormat,
} from '../services/settingsService';
import { WaypointPhotoGallery } from './WaypointPhotoGallery';

export interface WaypointBottomSheetDisplayInfo {
  lat: number;
  lon: number;
  coordFormat: CoordinateDisplayFormat;
  coordFormatBadge: string;
  formattedCoordinates: string;
  utmSummaryText: string;
  elevationText: string;
  hasElevation: boolean;
  categoryLabel: string;
}

export function getWaypointCategoryLabel(category: MapWaypoint['category']): string {
  switch (category) {
    case 'summit':
      return 'PUNCAK / SUMMIT';
    case 'camp':
      return 'CAMP / BIVAK';
    case 'waterfall':
      return 'SUMBER AIR';
    case 'resort':
      return 'BASECAMP / POSKO';
    case 'post':
    default:
      return 'WAYPOINT / POS';
  }
}

export function computeWaypointBottomSheetInfo(
  waypoint: MapWaypoint,
  options: {
    utmZone?: number;
    hemisphere?: 'N' | 'S';
    datum?: GeodeticDatum;
    coordFormat?: CoordinateDisplayFormat;
  } = {}
): WaypointBottomSheetDisplayInfo {
  const zone = options.utmZone || 49;
  const hemisphere = options.hemisphere || 'S';
  const datum = options.datum || 'WGS84';
  const coordFormat = options.coordFormat || 'utm';

  const ll = utmToLatLon(
    waypoint.utmEasting,
    waypoint.utmNorthing,
    zone,
    hemisphere === 'S',
    datum
  );
  const safeLat = Number.isFinite(ll.lat) ? ll.lat : 0;
  const safeLon = Number.isFinite(ll.lon) ? ll.lon : 0;

  const formattedCoordinates = formatCoordinates(safeLat, safeLon, coordFormat);
  const utmSummaryText = `${zone}${hemisphere} ${Math.round(waypoint.utmEasting)} mE · ${Math.round(
    waypoint.utmNorthing
  )} mN`;

  const hasElevation =
    typeof waypoint.elevationMeters === 'number' && Number.isFinite(waypoint.elevationMeters);
  const elevationText = hasElevation
    ? `${Math.round(waypoint.elevationMeters!).toLocaleString('id-ID')} mdpl`
    : '- mdpl';

  return {
    lat: safeLat,
    lon: safeLon,
    coordFormat,
    coordFormatBadge: coordFormat.toUpperCase(),
    formattedCoordinates,
    utmSummaryText,
    elevationText,
    hasElevation,
    categoryLabel: getWaypointCategoryLabel(waypoint.category),
  };
}

const WAYPOINT_COLOR_SWATCHES = [
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#38bdf8',
  '#a855f7',
  '#ec4899',
];

const WAYPOINT_CATEGORY_OPTIONS: {
  id: MapWaypoint['category'];
  label: string;
}[] = [
  { id: 'post', label: 'Pos / Waypoint' },
  { id: 'summit', label: 'Puncak / Summit' },
  { id: 'camp', label: 'Camp / Bivak' },
  { id: 'waterfall', label: 'Sumber Air' },
  { id: 'resort', label: 'Basecamp / Posko' },
];

interface WaypointBottomSheetProps {
  waypoint: MapWaypoint;
  utmZone: number;
  hemisphere: 'N' | 'S';
  currentDatum?: GeodeticDatum;
  onClose: () => void;
  onFocusWaypoint: (waypoint: MapWaypoint) => void;
  onUpdateWaypoint: (updated: MapWaypoint) => void;
  onDeleteWaypoint: (waypointId: string) => void;
}

export const WaypointBottomSheet: React.FC<WaypointBottomSheetProps> = ({
  waypoint,
  utmZone,
  hemisphere,
  currentDatum = 'WGS84',
  onClose,
  onFocusWaypoint,
  onUpdateWaypoint,
  onDeleteWaypoint,
}) => {
  // CRITICAL: Declare all React hooks unconditionally at the top of the component
  const { settings } = useSettings();
  const coordFormat = settings.coordFormat;

  const info = useMemo(
    () =>
      computeWaypointBottomSheetInfo(waypoint, {
        utmZone,
        hemisphere,
        datum: currentDatum,
        coordFormat,
      }),
    [waypoint, utmZone, hemisphere, currentDatum, coordFormat]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(waypoint.name);
  const [draftCategory, setDraftCategory] = useState<MapWaypoint['category']>(
    waypoint.category || 'post'
  );
  const [draftColor, setDraftColor] = useState(
    waypoint.color || (waypoint.isCustom ? '#f59e0b' : '#10b981')
  );
  const [draftCoordInput, setDraftCoordInput] = useState(info.formattedCoordinates);
  const [draftElevInput, setDraftElevInput] = useState(
    typeof waypoint.elevationMeters === 'number' && Number.isFinite(waypoint.elevationMeters)
      ? String(Math.round(waypoint.elevationMeters))
      : ''
  );
  const [draftNotes, setDraftNotes] = useState(waypoint.description || '');
  const [coordError, setCoordError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [copyShareFeedback, setCopyShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraftName(waypoint.name);
    setDraftCategory(waypoint.category || 'post');
    setDraftColor(waypoint.color || (waypoint.isCustom ? '#f59e0b' : '#10b981'));
    setDraftCoordInput(info.formattedCoordinates);
    setDraftElevInput(
      typeof waypoint.elevationMeters === 'number' && Number.isFinite(waypoint.elevationMeters)
        ? String(Math.round(waypoint.elevationMeters))
        : ''
    );
    setDraftNotes(waypoint.description || '');
    setCoordError(null);
    setIsConfirmingDelete(false);
  }, [
    waypoint.id,
    waypoint.name,
    waypoint.category,
    waypoint.color,
    waypoint.isCustom,
    waypoint.elevationMeters,
    waypoint.description,
    info.formattedCoordinates,
  ]);

  const handleCopyOrShare = useCallback(async () => {
    const lines = [
      `${waypoint.name} (${info.categoryLabel})`,
      `Koordinat (${info.coordFormatBadge}): ${info.formattedCoordinates}`,
      `UTM: ${info.utmSummaryText}`,
    ];
    if (info.hasElevation) {
      lines.push(`Elevasi: ${info.elevationText}`);
    }
    if (waypoint.description && waypoint.description.trim()) {
      lines.push(`Catatan: ${waypoint.description.trim()}`);
    }
    const shareText = lines.join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(info.formattedCoordinates);
      }
    } catch {
      // Ignore clipboard permission errors
    }

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: waypoint.name,
          text: shareText,
          dialogTitle: 'Bagikan Koordinat Waypoint',
        });
        setCopyShareFeedback('Dibagikan!');
        window.setTimeout(() => setCopyShareFeedback(null), 2000);
        return;
      } catch {
        // User cancelled share sheet or share unavailable; fallback to copied feedback
      }
    }

    setCopyShareFeedback('Tersalin!');
    window.setTimeout(() => setCopyShareFeedback(null), 2000);
  }, [waypoint, info]);

  const handleSaveEdit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setCoordError(null);

      let nextEasting = waypoint.utmEasting;
      let nextNorthing = waypoint.utmNorthing;

      const trimmedCoord = draftCoordInput.trim();
      if (trimmedCoord && trimmedCoord !== info.formattedCoordinates) {
        const parsed = parseUniversalSearchInput(
          trimmedCoord,
          utmZone,
          hemisphere,
          currentDatum
        );
        if (
          !parsed.coordinate ||
          !Number.isFinite(parsed.coordinate.lat) ||
          !Number.isFinite(parsed.coordinate.lon)
        ) {
          setCoordError(
            'Format koordinat tidak valid (Gunakan DD, DMS, DDM, UTM, atau MGRS).'
          );
          return;
        }
        const [eUtm, nUtm] = latLonToUtm(
          parsed.coordinate.lat,
          parsed.coordinate.lon,
          utmZone,
          hemisphere === 'S',
          currentDatum
        );
        if (Number.isFinite(eUtm) && Number.isFinite(nUtm)) {
          nextEasting = Math.round(eUtm);
          nextNorthing = Math.round(nUtm);
        }
      }

      const parsedElev =
        draftElevInput.trim() === '' ? null : Number(draftElevInput.trim().replace(',', '.'));
      const nextElev =
        parsedElev !== null && Number.isFinite(parsedElev) ? Math.round(parsedElev) : null;

      onUpdateWaypoint({
        ...waypoint,
        name: draftName.trim() || waypoint.name,
        category: draftCategory,
        color: draftColor,
        utmEasting: nextEasting,
        utmNorthing: nextNorthing,
        elevationMeters: nextElev,
        description: draftNotes.trim(),
      });
      setIsEditing(false);
    },
    [
      waypoint,
      draftCoordInput,
      info.formattedCoordinates,
      utmZone,
      hemisphere,
      currentDatum,
      draftElevInput,
      draftName,
      draftCategory,
      draftColor,
      draftNotes,
      onUpdateWaypoint,
    ]
  );

  const renderCategoryIcon = () => {
    switch (waypoint.category) {
      case 'summit':
        return <Mountain className="w-4 h-4" />;
      case 'camp':
        return <Tent className="w-4 h-4" />;
      case 'waterfall':
        return <Droplets className="w-4 h-4" />;
      case 'resort':
        return <Home className="w-4 h-4" />;
      case 'post':
      default:
        return <MapPin className="w-4 h-4" />;
    }
  };

  const pinColor = waypoint.color || (waypoint.isCustom ? '#f59e0b' : '#10b981');

  return (
    <div
      data-testid="gaia-waypoint-bottom-sheet"
      data-waypoint-id={waypoint.id}
      data-interactive-ui="true"
      style={{ zIndex: 1050 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="absolute bottom-0 left-0 right-0 z-[1050] w-full max-h-[75vh] overflow-y-auto pointer-events-auto bg-neutral-900 border-t border-neutral-700 shadow-2xl text-white select-none"
    >
      {/* 1. HEADER: Waypoint Name, Icon/Category Badge, and Close (×) Button */}
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-neutral-800">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            style={{
              backgroundColor: `${pinColor}26`,
              borderColor: pinColor,
              color: pinColor,
            }}
            className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
          >
            {renderCategoryIcon()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                data-testid="waypoint-bottom-sheet-title"
                className="text-sm font-bold text-white truncate"
              >
                {waypoint.name}
              </span>
              <span
                data-testid="waypoint-bottom-sheet-badge"
                className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0 bg-amber-500/20 text-amber-300 border border-amber-500/40"
              >
                {info.categoryLabel}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="waypoint-bottom-sheet-close-btn"
          aria-label="Tutup Detail Waypoint"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Inline Edit Form (when Edit is tapped) */}
      {isEditing && (
        <form
          data-testid="waypoint-bottom-sheet-edit-form"
          onSubmit={handleSaveEdit}
          className="px-3 py-2.5 bg-neutral-950 border-b border-neutral-800 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Nama Waypoint
              </label>
              <input
                type="text"
                data-testid="waypoint-bottom-sheet-edit-name-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Nama Waypoint"
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Kategori Simbol
              </label>
              <select
                data-testid="waypoint-bottom-sheet-edit-category-select"
                value={draftCategory}
                onChange={(e) =>
                  setDraftCategory(e.target.value as MapWaypoint['category'])
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
              >
                {WAYPOINT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Warna Pin
              </label>
              <div className="flex items-center gap-1.5 pt-1">
                {WAYPOINT_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    data-testid={`waypoint-bottom-sheet-color-${hex}`}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Koordinat (DD / DMS / DDM / UTM / MGRS)
              </label>
              <input
                type="text"
                data-testid="waypoint-bottom-sheet-edit-coord-input"
                value={draftCoordInput}
                onChange={(e) => {
                  setDraftCoordInput(e.target.value);
                  if (coordError) setCoordError(null);
                }}
                placeholder="Contoh: 49M 672000 9145000 atau -7.731, 112.560"
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs font-mono text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
                Elevasi (mdpl)
              </label>
              <input
                type="number"
                data-testid="waypoint-bottom-sheet-edit-elev-input"
                value={draftElevInput}
                onChange={(e) => setDraftElevInput(e.target.value)}
                placeholder="Contoh: 1850"
                className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs font-mono text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-0.5">
              Catatan / Deskripsi
            </label>
            <input
              type="text"
              data-testid="waypoint-bottom-sheet-edit-notes-input"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Tambahkan catatan lapangan..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          {coordError && (
            <div
              data-testid="waypoint-bottom-sheet-edit-error"
              className="text-[11px] text-rose-400 font-semibold"
            >
              {coordError}
            </div>
          )}

          <WaypointPhotoGallery
            waypointId={waypoint.id}
            waypointLabel={draftName.trim() || waypoint.name}
            compact
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              data-testid="waypoint-bottom-sheet-edit-cancel-btn"
              onClick={() => {
                setCoordError(null);
                setIsEditing(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              data-testid="waypoint-bottom-sheet-edit-save-btn"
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
          data-testid="waypoint-bottom-sheet-delete-confirm-bar"
          className="px-3 py-2 bg-rose-950 border-b border-rose-800 flex items-center justify-between gap-2"
        >
          <span className="text-xs font-semibold text-rose-200 truncate">
            Hapus waypoint &ldquo;{waypoint.name}&rdquo; dari peta?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="waypoint-bottom-sheet-cancel-delete-btn"
              onClick={() => setIsConfirmingDelete(false)}
              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              data-testid="waypoint-bottom-sheet-confirm-delete-btn"
              onClick={() => onDeleteWaypoint(waypoint.id)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      )}

      {/* 2. INFO BLOCK: Coordinates (Active System: DD/DMS/DDM/UTM/MGRS), Elevation (mdpl), and Notes/Description */}
      <div
        data-testid="waypoint-bottom-sheet-info-block"
        className="px-3 py-2 bg-neutral-950 border-b border-neutral-800 space-y-1.5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="sm:col-span-2 flex items-center justify-between sm:justify-start gap-2 bg-neutral-900/90 border border-neutral-800 rounded-lg px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span
                data-testid="waypoint-bottom-sheet-coord-format-badge"
                className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[9.5px] font-mono font-bold uppercase shrink-0"
              >
                {info.coordFormatBadge}
              </span>
              <span
                data-testid="waypoint-bottom-sheet-coordinates"
                className="text-xs sm:text-sm font-mono font-bold text-white tabular-nums truncate"
              >
                {info.formattedCoordinates}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-center gap-1.5 bg-neutral-900/90 border border-neutral-800 rounded-lg px-2.5 py-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1">
              <Mountain className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Elevasi</span>
            </span>
            <span
              data-testid="waypoint-bottom-sheet-elevation"
              className="text-xs sm:text-sm font-mono font-bold text-amber-300 tabular-nums"
            >
              {info.elevationText}
            </span>
          </div>
        </div>

        {/* Notes / Description Row */}
        <div className="flex items-start gap-1.5 px-1 text-xs text-neutral-300">
          <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
          <p
            data-testid="waypoint-bottom-sheet-description"
            className="text-xs text-neutral-300 leading-snug break-words"
          >
            {waypoint.description && waypoint.description.trim()
              ? waypoint.description
              : 'Tidak ada catatan tambahan.'}
          </p>
        </div>

        {!isEditing && (
          <WaypointPhotoGallery
            waypointId={waypoint.id}
            waypointLabel={waypoint.name}
            compact
          />
        )}
      </div>

      {/* 3. QUICK ACTION ROW (4 BUTTONS): Fokus Peta | Edit | Salin / Bagikan | Hapus */}
      <div className="px-3 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:py-2.5 bg-neutral-900 grid grid-cols-4 gap-1.5">
        <button
          type="button"
          data-testid="waypoint-bottom-sheet-focus-btn"
          onClick={() => onFocusWaypoint(waypoint)}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-sky-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Fokus Peta</span>
        </button>

        <button
          type="button"
          data-testid="waypoint-bottom-sheet-edit-btn"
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
          data-testid="waypoint-bottom-sheet-share-btn"
          onClick={() => void handleCopyOrShare()}
          className="px-1.5 sm:px-2 py-2 min-h-[40px] rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 border border-neutral-700 text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer truncate"
        >
          {copyShareFeedback ? (
            <>
              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              <span className="truncate text-emerald-300">{copyShareFeedback}</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Salin / Bagikan</span>
            </>
          )}
        </button>

        <button
          type="button"
          data-testid="waypoint-bottom-sheet-delete-btn"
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
