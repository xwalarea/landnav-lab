import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Crown, Key, ShieldCheck, X, AlertTriangle, Sparkles } from 'lucide-react';
import {
  isProActiveSync,
  setProActiveStorage,
  setDevAccessStorage,
  isDevAccessEnabledSync,
  activateOfflineLicense,
  deactivateToFreeMode,
  useLicenseStatus,
} from '../services/licenseService';

export {
  isProActiveSync,
  setProActiveStorage,
  setDevAccessStorage,
  isDevAccessEnabledSync,
  activateOfflineLicense,
  deactivateToFreeMode,
  useLicenseStatus,
};

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({ isOpen, onClose, onToast }) => {
  const { isProActive: isPro, isDevAccessEnabled: isDevEnabled } = useLicenseStatus();
  const [licenseInput, setLicenseInput] = useState<string>('');
  const [devTapCount, setDevTapCount] = useState<number>(0);
  const [isDevButtonRevealed, setIsDevButtonRevealed] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setDevTapCount(0);
    setIsDevButtonRevealed(isDevAccessEnabledSync());
  }, [isOpen]);

  const handleActivateLicense = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateOfflineLicense(licenseInput);
    if (!res.ok) {
      onToast(res.message);
      return;
    }
    setLicenseInput('');
    onToast(`✓ ${res.message}`);
  };

  const handleSetFreeMode = () => {
    deactivateToFreeMode();
    setIsDevButtonRevealed(false);
    setDevTapCount(0);
    onToast('✓ Beralih ke Mode FREE (Lisensi Dinonaktifkan).');
  };

  const handleActivateDevAccess = () => {
    setDevAccessStorage(true);
    setIsDevButtonRevealed(true);
    onToast('✓ Akses Pengembang (PRO) Diaktifkan!');
  };

  const handleVersionTextTap = () => {
    const nextCount = devTapCount + 1;
    setDevTapCount(nextCount);
    if (nextCount >= 5) {
      setIsDevButtonRevealed(true);
      setDevTapCount(0);
      onToast('Mode akses pengembang terbuka. Ketuk tombol "Aktifkan Akses Pengembang (PRO)".');
    } else if (nextCount >= 3) {
      onToast(`Ketuk ${5 - nextCount} kali lagi untuk menampilkan akses pengembang.`);
    }
  };

  if (!isOpen) return null;

  const modalContent = (
    <div
      data-testid="license-modal-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[1600] bg-black/60 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        data-testid="license-modal-card"
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4 text-white"
      >
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                isPro
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                  : 'bg-neutral-800 border-neutral-700 text-neutral-300'
              }`}
            >
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Lisensi Aplikasi LANDNAV LAB</h3>
              <p className="text-[11px] text-neutral-400">Pusat Manajemen Lisensi FREE &amp; PRO</p>
            </div>
          </div>
          <button
            type="button"
            data-testid="license-modal-close-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current Status Card */}
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between ${
            isPro
              ? 'bg-amber-950/40 border-amber-600/40 text-amber-200'
              : 'bg-neutral-800/80 border-neutral-700 text-neutral-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isPro ? (
              <Crown className="w-5 h-5 text-amber-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                Status Saat Ini:{' '}
                <span className={isPro ? 'text-amber-400' : 'text-emerald-400'}>
                  {isPro ? 'PRO' : 'FREE'}
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                {isPro
                  ? 'Semua fitur raster georeferensi tanpa batas & dokumentasi foto waypoint penuh aktif.'
                  : 'Cetak GeoPDF A4 hingga 300 DPI & peta offline aktif • Maks. 1 foto/waypoint & 3 raster georeferensi.'}
              </p>
            </div>
          </div>
        </div>

        {/* Activate / Switch Form */}
        <form onSubmit={handleActivateLicense} className="space-y-3">
          <div>
            <label className="block text-[11px] text-neutral-400 mb-1">
              Kode Lisensi Offline (PRO)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                data-testid="license-code-input"
                value={licenseInput}
                onChange={(e) => setLicenseInput(e.target.value)}
                placeholder="Tempel kode lisensi offline..."
                className="flex-1 px-3 py-2 rounded-xl bg-neutral-800 border border-neutral-700 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                data-testid="activate-license-btn"
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Aktifkan Lisensi</span>
              </button>
            </div>
          </div>
        </form>

        {/* Mode Switchers & Hidden-Until-Tapped Dev Access */}
        <div className="pt-2 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="set-free-mode-btn"
            onClick={handleSetFreeMode}
            className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Mode FREE (Nonaktifkan)</span>
          </button>

          {(isDevButtonRevealed || isDevEnabled) && (
            <button
              type="button"
              data-testid="toggle-dev-access-btn"
              onClick={handleActivateDevAccess}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ml-auto ${
                isDevEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-sky-700 hover:bg-sky-600 text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isDevEnabled
                  ? '✓ Akses Pengembang (PRO) Aktif'
                  : 'Aktifkan Akses Pengembang (PRO)'}
              </span>
            </button>
          )}
        </div>

        {/* Version/Status Footer (Tap 5 times to reveal dev access button) */}
        <div className="pt-1 text-center">
          <button
            type="button"
            data-testid="license-version-tap-target"
            onClick={handleVersionTextTap}
            className="text-[10px] font-mono text-neutral-500 hover:text-neutral-300 cursor-pointer select-none"
            title="Ketuk berulang untuk akses pengembang lokal"
          >
            Status: {isPro ? 'PRO' : 'FREE'} • LANDNAV LAB v2.4.0
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLicenseModal: () => void;
  title?: string;
  message?: string;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  onOpenLicenseModal,
  title = 'Fitur PRO LANDNAV LAB',
  message = 'Mode FREE dibatasi maksimal 1 foto dokumentasi per Waypoint dan 3 peta raster georeferensi. Aktifkan lisensi PRO untuk membuka batas ini.',
}) => {
  if (!isOpen) return null;

  const dialog = (
    <div
      data-testid="pro-upgrade-modal-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[1650] bg-black/65 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="pro-upgrade-modal-card"
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border border-amber-600/50 rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4 text-white"
      >
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-300">{title}</h3>
              <p className="text-[11px] text-neutral-400">Peringatan Batas Lisensi FREE</p>
            </div>
          </div>
          <button
            type="button"
            data-testid="pro-upgrade-modal-close-btn"
            aria-label="Tutup"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-neutral-800/80 border border-neutral-700 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-neutral-200 leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
          <button
            type="button"
            data-testid="pro-upgrade-modal-dismiss-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            data-testid="pro-upgrade-modal-open-license-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onOpenLicenseModal();
            }}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Buka Lisensi</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(dialog, document.body);
  }
  return dialog;
};
