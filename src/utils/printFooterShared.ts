import {
  formatAngleDms,
  formatDMS,
  getDatumInfo,
  getOpenTopoPrintAttribution,
  OnlineTileProvider,
} from './geo';
import { PrintLayoutSpecMm } from './printLayoutSpec';
import { GeodeticDatum } from '../types/map';

export type PrintCoordDisplayModeShared = 'UTM' | 'GEO' | 'GEO_DD' | 'BOTH' | 'NONE';

export interface UnifiedFooterLegendData {
  scaleText: string;
  scaleComparisonText: string;
  declinationLabelWithSymbol: string;
  convergenceLabelWithSymbol: string;
  gmaLabelWithSymbol: string;
  wmmModelAndDateLine: string;
  wmmDateIso: string;
  sampleCompassToMapText: string;
  sampleMapToCompassText: string;
  coordSysValue: string;
  datumName: string;
  centerUtmLine: string;
  centerGeoLine: string;
  attributionActive: boolean;
  attributionFooterText: string;
  attributionWatermarkText: string;
}

export function formatPrintLegendDateIso(date: Date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatSecToDmsCompact(totalSec: number): string {
  const abs = Math.max(0, Math.round(Math.abs(totalSec)));
  const d = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  return `${d}° ${String(m).padStart(2, '0')}' ${String(s).padStart(2, '0')}"`;
}

/**
 * Single source of truth for ALL footer legend text lines rendered identically on
 * Canvas Preview, PNG, JPG, and GeoPDF/PDF.
 */
export function buildUnifiedFooterLegendData(params: {
  scaleRatio: number;
  coordDisplayMode: PrintCoordDisplayModeShared;
  datum: GeodeticDatum;
  datumName?: string;
  mapZone: number;
  isSouthHemi: boolean;
  centerUtm: [number, number];
  centerLatLon: { lat: number; lon: number };
  magneticDeclinationDeg: number;
  convergenceAbsDeg: number;
  convergenceDirection: 'W' | 'E';
  gmAngleDeg: number;
  gmAngleAbsDeg: number;
  useOpenTopoForPrint: boolean;
  printMapSourceMode: 'raster_overlay_opentopo' | 'opentopo_only' | 'raster_only';
  effectiveOnlineProvider: OnlineTileProvider;
  showRasterForPrint: boolean;
  referenceDate?: Date;
}): UnifiedFooterLegendData {
  const {
    scaleRatio,
    coordDisplayMode,
    datum,
    datumName: overrideDatumName,
    mapZone,
    isSouthHemi,
    centerUtm,
    centerLatLon,
    magneticDeclinationDeg,
    convergenceAbsDeg,
    convergenceDirection,
    gmAngleDeg,
    gmAngleAbsDeg,
    useOpenTopoForPrint,
    printMapSourceMode,
    effectiveOnlineProvider,
    showRasterForPrint,
    referenceDate = new Date(),
  } = params;

  const cmToMeters = Math.round(scaleRatio / 100);
  const kmToCm = (100000 / scaleRatio).toFixed(1).replace(/\.0$/, '');

  const declDirLabel = magneticDeclinationDeg >= 0 ? 'Timur (E)' : 'Barat (W)';
  const convDirLabel = convergenceDirection === 'W' ? 'Barat (W)' : 'Timur (E)';
  const gmaDirLabel = gmAngleDeg >= 0 ? 'Timur (E)' : 'Barat (W)';

  const declDmsPure = `${formatAngleDms(Math.abs(magneticDeclinationDeg), 0)} ${declDirLabel}`;
  const convDmsPure = `${formatAngleDms(convergenceAbsDeg, 0)} ${convDirLabel}`;
  const gmaDmsOnly = formatAngleDms(gmAngleAbsDeg, 0);
  const gmaDmsPure = `${gmaDmsOnly} ${gmaDirLabel}`;

  const gmaTotalSec = Math.round(gmAngleAbsDeg * 3600);
  const signedGmaSec = gmAngleDeg >= 0 ? gmaTotalSec : -gmaTotalSec;
  const sampleGridSec = 70 * 3600;
  const sampleMagSec = sampleGridSec - signedGmaSec;
  const sampleGridDms = formatSecToDmsCompact(sampleGridSec);
  const sampleMagDms = formatSecToDmsCompact(sampleMagSec);
  const opC2G = gmAngleDeg >= 0 ? '+' : '-';
  const opG2C = gmAngleDeg >= 0 ? '-' : '+';

  const wmmDateIso = formatPrintLegendDateIso(referenceDate);
  const datumInfo = getDatumInfo(datum);

  const coordSysValue =
    coordDisplayMode === 'UTM'
      ? `UTM Zona ${mapZone}${isSouthHemi ? 'S' : 'N'}`
      : coordDisplayMode === 'GEO'
      ? 'Geografis (Lat/Long DMS)'
      : coordDisplayMode === 'GEO_DD'
      ? 'Geografis (Desimal DD)'
      : coordDisplayMode === 'BOTH'
      ? `UTM ${mapZone}${isSouthHemi ? 'S' : 'N'} & Geografis DMS`
      : 'Tanpa Grid Koordinat';

  const centerGeoLine =
    coordDisplayMode === 'GEO_DD'
      ? `  DD : ${centerLatLon.lat.toFixed(6)}°, ${centerLatLon.lon.toFixed(6)}°`
      : `  DMS: ${formatDMS(centerLatLon.lat, true)}, ${formatDMS(centerLatLon.lon, false)}`;

  const attribution = getOpenTopoPrintAttribution({
    useOpenTopoForPrint,
    printMapSourceMode,
    provider: effectiveOnlineProvider,
    hasRasterOverlay: showRasterForPrint,
  });

  return {
    scaleText: `SKALA 1:${scaleRatio.toLocaleString('id-ID')}`,
    scaleComparisonText: `1 cm = ${cmToMeters.toLocaleString('id-ID')} m (1 km = ${kmToCm} cm)`,
    declinationLabelWithSymbol: `• Deklinasi Magnetik (δ): ${declDmsPure}`,
    convergenceLabelWithSymbol: `• Grid Convergence (γ): ${convDmsPure}`,
    gmaLabelWithSymbol: `• Grid Magnetic Angle (GMA): ${gmaDmsPure}`,
    wmmModelAndDateLine: `• Model Magnetik: WMM-2025 (Ref: ${wmmDateIso})`,
    wmmDateIso,
    sampleCompassToMapText: `• Kompas -> Peta: Azimut MN ${opC2G} ${gmaDmsOnly} (${sampleMagDms} -> ${sampleGridDms})`,
    sampleMapToCompassText: `• Peta -> Kompas: Azimut GN ${opG2C} ${gmaDmsOnly} (${sampleGridDms} -> ${sampleMagDms})`,
    coordSysValue,
    datumName: overrideDatumName || datumInfo.name,
    centerUtmLine: `  UTM: ${Math.round(centerUtm[0])} mE, ${Math.round(centerUtm[1])} mN`,
    centerGeoLine,
    attributionActive: attribution.active,
    attributionFooterText: attribution.footerCreditText,
    attributionWatermarkText: attribution.watermarkText,
  };
}

/**
 * Wraps text onto at most `maxLines` lines inside `maxWidth` on a 2D canvas context,
 * truncating smoothly if a single token exceeds `maxWidth`.
 */
export function wrapCanvasTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 2
): string[] {
  const clean = (text || '').trim();
  if (!clean || maxWidth <= 8) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          break;
        }
        current = word;
      } else {
        lines.push(word);
        if (lines.length >= maxLines) {
          current = '';
          break;
        }
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Draws the unified 3-box cartographic footer directly from `PrintLayoutSpecMm` onto any
 * Canvas (on-screen preview, PNG export, or JPG export) in logical 150-DPI coordinates.
 * Every coordinate derives strictly from `spec` (`mm`) so proportions match GeoPDF 1:1.
 */
export function drawUnifiedPrintFooterToCanvas(params: {
  ctx: CanvasRenderingContext2D;
  spec: PrintLayoutSpecMm;
  legend: UnifiedFooterLegendData;
  scaleRatio: number;
  groundWidthMeters: number;
  mapWidthPx: number;
  showBarScale: boolean;
  showNorthArrow: boolean;
  convergenceDirection: 'W' | 'E';
  magneticDeclinationDeg: number;
  fontScaleMul: number;
  fontPrimaryStack: string;
  fontMonoStack: string;
  drawHaloText: (
    text: string,
    x: number,
    y: number,
    fillColor: string,
    haloColor?: string,
    haloWidth?: number
  ) => void;
}): void {
  const {
    ctx,
    spec,
    legend,
    scaleRatio,
    groundWidthMeters,
    mapWidthPx,
    showBarScale,
    showNorthArrow,
    convergenceDirection,
    magneticDeclinationDeg,
    fontScaleMul,
    fontPrimaryStack,
    fontMonoStack,
    drawHaloText,
  } = params;

  const isLand = spec.orientation === 'landscape';
  const sx = (mm: number) => mm * spec.logicalPxPerMmX;
  const sy = (mm: number) => mm * spec.logicalPxPerMmY;

  const boxScaleMul = isLand ? Math.min(fontScaleMul, 1.08) : Math.min(fontScaleMul, 1.0);
  const fpBox = (sizePx: number, weight: string = 'bold', mono: boolean = false) =>
    `${weight} ${Number((sizePx * boxScaleMul).toFixed(1))}px ${
      mono ? fontMonoStack : fontPrimaryStack
    }`;

  const footerTop = sy(spec.footerTopMm);
  const boxH = sy(spec.boxH_mm);
  const headerBarH = sy(spec.footerHeaderBarH_mm);

  // --------------------------------------------------------------------------
  // BOX 1 (LEFT): SKALA ANGKA, PERBANDINGAN 1 CM & SKALA BATANG
  // --------------------------------------------------------------------------
  if (showBarScale) {
    const box1X = sx(spec.box1RectMm.xMm);
    const box1W = sx(spec.box1RectMm.wMm);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box1X, footerTop, box1W, boxH);
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(box1X, footerTop, box1W, boxH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(box1X, footerTop, box1W, boxH);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(box1X, footerTop, box1W, headerBarH);
    ctx.fillStyle = '#ffffff';
    ctx.font = fpBox(12, 'bold', false);
    ctx.fillText('SKALA PETA', box1X + 12, footerTop + 16, box1W - 24);

    const box1ContentW = box1W - 24;
    ctx.fillStyle = '#0f172a';
    ctx.font = fpBox(isLand ? 19.5 : 17.5, 'bold', false);
    ctx.fillText(legend.scaleText, box1X + 12, footerTop + 56, box1ContentW);

    ctx.font = fpBox(isLand ? 12.5 : 11.5, 'bold', false);
    ctx.fillStyle = '#1e293b';
    ctx.fillText(legend.scaleComparisonText, box1X + 12, footerTop + 82, box1ContentW);

    const barStartY = footerTop + 124;
    const barStartX = box1X + 16;
    const metersPerPxCanvas = groundWidthMeters / Math.max(1, mapWidthPx);
    const stepUnit = Math.round(scaleRatio / 100);
    const barSteps = [stepUnit, stepUnit, stepUnit * 2];
    const maxAvailBarW = Math.max(40, box1W - 36);
    const totalRawBarPx = barSteps.reduce((acc, s) => acc + s / metersPerPxCanvas, 0);
    const barClampScale = totalRawBarPx > maxAvailBarW ? maxAvailBarW / totalRawBarPx : 1;

    let currentX = barStartX;
    let currentDist = 0;

    ctx.fillStyle = '#0f172a';
    ctx.font = fpBox(11, 'bold', true);
    ctx.textAlign = 'center';
    ctx.fillText('0', currentX, barStartY - 7);

    for (let i = 0; i < barSteps.length; i++) {
      const stepMeters = barSteps[i];
      const stepPx = (stepMeters / metersPerPxCanvas) * barClampScale;
      currentDist += stepMeters;

      ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.fillRect(currentX, barStartY, stepPx, 11);
      ctx.strokeRect(currentX, barStartY, stepPx, 11);

      ctx.beginPath();
      ctx.moveTo(currentX + stepPx, barStartY - 4);
      ctx.lineTo(currentX + stepPx, barStartY + 11);
      ctx.stroke();

      currentX += stepPx;
      const distLabel =
        currentDist >= 1000
          ? `${(currentDist / 1000).toFixed(currentDist % 1000 === 0 ? 0 : 1)} km`
          : `${currentDist} m`;
      ctx.fillStyle = '#0f172a';
      ctx.fillText(distLabel, currentX, barStartY - 7);
    }

    ctx.textAlign = 'left';
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // BOX 2 (CENTER): DIAGRAM UTARA, DEKLINASI, GRID CONVERGENCE, GMA & WMM-2025
  // --------------------------------------------------------------------------
  if (showNorthArrow) {
    const box2X = sx(spec.box2RectMm.xMm);
    const box2W = sx(spec.box2RectMm.wMm);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box2X, footerTop, box2W, boxH);
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(box2X, footerTop, box2W, boxH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(box2X, footerTop, box2W, boxH);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(box2X, footerTop, box2W, headerBarH);
    ctx.fillStyle = '#ffffff';
    ctx.font = fpBox(12, 'bold', false);
    ctx.fillText(
      'DIAGRAM UTARA, DEKLINASI, GRID CONVERGENCE & GMA',
      box2X + 10,
      footerTop + 16,
      box2W - 20
    );

    const diagX = sx(spec.northDiagramRectMm.xMm);
    const diagY = sy(spec.northDiagramRectMm.yMm);
    const diagW = sx(spec.northDiagramRectMm.wMm);
    const diagH = sy(spec.northDiagramRectMm.hMm);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(diagX, diagY, diagW, diagH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(diagX, diagY, diagW, diagH);

    ctx.fillStyle = '#0f172a';
    ctx.font = fpBox(9.2, 'bold', false);
    ctx.textAlign = 'center';
    ctx.fillText('DIAGRAM UTARA', diagX + diagW / 2, diagY + 12, diagW - 8);

    const vx = diagX + Math.round(diagW * 0.45);
    const vy = diagY + diagH - 12;

    const gnSign = convergenceDirection === 'W' ? -1 : 1;
    const mnSign = magneticDeclinationDeg >= 0 ? 1 : -1;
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

    const rRedArc = 26;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(vx, vy, rRedArc, -Math.PI / 2 + gnAngle, -Math.PI / 2 + tgtAngle);
    ctx.stroke();

    const rBlueArc = 15;
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(vx, vy, rBlueArc, -Math.PI / 2 + mnAngle, -Math.PI / 2 + tgtAngle);
    ctx.stroke();

    const rGmaArc = 36;
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(
      vx,
      vy,
      rGmaArc,
      -Math.PI / 2 + Math.min(gnAngle, mnAngle),
      -Math.PI / 2 + Math.max(gnAngle, mnAngle)
    );
    ctx.stroke();

    const [gx1, gy1] = polarPt((gnAngle + mnAngle) / 2, rGmaArc);
    const gx2 = vx - 22;
    const gy2 = vy - 36;
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx1, gy1);
    ctx.lineTo(gx2, gy2);
    ctx.stroke();
    ctx.font = fpBox(9.2, 'bold', false);
    ctx.textAlign = 'right';
    drawHaloText('GMA', gx2 - 2, gy2 + 3, '#15803d', '#ffffff', 3);

    const rMnTick = 48;
    const [mx1, my1] = polarPt(0, rMnTick);
    const [mx2, my2] = polarPt(mnAngle, rMnTick);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx1, my1);
    ctx.lineTo(mx2, my2);
    ctx.stroke();

    const dlx2 = vx - 22;
    const dly2 = vy - 53;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo((mx1 + mx2) / 2, (my1 + my2) / 2);
    ctx.lineTo(dlx2, dly2);
    ctx.stroke();
    drawHaloText('δ', dlx2 - 2, dly2 + 3, '#0f172a', '#ffffff', 3);

    const rGnTick = 60;
    const [cx1, cy1] = polarPt(gnAngle, rGnTick);
    const [cx2, cy2] = polarPt(0, rGnTick);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx1, cy1);
    ctx.lineTo(cx2, cy2);
    ctx.stroke();

    const clx2 = vx - 22;
    const cly2 = vy - 70;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo((cx1 + cx2) / 2, (cy1 + cy2) / 2);
    ctx.lineTo(clx2, cly2);
    ctx.stroke();
    drawHaloText('γ', clx2 - 2, cly2 + 3, '#0369a1', '#ffffff', 3);

    const [gnTipX, gnTipY] = polarPt(gnAngle, gnLen);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(gnTipX, gnTipY);
    ctx.stroke();
    ctx.font = fpBox(9.8, 'bold', false);
    ctx.textAlign = 'right';
    drawHaloText('GN', gnTipX - 2, gnTipY - 2, '#0369a1', '#ffffff', 3);

    const [tnTipX, tnTipY] = polarPt(0, tnLen);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(tnTipX, tnTipY);
    ctx.stroke();
    ctx.textAlign = 'center';
    drawHaloText('TN', tnTipX + 1, tnTipY - 3, '#0f172a', '#ffffff', 3);

    const [mnTipX, mnTipY] = polarPt(mnAngle, mnLen);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(mnTipX, mnTipY);
    ctx.stroke();
    ctx.textAlign = 'left';
    drawHaloText('MN', mnTipX + 3, mnTipY, '#0f172a', '#ffffff', 3);

    const [tgtTipX, tgtTipY] = polarPt(tgtAngle, tgtLen);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(tgtTipX, tgtTipY);
    ctx.stroke();
    ctx.textAlign = 'left';
    drawHaloText('Tgt', tgtTipX + 3, tgtTipY + 2, '#0f172a', '#ffffff', 3);

    // Right Sub-Panel inside Box 2: Declination (δ), Grid Convergence (γ), GMA, WMM-2025 & Usage Box
    const infoX = sx(spec.northInfoRectMm.xMm);
    const infoW = sx(spec.northInfoRectMm.wMm);
    const maxInfoTextW = Math.max(40, infoW - 10);

    ctx.textAlign = 'left';
    ctx.font = fpBox(isLand ? 11.2 : 10.2, 'bold', true);

    ctx.fillStyle = '#0f172a';
    ctx.fillText(legend.declinationLabelWithSymbol, infoX, footerTop + 41, maxInfoTextW);

    ctx.fillStyle = '#0369a1';
    ctx.fillText(legend.convergenceLabelWithSymbol, infoX, footerTop + 57, maxInfoTextW);

    ctx.fillStyle = '#064e3b';
    ctx.fillText(legend.gmaLabelWithSymbol, infoX, footerTop + 73, maxInfoTextW);

    ctx.font = fpBox(isLand ? 9.4 : 8.8, 'bold', false);
    ctx.fillStyle = '#475569';
    ctx.fillText(legend.wmmModelAndDateLine, infoX, footerTop + 88, maxInfoTextW);

    const guideBoxY = footerTop + 95;
    const guideBoxH = Math.max(42, boxH - 101);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(infoX, guideBoxY, infoW, guideBoxH);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(infoX, guideBoxY, infoW, guideBoxH);

    ctx.font = fpBox(isLand ? 10.2 : 9.4, 'bold', false);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(
      'CONTOH CARA PENGGUNAAN (SATUAN DMS):',
      infoX + 6,
      guideBoxY + 14,
      maxInfoTextW
    );

    ctx.font = fpBox(isLand ? 9.9 : 9.1, 'bold', true);
    ctx.fillStyle = '#15803d';
    ctx.fillText(legend.sampleCompassToMapText, infoX + 6, guideBoxY + 32, maxInfoTextW);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillText(legend.sampleMapToCompassText, infoX + 6, guideBoxY + 49, maxInfoTextW);

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // BOX 3 (RIGHT): SISTEM KOORDINAT, DATUM, PUSAT LEMBAR & ATRIBUSI
  // --------------------------------------------------------------------------
  const box3X = sx(spec.box3RectMm.xMm);
  const box3W = sx(spec.box3RectMm.wMm);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box3X, footerTop, box3W, boxH);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(box3X, footerTop, box3W, boxH);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(box3X, footerTop, box3W, boxH);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(box3X, footerTop, box3W, headerBarH);
  ctx.fillStyle = '#ffffff';
  ctx.font = fpBox(12, 'bold', false);
  ctx.fillText('KOORDINAT & DATUM', box3X + 10, footerTop + 16, box3W - 20);

  const box3ContentW = Math.max(40, box3W - 20);
  const yRow1 = legend.attributionActive ? footerTop + 41 : footerTop + 48;
  const yRow2 = legend.attributionActive ? footerTop + 59 : footerTop + 72;
  const yRow3 = legend.attributionActive ? footerTop + 78 : footerTop + 98;
  const yRow4 = legend.attributionActive ? footerTop + 95 : footerTop + 118;
  const yRow5 = legend.attributionActive ? footerTop + 112 : footerTop + 138;

  ctx.font = fpBox(isLand ? 11.2 : 10.2, 'bold', false);
  ctx.fillStyle = '#0f172a';
  ctx.fillText(
    `• SISTEM KOORDINAT: ${legend.coordSysValue}`,
    box3X + 10,
    yRow1,
    box3ContentW
  );

  ctx.fillStyle = '#1e293b';
  ctx.fillText(`• DATUM: ${legend.datumName}`, box3X + 10, yRow2, box3ContentW);

  ctx.fillStyle = '#0f172a';
  ctx.fillText('• PUSAT LEMBAR PETA:', box3X + 10, yRow3, box3ContentW);

  ctx.font = fpBox(isLand ? 10.8 : 9.8, 'bold', true);
  ctx.fillStyle = '#064e3b';
  ctx.fillText(legend.centerUtmLine, box3X + 10, yRow4, box3ContentW);

  ctx.fillStyle = '#0c4a6e';
  ctx.fillText(legend.centerGeoLine, box3X + 10, yRow5, box3ContentW);

  if (legend.attributionActive && legend.attributionFooterText) {
    const dividerY = footerTop + 123;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box3X + 10, dividerY);
    ctx.lineTo(box3X + box3W - 10, dividerY);
    ctx.stroke();

    ctx.font = fpBox(isLand ? 9.2 : 8.6, 'bold', false);
    ctx.fillStyle = '#047857';
    const attrLines = wrapCanvasTextLines(ctx, legend.attributionFooterText, box3ContentW, 2);
    attrLines.forEach((line, idx) => {
      ctx.fillText(line, box3X + 10, dividerY + 14 + idx * 12, box3ContentW);
    });
  }

  ctx.restore();
}
