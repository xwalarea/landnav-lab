export const MM_TO_PT = 72 / 25.4;
export const PRINT_LOGICAL_REFERENCE_DPI = 150;
export const PRINT_MM_PER_INCH = 25.4;
export const PRINT_LOGICAL_PX_PER_MM = PRINT_LOGICAL_REFERENCE_DPI / PRINT_MM_PER_INCH;

export type PrintPaperSize = 'A4' | 'F4' | 'A3';

export interface PaperSizeSpecMm {
  id: PrintPaperSize;
  label: string;
  shortMm: number;
  longMm: number;
  isProOnly: boolean;
}

export const PRINT_PAPER_SPECS_MM: Record<PrintPaperSize, PaperSizeSpecMm> = {
  A4: {
    id: 'A4',
    label: 'A4',
    shortMm: 210,
    longMm: 297,
    isProOnly: false,
  },
  F4: {
    id: 'F4',
    label: 'F4 / Folio',
    shortMm: 215,
    longMm: 330,
    isProOnly: false,
  },
  A3: {
    id: 'A3',
    label: 'A3',
    shortMm: 297,
    longMm: 420,
    isProOnly: true,
  },
};

export const ALL_PRINT_PAPER_SIZES: readonly PrintPaperSize[] = ['A4', 'F4', 'A3'];

export const PRINT_PAPER_SIZE_STORAGE_KEY = 'landnav_print_paper_size_v1';

export function normalizePrintPaperSize(raw?: string | null): PrintPaperSize {
  const upper = String(raw || 'A4').trim().toUpperCase();
  if (upper === 'A3') return 'A3';
  if (upper === 'F4' || upper === 'FOLIO') return 'F4';
  // Legacy 'LETTER' and any unrecognized value safely falls back to 'A4'
  return 'A4';
}

export function readSafeInitialPrintPaperSize(): PrintPaperSize {
  if (typeof window === 'undefined') return 'A4';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramPaper = params.get('paperSize') || params.get('paper');
    if (paramPaper) {
      return normalizePrintPaperSize(paramPaper);
    }
    const stored =
      window.localStorage.getItem(PRINT_PAPER_SIZE_STORAGE_KEY) ||
      window.localStorage.getItem('landnav_print_paper_size');
    if (stored) {
      const normalized = normalizePrintPaperSize(stored);
      if (normalized !== stored) {
        try {
          window.localStorage.setItem(PRINT_PAPER_SIZE_STORAGE_KEY, normalized);
        } catch {
          // Ignore storage quota / private mode error
        }
      }
      return normalized;
    }
  } catch {
    // Ignore URL / localStorage access errors
  }
  return 'A4';
}

export function getPaperDimensionsMm(
  paperSize: PrintPaperSize = 'A4',
  orientation: 'landscape' | 'portrait' = 'landscape'
): { paperWidthMm: number; paperHeightMm: number } {
  const normalized = normalizePrintPaperSize(paperSize);
  const spec = PRINT_PAPER_SPECS_MM[normalized];
  const isLand = orientation === 'landscape';
  return {
    paperWidthMm: isLand ? spec.longMm : spec.shortMm,
    paperHeightMm: isLand ? spec.shortMm : spec.longMm,
  };
}

export interface PrintBoxRectMm {
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
}

export interface PrintLayoutSpecMm {
  paperSize: PrintPaperSize;
  orientation: 'landscape' | 'portrait';
  pageW_mm: number;
  pageH_mm: number;
  outerMarginMm: number;
  collarMm: number;
  headerHeightMm: number;
  headerGapMm: number;
  footerGapMm: number;
  footerHeightMm: number;
  headerRectMm: PrintBoxRectMm;
  logoRectMm: PrintBoxRectMm;
  mapRectMm: PrintBoxRectMm;
  collarRectMm: PrintBoxRectMm;
  footerTopMm: number;
  boxH_mm: number;
  boxGapMm: number;
  box1RectMm: PrintBoxRectMm;
  box2RectMm: PrintBoxRectMm;
  box3RectMm: PrintBoxRectMm;
  northDiagramRectMm: PrintBoxRectMm;
  northInfoRectMm: PrintBoxRectMm;
  footerHeaderBarH_mm: number;
  /** Logical 150-DPI reference dimensions (matching canvas coordinate space) */
  logicalWidthPx: number;
  logicalHeightPx: number;
  logicalPxPerMmX: number;
  logicalPxPerMmY: number;
}

/**
 * Single physical-millimeter layout engine shared by ALL paper sizes (A4, A3, F4, Letter),
 * ALL orientations (landscape, portrait), ALL DPI levels (75–300 DPI), and ALL output targets
 * (Canvas Preview, PNG, JPG, GeoPDF, and Browser Print).
 *
 * Every margin, collar band, header, map neatline, and 3-box footer card is defined strictly in
 * physical millimeters (`mm`) so changing DPI only sharpens pixel density (`dpi / 25.4`) without
 * altering relative proportions or causing clipping.
 */
export function computePrintLayoutSpecMm(
  paperSize: PrintPaperSize = 'A4',
  orientation: 'landscape' | 'portrait' = 'landscape',
  overridePageMm?: { pageW_mm: number; pageH_mm: number }
): PrintLayoutSpecMm {
  const normalizedPaper = normalizePrintPaperSize(paperSize);
  const isLand = orientation === 'landscape';
  const defaultDims = getPaperDimensionsMm(normalizedPaper, orientation);
  const pageW_mm =
    overridePageMm && Number.isFinite(overridePageMm.pageW_mm) && overridePageMm.pageW_mm > 0
      ? overridePageMm.pageW_mm
      : defaultDims.paperWidthMm;
  const pageH_mm =
    overridePageMm && Number.isFinite(overridePageMm.pageH_mm) && overridePageMm.pageH_mm > 0
      ? overridePageMm.pageH_mm
      : defaultDims.paperHeightMm;

  // Physical millimeter constants calibrated so A4/A3 at 150 DPI align 1:1 with neatline precision
  const outerMarginMm = 38 / PRINT_LOGICAL_PX_PER_MM; // ~6.4347 mm
  const collarMm = 36 / PRINT_LOGICAL_PX_PER_MM; // ~6.0960 mm
  const headerHeightMm = 62 / PRINT_LOGICAL_PX_PER_MM; // ~10.4987 mm
  const headerGapMm = 6 / PRINT_LOGICAL_PX_PER_MM; // ~1.0160 mm
  const footerGapMm = 8 / PRINT_LOGICAL_PX_PER_MM; // ~1.3547 mm
  const footerHeightMm = (isLand ? 160 : 170) / PRINT_LOGICAL_PX_PER_MM; // ~27.093 / ~28.787 mm

  const mapX_mm = outerMarginMm + collarMm;
  const mapY_mm = outerMarginMm + headerHeightMm + headerGapMm + collarMm;
  const mapW_mm = Math.max(10, pageW_mm - 2 * (outerMarginMm + collarMm));
  const mapH_mm = Math.max(
    10,
    pageH_mm - mapY_mm - outerMarginMm - footerHeightMm - footerGapMm - collarMm
  );

  const headerRectMm: PrintBoxRectMm = {
    xMm: outerMarginMm,
    yMm: outerMarginMm,
    wMm: Math.max(10, pageW_mm - 2 * outerMarginMm),
    hMm: headerHeightMm,
  };

  const logoSizeMm = 54 / PRINT_LOGICAL_PX_PER_MM; // ~9.144 mm
  const logoRectMm: PrintBoxRectMm = {
    xMm: outerMarginMm + 6 / PRINT_LOGICAL_PX_PER_MM,
    yMm: outerMarginMm + 4 / PRINT_LOGICAL_PX_PER_MM,
    wMm: logoSizeMm,
    hMm: logoSizeMm,
  };

  const mapRectMm: PrintBoxRectMm = {
    xMm: mapX_mm,
    yMm: mapY_mm,
    wMm: mapW_mm,
    hMm: mapH_mm,
  };

  const collarRectMm: PrintBoxRectMm = {
    xMm: mapX_mm - collarMm,
    yMm: mapY_mm - collarMm,
    wMm: mapW_mm + 2 * collarMm,
    hMm: mapH_mm + 2 * collarMm,
  };

  const footerTopMm = mapY_mm + mapH_mm + collarMm + footerGapMm;
  const totalFooterW_mm = headerRectMm.wMm;
  const boxH_mm = footerHeightMm;
  const boxGapMm = (isLand ? 10 : 8) / PRINT_LOGICAL_PX_PER_MM;

  // Consistent proportional 3-box widths across ALL paper widths (A4, A3, F4, Letter)
  const box1Ratio = isLand ? 356 / 1678 : 280 / 1164;
  const box2Ratio = isLand ? 886 / 1678 : 588 / 1164;
  const box1W_mm = totalFooterW_mm * box1Ratio;
  const box2W_mm = totalFooterW_mm * box2Ratio;
  const box3W_mm = Math.max(10, totalFooterW_mm - box1W_mm - box2W_mm - 2 * boxGapMm);

  const box1X_mm = outerMarginMm;
  const box2X_mm = box1X_mm + box1W_mm + boxGapMm;
  const box3X_mm = box2X_mm + box2W_mm + boxGapMm;

  const box1RectMm: PrintBoxRectMm = {
    xMm: box1X_mm,
    yMm: footerTopMm,
    wMm: box1W_mm,
    hMm: boxH_mm,
  };
  const box2RectMm: PrintBoxRectMm = {
    xMm: box2X_mm,
    yMm: footerTopMm,
    wMm: box2W_mm,
    hMm: boxH_mm,
  };
  const box3RectMm: PrintBoxRectMm = {
    xMm: box3X_mm,
    yMm: footerTopMm,
    wMm: box3W_mm,
    hMm: boxH_mm,
  };

  const footerHeaderBarH_mm = 24 / PRINT_LOGICAL_PX_PER_MM; // ~4.064 mm
  const diagPadMm = 6 / PRINT_LOGICAL_PX_PER_MM;
  const desiredDiagW_mm = (isLand ? 210 : 144) / PRINT_LOGICAL_PX_PER_MM;
  const diagW_mm = Math.min(desiredDiagW_mm, box2W_mm * (isLand ? 0.3 : 0.28));
  const northDiagramRectMm: PrintBoxRectMm = {
    xMm: box2X_mm + diagPadMm,
    yMm: footerTopMm + footerHeaderBarH_mm + 4 / PRINT_LOGICAL_PX_PER_MM,
    wMm: diagW_mm,
    hMm: Math.max(10, boxH_mm - footerHeaderBarH_mm - 10 / PRINT_LOGICAL_PX_PER_MM),
  };

  const infoGapMm = 10 / PRINT_LOGICAL_PX_PER_MM;
  const infoRightPadMm = 6 / PRINT_LOGICAL_PX_PER_MM;
  const infoX_mm = northDiagramRectMm.xMm + northDiagramRectMm.wMm + infoGapMm;
  const northInfoRectMm: PrintBoxRectMm = {
    xMm: infoX_mm,
    yMm: northDiagramRectMm.yMm,
    wMm: Math.max(10, box2X_mm + box2W_mm - infoRightPadMm - infoX_mm),
    hMm: northDiagramRectMm.hMm,
  };

  const logicalWidthPx = Math.round(pageW_mm * PRINT_LOGICAL_PX_PER_MM);
  const logicalHeightPx = Math.round(pageH_mm * PRINT_LOGICAL_PX_PER_MM);

  return {
    paperSize: normalizedPaper,
    orientation,
    pageW_mm,
    pageH_mm,
    outerMarginMm,
    collarMm,
    headerHeightMm,
    headerGapMm,
    footerGapMm,
    footerHeightMm,
    headerRectMm,
    logoRectMm,
    mapRectMm,
    collarRectMm,
    footerTopMm,
    boxH_mm,
    boxGapMm,
    box1RectMm,
    box2RectMm,
    box3RectMm,
    northDiagramRectMm,
    northInfoRectMm,
    footerHeaderBarH_mm,
    logicalWidthPx,
    logicalHeightPx,
    logicalPxPerMmX: logicalWidthPx / pageW_mm,
    logicalPxPerMmY: logicalHeightPx / pageH_mm,
  };
}
