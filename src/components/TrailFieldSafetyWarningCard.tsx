import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export const TRAIL_FIELD_SAFETY_WARNING_TITLE = 'Peringatan Jalur Trail';
export const TRAIL_FIELD_SAFETY_WARNING_MESSAGE =
  'Sebagian rute atau jalur yang di-generate melalui fitur "Trail" berasal dari data peta lama dan di lapangan bisa saja sudah tertutup semak, longsor, atau hilang. Selalu verifikasi kondisi medan secara langsung dan siapkan navigasi cadangan.';
export const TRAIL_FIELD_SAFETY_WARNING_CLOSE_LABEL = 'Tutup';

export interface TrailFieldSafetyWarningCardProps {
  isOpen: boolean;
  onClose: () => void;
  bottomOffsetClassName?: string;
}

const TrailFieldSafetyWarningCardComponent: React.FC<TrailFieldSafetyWarningCardProps> = ({
  isOpen,
  onClose,
  bottomOffsetClassName = 'bottom-3 sm:bottom-4',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      data-testid="trail-field-safety-warning-wrapper"
      style={{ zIndex: 1080 }}
      className={`no-print absolute ${bottomOffsetClassName} left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-md z-[1080] pointer-events-none select-none transition-all duration-200`}
    >
      <div
        role="alertdialog"
        aria-modal="false"
        aria-labelledby="trail-field-safety-warning-title"
        aria-describedby="trail-field-safety-warning-message"
        data-testid="trail-field-safety-warning-card"
        data-interactive-ui="true"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        className="pointer-events-auto max-h-[min(320px,calc(100dvh-160px))] overflow-y-auto rounded-2xl bg-amber-50 dark:bg-slate-900 border-2 border-amber-500/85 dark:border-amber-400/80 shadow-2xl text-slate-900 dark:text-slate-100 animate-in fade-in slide-in-from-bottom-2 duration-200"
      >
        <div className="h-1 w-full bg-amber-500 dark:bg-amber-400 rounded-t-xl" />
        <div className="p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-xl bg-amber-500/20 dark:bg-amber-500/20 border border-amber-500/45 dark:border-amber-400/40 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300 mt-0.5"
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h3
                id="trail-field-safety-warning-title"
                data-testid="trail-field-safety-warning-title"
                className="text-[13px] sm:text-sm font-extrabold tracking-tight text-amber-950 dark:text-amber-200 leading-snug"
              >
                {TRAIL_FIELD_SAFETY_WARNING_TITLE}
              </h3>
              <p
                id="trail-field-safety-warning-message"
                data-testid="trail-field-safety-warning-message"
                className="text-[11.5px] sm:text-xs leading-relaxed text-slate-800 dark:text-slate-200"
              >
                {TRAIL_FIELD_SAFETY_WARNING_MESSAGE}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end pt-0.5">
            <button
              type="button"
              data-testid="trail-field-safety-warning-close-btn"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 border border-amber-600/35 dark:border-amber-300/40 text-slate-950 font-extrabold text-xs shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              {TRAIL_FIELD_SAFETY_WARNING_CLOSE_LABEL}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TrailFieldSafetyWarningCard = React.memo(TrailFieldSafetyWarningCardComponent);
