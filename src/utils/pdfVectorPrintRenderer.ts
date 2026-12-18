import { jsPDF } from 'jspdf';
import {
  GeodeticDatum,
  KmlFeature,
  MapLayerConfig,
  MapWaypoint,
  RouteVertex,
  DrawnRouteSlopeSegment,
  TacticalArea,
  TacticalRoute,
} from '../types/map';
import {
  calculateGridConvergence,
  computeGeoGraticuleLineSegmentsInNeatline,
  computeUtmGridLineSegmentsInNeatline,
  formatDMS,
  getOpenTopoPrintAttribution,
  getPrintCornerCoordinates,
  HighDpiPrintDimensions,
  PrintPaperSize,
  projectLatLonToPrintNeatlineNorm,
  projectUtmToPrintNeatlineNorm,
  resolveLineWeight,
  resolvePrintCanvasGeodeticBounds,
  UnifiedPrintGeometry,
} from './geo';
import {
  computePrintLayoutSpecMm,
  getPaperDimensionsMm,
} from './printLayoutSpec';
import { buildUnifiedFooterLegendData } from './printFooterShared';
import {
  calculateSegmentSlopeAngleDegrees,
  classifySlopeSeverity,
} from './navigateToEngine';
import {
  calculateHaversineDistanceMeters,
  isTracklogRoute,
  mergeConsecutiveSlopeColorRuns,
  MergedSlopeColorRun,
  MergedSlopeColorRunPoint,
  TRACK_BASE_CASING_COLOR,
} from './tracklogEngine';

type GridConvergenceResult = ReturnType<typeof calculateGridConvergence>;
type PrintCoordDisplayMode = NonNullable<Parameters<typeof getPrintCornerCoordinates>[4]>;

export interface NativePdfVectorPrintParams {
  paperSize: PrintPaperSize;
  orientation: 'landscape' | 'portrait';
  printDims: HighDpiPrintDimensions;
  scaleRatio: number;
  mapTitle: string;
  mapSubtitle: string;
  sheetNumber: string;
  activeMapTitle: string;
  coordDisplayMode: PrintCoordDisplayMode;
  datum: GeodeticDatum;
  datumName: string;
  mapZone: number;
  isSouthHemi: boolean;
  coverage: {
    boundsUtm: { minE: number; maxE: number; minN: number; maxN: number };
    groundWidthMeters: number;
    groundHeightMeters: number;
    centerUtm: [number, number];
  };
  centerLatLon: { lat: number; lon: number };
  renderedCanvasProjectionMode: 'EPSG:3857' | 'UTM';
  showUtmGrid: boolean;
  showDmsGraticule: boolean;
  showBarScale: boolean;
  showNorthArrow: boolean;
  gridConvergenceInfo: GridConvergenceResult;
  fontScaleMul?: number;
  showPrintWaypoints: boolean;
  waypoints: MapWaypoint[];
  routes?: TacticalRoute[];
  areas?: TacticalArea[];
  kmlFeatures?: KmlFeature[];
  layers?: MapLayerConfig;
  useOpenTopoForPrint: boolean;
  printMapSourceMode: 'raster_only' | 'opentopo_only' | 'raster_overlay_opentopo';
  effectiveOnlineProvider: 'opentopomap' | 'esri_world_imagery' | 'terrain_hillshade' | 'rbi_big';
  showRasterForPrint: boolean;
  logoDataUrl?: string | null;
  unifiedGeometry?: UnifiedPrintGeometry;
}

function parseHexToRgb(hex: string, fallback: [number, number, number] = [15, 23, 42]): [number, number, number] {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  return fallback;
}

function formatArcSecDms(totalSec: number, isLat: boolean): string {
  const dir = isLat ? (totalSec >= 0 ? 'LU' : 'LS') : totalSec >= 0 ? 'BT' : 'BB';
  const absSec = Math.round(Math.abs(totalSec));
  const deg = Math.floor(absSec / 3600);
  const min = Math.floor((absSec % 3600) / 60);
  const sec = absSec % 60;
  return `${deg}°${String(min).padStart(2, '0')}'${String(sec).padStart(2, '0')}" ${dir}`;
}

/**
 * Liang-Barsky line segment clipper to keep vector routes and polygon edges
 * strictly inside the map neatline rectangle `[xmin, ymin, xmax, ymax]`.
 */
function clipLineSegmentToRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  xmin: number,
  ymin: number,
  xmax: number,
  ymax: number
): [number, number, number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;

  const checks: [number, number][] = [
    [-dx, x0 - xmin],
    [dx, xmax - x0],
    [-dy, y0 - ymin],
    [dy, ymax - y0],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  if (t0 > t1) return null;
  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

/**
 * Renders the page background before embedding the map raster image at `(mapX, mapY, mapW, mapH)`.
 */
export function renderPrintSheetNativePdfBackground(
  pdf: jsPDF,
  params: Pick<NativePdfVectorPrintParams, 'paperSize' | 'orientation'>
): { pdfW: number; pdfH: number } {
  const { paperWidthMm: fallbackW, paperHeightMm: fallbackH } = getPaperDimensionsMm(
    params.paperSize,
    params.orientation
  );
  const actualW = pdf?.internal?.pageSize?.getWidth?.();
  const actualH = pdf?.internal?.pageSize?.getHeight?.();
  const pdfW =
    typeof actualW === 'number' &&
    Number.isFinite(actualW) &&
    actualW > 0 &&
    Math.abs(actualW - fallbackW) >= 0.05
      ? actualW
      : fallbackW;
  const pdfH =
    typeof actualH === 'number' &&
    Number.isFinite(actualH) &&
    actualH > 0 &&
    Math.abs(actualH - fallbackH) >= 0.05
      ? actualH
      : fallbackH;

  pdf.setFillColor(248, 250, 252); // #f8fafc
  pdf.rect(0, 0, pdfW, pdfH, 'F');

  return { pdfW, pdfH };
}

export const PRINT_ROUTE_REFERENCE_DPI = 200;
export const PRINT_ROUTE_LOGICAL_DPI = 150;
export const PRINT_MM_PER_INCH = 25.4;

export interface PrintRouteStrokeSpec {
  isTracklog: boolean;
  /** Physical paper inner stroke width in mm (0.4064 mm for tracklog, 0.3556 mm for secondary planned route) */
  innerWidthMm: number;
  /** Physical paper outer casing width in mm (0.6604 mm for tracklog, 0.5588 mm for secondary planned route) */
  casingWidthMm: number;
  /** Logical 150-DPI canvas inner width in px (2.4 px -> 3.2 px at 200 DPI; 2.1 px -> 2.8 px at 200 DPI) */
  innerLogicalPx: number;
  /** Logical 150-DPI canvas outer casing width in px (3.9 px -> 5.2 px at 200 DPI; 3.3 px -> 4.4 px at 200 DPI) */
  casingLogicalPx: number;
  /** Pixel widths at 200 DPI (3.2 / 5.2 px for tracklog, 2.8 / 4.4 px for secondary planned route) */
  innerPxAt200Dpi: number;
  casingPxAt200Dpi: number;
}

/**
 * Computes crisp contour-friendly route/tracklog stroke & casing widths shared across PNG and GeoPDF exports:
 * - Tracklog / 3-color slope track (`isTracklogRoute === true`): 3.2 px inner (~0.4 mm) / 5.2 px casing (~0.65 mm) at 200 DPI
 * - Secondary planned route (`Rute Taktis`): 2.8 px inner (~0.35 mm) / 4.4 px casing (~0.56 mm) at 200 DPI
 */
export function resolvePrintRouteStrokeSpec(
  route: Pick<TacticalRoute, 'id' | 'name' | 'lineType'> | null | undefined
): PrintRouteStrokeSpec {
  const isTracklog = isTracklogRoute(route);
  const innerPxAt200Dpi = isTracklog ? 3.2 : 2.8;
  const casingPxAt200Dpi = isTracklog ? 5.2 : 4.4;

  const logicalScale = PRINT_ROUTE_LOGICAL_DPI / PRINT_ROUTE_REFERENCE_DPI; // 0.75
  const innerLogicalPx = Number((innerPxAt200Dpi * logicalScale).toFixed(3));
  const casingLogicalPx = Number((casingPxAt200Dpi * logicalScale).toFixed(3));

  const innerWidthMm = Number(
    ((innerPxAt200Dpi / PRINT_ROUTE_REFERENCE_DPI) * PRINT_MM_PER_INCH).toFixed(4)
  );
  const casingWidthMm = Number(
    ((casingPxAt200Dpi / PRINT_ROUTE_REFERENCE_DPI) * PRINT_MM_PER_INCH).toFixed(4)
  );

  return {
    isTracklog,
    innerWidthMm,
    casingWidthMm,
    innerLogicalPx,
    casingLogicalPx,
    innerPxAt200Dpi,
    casingPxAt200Dpi,
  };
}

/**
 * Resolves 3-color slope-graded runs (Green `#22c55e` 0°–20°, Yellow `#eab308` 21°–35°,
 * Red `#ef4444` >35°) for a route/track on Print Studio exports (both PNG and GeoPDF),
 * reusing the exact main-map `slopeSegments` + `classifySlopeSeverity` thresholds and
 * falling back cleanly to `fallbackColorHex` / `route.color` for any segment without elevation.
 */
export function resolvePrintRouteSlopeRuns(
  route: TacticalRoute,
  fallbackColorHex?: string
): MergedSlopeColorRun[] {
  const fallbackColor = (fallbackColorHex || route.color || '#ef4444').trim();

  // 1. Primary path (exact match with TacticalMapCanvas): precomputed DEM slopeSegments
  if (
    route.slopeSegments &&
    route.slopeSegments.length > 0 &&
    route.slopeSummary?.hasElevationData !== false
  ) {
    const hasAtLeastOneValidSlope =
      route.slopeSummary?.hasElevationData === true ||
      route.slopeSegments.some(
        (seg) =>
          seg.severity !== 'unknown' &&
          seg.slopeAngleDeg !== null &&
          Number.isFinite(seg.slopeAngleDeg)
      );

    if (hasAtLeastOneValidSlope) {
      const normalizedSegs: DrawnRouteSlopeSegment[] = route.slopeSegments.map((seg) => {
        const hasSegSlope =
          seg.severity !== 'unknown' &&
          seg.slopeAngleDeg !== null &&
          Number.isFinite(seg.slopeAngleDeg);
        if (hasSegSlope) {
          return seg;
        }
        return {
          ...seg,
          colorHex: fallbackColor,
        };
      });
      const merged = mergeConsecutiveSlopeColorRuns(normalizedSegs);
      if (merged.length > 0) {
        return merged;
      }
    }
  }

  // 2. Secondary path: segment-by-segment calculation from route.points[].elevationMeters
  const pts = route.points;
  if (!pts || pts.length < 2) return [];

  let anyElevSegment = false;
  const rawSegments: Array<{
    index: number;
    colorHex: string;
    severity: DrawnRouteSlopeSegment['severity'];
    slopeAngleDeg: number | null;
    p0: RouteVertex;
    p1: RouteVertex;
  }> = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const hasE0 = typeof p0.elevationMeters === 'number' && Number.isFinite(p0.elevationMeters);
    const hasE1 = typeof p1.elevationMeters === 'number' && Number.isFinite(p1.elevationMeters);

    let distMeters = Math.hypot(p1.easting - p0.easting, p1.northing - p0.northing);
    if (
      (!Number.isFinite(distMeters) || distMeters <= 0.01) &&
      typeof p0.lat === 'number' &&
      Number.isFinite(p0.lat) &&
      typeof p0.lon === 'number' &&
      Number.isFinite(p0.lon) &&
      typeof p1.lat === 'number' &&
      Number.isFinite(p1.lat) &&
      typeof p1.lon === 'number' &&
      Number.isFinite(p1.lon)
    ) {
      distMeters = calculateHaversineDistanceMeters(p0.lat, p0.lon, p1.lat, p1.lon);
    }

    if (hasE0 && hasE1 && Number.isFinite(distMeters) && distMeters > 0.01) {
      const slopeDeg = calculateSegmentSlopeAngleDegrees(
        p0.elevationMeters,
        p1.elevationMeters,
        distMeters
      );
      if (slopeDeg !== null && Number.isFinite(slopeDeg)) {
        const classified = classifySlopeSeverity(slopeDeg);
        anyElevSegment = true;
        rawSegments.push({
          index: i,
          colorHex: classified.colorHex,
          severity: classified.severity,
          slopeAngleDeg: slopeDeg,
          p0,
          p1,
        });
        continue;
      }
    }

    rawSegments.push({
      index: i,
      colorHex: fallbackColor,
      severity: 'unknown',
      slopeAngleDeg: null,
      p0,
      p1,
    });
  }

  if (!anyElevSegment) {
    return [];
  }

  const toRunPoint = (v: RouteVertex): MergedSlopeColorRunPoint => ({
    lat: typeof v.lat === 'number' && Number.isFinite(v.lat) ? v.lat : Number.NaN,
    lng: typeof v.lon === 'number' && Number.isFinite(v.lon) ? v.lon : Number.NaN,
    easting: v.easting,
    northing: v.northing,
  });

  const runs: MergedSlopeColorRun[] = [];
  for (const seg of rawSegments) {
    const startPt = toRunPoint(seg.p0);
    const endPt = toRunPoint(seg.p1);
    const currentRun = runs.length > 0 ? runs[runs.length - 1] : null;
    if (currentRun && currentRun.colorHex.toLowerCase() === seg.colorHex.toLowerCase()) {
      const lastPt = currentRun.points[currentRun.points.length - 1];
      const sameUtm =
        Math.abs(lastPt.easting - startPt.easting) < 0.5 &&
        Math.abs(lastPt.northing - startPt.northing) < 0.5;
      const sameGeo =
        Number.isFinite(lastPt.lat) &&
        Number.isFinite(startPt.lat) &&
        Math.abs(lastPt.lat - startPt.lat) < 1e-5 &&
        Math.abs(lastPt.lng - startPt.lng) < 1e-5;
      if (sameUtm || sameGeo) {
        currentRun.points.push(endPt);
        currentRun.segmentCount += 1;
        if (seg.slopeAngleDeg !== null && Number.isFinite(seg.slopeAngleDeg)) {
          currentRun.maxSlopeAngleDeg =
            currentRun.maxSlopeAngleDeg === null
              ? seg.slopeAngleDeg
              : Math.max(currentRun.maxSlopeAngleDeg, seg.slopeAngleDeg);
        }
        continue;
      }
    }

    runs.push({
      firstSegmentIndex: seg.index,
      colorHex: seg.colorHex,
      severity: seg.severity,
      points: [startPt, endPt],
      segmentCount: 1,
      maxSlopeAngleDeg: seg.slopeAngleDeg,
    });
  }

  return runs;
}

/**
 * Renders all cartographic overlays (user routes/polygons/waypoints, green UTM grid lines,
 * blue geographic DMS grid lines, tick marks, coordinate numbers, neatline border, title header,
 * scalebar, north diagram, and legend text) as crisp native `jsPDF` vector paths and text.
 */
export function renderPrintSheetNativePdfVectors(
  pdf: jsPDF,
  params: NativePdfVectorPrintParams
): {
  vectorLineCount: number;
  vectorTextCount: number;
  mapRectMm: { mapX: number; mapY: number; mapW: number; mapH: number };
} {
  const {
    paperSize,
    orientation,
    printDims,
    scaleRatio,
    mapTitle,
    mapSubtitle,
    sheetNumber,
    activeMapTitle,
    coordDisplayMode,
    datum,
    datumName,
    mapZone,
    isSouthHemi,
    coverage,
    centerLatLon,
    renderedCanvasProjectionMode,
    showUtmGrid,
    showDmsGraticule,
    showBarScale,
    showNorthArrow,
    gridConvergenceInfo,
    fontScaleMul = 1.0,
    showPrintWaypoints,
    waypoints,
    routes = [],
    areas = [],
    kmlFeatures = [],
    layers,
    useOpenTopoForPrint,
    printMapSourceMode,
    effectiveOnlineProvider,
    showRasterForPrint,
    logoDataUrl,
    unifiedGeometry,
  } = params;

  const isLand = orientation === 'landscape';
  const { paperWidthMm: fallbackW, paperHeightMm: fallbackH } = getPaperDimensionsMm(
    paperSize,
    orientation
  );
  const actualW = pdf?.internal?.pageSize?.getWidth?.();
  const actualH = pdf?.internal?.pageSize?.getHeight?.();
  const pdfW =
    unifiedGeometry?.pageW_mm ??
    (typeof actualW === 'number' && Number.isFinite(actualW) && actualW > 0 ? actualW : fallbackW);
  const pdfH =
    unifiedGeometry?.pageH_mm ??
    (typeof actualH === 'number' && Number.isFinite(actualH) && actualH > 0 ? actualH : fallbackH);

  const layoutSpec = computePrintLayoutSpecMm(paperSize, orientation, {
    pageW_mm: pdfW,
    pageH_mm: pdfH,
  });

  const canvasW = printDims.baseWidthPx;
  const canvasH = printDims.baseHeightPx;

  const mx = (px: number) => (px / canvasW) * pdfW;
  const my = (py: number) => (py / canvasH) * pdfH;
  const mw = (pw: number) => (pw / canvasW) * pdfW;
  const mh = (ph: number) => (ph / canvasH) * pdfH;
  const pxToPt = (px: number, mul: number = fontScaleMul) =>
    Number((px * mul * (pdfW / canvasW) * (72 / 25.4)).toFixed(2));

  let vectorLineCount = 0;
  let vectorTextCount = 0;

  const drawVecLine = (x1Px: number, y1Px: number, x2Px: number, y2Px: number) => {
    pdf.line(mx(x1Px), my(y1Px), mx(x2Px), my(y2Px));
    vectorLineCount++;
  };

  const drawVecText = (
    txt: string,
    xPx: number,
    yPx: number,
    options?: Parameters<jsPDF['text']>[3]
  ) => {
    if (!txt) return;
    pdf.text(txt, mx(xPx), my(yPx), options);
    vectorTextCount++;
  };

  /**
   * Draws a crisp scalable vector Greek lowercase `δ` (delta) or `γ` (gamma) glyph at
   * `(xMm, baselineYMm)` matching `fontSizePt`, avoiding WinAnsi `'d'` / `'g'` fallback.
   * Returns the horizontal advance width in mm.
   */
  const drawVectorGreekSymbol = (
    symbol: 'delta' | 'gamma',
    xMm: number,
    baselineYMm: number,
    fontSizePt: number,
    rgb: [number, number, number]
  ): number => {
    const emMm = fontSizePt * 0.352778;
    const glyphW = emMm * 0.54;
    const capH = emMm * 0.7;
    const xH = emMm * 0.48;
    const strokeW = Math.max(0.14, emMm * 0.095);

    pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
    pdf.setLineWidth(strokeW);
    pdf.setLineCap?.('round');
    pdf.setLineJoin?.('round');

    if (symbol === 'delta') {
      const cx = xMm + glyphW * 0.48;
      const cy = baselineYMm - xH * 0.46;
      const r = xH * 0.44;
      // Lower closed oval loop of δ (12 segments)
      const pts: Array<[number, number]> = [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        pdf.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        vectorLineCount++;
      }
      // Ascending S-hook from upper-left of loop up to capH and curving right
      const topY = baselineYMm - capH;
      const hookPts: Array<[number, number]> = [
        [cx - r * 0.25, cy - r * 0.85],
        [cx - r * 0.75, baselineYMm - capH * 0.78],
        [cx - r * 0.2, topY],
        [cx + r * 0.85, topY + capH * 0.08],
      ];
      for (let i = 0; i < hookPts.length - 1; i++) {
        pdf.line(hookPts[i][0], hookPts[i][1], hookPts[i + 1][0], hookPts[i + 1][1]);
        vectorLineCount++;
      }
    } else {
      // Lowercase Greek γ: descending V-arms from x-height + small bottom descender loop
      const topY = baselineYMm - xH;
      const midX = xMm + glyphW * 0.48;
      const botY = baselineYMm + emMm * 0.2;
      const leftTopX = xMm + glyphW * 0.1;
      const rightTopX = xMm + glyphW * 0.9;
      pdf.line(leftTopX, topY + xH * 0.12, midX, baselineYMm - xH * 0.08);
      pdf.line(rightTopX, topY, midX, baselineYMm - xH * 0.08);
      pdf.line(midX, baselineYMm - xH * 0.08, midX - glyphW * 0.07, botY);
      pdf.line(midX - glyphW * 0.07, botY, midX + glyphW * 0.09, botY);
      pdf.line(midX + glyphW * 0.09, botY, midX + glyphW * 0.02, baselineYMm - xH * 0.08);
      vectorLineCount += 5;
    }

    return glyphW + emMm * 0.08;
  };

  /**
   * Renders a text string containing `δ` or `γ` inline at `(xPx, yPx)` without degrading
   * Greek characters into `'d'` or `'g'`.
   */
  const drawVecMixedGreekText = (
    txt: string,
    xPx: number,
    yPx: number,
    fontSizePt: number,
    rgb: [number, number, number]
  ) => {
    if (!txt) return;
    const parts = txt.split(/(δ|γ)/g).filter((p) => p.length > 0);
    let cursorX_mm = mx(xPx);
    const baseY_mm = my(yPx);
    pdf.setTextColor(rgb[0], rgb[1], rgb[2]);

    for (const part of parts) {
      if (part === 'δ') {
        cursorX_mm += drawVectorGreekSymbol('delta', cursorX_mm, baseY_mm, fontSizePt, rgb);
      } else if (part === 'γ') {
        cursorX_mm += drawVectorGreekSymbol('gamma', cursorX_mm, baseY_mm, fontSizePt, rgb);
      } else {
        pdf.text(part, cursorX_mm, baseY_mm);
        vectorTextCount++;
        cursorX_mm += pdf.getTextWidth(part);
      }
    }
  };

  /**
   * jsPDF applies `options.align` along horizontal PDF X prior to applying `angle` rotation,
   * which shifts ±90° rotated labels sideways out of the collar and downward into lower info blocks.
   * Always compute vertical baseline offset explicitly and emit with `align: 'left'`.
   */
  const drawRotatedVecText = (
    txt: string,
    xPx: number,
    yPx: number,
    angleDeg: 90 | -90,
    align: 'left' | 'center' | 'right' = 'left',
    extraOptions?: Omit<NonNullable<Parameters<jsPDF['text']>[3]>, 'angle' | 'align'>
  ) => {
    if (!txt) return;
    const textWidthMm = pdf.getTextWidth(txt);
    const textWidthPxY = textWidthMm * (canvasH / pdfH);
    let anchorYPx = yPx;
    if (angleDeg === 90) {
      if (align === 'center') anchorYPx = yPx + textWidthPxY / 2;
      else if (align === 'right') anchorYPx = yPx + textWidthPxY;
    } else {
      if (align === 'center') anchorYPx = yPx - textWidthPxY / 2;
      else if (align === 'right') anchorYPx = yPx - textWidthPxY;
    }
    pdf.text(txt, mx(xPx), my(anchorYPx), {
      ...(extraOptions ?? {}),
      angle: angleDeg,
      align: 'left',
    });
    vectorTextCount++;
  };

  const outerMarginPx = layoutSpec.outerMarginMm * layoutSpec.logicalPxPerMmX;
  const collarSizePx = layoutSpec.collarMm * layoutSpec.logicalPxPerMmX;
  const headerHeight = layoutSpec.headerHeightMm * layoutSpec.logicalPxPerMmY;
  const footerHeight = layoutSpec.footerHeightMm * layoutSpec.logicalPxPerMmY;

  const mapLeft = printDims.mapFrameLogical.left;
  const mapTop = printDims.mapFrameLogical.top;
  const mapWidth = printDims.mapFrameLogical.width;
  const mapHeight = printDims.mapFrameLogical.height;

  const mapX = unifiedGeometry?.neatX_mm ?? printDims.mapFrameMm.mapX;
  const mapY = unifiedGeometry?.neatY_mm ?? printDims.mapFrameMm.mapY;
  const mapW = unifiedGeometry?.neatW_mm ?? printDims.mapFrameMm.mapW;
  const mapH = unifiedGeometry?.neatH_mm ?? printDims.mapFrameMm.mapH;

  // Single Source of Truth for the neatline geodetic & projected bounds matching basemap tiles & /GPTS
  const canvasGeoBounds =
    unifiedGeometry?.geoBounds ??
    resolvePrintCanvasGeodeticBounds(
      coverage.boundsUtm,
      mapZone,
      isSouthHemi,
      datum,
      renderedCanvasProjectionMode
    );

  // ============================================================================
  // 1. USER AREAS, ROUTES / TRACKS, KML VECTORS & WAYPOINTS (CLIPPED TO MAP FRAME)
  // ============================================================================
  pdf.saveGraphicsState();
  pdf.rect(mapX, mapY, mapW, mapH, null);
  pdf.clip().discardPath();

  if (areas && areas.length > 0) {
    for (const ar of areas) {
      if (ar.visible === false || !ar.points || ar.points.length < 3) continue;
      const [r, g, b] = parseHexToRgb(ar.color || '#FFA500', [255, 165, 0]);
      pdf.setDrawColor(r, g, b);
      pdf.setLineWidth(Math.max(0.25, mw(resolveLineWeight(ar) * 1.4)));

      const ptsPx = ar.points.map((pt) => {
        const [normX, normY] = projectUtmToPrintNeatlineNorm(
          pt.easting,
          pt.northing,
          coverage.boundsUtm,
          canvasGeoBounds,
          mapZone,
          isSouthHemi,
          datum,
          renderedCanvasProjectionMode
        );
        return [mapLeft + normX * mapWidth, mapTop + normY * mapHeight] as [number, number];
      });

      for (let i = 0; i < ptsPx.length; i++) {
        const [x0, y0] = ptsPx[i];
        const [x1, y1] = ptsPx[(i + 1) % ptsPx.length];
        const clipped = clipLineSegmentToRect(
          x0,
          y0,
          x1,
          y1,
          mapLeft,
          mapTop,
          mapLeft + mapWidth,
          mapTop + mapHeight
        );
        if (clipped) {
          drawVecLine(clipped[0], clipped[1], clipped[2], clipped[3]);
        }
      }

      const cE = ar.centroidUtm
        ? ar.centroidUtm[0]
        : ar.points.reduce((s, p) => s + p.easting, 0) / ar.points.length;
      const cN = ar.centroidUtm
        ? ar.centroidUtm[1]
        : ar.points.reduce((s, p) => s + p.northing, 0) / ar.points.length;
      const [cNormX, cNormY] = projectUtmToPrintNeatlineNorm(
        cE,
        cN,
        coverage.boundsUtm,
        canvasGeoBounds,
        mapZone,
        isSouthHemi,
        datum,
        renderedCanvasProjectionMode
      );
      if (cNormX >= 0.05 && cNormX <= 0.95 && cNormY >= 0.05 && cNormY <= 0.95) {
        const csx = mapLeft + cNormX * mapWidth;
        const csy = mapTop + cNormY * mapHeight;
        const arText = ar.areaHectares
          ? `${ar.name} (${ar.areaHectares.toFixed(1)} ha)`
          : ar.name;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(pxToPt(11.5));
        pdf.setTextColor(r, g, b);
        drawVecText(arText, csx, csy);
      }
    }
  }

  if (routes && routes.length > 0) {
    const [casingR, casingG, casingB] = parseHexToRgb(TRACK_BASE_CASING_COLOR, [30, 41, 59]);
    const projectRoutePointToPx = (pt: {
      easting: number;
      northing: number;
      lat?: number;
      lon?: number;
      lng?: number;
    }): [number, number] => {
      const latVal = pt.lat;
      const lonVal = pt.lon ?? pt.lng;
      const [nx, ny] =
        renderedCanvasProjectionMode === 'EPSG:3857' &&
        typeof latVal === 'number' &&
        Number.isFinite(latVal) &&
        typeof lonVal === 'number' &&
        Number.isFinite(lonVal)
          ? projectLatLonToPrintNeatlineNorm(
              latVal,
              lonVal,
              coverage.boundsUtm,
              canvasGeoBounds,
              mapZone,
              isSouthHemi,
              datum,
              'EPSG:3857'
            )
          : projectUtmToPrintNeatlineNorm(
              pt.easting,
              pt.northing,
              coverage.boundsUtm,
              canvasGeoBounds,
              mapZone,
              isSouthHemi,
              datum,
              renderedCanvasProjectionMode
            );
      return [mapLeft + nx * mapWidth, mapTop + ny * mapHeight];
    };

    pdf.setLineCap?.('round');
    pdf.setLineJoin?.('round');

    for (const rt of routes) {
      if (rt.visible === false || !rt.points || rt.points.length < 2) continue;
      const fallbackHex = rt.color || '#ef4444';
      const fallbackRgb = parseHexToRgb(fallbackHex, [239, 68, 68]);
      const strokeSpec = resolvePrintRouteStrokeSpec(rt);
      const slopeRuns = resolvePrintRouteSlopeRuns(rt, fallbackHex);

      let anyDrawn = false;
      if (slopeRuns.length > 0) {
        const projectedRuns = slopeRuns.map((run) => {
          const clippedSegments: Array<[number, number, number, number]> = [];
          for (let i = 0; i < run.points.length - 1; i++) {
            const [x0, y0] = projectRoutePointToPx(run.points[i]);
            const [x1, y1] = projectRoutePointToPx(run.points[i + 1]);
            const clipped = clipLineSegmentToRect(
              x0,
              y0,
              x1,
              y1,
              mapLeft,
              mapTop,
              mapLeft + mapWidth,
              mapTop + mapHeight
            );
            if (clipped) clippedSegments.push(clipped);
          }
          return { colorHex: run.colorHex, clippedSegments };
        });

        // Pass 1: Continuous dark base casing under all slope-colored runs
        pdf.setDrawColor(casingR, casingG, casingB);
        pdf.setLineWidth(strokeSpec.casingWidthMm);
        for (const run of projectedRuns) {
          for (const seg of run.clippedSegments) {
            drawVecLine(seg[0], seg[1], seg[2], seg[3]);
          }
        }

        // Pass 2: 3-color slope segments directly on top
        pdf.setLineWidth(strokeSpec.innerWidthMm);
        for (const run of projectedRuns) {
          if (run.clippedSegments.length === 0) continue;
          const [r, g, b] = parseHexToRgb(run.colorHex, fallbackRgb);
          pdf.setDrawColor(r, g, b);
          for (const seg of run.clippedSegments) {
            drawVecLine(seg[0], seg[1], seg[2], seg[3]);
            anyDrawn = true;
          }
        }
      } else {
        const clippedSegments: Array<[number, number, number, number]> = [];
        for (let i = 0; i < rt.points.length - 1; i++) {
          const [x0, y0] = projectRoutePointToPx(rt.points[i]);
          const [x1, y1] = projectRoutePointToPx(rt.points[i + 1]);
          const clipped = clipLineSegmentToRect(
            x0,
            y0,
            x1,
            y1,
            mapLeft,
            mapTop,
            mapLeft + mapWidth,
            mapTop + mapHeight
          );
          if (clipped) clippedSegments.push(clipped);
        }

        if (clippedSegments.length > 0) {
          pdf.setDrawColor(casingR, casingG, casingB);
          pdf.setLineWidth(strokeSpec.casingWidthMm);
          for (const seg of clippedSegments) {
            drawVecLine(seg[0], seg[1], seg[2], seg[3]);
          }

          pdf.setDrawColor(fallbackRgb[0], fallbackRgb[1], fallbackRgb[2]);
          pdf.setLineWidth(strokeSpec.innerWidthMm);
          for (const seg of clippedSegments) {
            drawVecLine(seg[0], seg[1], seg[2], seg[3]);
            anyDrawn = true;
          }
        }
      }

      if (anyDrawn) {
        const firstPt = rt.points[0];
        const [fNormX, fNormY] = projectUtmToPrintNeatlineNorm(
          firstPt.easting,
          firstPt.northing,
          coverage.boundsUtm,
          canvasGeoBounds,
          mapZone,
          isSouthHemi,
          datum,
          renderedCanvasProjectionMode
        );
        if (fNormX >= 0.03 && fNormX <= 0.97 && fNormY >= 0.03 && fNormY <= 0.97) {
          const fsx = mapLeft + fNormX * mapWidth;
          const fsy = mapTop + fNormY * mapHeight;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(pxToPt(11));
          pdf.setTextColor(15, 23, 42);
          drawVecText(rt.name, fsx + 8, fsy - 6);
        }
      }
    }

    pdf.setLineCap?.('butt');
    pdf.setLineJoin?.('miter');
  }

  if (layers?.showKmlVectors && kmlFeatures && kmlFeatures.length > 0) {
    for (const feat of kmlFeatures) {
      if (!feat.coordinates || feat.coordinates.length < 2) continue;
      const [r, g, b] = parseHexToRgb(
        feat.color || (feat.type === 'Polygon' ? '#FFA500' : '#0ea5e9'),
        [14, 165, 233]
      );
      pdf.setDrawColor(r, g, b);
      pdf.setLineWidth(Math.max(0.28, mw(resolveLineWeight(feat) * 1.4)));

      const ptsPx = feat.coordinates.map(([lon, lat]) => {
        const [normX, normY] = projectLatLonToPrintNeatlineNorm(
          lat,
          lon,
          coverage.boundsUtm,
          canvasGeoBounds,
          mapZone,
          isSouthHemi,
          datum,
          renderedCanvasProjectionMode
        );
        return [mapLeft + normX * mapWidth, mapTop + normY * mapHeight] as [number, number];
      });

      const segCount = feat.type === 'Polygon' ? ptsPx.length : ptsPx.length - 1;
      for (let i = 0; i < segCount; i++) {
        const [x0, y0] = ptsPx[i];
        const [x1, y1] = ptsPx[(i + 1) % ptsPx.length];
        const clipped = clipLineSegmentToRect(
          x0,
          y0,
          x1,
          y1,
          mapLeft,
          mapTop,
          mapLeft + mapWidth,
          mapTop + mapHeight
        );
        if (clipped) {
          drawVecLine(clipped[0], clipped[1], clipped[2], clipped[3]);
        }
      }
    }
  }

  // ============================================================================
  // 2. UTM GRID LINES & BLUE GEOGRAPHIC (LAT/LONG DMS) GRATICULE LINES
  // ============================================================================
  const utmStep =
    scaleRatio <= 10000
      ? 500
      : scaleRatio <= 35000
      ? 1000
      : scaleRatio <= 75000
      ? 2000
      : scaleRatio <= 150000
      ? 5000
      : scaleRatio <= 350000
      ? 10000
      : scaleRatio <= 1000000
      ? 50000
      : scaleRatio <= 3000000
      ? 100000
      : 250000;

  const { eastingLines: utmLinesE, northingLines: utmLinesN } =
    computeUtmGridLineSegmentsInNeatline({
      boundsUtm: coverage.boundsUtm,
      canvasGeoBounds,
      utmStep,
      zone: mapZone,
      isSouthHemi,
      datum,
      projectionMode: renderedCanvasProjectionMode,
    });

  if (showUtmGrid) {
    pdf.setDrawColor(21, 128, 61); // Crisp topographic green (#15803d)
    pdf.setLineWidth(0.28);
    pdf.setLineDashPattern([], 0);

    for (const line of utmLinesE) {
      for (const [nx0, ny0, nx1, ny1] of line.segments) {
        drawVecLine(
          mapLeft + nx0 * mapWidth,
          mapTop + ny0 * mapHeight,
          mapLeft + nx1 * mapWidth,
          mapTop + ny1 * mapHeight
        );
      }
    }
    for (const line of utmLinesN) {
      for (const [nx0, ny0, nx1, ny1] of line.segments) {
        drawVecLine(
          mapLeft + nx0 * mapWidth,
          mapTop + ny0 * mapHeight,
          mapLeft + nx1 * mapWidth,
          mapTop + ny1 * mapHeight
        );
      }
    }
  }

  const stepSec =
    scaleRatio <= 10000
      ? 15
      : scaleRatio <= 35000
      ? 30
      : scaleRatio <= 75000
      ? 60
      : scaleRatio <= 150000
      ? 120
      : scaleRatio <= 350000
      ? 300
      : scaleRatio <= 1000000
      ? 600
      : scaleRatio <= 3000000
      ? 1800
      : 3600;

  const { lonLines: geoLinesLon, latLines: geoLinesLat } =
    computeGeoGraticuleLineSegmentsInNeatline({
      boundsUtm: coverage.boundsUtm,
      canvasGeoBounds,
      stepSec,
      zone: mapZone,
      isSouthHemi,
      datum,
      projectionMode: renderedCanvasProjectionMode,
    });

  if (showDmsGraticule) {
    pdf.setDrawColor(2, 132, 199); // Cartographic graticule blue (#0284c7)
    pdf.setLineWidth(0.26);
    if (showUtmGrid) {
      pdf.setLineDashPattern([1.2, 0.8], 0);
    } else {
      pdf.setLineDashPattern([], 0);
    }

    for (const item of geoLinesLon) {
      for (const [nx0, ny0, nx1, ny1] of item.segments) {
        drawVecLine(
          mapLeft + nx0 * mapWidth,
          mapTop + ny0 * mapHeight,
          mapLeft + nx1 * mapWidth,
          mapTop + ny1 * mapHeight
        );
      }
    }
    for (const item of geoLinesLat) {
      for (const [nx0, ny0, nx1, ny1] of item.segments) {
        drawVecLine(
          mapLeft + nx0 * mapWidth,
          mapTop + ny0 * mapHeight,
          mapLeft + nx1 * mapWidth,
          mapTop + ny1 * mapHeight
        );
      }
    }
    pdf.setLineDashPattern([], 0);
  }

  // ============================================================================
  // 3. WAYPOINTS & LANDMARKS INSIDE PRINTED MAP AREA
  // ============================================================================
  if (showPrintWaypoints && waypoints && waypoints.length > 0) {
    for (const wp of waypoints) {
      if (wp.visible === false) continue;
      const [normX, normY] = projectUtmToPrintNeatlineNorm(
        wp.utmEasting,
        wp.utmNorthing,
        coverage.boundsUtm,
        canvasGeoBounds,
        mapZone,
        isSouthHemi,
        datum,
        renderedCanvasProjectionMode
      );
      if (normX < 0 || normX > 1 || normY < 0 || normY > 1) {
        continue;
      }
      const wx = mapLeft + normX * mapWidth;
      const wy = mapTop + normY * mapHeight;

      const markerHex =
        wp.color ||
        (wp.category === 'summit'
          ? '#dc2626'
          : wp.category === 'waterfall'
          ? '#0284c7'
          : wp.category === 'camp'
          ? '#d97706'
          : '#7c3aed');
      const [mr, mg, mb] = parseHexToRgb(markerHex, [220, 38, 38]);

      pdf.setFillColor(mr, mg, mb);
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(0.35);
      pdf.circle(mx(wx), my(wy), mw(6.2), 'FD');

      const wpLabel = wp.elevationMeters ? `${wp.name} (${wp.elevationMeters}m)` : wp.name;
      const isRightSide = wx > mapLeft + mapWidth * 0.75;
      const labelX = isRightSide ? wx - 10 : wx + 10;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(pxToPt(13));
      pdf.setTextColor(15, 23, 42);
      drawVecText(wpLabel, labelX, wy + 4, { align: isRightSide ? 'right' : 'left' });
    }
  }

  // ============================================================================
  // 3D. OPEN-TOPO ATTRIBUTION BADGE (DRAWN BEFORE INNER CORNER LABELS TO PREVENT OCCLUSION)
  // ============================================================================
  const openTopoAttribution = getOpenTopoPrintAttribution({
    useOpenTopoForPrint,
    printMapSourceMode,
    provider: effectiveOnlineProvider,
    hasRasterOverlay: showRasterForPrint,
  });

  if (openTopoAttribution.active) {
    const wmText = openTopoAttribution.watermarkText;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(8.8));
    const measuredW_px = pdf.getTextWidth(wmText) * (canvasW / pdfW);
    const cornerReserve = coordDisplayMode === 'NONE' ? 5 : 112;
    const leftCornerReserve = coordDisplayMode === 'NONE' ? 10 : 112;
    const maxBadgeW = Math.max(80, mapWidth - cornerReserve - leftCornerReserve);
    const padX = 7;
    const badgeH = 16;
    const badgeW = Math.min(maxBadgeW, measuredW_px + padX * 2);
    const badgeX = mapLeft + mapWidth - badgeW - cornerReserve;
    const badgeY = mapTop + mapHeight - badgeH - 4;

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.2);
    pdf.rect(mx(badgeX), my(badgeY), mw(badgeW), mh(badgeH), 'FD');

    pdf.setTextColor(15, 23, 42);
    drawVecText(wmText, badgeX + badgeW - padX, badgeY + 11.5, { align: 'right' });
  }

  // ============================================================================
  // 4. INNER-CORNER COORDINATE ANNOTATIONS (ALL 4 CORNERS: HORIZONTAL & VERTICAL)
  // ============================================================================
  if (coordDisplayMode !== 'NONE') {
    const cornerItems = getPrintCornerCoordinates(
      coverage.boundsUtm,
      mapZone,
      isSouthHemi,
      datum,
      coordDisplayMode,
      renderedCanvasProjectionMode === 'EPSG:3857' ? canvasGeoBounds.corners : undefined
    );
    const cornerFontPx = cornerItems.cornerFontPx;
    const lineStepPx = cornerFontPx + 4;
    const innerTickLen = 14;

    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.3);
    // NW inner L-tick
    drawVecLine(mapLeft + 2, mapTop + innerTickLen + 2, mapLeft + 2, mapTop + 2);
    drawVecLine(mapLeft + 2, mapTop + 2, mapLeft + innerTickLen + 2, mapTop + 2);
    // NE inner L-tick
    drawVecLine(mapLeft + mapWidth - innerTickLen - 2, mapTop + 2, mapLeft + mapWidth - 2, mapTop + 2);
    drawVecLine(mapLeft + mapWidth - 2, mapTop + 2, mapLeft + mapWidth - 2, mapTop + innerTickLen + 2);
    // SW inner L-tick
    drawVecLine(mapLeft + 2, mapTop + mapHeight - innerTickLen - 2, mapLeft + 2, mapTop + mapHeight - 2);
    drawVecLine(mapLeft + 2, mapTop + mapHeight - 2, mapLeft + innerTickLen + 2, mapTop + mapHeight - 2);
    // SE inner L-tick
    drawVecLine(
      mapLeft + mapWidth - innerTickLen - 2,
      mapTop + mapHeight - 2,
      mapLeft + mapWidth - 2,
      mapTop + mapHeight - 2
    );
    drawVecLine(
      mapLeft + mapWidth - 2,
      mapTop + mapHeight - 2,
      mapLeft + mapWidth - 2,
      mapTop + mapHeight - innerTickLen - 2
    );

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(pxToPt(cornerFontPx));

    const setCornerColor = (idx: number) => {
      if (coordDisplayMode === 'GEO' || coordDisplayMode === 'GEO_DD') {
        pdf.setTextColor(8, 47, 73);
      } else if (coordDisplayMode === 'UTM') {
        pdf.setTextColor(2, 44, 34);
      } else {
        if (idx === 0) pdf.setTextColor(2, 44, 34);
        else pdf.setTextColor(8, 47, 73);
      }
    };

    const drawCornerHaloText = (
      txt: string,
      xPx: number,
      yPx: number,
      idx: number,
      align: 'left' | 'right'
    ) => {
      if (!txt) return;
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineJoin?.('round');
      pdf.setLineWidth(0.45);
      pdf.text(txt, mx(xPx), my(yPx), { align, renderingMode: 'stroke' });
      setCornerColor(idx);
      pdf.text(txt, mx(xPx), my(yPx), { align, renderingMode: 'fill' });
      vectorTextCount++;
    };

    const drawRotatedCornerHaloText = (
      txt: string,
      xPx: number,
      yPx: number,
      idx: number,
      angleDeg: 90 | -90,
      align: 'left' | 'right'
    ) => {
      if (!txt) return;
      const textWidthMm = pdf.getTextWidth(txt);
      const textWidthPxY = textWidthMm * (canvasH / pdfH);
      let anchorYPx = yPx;
      if (angleDeg === 90) {
        if (align === 'right') anchorYPx = yPx + textWidthPxY;
      } else {
        if (align === 'right') anchorYPx = yPx - textWidthPxY;
      }
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineJoin?.('round');
      pdf.setLineWidth(0.45);
      pdf.text(txt, mx(xPx), my(anchorYPx), {
        angle: angleDeg,
        align: 'left',
        renderingMode: 'stroke',
      });
      setCornerColor(idx);
      pdf.text(txt, mx(xPx), my(anchorYPx), {
        angle: angleDeg,
        align: 'left',
        renderingMode: 'fill',
      });
      vectorTextCount++;
    };

    const hPadFromCornerX = 10;
    const vPadFromCornerY = 10 + cornerItems.nw.horizontalTexts.length * lineStepPx;

    // 1. HORIZONTAL inner-corner labels (Northing & Latitude) along Top & Bottom inner edges
    cornerItems.nw.horizontalTexts.forEach((txt, idx) => {
      drawCornerHaloText(txt, mapLeft + hPadFromCornerX, mapTop + 14 + idx * lineStepPx, idx, 'left');
    });
    cornerItems.ne.horizontalTexts.forEach((txt, idx) => {
      drawCornerHaloText(
        txt,
        mapLeft + mapWidth - hPadFromCornerX,
        mapTop + 14 + idx * lineStepPx,
        idx,
        'right'
      );
    });
    cornerItems.sw.horizontalTexts.forEach((txt, idx) => {
      const revIdx = cornerItems.sw.horizontalTexts.length - 1 - idx;
      drawCornerHaloText(
        txt,
        mapLeft + hPadFromCornerX,
        mapTop + mapHeight - 7 - revIdx * lineStepPx,
        idx,
        'left'
      );
    });
    cornerItems.se.horizontalTexts.forEach((txt, idx) => {
      const revIdx = cornerItems.se.horizontalTexts.length - 1 - idx;
      drawCornerHaloText(
        txt,
        mapLeft + mapWidth - hPadFromCornerX,
        mapTop + mapHeight - 7 - revIdx * lineStepPx,
        idx,
        'right'
      );
    });

    // 2. VERTICAL inner-corner labels (Easting & Longitude) along Left & Right inner edges
    cornerItems.nw.verticalTexts.forEach((txt, idx) => {
      drawRotatedCornerHaloText(
        txt,
        mapLeft + 14 + idx * lineStepPx,
        mapTop + vPadFromCornerY,
        idx,
        90,
        'right'
      );
    });
    cornerItems.sw.verticalTexts.forEach((txt, idx) => {
      drawRotatedCornerHaloText(
        txt,
        mapLeft + 14 + idx * lineStepPx,
        mapTop + mapHeight - vPadFromCornerY,
        idx,
        90,
        'left'
      );
    });
    cornerItems.ne.verticalTexts.forEach((txt, idx) => {
      drawRotatedCornerHaloText(
        txt,
        mapLeft + mapWidth - 14 - idx * lineStepPx,
        mapTop + vPadFromCornerY,
        idx,
        -90,
        'left'
      );
    });
    cornerItems.se.verticalTexts.forEach((txt, idx) => {
      drawRotatedCornerHaloText(
        txt,
        mapLeft + mapWidth - 14 - idx * lineStepPx,
        mapTop + mapHeight - vPadFromCornerY,
        idx,
        -90,
        'right'
      );
    });
  }

  pdf.restoreGraphicsState();

  // ============================================================================
  // 5. EXTERIOR WHITE COLLAR BAND, NEATLINE BORDERS, TICKS & COORDINATE NUMBERS
  // ============================================================================
  // Mask out the 4 collar bands around the inner map rectangle so any edge bleed is crisp
  pdf.setFillColor(255, 255, 255);
  // Top collar strip
  pdf.rect(
    mx(mapLeft - collarSizePx),
    my(mapTop - collarSizePx),
    mw(mapWidth + 2 * collarSizePx),
    mh(collarSizePx),
    'F'
  );
  // Bottom collar strip
  pdf.rect(
    mx(mapLeft - collarSizePx),
    my(mapTop + mapHeight),
    mw(mapWidth + 2 * collarSizePx),
    mh(collarSizePx),
    'F'
  );
  // Left collar strip
  pdf.rect(mx(mapLeft - collarSizePx), my(mapTop), mw(collarSizePx), mh(mapHeight), 'F');
  // Right collar strip
  pdf.rect(mx(mapLeft + mapWidth), my(mapTop), mw(collarSizePx), mh(mapHeight), 'F');

  // Inner Neatline Border & Outer Collar Border
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(0.45);
  pdf.rect(mapX, mapY, mapW, mapH, 'S');
  vectorLineCount += 4;

  pdf.setLineWidth(0.32);
  pdf.rect(
    mx(mapLeft - collarSizePx),
    my(mapTop - collarSizePx),
    mw(mapWidth + 2 * collarSizePx),
    mh(mapHeight + 2 * collarSizePx),
    'S'
  );
  vectorLineCount += 4;

  // 5A. UTM Northing & Easting Ticks and Labels in the Collar
  if (showUtmGrid) {
    pdf.setDrawColor(4, 120, 87); // #047857
    pdf.setLineWidth(0.35);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(pxToPt(12));
    pdf.setTextColor(6, 78, 59); // #064e3b

    for (const line of utmLinesE) {
      const eastingLabel = `${line.value} mE`;
      if (line.topEdgeNormX !== null) {
        const lineX = mapLeft + line.topEdgeNormX * mapWidth;
        if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
          drawVecLine(lineX, mapTop, lineX, mapTop - 6);
          if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
            drawVecText(eastingLabel, lineX, mapTop - (showDmsGraticule ? 21 : 11), {
              align: 'center',
            });
          }
        }
      }
      if (line.bottomEdgeNormX !== null) {
        const lineX = mapLeft + line.bottomEdgeNormX * mapWidth;
        if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
          drawVecLine(lineX, mapTop + mapHeight, lineX, mapTop + mapHeight + 6);
          if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
            drawVecText(
              eastingLabel,
              lineX,
              mapTop + mapHeight + (showDmsGraticule ? 29 : 21),
              { align: 'center' }
            );
          }
        }
      }
    }

    for (const line of utmLinesN) {
      const northingLabel = `${line.value} mN`;
      if (line.leftEdgeNormY !== null) {
        const lineY = mapTop + line.leftEdgeNormY * mapHeight;
        if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
          drawVecLine(mapLeft, lineY, mapLeft - 6, lineY);
          drawRotatedVecText(
            northingLabel,
            mapLeft - (showDmsGraticule ? 22 : 12),
            lineY,
            90,
            'center'
          );
        }
      }
      if (line.rightEdgeNormY !== null) {
        const lineY = mapTop + line.rightEdgeNormY * mapHeight;
        if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
          drawVecLine(mapLeft + mapWidth, lineY, mapLeft + mapWidth + 6, lineY);
          drawRotatedVecText(
            northingLabel,
            mapLeft + mapWidth + (showDmsGraticule ? 24 : 15),
            lineY,
            -90,
            'center'
          );
        }
      }
    }
  }

  // 5B. Geographic (Lat / Long DMS or DD) Ticks and Labels in the Collar
  if (showDmsGraticule) {
    pdf.setDrawColor(2, 132, 199); // #0284c7
    pdf.setLineWidth(0.32);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(pxToPt(11.5));
    pdf.setTextColor(12, 74, 110); // #0c4a6e

    const formatGraticuleVal = (arcSec: number, isLat: boolean) =>
      coordDisplayMode === 'GEO_DD'
        ? `${(arcSec / 3600).toFixed(4)}°`
        : formatArcSecDms(arcSec, isLat);

    for (const item of geoLinesLon) {
      const dmsLabel = formatGraticuleVal(item.value, false);
      if (item.topEdgeNormX !== null) {
        const lineX = mapLeft + item.topEdgeNormX * mapWidth;
        if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
          drawVecLine(lineX, mapTop, lineX, mapTop - 5);
          if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
            drawVecText(dmsLabel, lineX, mapTop - 7, { align: 'center' });
          }
        }
      }
      if (item.bottomEdgeNormX !== null) {
        const lineX = mapLeft + item.bottomEdgeNormX * mapWidth;
        if (lineX >= mapLeft + 15 && lineX <= mapLeft + mapWidth - 15) {
          drawVecLine(lineX, mapTop + mapHeight, lineX, mapTop + mapHeight + 5);
          if (lineX >= mapLeft + 24 && lineX <= mapLeft + mapWidth - 24) {
            drawVecText(dmsLabel, lineX, mapTop + mapHeight + 15, { align: 'center' });
          }
        }
      }
    }

    for (const item of geoLinesLat) {
      const dmsLabel = formatGraticuleVal(item.value, true);
      if (item.leftEdgeNormY !== null) {
        const lineY = mapTop + item.leftEdgeNormY * mapHeight;
        if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
          drawVecLine(mapLeft, lineY, mapLeft - 5, lineY);
          drawRotatedVecText(dmsLabel, mapLeft - 8, lineY, 90, 'center');
        }
      }
      if (item.rightEdgeNormY !== null) {
        const lineY = mapTop + item.rightEdgeNormY * mapHeight;
        if (lineY >= mapTop + 28 && lineY <= mapTop + mapHeight - 28) {
          drawVecLine(mapLeft + mapWidth, lineY, mapLeft + mapWidth + 5, lineY);
          drawRotatedVecText(dmsLabel, mapLeft + mapWidth + 10, lineY, -90, 'center');
        }
      }
    }
  }

  // ============================================================================
  // 6. TOP HEADER / TITLE BLOCK (NATIVE VECTOR BOX, LOGO & TEXT)
  // ============================================================================
  const headerW = canvasW - 2 * outerMarginPx;
  pdf.setFillColor(15, 23, 42); // #0f172a
  pdf.rect(mx(outerMarginPx), my(outerMarginPx), mw(headerW), mh(headerHeight), 'F');

  const displayTitle =
    mapTitle.trim() || `PETA TOPOGRAFI ${activeMapTitle.toUpperCase()}`;
  const displaySubtitle = mapSubtitle.trim() || `LEMBAR PETA CETAK ${paperSize}`;
  const displaySheetNumber = sheetNumber.trim() || 'LEMBAR 5087-IV';

  const logoSize = 54;
  const logoX = outerMarginPx + 6;
  const logoY = outerMarginPx + 4;
  let hasLogo = false;
  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    try {
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.2);
      pdf.rect(mx(logoX), my(logoY), mw(logoSize), mh(logoSize), 'FD');
      pdf.addImage(
        logoDataUrl,
        'PNG',
        mx(logoX + 1),
        my(logoY + 1),
        mw(logoSize - 2),
        mh(logoSize - 2),
        undefined,
        'FAST'
      );
      pdf.setDrawColor(51, 65, 85);
      pdf.setLineWidth(0.25);
      drawVecLine(
        logoX + logoSize + 8,
        outerMarginPx + 10,
        logoX + logoSize + 8,
        outerMarginPx + headerHeight - 10
      );
      hasLogo = true;
    } catch {
      hasLogo = false;
    }
  }

  const titleStartX = hasLogo ? logoX + logoSize + 18 : outerMarginPx + 16;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxToPt(isLand ? 20.5 : 17.5));
  pdf.setTextColor(255, 255, 255);
  drawVecText(displayTitle, titleStartX, outerMarginPx + 27);

  pdf.setFontSize(pxToPt(isLand ? 12 : 11));
  pdf.setTextColor(203, 213, 225);
  drawVecText(displaySubtitle, titleStartX, outerMarginPx + 47);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(pxToPt(isLand ? 14.5 : 13));
  pdf.setTextColor(251, 191, 36); // #fbbf24
  drawVecText(displaySheetNumber, canvasW - outerMarginPx - 16, outerMarginPx + 36, {
    align: 'right',
  });

  // ============================================================================
  // 7. MINIMALIST 3-BOX CARTOGRAPHIC FOOTER (UNIFIED WITH CANVAS VIA PrintLayoutSpecMm)
  // ============================================================================
  const footerTop = layoutSpec.footerTopMm * layoutSpec.logicalPxPerMmY;
  const boxH = layoutSpec.boxH_mm * layoutSpec.logicalPxPerMmY;
  const boxScaleMul = isLand ? Math.min(fontScaleMul, 1.08) : Math.min(fontScaleMul, 1.0);

  const box1X = layoutSpec.box1RectMm.xMm * layoutSpec.logicalPxPerMmX;
  const box1W = layoutSpec.box1RectMm.wMm * layoutSpec.logicalPxPerMmX;
  const box2X = layoutSpec.box2RectMm.xMm * layoutSpec.logicalPxPerMmX;
  const box2W = layoutSpec.box2RectMm.wMm * layoutSpec.logicalPxPerMmX;
  const box3X = layoutSpec.box3RectMm.xMm * layoutSpec.logicalPxPerMmX;
  const box3W = layoutSpec.box3RectMm.wMm * layoutSpec.logicalPxPerMmX;

  const legend = buildUnifiedFooterLegendData({
    scaleRatio,
    coordDisplayMode,
    datum,
    datumName,
    mapZone,
    isSouthHemi,
    centerUtm: coverage.centerUtm,
    centerLatLon,
    magneticDeclinationDeg: gridConvergenceInfo.magneticDeclinationDeg,
    convergenceAbsDeg: gridConvergenceInfo.convergenceAbsDeg,
    convergenceDirection: gridConvergenceInfo.direction,
    gmAngleDeg: gridConvergenceInfo.gmAngleDeg,
    gmAngleAbsDeg: gridConvergenceInfo.gmAngleAbsDeg,
    useOpenTopoForPrint,
    printMapSourceMode,
    effectiveOnlineProvider,
    showRasterForPrint,
  });

  // ----------------------------------------------------------------------------
  // BOX 1 (LEFT): SKALA PETA & GRAPHIC BAR SCALE
  // ----------------------------------------------------------------------------
  if (showBarScale) {
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(71, 85, 105);
    pdf.setLineWidth(0.32);
    pdf.rect(mx(box1X), my(footerTop), mw(box1W), mh(boxH), 'FD');

    pdf.setFillColor(15, 23, 42);
    pdf.rect(mx(box1X), my(footerTop), mw(box1W), mh(24), 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(12, boxScaleMul));
    pdf.setTextColor(255, 255, 255);
    drawVecText('SKALA PETA', box1X + 12, footerTop + 16);

    pdf.setFontSize(pxToPt(isLand ? 19.5 : 17.5, boxScaleMul));
    pdf.setTextColor(15, 23, 42);
    drawVecText(legend.scaleText, box1X + 12, footerTop + 56, {
      maxWidth: mw(box1W - 24),
    });

    pdf.setFontSize(pxToPt(isLand ? 12.5 : 11.5, boxScaleMul));
    pdf.setTextColor(30, 41, 59);
    drawVecText(legend.scaleComparisonText, box1X + 12, footerTop + 82, {
      maxWidth: mw(box1W - 24),
    });

    const barStartY = footerTop + 124;
    const barStartX = box1X + 16;
    const metersPerPxCanvas = coverage.groundWidthMeters / mapWidth;
    const stepUnit = Math.round(scaleRatio / 100);
    const barSteps = [stepUnit, stepUnit, stepUnit * 2];
    const maxAvailBarPx = Math.max(40, box1W - 36);
    const totalRawBarPx = barSteps.reduce((acc, s) => acc + s / metersPerPxCanvas, 0);
    const barClampScale = totalRawBarPx > maxAvailBarPx ? maxAvailBarPx / totalRawBarPx : 1;

    let currentX = barStartX;
    let currentDist = 0;

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(pxToPt(11, boxScaleMul));
    pdf.setTextColor(15, 23, 42);
    drawVecText('0', currentX, barStartY - 7, { align: 'center' });

    for (let i = 0; i < barSteps.length; i++) {
      const stepMeters = barSteps[i];
      const stepPx = (stepMeters / metersPerPxCanvas) * barClampScale;
      currentDist += stepMeters;

      if (i % 2 === 0) {
        pdf.setFillColor(15, 23, 42);
      } else {
        pdf.setFillColor(255, 255, 255);
      }
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.32);
      pdf.rect(mx(currentX), my(barStartY), mw(stepPx), mh(11), 'FD');

      drawVecLine(currentX + stepPx, barStartY - 4, currentX + stepPx, barStartY + 11);

      currentX += stepPx;
      const distLabel =
        currentDist >= 1000
          ? `${(currentDist / 1000).toFixed(currentDist % 1000 === 0 ? 0 : 1)} km`
          : `${currentDist} m`;
      drawVecText(distLabel, currentX, barStartY - 7, { align: 'center' });
    }
  }

  // ----------------------------------------------------------------------------
  // BOX 2 (CENTER): DIAGRAM UTARA, DEKLINASI (δ), GRID CONVERGENCE (γ), GMA & WMM-2025
  // ----------------------------------------------------------------------------
  if (showNorthArrow) {
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(71, 85, 105);
    pdf.setLineWidth(0.32);
    pdf.rect(mx(box2X), my(footerTop), mw(box2W), mh(boxH), 'FD');

    pdf.setFillColor(15, 23, 42);
    pdf.rect(mx(box2X), my(footerTop), mw(box2W), mh(24), 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(12, boxScaleMul));
    pdf.setTextColor(255, 255, 255);
    drawVecText(
      'DIAGRAM UTARA, DEKLINASI, GRID CONVERGENCE & GMA',
      box2X + 10,
      footerTop + 16,
      { maxWidth: mw(box2W - 20) }
    );

    const diagX = layoutSpec.northDiagramRectMm.xMm * layoutSpec.logicalPxPerMmX;
    const diagY = layoutSpec.northDiagramRectMm.yMm * layoutSpec.logicalPxPerMmY;
    const diagW = layoutSpec.northDiagramRectMm.wMm * layoutSpec.logicalPxPerMmX;
    const diagH = layoutSpec.northDiagramRectMm.hMm * layoutSpec.logicalPxPerMmY;

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.24);
    pdf.rect(mx(diagX), my(diagY), mw(diagW), mh(diagH), 'FD');

    pdf.setFont('helvetica', 'bold');
    const diagTitlePt = pxToPt(9.2, boxScaleMul);
    pdf.setFontSize(diagTitlePt);
    pdf.setTextColor(15, 23, 42);
    drawVecText('DIAGRAM UTARA', diagX + diagW / 2, diagY + 12, { align: 'center' });

    const vx = diagX + Math.round(diagW * 0.45);
    const vy = diagY + diagH - 12;

    const gnSign = gridConvergenceInfo.direction === 'W' ? -1 : 1;
    const mnSign = gridConvergenceInfo.magneticDeclinationDeg >= 0 ? 1 : -1;
    const gnAngle = gnSign * 0.18;
    const mnAngle = mnSign * 0.2;
    const tgtAngle = (70 * Math.PI) / 180;

    const tnLen = Math.max(36, diagH - 38);
    const gnLen = tnLen - 6;
    const mnLen = tnLen - 14;
    const tgtLen = Math.min(tnLen - 12, diagW * 0.48);

    const polarPt = (angRad: number, r: number): [number, number] => [
      vx + Math.sin(angRad) * r,
      vy - Math.cos(angRad) * r,
    ];

    // GMA callout
    const rGmaArc = 36;
    const [gx1, gy1] = polarPt((gnAngle + mnAngle) / 2, rGmaArc);
    const gx2 = vx - 22;
    const gy2 = vy - 36;
    pdf.setDrawColor(22, 163, 74);
    pdf.setLineWidth(0.3);
    drawVecLine(gx1, gy1, gx2, gy2);
    pdf.setTextColor(21, 128, 61);
    drawVecText('GMA', gx2 - 2, gy2 + 3, { align: 'right' });

    // Declination (δ) vector callout (real Greek δ glyph, NEVER 'd')
    const [mx1, my1] = polarPt(0, 48);
    const [mx2, my2] = polarPt(mnAngle, 48);
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.28);
    drawVecLine(mx1, my1, mx2, my2);
    drawVecLine((mx1 + mx2) / 2, (my1 + my2) / 2, vx - 22, vy - 53);
    const symPt = pxToPt(9.5, boxScaleMul);
    const symWidthMm = symPt * 0.352778 * 0.62;
    drawVectorGreekSymbol('delta', mx(vx - 24) - symWidthMm, my(vy - 50), symPt, [15, 23, 42]);

    // Grid Convergence (γ) vector callout (real Greek γ glyph, NEVER 'g')
    const [cx1, cy1] = polarPt(gnAngle, 60);
    const [cx2, cy2] = polarPt(0, 60);
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.28);
    drawVecLine(cx1, cy1, cx2, cy2);
    drawVecLine((cx1 + cx2) / 2, (cy1 + cy2) / 2, vx - 22, vy - 70);
    drawVectorGreekSymbol('gamma', mx(vx - 24) - symWidthMm, my(vy - 67), symPt, [3, 105, 161]);

    // 4 Main Rays: GN, TN, MN, Tgt
    const [gnTipX, gnTipY] = polarPt(gnAngle, gnLen);
    pdf.setDrawColor(2, 132, 199);
    pdf.setLineWidth(0.4);
    drawVecLine(vx, vy, gnTipX, gnTipY);
    pdf.setFontSize(pxToPt(9.8, boxScaleMul));
    pdf.setTextColor(3, 105, 161);
    drawVecText('GN', gnTipX - 2, gnTipY - 2, { align: 'right' });

    const [tnTipX, tnTipY] = polarPt(0, tnLen);
    pdf.setDrawColor(15, 23, 42);
    drawVecLine(vx, vy, tnTipX, tnTipY);
    pdf.setTextColor(15, 23, 42);
    drawVecText('TN', tnTipX + 1, tnTipY - 3, { align: 'center' });

    const [mnTipX, mnTipY] = polarPt(mnAngle, mnLen);
    drawVecLine(vx, vy, mnTipX, mnTipY);
    drawVecText('MN', mnTipX + 3, mnTipY, { align: 'left' });

    const [tgtTipX, tgtTipY] = polarPt(tgtAngle, tgtLen);
    pdf.setLineWidth(0.35);
    drawVecLine(vx, vy, tgtTipX, tgtTipY);
    drawVecText('Tgt', tgtTipX + 3, tgtTipY + 2, { align: 'left' });

    // Right Sub-Panel inside Box 2: Declination (δ), Grid Convergence (γ), GMA, WMM-2025 & Usage Example
    const infoX = layoutSpec.northInfoRectMm.xMm * layoutSpec.logicalPxPerMmX;
    const infoW = layoutSpec.northInfoRectMm.wMm * layoutSpec.logicalPxPerMmX;

    const infoFontPt = pxToPt(isLand ? 10.8 : 9.8, boxScaleMul);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(infoFontPt);
    drawVecMixedGreekText(
      legend.declinationLabelWithSymbol,
      infoX,
      footerTop + 41,
      infoFontPt,
      [15, 23, 42]
    );
    drawVecMixedGreekText(
      legend.convergenceLabelWithSymbol,
      infoX,
      footerTop + 57,
      infoFontPt,
      [3, 105, 161]
    );

    pdf.setTextColor(6, 78, 59);
    drawVecText(legend.gmaLabelWithSymbol, infoX, footerTop + 73, {
      maxWidth: mw(infoW - 8),
    });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(isLand ? 9.2 : 8.6, boxScaleMul));
    pdf.setTextColor(71, 85, 105);
    drawVecText(legend.wmmModelAndDateLine, infoX, footerTop + 88, {
      maxWidth: mw(infoW - 8),
    });

    const guideBoxY = footerTop + 95;
    const guideBoxH = Math.max(42, boxH - 101);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.24);
    pdf.rect(mx(infoX), my(guideBoxY), mw(infoW), mh(guideBoxH), 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(isLand ? 10.0 : 9.2, boxScaleMul));
    pdf.setTextColor(15, 23, 42);
    drawVecText('CONTOH CARA PENGGUNAAN (SATUAN DMS):', infoX + 6, guideBoxY + 14, {
      maxWidth: mw(infoW - 12),
    });

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(pxToPt(isLand ? 9.5 : 8.8, boxScaleMul));
    pdf.setTextColor(21, 128, 61);
    drawVecText(legend.sampleCompassToMapText, infoX + 6, guideBoxY + 32, {
      maxWidth: mw(infoW - 12),
    });

    pdf.setTextColor(29, 78, 216);
    drawVecText(legend.sampleMapToCompassText, infoX + 6, guideBoxY + 49, {
      maxWidth: mw(infoW - 12),
    });
  }

  // ----------------------------------------------------------------------------
  // BOX 3 (RIGHT): KOORDINAT, DATUM, PUSAT LEMBAR & ATRIBUSI
  // ----------------------------------------------------------------------------
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(71, 85, 105);
  pdf.setLineWidth(0.32);
  pdf.rect(mx(box3X), my(footerTop), mw(box3W), mh(boxH), 'FD');

  pdf.setFillColor(15, 23, 42);
  pdf.rect(mx(box3X), my(footerTop), mw(box3W), mh(24), 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxToPt(12, boxScaleMul));
  pdf.setTextColor(255, 255, 255);
  drawVecText('KOORDINAT & DATUM', box3X + 10, footerTop + 16, {
    maxWidth: mw(box3W - 20),
  });

  const yRow1 = legend.attributionActive ? footerTop + 41 : footerTop + 48;
  const yRow2 = legend.attributionActive ? footerTop + 59 : footerTop + 72;
  const yRow3 = legend.attributionActive ? footerTop + 78 : footerTop + 98;
  const yRow4 = legend.attributionActive ? footerTop + 95 : footerTop + 118;
  const yRow5 = legend.attributionActive ? footerTop + 112 : footerTop + 138;
  const box3ContentW_mm = mw(Math.max(40, box3W - 20));

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(pxToPt(isLand ? 10.8 : 9.8, boxScaleMul));
  pdf.setTextColor(15, 23, 42);
  drawVecText(`• SISTEM KOORDINAT: ${legend.coordSysValue}`, box3X + 10, yRow1, {
    maxWidth: box3ContentW_mm,
  });

  pdf.setTextColor(30, 41, 59);
  drawVecText(`• DATUM: ${legend.datumName}`, box3X + 10, yRow2, {
    maxWidth: box3ContentW_mm,
  });

  pdf.setTextColor(15, 23, 42);
  drawVecText('• PUSAT LEMBAR PETA:', box3X + 10, yRow3, {
    maxWidth: box3ContentW_mm,
  });

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(pxToPt(isLand ? 10.4 : 9.4, boxScaleMul));
  pdf.setTextColor(6, 78, 59);
  drawVecText(legend.centerUtmLine, box3X + 10, yRow4, {
    maxWidth: box3ContentW_mm,
  });

  pdf.setTextColor(12, 74, 110);
  drawVecText(legend.centerGeoLine, box3X + 10, yRow5, {
    maxWidth: box3ContentW_mm,
  });

  if (legend.attributionActive && legend.attributionFooterText) {
    const dividerY = footerTop + 123;
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.2);
    drawVecLine(box3X + 10, dividerY, box3X + box3W - 10, dividerY);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(pxToPt(isLand ? 8.8 : 8.2, boxScaleMul));
    pdf.setTextColor(4, 120, 87);
    const wrappedAttr =
      typeof pdf.splitTextToSize === 'function'
        ? (pdf.splitTextToSize(legend.attributionFooterText, box3ContentW_mm) as string[]).slice(0, 2)
        : [legend.attributionFooterText];
    wrappedAttr.forEach((line, idx) => {
      drawVecText(line, box3X + 10, dividerY + 14 + idx * 12, {
        maxWidth: box3ContentW_mm,
      });
    });
  }

  return {
    vectorLineCount,
    vectorTextCount,
    mapRectMm: { mapX, mapY, mapW, mapH },
  };
}
