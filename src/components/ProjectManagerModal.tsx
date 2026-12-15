import React, { useEffect, useState, useCallback } from 'react';
import {
  FolderKanban,
  FilePlus2,
  Save,
  FolderOpen,
  Trash2,
  X,
  HardDrive,
  Route,
  Crosshair,
  Image as ImageIcon,
  Clock,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  MapCatalogItem,
  MapWaypoint,
  TacticalRoute,
  TacticalArea,
  KmlFeature,
  GeodeticDatum,
} from '../types/map';
import {
  RectifyGcpItem,
  collectProjectGcpCoordinates,
  summarizeLandnavProject,
} from '../utils/geo';
import {
  LandnavProjectRecord,
  saveProjectToIndexedDB,
  listProjectsFromIndexedDB,
  loadProjectFromIndexedDB,
  deleteProjectFromIndexedDB,
} from '../utils/projectStorage';

interface ProjectManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProjectId: string | null;
  activeProjectName: string;
  activeOnlineMap: MapCatalogItem | null;
  activeRasterMap: MapCatalogItem | null;
  rasterOpacity: number;
  currentDatum: GeodeticDatum;
  kmlFeatures: KmlFeature[];
  customWaypoints: MapWaypoint[];
  routes: TacticalRoute[];
  areas: TacticalArea[];
  mapLandmarksByMapId: Record<string, MapWaypoint[]>;
  customMaps: MapCatalogItem[];
  explicitGcpPoints?: RectifyGcpItem[];
  onNewProject: () => void;
  onLoadProject: (project: LandnavProjectRecord) => void;
  onProjectSaved?: (project: LandnavProjectRecord) => void;
}

function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(ts: number): string {
  try {
    return new Date(ts).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString();
  }
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  isOpen,
  onClose,
  activeProjectId,
  activeProjectName,
  activeOnlineMap,
  activeRasterMap,
  rasterOpacity,
  currentDatum,
  kmlFeatures,
  customWaypoints,
  routes,
  areas,
  mapLandmarksByMapId,
  customMaps,
  explicitGcpPoints = [],
  onNewProject,
  onLoadProject,
  onProjectSaved,
}) => {
  const [projectName, setProjectName] = useState<string>('');
  const [projects, setProjects] = useState<LandnavProjectRecord[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [loadingProjectId, setLoadingProjectId] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const refreshProjectsList = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const list = await listProjectsFromIndexedDB();
      setProjects(list);
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Gagal memuat daftar proyek dari IndexedDB.',
      });
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage(null);
    const defaultName =
      activeProjectName.trim() ||
      (activeRasterMap
        ? `Proyek ${activeRasterMap.title}`
        : activeOnlineMap
        ? `Proyek ${activeOnlineMap.title}`
        : `Proyek Navigasi ${new Date().toLocaleDateString('id-ID')}`);
    setProjectName(defaultName);
    void refreshProjectsList();
  }, [isOpen, activeProjectName, activeRasterMap, activeOnlineMap, refreshProjectsList]);

  if (!isOpen) return null;

  const currentVectorCount =
    kmlFeatures.length + customWaypoints.length + routes.length + areas.length;
  const { gcpCoordinates: currentGcps } = collectProjectGcpCoordinates(
    activeRasterMap,
    customMaps,
    explicitGcpPoints
  );
  const currentRasterCount =
    (activeRasterMap && !activeRasterMap.isOnlineTopo ? 1 : 0) +
    customMaps.filter((m) => !m.isOnlineTopo && m.id !== activeRasterMap?.id).length;

  const handleCreateNewProject = () => {
    onNewProject();
    setProjectName(`Proyek Baru ${new Date().toLocaleDateString('id-ID')}`);
    setStatusMessage({
      type: 'info',
      text: 'Kanvas telah dibersihkan (New Project). Siap memulai proyek navigasi baru.',
    });
  };

  const handleSaveCurrentProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = projectName.trim();
    if (!trimmedName) {
      setStatusMessage({
        type: 'error',
        text: 'Masukkan nama proyek terlebih dahulu sebelum menyimpan.',
      });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      const saved = await saveProjectToIndexedDB({
        id:
          activeProjectId && trimmedName === activeProjectName.trim()
            ? activeProjectId
            : undefined,
        name: trimmedName,
        vectors: {
          kmlFeatures,
          customWaypoints,
          routes,
          areas,
          mapLandmarksByMapId,
        },
        gcpCoordinates: currentGcps,
        activeOnlineMap,
        activeRasterMap,
        rasterOpacity,
        currentDatum,
        customMaps,
      });

      onProjectSaved?.(saved);
      await refreshProjectsList();
      const summary = summarizeLandnavProject(saved);
      setStatusMessage({
        type: 'success',
        text: `Proyek "${saved.name}" berhasil disimpan ke IndexedDB (${summary.totalVectorCount} vektor GPX/KML, ${summary.gcpCount} GCP, ${summary.blobCount} Map Image Blob).`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Gagal menyimpan proyek ke IndexedDB.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSavedProject = async (projectId: string) => {
    setLoadingProjectId(projectId);
    setStatusMessage(null);
    try {
      const loaded = await loadProjectFromIndexedDB(projectId);
      if (!loaded) {
        setStatusMessage({
          type: 'error',
          text: 'Data proyek tidak ditemukan atau rusak di IndexedDB.',
        });
        return;
      }
      onLoadProject(loaded);
      setProjectName(loaded.name);
      setStatusMessage({
        type: 'success',
        text: `Proyek "${loaded.name}" berhasil dimuat dari IndexedDB ke kanvas utama.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Terjadi kesalahan saat memuat proyek dari IndexedDB.',
      });
    } finally {
      setLoadingProjectId(null);
    }
  };

  const handleDeleteSavedProject = async (project: LandnavProjectRecord) => {
    setDeletingProjectId(project.id);
    setStatusMessage(null);
    try {
      await deleteProjectFromIndexedDB(project.id);
      await refreshProjectsList();
      setStatusMessage({
        type: 'info',
        text: `Proyek "${project.name}" telah dihapus dari IndexedDB.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Gagal menghapus proyek dari IndexedDB.',
      });
    } finally {
      setDeletingProjectId(null);
    }
  };

  return (
    <div
      data-testid="project-manager-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-manager-title"
      style={{ zIndex: 2000 }}
      className="fixed inset-0 z-[2000] bg-black/60 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl text-slate-100 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <FolderKanban className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="project-manager-title"
                  className="text-sm sm:text-base font-bold text-white tracking-tight"
                >
                  Project Management (Local IndexedDB)
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">
                  INDEXEDDB • LOCALFORAGE
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Simpan & muat seluruh sesi: Vektor GPX/KML, Koordinat GCP Georeferensi, dan Map Image Blobs tanpa batas 5MB localStorage
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="project-manager-close-btn"
            aria-label="Close Project Manager"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Status Banner */}
          {statusMessage && (
            <div
              data-testid="project-status-banner"
              className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-950/70 border-emerald-700/80 text-emerald-200'
                  : statusMessage.type === 'error'
                  ? 'bg-rose-950/70 border-rose-700/80 text-rose-200'
                  : 'bg-sky-950/70 border-sky-700/80 text-sky-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMessage.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-[11px] underline opacity-80 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Top Actions Grid: New Project & Save Project */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* 1. New Project Card */}
            <div className="md:col-span-4 p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/80 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <FilePlus2 className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>1. New Project</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Bersihkan kanvas saat ini (reset peta aktif, rute GPX/KML, waypoint, area, dan GCP) untuk memulai proyek baru dari awal.
                </p>
              </div>
              <button
                type="button"
                data-testid="project-new-btn"
                onClick={handleCreateNewProject}
                className="w-full py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 shrink-0" />
                <span>New Project</span>
              </button>
            </div>

            {/* 2. Save Project Card */}
            <form
              onSubmit={handleSaveCurrentProject}
              className="md:col-span-8 p-3.5 rounded-xl bg-slate-800/70 border border-amber-500/30 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="project-name-input"
                    className="text-xs font-bold text-amber-300 flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>2. Save Project to IndexedDB</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {activeProjectId ? `ID Aktif: ${activeProjectId.slice(0, 14)}...` : 'Belum Disimpan'}
                  </span>
                </div>

                {/* Live State Telemetry Pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 flex items-center gap-1">
                    <Route className="w-3 h-3 text-amber-400" />
                    <span>
                      Vektor GPX/KML: <strong>{currentVectorCount}</strong> ({customWaypoints.length} WP, {routes.length} Rute, {areas.length} Area, {kmlFeatures.length} KML)
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 flex items-center gap-1">
                    <Crosshair className="w-3 h-3 text-violet-400" />
                    <span>
                      Koordinat GCP: <strong>{currentGcps.length}</strong> titik
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 text-emerald-400" />
                    <span>
                      Map Blobs: <strong>{currentRasterCount}</strong> peta raster
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  id="project-name-input"
                  data-testid="project-name-input"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Masukkan nama proyek (contoh: Operasi Semeru 2026)..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white placeholder-slate-500"
                />
                <button
                  type="submit"
                  data-testid="project-save-btn"
                  disabled={isSaving}
                  className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <Save className="w-4 h-4 shrink-0" />
                  <span>{isSaving ? 'Menyimpan Blob...' : 'Save Project'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* 3. Saved Projects List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  3. Saved Projects in IndexedDB ({projects.length})
                </h3>
              </div>
              <button
                type="button"
                data-testid="project-refresh-list-btn"
                onClick={() => void refreshProjectsList()}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingList ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div
              data-testid="project-list"
              className="space-y-2 max-h-[42vh] overflow-y-auto pr-1"
            >
              {projects.length === 0 ? (
                <div
                  data-testid="project-list-empty"
                  className="p-8 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center space-y-1.5"
                >
                  <FolderKanban className="w-7 h-7 text-slate-600 mx-auto" />
                  <div className="text-xs font-bold text-slate-400">
                    Belum Ada Proyek Tersimpan di IndexedDB
                  </div>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    Masukkan nama proyek di atas lalu klik <strong>Save Project</strong> untuk menyimpan peta aktif, jalur GPX/KML, koordinat GCP, dan Map Image Blobs.
                  </p>
                </div>
              ) : (
                projects.map((proj) => {
                  const summary = summarizeLandnavProject(proj);
                  const isCurrentActive = activeProjectId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      data-testid={`project-item-${proj.id}`}
                      className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrentActive
                          ? 'bg-amber-500/10 border-amber-500/50'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            data-testid={`project-item-name-${proj.id}`}
                            className="font-bold text-xs sm:text-sm text-white truncate"
                          >
                            {proj.name}
                          </span>
                          {isCurrentActive && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-mono text-[9px] font-extrabold uppercase">
                              AKTIF
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-slate-500">
                            ID: {proj.id}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-400">
                          <span className="flex items-center gap-1 text-slate-300">
                            <Clock className="w-3 h-3 text-sky-400 shrink-0" />
                            <span>{formatTimestamp(proj.timestamp)}</span>
                          </span>
                          <span>•</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300 font-mono">
                            {summary.totalVectorCount} Vektor ({summary.waypointCount} WP, {summary.routeCount} Rute, {summary.areaCount} Area)
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-violet-300 font-mono">
                            {summary.gcpCount} GCP
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-emerald-300 font-mono">
                            {summary.blobCount} Map Blob ({formatByteSize(summary.totalBlobBytes)})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid={`project-load-btn-${proj.id}`}
                          aria-label={`Load project ${proj.name}`}
                          disabled={loadingProjectId === proj.id}
                          onClick={() => void handleLoadSavedProject(proj.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>{loadingProjectId === proj.id ? 'Loading...' : 'Load'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`project-delete-btn-${proj.id}`}
                          aria-label={`Delete project ${proj.name}`}
                          disabled={deletingProjectId === proj.id}
                          onClick={() => void handleDeleteSavedProject(proj)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{deletingProjectId === proj.id ? '...' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
