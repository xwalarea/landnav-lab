import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  FolderOpen,
  Trash2,
  X,
  Loader2,
  Image as ImageIcon,
  Maximize2,
  Clock,
  Crown,
} from 'lucide-react';
import {
  WaypointPhotoAttachment,
  WaypointPhotoSource,
  PendingWaypointPhotoDraft,
  WAYPOINT_PHOTOS_CHANGED_EVENT,
  compressImageFileToHdJpeg,
  saveCompressedFileAsWaypointPhoto,
  getWaypointPhotos,
  deleteWaypointPhoto,
  getWaypointPhotoDisplayUrl,
  formatPhotoSizeLabel,
  formatPhotoTimestamp,
} from '../services/waypointPhotoStorage';
import {
  FREE_MAX_WAYPOINT_PHOTOS,
  isProActiveSync,
  canAddWaypointPhoto,
  useLicenseStatus,
  openLicenseSettingsPanel,
} from '../services/licenseService';
import { ProUpgradeModal } from './LicenseModal';

export interface WaypointPhotoGalleryProps {
  /** Persisted waypoint ID; pass null when staging photos for a brand-new unsaved waypoint */
  waypointId: string | null;
  waypointLabel?: string;
  /** Draft attachments when `waypointId` is null */
  pendingDrafts?: PendingWaypointPhotoDraft[];
  onAddPendingDraft?: (draft: PendingWaypointPhotoDraft) => void;
  onRemovePendingDraft?: (tempId: string) => void;
  /** Compact mode for tighter panels like MobileCrosshairPlottingBar drawer */
  compact?: boolean;
  onPhotoCountChange?: (count: number) => void;
}

interface GalleryDisplayItem {
  id: string;
  previewUrl: string | null;
  fileName: string;
  width: number;
  height: number;
  sizeBytes: number;
  capturedAt: string;
  source: WaypointPhotoSource;
  isDraft: boolean;
}

export const WaypointPhotoGallery: React.FC<WaypointPhotoGalleryProps> = ({
  waypointId,
  waypointLabel,
  pendingDrafts = [],
  onAddPendingDraft,
  onRemovePendingDraft,
  compact = false,
  onPhotoCountChange,
}) => {
  const { isProActive } = useLicenseStatus();
  const [persistedPhotos, setPersistedPhotos] = useState<WaypointPhotoAttachment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<GalleryDisplayItem | null>(null);
  const [isProLimitModalOpen, setIsProLimitModalOpen] = useState<boolean>(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPersisted = useCallback(async () => {
    if (!waypointId) {
      setPersistedPhotos([]);
      return;
    }
    setIsLoading(true);
    try {
      const list = await getWaypointPhotos(waypointId);
      setPersistedPhotos(list);
      onPhotoCountChange?.(list.length);
    } catch {
      setPersistedPhotos([]);
    } finally {
      setIsLoading(false);
    }
  }, [waypointId, onPhotoCountChange]);

  useEffect(() => {
    void loadPersisted();
  }, [loadPersisted]);

  useEffect(() => {
    if (!waypointId) {
      onPhotoCountChange?.(pendingDrafts.length);
      return;
    }
    const handleChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ waypointId?: string }>).detail;
      if (!detail?.waypointId || detail.waypointId === waypointId) {
        void loadPersisted();
      }
    };
    window.addEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener(WAYPOINT_PHOTOS_CHANGED_EVENT, handleChanged);
    };
  }, [waypointId, pendingDrafts.length, loadPersisted, onPhotoCountChange]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | null, source: WaypointPhotoSource) => {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(f.name)
      );
      if (files.length === 0) {
        setErrorMsg('Pilih file gambar yang valid (JPG, PNG, WebP).');
        return;
      }

      const proNow = isProActiveSync();
      let currentCount = waypointId
        ? (await getWaypointPhotos(waypointId)).length
        : pendingDrafts.length;

      if (!canAddWaypointPhoto(currentCount, proNow)) {
        setIsProLimitModalOpen(true);
        return;
      }

      setErrorMsg(null);
      setIsCompressing(true);
      let blockedExtraByFreeLimit = false;
      try {
        for (const file of files) {
          if (!canAddWaypointPhoto(currentCount, isProActiveSync())) {
            blockedExtraByFreeLimit = true;
            break;
          }
          if (waypointId) {
            await saveCompressedFileAsWaypointPhoto(waypointId, file, source);
            currentCount += 1;
          } else if (onAddPendingDraft) {
            const compressed = await compressImageFileToHdJpeg(file, {
              fileName: file.name,
            });
            const tempId =
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? `wp-draft-photo-${crypto.randomUUID()}`
                : `wp-draft-photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const previewUrl = URL.createObjectURL(compressed.blob);
            onAddPendingDraft({
              tempId,
              blob: compressed.blob,
              previewUrl,
              fileName: compressed.fileName,
              mimeType: 'image/jpeg',
              width: compressed.width,
              height: compressed.height,
              sizeBytes: compressed.sizeBytes,
              originalSizeBytes: compressed.originalSizeBytes,
              capturedAt: new Date().toISOString(),
              source,
            });
            currentCount += 1;
          }
        }
        if (waypointId) {
          await loadPersisted();
        }
        if (blockedExtraByFreeLimit) {
          setIsProLimitModalOpen(true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memproses foto.';
        setErrorMsg(msg);
      } finally {
        setIsCompressing(false);
      }
    },
    [waypointId, pendingDrafts.length, onAddPendingDraft, loadPersisted]
  );

  const handleDeleteItem = useCallback(
    async (item: GalleryDisplayItem) => {
      if (previewItem?.id === item.id) {
        setPreviewItem(null);
      }
      if (item.isDraft) {
        onRemovePendingDraft?.(item.id);
      } else {
        await deleteWaypointPhoto(item.id, waypointId ?? undefined);
        await loadPersisted();
      }
    },
    [previewItem?.id, onRemovePendingDraft, waypointId, loadPersisted]
  );

  const displayItems: GalleryDisplayItem[] = waypointId
    ? persistedPhotos.map((p) => ({
        id: p.id,
        previewUrl: getWaypointPhotoDisplayUrl(p),
        fileName: p.fileName,
        width: p.width,
        height: p.height,
        sizeBytes: p.sizeBytes,
        capturedAt: p.capturedAt,
        source: p.source,
        isDraft: false,
      }))
    : pendingDrafts.map((d) => ({
        id: d.tempId,
        previewUrl: d.previewUrl,
        fileName: d.fileName,
        width: d.width,
        height: d.height,
        sizeBytes: d.sizeBytes,
        capturedAt: d.capturedAt,
        source: d.source,
        isDraft: true,
      }));

  return (
    <div
      data-testid="waypoint-photo-gallery"
      className={`${
        compact ? 'p-2' : 'p-2.5'
      } rounded-xl bg-neutral-900/90 border border-neutral-800 space-y-2`}
    >
      {/* Persistent hidden file inputs for Camera (rear) & Local File/Folder */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        data-testid="waypoint-photo-camera-input"
        onChange={(e) => {
          void handleFilesSelected(e.target.files, 'camera');
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={isProActive}
        data-testid="waypoint-photo-file-input"
        onChange={(e) => {
          void handleFilesSelected(e.target.files, 'file');
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Header + 2 Input Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <ImageIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[11px] font-bold text-neutral-200 truncate">
            Dokumentasi Foto{waypointLabel ? ` (${waypointLabel})` : ''}
          </span>
          <span
            data-testid="waypoint-photo-count-badge"
            className="px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[10px] font-mono font-bold text-amber-300 shrink-0"
          >
            {isProActive ? displayItems.length : `${displayItems.length}/${FREE_MAX_WAYPOINT_PHOTOS}`}
          </span>
          {!isProActive && (
            <span
              data-testid="waypoint-photo-free-badge"
              className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[9.5px] font-mono font-bold text-amber-300 inline-flex items-center gap-0.5 shrink-0"
              title="Mode FREE: maks. 1 foto per Waypoint. Aktifkan PRO untuk foto tanpa batas."
            >
              <Crown className="w-2.5 h-2.5 shrink-0" />
              <span>FREE</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="waypoint-photo-camera-btn"
            disabled={isCompressing}
            onClick={(e) => {
              e.stopPropagation();
              if (!canAddWaypointPhoto(displayItems.length, isProActiveSync())) {
                setIsProLimitModalOpen(true);
                return;
              }
              cameraInputRef.current?.click();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 disabled:opacity-60 text-slate-950 font-extrabold text-[11px] flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span>Ambil Foto</span>
          </button>

          <button
            type="button"
            data-testid="waypoint-photo-file-btn"
            disabled={isCompressing}
            onClick={(e) => {
              e.stopPropagation();
              if (!canAddWaypointPhoto(displayItems.length, isProActiveSync())) {
                setIsProLimitModalOpen(true);
                return;
              }
              fileInputRef.current?.click();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 disabled:opacity-60 border border-neutral-700 text-sky-300 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span>File / Folder</span>
          </button>
        </div>
      </div>

      {/* Compression / Loading Status */}
      {(isCompressing || isLoading) && (
        <div
          data-testid="waypoint-photo-processing-status"
          className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-2.5 py-1.5"
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>
            {isCompressing
              ? 'Mengompresi kualitas HD (maks 1920px JPEG) & menyimpan lokal...'
              : 'Memuat foto tersimpan...'}
          </span>
        </div>
      )}

      {/* Error Notice */}
      {errorMsg && (
        <div
          data-testid="waypoint-photo-error"
          className="text-[11px] text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-2.5 py-1.5"
        >
          {errorMsg}
        </div>
      )}

      {/* Thumbnail List or Empty Hint */}
      {displayItems.length === 0 ? (
        <p className="text-[11px] text-neutral-400 leading-snug">
          Belum ada foto. Ambil foto langsung dari kamera belakang atau pilih dari folder lokal (otomatis dikompresi HD &amp; tersimpan offline).
        </p>
      ) : (
        <div
          data-testid="waypoint-photo-thumbnails-grid"
          className={`grid ${
            compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
          } gap-2`}
        >
          {displayItems.map((item) => (
            <div
              key={item.id}
              data-testid={`waypoint-photo-card-${item.id}`}
              className="group relative rounded-xl overflow-hidden bg-neutral-950 border border-neutral-700/90 flex flex-col"
            >
              <button
                type="button"
                data-testid={`waypoint-photo-preview-btn-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewItem(item);
                }}
                title="Klik untuk memperbesar pratinjau HD"
                className="relative w-full h-24 bg-neutral-900 overflow-hidden cursor-pointer focus:outline-none"
              >
                {item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-600">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                )}
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-mono font-semibold text-amber-300 border border-white/10">
                  {item.source === 'camera' ? 'Kamera' : 'File'}
                </span>
                <span className="absolute bottom-1 right-1 p-1 rounded bg-black/70 text-white/80 opacity-85 group-hover:opacity-100">
                  <Maximize2 className="w-2.5 h-2.5" />
                </span>
              </button>

              <button
                type="button"
                data-testid={`waypoint-photo-delete-btn-${item.id}`}
                aria-label={`Hapus foto ${item.fileName}`}
                title="Hapus foto ini"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteItem(item);
                }}
                className="absolute top-1 right-1 p-1 rounded-lg bg-rose-950/90 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 shadow cursor-pointer transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>

              <div className="px-2 py-1 space-y-0.5 text-[9.5px] font-mono text-neutral-300 bg-neutral-950">
                <div className="flex items-center justify-between gap-1 truncate text-emerald-300 font-semibold">
                  <span>
                    {item.width}×{item.height}
                  </span>
                  <span>{formatPhotoSizeLabel(item.sizeBytes)}</span>
                </div>
                <div className="flex items-center gap-1 text-neutral-400 truncate">
                  <Clock className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{formatPhotoTimestamp(item.capturedAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* HD Lightbox Preview Modal (Portal to document.body to avoid transform clipping) */}
      {previewItem &&
        (typeof document !== 'undefined' && document.body
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Pratinjau Foto Waypoint HD"
                data-testid="waypoint-photo-lightbox"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewItem(null);
                }}
                className="fixed inset-0 z-[1620] bg-black/90 flex flex-col items-center justify-center p-3 sm:p-6"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-2xl bg-neutral-900 border border-neutral-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
                >
                  <div className="px-3.5 py-2.5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {previewItem.fileName}
                      </div>
                      <div className="text-[10px] font-mono text-neutral-400">
                        {previewItem.width}×{previewItem.height} •{' '}
                        {formatPhotoSizeLabel(previewItem.sizeBytes)} •{' '}
                        {formatPhotoTimestamp(previewItem.capturedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="waypoint-photo-lightbox-close-btn"
                      onClick={() => setPreviewItem(null)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tutup</span>
                    </button>
                  </div>
                  <div className="flex-1 bg-black flex items-center justify-center overflow-auto p-2">
                    {previewItem.previewUrl && (
                      <img
                        src={previewItem.previewUrl}
                        alt={previewItem.fileName}
                        className="max-w-full max-h-[72vh] object-contain rounded-lg"
                      />
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )
          : null)}

      {/* PRO Info Dialog when user attempts to add a 2nd photo in FREE mode */}
      <ProUpgradeModal
        isOpen={isProLimitModalOpen}
        onClose={() => setIsProLimitModalOpen(false)}
        onOpenLicenseModal={() => {
          setIsProLimitModalOpen(false);
          openLicenseSettingsPanel();
        }}
        title="Batas Foto Waypoint Mode FREE (PRO)"
        message="Mode FREE hanya mendukung maksimal 1 foto dokumentasi per Waypoint. Aktifkan lisensi PRO di menu Pengaturan → Lisensi Aplikasi untuk menambah lebih banyak foto tanpa menghapus foto yang sudah ada."
      />
    </div>
  );
};
