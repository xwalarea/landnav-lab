import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  FileText,
  Map,
  FileCheck,
  RotateCcw,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Sparkles,
  Crosshair,
} from 'lucide-react';
import { KmlFeature, MapCatalogItem } from '../types/map';
import {
  importGpxKmlKmzFile,
  TacticalImportResult,
  detectVectorFileFormatFromBuffer,
  readFileAsArrayBuffer,
} from '../utils/kmlParser';
import {
  autoDetectAndProcessMapUpload,
  resolveDefaultRasterImportDpi,
} from '../utils/geoPdfRenderer';
import { evaluateMapAutoDetectRouting } from '../utils/geo';
import { saveCustomMap, revokeBlobUrlSafely } from '../data/mapCatalog';
import { PendingRectifyRasterData } from './RectifyModal';
import {
  canAddRasterOverlayMap,
  openLicenseSettingsPanel,
} from '../services/licenseService';
import { ProUpgradeModal } from './LicenseModal';

interface FileImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadImageFile: (src: string, title: string) => void;
  onLoadKmlFeatures: (
    features: KmlFeature[],
    title: string,
    tacticalData?: TacticalImportResult
  ) => void;
  onResetToClaket: () => void;
  onSelectMap?: (mapItem: MapCatalogItem) => void;
  onRouteToRectifyModal?: (pendingRaster: PendingRectifyRasterData) => void;
  zone?: number;
  isSouthernHemisphere?: boolean;
}

export const FileImportModal: React.FC<FileImportModalProps> = ({
  isOpen,
  onClose,
  onLoadImageFile,
  onLoadKmlFeatures,
  onResetToClaket,
  onSelectMap,
  onRouteToRectifyModal,
  zone = 49,
  isSouthernHemisphere = true,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFormat, setSelectedFormat] = useState<'geopdf' | 'geotiff' | 'kml' | 'raster'>('geopdf');
  const [importDpi, setImportDpi] = useState<number>(() => resolveDefaultRasterImportDpi());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [ungeorefWarningPopup, setUngeorefWarningPopup] = useState<PendingRectifyRasterData | null>(
    null
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isProLimitModalOpen, setIsProLimitModalOpen] = useState(false);

  if (!isOpen) return null;

  const handleAbortUngeoreferencedPopup = () => {
    if (ungeorefWarningPopup?.imageSrc?.startsWith('blob:')) {
      revokeBlobUrlSafely(ungeorefWarningPopup.imageSrc);
    }
    setUngeorefWarningPopup(null);
    setStatusMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCloseImportModal = () => {
    handleAbortUngeoreferencedPopup();
    onClose();
  };

  const triggerUngeoreferencedRouting = (pendingData: PendingRectifyRasterData) => {
    setUngeorefWarningPopup(pendingData);
    setStatusMessage(`⚠ ${pendingData.warningTitle}: Data georeferensi tidak ditemukan pada file ini.`);
  };

  const handleSimulateUngeoreferencedUpload = () => {
    const routing = evaluateMapAutoDetectRouting({
      fileName: 'peta_topografi_scan_polos.jpg',
      isGeoPdf: false,
      isGeoTiff: false,
    });
    const pendingData: PendingRectifyRasterData = {
      fileName: 'peta_topografi_scan_polos.jpg',
      imageSrc: '/assets/aistudio/claket_map.png',
      originalWidth: 2519,
      originalHeight: 3779,
      warningTitle: routing.warningPopupTitle || 'Peta belum memiliki koordinat spasial',
      warningMessage:
        routing.warningPopupMessage ||
        'Peta belum memiliki koordinat spasial. Mengarahkan otomatis ke Dual-Window Rectify Modal.',
    };
    triggerUngeoreferencedRouting(pendingData);
  };

  const handleLoadSampleGpxKml = async () => {
    setIsProcessing(true);
    setStatusMessage('Memuat paket data spasial GPX/KML (Waypoint, Track/Route & Area Poligon)...');
    try {
      const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Paket Spasial GPX/KML Taktis</name>
    <Placemark>
      <name>WP-GPX Pos Pantau Utara</name>
      <description>Waypoint hasil import GPX/KML</description>
      <Point><coordinates>112.5665,-7.6985,1280</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>WP-GPX Titik Evakuasi Lembah</name>
      <description>Waypoint hasil import GPX/KML</description>
      <Point><coordinates>112.5732,-7.7042,1150</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Tracklog Patroli Punggung (GPX/KML)</name>
      <LineString>
        <coordinates>112.5645,-7.7010,1220 112.5685,-7.6992,1310 112.5728,-7.7025,1190</coordinates>
      </LineString>
    </Placemark>
    <Placemark>
      <name>Area Zona Dropzone Helipad (KML)</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>112.5670,-7.7050,1100 112.5715,-7.7050,1100 112.5715,-7.7085,1100 112.5670,-7.7085,1100 112.5670,-7.7050,1100</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;
      const sampleFile = new File([sampleKml], 'tactical_patrol_data.kml', {
        type: 'application/vnd.google-earth.kml+xml',
      });
      const result = await importGpxKmlKmzFile(sampleFile, {
        zone,
        isSouthHemi: isSouthernHemisphere,
      });
      onLoadKmlFeatures(result.kmlFeatures, sampleFile.name, result);
      setStatusMessage(`✓ ${result.summaryText} (${sampleFile.name})`);
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      setStatusMessage(`Gagal memuat contoh GPX/KML: ${err?.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setStatusMessage(null);
    setUngeorefWarningPopup(null);

    const name = file.name.toLowerCase();
    const isRasterOrPdfExt =
      name.endsWith('.pdf') ||
      name.endsWith('.tif') ||
      name.endsWith('.tiff') ||
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.webp');

    try {
      let isVectorFile =
        name.endsWith('.kml') ||
        name.endsWith('.kmz') ||
        name.endsWith('.gpx') ||
        name.endsWith('.geojson') ||
        name.endsWith('.json');

      if (!isVectorFile && !isRasterOrPdfExt) {
        const buf = await readFileAsArrayBuffer(file);
        const detected = detectVectorFileFormatFromBuffer(buf, file.name);
        if (detected.format !== 'unknown') {
          isVectorFile = true;
        }
      }

      if (isVectorFile) {
        const result = await importGpxKmlKmzFile(file, {
          zone,
          isSouthHemi: isSouthernHemisphere,
        });
        onLoadKmlFeatures(result.kmlFeatures, file.name, result);
        setStatusMessage(`✓ ${result.summaryText} (${file.name})`);
        setTimeout(() => {
          onClose();
        }, 900);
        return;
      }

      if (isRasterOrPdfExt) {
        if (!canAddRasterOverlayMap()) {
          setIsProLimitModalOpen(true);
          return;
        }
        setStatusMessage(`Auto-Detect: Memeriksa format & metadata geospasial "${file.name}"...`);
        const processed = await autoDetectAndProcessMapUpload(file, importDpi, (msg) =>
          setStatusMessage(msg)
        );

        // CASE A: Georeferenced (GeoTIFF or GeoPDF with valid spatial coordinates) -> Load directly to Main Map!
        if (processed.routing.isGeoreferenced && processed.routing.routingTarget === 'main_map') {
          if (!canAddRasterOverlayMap()) {
            if (processed.imageSrc?.startsWith('blob:')) {
              revokeBlobUrlSafely(processed.imageSrc);
            }
            setIsProLimitModalOpen(true);
            return;
          }
          const newMapId = `${processed.routing.fileType}-${Date.now()}`;
          const newCustomMap: MapCatalogItem = {
            id: newMapId,
            title: file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
            subtitle:
              processed.routing.fileType === 'geopdf'
                ? `GeoPDF Tergeoreferensi (${processed.originalWidth}×${processed.originalHeight} px • ${processed.renderDpi} DPI Tanpa Kompresi)`
                : `GeoTIFF Tergeoreferensi (${processed.originalWidth}×${processed.originalHeight} px • 1:1 Tanpa Kompresi)`,
            category: 'custom',
            scaleLabel: '1:25.000',
            scaleRatio: 25000,
            contourIntervalMeters: 12.5,
            declinationText: "+0°47' E",
            declinationDeg: 0.7833,
            zoneText: `UTM Zone ${processed.calibration.zone}${processed.calibration.hemisphere} ${processed.calibration.projDatum} (${processed.calibration.epsgCode})`,
            areaRegion: 'Indonesia / Wilayah Peta Tergeoreferensi',
            imageSrc: processed.imageSrc,
            thumbnailSrc: processed.imageSrc,
            fileSizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB (${processed.originalWidth}×${processed.originalHeight} px Lossless)`,
            dimensions: { w: processed.originalWidth, h: processed.originalHeight },
            calibration: processed.calibration,
            landmarks: [],
            isCustom: true,
            uploadedAt: new Date().toLocaleDateString('id-ID'),
          };

          saveCustomMap(newCustomMap);
          if (onSelectMap) {
            onSelectMap(newCustomMap);
          } else {
            onLoadImageFile(processed.imageSrc, file.name);
          }
          setStatusMessage(
            `✓ Auto-Detect: ${processed.routing.fileType.toUpperCase()} "${file.name}" memiliki koordinat spasial! Langsung dimuat ke peta utama.`
          );
          setTimeout(() => {
            onClose();
          }, 700);
          return;
        }

        // CASE B: NOT Georeferenced (JPG/PNG/WEBP or plain TIFF/PDF without spatial metadata)
        // Show popup warning "Peta belum memiliki koordinat spasial" & automatically route to RectifyModal!
        const pendingData: PendingRectifyRasterData = {
          fileName: file.name,
          imageSrc: processed.imageSrc,
          originalWidth: processed.originalWidth,
          originalHeight: processed.originalHeight,
          warningTitle:
            processed.routing.warningPopupTitle || 'Peta belum memiliki koordinat spasial',
          warningMessage:
            processed.routing.warningPopupMessage ||
            'Peta belum memiliki koordinat spasial. Mengarahkan otomatis ke komponen Rectify Modal.',
        };
        triggerUngeoreferencedRouting(pendingData);
        return;
      }

      setStatusMessage(`Format file "${file.name}" tidak dikenali.`);
    } catch (err: any) {
      setStatusMessage(`Gagal membaca file (${file.name}): ${err?.message || 'Format tidak valid'}`);
    } finally {
      setIsProcessing(false);
      e.target.value = '';
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-black/60 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-slate-100">
                  Buka & Impor Peta Resolusi Tinggi (No Compress)
                </h3>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold">
                  LOSSLESS HD
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Mendukung GeoPDF, GeoTIFF (.tif/.tiff), KML/KMZ & citra raster tanpa kompresi
              </p>
            </div>
          </div>
          <button
            onClick={handleCloseImportModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Format Selector */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setSelectedFormat('geopdf')}
              className={`p-3 rounded-lg border text-left transition-all ${
                selectedFormat === 'geopdf'
                  ? 'bg-blue-600/20 border-blue-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-5 h-5 text-red-400 mb-1" />
              <div className="font-bold text-xs">GeoPDF (Ultra-HD)</div>
              <div className="text-[10px] text-slate-400">Hingga 600 DPI Lossless</div>
            </button>

            <button
              onClick={() => setSelectedFormat('geotiff')}
              className={`p-3 rounded-lg border text-left transition-all ${
                selectedFormat === 'geotiff'
                  ? 'bg-blue-600/20 border-blue-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Map className="w-5 h-5 text-emerald-400 mb-1" />
              <div className="font-bold text-xs">GeoTIFF / Raster</div>
              <div className="text-[10px] text-slate-400">1:1 Tanpa Kompresi (.tif/.png)</div>
            </button>

            <button
              onClick={() => setSelectedFormat('kml')}
              className={`p-3 rounded-lg border text-left transition-all ${
                selectedFormat === 'kml'
                  ? 'bg-blue-600/20 border-blue-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileCheck className="w-5 h-5 text-amber-400 mb-1" />
              <div className="font-bold text-xs">GPX / KML / KMZ</div>
              <div className="text-[10px] text-slate-400">Waypoint, Route, Track, Area</div>
            </button>
          </div>

          {/* Uncompressed Resolution Selector for GeoPDF / GeoTIFF */}
          {selectedFormat !== 'kml' && (
            <div className="p-3 bg-slate-950 border border-emerald-500/30 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resolusi Render GeoPDF / Dekode GeoTIFF (No Compress):</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">Lossless PNG/RGBA</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {[
                  { dpi: 120, label: '120 DPI (Mobile / APK)' },
                  { dpi: 150, label: '150 DPI (Desktop)' },
                  { dpi: 300, label: '300 DPI (High-Res)' },
                ].map((opt) => (
                  <button
                    key={opt.dpi}
                    type="button"
                    onClick={() => setImportDpi(opt.dpi)}
                    className={`py-1.5 px-2 rounded border font-semibold transition-all ${
                      importDpi === opt.dpi
                        ? 'bg-emerald-600 text-white border-emerald-400 shadow'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="*/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Upload Dropzone */}
          <div
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-700 hover:border-blue-500 bg-slate-950/60 hover:bg-slate-950 p-6 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all text-center group"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-8 h-8 text-amber-400 animate-spin mb-2" />
                <div className="text-sm font-semibold text-amber-300">
                  {statusMessage || 'Memproses Peta Resolusi Tinggi...'}
                </div>
              </>
            ) : (
              <>
                <Upload className="w-8 h-8 text-slate-500 group-hover:text-blue-400 mb-2 transition-colors" />
                <div className="text-sm font-semibold text-slate-200 group-hover:text-white">
                  Klik untuk memilih file GeoPDF, GeoTIFF (.tif/.tiff), atau Raster
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {selectedFormat === 'geopdf'
                    ? `Format .pdf — Dirender lossless pada ${importDpi} DPI (Tanpa Kompresi JPEG)`
                    : selectedFormat === 'geotiff'
                    ? 'Format .tif, .tiff, .png, .jpg — Dekode 1:1 Piksel Asli + Tag Georeferensi GeoTIFF'
                    : 'Format .kml atau .kmz (Google Earth / GIS)'}
                </p>
              </>
            )}
          </div>

          {/* Auto-Detect Ungeoreferenced Warning Popup */}
          {ungeorefWarningPopup && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label="Georeference data not found in this file"
              data-testid="import-ungeoreferenced-warning-popup"
              className="p-4 bg-slate-950 border-2 border-amber-500 rounded-2xl text-xs text-amber-200 shadow-2xl flex flex-col gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0">
                  <AlertTriangle className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div className="flex-1">
                  <div className="font-extrabold text-amber-300 text-sm tracking-tight">
                    Georeference data not found in this file.
                  </div>
                  <div className="text-[11px] text-amber-200/90 font-medium">
                    Data georeferensi tidak ditemukan pada file ini
                  </div>
                  <p className="text-[11.5px] text-slate-300 mt-1 leading-relaxed">
                    Berkas raster <b>{ungeorefWarningPopup.fileName}</b> tidak memiliki koordinat georeferensi spasial. Proses unggah ke peta utama dihentikan.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-800">
                <button
                  type="button"
                  data-testid="import-cancel-uncalibrated-warning-btn"
                  onClick={handleAbortUngeoreferencedPopup}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                {onRouteToRectifyModal && (
                  <button
                    type="button"
                    data-testid="forward-to-georeferencer-btn"
                    onClick={() => {
                      const data = ungeorefWarningPopup;
                      setUngeorefWarningPopup(null);
                      onRouteToRectifyModal(data);
                    }}
                    className="hidden lg:flex px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-extrabold text-xs shrink-0 items-center gap-1.5 shadow-md shadow-amber-500/30 transition-all cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Buka di Studio Georeferensi (Atur Titik GCP)</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Auto-Detect Info & Quick Test for Ungeoreferenced Raster -> Rectify Modal */}
          <div className="p-3 bg-slate-950 border border-amber-500/30 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span>Auto-Detect Georeferencing (Global Mapper Workflow)</span>
              </div>
              <div className="text-[11px] text-slate-400">
                GeoTIFF/GeoPDF → Peta Utama | JPG/PNG/TIFF Polos → Peringatan &amp; Rectify Modal Dual-Window
              </div>
            </div>
            <button
              type="button"
              data-testid="import-simulate-ungeoref-raster-btn"
              onClick={handleSimulateUngeoreferencedUpload}
              className="px-2.5 py-1.5 rounded bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/50 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Uji Peta Polos → Rectify Modal
            </button>
          </div>

          {/* Preloaded Sample Action */}
          <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-semibold text-slate-200">
                Peta Bawaan: Claket 2025 & Paket Contoh GPX/KML
              </div>
              <div className="text-[11px] text-slate-400">
                Skala 1:25.000, UTM Zona 49S WGS84, Waypoint + Line/Track/Route + Area
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLoadSampleGpxKml}
                className="px-2.5 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <FileCheck className="w-3.5 h-3.5" />
                Impor Contoh GPX/KML
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToClaket();
                  onClose();
                }}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset ke Claket
              </button>
            </div>
          </div>

          {/* Status Message */}
          {statusMessage && (
            <div className="p-3 bg-blue-950/40 border border-blue-700/50 rounded-lg text-xs text-blue-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      </div>

      <ProUpgradeModal
        isOpen={isProLimitModalOpen}
        onClose={() => setIsProLimitModalOpen(false)}
        onOpenLicenseModal={() => {
          setIsProLimitModalOpen(false);
          onClose();
          openLicenseSettingsPanel();
        }}
        title="Batas Peta Raster & GeoPDF Mode FREE (PRO)"
        message="Mode FREE dibatasi maksimal 3 peta pada daftar 1. PETA RASTER (OVERLAY) (termasuk GeoPDF Tergeoreferensi & raster). Hapus salah satu peta atau aktifkan lisensi PRO di Pengaturan → Lisensi Aplikasi untuk menambah lebih banyak peta."
      />
    </div>
  );
};

