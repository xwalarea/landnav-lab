import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  MapPin,
  Crosshair,
  Upload,
  Check,
  X,
  Trash2,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Layers,
  Compass,
  FileCheck,
  Columns,
  Grid,
  Globe,
  Edit3,
  Move,
  Hand,
  Magnet,
  CheckCircle2,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import {
  saveExportFile,
  formatTimestampForFilename,
  formatExportErrorWithMemoryHint,
} from '../utils/exportStorage';
import {
  GroundControlPoint,
  MapCatalogItem,
  GeodeticDatum,
  MapWaypoint,
} from '../types/map';
import {
  solveAffineTransform,
  generateWorldFileContent,
  utmToLatLon,
  latLonToUtm,
  formatDMS,
  decimalToDmsComponents,
  dmsComponentsToDecimal,
  getDatumInfo,
  MapCalibration,
  utmToPixelFromAffine,
  pixelToUtmFromAffine,
  detectUtmZoneFromContext,
  UtmZoneDetectionResult,
  calculateGridConvergence,
  buildRasterGeoPdfMetadata,
  injectGeoPdfViewportIntoPdfBytes,
  computeMagneticGraticuleSnap,
  GraticuleSnapResult,
  AffineModel,
  computeCanvasWarpTransformMatrix,
  pixelToLatLonFromAffine,
  computeGeoreferencingCancelState,
  resolveIntrinsicCanvasDimensions,
} from '../utils/geo';
import {
  saveCustomMap,
  getAllMaps,
  revokeBlobUrlSafely,
  registerSessionBlobUrl,
} from '../data/mapCatalog';
import {
  renderPdfFileToRaster,
  renderGeoTiffFileToRaster,
  canvasToLosslessUrl,
  resolveDefaultRasterImportDpi,
  resolveMaxRasterImportDimension,
  computeCappedRasterImportDimensions,
} from '../utils/geoPdfRenderer';
import { saveMapToUnifiedCatalog, formatCatalogSizeBytes } from '../utils/mapStorage';
import {
  canAddRasterOverlayMap,
  openLicenseSettingsPanel,
} from '../services/licenseService';
import { ProUpgradeModal } from './LicenseModal';

interface RasterGeoreferencerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyGeoreferencedMap: (mapItem: MapCatalogItem) => void;
  existingWaypoints?: MapWaypoint[];
  currentDatum: GeodeticDatum;
}

/**
 * Formats total arc-seconds cleanly into DMS label (e.g. 07°39'30"S or 112°34'00"E)
 */
function formatArcSecondsToDmsLabel(totalArcSec: number, isLatitude: boolean): string {
  const dir = isLatitude ? (totalArcSec < 0 ? 'S' : 'N') : totalArcSec < 0 ? 'W' : 'E';
  const absSec = Math.round(Math.abs(totalArcSec));
  const deg = Math.floor(absSec / 3600);
  const rem = absSec % 3600;
  const min = Math.floor(rem / 60);
  const sec = rem % 60;
  const degStr = String(deg).padStart(isLatitude ? 2 : 3, '0');
  const minStr = String(min).padStart(2, '0');
  const secStr = String(sec).padStart(2, '0');
  return `${degStr}°${minStr}'${secStr}"${dir}`;
}

export const RasterGeoreferencerModal: React.FC<RasterGeoreferencerModalProps> = ({
  isOpen,
  onClose,
  onApplyGeoreferencedMap,
  existingWaypoints = [],
  currentDatum,
}) => {
  // Raster Image State
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [mapTitle, setMapTitle] = useState<string>('Peta Raster Tergeoreferensi');
  const [datum, setDatum] = useState<GeodeticDatum>(currentDatum);
  const GEOREF_AUTOSAVE_KEY = 'landnav_georef_autosave_catalog_v1';
  const [autoSaveToCatalog, setAutoSaveToCatalog] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    try {
      const saved = window.localStorage.getItem(GEOREF_AUTOSAVE_KEY);
      if (saved === null) return true;
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const handleToggleAutoSaveToCatalog = (checked: boolean) => {
    setAutoSaveToCatalog(checked);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(GEOREF_AUTOSAVE_KEY, checked ? 'true' : 'false');
      }
    } catch {
      // ignore
    }
  };

  // Automatic & Manual UTM Zone State
  const [autoDetectUtm, setAutoDetectUtm] = useState<boolean>(true);
  const [utmZone, setUtmZone] = useState<number>(49);
  const [hemisphere, setHemisphere] = useState<'N' | 'S'>('S');
  const [detectedZoneInfo, setDetectedZoneInfo] = useState<UtmZoneDetectionResult>(() =>
    detectUtmZoneFromContext({ mapTitle: 'Claket 49S', fallbackZone: 49, fallbackHemisphere: 'S' })
  );

  // Nominal pixels per km for 1-point GCP initial grid preview (default 314.82 px/km = 200 DPI 1:25.000)
  const [nominalPixelsPerKm, setNominalPixelsPerKm] = useState<number>(314.82);

  // Dual-Screen Canvas Viewport Transform & 1:1 Dynamic Sizing
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const comparisonContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const comparisonCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 520, h: 480 });
  const [comparisonCanvasSize, setComparisonCanvasSize] = useState<{ w: number; h: number }>({
    w: 520,
    h: 480,
  });

  const [canvasScale, setCanvasScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseDownCanvasPosRef = useRef<{ x: number; y: number; isDrag: boolean } | null>(null);

  // Interactive Canvas Tool Mode: 'pin' (Place / Edit / Drag GCP) vs 'pan' (Drag & Zoom Map)
  const [canvasToolMode, setCanvasToolMode] = useState<'pin' | 'pan'>('pin');

  // Ground Control Points (GCP) & Edit GCP State
  const [gcpList, setGcpList] = useState<GroundControlPoint[]>([]);
  const [activeGcpId, setActiveGcpId] = useState<string | null>(null);
  const [editingGcpId, setEditingGcpId] = useState<string | null>(null);
  const [draggingGcpId, setDraggingGcpId] = useState<string | null>(null);

  // New / Edit Point Dialog / Input Drawer
  const [isAddingPoint, setIsAddingPoint] = useState<boolean>(false);
  const [newPixel, setNewPixel] = useState<{ x: number; y: number } | null>(null);
  const [coordInputMode, setCoordInputMode] = useState<'UTM' | 'DMS' | 'DD'>('UTM');

  // Comparison & Source Screen Graticule Mode: 'UTM' (Easting/Northing) vs 'DMS' (Geografis Lat/Lon)
  const [comparisonGridMode, setComparisonGridMode] = useState<'UTM' | 'DMS'>('UTM');
  const [showGraticuleOnScreen1, setShowGraticuleOnScreen1] = useState<boolean>(true);
  const [utmGridInterval, setUtmGridInterval] = useState<number>(1000);
  const [dmsGridIntervalSec, setDmsGridIntervalSec] = useState<number>(30);

  // Magnetic / Snap Cursor to Graticule State (Layar 1 & Layar 2) + Precision Loupe
  const [magneticSnapEnabled, setMagneticSnapEnabled] = useState<boolean>(true);
  const [snapRadiusPx, setSnapRadiusPx] = useState<number>(28);
  const [showMagnifierLoupe, setShowMagnifierLoupe] = useState<boolean>(true);
  const [activeSnapInfo, setActiveSnapInfo] = useState<{
    screen: 1 | 2;
    rawCanvasX: number;
    rawCanvasY: number;
    snap: GraticuleSnapResult;
  } | null>(null);

  // Screen 2 Validation State: tracks whether a pending GCP on Layar 1 or saved GCP is awaiting click/touch confirmation on Layar 2
  const [awaitingScreen2Validation, setAwaitingScreen2Validation] = useState<boolean>(false);
  const [pendingSnappedOnScreen1, setPendingSnappedOnScreen1] = useState<boolean>(false);

  // Input fields for UTM
  const [inputEasting, setInputEasting] = useState<string>('673000');
  const [inputNorthing, setInputNorthing] = useState<string>('9148000');
  const [inputLabel, setInputLabel] = useState<string>('');

  // Input fields for DMS
  const [latDeg, setLatDeg] = useState<string>('7');
  const [latMin, setLatMin] = useState<string>('39');
  const [latSec, setLatSec] = useState<string>('20.0');
  const [latDir, setLatDir] = useState<'N' | 'S'>('S');

  const [lonDeg, setLonDeg] = useState<string>('112');
  const [lonMin, setLonMin] = useState<string>('34');
  const [lonSec, setLonSec] = useState<string>('15.0');
  const [lonDir, setLonDir] = useState<'E' | 'W'>('E');

  // Input fields for Decimal Degrees
  const [inputLatDd, setInputLatDd] = useState<string>('-7.6558');
  const [inputLonDd, setInputLonDd] = useState<string>('112.5708');

  // Hover pixel & projected coordinate telemetry
  const [hoverPixel, setHoverPixel] = useState<{ x: number; y: number } | null>(null);
  const [activeHoverScreen, setActiveHoverScreen] = useState<1 | 2>(1);
  const [comparisonHoverCoord, setComparisonHoverCoord] = useState<{
    easting: number;
    northing: number;
    lat: number;
    lon: number;
  } | null>(null);

  // Status message
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isProLimitModalOpen, setIsProLimitModalOpen] = useState<boolean>(false);

  // Load image object
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  // Sync comparisonGridMode automatically when user switches coordinate input format
  const handleSelectCoordInputMode = (mode: 'UTM' | 'DMS' | 'DD') => {
    setCoordInputMode(mode);
    if (mode === 'UTM') {
      setComparisonGridMode('UTM');
    } else {
      setComparisonGridMode('DMS');
    }
  };

  // Automatic UTM Zone Detection Effect
  useEffect(() => {
    if (!autoDetectUtm) return;

    let latForDetect: number | undefined;
    let lonForDetect: number | undefined;
    let eastingForDetect: number | undefined;
    let northingForDetect: number | undefined;

    if (coordInputMode === 'DMS') {
      const dL = parseFloat(latDeg);
      const mL = parseFloat(latMin) || 0;
      const sL = parseFloat(latSec) || 0;
      const dB = parseFloat(lonDeg);
      const mB = parseFloat(lonMin) || 0;
      const sB = parseFloat(lonSec) || 0;
      if (!isNaN(dL) && !isNaN(dB)) {
        latForDetect = dmsComponentsToDecimal(dL, mL, sL, latDir);
        lonForDetect = dmsComponentsToDecimal(dB, mB, sB, lonDir);
      }
    } else if (coordInputMode === 'DD') {
      const latVal = parseFloat(inputLatDd);
      const lonVal = parseFloat(inputLonDd);
      if (!isNaN(latVal) && !isNaN(lonVal)) {
        latForDetect = latVal;
        lonForDetect = lonVal;
      }
    } else if (coordInputMode === 'UTM') {
      const eVal = parseFloat(inputEasting);
      const nVal = parseFloat(inputNorthing);
      if (!isNaN(eVal)) eastingForDetect = eVal;
      if (!isNaN(nVal)) northingForDetect = nVal;
    }

    // Also check latest GCP if available
    if (latForDetect === undefined && gcpList.length > 0) {
      const lastGcp = gcpList[gcpList.length - 1];
      if (lastGcp.lat !== undefined && lastGcp.lon !== undefined) {
        latForDetect = lastGcp.lat;
        lonForDetect = lastGcp.lon;
      }
      if (lastGcp.utmNorthing !== undefined) {
        northingForDetect = lastGcp.utmNorthing;
      }
    }

    const detected = detectUtmZoneFromContext({
      lat: latForDetect,
      lon: lonForDetect,
      easting: eastingForDetect,
      northing: northingForDetect,
      mapTitle,
      fallbackZone: utmZone,
      fallbackHemisphere: hemisphere,
    });

    setDetectedZoneInfo(detected);
    if (detected.zone !== utmZone) setUtmZone(detected.zone);
    if (detected.hemisphere !== hemisphere) setHemisphere(detected.hemisphere);
  }, [
    autoDetectUtm,
    coordInputMode,
    latDeg,
    latMin,
    latSec,
    latDir,
    lonDeg,
    lonMin,
    lonSec,
    lonDir,
    inputLatDd,
    inputLonDd,
    inputEasting,
    inputNorthing,
    mapTitle,
    gcpList,
    utmZone,
    hemisphere,
  ]);

  // Sync both Layar 1 and Layar 2 canvas internal resolutions 1:1 with their DOM containers
  useEffect(() => {
    if (!isOpen) return;
    const container1 = viewportContainerRef.current;
    const container2 = comparisonContainerRef.current;

    const updateSizes = () => {
      if (container1) {
        const r1 = container1.getBoundingClientRect();
        if (r1.width > 0 && r1.height > 0) {
          setCanvasSize({ w: Math.round(r1.width), h: Math.round(r1.height) });
        }
      }
      if (container2) {
        const r2 = container2.getBoundingClientRect();
        if (r2.width > 0 && r2.height > 0) {
          setComparisonCanvasSize({ w: Math.round(r2.width), h: Math.round(r2.height) });
        }
      }
    };

    updateSizes();
    const observer = new ResizeObserver(updateSizes);
    if (container1) observer.observe(container1);
    if (container2) observer.observe(container2);
    window.addEventListener('resize', updateSizes);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSizes);
    };
  }, [isOpen, loadedImage]);

  const fitImageToViewport = useCallback((imgW: number, imgH: number) => {
    const container = viewportContainerRef.current;
    const viewW = container ? container.clientWidth || 480 : 480;
    const viewH = container ? container.clientHeight || 460 : 460;
    const scaleX = (viewW - 32) / (imgW || 1);
    const scaleY = (viewH - 32) / (imgH || 1);
    const fitScale = Math.max(0.05, Math.min(1.5, Math.min(scaleX, scaleY)));
    setCanvasScale(Number(fitScale.toFixed(3)));
    setPanOffset({
      x: Math.round((viewW - imgW * fitScale) / 2),
      y: Math.round((viewH - imgH * fitScale) / 2),
    });
  }, []);

  useEffect(() => {
    if (!imageSrc) return;
    const img = new Image();
    img.onload = () => {
      setLoadedImage(img);
      setImageDimensions({ w: img.naturalWidth, h: img.naturalHeight });
      fitImageToViewport(img.naturalWidth, img.naturalHeight);
    };
    img.src = imageSrc;
  }, [imageSrc, fitImageToViewport]);

  // Handle Image / GeoPDF / GeoTIFF File Upload (Higher Resolution / No Compress)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageFile(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    const lowerName = file.name.toLowerCase();
    setGcpList([]);
    setNewPixel(null);
    setIsAddingPoint(false);
    setAwaitingScreen2Validation(false);

    try {
      if (lowerName.endsWith('.pdf')) {
        const defaultDpi = resolveDefaultRasterImportDpi();
        setStatusMessage(`⏳ Merender GeoPDF pada ${defaultDpi} DPI...`);
        const res = await renderPdfFileToRaster(file, defaultDpi, (msg) => setStatusMessage(msg));
        setImageSrc(res.imageSrc);
        setMapTitle(`GeoPDF - ${cleanTitle}`);
        setNominalPixelsPerKm(res.calibration.pixelsPerKm);
        setStatusMessage(
          `✓ GeoPDF "${file.name}" dirender (${res.width}×${res.height} px • ${res.renderDpi} DPI). Klik titik pada Layar 1 lalu validasi di Layar 2.`
        );
      } else if (lowerName.endsWith('.tif') || lowerName.endsWith('.tiff')) {
        setStatusMessage('⏳ Mendekode piksel asli GeoTIFF 1:1 (Tanpa Kompresi)...');
        const res = await renderGeoTiffFileToRaster(file, (msg) => setStatusMessage(msg));
        setImageSrc(res.imageSrc);
        setMapTitle(`GeoTIFF - ${cleanTitle}`);
        setNominalPixelsPerKm(res.calibration.pixelsPerKm);
        setStatusMessage(
          `✓ GeoTIFF "${file.name}" didekode 1:1 tanpa kompresi (${res.width}×${res.height} px). Klik titik pada Layar 1 lalu validasi di Layar 2.`
        );
      } else {
        if (imageSrc?.startsWith('blob:')) {
          revokeBlobUrlSafely(imageSrc);
        }
        const url = URL.createObjectURL(file);
        registerSessionBlobUrl(url);
        setImageSrc(url);
        setMapTitle(`Peta Raster - ${cleanTitle}`);
        setStatusMessage(
          '✓ Gambar raster resolusi penuh dimuat. Klik titik pada Layar 1 untuk memunculkan Gratikule di Layar 1 & 2, lalu klik/sentuh di Layar 2 untuk konfirmasi validasi GCP.'
        );
      }
    } catch (err: any) {
      setStatusMessage(`⚠ Gagal memuat berkas: ${err?.message || 'Format tidak didukung'}`);
    }
  };

  const handleCancelAndAbortStudio = useCallback(() => {
    const cancelRes = computeGeoreferencingCancelState({
      activeCatalogMaps: getAllMaps(),
      stagedImageSources: [imageSrc],
    });
    for (const blobUrl of cancelRes.blobUrlsToRevoke) {
      revokeBlobUrlSafely(blobUrl);
    }
    setImageFile(null);
    setImageSrc(null);
    setGcpList([]);
    setNewPixel(null);
    setIsAddingPoint(false);
    setEditingGcpId(null);
    setActiveGcpId(null);
    setAwaitingScreen2Validation(false);
    setStatusMessage(null);
    onClose();
  }, [imageSrc, mapTitle, onClose]);

  // Load sample raster for quick testing
  const handleLoadSampleRaster = () => {
    if (imageSrc?.startsWith('blob:')) {
      revokeBlobUrlSafely(imageSrc);
    }
    setImageFile(null);
    setImageSrc('/assets/aistudio/claket_map.png');
    setMapTitle('Peta Raster Sampel - Claket 49S');
    setGcpList([]);
    setNewPixel(null);
    setIsAddingPoint(false);
    setAwaitingScreen2Validation(false);
    setStatusMessage(
      '✓ Peta raster sampel dimuat. Klik titik GCP pada Layar 1 untuk menampilkan Gratikule (UTM Easting/Northing atau Geografis Lat/Long) di Layar 1 & Layar 2, lalu klik/touch di Layar 2 sebagai konfirmasi GCP.'
    );
  };

  // Helper to resolve current input form coordinates into UTM Easting/Northing & Lat/Lon
  const resolveFormCoordinates = useCallback(() => {
    const isSouth = hemisphere === 'S';
    if (coordInputMode === 'UTM') {
      const eVal = parseFloat(inputEasting);
      const nVal = parseFloat(inputNorthing);
      const easting = !isNaN(eVal) ? eVal : 673000;
      const northing = !isNaN(nVal) ? nVal : 9148000;
      const ll = utmToLatLon(easting, northing, utmZone, isSouth, datum);
      return { easting, northing, lat: ll.lat, lon: ll.lon };
    } else if (coordInputMode === 'DMS') {
      const degL = parseFloat(latDeg) || 7;
      const minL = parseFloat(latMin) || 39;
      const secL = parseFloat(latSec) || 20;
      const lat = dmsComponentsToDecimal(degL, minL, secL, latDir);
      const degB = parseFloat(lonDeg) || 112;
      const minB = parseFloat(lonMin) || 34;
      const secB = parseFloat(lonSec) || 15;
      const lon = dmsComponentsToDecimal(degB, minB, secB, lonDir);
      const [easting, northing] = latLonToUtm(lat, lon, utmZone, isSouth, datum);
      return { easting, northing, lat, lon };
    } else {
      const latVal = parseFloat(inputLatDd);
      const lonVal = parseFloat(inputLonDd);
      const lat = !isNaN(latVal) ? latVal : -7.6558;
      const lon = !isNaN(lonVal) ? lonVal : 112.5708;
      const [easting, northing] = latLonToUtm(lat, lon, utmZone, isSouth, datum);
      return { easting, northing, lat, lon };
    }
  }, [
    coordInputMode,
    inputEasting,
    inputNorthing,
    latDeg,
    latMin,
    latSec,
    latDir,
    lonDeg,
    lonMin,
    lonSec,
    lonDir,
    inputLatDd,
    inputLonDd,
    utmZone,
    hemisphere,
    datum,
  ]);

  // Solve Affine Geotransform (Active as soon as >= 1 GCP is saved)
  const activeGcps = useMemo(
    () =>
      gcpList.filter(
        (g) => g.active && g.utmEasting !== undefined && g.utmNorthing !== undefined
      ),
    [gcpList]
  );

  const affineModel = useMemo(
    () =>
      activeGcps.length >= 1
        ? solveAffineTransform(
            activeGcps.map((g) => ({
              pixelX: g.pixelX,
              pixelY: g.pixelY,
              utmEasting: g.utmEasting!,
              utmNorthing: g.utmNorthing!,
            })),
            nominalPixelsPerKm
          )
        : null,
    [activeGcps, nominalPixelsPerKm]
  );

  // Effective Affine Model: Active immediately when >= 1 GCP is saved OR when a point is clicked on Layar 1 (newPixel)
  const effectiveAffineModel: AffineModel | null = useMemo(() => {
    if (affineModel) return affineModel;
    if (newPixel) {
      const resolved = resolveFormCoordinates();
      return solveAffineTransform(
        [
          {
            pixelX: newPixel.x,
            pixelY: newPixel.y,
            utmEasting: resolved.easting,
            utmNorthing: resolved.northing,
          },
        ],
        nominalPixelsPerKm
      );
    }
    return null;
  }, [affineModel, newPixel, resolveFormCoordinates, nominalPixelsPerKm]);

  // Automatic Grid Convergence (γ) calculated at the center of the georeferenced raster
  const georefConvergenceInfo = useMemo(() => {
    if (!effectiveAffineModel) return null;
    const cx = imageDimensions.w > 0 ? imageDimensions.w / 2 : activeGcps[0]?.pixelX || newPixel?.x || 0;
    const cy = imageDimensions.h > 0 ? imageDimensions.h / 2 : activeGcps[0]?.pixelY || newPixel?.y || 0;
    const [cE, cN] = pixelToUtmFromAffine(cx, cy, effectiveAffineModel);
    const ll = utmToLatLon(cE, cN, utmZone, hemisphere === 'S', datum);
    return calculateGridConvergence(ll.lat, ll.lon, utmZone, 0.7833);
  }, [effectiveAffineModel, imageDimensions, activeGcps, newPixel, utmZone, hemisphere, datum]);

  // Convert browser clientX/clientY to exact logical Canvas & Raster Image pixel coordinates (Zero deviation)
  const getCanvasAndImageCoords = useCallback(
    (clientX: number, clientY: number, targetCanvas: HTMLCanvasElement | null = canvasRef.current) => {
      if (!targetCanvas) return null;
      const rect = targetCanvas.getBoundingClientRect();
      const logicalW = targetCanvas === comparisonCanvasRef.current ? comparisonCanvasSize.w : canvasSize.w;
      const logicalH = targetCanvas === comparisonCanvasRef.current ? comparisonCanvasSize.h : canvasSize.h;
      const scaleX = logicalW / (rect.width || 1);
      const scaleY = logicalH / (rect.height || 1);

      const canvasX = (clientX - rect.left) * scaleX;
      const canvasY = (clientY - rect.top) * scaleY;

      const rawImgX = (canvasX - panOffset.x) / canvasScale;
      const rawImgY = (canvasY - panOffset.y) / canvasScale;

      const imgX = Number(rawImgX.toFixed(1));
      const imgY = Number(rawImgY.toFixed(1));

      return { canvasX, canvasY, imgX, imgY };
    },
    [panOffset, canvasScale, canvasSize.w, canvasSize.h, comparisonCanvasSize.w, comparisonCanvasSize.h]
  );

  // Shared helper to draw a compact, fixed-screen-size precision GCP crosshair marker
  const drawPrecisionMarker = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      screenX: number,
      screenY: number,
      color: string,
      fillRgba: string,
      label?: string,
      isSelected?: boolean,
      isPending?: boolean
    ) => {
      ctx.save();

      // Fixed small outer circle (radius 5px = 10px diameter on screen at ANY zoom level)
      const ringRadius = isSelected ? 6 : 5;
      ctx.beginPath();
      ctx.arc(screenX, screenY, ringRadius, 0, 2 * Math.PI);
      ctx.fillStyle = fillRgba;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 1.75 : 1.5;
      if (isPending) {
        ctx.setLineDash([3, 2]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Precision hairline crosshair ticks with a 2.5px center gap so the exact map pixel stays visible
      const gap = 2.5;
      const tickLen = isSelected ? 10 : 8.5;
      ctx.beginPath();
      ctx.moveTo(screenX - tickLen, screenY);
      ctx.lineTo(screenX - gap, screenY);
      ctx.moveTo(screenX + gap, screenY);
      ctx.lineTo(screenX + tickLen, screenY);
      ctx.moveTo(screenX, screenY - tickLen);
      ctx.lineTo(screenX, screenY - gap);
      ctx.moveTo(screenX, screenY + gap);
      ctx.lineTo(screenX, screenY + tickLen);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Exact 1.5px center pinpoint dot right on the clicked coordinate
      ctx.beginPath();
      ctx.arc(screenX, screenY, 1.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Compact fixed-size label pill
      if (label) {
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        const textW = ctx.measureText(label).width;
        const padX = 4;
        const boxH = 15;
        const badgeX = Math.round(screenX + 8);
        const badgeY = Math.round(screenY - 8);

        ctx.fillStyle = isSelected ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY - boxH + 3, textW + padX * 2, boxH, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, badgeX + padX, badgeY);
      }

      ctx.restore();
    },
    []
  );

  // ============================================================================
  // SHARED HELPER: DRAW GRATICULE (UTM EASTING/NORTHING OR GEOGRAFIS LAT/LONG)
  // + INTERSECTION NODES + MAGNETIC SNAP INDICATOR + 4x PRECISION MAGNIFIER LOUPE
  // ============================================================================
  const drawGraticuleAndSnapOverlay = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      modelToUse: AffineModel | null,
      screenIndex: 1 | 2
    ) => {
      if (!modelToUse || imageDimensions.w <= 0 || imageDimensions.h <= 0) return;

      const imgW = imageDimensions.w;
      const imgH = imageDimensions.h;
      const isScreen1 = screenIndex === 1;

      const cornersPx: [number, number][] = [
        [0, 0],
        [imgW, 0],
        [imgW, imgH],
        [0, imgH],
      ];
      const cornersUtm = cornersPx.map(([px, py]) => pixelToUtmFromAffine(px, py, modelToUse));
      const minE = Math.min(...cornersUtm.map((c) => c[0]));
      const maxE = Math.max(...cornersUtm.map((c) => c[0]));
      const minN = Math.min(...cornersUtm.map((c) => c[1]));
      const maxN = Math.max(...cornersUtm.map((c) => c[1]));

      const clipLeft = Math.max(0, panOffset.x);
      const clipTop = Math.max(0, panOffset.y);

      if (comparisonGridMode === 'UTM') {
        // ====================================================================
        // MODE A: GRATICULE EASTING & NORTHING (UTM)
        // ====================================================================
        const intervalMeters = utmGridInterval;
        const startE = Math.floor(minE / intervalMeters) * intervalMeters;
        const endE = Math.ceil(maxE / intervalMeters) * intervalMeters;
        const startN = Math.floor(minN / intervalMeters) * intervalMeters;
        const endN = Math.ceil(maxN / intervalMeters) * intervalMeters;

        const countE = Math.round((endE - startE) / intervalMeters);
        const countN = Math.round((endN - startN) / intervalMeters);

        ctx.save();
        if (countE > 0 && countE <= 160) {
          for (let e = startE; e <= endE; e += intervalMeters) {
            const [px1, py1] = utmToPixelFromAffine(e, maxN, modelToUse);
            const [px2, py2] = utmToPixelFromAffine(e, minN, modelToUse);
            const sx1 = panOffset.x + px1 * canvasScale;
            const sy1 = panOffset.y + py1 * canvasScale;
            const sx2 = panOffset.x + px2 * canvasScale;
            const sy2 = panOffset.y + py2 * canvasScale;

            const isSnappedLine =
              magneticSnapEnabled &&
              activeSnapInfo?.snap.snapped &&
              Math.abs(activeSnapInfo.snap.utmEasting - e) < 0.5;

            ctx.beginPath();
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(sx2, sy2);
            ctx.strokeStyle = isSnappedLine
              ? 'rgba(244, 63, 94, 0.96)'
              : isScreen1
              ? 'rgba(16, 185, 129, 0.68)'
              : 'rgba(16, 185, 129, 0.9)';
            ctx.lineWidth = isSnappedLine ? 2.2 : isScreen1 ? 1.15 : 1.45;
            if (isScreen1 && !isSnappedLine) {
              ctx.setLineDash([6, 3]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            if (sx1 >= -20 && sx1 <= w + 20) {
              const labelY = Math.max(18, Math.min(h - 24, Math.max(clipTop + 14, 18)));
              const t = sy2 !== sy1 ? (labelY - sy1) / (sy2 - sy1) : 0;
              const labelX = sx1 + t * (sx2 - sx1);
              const karvakDigits = String(Math.floor((e % 100000) / 1000)).padStart(2, '0');
              const labelText = `${e}mE (${karvakDigits})`;

              ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              const tw = ctx.measureText(labelText).width;
              ctx.fillStyle = isSnappedLine ? 'rgba(136, 19, 55, 0.95)' : 'rgba(6, 78, 59, 0.92)';
              ctx.strokeStyle = isSnappedLine ? '#fb7185' : '#10b981';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(labelX - tw / 2 - 4, labelY - 10, tw + 8, 14, 3);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = '#ecfdf5';
              ctx.fillText(labelText, labelX - tw / 2, labelY);
            }
          }
        }

        if (countN > 0 && countN <= 160) {
          for (let n = startN; n <= endN; n += intervalMeters) {
            const [px1, py1] = utmToPixelFromAffine(minE, n, modelToUse);
            const [px2, py2] = utmToPixelFromAffine(maxE, n, modelToUse);
            const sx1 = panOffset.x + px1 * canvasScale;
            const sy1 = panOffset.y + py1 * canvasScale;
            const sx2 = panOffset.x + px2 * canvasScale;
            const sy2 = panOffset.y + py2 * canvasScale;

            const isSnappedLine =
              magneticSnapEnabled &&
              activeSnapInfo?.snap.snapped &&
              Math.abs(activeSnapInfo.snap.utmNorthing - n) < 0.5;

            ctx.beginPath();
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(sx2, sy2);
            ctx.strokeStyle = isSnappedLine
              ? 'rgba(244, 63, 94, 0.96)'
              : isScreen1
              ? 'rgba(16, 185, 129, 0.68)'
              : 'rgba(16, 185, 129, 0.9)';
            ctx.lineWidth = isSnappedLine ? 2.2 : isScreen1 ? 1.15 : 1.45;
            if (isScreen1 && !isSnappedLine) {
              ctx.setLineDash([6, 3]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            if (sy1 >= 34 && sy1 <= h - 20) {
              const labelX = Math.max(8, Math.min(w - 90, Math.max(clipLeft + 6, 8)));
              const t = sx2 !== sx1 ? (labelX - sx1) / (sx2 - sx1) : 0;
              const labelY = sy1 + t * (sy2 - sy1);
              if (labelY < 34 || labelY > h - 20) continue;
              const karvakDigits = String(Math.floor((n % 100000) / 1000)).padStart(2, '0');
              const labelText = `${n}mN (${karvakDigits})`;

              ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              const tw = ctx.measureText(labelText).width;
              ctx.fillStyle = isSnappedLine ? 'rgba(136, 19, 55, 0.95)' : 'rgba(6, 78, 59, 0.92)';
              ctx.strokeStyle = isSnappedLine ? '#fb7185' : '#10b981';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(labelX, labelY - 10, tw + 8, 14, 3);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = '#ecfdf5';
              ctx.fillText(labelText, labelX + 4, labelY);
            }
          }
        }

        // Draw 4-way UTM Graticule Intersection Snap Nodes (┼)
        if (countE > 0 && countE <= 50 && countN > 0 && countN <= 50) {
          for (let e = startE; e <= endE; e += intervalMeters) {
            for (let n = startN; n <= endN; n += intervalMeters) {
              const [px, py] = utmToPixelFromAffine(e, n, modelToUse);
              const sx = panOffset.x + px * canvasScale;
              const sy = panOffset.y + py * canvasScale;
              if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;

              ctx.beginPath();
              ctx.arc(sx, sy, 3, 0, 2 * Math.PI);
              ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
              ctx.fill();
              ctx.strokeStyle = '#34d399';
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      } else {
        // ====================================================================
        // MODE B: GRATICULE LONGITUDE & LATITUDE (GEOGRAFIS DMS / DD)
        // ====================================================================
        const isSouth = hemisphere === 'S';
        const cornersLatLon = cornersUtm.map(([e, n]) =>
          utmToLatLon(e, n, utmZone, isSouth, datum)
        );
        const minLat = Math.min(...cornersLatLon.map((c) => c.lat));
        const maxLat = Math.max(...cornersLatLon.map((c) => c.lat));
        const minLon = Math.min(...cornersLatLon.map((c) => c.lon));
        const maxLon = Math.max(...cornersLatLon.map((c) => c.lon));

        const stepSec = dmsGridIntervalSec;
        const startLonSec = Math.floor((minLon * 3600) / stepSec) * stepSec;
        const endLonSec = Math.ceil((maxLon * 3600) / stepSec) * stepSec;
        const startLatSec = Math.floor((minLat * 3600) / stepSec) * stepSec;
        const endLatSec = Math.ceil((maxLat * 3600) / stepSec) * stepSec;

        const countLon = Math.round((endLonSec - startLonSec) / stepSec);
        const countLat = Math.round((endLatSec - startLatSec) / stepSec);

        ctx.save();
        if (countLon > 0 && countLon <= 160) {
          for (let lonSec = startLonSec; lonSec <= endLonSec; lonSec += stepSec) {
            const lonDegVal = lonSec / 3600;
            const [e1, n1] = latLonToUtm(maxLat, lonDegVal, utmZone, isSouth, datum);
            const [e2, n2] = latLonToUtm(minLat, lonDegVal, utmZone, isSouth, datum);
            const [px1, py1] = utmToPixelFromAffine(e1, n1, modelToUse);
            const [px2, py2] = utmToPixelFromAffine(e2, n2, modelToUse);

            const sx1 = panOffset.x + px1 * canvasScale;
            const sy1 = panOffset.y + py1 * canvasScale;
            const sx2 = panOffset.x + px2 * canvasScale;
            const sy2 = panOffset.y + py2 * canvasScale;

            const isSnappedLine =
              magneticSnapEnabled &&
              activeSnapInfo?.snap.snapped &&
              Math.abs(activeSnapInfo.snap.lon * 3600 - lonSec) < 0.5;

            ctx.beginPath();
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(sx2, sy2);
            ctx.strokeStyle = isSnappedLine
              ? 'rgba(244, 63, 94, 0.96)'
              : isScreen1
              ? 'rgba(56, 189, 248, 0.68)'
              : 'rgba(56, 189, 248, 0.9)';
            ctx.lineWidth = isSnappedLine ? 2.2 : isScreen1 ? 1.15 : 1.45;
            if (isScreen1 && !isSnappedLine) {
              ctx.setLineDash([6, 3]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            if (sx1 >= -20 && sx1 <= w + 20) {
              const labelY = Math.max(18, Math.min(h - 24, Math.max(clipTop + 14, 18)));
              const t = sy2 !== sy1 ? (labelY - sy1) / (sy2 - sy1) : 0;
              const labelX = sx1 + t * (sx2 - sx1);
              const labelText = formatArcSecondsToDmsLabel(lonSec, false);

              ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              const tw = ctx.measureText(labelText).width;
              ctx.fillStyle = isSnappedLine ? 'rgba(136, 19, 55, 0.95)' : 'rgba(12, 74, 110, 0.92)';
              ctx.strokeStyle = isSnappedLine ? '#fb7185' : '#38bdf8';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(labelX - tw / 2 - 4, labelY - 10, tw + 8, 14, 3);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = '#f0f9ff';
              ctx.fillText(labelText, labelX - tw / 2, labelY);
            }
          }
        }

        if (countLat > 0 && countLat <= 160) {
          for (let latSec = startLatSec; latSec <= endLatSec; latSec += stepSec) {
            const latDegVal = latSec / 3600;
            const [e1, n1] = latLonToUtm(latDegVal, minLon, utmZone, isSouth, datum);
            const [e2, n2] = latLonToUtm(latDegVal, maxLon, utmZone, isSouth, datum);
            const [px1, py1] = utmToPixelFromAffine(e1, n1, modelToUse);
            const [px2, py2] = utmToPixelFromAffine(e2, n2, modelToUse);

            const sx1 = panOffset.x + px1 * canvasScale;
            const sy1 = panOffset.y + py1 * canvasScale;
            const sx2 = panOffset.x + px2 * canvasScale;
            const sy2 = panOffset.y + py2 * canvasScale;

            const isSnappedLine =
              magneticSnapEnabled &&
              activeSnapInfo?.snap.snapped &&
              Math.abs(activeSnapInfo.snap.lat * 3600 - latSec) < 0.5;

            ctx.beginPath();
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(sx2, sy2);
            ctx.strokeStyle = isSnappedLine
              ? 'rgba(244, 63, 94, 0.96)'
              : isScreen1
              ? 'rgba(56, 189, 248, 0.68)'
              : 'rgba(56, 189, 248, 0.9)';
            ctx.lineWidth = isSnappedLine ? 2.2 : isScreen1 ? 1.15 : 1.45;
            if (isScreen1 && !isSnappedLine) {
              ctx.setLineDash([6, 3]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            if (sy1 >= 34 && sy1 <= h - 20) {
              const labelX = Math.max(8, Math.min(w - 90, Math.max(clipLeft + 6, 8)));
              const t = sx2 !== sx1 ? (labelX - sx1) / (sx2 - sx1) : 0;
              const labelY = sy1 + t * (sy2 - sy1);
              if (labelY < 34 || labelY > h - 20) continue;
              const labelText = formatArcSecondsToDmsLabel(latSec, true);

              ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              const tw = ctx.measureText(labelText).width;
              ctx.fillStyle = isSnappedLine ? 'rgba(136, 19, 55, 0.95)' : 'rgba(12, 74, 110, 0.92)';
              ctx.strokeStyle = isSnappedLine ? '#fb7185' : '#38bdf8';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(labelX, labelY - 10, tw + 8, 14, 3);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = '#f0f9ff';
              ctx.fillText(labelText, labelX + 4, labelY);
            }
          }
        }

        // Draw 4-way Geografis Graticule Intersection Snap Nodes (┼)
        if (countLon > 0 && countLon <= 50 && countLat > 0 && countLat <= 50) {
          for (let lonSec = startLonSec; lonSec <= endLonSec; lonSec += stepSec) {
            for (let latSec = startLatSec; latSec <= endLatSec; latSec += stepSec) {
              const [e, n] = latLonToUtm(latSec / 3600, lonSec / 3600, utmZone, isSouth, datum);
              const [px, py] = utmToPixelFromAffine(e, n, modelToUse);
              const sx = panOffset.x + px * canvasScale;
              const sy = panOffset.y + py * canvasScale;
              if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;

              ctx.beginPath();
              ctx.arc(sx, sy, 3, 0, 2 * Math.PI);
              ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
              ctx.fill();
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // ======================================================================
      // MAGNETIC SNAP CURSOR VISUAL INDICATOR (ON BOTH LAYAR 1 AND LAYAR 2)
      // ======================================================================
      if (magneticSnapEnabled && activeSnapInfo && activeSnapInfo.snap.snapped) {
        const { snap, rawCanvasX, rawCanvasY, screen } = activeSnapInfo;
        const sx = panOffset.x + snap.imgX * canvasScale;
        const sy = panOffset.y + snap.imgY * canvasScale;

        ctx.save();
        // Capture radius circle on active screen
        if (screen === screenIndex) {
          ctx.beginPath();
          ctx.arc(sx, sy, snapRadiusPx, 0, 2 * Math.PI);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Magnetic pull vector from raw cursor to snapped graticule point
          ctx.beginPath();
          ctx.moveTo(rawCanvasX, rawCanvasY);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // High-precision Diamond Snap Target (◆)
        const dSize = 7;
        ctx.beginPath();
        ctx.moveTo(sx, sy - dSize);
        ctx.lineTo(sx + dSize, sy);
        ctx.lineTo(sx, sy + dSize);
        ctx.lineTo(sx - dSize, sy);
        ctx.closePath();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Center pinpoint dot
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Floating Magnetic Snap Badge on active screen
        if (screen === screenIndex) {
          const badgeText = `[MAGNET] ${snap.snapLabel}`;
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          const tw = ctx.measureText(badgeText).width;
          const bx = Math.max(8, Math.min(w - tw - 18, sx + 10));
          const by = Math.max(24, Math.min(h - 16, sy - 12));

          ctx.fillStyle = 'rgba(136, 19, 55, 0.94)';
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by - 12, tw + 12, 16, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fff1f2';
          ctx.fillText(badgeText, bx + 6, by);
        }
        ctx.restore();
      }
    },
    [
      imageDimensions,
      panOffset,
      canvasScale,
      comparisonGridMode,
      utmGridInterval,
      dmsGridIntervalSec,
      magneticSnapEnabled,
      activeSnapInfo,
      snapRadiusPx,
      hemisphere,
      utmZone,
      datum,
    ]
  );

  // ============================================================================
  // SHARED HELPER: 4× PRECISION MAGNIFIER LOUPE FOR HIGH-ACCURACY GCP CLICKS
  // ============================================================================
  const drawPrecisionLoupe = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, screenIndex: 1 | 2) => {
      if (
        !showMagnifierLoupe ||
        !loadedImage ||
        !hoverPixel ||
        canvasToolMode !== 'pin' ||
        activeHoverScreen !== screenIndex
      ) {
        return;
      }

      const loupeSize = 112;
      const zoomMult = 4;
      const cursorSx = panOffset.x + hoverPixel.x * canvasScale;
      const cursorSy = panOffset.y + hoverPixel.y * canvasScale;

      // Place loupe in top-right corner, or top-left if cursor is near top-right
      const isCursorNearTopRight = cursorSx > w - loupeSize - 36 && cursorSy < loupeSize + 48;
      const lx = isCursorNearTopRight ? 12 : w - loupeSize - 12;
      const ly = 36;

      ctx.save();
      // Outer frame shadow & border
      ctx.fillStyle = 'rgba(2, 6, 23, 0.95)';
      ctx.strokeStyle = activeSnapInfo?.snap.snapped ? '#fb7185' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, loupeSize, loupeSize + 20, 8);
      ctx.fill();
      ctx.stroke();

      // Clip image viewport inside loupe
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(lx + 2, ly + 2, loupeSize - 4, loupeSize - 4, 6);
      ctx.clip();

      const effectiveZoom = Math.max(1.5, canvasScale * zoomMult);
      const srcRadiusPx = (loupeSize - 4) / (2 * effectiveZoom);
      const sx = hoverPixel.x - srcRadiusPx;
      const sy = hoverPixel.y - srcRadiusPx;
      const sWidth = srcRadiusPx * 2;
      const sHeight = srcRadiusPx * 2;

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        loadedImage,
        sx,
        sy,
        sWidth,
        sHeight,
        lx + 2,
        ly + 2,
        loupeSize - 4,
        loupeSize - 4
      );

      // Loupe center reticle crosshair
      const cx = lx + loupeSize / 2;
      const cy = ly + loupeSize / 2;
      ctx.strokeStyle = activeSnapInfo?.snap.snapped ? '#fb7185' : '#fbbf24';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(lx + 6, cy);
      ctx.lineTo(cx - 5, cy);
      ctx.moveTo(cx + 5, cy);
      ctx.lineTo(lx + loupeSize - 6, cy);
      ctx.moveTo(cx, ly + 6);
      ctx.lineTo(cx, cy - 5);
      ctx.moveTo(cx, cy + 5);
      ctx.lineTo(cx, ly + loupeSize - 6);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Bottom readout inside loupe
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = activeSnapInfo?.snap.snapped ? '#fda4af' : '#bae6fd';
      const label = activeSnapInfo?.snap.snapped
        ? `SNAP (${hoverPixel.x},${hoverPixel.y})`
        : `LOUPE 4x (${hoverPixel.x},${hoverPixel.y})`;
      ctx.fillText(label, lx + 6, ly + loupeSize + 13);
      ctx.restore();
    },
    [
      showMagnifierLoupe,
      loadedImage,
      hoverPixel,
      canvasToolMode,
      activeHoverScreen,
      panOffset,
      canvasScale,
      activeSnapInfo,
    ]
  );

  // ============================================================================
  // RENDER LAYAR 1 (LEFT): SOURCE RASTER, GRATICULE & GCP PLACEMENT CANVAS
  // ============================================================================
  const drawSourceCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvasSize.w;
    const h = canvasSize.h;
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. Draw raster image in transformed space at Ultra-High Resolution
    ctx.save();
    ctx.imageSmoothingEnabled = canvasScale < 3.5;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(panOffset.x, panOffset.y);
    ctx.scale(canvasScale, canvasScale);
    ctx.drawImage(loadedImage, 0, 0);
    ctx.restore();

    // 2. When a GCP is established (or pending on Layar 1), draw Graticule + Magnetic Snap on Layar 1!
    if (showGraticuleOnScreen1 && effectiveAffineModel) {
      drawGraticuleAndSnapOverlay(ctx, w, h, effectiveAffineModel, 1);
    }

    // 3. Draw saved GCP Markers in 1:1 screen space
    gcpList.forEach((gcp, idx) => {
      const isSelected = gcp.id === activeGcpId;
      const sx = panOffset.x + gcp.pixelX * canvasScale;
      const sy = panOffset.y + gcp.pixelY * canvasScale;
      const validTag = gcp.validatedOnScreen2 ? ' [L2 VALID]' : '';
      const badgeText = `GCP ${idx + 1}${gcp.label ? `: ${gcp.label}` : ''}${validTag}`;

      drawPrecisionMarker(
        ctx,
        sx,
        sy,
        isSelected ? '#ef4444' : gcp.validatedOnScreen2 ? '#10b981' : '#f59e0b',
        isSelected
          ? 'rgba(239, 68, 68, 0.18)'
          : gcp.validatedOnScreen2
          ? 'rgba(16, 185, 129, 0.18)'
          : 'rgba(245, 158, 11, 0.14)',
        badgeText,
        isSelected,
        false
      );
    });

    // 4. Draw pending new GCP point in 1:1 screen space
    if (newPixel && !editingGcpId) {
      const sx = panOffset.x + newPixel.x * canvasScale;
      const sy = panOffset.y + newPixel.y * canvasScale;
      drawPrecisionMarker(
        ctx,
        sx,
        sy,
        '#38bdf8',
        'rgba(56, 189, 248, 0.2)',
        `Titik #${gcpList.length + 1} (Klik Layar 2 u/ Validasi)`,
        false,
        true
      );
    }

    // 5. Draw 4x Precision Magnifier Loupe on Layar 1
    drawPrecisionLoupe(ctx, w, h, 1);

    ctx.restore();
  }, [
    loadedImage,
    panOffset,
    canvasScale,
    gcpList,
    activeGcpId,
    newPixel,
    editingGcpId,
    canvasSize,
    showGraticuleOnScreen1,
    effectiveAffineModel,
    drawGraticuleAndSnapOverlay,
    drawPrecisionMarker,
    drawPrecisionLoupe,
  ]);

  // ============================================================================
  // RENDER LAYAR 2 (RIGHT): COMPARISON & VALIDATION CANVAS WITH GRATICULE + SNAP
  // ============================================================================
  const drawComparisonCanvas = useCallback(() => {
    const canvas = comparisonCanvasRef.current;
    if (!canvas || !loadedImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = comparisonCanvasSize.w;
    const h = comparisonCanvasSize.h;
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. Draw raster image synchronized with Layar 1 at Ultra-High Resolution
    ctx.save();
    ctx.imageSmoothingEnabled = canvasScale < 3.5;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(panOffset.x, panOffset.y);
    ctx.scale(canvasScale, canvasScale);
    ctx.drawImage(loadedImage, 0, 0);
    ctx.restore();

    // 2. Render Graticule (Easting/Northing if UTM, Lat/Long if Geografis) + Magnetic Snap on Layar 2
    if (effectiveAffineModel) {
      drawGraticuleAndSnapOverlay(ctx, w, h, effectiveAffineModel, 2);
    }

    // 3. Draw anchored GCP markers on Layar 2 with Validation Badge
    gcpList.forEach((gcp, idx) => {
      const isSelected = gcp.id === activeGcpId;
      const sx = panOffset.x + gcp.pixelX * canvasScale;
      const sy = panOffset.y + gcp.pixelY * canvasScale;
      const validSuffix = gcp.validatedOnScreen2 ? ' [VALID L2]' : ' [Klik u/ Validasi]';
      const coordLabel =
        comparisonGridMode === 'UTM' && gcp.utmEasting && gcp.utmNorthing
          ? `GCP ${idx + 1} (${Math.round(gcp.utmEasting)}E, ${Math.round(gcp.utmNorthing)}N)${validSuffix}`
          : gcp.lat !== undefined && gcp.lon !== undefined
          ? `GCP ${idx + 1} (${formatDMS(gcp.lat, true)})${validSuffix}`
          : `GCP ${idx + 1}${validSuffix}`;

      drawPrecisionMarker(
        ctx,
        sx,
        sy,
        isSelected ? '#ef4444' : gcp.validatedOnScreen2 ? '#10b981' : '#f59e0b',
        isSelected
          ? 'rgba(239, 68, 68, 0.2)'
          : gcp.validatedOnScreen2
          ? 'rgba(16, 185, 129, 0.2)'
          : 'rgba(245, 158, 11, 0.2)',
        coordLabel,
        isSelected,
        !gcp.validatedOnScreen2
      );
    });

    // 4. Draw pending GCP from Layar 1 on Layar 2 so user can click/touch on Layar 2 to validate & confirm it!
    if (newPixel && !editingGcpId) {
      const sx = panOffset.x + newPixel.x * canvasScale;
      const sy = panOffset.y + newPixel.y * canvasScale;

      // Outer validation target ring on Layar 2
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, 14, 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();

      drawPrecisionMarker(
        ctx,
        sx,
        sy,
        '#38bdf8',
        'rgba(56, 189, 248, 0.25)',
        `KLIK / SENTUH DI SINI: Konfirmasi GCP #${gcpList.length + 1}`,
        true,
        true
      );
    }

    // 5. Synchronized cursor crosshair on Layar 2
    if (hoverPixel) {
      const sx = panOffset.x + hoverPixel.x * canvasScale;
      const sy = panOffset.y + hoverPixel.y * canvasScale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Draw 4x Precision Magnifier Loupe on Layar 2
    drawPrecisionLoupe(ctx, w, h, 2);

    ctx.restore();
  }, [
    loadedImage,
    panOffset,
    canvasScale,
    effectiveAffineModel,
    comparisonGridMode,
    gcpList,
    activeGcpId,
    newPixel,
    editingGcpId,
    hoverPixel,
    comparisonCanvasSize,
    drawGraticuleAndSnapOverlay,
    drawPrecisionMarker,
    drawPrecisionLoupe,
  ]);

  useEffect(() => {
    drawSourceCanvas();
    drawComparisonCanvas();
  }, [drawSourceCanvas, drawComparisonCanvas]);

  // Start Editing an Existing GCP (populates form with all coordinates & enables direct pixel drag)
  const handleStartEditGcp = useCallback(
    (gcp: GroundControlPoint) => {
      setEditingGcpId(gcp.id);
      setActiveGcpId(gcp.id);
      setIsAddingPoint(true);
      setNewPixel({ x: gcp.pixelX, y: gcp.pixelY });
      setInputLabel(gcp.label || '');

      if (gcp.utmEasting !== undefined && gcp.utmNorthing !== undefined) {
        setInputEasting(String(Number(gcp.utmEasting.toFixed(2))));
        setInputNorthing(String(Number(gcp.utmNorthing.toFixed(2))));
      }

      const resolvedLatLon =
        gcp.lat !== undefined && gcp.lon !== undefined
          ? { lat: gcp.lat, lon: gcp.lon }
          : gcp.utmEasting !== undefined && gcp.utmNorthing !== undefined
          ? utmToLatLon(gcp.utmEasting, gcp.utmNorthing, utmZone, hemisphere === 'S', datum)
          : null;

      if (resolvedLatLon) {
        setInputLatDd(String(Number(resolvedLatLon.lat.toFixed(6))));
        setInputLonDd(String(Number(resolvedLatLon.lon.toFixed(6))));
        const latComp = decimalToDmsComponents(resolvedLatLon.lat, true);
        const lonComp = decimalToDmsComponents(resolvedLatLon.lon, false);
        setLatDeg(String(latComp.deg));
        setLatMin(String(latComp.min));
        setLatSec(String(latComp.sec));
        setLatDir(latComp.dir as 'N' | 'S');
        setLonDeg(String(lonComp.deg));
        setLonMin(String(lonComp.min));
        setLonSec(String(lonComp.sec));
        setLonDir(lonComp.dir as 'E' | 'W');
      }

      setStatusMessage(
        `Mode Edit GCP "${gcp.label}": Ubah nilai koordinat di formulir, geser langsung titik di kanvas, atau klik lokasi piksel baru.`
      );
    },
    [utmZone, hemisphere, datum]
  );

  // Center viewport on a specific GCP
  const handleCenterOnGcp = useCallback(
    (gcp: GroundControlPoint) => {
      setActiveGcpId(gcp.id);
      const centerX = canvasSize.w / 2;
      const centerY = canvasSize.h / 2;
      setPanOffset({
        x: centerX - gcp.pixelX * canvasScale,
        y: centerY - gcp.pixelY * canvasScale,
      });
    },
    [canvasSize, canvasScale]
  );

  // Toggle active status of a GCP
  const handleToggleGcpActive = (id: string) => {
    setGcpList((prev) =>
      prev.map((g) => (g.id === id ? { ...g, active: !g.active } : g))
    );
  };

  // Find if a screen coordinate hits an existing GCP marker (within 11px on screen)
  const findHitGcpAtCanvasPos = useCallback(
    (canvasX: number, canvasY: number): GroundControlPoint | null => {
      for (let i = gcpList.length - 1; i >= 0; i--) {
        const g = gcpList[i];
        const sx = panOffset.x + g.pixelX * canvasScale;
        const sy = panOffset.y + g.pixelY * canvasScale;
        if (Math.hypot(canvasX - sx, canvasY - sy) <= 11) {
          return g;
        }
      }
      return null;
    },
    [gcpList, panOffset, canvasScale]
  );

  // Helper to synchronize all coordinate input fields (UTM, DMS, DD) from Easting & Northing
  const syncFormFieldsFromUtm = useCallback(
    (eVal: number, nVal: number) => {
      const roundedE = Number(eVal.toFixed(2));
      const roundedN = Number(nVal.toFixed(2));
      setInputEasting(String(roundedE));
      setInputNorthing(String(roundedN));
      const ll = utmToLatLon(roundedE, roundedN, utmZone, hemisphere === 'S', datum);
      setInputLatDd(String(Number(ll.lat.toFixed(6))));
      setInputLonDd(String(Number(ll.lon.toFixed(6))));
      const latComp = decimalToDmsComponents(ll.lat, true);
      const lonComp = decimalToDmsComponents(ll.lon, false);
      setLatDeg(String(latComp.deg));
      setLatMin(String(latComp.min));
      setLatSec(String(latComp.sec));
      setLatDir(latComp.dir as 'N' | 'S');
      setLonDeg(String(lonComp.deg));
      setLonMin(String(lonComp.min));
      setLonSec(String(lonComp.sec));
      setLonDir(lonComp.dir as 'E' | 'W');
      return { easting: roundedE, northing: roundedN, lat: ll.lat, lon: ll.lon };
    },
    [utmZone, hemisphere, datum]
  );

  // Compute magnetic graticule snap for a given canvas coordinate on Layar 1 or Layar 2
  const evaluateMagneticSnapAt = useCallback(
    (canvasX: number, canvasY: number): GraticuleSnapResult | null => {
      if (!magneticSnapEnabled || !effectiveAffineModel) return null;
      const cursorImgX = (canvasX - panOffset.x) / canvasScale;
      const cursorImgY = (canvasY - panOffset.y) / canvasScale;
      return computeMagneticGraticuleSnap(
        cursorImgX,
        cursorImgY,
        effectiveAffineModel,
        comparisonGridMode,
        canvasScale,
        snapRadiusPx,
        {
          utmIntervalMeters: utmGridInterval,
          dmsIntervalArcSec: dmsGridIntervalSec,
          utmZone,
          isSouthHemi: hemisphere === 'S',
          datum,
        }
      );
    },
    [
      magneticSnapEnabled,
      effectiveAffineModel,
      panOffset,
      canvasScale,
      comparisonGridMode,
      utmZone,
      hemisphere,
      datum,
      snapRadiusPx,
      utmGridInterval,
      dmsGridIntervalSec,
    ]
  );

  // Save or Confirm GCP (with optional validatedOnScreen2 flag & custom pixel/coord override)
  const commitGcpPoint = useCallback(
    (options?: {
      validatedOnScreen2?: boolean;
      overridePixel?: { x: number; y: number };
      overrideUtm?: { easting: number; northing: number; lat: number; lon: number };
      snappedToGraticule?: boolean;
    }) => {
      const targetPixel = options?.overridePixel || newPixel;
      if (!targetPixel) return;

      let easting: number | undefined;
      let northing: number | undefined;
      let lat: number | undefined;
      let lon: number | undefined;
      let resolvedZone = utmZone;
      let resolvedHemi = hemisphere;

      if (options?.overrideUtm) {
        easting = options.overrideUtm.easting;
        northing = options.overrideUtm.northing;
        lat = options.overrideUtm.lat;
        lon = options.overrideUtm.lon;
      } else if (coordInputMode === 'UTM') {
        const eVal = parseFloat(inputEasting);
        const nVal = parseFloat(inputNorthing);
        if (isNaN(eVal) || isNaN(nVal)) {
          setStatusMessage('⚠ Masukkan angka koordinat Easting dan Northing yang valid!');
          return;
        }
        easting = eVal;
        northing = nVal;

        if (autoDetectUtm) {
          const det = detectUtmZoneFromContext({
            easting,
            northing,
            mapTitle,
            fallbackZone: utmZone,
            fallbackHemisphere: hemisphere,
          });
          resolvedZone = det.zone;
          resolvedHemi = det.hemisphere;
          setUtmZone(resolvedZone);
          setHemisphere(resolvedHemi);
          setDetectedZoneInfo(det);
        }

        const converted = utmToLatLon(easting, northing, resolvedZone, resolvedHemi === 'S', datum);
        lat = converted.lat;
        lon = converted.lon;
        setComparisonGridMode('UTM');
      } else if (coordInputMode === 'DMS') {
        const degL = parseFloat(latDeg) || 0;
        const minL = parseFloat(latMin) || 0;
        const secL = parseFloat(latSec) || 0;
        lat = dmsComponentsToDecimal(degL, minL, secL, latDir);

        const degB = parseFloat(lonDeg) || 0;
        const minB = parseFloat(lonMin) || 0;
        const secB = parseFloat(lonSec) || 0;
        lon = dmsComponentsToDecimal(degB, minB, secB, lonDir);

        if (autoDetectUtm) {
          const det = detectUtmZoneFromContext({ lat, lon, mapTitle });
          resolvedZone = det.zone;
          resolvedHemi = det.hemisphere;
          setUtmZone(resolvedZone);
          setHemisphere(resolvedHemi);
          setDetectedZoneInfo(det);
        }

        const [eVal, nVal] = latLonToUtm(lat, lon, resolvedZone, resolvedHemi === 'S', datum);
        easting = eVal;
        northing = nVal;
        setComparisonGridMode('DMS');
      } else if (coordInputMode === 'DD') {
        const latVal = parseFloat(inputLatDd);
        const lonVal = parseFloat(inputLonDd);
        if (isNaN(latVal) || isNaN(lonVal)) {
          setStatusMessage('⚠ Masukkan angka koordinat Lintang dan Bujur desimal yang valid!');
          return;
        }
        lat = latVal;
        lon = lonVal;

        if (autoDetectUtm) {
          const det = detectUtmZoneFromContext({ lat, lon, mapTitle });
          resolvedZone = det.zone;
          resolvedHemi = det.hemisphere;
          setUtmZone(resolvedZone);
          setHemisphere(resolvedHemi);
          setDetectedZoneInfo(det);
        }

        const [eVal, nVal] = latLonToUtm(lat, lon, resolvedZone, resolvedHemi === 'S', datum);
        easting = eVal;
        northing = nVal;
        setComparisonGridMode('DMS');
      }

      const isValidated = Boolean(options?.validatedOnScreen2);
      const isSnapped = Boolean(options?.snappedToGraticule ?? pendingSnappedOnScreen1);

      if (editingGcpId) {
        setGcpList((prev) =>
          prev.map((g) =>
            g.id === editingGcpId
              ? {
                  ...g,
                  pixelX: targetPixel.x,
                  pixelY: targetPixel.y,
                  utmEasting: easting,
                  utmNorthing: northing,
                  lat,
                  lon,
                  label: inputLabel || g.label,
                  validatedOnScreen2: isValidated || g.validatedOnScreen2,
                  snappedToGraticule: isSnapped || g.snappedToGraticule,
                }
              : g
          )
        );
        setStatusMessage(
          `✓ Perubahan GCP "${inputLabel || editingGcpId}" disimpan${
            isValidated ? ' & Tervalidasi di Layar 2' : ''
          } (Piksel: ${targetPixel.x}, ${targetPixel.y} • Zona UTM ${resolvedZone}${resolvedHemi}).`
        );
        setEditingGcpId(null);
        setNewPixel(null);
        setIsAddingPoint(false);
        setAwaitingScreen2Validation(false);
        setPendingSnappedOnScreen1(false);
        return;
      }

      const newGcp: GroundControlPoint = {
        id: `gcp-${Date.now()}`,
        pixelX: targetPixel.x,
        pixelY: targetPixel.y,
        utmEasting: easting,
        utmNorthing: northing,
        lat,
        lon,
        label: inputLabel || `GCP #${gcpList.length + 1}`,
        active: true,
        validatedOnScreen2: isValidated,
        snappedToGraticule: isSnapped,
      };

      setGcpList((prev) => [...prev, newGcp]);
      setActiveGcpId(newGcp.id);
      setNewPixel(null);
      setIsAddingPoint(false);
      setAwaitingScreen2Validation(!isValidated);
      setPendingSnappedOnScreen1(false);

      if (isValidated) {
        setStatusMessage(
          `✓ KONFIRMASI BERHASIL: ${newGcp.label} ditetapkan di Layar 1 & tervalidasi melalui klik/touch di Layar 2 (${
            isSnapped ? '🧲 Tersnap ke Gratikule • ' : ''
          }UTM ${resolvedZone}${resolvedHemi}: ${Math.round(easting || 0)}mE, ${Math.round(
            northing || 0
          )}mN).`
        );
      } else {
        setStatusMessage(
          `✓ ${newGcp.label} disimpan. Klik atau sentuh (touch) titik pada Layar 2 untuk memvalidasi & mengonfirmasi kecocokan Gratikule GCP.`
        );
      }
    },
    [
      newPixel,
      utmZone,
      hemisphere,
      coordInputMode,
      inputEasting,
      inputNorthing,
      autoDetectUtm,
      mapTitle,
      datum,
      latDeg,
      latMin,
      latSec,
      latDir,
      lonDeg,
      lonMin,
      lonSec,
      lonDir,
      inputLatDd,
      inputLonDd,
      pendingSnappedOnScreen1,
      editingGcpId,
      inputLabel,
      gcpList.length,
    ]
  );

  const handleSaveGcp = () => {
    commitGcpPoint({ validatedOnScreen2: false });
  };

  // Validate an existing or pending GCP directly on Layar 2
  const handleValidateGcpOnScreen2 = useCallback(
    (targetGcpId?: string) => {
      if (isAddingPoint && newPixel) {
        commitGcpPoint({ validatedOnScreen2: true });
        return;
      }
      const idToValidate =
        targetGcpId ||
        activeGcpId ||
        gcpList.find((g) => !g.validatedOnScreen2)?.id ||
        gcpList[gcpList.length - 1]?.id;

      if (!idToValidate) return;
      setGcpList((prev) =>
        prev.map((g) => (g.id === idToValidate ? { ...g, validatedOnScreen2: true } : g))
      );
      setAwaitingScreen2Validation(false);
      const found = gcpList.find((g) => g.id === idToValidate);
      setStatusMessage(
        `✓ GCP "${found?.label || idToValidate}" berhasil dikonfirmasi & divalidasi pada Layar 2.`
      );
    },
    [isAddingPoint, newPixel, commitGcpPoint, activeGcpId, gcpList]
  );

  // Canvas Mouse & Touch Interactions (Click/Touch to Add/Validate GCP, Magnetic Snap, Drag GCP, Pan)
  const handleCanvasMouseDown = (
    e: React.MouseEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(e.clientX, e.clientY, target);
    if (!coords) return;
    setActiveHoverScreen(isComparisonCanvas ? 2 : 1);

    // Middle-click, Shift/Alt-click, or explicit 'pan' tool mode -> immediate pan
    if (
      e.button === 1 ||
      (e.button === 0 && (e.shiftKey || e.altKey || canvasToolMode === 'pan'))
    ) {
      setIsPanning(true);
      setPanStart({ x: coords.canvasX - panOffset.x, y: coords.canvasY - panOffset.y });
      mouseDownCanvasPosRef.current = { x: coords.canvasX, y: coords.canvasY, isDrag: true };
      return;
    }

    if (e.button === 0) {
      // On Layar 1, clicking an existing GCP marker selects/edits & allows dragging it
      // On Layar 2, if a GCP is not yet validated, clicking it will validate it on MouseUp!
      const hitGcp = findHitGcpAtCanvasPos(coords.canvasX, coords.canvasY);
      if (hitGcp && (!isComparisonCanvas || hitGcp.validatedOnScreen2)) {
        setDraggingGcpId(hitGcp.id);
        handleStartEditGcp(hitGcp);
        mouseDownCanvasPosRef.current = { x: coords.canvasX, y: coords.canvasY, isDrag: false };
        return;
      }

      mouseDownCanvasPosRef.current = { x: coords.canvasX, y: coords.canvasY, isDrag: false };
      setPanStart({ x: coords.canvasX - panOffset.x, y: coords.canvasY - panOffset.y });
    }
  };

  const handleCanvasMouseMove = (
    e: React.MouseEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(e.clientX, e.clientY, target);
    if (!coords) return;
    const screenIdx: 1 | 2 = isComparisonCanvas ? 2 : 1;
    setActiveHoverScreen(screenIdx);

    // Evaluate Magnetic Snap to Nearest Graticule on the active screen
    const snapRes = evaluateMagneticSnapAt(coords.canvasX, coords.canvasY);
    if (snapRes && snapRes.snapped) {
      setActiveSnapInfo({
        screen: screenIdx,
        rawCanvasX: coords.canvasX,
        rawCanvasY: coords.canvasY,
        snap: snapRes,
      });
    } else {
      setActiveSnapInfo(null);
    }

    const effectiveImgX = snapRes?.snapped ? snapRes.imgX : coords.imgX;
    const effectiveImgY = snapRes?.snapped ? snapRes.imgY : coords.imgY;

    // 1. If dragging an existing GCP marker on the canvas, update its pixelX & pixelY live (with magnetic snap!)
    if (draggingGcpId) {
      const clampedX = Number(
        Math.max(0, Math.min(imageDimensions.w, effectiveImgX)).toFixed(1)
      );
      const clampedY = Number(
        Math.max(0, Math.min(imageDimensions.h, effectiveImgY)).toFixed(1)
      );
      if (mouseDownCanvasPosRef.current) {
        mouseDownCanvasPosRef.current.isDrag = true;
      }
      setNewPixel({ x: clampedX, y: clampedY });
      setGcpList((prev) =>
        prev.map((g) =>
          g.id === draggingGcpId
            ? {
                ...g,
                pixelX: clampedX,
                pixelY: clampedY,
                snappedToGraticule: Boolean(snapRes?.snapped),
              }
            : g
        )
      );
      setHoverPixel({ x: clampedX, y: clampedY });
      return;
    }

    // 2. Otherwise check if user is dragging the map to pan
    if (mouseDownCanvasPosRef.current && !isPanning) {
      const dx = coords.canvasX - mouseDownCanvasPosRef.current.x;
      const dy = coords.canvasY - mouseDownCanvasPosRef.current.y;
      if (Math.hypot(dx, dy) > 4) {
        mouseDownCanvasPosRef.current.isDrag = true;
        setIsPanning(true);
      }
    }

    if (isPanning || mouseDownCanvasPosRef.current?.isDrag) {
      setPanOffset({
        x: coords.canvasX - panStart.x,
        y: coords.canvasY - panStart.y,
      });
    }

    if (
      coords.imgX >= 0 &&
      coords.imgX <= imageDimensions.w &&
      coords.imgY >= 0 &&
      coords.imgY <= imageDimensions.h
    ) {
      setHoverPixel({ x: effectiveImgX, y: effectiveImgY });
      if (snapRes?.snapped) {
        setComparisonHoverCoord({
          easting: Math.round(snapRes.utmEasting),
          northing: Math.round(snapRes.utmNorthing),
          lat: snapRes.lat,
          lon: snapRes.lon,
        });
      } else if (effectiveAffineModel) {
        const [eVal, nVal] = pixelToUtmFromAffine(effectiveImgX, effectiveImgY, effectiveAffineModel);
        const ll = utmToLatLon(eVal, nVal, utmZone, hemisphere === 'S', datum);
        setComparisonHoverCoord({
          easting: Math.round(eVal),
          northing: Math.round(nVal),
          lat: ll.lat,
          lon: ll.lon,
        });
      } else {
        setComparisonHoverCoord(null);
      }
    } else {
      setHoverPixel(null);
      setComparisonHoverCoord(null);
    }
  };

  // Unified Point Click / Touch Action on Layar 1 (Set GCP) and Layar 2 (Validate & Confirm GCP)
  const handlePointClickOrTapAt = useCallback(
    (canvasX: number, canvasY: number, rawImgX: number, rawImgY: number, isComparisonCanvas: boolean) => {
      const snapRes = evaluateMagneticSnapAt(canvasX, canvasY);
      const isSnapped = Boolean(snapRes?.snapped);
      const finalImgX = isSnapped
        ? Number(Math.max(0, Math.min(imageDimensions.w, snapRes!.imgX)).toFixed(1))
        : rawImgX;
      const finalImgY = isSnapped
        ? Number(Math.max(0, Math.min(imageDimensions.h, snapRes!.imgY)).toFixed(1))
        : rawImgY;

      if (finalImgX < 0 || finalImgX > imageDimensions.w || finalImgY < 0 || finalImgY > imageDimensions.h) {
        return;
      }

      // ======================================================================
      // ACTION ON LAYAR 2: VALIDATE & CONFIRM GCP FROM LAYAR 1 (OR SNAP-CONFIRM)
      // ======================================================================
      if (isComparisonCanvas) {
        // 1. Check if clicking near an existing saved GCP on Layar 2 to validate it
        const hitSavedGcp = findHitGcpAtCanvasPos(canvasX, canvasY);
        if (hitSavedGcp && (!isAddingPoint || editingGcpId === hitSavedGcp.id)) {
          setGcpList((prev) =>
            prev.map((g) =>
              g.id === hitSavedGcp.id
                ? {
                    ...g,
                    validatedOnScreen2: true,
                    snappedToGraticule: isSnapped || g.snappedToGraticule,
                  }
                : g
            )
          );
          setActiveGcpId(hitSavedGcp.id);
          setEditingGcpId(null);
          setIsAddingPoint(false);
          setNewPixel(null);
          setAwaitingScreen2Validation(false);
          setStatusMessage(
            `✓ TERVALIDASI DI LAYAR 2: Titik "${hitSavedGcp.label}" telah dikonfirmasi pada Layar 2${
              isSnapped ? ` (${snapRes!.snapLabel})` : ''
            }.`
          );
          return;
        }

        // 2. If there is a pending GCP placed on Layar 1 (isAddingPoint && newPixel),
        // clicking/touching on Layar 2 validates & confirms that GCP immediately!
        if (isAddingPoint && newPixel) {
          let overrideUtm: { easting: number; northing: number; lat: number; lon: number } | undefined;
          let pixelToCommit = newPixel;

          if (isSnapped && snapRes) {
            // If user clicked a snapped graticule intersection/line on Layar 2:
            // If they clicked near newPixel (within 40 screen px), keep newPixel on Layar 1 and bind it to the snapped graticule coordinate!
            // Or if >= 1 GCP already exists, snap both pixel and graticule coordinate for maximum accuracy.
            const newPxScreenX = panOffset.x + newPixel.x * canvasScale;
            const newPxScreenY = panOffset.y + newPixel.y * canvasScale;
            const distToPendingPx = Math.hypot(canvasX - newPxScreenX, canvasY - newPxScreenY);

            overrideUtm = syncFormFieldsFromUtm(snapRes.utmEasting, snapRes.utmNorthing);
            if (activeGcps.length >= 1 && distToPendingPx > 40) {
              pixelToCommit = { x: finalImgX, y: finalImgY };
            }
          }

          commitGcpPoint({
            validatedOnScreen2: true,
            overridePixel: pixelToCommit,
            overrideUtm,
            snappedToGraticule: isSnapped || pendingSnappedOnScreen1,
          });
          return;
        }

        // 3. If an unvalidated GCP exists in gcpList, validate it on Layar 2 click
        const unvalidatedGcp = gcpList.find((g) => !g.validatedOnScreen2);
        if (unvalidatedGcp) {
          setGcpList((prev) =>
            prev.map((g) =>
              g.id === unvalidatedGcp.id
                ? {
                    ...g,
                    validatedOnScreen2: true,
                    snappedToGraticule: isSnapped || g.snappedToGraticule,
                  }
                : g
            )
          );
          setActiveGcpId(unvalidatedGcp.id);
          setAwaitingScreen2Validation(false);
          setStatusMessage(
            `✓ TERVALIDASI DI LAYAR 2: "${unvalidatedGcp.label}" dikonfirmasi melalui klik/sentuh pada Layar 2.`
          );
          return;
        }

        // 4. Otherwise, clicking on Layar 2 places a new snapped GCP point
      }

      // ======================================================================
      // ACTION ON LAYAR 1 (OR NEW POINT): ESTABLISH GCP & SHOW GRATICULE ON L1 & L2
      // ======================================================================
      setNewPixel({ x: finalImgX, y: finalImgY });
      setIsAddingPoint(true);
      setAwaitingScreen2Validation(true);
      setPendingSnappedOnScreen1(isSnapped);

      if (editingGcpId) {
        if (isSnapped && snapRes) {
          syncFormFieldsFromUtm(snapRes.utmEasting, snapRes.utmNorthing);
        }
        setGcpList((prev) =>
          prev.map((g) =>
            g.id === editingGcpId
              ? {
                  ...g,
                  pixelX: finalImgX,
                  pixelY: finalImgY,
                  snappedToGraticule: isSnapped || g.snappedToGraticule,
                }
              : g
          )
        );
        setStatusMessage(
          `✓ Posisi piksel GCP diperbarui ke (${finalImgX}, ${finalImgY})${
            isSnapped ? ` [🧲 ${snapRes!.snapLabel}]` : ''
          }. Klik/sentuh pada Layar 2 untuk konfirmasi validasi GCP.`
        );
        return;
      }

      if (!isAddingPoint) {
        setInputLabel(`Titik #${gcpList.length + 1}`);
      }

      if (isSnapped && snapRes) {
        syncFormFieldsFromUtm(snapRes.utmEasting, snapRes.utmNorthing);
      } else if (affineModel) {
        const [guessE, guessN] = pixelToUtmFromAffine(finalImgX, finalImgY, affineModel);
        syncFormFieldsFromUtm(guessE, guessN);
      } else if (!inputEasting || !inputNorthing) {
        syncFormFieldsFromUtm(673000, 9148000);
      }

      setStatusMessage(
        `📍 Titik #${gcpList.length + 1} ditetapkan di Layar 1 pada piksel (${finalImgX}, ${finalImgY})${
          isSnapped ? ` [🧲 ${snapRes!.snapLabel}]` : ''
        }. Gratikule ${
          comparisonGridMode === 'UTM' ? 'Easting/Northing (UTM)' : 'Lat/Long (Geografis)'
        } kini tampil di Layar 1 & 2 — Klik / Sentuh di Layar 2 untuk konfirmasi validasi GCP!`
      );
    },
    [
      evaluateMagneticSnapAt,
      imageDimensions.w,
      imageDimensions.h,
      findHitGcpAtCanvasPos,
      isAddingPoint,
      editingGcpId,
      newPixel,
      panOffset.x,
      panOffset.y,
      canvasScale,
      syncFormFieldsFromUtm,
      activeGcps.length,
      commitGcpPoint,
      pendingSnappedOnScreen1,
      gcpList,
      affineModel,
      inputEasting,
      inputNorthing,
      comparisonGridMode,
    ]
  );

  const handleCanvasMouseUp = (
    e: React.MouseEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    const downInfo = mouseDownCanvasPosRef.current;
    mouseDownCanvasPosRef.current = null;

    if (draggingGcpId) {
      setDraggingGcpId(null);
      return;
    }

    if (isPanning) {
      setIsPanning(false);
      return;
    }

    if (e.button === 0 && downInfo && !downInfo.isDrag && canvasToolMode === 'pin') {
      const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
      const coords = getCanvasAndImageCoords(e.clientX, e.clientY, target);
      if (!coords) return;
      handlePointClickOrTapAt(
        coords.canvasX,
        coords.canvasY,
        coords.imgX,
        coords.imgY,
        isComparisonCanvas
      );
    }
  };

  // Touch Handlers for Mobile/Tablet/Touchscreen GCP Placement (Layar 1) & Validation (Layar 2)
  const handleCanvasTouchStart = (
    e: React.TouchEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(touch.clientX, touch.clientY, target);
    if (!coords) return;
    setActiveHoverScreen(isComparisonCanvas ? 2 : 1);
    mouseDownCanvasPosRef.current = { x: coords.canvasX, y: coords.canvasY, isDrag: false };
    setPanStart({ x: coords.canvasX - panOffset.x, y: coords.canvasY - panOffset.y });
  };

  const handleCanvasTouchMove = (
    e: React.TouchEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(touch.clientX, touch.clientY, target);
    if (!coords) return;

    const screenIdx: 1 | 2 = isComparisonCanvas ? 2 : 1;
    setActiveHoverScreen(screenIdx);

    const snapRes = evaluateMagneticSnapAt(coords.canvasX, coords.canvasY);
    if (snapRes && snapRes.snapped) {
      setActiveSnapInfo({
        screen: screenIdx,
        rawCanvasX: coords.canvasX,
        rawCanvasY: coords.canvasY,
        snap: snapRes,
      });
    } else {
      setActiveSnapInfo(null);
    }

    if (mouseDownCanvasPosRef.current) {
      const dx = coords.canvasX - mouseDownCanvasPosRef.current.x;
      const dy = coords.canvasY - mouseDownCanvasPosRef.current.y;
      if (Math.hypot(dx, dy) > 8 || canvasToolMode === 'pan') {
        mouseDownCanvasPosRef.current.isDrag = true;
        setPanOffset({
          x: coords.canvasX - panStart.x,
          y: coords.canvasY - panStart.y,
        });
      }
    }
  };

  const handleCanvasTouchEnd = (
    e: React.TouchEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    const downInfo = mouseDownCanvasPosRef.current;
    mouseDownCanvasPosRef.current = null;
    if (!downInfo || downInfo.isDrag || canvasToolMode !== 'pin') return;

    const touch = e.changedTouches[0];
    if (!touch) return;
    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(touch.clientX, touch.clientY, target);
    if (!coords) return;

    handlePointClickOrTapAt(
      coords.canvasX,
      coords.canvasY,
      coords.imgX,
      coords.imgY,
      isComparisonCanvas
    );
  };

  const handleZoomByFactor = (factor: number) => {
    const newScale = Math.max(0.05, Math.min(8.0, canvasScale * factor));
    const centerX = canvasSize.w / 2;
    const centerY = canvasSize.h / 2;
    const newPanX = centerX - (centerX - panOffset.x) * (newScale / canvasScale);
    const newPanY = centerY - (centerY - panOffset.y) * (newScale / canvasScale);
    setCanvasScale(newScale);
    setPanOffset({ x: newPanX, y: newPanY });
  };

  const handleSetExactZoom = (targetScale: number) => {
    const clamped = Math.max(0.05, Math.min(8.0, targetScale));
    const centerX = canvasSize.w / 2;
    const centerY = canvasSize.h / 2;
    const newPanX = centerX - (centerX - panOffset.x) * (clamped / canvasScale);
    const newPanY = centerY - (centerY - panOffset.y) * (clamped / canvasScale);
    setCanvasScale(clamped);
    setPanOffset({ x: newPanX, y: newPanY });
  };

  const handleCanvasWheel = (
    e: React.WheelEvent<HTMLCanvasElement>,
    isComparisonCanvas: boolean = false
  ) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.18 : 0.85;
    const newScale = Math.max(0.05, Math.min(8.0, canvasScale * zoomFactor));

    const target = isComparisonCanvas ? comparisonCanvasRef.current : canvasRef.current;
    const coords = getCanvasAndImageCoords(e.clientX, e.clientY, target);
    if (!coords) return;

    const newPanX = coords.canvasX - (coords.canvasX - panOffset.x) * (newScale / canvasScale);
    const newPanY = coords.canvasY - (coords.canvasY - panOffset.y) * (newScale / canvasScale);

    setCanvasScale(newScale);
    setPanOffset({ x: newPanX, y: newPanY });
  };

  // Delete GCP
  const handleDeleteGcp = (id: string) => {
    setGcpList((prev) => prev.filter((g) => g.id !== id));
    if (editingGcpId === id) {
      setEditingGcpId(null);
      setIsAddingPoint(false);
      setNewPixel(null);
    }
    if (activeGcpId === id) {
      setActiveGcpId(null);
    }
  };

  // Apply Georeferenced Map to Main Workstation
  const handleApplyToWorkstation = async () => {
    if (!affineModel || !imageSrc || !loadedImage) {
      setStatusMessage('⚠ Dibutuhkan minimal 1 titik ikat (GCP) yang valid untuk mengikat georeferensi!');
      return;
    }

    if (!canAddRasterOverlayMap()) {
      setIsProLimitModalOpen(true);
      return;
    }

    const intrinsic = resolveIntrinsicCanvasDimensions(
      loadedImage,
      imageDimensions.w,
      imageDimensions.h
    );
    const w = intrinsic.width;
    const h = intrinsic.height;
    const isSouth = hemisphere === 'S';

    const warpSpec = computeCanvasWarpTransformMatrix({
      originalWidthPx: w,
      originalHeightPx: h,
      targetWidthPx: w,
      targetHeightPx: h,
      affineModel,
    });

    const ulE = Number(warpSpec.boundsUtm.minE.toFixed(3));
    const lrE = Number(warpSpec.boundsUtm.maxE.toFixed(3));
    const ulN = Number(warpSpec.boundsUtm.maxN.toFixed(3));
    const lrN = Number(warpSpec.boundsUtm.minN.toFixed(3));

    const ulLatLon = pixelToLatLonFromAffine(0, 0, affineModel, utmZone, isSouth, datum);
    const urLatLon = pixelToLatLonFromAffine(w, 0, affineModel, utmZone, isSouth, datum);
    const lrLatLon = pixelToLatLonFromAffine(w, h, affineModel, utmZone, isSouth, datum);
    const llLatLon = pixelToLatLonFromAffine(0, h, affineModel, utmZone, isSouth, datum);

    let warpedImageSrc = imageSrc;
    let isPreWarped = false;
    if (typeof document !== 'undefined') {
      const cappedWarp = computeCappedRasterImportDimensions(
        w,
        h,
        resolveMaxRasterImportDimension()
      );
      const warpW = cappedWarp.width;
      const warpH = cappedWarp.height;
      const warpCanvas = document.createElement('canvas');
      warpCanvas.width = warpW;
      warpCanvas.height = warpH;
      try {
        const wCtx = warpCanvas.getContext('2d');
        if (wCtx) {
          wCtx.save();
          wCtx.clearRect(0, 0, warpW, warpH);
          wCtx.imageSmoothingEnabled = true;
          wCtx.imageSmoothingQuality = 'high';
          wCtx.setTransform(
            warpSpec.a,
            warpSpec.b,
            warpSpec.c,
            warpSpec.d,
            warpSpec.e * cappedWarp.scaleFactor,
            warpSpec.f * cappedWarp.scaleFactor
          );
          wCtx.drawImage(loadedImage, 0, 0, warpW, warpH);
          wCtx.restore();
          warpedImageSrc = await canvasToLosslessUrl(warpCanvas);
          isPreWarped = true;
        }
      } finally {
        warpCanvas.width = 0;
        warpCanvas.height = 0;
      }
    }

    const canvasTransform = {
      a: warpSpec.a,
      b: warpSpec.b,
      c: warpSpec.c,
      d: warpSpec.d,
      e: warpSpec.e,
      f: warpSpec.f,
    };

    const calibration: MapCalibration = {
      name: mapTitle,
      description: `Peta Raster Diikat Georeferensi (${activeGcps.length} Titik Ikat GCP, RMSE: ${affineModel.rmse}m)`,
      upperLeftX: ulE,
      upperLeftY: ulN,
      lowerRightX: lrE,
      lowerRightY: lrN,
      widthPixels: w,
      heightPixels: h,
      westLongitude: formatDMS(Math.min(ulLatLon.lon, urLatLon.lon, lrLatLon.lon, llLatLon.lon), false),
      northLatitude: formatDMS(Math.max(ulLatLon.lat, urLatLon.lat, lrLatLon.lat, llLatLon.lat), true),
      eastLongitude: formatDMS(Math.max(ulLatLon.lon, urLatLon.lon, lrLatLon.lon, llLatLon.lon), false),
      southLatitude: formatDMS(Math.min(ulLatLon.lat, urLatLon.lat, lrLatLon.lat, llLatLon.lat), true),
      ulCornerLongitude: formatDMS(ulLatLon.lon, false),
      ulCornerLatitude: formatDMS(ulLatLon.lat, true),
      urCornerLongitude: formatDMS(urLatLon.lon, false),
      urCornerLatitude: formatDMS(urLatLon.lat, true),
      lrCornerLongitude: formatDMS(lrLatLon.lon, false),
      lrCornerLatitude: formatDMS(lrLatLon.lat, true),
      llCornerLongitude: formatDMS(llLatLon.lon, false),
      llCornerLatitude: formatDMS(llLatLon.lat, true),
      projDesc: `Transverse Mercator / ${datum} / UTM Zone ${utmZone}${hemisphere}`,
      projDatum: datum === 'DGN95' ? 'DGN 95 / WGS 84' : 'WGS 84',
      projUnits: 'meters',
      epsgCode: datum === 'DGN95' ? detectedZoneInfo.epsgDGN95 : detectedZoneInfo.epsgWGS84,
      bboxAreaSqKm: Number((Math.abs(lrE - ulE) * Math.abs(ulN - lrN) / 1000000).toFixed(2)),
      zone: utmZone,
      hemisphere,
      magneticDeclinationDeg: 0.7833,
      pixelRef0: [0, 0],
      pixelRef1: [w, h],
      utmRef0: [ulE, ulN],
      utmRef1: [lrE, lrN],
      pixelsPerKm: affineModel.pixelsPerKm,
      datum,
      affineModel: { ...affineModel, canvasTransform },
      isPreWarped,
      canvasTransform,
    };

    const newMapItem: MapCatalogItem = {
      id: `georef-map-${Date.now()}`,
      title: mapTitle,
      subtitle: `Raster Georeferensi (${w}×${h} px, ${activeGcps.length} GCP, RMSE ${affineModel.rmse}m)`,
      category: 'custom',
      scaleLabel: '1:25.000',
      scaleRatio: 25000,
      contourIntervalMeters: 12.5,
      declinationText: "0° 47' E (0.8°)",
      declinationDeg: 0.7833,
      zoneText: `UTM Zone ${utmZone}${hemisphere} (${datum})`,
      areaRegion: detectedZoneInfo.regionName,
      imageSrc: warpedImageSrc,
      thumbnailSrc: warpedImageSrc,
      fileSizeLabel: `${(imageFile ? imageFile.size / (1024 * 1024) : 2.5).toFixed(1)} MB`,
      dimensions: { w, h },
      calibration,
      landmarks: existingWaypoints,
      isCustom: true,
      uploadedAt: new Date().toISOString(),
      datum,
    };

    saveCustomMap(newMapItem);
    onApplyGeoreferencedMap(newMapItem);
    onClose();
  };

  // Download Direct ISO 32000-1 GeoPDF compatible with Global Mapper / Esri ArcMap / QGIS
  const handleDownloadGeoPdf = async () => {
    if (!affineModel || !imageSrc || !loadedImage) return;
    try {
      const w = imageDimensions.w;
      const h = imageDimensions.h;
      const rawUlE = affineModel.c;
      const rawUlN = affineModel.f;
      const rawLrE = affineModel.a * w + affineModel.b * h + affineModel.c;
      const rawLrN = affineModel.d * w + affineModel.e * h + affineModel.f;

      const minE = Math.min(rawUlE, rawLrE);
      const maxE = Math.max(rawUlE, rawLrE);
      const minN = Math.min(rawUlN, rawLrN);
      const maxN = Math.max(rawUlN, rawLrN);

      const groundW = Math.max(100, maxE - minE);
      const groundH = Math.max(100, maxN - minN);
      // Scale 1:25,000 => 1000m = 40mm on PDF page (1mm = 25m => 72/25.4 pt/mm)
      const widthMm = (groundW / 25000) * 1000;
      const heightMm = (groundH / 25000) * 1000;
      const pageWidthPt = Number(((widthMm / 25.4) * 72).toFixed(3));
      const pageHeightPt = Number(((heightMm / 25.4) * 72).toFixed(3));

      const orient = pageWidthPt >= pageHeightPt ? 'landscape' : 'portrait';
      const pdf = new jsPDF({
        orientation: orient,
        unit: 'pt',
        format: [pageWidthPt, pageHeightPt],
        compress: false,
      });

      const offCanvas = document.createElement('canvas');
      let pngDataUrl = '';
      try {
        offCanvas.width = w;
        offCanvas.height = h;
        const offCtx = offCanvas.getContext('2d');
        if (!offCtx) throw new Error('Gagal menyiapkan kanvas GeoPDF');
        offCtx.drawImage(loadedImage, 0, 0, w, h);
        pngDataUrl = offCanvas.toDataURL('image/png');
      } finally {
        offCanvas.width = 0;
        offCanvas.height = 0;
      }

      pdf.addImage(pngDataUrl, 'PNG', 0, 0, pageWidthPt, pageHeightPt, undefined, 'FAST');

      const geoPdfMeta = buildRasterGeoPdfMetadata(
        { minE, maxE, minN, maxN },
        pageWidthPt,
        pageHeightPt,
        utmZone,
        hemisphere === 'S',
        datum,
        mapTitle
      );

      const rawPdfBuffer = pdf.output('arraybuffer');
      const geoPdfBytes = injectGeoPdfViewportIntoPdfBytes(
        new Uint8Array(rawPdfBuffer),
        geoPdfMeta
      );

      const now = new Date();
      const uniqueTs = `${formatTimestampForFilename(now)}_${String(now.getMilliseconds()).padStart(3, '0')}`;
      const filename = `GeoPDF_${mapTitle.replace(/\s+/g, '_')}_UTM_${utmZone}${hemisphere}_${datum}_${uniqueTs}.pdf`;
      const blob = new Blob([geoPdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const saveRes = await saveExportFile({
        data: blob,
        filename,
        mimeType: 'application/pdf',
        subfolder: 'LANDNAV_LAB',
      });

      let catalogNotice = '';
      if (autoSaveToCatalog) {
        try {
          const isSouth = hemisphere === 'S';
          const ul = utmToLatLon(minE, maxN, utmZone, isSouth);
          const lr = utmToLatLon(maxE, minN, utmZone, isSouth);
          const catalogId = `georef-geopdf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          await saveMapToUnifiedCatalog({
            id: catalogId,
            name: `${mapTitle.trim() || 'Peta Georeferensi'} (GeoPDF)`,
            type: 'geopdf',
            bounds: {
              north: Math.max(ul.lat, lr.lat),
              south: Math.min(ul.lat, lr.lat),
              east: Math.max(ul.lon, lr.lon),
              west: Math.min(ul.lon, lr.lon),
            },
            sizeBytes: geoPdfBytes.byteLength,
            thumbnailDataUrl: pngDataUrl,
            binaryData: geoPdfBytes,
            fileName: saveRes.filename,
            mimeType: 'application/pdf',
            autoSaveToCatalog: true,
          });
          catalogNotice = ` • Disimpan ke Manajemen & Katalog Peta (${formatCatalogSizeBytes(geoPdfBytes.byteLength)})`;
        } catch (catErr) {
          console.warn('[Georef Catalog Auto-Save]', catErr);
          catalogNotice = ' • Salinan katalog offline dilewati (kuota penuh)';
        }
      }

      setStatusMessage(
        Capacitor.isNativePlatform()
          ? `✓ GeoPDF Terkalibrasi (${w}×${h} px • EPSG:${geoPdfMeta.epsgCode}) tersimpan langsung ke ${saveRes.fullDisplayPath}${catalogNotice}`
          : `✓ GeoPDF Terkalibrasi (${w}×${h} px • EPSG:${geoPdfMeta.epsgCode} • Kompatibel Global Mapper/ArcGIS/QGIS) berhasil diunduh: ${saveRes.filename}${catalogNotice}`
      );
    } catch (err: unknown) {
      setStatusMessage(`⚠ ${formatExportErrorWithMemoryHint(err, 'Gagal mengekspor GeoPDF')}`);
    }
  };

  // Download World File (.tfw / .pgw / .jgw)
  const handleDownloadWorldFile = () => {
    if (!affineModel) return;
    const content = generateWorldFileContent(affineModel);
    const now = new Date();
    const uniqueTs = `${formatTimestampForFilename(now)}_${String(now.getMilliseconds()).padStart(3, '0')}`;
    const filename = `${mapTitle.replace(/\s+/g, '_')}_${uniqueTs}.tfw`;
    void saveExportFile({
      data: content,
      filename,
      mimeType: 'text/plain;charset=utf-8',
      subfolder: 'LANDNAV_LAB',
    })
      .then((res) => {
        setStatusMessage(`✓ World File tersimpan langsung: ${res.fullDisplayPath}`);
      })
      .catch((err: unknown) => {
        setStatusMessage(`⚠ ${formatExportErrorWithMemoryHint(err, 'Gagal mengekspor World File')}`);
      });
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Georeferensi Peta Raster"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 p-1.5 sm:p-3 text-slate-100 animate-in fade-in duration-150 select-none"
    >
      <div className="w-full max-w-[98vw] xl:max-w-7xl h-[95vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-sm sm:text-base text-slate-100">
                  Studio Georeferensi Peta Raster (Dual-Screen Perbandingan)
                </h2>
                <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-bold">
                  2 LAYAR PERBANDINGAN • AUTO-UTM ZONE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Tetapkan minimal 1 titik GCP pada Layar 1 untuk membentuk Garis Easting/Northing (1.000m UTM) atau Longitude/Latitude (30" Geografis) pada Layar 2.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="georef-close-btn"
            onClick={handleCancelAndAbortStudio}
            title="Batal & Tutup Studio Georeferensi (Tidak menyimpan perubahan ke katalog)"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Control & Auto-Detect UTM Zone Bar */}
        <div className="px-4 py-2 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah GeoPDF / GeoTIFF / Raster...</span>
              <input
                type="file"
                accept="image/*,.pdf,.tif,.tiff"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              onClick={handleLoadSampleRaster}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium flex items-center gap-1.5 transition-colors"
              title="Muat contoh peta raster untuk uji coba penempatan titik GCP & layar perbandingan"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Muat Contoh Peta</span>
            </button>

            {loadedImage && (
              <span className="text-slate-400 font-mono text-[11px] bg-slate-900 px-2 py-1 rounded border border-slate-800">
                {imageDimensions.w} × {imageDimensions.h} px
              </span>
            )}

            {/* Magnetic / Snap Graticule Accuracy Controls (Active on BOTH Layar 1 & Layar 2) */}
            <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-lg border border-rose-500/40">
              <button
                onClick={() => setMagneticSnapEnabled((prev) => !prev)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 transition-colors ${
                  magneticSnapEnabled
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
                title="Aktifkan/nonaktifkan Snap Magnetik ke Gratikule terdekat pada Layar 1 & Layar 2 untuk memperbesar akurasi klik GCP"
              >
                <Magnet className="w-3.5 h-3.5" />
                <span>{magneticSnapEnabled ? 'Snap Gratikule: ON' : 'Snap Gratikule: OFF'}</span>
              </button>

              {magneticSnapEnabled && (
                <select
                  value={snapRadiusPx}
                  onChange={(e) => setSnapRadiusPx(Number(e.target.value))}
                  title="Radius tangkapan magnetik kursor terhadap garis/simpang gratikule"
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 font-mono text-[10px] text-rose-300"
                >
                  <option value={16}>Radius 16px (Ketat)</option>
                  <option value={28}>Radius 28px (Presisi)</option>
                  <option value={42}>Radius 42px (Kuat)</option>
                </select>
              )}

              <button
                onClick={() => setShowMagnifierLoupe((prev) => !prev)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border transition-colors ${
                  showMagnifierLoupe
                    ? 'bg-sky-950 text-sky-300 border-sky-500/50'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
                title="Tampilkan Kaca Pembesar (Loupe 4x) untuk memperbesar akurasi klik menentukan GCP"
              >
                <Search className="w-3 h-3" />
                <span>Loupe 4×</span>
              </button>
            </div>
          </div>

          {/* Right Controls: Datum & Automatic UTM Zone Detection */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Datum Selector (WGS 84 & DGN 95) */}
            <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-lg border border-slate-700">
              <span className="text-slate-400 text-[11px]">Datum:</span>
              <button
                onClick={() => setDatum('WGS84')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                  datum === 'WGS84' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                WGS 84
              </button>
              <button
                onClick={() => setDatum('DGN95')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                  datum === 'DGN95' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                DGN 95
              </button>
            </div>

            {/* Automatic UTM Zone Detector & Selector */}
            <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-lg border border-emerald-500/40 text-[11px]">
              <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-300 font-medium">Zona UTM:</span>
              <button
                onClick={() => setAutoDetectUtm((prev) => !prev)}
                title={detectedZoneInfo.source}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                  autoDetectUtm
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-500/60'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {autoDetectUtm ? 'AUTO-DETECT AKTIF' : 'MANUAL'}
              </button>

              <select
                value={`${utmZone}${hemisphere}`}
                onChange={(e) => {
                  const val = e.target.value;
                  const z = parseInt(val.slice(0, -1), 10);
                  const h = val.slice(-1) as 'N' | 'S';
                  setAutoDetectUtm(false);
                  setUtmZone(z);
                  setHemisphere(h);
                }}
                title={`Wilayah: ${detectedZoneInfo.regionName} (${detectedZoneInfo.source})`}
                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 font-mono font-bold text-amber-300 text-[11px]"
              >
                <option value="46N">46N (Aceh / Sabang)</option>
                <option value="47N">47N (Sumut / Medan)</option>
                <option value="47S">47S (Sumbar / Riau)</option>
                <option value="48S">48S (DKI / Jabar / Sumsel)</option>
                <option value="49S">49S (Jateng / DIY / Jatim)</option>
                <option value="50S">50S (Bali / NTB / Kaltim / Sulsel)</option>
                <option value="51N">51N (Sulut / Halmahera)</option>
                <option value="51S">51S (NTT Timur / Sultra)</option>
                <option value="52S">52S (Maluku / Papua Barat)</option>
                <option value="53S">53S (Papua Tengah / Timika)</option>
                <option value="54S">54S (Papua Timur / Jayapura)</option>
              </select>

              <span className="hidden xl:inline text-[10px] text-emerald-400/90 font-mono">
                ({datum === 'DGN95' ? detectedZoneInfo.epsgDGN95 : detectedZoneInfo.epsgWGS84})
              </span>
            </div>
          </div>
        </div>

        {/* Main Work Area: 2-Screen Split Comparison (Left + Center) & Right GCP Control Sidebar */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row min-h-0">
          {/* Dual-Screen Comparison Container */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800 overflow-hidden min-h-0">
            {/* ============================================================== */}
            {/* LAYAR 1 (KIRI): PETA RASTER SUMBER & PENETAPAN / EDIT TITIK GCP */}
            {/* ============================================================== */}
            <div className="flex flex-col bg-slate-950 relative overflow-hidden min-h-[260px]">
              <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono font-bold text-[10px]">
                    LAYAR 1
                  </span>
                  <span className="font-semibold text-slate-200 truncate">
                    Peta Raster Belum Tergeoreferensi (Klik Titik GCP)
                  </span>
                </div>

                {/* Mode Interaksi & Gratikule Layar 1 */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={() => setShowGraticuleOnScreen1((prev) => !prev)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border transition-colors ${
                      showGraticuleOnScreen1
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-900 text-slate-400 border-slate-700'
                    }`}
                    title="Tampilkan Gratikule (Lat/Long atau Easting/Northing) pada Layar 1 saat GCP ditetapkan"
                  >
                    <Grid className="w-3 h-3" />
                    <span>
                      {comparisonGridMode === 'UTM' ? 'Gratikule UTM' : 'Gratikule Lat/Long'}
                    </span>
                  </button>

                  <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                    <button
                      onClick={() => setCanvasToolMode('pin')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        canvasToolMode === 'pin'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Mode Titik GCP: Klik untuk tambah/edit titik GCP atau drag titik GCP untuk menggeser posisinya"
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>Titik / Edit GCP</span>
                    </button>
                    <button
                      onClick={() => setCanvasToolMode('pan')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                        canvasToolMode === 'pan'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Mode Geser (Drag & Zoom): Klik dan tahan untuk menggeser peta dengan leluasa"
                    >
                      <Hand className="w-3 h-3" />
                      <span>Drag / Pan Peta</span>
                    </button>
                  </div>

                  {hoverPixel && (
                    <span className="font-mono text-[11px] text-amber-400 shrink-0">
                      ({hoverPixel.x}, {hoverPixel.y}) px
                    </span>
                  )}
                </div>
              </div>

              <div
                ref={viewportContainerRef}
                className={`flex-1 relative overflow-hidden bg-slate-950 ${
                  canvasToolMode === 'pan' || isPanning
                    ? 'cursor-grab active:cursor-grabbing'
                    : draggingGcpId
                    ? 'cursor-move'
                    : 'cursor-crosshair'
                }`}
              >
                {loadedImage ? (
                  <>
                    <canvas
                      ref={canvasRef}
                      width={canvasSize.w}
                      height={canvasSize.h}
                      onMouseDown={(e) => handleCanvasMouseDown(e, false)}
                      onMouseMove={(e) => handleCanvasMouseMove(e, false)}
                      onMouseUp={(e) => handleCanvasMouseUp(e, false)}
                      onTouchStart={(e) => handleCanvasTouchStart(e, false)}
                      onTouchMove={(e) => handleCanvasTouchMove(e, false)}
                      onTouchEnd={(e) => handleCanvasTouchEnd(e, false)}
                      onMouseLeave={() => {
                        setIsPanning(false);
                        setDraggingGcpId(null);
                        setActiveSnapInfo(null);
                      }}
                      onWheel={(e) => handleCanvasWheel(e, false)}
                      className="block w-full h-full touch-none"
                    />

                    {/* Active Graticule & Snap Status Badge on Layar 1 */}
                    {effectiveAffineModel && showGraticuleOnScreen1 && (
                      <div className="absolute top-2.5 left-2.5 bg-slate-900/95 border border-emerald-500/40 rounded-lg px-2 py-1 text-[10px] font-mono text-emerald-300 shadow pointer-events-none flex items-center gap-1.5">
                        <Grid className="w-3 h-3 text-emerald-400" />
                        <span>
                          {comparisonGridMode === 'UTM'
                            ? `LAYAR 1 GRATICULE: EASTING/NORTHING (${utmGridInterval}m)`
                            : `LAYAR 1 GRATICULE: LAT/LONG (${dmsGridIntervalSec}")`}
                        </span>
                        {magneticSnapEnabled && (
                          <span className="px-1.5 py-0.2 rounded bg-rose-950 border border-rose-500/50 text-rose-300 font-bold">
                            🧲 SNAP ON
                          </span>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2.5">
                    <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div className="font-semibold text-slate-200 text-xs">
                      Layar 1: Belum Ada Peta Raster
                    </div>
                    <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                      Klik <strong>"Unggah Peta Raster..."</strong> atau <strong>"Muat Contoh Peta"</strong> di atas untuk memuat peta yang belum tergeoreferensi.
                    </p>
                  </div>
                )}

                {/* Enhanced Drag & Zoom Control Bar (Synchronized for both Layar 1 & Layar 2) */}
                {loadedImage && (
                  <div className="absolute bottom-3 left-3 bg-slate-900/95 border border-slate-700 rounded-lg px-2 py-1 flex items-center gap-1.5 shadow-lg z-10 text-xs">
                    <button
                      onClick={() => handleZoomByFactor(0.77)}
                      title="Perkecil (Zoom Out)"
                      className="p-1 hover:bg-slate-800 rounded text-slate-200"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min={20}
                      max={600}
                      value={Math.round(canvasScale * 100)}
                      onChange={(e) => handleSetExactZoom(Number(e.target.value) / 100)}
                      title="Slider Zoom Peta Raster"
                      className="w-20 accent-amber-500 cursor-pointer"
                    />
                    <button
                      onClick={() => handleZoomByFactor(1.3)}
                      title="Perbesar (Ukuran titik GCP tetap presisi)"
                      className="p-1 hover:bg-slate-800 rounded text-slate-200"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono px-1 text-[11px] text-amber-300 min-w-[42px] text-center">
                      {Math.round(canvasScale * 100)}%
                    </span>
                    <button
                      onClick={() => handleSetExactZoom(1.0)}
                      title="Zoom 100% (1:1 Piksel Asli)"
                      className="px-1.5 py-0.5 hover:bg-slate-800 rounded text-[10px] font-mono text-slate-300 border border-slate-700"
                    >
                      100%
                    </button>
                    <button
                      onClick={() => fitImageToViewport(imageDimensions.w, imageDimensions.h)}
                      title="Sesuaikan ke Layar (Fit Zoom)"
                      className="p-1 hover:bg-slate-800 rounded text-slate-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ============================================================== */}
            {/* LAYAR 2 (KANAN): KONFIRMASI VALIDASI GCP & GRATICULE UTM / DMS */}
            {/* ============================================================== */}
            <div className="flex flex-col bg-slate-950 relative overflow-hidden min-h-[260px]">
              <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-bold text-[10px]">
                    LAYAR 2
                  </span>
                  <span className="font-semibold text-slate-200">
                    Validasi GCP & Gratikule (Klik / Touch untuk Konfirmasi)
                  </span>
                </div>

                {/* Toggle Mode & Interval Graticule: UTM Easting/Northing vs Geografis Lat/Long */}
                <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                  <button
                    onClick={() => {
                      setComparisonGridMode('UTM');
                      setCoordInputMode('UTM');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                      comparisonGridMode === 'UTM'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                    title="Tampilkan Gratikule Easting & Northing (UTM) di Layar 1 & Layar 2"
                  >
                    <Grid className="w-3 h-3" />
                    <span>Easting/Northing (UTM)</span>
                  </button>
                  <button
                    onClick={() => {
                      setComparisonGridMode('DMS');
                      if (coordInputMode === 'UTM') setCoordInputMode('DMS');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-colors ${
                      comparisonGridMode === 'DMS'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                    title="Tampilkan Gratikule Latitude & Longitude (Geografis) di Layar 1 & Layar 2"
                  >
                    <Compass className="w-3 h-3" />
                    <span>Lat/Long (Geografis)</span>
                  </button>

                  {comparisonGridMode === 'UTM' ? (
                    <select
                      value={utmGridInterval}
                      onChange={(e) => setUtmGridInterval(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 font-mono text-[10px] text-emerald-300"
                      title="Interval Gratikule Easting/Northing (UTM)"
                    >
                      <option value={1000}>1.000m</option>
                      <option value={500}>500m</option>
                      <option value={250}>250m</option>
                    </select>
                  ) : (
                    <select
                      value={dmsGridIntervalSec}
                      onChange={(e) => setDmsGridIntervalSec(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 font-mono text-[10px] text-sky-300"
                      title="Interval Gratikule Latitude/Longitude (Geografis)"
                    >
                      <option value={30}>30"</option>
                      <option value={15}>15"</option>
                      <option value={60}>60" (1&apos;)</option>
                    </select>
                  )}
                </div>
              </div>

              <div
                ref={comparisonContainerRef}
                className={`flex-1 relative overflow-hidden bg-slate-950 ${
                  canvasToolMode === 'pan' || isPanning
                    ? 'cursor-grab active:cursor-grabbing'
                    : draggingGcpId
                    ? 'cursor-move'
                    : 'cursor-crosshair'
                }`}
              >
                {loadedImage ? (
                  <>
                    <canvas
                      ref={comparisonCanvasRef}
                      width={comparisonCanvasSize.w}
                      height={comparisonCanvasSize.h}
                      onMouseDown={(e) => handleCanvasMouseDown(e, true)}
                      onMouseMove={(e) => handleCanvasMouseMove(e, true)}
                      onMouseUp={(e) => handleCanvasMouseUp(e, true)}
                      onTouchStart={(e) => handleCanvasTouchStart(e, true)}
                      onTouchMove={(e) => handleCanvasTouchMove(e, true)}
                      onTouchEnd={(e) => handleCanvasTouchEnd(e, true)}
                      onMouseLeave={() => {
                        setIsPanning(false);
                        setDraggingGcpId(null);
                        setActiveSnapInfo(null);
                      }}
                      onWheel={(e) => handleCanvasWheel(e, true)}
                      className="block w-full h-full touch-none"
                    />

                    {/* Overlay status or Validation Prompt on Layar 2 */}
                    {!effectiveAffineModel ? (
                      <div className="absolute inset-x-4 top-4 bg-slate-900/95 border border-amber-500/50 rounded-xl p-3 text-xs text-slate-200 shadow-xl pointer-events-none flex items-center gap-2.5">
                        <Columns className="w-5 h-5 text-amber-400 shrink-0" />
                        <div>
                          <div className="font-bold text-amber-300">
                            Menunggu Penetapan Titik GCP di Layar 1
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Klik 1 titik pada <strong>Layar 1</strong> untuk langsung memunculkan Gratikule{' '}
                            <strong>Easting/Northing (UTM)</strong> atau <strong>Lat/Long (Geografis)</strong> di Layar 1 &amp; 2, lalu <strong>klik/touch di Layar 2</strong> sebagai konfirmasi validasi GCP.
                          </div>
                        </div>
                      </div>
                    ) : isAddingPoint && newPixel ? (
                      <div className="absolute inset-x-3 top-3 bg-sky-950/95 border border-sky-400/80 rounded-xl p-2.5 text-xs text-sky-100 shadow-xl flex items-center justify-between gap-2 z-10">
                        <div className="flex items-center gap-2 min-w-0">
                          <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-bold text-sky-200 truncate">
                              Konfirmasi Validasi GCP #{gcpList.length + 1} di Layar 2
                            </div>
                            <div className="text-[11px] text-sky-300/90">
                              Klik / sentuh (touch) titik atau simpang gratikule pada <strong>Layar 2</strong> untuk memvalidasi &amp; mengunci GCP dari Layar 1.
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleValidateGcpOnScreen2()}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0 flex items-center gap-1 shadow"
                          title="Konfirmasi dan validasi GCP ini pada Layar 2 sekarang"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Validasi GCP</span>
                        </button>
                      </div>
                    ) : awaitingScreen2Validation || gcpList.some((g) => !g.validatedOnScreen2) ? (
                      <div className="absolute inset-x-3 top-3 bg-amber-950/95 border border-amber-400/80 rounded-xl p-2 text-xs text-amber-100 shadow-xl flex items-center justify-between gap-2 z-10">
                        <div className="flex items-center gap-2 min-w-0">
                          <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="text-[11px] truncate">
                            Klik / sentuh titik GCP pada <strong>Layar 2</strong> sebagai konfirmasi validasi GCP.
                          </span>
                        </div>
                        <button
                          onClick={() => handleValidateGcpOnScreen2()}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Konfirmasi Validasi</span>
                        </button>
                      </div>
                    ) : !comparisonHoverCoord ? (
                      <div className="absolute bottom-3 right-3 bg-slate-900/95 border border-emerald-500/50 rounded-lg px-2.5 py-1 text-[10px] font-mono text-emerald-300 shadow-lg pointer-events-none">
                        {comparisonGridMode === 'UTM'
                          ? `GRATICULE UTM ${utmZone}${hemisphere} • EASTING/NORTHING ${utmGridInterval}m (${activeGcps.length} GCP TERVALIDASI)`
                          : `GRATICULE GEOGRAFIS (${datum}) • LAT/LONG ${dmsGridIntervalSec}" (${activeGcps.length} GCP TERVALIDASI)`}
                      </div>
                    ) : null}

                    {/* Live Projected Coordinate Readout at Bottom of Layar 2 */}
                    {comparisonHoverCoord && (
                      <div className="absolute bottom-3 left-3 right-3 bg-slate-900/95 border border-slate-700 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono shadow-lg pointer-events-none flex-wrap">
                        <span className="text-emerald-300 font-semibold">
                          UTM {utmZone}
                          {hemisphere}: {comparisonHoverCoord.easting} mE,{' '}
                          {comparisonHoverCoord.northing} mN
                        </span>
                        {activeSnapInfo?.snap.snapped && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/60 text-rose-200 font-bold text-[10px]">
                            🧲 {activeSnapInfo.snap.snapLabel}
                          </span>
                        )}
                        <span className="text-sky-300">
                          Lat/Long: {formatDMS(comparisonHoverCoord.lat, true)}{' '}
                          {formatDMS(comparisonHoverCoord.lon, false)}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2.5">
                    <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                      <Columns className="w-6 h-6" />
                    </div>
                    <div className="font-semibold text-slate-200 text-xs">
                      Layar 2: Validasi GCP &amp; Gratikule
                    </div>
                    <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                      Menampilkan Gratikule <strong>Easting &amp; Northing (UTM)</strong> atau <strong>Latitude &amp; Longitude (Geografis)</strong> saat GCP ditetapkan, serta menerima klik/touch konfirmasi validasi GCP.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ================================================================ */}
          {/* RIGHT SIDEBAR: GCP INPUT/EDIT FORM, AUTO-ZONE, CONVERGENCE & LIST */}
          {/* ================================================================ */}
          <div className="w-full lg:w-96 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0 overflow-y-auto p-3 space-y-3 text-xs">
            {/* Automatic UTM Zone Detection Info Box */}
            <div className="p-2.5 bg-slate-950/90 border border-emerald-500/30 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5 text-[11px]">
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  Deteksi Otomatis Zona UTM: {utmZone}
                  {hemisphere}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-300 font-mono text-[10px]">
                  {datum === 'DGN95' ? detectedZoneInfo.epsgDGN95 : detectedZoneInfo.epsgWGS84}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 leading-relaxed">
                <div>• Cakupan: {detectedZoneInfo.regionName}</div>
                <div className="text-emerald-400/90">• Sumber: {detectedZoneInfo.source}</div>
              </div>
            </div>

            {/* GCP Coordinate Entry / Edit Drawer (When a point is clicked or edited) */}
            {isAddingPoint && newPixel && (
              <div
                className={`p-3 rounded-xl space-y-2.5 animate-in fade-in border ${
                  editingGcpId
                    ? 'bg-sky-950/40 border-sky-500/70'
                    : 'bg-amber-950/40 border-amber-500/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-bold flex items-center gap-1.5 ${
                      editingGcpId ? 'text-sky-300' : 'text-amber-300'
                    }`}
                  >
                    {editingGcpId ? (
                      <>
                        <Edit3 className="w-4 h-4 text-sky-400" />
                        <span>Edit Titik Ikat GCP ({inputLabel || 'GCP'})</span>
                      </>
                    ) : (
                      <>
                        <Crosshair className="w-4 h-4 text-amber-400" />
                        <span>Ikatkan Koordinat Titik #{gcpList.length + 1}</span>
                      </>
                    )}
                  </span>
                  <button
                    onClick={() => {
                      setIsAddingPoint(false);
                      setNewPixel(null);
                      setEditingGcpId(null);
                      setAwaitingScreen2Validation(false);
                    }}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Editable Pixel X & Pixel Y with fine-tuning nudge buttons */}
                <div className="p-2 bg-slate-950/80 border border-slate-800 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      Posisi Piksel Peta Raster (X, Y):
                    </span>
                    <span className="text-amber-300">
                      {pendingSnappedOnScreen1 ? '🧲 Tersnap Gratikule' : 'Bisa digeser/klik'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-1">
                      <span className="text-slate-400">X:</span>
                      <input
                        type="number"
                        step="0.5"
                        value={newPixel.x}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setNewPixel((prev) => (prev ? { ...prev, x: val } : { x: val, y: 0 }));
                          if (editingGcpId) {
                            setGcpList((prev) =>
                              prev.map((g) => (g.id === editingGcpId ? { ...g, pixelX: val } : g))
                            );
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-amber-300"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-slate-400">Y:</span>
                      <input
                        type="number"
                        step="0.5"
                        value={newPixel.y}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setNewPixel((prev) => (prev ? { ...prev, y: val } : { x: 0, y: val }));
                          if (editingGcpId) {
                            setGcpList((prev) =>
                              prev.map((g) => (g.id === editingGcpId ? { ...g, pixelY: val } : g))
                            );
                          }
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-amber-300"
                      />
                    </div>
                  </div>
                </div>

                {/* Coordinate System Selector: UTM vs Geografis DMS vs DD */}
                <div>
                  <label className="text-slate-400 font-semibold block mb-1">
                    Sistem Koordinat &amp; Gratikule Layar 1 &amp; 2:
                  </label>
                  <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
                    <button
                      onClick={() => handleSelectCoordInputMode('UTM')}
                      className={`py-1 rounded text-center border ${
                        coordInputMode === 'UTM'
                          ? 'bg-amber-600 text-white border-amber-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      UTM (E/N)
                    </button>
                    <button
                      onClick={() => handleSelectCoordInputMode('DMS')}
                      className={`py-1 rounded text-center border ${
                        coordInputMode === 'DMS'
                          ? 'bg-amber-600 text-white border-amber-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      DMS (Lat/Long)
                    </button>
                    <button
                      onClick={() => handleSelectCoordInputMode('DD')}
                      className={`py-1 rounded text-center border ${
                        coordInputMode === 'DD'
                          ? 'bg-amber-600 text-white border-amber-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      Desimal (°DD)
                    </button>
                  </div>
                </div>

                {/* UTM Input Fields */}
                {coordInputMode === 'UTM' && (
                  <div className="space-y-2">
                    <div>
                      <label className="text-slate-400 text-[11px] block">
                        Easting (mE) — Zona {utmZone}
                        {hemisphere}:
                      </label>
                      <input
                        type="number"
                        value={inputEasting}
                        onChange={(e) => setInputEasting(e.target.value)}
                        placeholder="Contoh: 673000"
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-[11px] block">
                        Northing (mN) — Zona {utmZone}
                        {hemisphere}:
                      </label>
                      <input
                        type="number"
                        value={inputNorthing}
                        onChange={(e) => setInputNorthing(e.target.value)}
                        placeholder="Contoh: 9148000"
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}

                {/* DMS Input Fields */}
                {coordInputMode === 'DMS' && (
                  <div className="space-y-2 text-[11px]">
                    <div>
                      <label className="text-slate-400 block mb-0.5">
                        Lintang (Latitude DMS):
                      </label>
                      <div className="flex items-center gap-1 font-mono">
                        <input
                          type="number"
                          value={latDeg}
                          onChange={(e) => setLatDeg(e.target.value)}
                          className="w-12 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>°</span>
                        <input
                          type="number"
                          value={latMin}
                          onChange={(e) => setLatMin(e.target.value)}
                          className="w-12 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>&apos;</span>
                        <input
                          type="number"
                          step="0.1"
                          value={latSec}
                          onChange={(e) => setLatSec(e.target.value)}
                          className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>&quot;</span>
                        <select
                          value={latDir}
                          onChange={(e) => setLatDir(e.target.value as 'N' | 'S')}
                          className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 font-bold text-amber-300"
                        >
                          <option value="S">S (LS)</option>
                          <option value="N">N (LU)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-0.5">
                        Bujur (Longitude DMS):
                      </label>
                      <div className="flex items-center gap-1 font-mono">
                        <input
                          type="number"
                          value={lonDeg}
                          onChange={(e) => setLonDeg(e.target.value)}
                          className="w-12 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>°</span>
                        <input
                          type="number"
                          value={lonMin}
                          onChange={(e) => setLonMin(e.target.value)}
                          className="w-12 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>&apos;</span>
                        <input
                          type="number"
                          step="0.1"
                          value={lonSec}
                          onChange={(e) => setLonSec(e.target.value)}
                          className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-center"
                        />
                        <span>&quot;</span>
                        <select
                          value={lonDir}
                          onChange={(e) => setLonDir(e.target.value as 'E' | 'W')}
                          className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 font-bold text-amber-300"
                        >
                          <option value="E">E (BT)</option>
                          <option value="W">W (BB)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Decimal Degrees Input */}
                {coordInputMode === 'DD' && (
                  <div className="space-y-2">
                    <div>
                      <label className="text-slate-400 text-[11px] block">Latitude (°DD):</label>
                      <input
                        type="text"
                        value={inputLatDd}
                        onChange={(e) => setInputLatDd(e.target.value)}
                        placeholder="-7.6558"
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-[11px] block">Longitude (°DD):</label>
                      <input
                        type="text"
                        value={inputLonDd}
                        onChange={(e) => setInputLonDd(e.target.value)}
                        placeholder="112.5708"
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}

                {/* Label Landmark Shortcut */}
                {existingWaypoints.length > 0 && (
                  <div className="pt-1">
                    <label className="text-slate-400 text-[10px] block mb-0.5">
                      Atau ambil koordinat dari landmark:
                    </label>
                    <select
                      onChange={(e) => {
                        const wp = existingWaypoints.find((w) => w.id === e.target.value);
                        if (wp) {
                          setInputEasting(String(wp.utmEasting));
                          setInputNorthing(String(wp.utmNorthing));
                          setInputLabel(wp.name);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded p-1 text-[11px] text-slate-200"
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Pilih landmark...
                      </option>
                      {existingWaypoints.map((wp) => (
                        <option key={wp.id} value={wp.id}>
                          {wp.name} ({wp.utmEasting}mE, {wp.utmNorthing}mN)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-slate-400 text-[11px] block">Label Titik (Opsional):</label>
                  <input
                    type="text"
                    value={inputLabel}
                    onChange={(e) => setInputLabel(e.target.value)}
                    placeholder="Contoh: Perempatan Karvak / Puncak"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => commitGcpPoint({ validatedOnScreen2: true })}
                      className="flex-1 py-1.5 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 shadow text-white bg-emerald-600 hover:bg-emerald-500"
                      title="Simpan sekaligus konfirmasi validasi GCP pada Layar 2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {editingGcpId ? 'Simpan & Validasi GCP' : 'Simpan & Validasi Layar 2'}
                      </span>
                    </button>

                    <button
                      onClick={handleSaveGcp}
                      className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1"
                      title="Simpan titik ikat GCP (validasi di Layar 2 dengan klik/touch)"
                    >
                      <Check className="w-3.5 h-3.5 text-amber-400" />
                      <span>Simpan</span>
                    </button>

                    {editingGcpId && (
                      <button
                        onClick={() => {
                          setEditingGcpId(null);
                          setIsAddingPoint(false);
                          setNewPixel(null);
                          setAwaitingScreen2Validation(false);
                        }}
                        className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] text-sky-300/90 font-medium">
                    💡 Tip: Anda juga dapat langsung <strong>klik / touch di Layar 2</strong> untuk mengonfirmasi &amp; memvalidasi titik GCP ini.
                  </div>
                </div>
              </div>
            )}

            {/* 1-Point Initial Resolution Calibration (Active when exactly 1 GCP is set) */}
            {activeGcps.length === 1 && (
              <div className="p-2.5 bg-slate-950 border border-amber-500/40 rounded-xl space-y-1.5 text-[11px]">
                <div className="font-bold text-amber-300 flex items-center justify-between">
                  <span>Kalibrasi Skala Awal (1 Titik GCP):</span>
                  <span className="font-mono">{nominalPixelsPerKm.toFixed(1)} px/km</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Dengan 1 titik GCP, pilih kerapatan DPI peta agar jarak grid 1.000m / 30&quot; di Layar 2 sesuai skala, atau tambahkan titik GCP ke-2 untuk kalibrasi skala otomatis:
                </p>
                <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                  <button
                    onClick={() => setNominalPixelsPerKm(314.82)}
                    className={`py-1 rounded border ${
                      Math.abs(nominalPixelsPerKm - 314.82) < 1
                        ? 'bg-amber-600 text-white border-amber-400 font-bold'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                    }`}
                  >
                    200 DPI (Claket)
                  </button>
                  <button
                    onClick={() => setNominalPixelsPerKm(393.5)}
                    className={`py-1 rounded border ${
                      Math.abs(nominalPixelsPerKm - 393.5) < 1
                        ? 'bg-amber-600 text-white border-amber-400 font-bold'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                    }`}
                  >
                    250 DPI (Pawitra)
                  </button>
                  <button
                    onClick={() => setNominalPixelsPerKm(472.4)}
                    className={`py-1 rounded border ${
                      Math.abs(nominalPixelsPerKm - 472.4) < 1
                        ? 'bg-amber-600 text-white border-amber-400 font-bold'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                    }`}
                  >
                    300 DPI
                  </button>
                </div>
              </div>
            )}

            {/* GCP List Table with Edit, Validation Status, Center, Toggle Active & Delete */}
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  Daftar Titik Ikat GCP ({gcpList.length} Titik)
                </span>
                <span className="text-[10px] text-emerald-400 font-mono">
                  {gcpList.filter((g) => g.validatedOnScreen2).length}/{gcpList.length} Tervalidasi L2
                </span>
              </div>

              {gcpList.length === 0 ? (
                <div className="p-3 bg-slate-950/60 border border-dashed border-slate-800 rounded-xl text-center text-slate-400 text-xs">
                  Belum ada titik ikat. Klik lokasi perempatan grid pada <strong>Layar 1</strong> untuk memunculkan Gratikule di Layar 1 &amp; 2, lalu <strong>klik/touch di Layar 2</strong> untuk konfirmasi validasi GCP.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {gcpList.map((gcp, idx) => {
                    const isEditingThis = editingGcpId === gcp.id;
                    return (
                      <div
                        key={gcp.id}
                        onClick={() => setActiveGcpId(gcp.id)}
                        className={`p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                          isEditingThis
                            ? 'bg-sky-950/70 border-sky-400 text-white shadow-sm'
                            : activeGcpId === gcp.id
                            ? 'bg-amber-950/60 border-amber-500/80 text-white shadow-sm'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <input
                              type="checkbox"
                              checked={gcp.active}
                              onChange={(e) => {
                                e.stopPropagation();
                                handleToggleGcpActive(gcp.id);
                              }}
                              title="Aktifkan/nonaktifkan titik GCP ini dalam perhitungan georeferensi"
                              className="rounded accent-emerald-500"
                            />
                            <span className="font-bold text-amber-300 truncate">
                              #{idx + 1} {gcp.label}
                            </span>
                            {gcp.validatedOnScreen2 ? (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500/50 text-emerald-300 text-[9px] font-mono font-bold">
                                ✓ Valid Layar 2
                              </span>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleValidateGcpOnScreen2(gcp.id);
                                }}
                                className="px-1.5 py-0.2 rounded bg-amber-950 hover:bg-emerald-900 border border-amber-500/50 text-amber-300 hover:text-emerald-200 text-[9px] font-mono font-bold"
                                title="Klik untuk memvalidasi GCP ini pada Layar 2"
                              >
                                Validasi L2
                              </button>
                            )}
                            {gcp.snappedToGraticule && (
                              <span className="px-1 py-0.2 rounded bg-rose-950 border border-rose-500/40 text-rose-300 text-[9px] font-mono">
                                🧲 Snap
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEditGcp(gcp);
                              }}
                              title="Edit koordinat atau posisi piksel titik GCP ini"
                              className="px-1.5 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600 text-sky-200 hover:text-white border border-sky-500/40 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCenterOnGcp(gcp);
                              }}
                              title="Pusatkan tampilan peta ke titik GCP ini"
                              className="p-1 hover:text-amber-300 text-slate-400"
                            >
                              <Crosshair className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteGcp(gcp.id);
                              }}
                              title="Hapus titik GCP"
                              className="p-1 hover:text-red-400 text-slate-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Piksel: ({gcp.pixelX}, {gcp.pixelY})
                        </div>

                        <div className="text-[11px] font-mono text-slate-200 mt-0.5">
                          UTM {utmZone}
                          {hemisphere}: {gcp.utmEasting?.toLocaleString()} mE,{' '}
                          {gcp.utmNorthing?.toLocaleString()} mN
                        </div>

                        {gcp.lat !== undefined && gcp.lon !== undefined && (
                          <div className="text-[10px] text-slate-400">
                            DMS: {formatDMS(gcp.lat, true)} {formatDMS(gcp.lon, false)}
                          </div>
                        )}

                        {affineModel && affineModel.residuals[idx] !== undefined && (
                          <div className="text-[10px] text-emerald-400 mt-0.5 font-mono">
                            Galat Residual: ±{affineModel.residuals[idx]} meter
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Automatic Grid Convergence (γ) & Georeference Quality Report */}
            {affineModel && (
              <div className="p-2.5 bg-slate-950 border border-emerald-500/40 rounded-xl space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-bold text-emerald-300">
                  <span>Model Geotransform ({activeGcps.length} GCP):</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40">
                    RMSE: ±{affineModel.rmse} m
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 space-y-0.5 font-mono">
                  <div>• Resolusi: {affineModel.pixelsPerKm.toFixed(1)} px / km</div>
                  <div>
                    • Sistem: UTM Zona {utmZone}
                    {hemisphere} ({datum} • {getDatumInfo(datum).name})
                  </div>
                  {georefConvergenceInfo && (
                    <>
                      <div className="text-amber-300 font-semibold pt-1 border-t border-slate-800 mt-1">
                        • {georefConvergenceInfo.summaryTitle}
                      </div>
                      <div className="text-cyan-300 text-[10px]">
                        • Meridian Tengah: {georefConvergenceInfo.centralMeridianDeg}° BT (Δλ ={' '}
                        {georefConvergenceInfo.deltaLonDeg >= 0 ? '+' : ''}
                        {georefConvergenceInfo.deltaLonDeg.toFixed(2)}°)
                      </div>
                      <div className="text-slate-400 font-sans text-[10px] leading-snug pt-0.5">
                        {georefConvergenceInfo.explanation}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Final Actions */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="georef-cancel-btn"
                  onClick={handleCancelAndAbortStudio}
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-950/90 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyToWorkstation}
                  disabled={!affineModel}
                  className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-40 text-slate-950 font-bold flex items-center justify-center gap-2 shadow-lg transition-all"
                >
                  <FileCheck className="w-4 h-4" />
                  <span>Ikatkan & Buka di Workstation</span>
                </button>
              </div>

              <label
                data-testid="georef-auto-save-catalog-label"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 cursor-pointer text-[11px] font-bold text-emerald-200"
              >
                <input
                  type="checkbox"
                  data-testid="georef-auto-save-catalog-checkbox"
                  checked={autoSaveToCatalog}
                  onChange={(e) => handleToggleAutoSaveToCatalog(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer shrink-0"
                />
                <span>Simpan otomatis ke Manajemen &amp; Katalog Peta (Offline)</span>
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={handleDownloadGeoPdf}
                  disabled={!affineModel}
                  className="py-1.5 px-2 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 disabled:opacity-40 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
                  title="Unduh langsung dalam format ISO 32000-1 GeoPDF yang kompatibel 100% dengan Global Mapper, ArcGIS, dan QGIS"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Unduh GeoPDF (.pdf)</span>
                </button>

                <button
                  onClick={handleDownloadWorldFile}
                  disabled={!affineModel}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>World File (.tfw)</span>
                </button>
              </div>
            </div>

            {statusMessage && (
              <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 text-[11px]">
                {statusMessage}
              </div>
            )}
          </div>
        </div>
      </div>

      <ProUpgradeModal
        isOpen={isProLimitModalOpen}
        onClose={() => setIsProLimitModalOpen(false)}
        onOpenLicenseModal={() => {
          setIsProLimitModalOpen(false);
          openLicenseSettingsPanel();
        }}
        title="Batas Georeferensi Raster Mode FREE (PRO)"
        message="Mode FREE mendukung maksimal 3 peta raster hasil georeferensi. Aktifkan lisensi PRO di Pengaturan → Lisensi Aplikasi untuk menambah peta georeferensi tanpa batas."
      />
    </div>
  );
};
