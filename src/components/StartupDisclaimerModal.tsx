import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  LANDNAV_DISCLAIMER_STORAGE_KEY,
  STARTUP_DISCLAIMER_CONTENT,
  shouldShowStartupDisclaimer,
} from '../utils/geo';

export const StartupDisclaimerModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const existing = localStorage.getItem(LANDNAV_DISCLAIMER_STORAGE_KEY);
      if (shouldShowStartupDisclaimer(existing)) {
        setIsOpen(true);
      } else {
        setIsOpen(false);
      }
    } catch {
      setIsOpen(true);
    }
  }, []);

  const handleAccept = () => {
    try {
      localStorage.setItem(LANDNAV_DISCLAIMER_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage write errors in restricted privacy contexts
    }
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div
      data-testid="startup-disclaimer-backdrop"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-disclaimer-title"
    >
      <div
        data-testid="startup-disclaimer-modal"
        className="w-full max-w-xl max-h-[92vh] flex flex-col bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden text-slate-100"
      >
        {/* Top Accent Banner */}
        <div className="shrink-0 bg-gradient-to-r from-amber-500/20 via-red-500/15 to-amber-500/20 border-b border-amber-500/30 px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-center text-center">
          <h2
            id="startup-disclaimer-title"
            data-testid="startup-disclaimer-title"
            className="text-sm sm:text-lg font-extrabold tracking-wide text-amber-300"
          >
            {STARTUP_DISCLAIMER_CONTENT.title}
          </h2>
        </div>

        {/* Scrollable Body Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
          <ul
            data-testid="startup-disclaimer-list"
            className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-slate-200 list-disc pl-5 marker:text-amber-400"
          >
            {STARTUP_DISCLAIMER_CONTENT.bullets.map((item, idx) => (
              <li
                key={idx}
                data-testid={`startup-disclaimer-item-${idx}`}
                className="bg-slate-800/60 border border-slate-700/70 rounded-xl px-3 py-2.5"
              >
                <span className="font-bold text-amber-300">{item.lead}</span>{' '}
                <span className="text-slate-200">{item.body}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Pinned Bottom Footer + Prominent Wide Button */}
        <div className="shrink-0 px-4 pt-2.5 pb-4 sm:px-6 sm:pt-3 sm:pb-5 bg-slate-900/95 border-t border-slate-800 space-y-3">
          <p
            data-testid="startup-disclaimer-footer"
            className="text-[11px] sm:text-xs italic text-slate-400 text-center leading-relaxed"
          >
            {STARTUP_DISCLAIMER_CONTENT.footerText}
          </p>

          <button
            type="button"
            data-testid="startup-disclaimer-accept-btn"
            onClick={handleAccept}
            className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 active:scale-[0.99] text-slate-950 font-extrabold text-sm sm:text-base tracking-wide shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
            <span>{STARTUP_DISCLAIMER_CONTENT.buttonText}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
