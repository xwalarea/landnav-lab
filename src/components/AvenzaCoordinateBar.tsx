import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Copy, Check, ChevronUp, ChevronDown, Crosshair } from 'lucide-react';
import {
  useSettings,
  formatCoordinates,
  buildAvenzaCoordinateSelectorOptions,
  CoordinateDisplayFormat,
} from '../services/settingsService';

export const LIVE_CROSSHAIR_MOVE_EVENT = 'landnav:live-crosshair-move';

export function emitLiveCrosshairCoordinateMove(lat: number, lng: number): void {
  if (typeof window === 'undefined' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<{ lat: number; lng: number }>(LIVE_CROSSHAIR_MOVE_EVENT, {
      detail: { lat, lng },
    })
  );
}

export interface AvenzaCoordinateBarProps {
  crosshairLat: number;
  crosshairLng: number;
  hasActiveElevationProfile?: boolean;
  isElevationSheetExpanded?: boolean;
}

const AvenzaCoordinateBarComponent: React.FC<AvenzaCoordinateBarProps> = ({
  crosshairLat,
  crosshairLng,
  hasActiveElevationProfile = false,
  isElevationSheetExpanded = false,
}) => {
  const { settings, updateSettings, t } = useSettings();
  const coordFormat = settings.coordFormat;
  const isId = settings.language === 'id';

  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [copiedToastVisible, setCopiedToastVisible] = useState(false);
  const containerRef = useRef<HTMLElement>(null);
  const barButtonRef = useRef<HTMLButtonElement>(null);
  const readoutSpanRef = useRef<HTMLSpanElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const safeLat = Number.isFinite(crosshairLat) ? crosshairLat : 0;
  const safeLng = Number.isFinite(crosshairLng) ? crosshairLng : 0;
  const liveCoordsRef = useRef<{ lat: number; lng: number }>({ lat: safeLat, lng: safeLng });
  liveCoordsRef.current = { lat: safeLat, lng: safeLng };

  const activeCoordinateText = useMemo(
    () => formatCoordinates(safeLat, safeLng, coordFormat),
    [safeLat, safeLng, coordFormat]
  );

  const formatOptions = useMemo(
    () => buildAvenzaCoordinateSelectorOptions(safeLat, safeLng),
    [safeLat, safeLng]
  );

  // Imperatively update readout DOM textContent during rapid map `move` frames without triggering React re-renders
  useEffect(() => {
    const handleLiveMove = (ev: Event) => {
      const detail = (ev as CustomEvent<{ lat: number; lng: number }>).detail;
      if (!detail || !Number.isFinite(detail.lat) || !Number.isFinite(detail.lng)) return;
      liveCoordsRef.current = { lat: detail.lat, lng: detail.lng };
      if (readoutSpanRef.current) {
        readoutSpanRef.current.textContent = formatCoordinates(
          detail.lat,
          detail.lng,
          coordFormat
        );
      }
      if (barButtonRef.current) {
        barButtonRef.current.setAttribute('data-crosshair-lat', detail.lat.toFixed(6));
        barButtonRef.current.setAttribute('data-crosshair-lng', detail.lng.toFixed(6));
      }
    };
    window.addEventListener(LIVE_CROSSHAIR_MOVE_EVENT, handleLiveMove);
    return () => {
      window.removeEventListener(LIVE_CROSSHAIR_MOVE_EVENT, handleLiveMove);
    };
  }, [coordFormat]);

  // Close pop-up when tapping outside
  useEffect(() => {
    if (!isPopupOpen) return;
    const handlePointerDownOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsPopupOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDownOutside, true);
    document.addEventListener('touchstart', handlePointerDownOutside, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside, true);
      document.removeEventListener('touchstart', handlePointerDownOutside, true);
    };
  }, [isPopupOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCopyCoordinates = useCallback(async () => {
    const currentText = formatCoordinates(
      liveCoordsRef.current.lat,
      liveCoordsRef.current.lng,
      coordFormat
    );
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentText);
      } else if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = currentText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      // Fallback safely if clipboard permission is restricted in iframe/WebView
    }
    setCopiedToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCopiedToastVisible(false);
    }, 1800);
  }, [coordFormat]);

  const handleSelectFormat = useCallback(
    (nextFormat: CoordinateDisplayFormat) => {
      updateSettings({ coordFormat: nextFormat });
      setIsPopupOpen(false);
    },
    [updateSettings]
  );

  return (
    <footer
      ref={containerRef}
      data-testid="avenza-coord-bar-wrapper"
      data-interactive-ui="true"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="relative flex-shrink-0 w-full z-40 bg-neutral-900 border-t border-white/10 px-3 py-2 pb-safe select-none"
    >
      {/* Brief "Tersalin" / "Copied" Floating Toast anchored above docked footer */}
      {copiedToastVisible && (
        <div
          data-testid="avenza-copied-toast"
          role="status"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shadow-lg border border-emerald-400/70 flex items-center gap-1.5 whitespace-nowrap animate-in fade-in duration-150"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{isId ? 'Tersalin' : 'Copied'}: {activeCoordinateText}</span>
        </div>
      )}

      {/* Avenza-Style Floating Coordinate Selector Pop-up Card anchored right above the docked footer bar */}
      {isPopupOpen && (
        <div
          data-testid="avenza-coord-selector-popup"
          role="dialog"
          aria-label={t('Coordinate Format')}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-[min(92vw,360px)] max-w-[360px] bg-neutral-900/95 text-white border border-neutral-700/90 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Top Row: Copy coordinates / Salin koordinat button */}
          <button
            type="button"
            data-testid="avenza-copy-coords-btn"
            onClick={() => void handleCopyCoordinates()}
            className="w-full px-4 py-3 bg-neutral-800/90 hover:bg-neutral-800 active:bg-neutral-700 border-b border-neutral-700/80 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Copy className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  {isId ? 'Salin koordinat' : 'Copy coordinates'}
                </div>
                <div className="text-[10.5px] font-mono text-emerald-300 truncate">
                  {activeCoordinateText}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-[10px] font-mono font-bold text-neutral-300 shrink-0">
              {copiedToastVisible ? (isId ? 'Tersalin' : 'Copied') : coordFormat.toUpperCase()}
            </span>
          </button>

          {/* Scrollable Grouped List of all 5 Global WGS84 Coordinate Formats */}
          <div
            data-testid="avenza-coord-format-list"
            role="radiogroup"
            aria-label="WGS84 Coordinate Formats"
            className="max-h-64 overflow-y-auto divide-y divide-neutral-800/90"
          >
            {formatOptions.map((item) => {
              const isSelected = coordFormat === item.format;
              return (
                <button
                  key={item.format}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`avenza-format-option-${item.format}`}
                  onClick={() => handleSelectFormat(item.format)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-950/45 hover:bg-emerald-950/60'
                      : 'hover:bg-neutral-800/70 active:bg-neutral-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      data-testid={`avenza-format-preview-${item.format}`}
                      className={`font-mono text-xs sm:text-[13px] font-bold truncate ${
                        isSelected ? 'text-emerald-300' : 'text-neutral-100'
                      }`}
                    >
                      {item.livePreview}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10.5px] text-neutral-400">
                        {item.categoryLabel}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-neutral-800 border border-neutral-700 text-[9.5px] font-mono font-bold text-neutral-300">
                        {item.shortLabel}
                      </span>
                    </div>
                  </div>

                  {/* Crisp Circular Radio Button on the Right */}
                  <div
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-emerald-400 bg-emerald-500/20'
                        : 'border-neutral-500 bg-transparent'
                    }`}
                  >
                    {isSelected && (
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Centered Live Red-Crosshair Coordinate Readout inside Docked Footer Bar */}
      <button
        ref={barButtonRef}
        type="button"
        data-testid="avenza-bottom-coord-bar"
        data-coord-format={coordFormat}
        data-crosshair-lat={safeLat.toFixed(6)}
        data-crosshair-lng={safeLng.toFixed(6)}
        aria-expanded={isPopupOpen}
        aria-haspopup="dialog"
        onClick={() => setIsPopupOpen((prev) => !prev)}
        title={
          isId
            ? 'Koordinat Crosshair Tengah (WGS84) — Ketuk untuk memilih format DD, DMS, DDM, MGRS, atau UTM'
            : 'Center Crosshair Coordinates (WGS84) — Tap to switch DD, DMS, DDM, MGRS, or UTM'
        }
        className="w-full flex items-center justify-center gap-2 text-white cursor-pointer transition-colors hover:text-emerald-100 focus:outline-none whitespace-nowrap"
      >
        <Crosshair className="w-3.5 h-3.5 text-red-400 shrink-0" />
        <span
          ref={readoutSpanRef}
          data-testid="avenza-bottom-coord-readout"
          className="font-mono text-xs font-bold tracking-tight text-white whitespace-nowrap truncate"
        >
          {activeCoordinateText}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9.5px] font-mono font-bold text-emerald-300 uppercase shrink-0">
          {coordFormat}
        </span>
        {isPopupOpen ? (
          <ChevronDown className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
        )}
      </button>
    </footer>
  );
};

export const AvenzaCoordinateBar = React.memo(AvenzaCoordinateBarComponent);

