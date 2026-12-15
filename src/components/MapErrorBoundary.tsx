import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface MapErrorBoundaryProps {
  children: React.ReactNode;
  scope?: 'app' | 'map';
  onRecover?: () => void;
}

interface MapErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  recoveryCount: number;
}

/**
 * React ErrorBoundary that catches unexpected runtime/render errors in the Map
 * or App view so Capacitor Android WebView never gets stuck on a blank white screen.
 * Recovery resets component state cleanly while preserving all IndexedDB & localStorage data.
 */
export class MapErrorBoundary extends React.Component<
  MapErrorBoundaryProps,
  MapErrorBoundaryState
> {
  constructor(props: MapErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      recoveryCount: 0,
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<MapErrorBoundaryState> {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Terjadi kesalahan tampilan sementara pada peta.';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    try {
      console.error('[LANDNAV] Caught render error in MapErrorBoundary:', error, errorInfo);
    } catch {
      // Ignore logging failure in restricted WebView environments
    }
  }

  handleRecover = (): void => {
    try {
      this.props.onRecover?.();
    } catch {
      // Ignore optional callback errors during recovery
    }
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      recoveryCount: prev.recoveryCount + 1,
    }));
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isAppScope = this.props.scope === 'app';
      return (
        <div
          role="alert"
          data-testid="map-error-boundary-fallback"
          data-error-scope={this.props.scope || 'map'}
          className={`${
            isAppScope ? 'fixed inset-0 z-[2000]' : 'w-full h-full min-h-[260px]'
          } bg-slate-950 text-slate-100 flex items-center justify-center p-4 select-none`}
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-400" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-white">
                Tampilan Peta Mengalami Gangguan
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Semua data tersimpan Anda (Waypoint, Rute, Tracklog, Proyek, dan Peta Offline)
                tetap aman dan tidak terhapus.
              </p>
              {this.state.errorMessage && (
                <p className="text-[10.5px] font-mono text-slate-400 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 break-words">
                  {this.state.errorMessage}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                data-testid="map-error-boundary-recover-btn"
                onClick={this.handleRecover}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Muat Ulang Tampilan Peta</span>
              </button>

              {this.state.recoveryCount > 0 && typeof window !== 'undefined' && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-semibold text-[11px] transition-colors cursor-pointer"
                >
                  Muat Ulang Aplikasi Penuh
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.recoveryCount}>{this.props.children}</React.Fragment>;
  }
}
