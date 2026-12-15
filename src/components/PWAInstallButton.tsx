import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, CheckCircle2, X, Share, PlusSquare, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, swReady, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // Hide button if already running in standalone installed PWA mode
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowInstallGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={handleInstallClick}
        title={
          isInstallable
            ? 'Instal aplikasi LANDNAV LAB ke layar utama perangkat (Offline-First PWA)'
            : 'Panduan instal aplikasi LANDNAV LAB ke layar utama (Add to Home Screen)'
        }
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-bold transition-all cursor-pointer shrink-0 bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/50 text-emerald-300 shadow-sm"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="hidden xl:inline">Install App</span>
        <span className="xl:hidden">PWA</span>
      </button>

      {showInstallGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="pwa-install-guide-modal"
            className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 whitespace-normal font-sans"
            onClick={() => setShowInstallGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700/90 p-5 shadow-2xl text-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Instal LANDNAV LAB (Offline-First PWA)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Pasang ke layar utama HP/Laptop untuk akses tanpa internet
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="pwa-install-guide-close"
                  onClick={() => setShowInstallGuide(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Tutup panduan instalasi PWA"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs text-slate-300">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {swReady
                      ? 'Service Worker & Cache Offline Aktif — Aplikasi siap dibuka tanpa sinyal internet.'
                      : 'App Shell & Aset Lokal telah disiapkan untuk mode offline.'}
                  </span>
                </div>

                {isIOS ? (
                  <div className="space-y-2.5 rounded-xl bg-slate-950/70 border border-slate-800 p-3.5">
                    <p className="font-bold text-amber-400">
                      Langkah Instal di iPhone / iPad (Safari):
                    </p>
                    <ol className="space-y-2 list-decimal list-inside text-slate-200">
                      <li className="flex items-center gap-2">
                        <span>1. Ketuk ikon</span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-sky-400 font-semibold">
                          <Share className="w-3 h-3" /> Share (Bagikan)
                        </span>
                        <span>di bilah bawah Safari.</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span>2. Pilih</span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 font-semibold">
                          <PlusSquare className="w-3 h-3" /> Add to Home Screen
                        </span>
                      </li>
                      <li>
                        3. Ketuk <strong>Add (Tambah)</strong> di pojok kanan atas.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="space-y-2.5 rounded-xl bg-slate-950/70 border border-slate-800 p-3.5">
                    <p className="font-bold text-amber-400">
                      Langkah Instal di Android (Chrome) / Desktop:
                    </p>
                    <ol className="space-y-1.5 list-decimal list-inside text-slate-200 leading-relaxed">
                      <li>
                        Buka menu browser <strong>(⋮)</strong> di pojok kanan atas Chrome/Edge.
                      </li>
                      <li>
                        Pilih <strong>&quot;Install app&quot;</strong> atau{' '}
                        <strong>&quot;Tambahkan ke Layar Utama (Add to Home screen)&quot;</strong>.
                      </li>
                      <li>
                        Ikon <strong>LANDNAV LAB</strong> akan muncul di layar utama HP Anda dan
                        bisa dibuka secara mandiri (Standalone) meski 100% offline di lapangan.
                      </li>
                    </ol>
                  </div>
                )}

                <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-[11px] text-slate-300">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Seluruh bundel HTML, CSS, JS, ikon Leaflet, <code>Gumandar.jpg</code>, dan
                    protraktor tersimpan otomatis di memori perangkat.
                  </span>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowInstallGuide(false)}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                >
                  Mengerti
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

