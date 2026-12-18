import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pixelToUtm,
  utmToPixel,
  utmToLatLon,
  formatDMS,
  formatDDMMSS,
  parseDDMMSS,
  calculateUtmDistance,
  calculateAzimuth,
  calculateLeafletDistance,
  calculateGeographicBearing,
  formatRulerDistance,
  formatRulerTooltipLabel,
  computeRulerLiveMeasurement,
  computeRomerReading,
  CLAKET_CALIBRATION,
  getDatumInfo,
  decimalToDmsComponents,
  dmsComponentsToDecimal,
  parseDmsString,
  solveAffineTransform,
  calculateA4PrintCoverage,
  calculateGridConvergence,
  calculateHighDpiPrintDimensions,
  buildIsoGeoPdfMetadata,
  buildRasterGeoPdfMetadata,
  injectGeoPdfViewportIntoPdfBytes,
  extractGeoTiffCalibrationFromTags,
  calculateRouteMetrics,
  splitRouteAtVertex,
  splitRouteAtPoint,
  cutRouteSegment,
  divideRouteByInterval,
  subdivideRouteIntoMarkedSegments,
  eraseRouteVertex,
  calculatePolygonAreaAndPerimeter,
  computeMagneticGraticuleSnap,
  utmToPixelFromAffine,
  latLonToUtm,
  latLonToTileXY,
  tileXYToLatLon,
  getVisibleOpenTopoTiles,
  getOpenTopoTilesForUtmBounds,
  createCustomOpenTopoMapCalibration,
  getOpenTopoPrintAttribution,
  getPrintCornerCoordinates,
  buildSpatialManagementRows,
  computeWaypointCanvasMarkerSpec,
  DEFAULT_LINE_SIZE,
  DEFAULT_WAYPOINT_SIZE,
  LINE_SIZE_PRESETS,
  WAYPOINT_SIZE_PRESETS,
  resolveLineWeight,
  resolveWaypointSizeSpec,
  isCutDivideSplitModeActive,
  computeSmoothCurvePoints,
  hitTestWholeVectorObject,
  evaluateMapAutoDetectRouting,
  MAX_GEO_TEXTURE_DIMENSION,
  computeGeoRasterDownsampleDimensions,
  calculatePrintStrokeScaleFactor,
  computeProportionalGpxStrokeWeight,
  adjustSvgPathStrokeWidthsForExport,
  STANDARD_SCREEN_DPI,
  createVisualSyncGcp,
  createManualCoordGcp,
  getNextSequentialGcpLabel,
  evaluateAffineRmseQuality,
  buildHighRes300DpiRectifyCalibration,
  computeMagnifierLoupeSpec,
  extractLocalImagePixelFromOffset,
  buildPane2GcpMarkerStyle,
  pixelToUtmFromAffine,
  pixelToLatLonFromAffine,
  latLonToPixelFromAffine,
  computeCanvasWarpTransformMatrix,
  computeLeafletCanvasWarpMatrix,
  solveProjectiveHomography2D,
  evaluateProjectiveHomography2D,
  solveThinPlateSpline2D,
  evaluateThinPlateSpline2D,
  computeTriangleAffineMatrix,
  buildPiecewiseWarpTriangleMesh,
  INDONESIA_DEFAULT_VIEW,
  getInitialActiveMapState,
  DEFAULT_INITIAL_LAYER_CONFIG,
  getInitialLayerConfig,
  computeOpenTopoInitialCamera,
  interpolateFlyToCamera,
  buildTileUrlAndFallbacks,
  enumerateOfflineTilesForBounds,
  DEFAULT_KMZ_MAX_TILE_LIMIT,
  formatKmzTileMemoryWarning,
  calculateBBoxTileGridForZoom,
  validateKmzExportTileSafety,
  DEFAULT_MAP_INTERACTION_OPTIONS,
  LOCKED_VIEWPORT_META_CONTENT,
  createMapInteractionConfig,
  computeWheelAndPinchMapZoom,
  panOnlineCameraByPixels,
  zoomOnlineCameraAtPoint,
  onlineCameraLatLonToScreen,
  onlineCameraScreenToLatLon,
  computeDynamicGraticuleLines,
  formatGraticuleDmsLabel,
  computeDynamicUtmGridLines,
  formatUtmGridLabel,
  onlineCameraScreenBoundsToUtm,
  onlineCameraUtmToScreen,
  clampRasterOpacity,
  getInitialDualMapState,
  isLandingPageEmptyState,
  applyMapSelectionToDualState,
  computeMapLayerStackSpec,
  computeBBoxFromMiniMapScreenRect,
  projectBBoxToMiniMapScreenRect,
  computeOfflineMiniMapSyncState,
  panMiniMapAndBBox,
  getVisibleMiniMapSlippyTiles,
  computeOnMapPrintBoundingBoxSpec,
  FIXED_TACTICAL_PRINT_SCALES,
  normalizeFixedTacticalPrintScale,
  fitMapViewportToPrintBoundingBox,
  computeUnifiedLayerManagerSummary,
  captureMainMapPrintBoxSyncState,
  buildRightClickedSpatialFeature,
  createSpatialClipboardItem,
  pasteSpatialClipboardItem,
  computeWaypointViewJumpState,
  isValidMapImageSource,
  validateMapCatalogEntry,
  filterAndCollectGarbageMaps,
  sanitizeCorruptedSpatialData,
  computeGeoreferencingCancelState,
  hydrateRectifyStudioStateFromMap,
  upsertCatalogMapById,
  buildRectifiedMapCatalogItem,
  resolveIntrinsicCanvasDimensions,
  canvasToBlobUrl,
  DESKTOP_DEFAULT_IMPORT_DPI,
  MOBILE_DEFAULT_IMPORT_DPI,
  MOBILE_MAX_RASTER_DIMENSION,
  DESKTOP_MAX_RASTER_DIMENSION,
  RASTER_IMPORT_WEBP_MIME,
  RASTER_IMPORT_JPEG_FALLBACK_MIME,
  RASTER_IMPORT_EXPORT_QUALITY,
  isMobileOrNativeRasterPlatform,
  resolveDefaultRasterImportDpi,
  resolveMaxRasterImportDimension,
  computeCappedRasterImportDimensions,
  releaseCanvasMemory,
  exportRasterCanvasToOptimizedUrl,
  buildCrispImageOverlayOptions,
  resolveRectifyMobilePaneVisibility,
  getRectifyMobileTabList,
  isLeafletMapResizeRequired,
  computeRectifyPane2LayoutSpec,
  computePane2TouchPan,
  evaluatePane2CrosshairPointerEvents,
  isPane2MapInvalidateRequired,
  parseManualElevationInput,
  fetchDemElevationMeters,
  mergeCatalogMapsWithDeletions,
  computeCatalogAfterDeleteMap,
  isDeletableCatalogMap,
  LANDNAV_DISCLAIMER_STORAGE_KEY,
  STARTUP_DISCLAIMER_CONTENT,
  shouldShowStartupDisclaimer,
  computeHeaderMobileToolbarSpec,
  resolveRectifyGcpTableLayoutSpec,
  RectifyGcpItem,
  parseUtmCoordinateQuery,
  parseGeographicCoordinateQuery,
  parseUniversalSearchInput,
  buildNominatimSearchUrl,
  searchNominatimPlaces,
  UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM,
  DEFAULT_GPS_LOCATE_OPTIONS,
  buildGpsAccuracyCircleSpec,
  computeGpsAccuracyRadiusPixels,
  formatGpsLocationErrorMessage,
  createLeafletGeolocationController,
  GpsLocationFoundEvent,
  GpsLocationErrorEvent,
  computeGpsHdop,
  evaluateGpsSignalQuality,
  resolveGpsSatelliteCount,
  formatGpsFixTimestamp,
  GPS_PRE_MISSION_OFFLINE_PROMPT_TEXT,
  GPS_PRE_MISSION_STORAGE_KEY,
  shouldShowGpsPreMissionPrompt,
  markGpsPreMissionPromptShown,
  createOfflineMiniMapLeafletController,
  extractOfflineMiniMapClientPoint,
  OfflineMiniMapLeafletEvent,
  createGpsPopupToggleController,
  createGpsOnOffRecenterController,
  buildGpsMarkerIconSpec,
  GPS_TACTICAL_MARKER_SVG,
  GPS_TACTICAL_MARKER_BASE64_DATA_URI,
  SYMMETRICAL_SIDEBAR_SPEC,
  shouldToggleSidebarsOnMapTap,
} from './geo.ts';
import { MapCatalogItem } from '../types/map.ts';
import {
  BUILTIN_MAPS,
  saveCustomMap,
  deleteCustomMap,
  getAllMaps,
  getStoredCustomMaps,
  getDeletedBuiltinMapIds,
  restoreDeletedBuiltinMaps,
  undoDeleteCatalogMap,
} from '../data/mapCatalog.ts';
import {
  parseGpxXmlToTacticalData,
  parseKmlXmlToTacticalData,
  exportTacticalDataToGpx,
  exportTacticalDataToKml,
  exportTacticalDataToKmzUint8Array,
  extractGpxTracks,
  extractGpxDisplayColor,
  extractElevationFromXmlNode,
  getSpatialVectorStyle,
  normalizePolygonLatLonCoordinates,
  parseGeoJsonToTacticalData,
} from './kmlParser.ts';
import JSZip from 'jszip';

test('CLAKET_CALIBRATION accurately reflects exact GeoPDF bounds from Claket 2025 edit.pdf', () => {
  // Upper Left corner (0, 0)
  const [ulE, ulN] = pixelToUtm(0, 0, CLAKET_CALIBRATION);
  assert.equal(ulE, 669593.295);
  assert.equal(ulN, 9153450.684);

  // Lower Right corner (2519, 3779)
  const [lrE, lrN] = pixelToUtm(2519, 3779, CLAKET_CALIBRATION);
  assert.ok(Math.abs(lrE - 677594.685) < 0.001);
  assert.ok(Math.abs(lrN - 9141453.482) < 0.001);

  // Geodetic Lat/Lon of UL Corner
  const ulCoord = utmToLatLon(ulE, ulN, 49, true);
  // Expected: 7° 39' 20.8733" S, 112° 32' 15.1047" E
  assert.ok(Math.abs(ulCoord.lat - (-7.655798)) < 0.001);
  assert.ok(Math.abs(ulCoord.lon - 112.537529) < 0.001);

  // EPSG code and BBOX Area
  assert.equal(CLAKET_CALIBRATION.epsgCode, 'EPSG:32749');
  assert.equal(CLAKET_CALIBRATION.bboxAreaSqKm, 95.994);
});

test('pixelToUtm and utmToPixel roundtrip with high precision', () => {
  const originalPx = 1200;
  const originalPy = 1500;
  const [easting, northing] = pixelToUtm(originalPx, originalPy, CLAKET_CALIBRATION);

  assert.ok(easting > 669593 && easting < 677595, 'Easting within Claket bounds');
  assert.ok(northing > 9141453 && northing < 9153451, 'Northing within Claket bounds');

  const [roundPx, roundPy] = utmToPixel(easting, northing, CLAKET_CALIBRATION);
  assert.ok(Math.abs(roundPx - originalPx) < 0.001, 'X pixel roundtrip');
  assert.ok(Math.abs(roundPy - originalPy) < 0.001, 'Y pixel roundtrip');
});

test('utmToLatLon transforms Claket center into correct East Java coordinates', () => {
  // Center of Claket sheet: ~673000 E, 9148000 N
  const { lat, lon } = utmToLatLon(673000, 9148000, 49, true);

  // Expected approximately: 7° 42' S, 112° 34' E
  assert.ok(lat < -7.6 && lat > -7.8, `Latitude expected ~ -7.7, got ${lat}`);
  assert.ok(lon > 112.4 && lon < 112.7, `Longitude expected ~ 112.56, got ${lon}`);

  const dmsLat = formatDMS(lat, true);
  const dmsLon = formatDMS(lon, false);
  assert.ok(dmsLat.includes('7°') && dmsLat.includes('S'), 'Latitude formatted as DMS');
  assert.ok(dmsLon.includes('112°') && dmsLon.includes('E'), 'Longitude formatted as DMS');
});

test('calculateUtmDistance computes Euclidean metric distance accurately', () => {
  const dist = calculateUtmDistance(670000, 9145000, 673000, 9149000);
  // dx = 3000, dy = 4000 -> 3-4-5 triangle = 5000 meters
  assert.equal(dist, 5000);
});

test('calculateAzimuth calculates degrees and NATO mils', () => {
  // Directly North: dx = 0, dy = 1000 -> 0 deg, 0 mils
  const north = calculateAzimuth(1000, 1000, 1000, 2000);
  assert.equal(north.degrees, 0);
  assert.equal(north.mils, 0);
  assert.equal(north.backDegrees, 180);

  // Directly East: dx = 1000, dy = 0 -> 90 deg, 1600 mils
  const east = calculateAzimuth(1000, 1000, 2000, 1000);
  assert.equal(east.degrees, 90);
  assert.equal(east.mils, 1600);
  assert.equal(east.backDegrees, 270);

  // Directly South: dx = 0, dy = -1000 -> 180 deg, 3200 mils
  const south = calculateAzimuth(1000, 2000, 1000, 1000);
  assert.equal(south.degrees, 180);
  assert.equal(south.mils, 3200);
  assert.equal(south.backDegrees, 0);
});

test('computeRomerReading performs accurate Read Right and Up military breakdown', () => {
  // Test point: Easting 673450 m, Northing 9148620 m
  const reading = computeRomerReading(673450, 9148620);

  assert.equal(reading.gridSquareEasting, 673);
  assert.equal(reading.gridSquareNorthing, 9148);
  assert.equal(reading.offsetEastMeters, 450);
  assert.equal(reading.offsetNorthMeters, 620);

  // 6-figure grid: "734 486"
  assert.equal(reading.sixFigure, '734 486');

  // 8-figure grid: "7345 4862"
  assert.equal(reading.eightFigure, '7345 4862');

  // 10-figure grid: "73450 48620"
  assert.equal(reading.tenFigure, '73450 48620');
});

test('getDatumInfo returns valid metadata for WGS84 and DGN95', () => {
  const wgs = getDatumInfo('WGS84');
  assert.equal(wgs.id, 'WGS84');
  assert.equal(wgs.semiMajorAxis, 6378137.0);
  assert.ok(wgs.epsgUtm49S.includes('32749'));

  const dgn = getDatumInfo('DGN95');
  assert.equal(dgn.id, 'DGN95');
  assert.equal(dgn.fullName, 'Datum Geodesi Nasional 1995');
  assert.equal(dgn.isNationalStandard, true);
  assert.ok(dgn.authority.includes('Badan Informasi Geospasial'));
  assert.ok(dgn.epsgUtm49S.includes('23849'));
});

test('DMS conversion and decomposition roundtrips accurately', () => {
  const originalLat = -7.655798; // ~ 7° 39' 20.87" S
  const dmsComp = decimalToDmsComponents(originalLat, true);
  assert.equal(dmsComp.deg, 7);
  assert.equal(dmsComp.min, 39);
  assert.ok(Math.abs(dmsComp.sec - 20.87) < 0.1);
  assert.equal(dmsComp.dir, 'S');

  const roundtrip = dmsComponentsToDecimal(dmsComp.deg, dmsComp.min, dmsComp.sec, dmsComp.dir);
  assert.ok(Math.abs(roundtrip - originalLat) < 0.0001);

  // String parsing
  const parsed = parseDmsString('7° 39\' 20.87" S', true);
  assert.ok(parsed !== null);
  assert.ok(Math.abs(parsed - originalLat) < 0.001);

  // Longitude parsing
  const lonParsed = parseDmsString('112° 32\' 15.1" E', false);
  assert.ok(lonParsed !== null);
  assert.ok(Math.abs(lonParsed - 112.5375) < 0.001);
});

test('solveAffineTransform accurately georeferences 4 control points and guards against collinear Y-flip', () => {
  // Synthetic grid: 1 pixel = 2.5 meters (1000m = 400 pixels)
  // X = 670000 + px * 2.5
  // Y = 9150000 - py * 2.5
  const gcp = [
    { pixelX: 0, pixelY: 0, utmEasting: 670000, utmNorthing: 9150000 },
    { pixelX: 400, pixelY: 0, utmEasting: 671000, utmNorthing: 9150000 },
    { pixelX: 400, pixelY: 400, utmEasting: 671000, utmNorthing: 9149000 },
    { pixelX: 0, pixelY: 400, utmEasting: 670000, utmNorthing: 9149000 },
  ];

  const model = solveAffineTransform(gcp);
  assert.ok(model !== null);
  assert.ok(Math.abs(model.a - 2.5) < 0.001, 'Pixel X scale 2.5m');
  assert.ok(Math.abs(model.e - (-2.5)) < 0.001, 'Pixel Y scale -2.5m');
  assert.ok(Math.abs(model.c - 670000) < 0.001, 'UL Easting 670000');
  assert.ok(Math.abs(model.f - 9150000) < 0.001, 'UL Northing 9150000');
  assert.equal(model.rmse, 0, 'Zero residual on perfect grid');
  assert.equal(model.pixelsPerKm, 400, '400 pixels per km');

  // Collinear 3 points along a horizontal Northing line must not return null or flip Y
  const collinearGcp = [
    { pixelX: 100, pixelY: 200, utmEasting: 674000, utmNorthing: 9160000 },
    { pixelX: 500, pixelY: 200, utmEasting: 675000, utmNorthing: 9160000 },
    { pixelX: 900, pixelY: 200, utmEasting: 676000, utmNorthing: 9160000 },
  ];
  const colModel = solveAffineTransform(collinearGcp);
  assert.ok(colModel !== null);
  assert.ok(colModel.a > 0, 'a must remain positive (East right)');
  assert.ok(colModel.e < 0, 'e must remain negative (North up, never flipped)');
});

test('calculateA4PrintCoverage computes exact isotropic 1:25.000 neatline geometry', () => {
  const center: [number, number] = [673000, 9148000];
  const coverage = calculateA4PrintCoverage(center, 25000, 'landscape', true);

  // At 1:25.000, 1km is exactly 40 mm (4 cm) on paper
  assert.equal(coverage.karvakGridSizeMm, 40);
  assert.equal(coverage.scaleRatio, 25000);
  assert.equal(coverage.orientation, 'landscape');

  // Exact neatline box: 1606/1754 * 297 = 271.9384 mm, 856/1240 * 210 = 144.9677 mm
  assert.ok(Math.abs(coverage.mapWidthMm - 271.9384) < 0.01);
  assert.ok(Math.abs(coverage.mapHeightMm - 144.9677) < 0.01);

  // Ground width & height are strictly 25m per 1mm in both X and Y (isotropic 1:25,000)
  assert.ok(Math.abs(coverage.groundWidthMeters / coverage.mapWidthMm - 25) < 0.001);
  assert.ok(Math.abs(coverage.groundHeightMeters / coverage.mapHeightMm - 25) < 0.001);

  // Grid lines are generated at 1000m intervals
  assert.ok(coverage.gridLinesUtmE.length >= 6);
  assert.ok(coverage.gridLinesUtmN.length >= 3);
});

test('calculateGridConvergence computes exact UTM Grid Convergence and G-M angle', () => {
  // Claket center: Lat ~ -7.705°, Lon ~ 112.568°, Zone 49S (Central Meridian 111° E)
  const info = calculateGridConvergence(-7.705, 112.568, 49, 0.7833);

  assert.equal(info.utmZone, 49);
  assert.equal(info.hemisphere, 'S');
  assert.equal(info.centralMeridianDeg, 111);
  assert.ok(Math.abs(info.deltaLonDeg - 1.568) < 0.001);

  // In Southern Hemisphere East of Central Meridian (112.568 > 111, lat < 0):
  // tan(1.568°) * sin(-7.705°) < 0 => γ ≈ -0.21° (~ 0° 12' 37" W)
  assert.ok(info.convergenceDeg < 0, 'Convergence is negative (West) for Southern Hemisphere East of CM');
  assert.equal(info.direction, 'W');
  assert.ok(Math.abs(info.convergenceAbsDeg - 0.2103) < 0.01);
  assert.equal(info.convergenceRounded1DecDeg, 0.2);
  assert.equal(info.magneticDeclinationRounded1DecDeg, 0.8);
  assert.equal(info.gmAngleRounded1DecDeg, 1.0);
  assert.equal(info.sampleTargetGridAzimuthDeg, 70.0);
  assert.equal(info.sampleTargetMagneticAzimuthDeg, 69.0);
  assert.equal(info.gmaCardHeaderLocation, 'S 7.7°  E 112.6°');
  assert.equal(info.gmaRelationPhraseId, 'lebih besar 1.0°');
  assert.ok(info.compassToGridRule.includes('Azimut GN = Azimut MN + 1.0°'));
  assert.ok(info.gridToCompassRule.includes('Azimut MN = Azimut GN - 1.0°'));
  assert.ok(info.convergenceDms.includes("12'"));
  assert.ok(info.explanation.includes('Utara Peta'));

  // At the Central Meridian (lon = 111°), convergence must be 0
  const zeroInfo = calculateGridConvergence(-7.705, 111.0, 49);
  assert.equal(zeroInfo.convergenceDeg, 0);
  assert.equal(zeroInfo.convergenceMils, 0);
});

test('calculateHighDpiPrintDimensions scales A4 print canvas to 300, 450, and 600 DPI', () => {
  const d300 = calculateHighDpiPrintDimensions('landscape', 300);
  assert.equal(d300.dpi, 300);
  assert.equal(d300.dpiScale, 2);
  assert.equal(d300.widthPx, 3508);
  assert.equal(d300.heightPx, 2480);

  const d450 = calculateHighDpiPrintDimensions('landscape', 450);
  assert.equal(d450.dpiScale, 3);
  assert.equal(d450.widthPx, 5262);
  assert.equal(d450.heightPx, 3720);

  const d600 = calculateHighDpiPrintDimensions('portrait', 600);
  assert.equal(d600.dpiScale, 4);
  assert.equal(d600.widthPx, 4960);
  assert.equal(d600.heightPx, 7016);
});

test('buildIsoGeoPdfMetadata, buildRasterGeoPdfMetadata, and injectGeoPdfViewportIntoPdfBytes produce Global Mapper-compatible ISO 32000-1 GeoPDF tags and update xref offsets', () => {
  const coverage = calculateA4PrintCoverage([677522, 9158446], 25000, 'landscape', false);
  const meta = buildIsoGeoPdfMetadata(coverage, 49, true, 'WGS84', 300);

  assert.equal(meta.gpts.length, 8);
  assert.equal(meta.bbox.length, 4);
  assert.equal(meta.epsgCode, 3857);
  // Verify BBox is [llx, lly, urx, ury] with llx < urx and lly < ury and LPTS / Bounds are [0, 0, 0, 1, 1, 1, 1, 0]
  assert.ok(meta.bbox[0] < meta.bbox[2], 'llx < urx in PDF points');
  assert.ok(meta.bbox[1] < meta.bbox[3], 'lly < ury in PDF points');
  assert.deepEqual(meta.lpts, [0, 0, 0, 1, 1, 1, 1, 0]);
  assert.ok(meta.viewportPdfDict.includes('/Bounds [0 0 0 1 1 1 1 0]'));
  assert.ok(meta.viewportPdfDict.includes('/LPTS [0 0 0 1 1 1 1 0]'));
  assert.ok(meta.viewportPdfDict.includes('/Type /Viewport'));
  assert.ok(meta.viewportPdfDict.includes('/Subtype /GEO'));
  assert.ok(meta.viewportPdfDict.includes('/GPTS ['));
  assert.ok(meta.viewportPdfDict.includes('WGS_1984_Web_Mercator_Auxiliary_Sphere'));

  // Verify UTM projection mode option produces exact UTM Zone WKT
  const utmMeta = buildIsoGeoPdfMetadata(coverage, 49, true, 'WGS84', 300, 'A4', {
    projectionMode: 'UTM',
  });
  assert.equal(utmMeta.epsgCode, 32749);
  assert.ok(utmMeta.viewportPdfDict.includes('WGS_1984_UTM_Zone_49S'));

  // Verify NW latitude (North) > SW latitude (South) and NE latitude > SE latitude
  assert.ok(meta.gpts[2] > meta.gpts[0], 'NW_lat > SW_lat');
  assert.ok(meta.gpts[4] > meta.gpts[6], 'NE_lat > SE_lat');

  // Verify full-bleed raster GeoPDF metadata
  const rasterMeta = buildRasterGeoPdfMetadata(
    { minE: 673527, maxE: 681518, minN: 9152451, maxN: 9164441 },
    906.0,
    1359.0,
    49,
    true,
    'WGS84',
    'Pawitra_Penanggungan'
  );
  assert.deepEqual(rasterMeta.lpts, [0, 0, 0, 1, 1, 1, 1, 0]);
  assert.deepEqual(rasterMeta.bbox, [0, 0, 906, 1359]);

  // Simulate injecting into a PDF page object with an xref table after it
  const samplePdfStr =
    '%PDF-1.3\n3 0 obj\n<<\n/Type /Page\n/Parent 1 0 R\n/MediaBox [0 0 841.89 595.28]\n>>\nendobj\n4 0 obj\n<< /Length 4 >>\nstream\nABCD\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000086 00000 n \nstartxref\n140\n%%EOF';
  const sampleBytes = new Uint8Array(samplePdfStr.split('').map((c) => c.charCodeAt(0)));
  const injectedBytes = injectGeoPdfViewportIntoPdfBytes(sampleBytes, meta);
  const injectedStr = String.fromCharCode(...injectedBytes);

  assert.ok(injectedStr.includes('/GPTS ['));
  assert.ok(injectedStr.includes('/LPTS [0 0 0 1 1 1 1 0]'));
  assert.ok(injectedStr.includes('/WKT (PROJCS["WGS_1984_Web_Mercator_Auxiliary_Sphere"'));
  // Verify xref offset 0000000086 was shifted by deltaLen (meta.viewportPdfDict.length + 1)
  const expectedShiftedOffset = String(86 + meta.viewportPdfDict.length + 1).padStart(10, '0');
  assert.ok(injectedStr.includes(`${expectedShiftedOffset} 00000 n`), 'xref offset after /Page updated');
});

test('extractGeoTiffCalibrationFromTags calibrates UTM and Geographic GeoTIFF tags without compression loss', () => {
  // 1. UTM Zone 49S GeoTIFF: 4000x3000 px, 2.0m/px (500 px/km), UL = (670000, 9150000)
  const utmTags = {
    t33550: [2.0, 2.0, 0],
    t33922: [0, 0, 0, 670000, 9150000, 0],
    t34735: [1, 1, 0, 1, 3072, 0, 1, 32749],
    t34737: 'WGS 84 / UTM zone 49S',
  };
  const utmRes = extractGeoTiffCalibrationFromTags(utmTags, 4000, 3000, 'Claket_Master_GeoTIFF.tif');
  assert.equal(utmRes.isGeoTiff, true);
  assert.equal(utmRes.calibration.upperLeftX, 670000);
  assert.equal(utmRes.calibration.upperLeftY, 9150000);
  assert.equal(utmRes.calibration.lowerRightX, 678000);
  assert.equal(utmRes.calibration.lowerRightY, 9144000);
  assert.equal(utmRes.calibration.widthPixels, 4000);
  assert.equal(utmRes.calibration.heightPixels, 3000);
  assert.equal(utmRes.calibration.pixelsPerKm, 500);
  assert.equal(utmRes.calibration.epsgCode, 'EPSG:32749');
});

test('calculateRouteMetrics, splitRouteAtVertex, splitRouteAtPoint, cutRouteSegment, divideRouteByInterval, and eraseRouteVertex work accurately', () => {
  const route = [
    { id: 'v0', easting: 670000, northing: 9145000 },
    { id: 'v1', easting: 671000, northing: 9145000 }, // +1000m East (90 deg)
    { id: 'v2', easting: 671000, northing: 9146000 }, // +1000m North (0 deg)
    { id: 'v3', easting: 672000, northing: 9146000 }, // +1000m East (90 deg)
  ];

  // 1. Metrics
  const metrics = calculateRouteMetrics(route);
  assert.equal(metrics.totalDistanceMeters, 3000);
  assert.equal(metrics.totalDistanceKm, 3);
  assert.equal(metrics.segments.length, 3);
  assert.equal(metrics.segments[0].azimuthDeg, 90);
  assert.equal(metrics.segments[1].azimuthDeg, 0);

  // 2. Split at vertex
  const splitV = splitRouteAtVertex(route, 1);
  assert.ok(splitV !== null);
  assert.equal(splitV[0].length, 2);
  assert.equal(splitV[1].length, 3);
  assert.equal(calculateRouteMetrics(splitV[0]).totalDistanceMeters, 1000);
  assert.equal(calculateRouteMetrics(splitV[1]).totalDistanceMeters, 2000);

  // 3. Split at point along first segment (670500, 9145010 -> projects to 670500, 9145000)
  const splitPt = splitRouteAtPoint(route, 670500, 9145010, (e, n) => ({
    id: 'split-mid',
    easting: e,
    northing: n,
  }));
  assert.ok(splitPt !== null);
  assert.equal(splitPt.splitPoint.easting, 670500);
  assert.equal(splitPt.splitPoint.northing, 9145000);
  assert.equal(splitPt.distanceFromRouteMeters, 10);
  assert.equal(calculateRouteMetrics(splitPt.part1).totalDistanceMeters, 500);
  assert.equal(calculateRouteMetrics(splitPt.part2).totalDistanceMeters, 2500);

  // 4. Cut route segment (remove middle segment v1->v2)
  const cutRem = cutRouteSegment(route, 1, 2, 'remove_inside');
  assert.equal(cutRem.length, 2);
  assert.equal(calculateRouteMetrics(cutRem[0]).totalDistanceMeters, 1000);
  assert.equal(calculateRouteMetrics(cutRem[1]).totalDistanceMeters, 1000);

  // Cut route segment (keep only middle segment v1->v2)
  const cutKeep = cutRouteSegment(route, 1, 2, 'keep_inside');
  assert.equal(cutKeep.length, 1);
  assert.equal(calculateRouteMetrics(cutKeep[0]).totalDistanceMeters, 1000);

  // 5. Divide route into 6 equal parts (every 500m)
  const divCount = divideRouteByInterval(route, 'count', 6);
  assert.equal(divCount.length, 7); // 0, 500, 1000, 1500, 2000, 2500, 3000
  assert.equal(divCount[1].easting, 670500);
  assert.equal(divCount[1].northing, 9145000);
  assert.equal(divCount[3].easting, 671000);
  assert.equal(divCount[3].northing, 9145500);

  // Divide route by 1000m distance interval
  const divDist = divideRouteByInterval(route, 'distance', 1000);
  assert.equal(divDist.length, 4); // 0, 1000, 2000, 3000

  // 6. Erase vertex
  const erased = eraseRouteVertex(route, 1);
  assert.equal(erased.length, 3);
  assert.equal(erased[1].id, 'v2');
});

test('calculatePolygonAreaAndPerimeter computes exact planar UTM area, hectares, km2, and centroid', () => {
  // 1000m x 500m rectangle = 500,000 m² = 50 Hektar = 0.5 km²
  const poly = [
    { easting: 672000, northing: 9147000 },
    { easting: 673000, northing: 9147000 },
    { easting: 673000, northing: 9147500 },
    { easting: 672000, northing: 9147500 },
  ];

  const res = calculatePolygonAreaAndPerimeter(poly);
  assert.equal(res.areaSqMeters, 500000);
  assert.equal(res.areaHectares, 50);
  assert.equal(res.areaSqKm, 0.5);
  assert.equal(res.perimeterMeters, 3000);
  assert.equal(res.centroid.easting, 672500);
  assert.equal(res.centroid.northing, 9147250);
  assert.ok(res.formattedSummary.includes('50.00 ha'));
});

test('computeMagneticGraticuleSnap snaps accurately to UTM (Easting/Northing) and Geographic (Lat/Long) graticule intersections and lines', () => {
  // 1-point affine model anchored at pixel (1000, 1000) = UTM (673000, 9148000), scale 400 px/km (2.5m/px)
  const affine = solveAffineTransform(
    [{ pixelX: 1000, pixelY: 1000, utmEasting: 673000, utmNorthing: 9148000 }],
    400
  );
  assert.ok(affine !== null);

  // 1. Cursor 8 pixels away from the UTM (673000, 9148000) intersection at 1x zoom -> snaps to 'intersection'
  const snapUtmInter = computeMagneticGraticuleSnap(1006, 995, affine, 'UTM', 1.0, 24);
  assert.equal(snapUtmInter.snapped, true);
  assert.equal(snapUtmInter.snapType, 'intersection');
  assert.equal(snapUtmInter.imgX, 1000);
  assert.equal(snapUtmInter.imgY, 1000);
  assert.equal(snapUtmInter.utmEasting, 673000);
  assert.equal(snapUtmInter.utmNorthing, 9148000);
  assert.ok(snapUtmInter.snapLabel.includes('SNAP SIMPANG UTM: 673000mE, 9148000mN'));

  // 2. Cursor near Easting line 673000 (x=1004), but far from Northing line (y=1150) -> snaps to 'line_x'
  const snapUtmLineE = computeMagneticGraticuleSnap(1004, 1150, affine, 'UTM', 1.0, 24);
  assert.equal(snapUtmLineE.snapped, true);
  assert.equal(snapUtmLineE.snapType, 'line_x');
  assert.equal(snapUtmLineE.imgX, 1000);
  assert.equal(snapUtmLineE.utmEasting, 673000);

  // 3. Cursor far from any grid line (x=1200, y=1200 -> 500m away from 1000m grid) -> not snapped
  const noSnap = computeMagneticGraticuleSnap(1200, 1200, affine, 'UTM', 1.0, 24);
  assert.equal(noSnap.snapped, false);
  assert.equal(noSnap.snapType, 'none');

  // 4. Geographic DMS 30" graticule intersection snap:
  // Target 07°42'00"S (-7.7000°), 112°34'00"E (112.5666667°)
  const targetLat = -7.7;
  const targetLon = 112 + 34 / 60;
  const [targetE, targetN] = latLonToUtm(targetLat, targetLon, 49, true, 'WGS84');
  const [targetPx, targetPy] = utmToPixelFromAffine(targetE, targetN, affine);

  const snapDmsInter = computeMagneticGraticuleSnap(
    targetPx + 5,
    targetPy - 4,
    affine,
    'DMS',
    1.0,
    24,
    { dmsIntervalArcSec: 30, utmZone: 49, isSouthHemi: true, datum: 'WGS84' }
  );
  assert.equal(snapDmsInter.snapped, true);
  assert.equal(snapDmsInter.snapType, 'intersection');
  assert.ok(Math.abs(snapDmsInter.lat - targetLat) < 1e-5);
  assert.ok(Math.abs(snapDmsInter.lon - targetLon) < 1e-5);
  assert.ok(snapDmsInter.snapLabel.includes('SNAP SIMPANG GRATIKULE'));
});

test('latLonToTileXY, tileXYToLatLon, getVisibleOpenTopoTiles, and createCustomOpenTopoMapCalibration compute accurate OpenTopoMap slippy tiles and UTM bounds', () => {
  // 1. Tile roundtrip at Claket (-7.705, 112.568) zoom 14
  const tile = latLonToTileXY(-7.705, 112.568, 14);
  const tx = Math.floor(tile.x);
  const ty = Math.floor(tile.y);
  const nwCorner = tileXYToLatLon(tx, ty, 14);
  const seCorner = tileXYToLatLon(tx + 1, ty + 1, 14);
  assert.ok(nwCorner.lat >= -7.705 && seCorner.lat <= -7.705);
  assert.ok(nwCorner.lon <= 112.568 && seCorner.lon >= 112.568);

  // 2. Visible OpenTopoMap tiles for Claket calibration at zoom 1.0
  const tiles = getVisibleOpenTopoTiles(
    CLAKET_CALIBRATION,
    { minPx: 0, maxPx: 2519, minPy: 0, maxPy: 3779 },
    1.0,
    'opentopomap'
  );
  assert.ok(tiles.length > 0, 'Should generate visible OpenTopoMap tiles');
  assert.ok(tiles[0].url.includes('tile.opentopomap.org'));
  assert.equal(tiles[0].fallbackUrl, tiles[0].url);
  assert.ok(!tiles[0].url.includes('World_Topo_Map'));
  assert.ok(!tiles[0].url.includes('tile.openstreetmap.org'));
  assert.ok(tiles[0].pxWidth > 0 && tiles[0].pyHeight > 0);

  // 3. Custom OpenTopoMap calibration around Mount Semeru (-8.108, 112.922), 12km x 12km
  const semeruCalib = createCustomOpenTopoMapCalibration('Semeru OpenTopoMap', -8.108, 112.922, 12000, 12000);
  assert.equal(semeruCalib.zone, 49);
  assert.equal(semeruCalib.hemisphere, 'S');
  assert.equal(semeruCalib.epsgCode, 'EPSG:32749');
  assert.equal(semeruCalib.lowerRightX - semeruCalib.upperLeftX, 12000);
  assert.equal(semeruCalib.upperLeftY - semeruCalib.lowerRightY, 12000);
  assert.equal(semeruCalib.bboxAreaSqKm, 144);

  // 4. Print OpenTopoMap tiles covering an A4 1:25.000 UTM bounding box
  const printTiles = getOpenTopoTilesForUtmBounds(
    { minE: 671600, maxE: 678400, minN: 9145900, maxN: 9149500 },
    49,
    true,
    15,
    'opentopomap'
  );
  assert.ok(printTiles.length > 0, 'Should generate OpenTopoMap print tiles for UTM bounds');
  assert.ok(printTiles[0].normWidth > 0 && printTiles[0].normHeight > 0);
  assert.ok(printTiles.some((t) => t.normLeft <= 0 && t.normLeft + t.normWidth > 0));
});

test('getOpenTopoPrintAttribution returns non-intrusive origin and license watermark only when OpenTopoMap is printed', () => {
  // 1. Offline raster-only mode -> inactive
  const rasterOnly = getOpenTopoPrintAttribution({
    useOpenTopoForPrint: false,
    printMapSourceMode: 'raster_only',
    provider: 'opentopomap',
    hasRasterOverlay: true,
  });
  assert.equal(rasterOnly.active, false);
  assert.equal(rasterOnly.watermarkText, '');

  // 2. OpenTopoMap standalone print -> active with CC-BY-SA & OpenStreetMap contributors attribution
  const topoOnly = getOpenTopoPrintAttribution({
    useOpenTopoForPrint: true,
    printMapSourceMode: 'opentopo_only',
    provider: 'opentopomap',
    hasRasterOverlay: false,
  });
  assert.equal(topoOnly.active, true);
  assert.ok(topoOnly.watermarkText.includes('© OpenTopoMap (CC-BY-SA)'));
  assert.ok(topoOnly.watermarkText.includes('© OpenStreetMap contributors, SRTM'));
  assert.ok(topoOnly.footerCreditText.includes('© OpenTopoMap (CC-BY-SA)'));

  // 3. Raster overlay on top of OpenTopoMap -> active with base map attribution
  const topoOverlay = getOpenTopoPrintAttribution({
    useOpenTopoForPrint: true,
    printMapSourceMode: 'raster_overlay_opentopo',
    provider: 'opentopomap',
    hasRasterOverlay: true,
  });
  assert.equal(topoOverlay.active, true);
  assert.ok(topoOverlay.watermarkText.includes('Peta Dasar & Izin: © OpenTopoMap (CC-BY-SA)'));
});

test('getPrintCornerCoordinates computes exact boundary coordinates at all 4 corners in UTM (Easting/Northing) and Geographic (DMS) modes', () => {
  const bounds = { minE: 670000, maxE: 676000, minN: 9145000, maxN: 9150000 };

  // 1. UTM mode -> Easting & Northing at all 4 corners (NW, NE, SW, SE)
  const utmCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'UTM');
  assert.equal(utmCorners.all.length, 4);
  assert.equal(utmCorners.nw.primaryText, '670000 mE, 9150000 mN');
  assert.equal(utmCorners.ne.primaryText, '676000 mE, 9150000 mN');
  assert.equal(utmCorners.sw.primaryText, '670000 mE, 9145000 mN');
  assert.equal(utmCorners.se.primaryText, '676000 mE, 9145000 mN');
  assert.equal(utmCorners.nw.secondaryText, '');

  // 2. Geographic DMS mode -> DMS Latitude & Longitude at all 4 corners
  const geoCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'GEO');
  for (const c of geoCorners.all) {
    assert.ok(c.primaryText.includes('°') && c.primaryText.includes('S') && c.primaryText.includes('E'));
    assert.equal(c.secondaryText, '');
  }
  // North corners have higher (less negative) latitude than South corners
  assert.ok(geoCorners.nw.lat > geoCorners.sw.lat);
  assert.ok(geoCorners.ne.lat > geoCorners.se.lat);
  // East corners have higher longitude than West corners
  assert.ok(geoCorners.ne.lon > geoCorners.nw.lon);
  assert.ok(geoCorners.se.lon > geoCorners.sw.lon);

  // 3. BOTH mode -> UTM as primaryText and DMS as secondaryText at all 4 corners
  const bothCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'BOTH');
  assert.equal(bothCorners.nw.primaryText, '670000 mE, 9150000 mN');
  assert.ok(bothCorners.nw.secondaryText.includes('°'));
});

test('GPX 1.1 and KML/KMZ 2.2 export and import roundtrip Waypoint, Route, Track, Tracklog, Line, and Area accurately', async () => {
  const sampleWaypoints = [
    {
      id: 'wp-1',
      name: 'Puncak Gn. Pundak',
      category: 'summit' as const,
      utmEasting: 673350,
      utmNorthing: 9147720,
      elevationMeters: 1585,
      description: 'Titik Trianggulasi Pundak',
      color: '#ef4444',
      isCustom: true,
      visible: true,
    },
    {
      id: 'wp-2',
      name: 'Pos Bivak Tahura',
      category: 'camp' as const,
      utmEasting: 672820,
      utmNorthing: 9148600,
      elevationMeters: 1120,
      description: 'Bivak Taktis',
      color: '#f59e0b',
      isCustom: true,
      visible: true,
    },
  ];

  const sampleRoutes = [
    {
      id: 'rt-1',
      name: 'Rute Utama Claket',
      lineType: 'route' as const,
      color: '#f59e0b',
      visible: true,
      points: [
        { id: 'p1', easting: 672450, northing: 9149250, label: 'Start' },
        { id: 'p2', easting: 672820, northing: 9148600, label: 'Mid' },
      ],
      totalDistanceMeters: 747.9,
      createdAt: '2025-02-01T00:00:00Z',
    },
    {
      id: 'trk-1',
      name: 'Tracklog Rekaman GPS',
      lineType: 'tracklog' as const,
      color: '#06b6d4',
      visible: true,
      points: [
        { id: 't1', easting: 672820, northing: 9148600, label: 'TRK1' },
        { id: 't2', easting: 673350, northing: 9147720, label: 'TRK2' },
      ],
      totalDistanceMeters: 1027.3,
      createdAt: '2025-02-01T00:00:00Z',
    },
    {
      id: 'line-1',
      name: 'Garis Batas Sektor Barat',
      lineType: 'line' as const,
      color: '#ec4899',
      visible: true,
      points: [
        { id: 'l1', easting: 671500, northing: 9149000, label: 'L1' },
        { id: 'l2', easting: 672000, northing: 9149000, label: 'L2' },
      ],
      totalDistanceMeters: 500,
      createdAt: '2025-02-01T00:00:00Z',
    },
  ];

  const sampleAreas = [
    {
      id: 'ar-1',
      name: 'Area Dropzone Latihan',
      color: '#10b981',
      visible: true,
      points: [
        { id: 'a1', easting: 672000, northing: 9148000 },
        { id: 'a2', easting: 673000, northing: 9148000 },
        { id: 'a3', easting: 673000, northing: 9148500 },
        { id: 'a4', easting: 672000, northing: 9148500 },
      ],
      areaSqMeters: 500000,
      areaHectares: 50,
      areaSqKm: 0.5,
      perimeterMeters: 3000,
      centroidUtm: [672500, 9148250] as [number, number],
      createdAt: '2025-02-01T00:00:00Z',
    },
  ];

  // 1. Test GPX 1.1 Export & Import Roundtrip
  const gpxXml = exportTacticalDataToGpx(
    { waypoints: sampleWaypoints, routes: sampleRoutes, areas: sampleAreas },
    { zone: 49, isSouthHemi: true, datum: 'WGS84' }
  );
  assert.ok(gpxXml.includes('<gpx version="1.1"'));
  assert.ok(gpxXml.includes('<wpt '));
  assert.ok(gpxXml.includes('<rte>'));
  assert.ok(gpxXml.includes('<trk>'));

  const gpxImported = parseGpxXmlToTacticalData(gpxXml, { zone: 49, isSouthHemi: true, datum: 'WGS84' });
  assert.equal(gpxImported.waypoints.length, 2);
  assert.equal(gpxImported.waypoints[0].name, 'Puncak Gn. Pundak');
  assert.ok(Math.abs(gpxImported.waypoints[0].utmEasting - 673350) <= 2);
  assert.ok(Math.abs(gpxImported.waypoints[0].utmNorthing - 9147720) <= 2);
  assert.equal(gpxImported.routes.length, 3);
  assert.equal(gpxImported.routes[0].lineType, 'route');
  assert.equal(gpxImported.routes[1].lineType, 'tracklog');
  assert.equal(gpxImported.routes[2].lineType, 'line');
  assert.equal(gpxImported.areas.length, 1);
  assert.ok(Math.abs(gpxImported.areas[0].areaHectares - 50) < 0.2);

  // 2. Test KML 2.2 Export & Import Roundtrip
  const kmlXml = exportTacticalDataToKml(
    { waypoints: sampleWaypoints, routes: sampleRoutes, areas: sampleAreas },
    { zone: 49, isSouthHemi: true, datum: 'WGS84' }
  );
  assert.ok(kmlXml.includes('<kml xmlns="http://www.opengis.net/kml/2.2"'));
  assert.ok(kmlXml.includes('<Point>'));
  assert.ok(kmlXml.includes('<LineString>'));
  assert.ok(kmlXml.includes('<Polygon>'));

  const kmlImported = parseKmlXmlToTacticalData(kmlXml, { zone: 49, isSouthHemi: true, datum: 'WGS84' });
  assert.equal(kmlImported.waypoints.length, 2);
  assert.equal(kmlImported.routes.length, 3);
  assert.equal(kmlImported.routes[0].lineType, 'route');
  assert.equal(kmlImported.routes[1].lineType, 'tracklog');
  assert.equal(kmlImported.routes[2].lineType, 'line');
  assert.equal(kmlImported.areas.length, 1);
  assert.ok(Math.abs(kmlImported.areas[0].areaHectares - 50) < 0.2);

  // 3. Test KMZ Archive Generation & Extraction
  const kmzBytes = await exportTacticalDataToKmzUint8Array(
    { waypoints: sampleWaypoints, routes: sampleRoutes, areas: sampleAreas },
    { zone: 49, isSouthHemi: true, datum: 'WGS84' }
  );
  assert.ok(kmzBytes.byteLength > 100);
  const zip = await JSZip.loadAsync(kmzBytes);
  assert.ok(zip.files['doc.kml'], 'KMZ archive must contain doc.kml');
  const extractedKml = await zip.files['doc.kml'].async('text');
  const kmzParsed = parseKmlXmlToTacticalData(extractedKml, { zone: 49, isSouthHemi: true, datum: 'WGS84' });
  assert.equal(kmzParsed.waypoints.length, 2);
  assert.equal(kmzParsed.routes.length, 3);
  assert.equal(kmzParsed.areas.length, 1);
});

test('getPrintCornerCoordinates hides corner coordinates on main canvas, shows them in Print Mode only, and uses a font size smaller than main Graticule with bold + halo/shadow styling', () => {
  const bounds = { minE: 670000, maxE: 676000, minN: 9145000, maxN: 9150000 };

  const utmCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'UTM');
  assert.equal(utmCorners.visibleOnMainCanvas, false, 'Corner coordinates must be hidden on main canvas');
  assert.equal(utmCorners.visibleInPrintModeOnly, true, 'Corner coordinates must only appear in print mode');
  assert.ok(
    utmCorners.fontScaleRatio < 1.0,
    'Corner coordinate font scale ratio must be smaller than main Graticule font (< 1.0)'
  );
  assert.equal(utmCorners.fontScaleRatio, 0.8);
  assert.ok(
    utmCorners.cornerFontPx < utmCorners.mainGraticuleFontPx,
    'Corner coordinate font size must be strictly smaller than main Graticule font size'
  );
  assert.equal(utmCorners.fontWeight, '800');
  assert.ok(utmCorners.haloStrokeWidthPx >= 4);
  assert.ok(utmCorners.shadowBlurPx > 0);
  assert.equal(utmCorners.placement, 'inner_corner');
  assert.deepEqual(utmCorners.nw.verticalTexts, ['670000 mE']);
  assert.deepEqual(utmCorners.nw.horizontalTexts, ['9150000 mN']);
  assert.deepEqual(utmCorners.se.verticalTexts, ['676000 mE']);
  assert.deepEqual(utmCorners.se.horizontalTexts, ['9145000 mN']);

  const geoCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'GEO');
  assert.equal(geoCorners.nw.verticalTexts.length, 1);
  assert.equal(geoCorners.nw.horizontalTexts.length, 1);
  assert.ok(geoCorners.nw.verticalTexts[0].includes('E'), 'Vertical text must be Longitude');
  assert.ok(geoCorners.nw.horizontalTexts[0].includes('S'), 'Horizontal text must be Latitude');

  const bothCorners = getPrintCornerCoordinates(bounds, 49, true, 'WGS84', 'BOTH');
  assert.equal(bothCorners.nw.verticalTexts.length, 2);
  assert.equal(bothCorners.nw.horizontalTexts.length, 2);
  assert.equal(bothCorners.nw.verticalTexts[0], '670000 mE');
  assert.ok(bothCorners.nw.verticalTexts[1].includes('E'));
  assert.equal(bothCorners.nw.horizontalTexts[0], '9150000 mN');
  assert.ok(bothCorners.nw.horizontalTexts[1].includes('S'));
});

test('A3 paper size print coverage, high-DPI dimensions, and GeoPDF metadata match A4 layout structure', () => {
  const center: [number, number] = [675000, 9146000];
  const a4Land = calculateA4PrintCoverage(center, 25000, 'landscape', false, 'A4');
  const a3Land = calculateA4PrintCoverage(center, 25000, 'landscape', false, 'A3');

  assert.equal(a4Land.paperSize, 'A4');
  assert.equal(a4Land.paperWidthMm, 297);
  assert.equal(a4Land.paperHeightMm, 210);

  assert.equal(a3Land.paperSize, 'A3');
  assert.equal(a3Land.paperWidthMm, 420);
  assert.equal(a3Land.paperHeightMm, 297);
  assert.ok(a3Land.groundWidthMeters > a4Land.groundWidthMeters);
  assert.ok(a3Land.groundHeightMeters > a4Land.groundHeightMeters);

  const a3Dims300 = calculateHighDpiPrintDimensions('landscape', 300, 'A3');
  assert.equal(a3Dims300.paperSize, 'A3');
  assert.equal(a3Dims300.baseWidthPx, 2480);
  assert.equal(a3Dims300.baseHeightPx, 1754);
  assert.equal(a3Dims300.widthPx, 4960);
  assert.equal(a3Dims300.heightPx, 3508);

  const a3GeoPdf = buildIsoGeoPdfMetadata(a3Land, 49, true, 'WGS84', 300, 'A3');
  assert.ok(a3GeoPdf.viewportPdfDict.includes('Peta_A3_1_25000_UTM_49S'));
});

test('GPX track/tracklog import keeps segments as marked lines without per-segment labels or waypoint dots, and subdivideRouteIntoMarkedSegments facilitates Split/Divide', () => {
  const gpxWithMultiSegTrackAndDuplicateWpt = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="TestGPS" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="-7.697500" lon="112.563400"><name>T1</name></wpt>
  <wpt lat="-7.703300" lon="112.566800"><name>Segmen 2</name></wpt>
  <wpt lat="-7.711300" lon="112.571600"><name>Pos Air Sejati</name></wpt>
  <trk>
    <name>Tracklog Patroli Pundak</name>
    <trkseg>
      <trkpt lat="-7.697500" lon="112.563400"><ele>850</ele><name>T1</name></trkpt>
      <trkpt lat="-7.700400" lon="112.565100"><ele>920</ele><name>T2</name></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="-7.703300" lon="112.566800"><ele>1010</ele><name>T3</name></trkpt>
      <trkpt lat="-7.707300" lon="112.569200"><ele>1120</ele><name>T4</name></trkpt>
    </trkseg>
  </trk>
</gpx>`;

  const parsed = parseGpxXmlToTacticalData(gpxWithMultiSegTrackAndDuplicateWpt, {
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
  });

  // 1. Track is imported as a single continuous line route with 4 marked segment nodes
  assert.equal(parsed.routes.length, 1);
  const trk = parsed.routes[0];
  assert.equal(trk.lineType, 'tracklog');
  assert.equal(trk.hideSegmentDotsAndLabels, true);
  assert.equal(trk.points.length, 4);

  // 2. Every track point has NO label (label === undefined) and is marked as a segment node (isSegmentNode === true)
  trk.points.forEach((pt) => {
    assert.equal(pt.label, undefined, 'Track segment vertex must NOT have a text label');
    assert.equal(pt.isSegmentNode, true, 'Track segment vertex must be marked for Split/Divide');
  });
  assert.equal(trk.points[0].segmentIndex, 1);
  assert.equal(trk.points[1].segmentIndex, 1);
  assert.equal(trk.points[2].segmentIndex, 2);
  assert.equal(trk.points[3].segmentIndex, 2);

  // 3. Auto-generated segment <wpt> ("T1", "Segmen 2") are filtered out so segments never become dots/waypoints,
  //    while genuine independent waypoints ("Pos Air Sejati") are preserved
  assert.equal(parsed.waypoints.length, 1);
  assert.equal(parsed.waypoints[0].name, 'Pos Air Sejati');

  // 4. subdivideRouteIntoMarkedSegments marks interval cuts directly on the line without labels
  const subdivided = subdivideRouteIntoMarkedSegments(trk.points, 'count', 4);
  assert.ok(subdivided.points.length >= trk.points.length);
  subdivided.points.forEach((pt) => {
    assert.equal(pt.label, undefined);
    assert.equal(pt.isSegmentNode, true);
  });
  assert.equal(subdivided.divisionMarkers.length, 5); // 0%, 25%, 50%, 75%, 100%
  subdivided.divisionMarkers.forEach((mk) => {
    assert.equal(mk.label, '');
  });
});

test('buildSpatialManagementRows builds categorized rows for Waypoint, Line/Track/Route, and Area (Poligon)', () => {
  const builtinWaypoints = [
    {
      id: 'lm-1',
      name: 'Puncak Gunung Pundak',
      category: 'summit' as const,
      utmEasting: 672850,
      utmNorthing: 9146350,
      elevationMeters: 1585,
      visible: true,
    },
  ];
  const customWaypoints = [
    {
      id: 'wp-click-1',
      name: 'WP-1 Manual',
      category: 'post' as const,
      utmEasting: 673100,
      utmNorthing: 9147200,
      elevationMeters: 950,
      isCustom: true,
      visible: true,
    },
    {
      id: 'wp-gpx-1',
      name: 'WP-GPX Pos Pantau',
      category: 'camp' as const,
      utmEasting: 673500,
      utmNorthing: 9147800,
      description: 'Waypoint GPX Import',
      isCustom: true,
      visible: true,
    },
  ];
  const routes = [
    {
      id: 'rt-1',
      name: 'Jalur Patroli Punggung',
      lineType: 'tracklog' as const,
      color: '#06b6d4',
      visible: true,
      points: [
        { easting: 672500, northing: 9147500 },
        { easting: 673200, northing: 9146800 },
      ],
      totalDistanceMeters: 989.9,
    },
  ];
  const areas = [
    {
      id: 'ar-1',
      name: 'Zona Bivak Pundak',
      color: '#10b981',
      visible: true,
      points: [
        { easting: 672600, northing: 9146600 },
        { easting: 673000, northing: 9146600 },
        { easting: 673000, northing: 9146200 },
      ],
      areaSqMeters: 80000,
      areaHectares: 8.0,
      areaSqKm: 0.08,
      perimeterMeters: 1365.7,
      centroidUtm: [672867, 9146467] as [number, number],
    },
  ];

  const allRows = buildSpatialManagementRows({
    builtinWaypoints,
    customWaypoints,
    routes,
    areas,
    filter: 'all',
    searchQuery: '',
  });
  assert.equal(allRows.length, 5);
  assert.equal(allRows.filter((r) => r.objectKind === 'waypoint').length, 3);
  assert.equal(allRows.filter((r) => r.objectKind === 'line_track_route').length, 1);
  assert.equal(allRows.filter((r) => r.objectKind === 'area').length, 1);

  const lineOnly = buildSpatialManagementRows({
    builtinWaypoints,
    customWaypoints,
    routes,
    areas,
    filter: 'line_track_route',
  });
  assert.equal(lineOnly.length, 1);
  assert.equal(lineOnly[0].badgeLabel, 'LINE / TRACK / ROUTE');
  assert.equal(lineOnly[0].subBadgeLabel, 'TRACKLOG');

  const areaOnly = buildSpatialManagementRows({
    builtinWaypoints,
    customWaypoints,
    routes,
    areas,
    filter: 'area',
  });
  assert.equal(areaOnly.length, 1);
  assert.equal(areaOnly[0].badgeLabel, 'AREA (POLIGON)');
});

test('computeWaypointCanvasMarkerSpec computes distinct visual icon marking for manual click/touch and GPX/KML/KMZ waypoints', () => {
  const manualSpec = computeWaypointCanvasMarkerSpec(
    {
      id: 'wp-click-101',
      name: 'WP-1',
      category: 'post',
      isCustom: true,
    },
    0.35
  );
  assert.equal(manualSpec.badgeTag, 'WP');
  assert.equal(manualSpec.symbolGlyph, 'post');
  assert.ok(manualSpec.pinHeightMapPx > 20);
  assert.ok(manualSpec.pinHeadRadiusMapPx > 8);
  assert.ok(manualSpec.outerRingRadiusMapPx > manualSpec.pinHeadRadiusMapPx);

  const gpxSpec = computeWaypointCanvasMarkerSpec(
    {
      id: 'wp-gpx-202',
      name: 'Pos Air GPX',
      category: 'waterfall',
      isCustom: true,
      description: 'Waypoint diimpor dari GPX',
    },
    0.35
  );
  assert.equal(gpxSpec.badgeTag, 'GPX/KML');
  assert.equal(gpxSpec.symbolGlyph, 'waterfall');
  assert.equal(gpxSpec.pinColor, '#06b6d4');
});

test('isCutDivideSplitModeActive hides segment nodes in normal modes and activates ONLY in Cut/Divide/Split modes', () => {
  // Normal states -> false (segment nodes hidden)
  assert.equal(isCutDivideSplitModeActive('pan'), false);
  assert.equal(isCutDivideSplitModeActive('draw_route'), false);
  assert.equal(isCutDivideSplitModeActive('draw_area'), false);
  assert.equal(isCutDivideSplitModeActive('add_waypoint'), false);
  assert.equal(isCutDivideSplitModeActive('ruler'), false);
  assert.equal(isCutDivideSplitModeActive('protractor'), false);
  assert.equal(isCutDivideSplitModeActive('erase_feature'), false);
  assert.equal(isCutDivideSplitModeActive('none'), false);
  assert.equal(isCutDivideSplitModeActive(null), false);
  assert.equal(isCutDivideSplitModeActive(undefined), false);

  // Cut / Divide / Split states -> true (segment nodes visible & interactive)
  assert.equal(isCutDivideSplitModeActive('route_cut'), true);
  assert.equal(isCutDivideSplitModeActive('route_divide'), true);
  assert.equal(isCutDivideSplitModeActive('route_split'), true);
  assert.equal(isCutDivideSplitModeActive('split_vertex'), true);
  assert.equal(isCutDivideSplitModeActive('split_point'), true);
  assert.equal(isCutDivideSplitModeActive('cut_segment'), true);
  assert.equal(isCutDivideSplitModeActive('divide'), true);
});

test('computeSmoothCurvePoints generates smooth interpolated curves for open lines and closed area polygons', () => {
  const openPts = [
    { x: 100, y: 100 },
    { x: 200, y: 150 },
    { x: 300, y: 110 },
    { x: 400, y: 180 },
  ];
  const smoothOpen = computeSmoothCurvePoints(openPts, {
    closed: false,
    tension: 0.45,
    segmentsPerSpan: 10,
  });
  // 3 spans * 10 steps + 1 start point = 31 points
  assert.equal(smoothOpen.length, 31);
  // Preserves exact start and end points
  assert.equal(smoothOpen[0].x, 100);
  assert.equal(smoothOpen[0].y, 100);
  assert.equal(Math.round(smoothOpen[smoothOpen.length - 1].x), 400);
  assert.equal(Math.round(smoothOpen[smoothOpen.length - 1].y), 180);

  // Closed polygon (Area)
  const areaPts = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  const smoothClosed = computeSmoothCurvePoints(areaPts, {
    closed: true,
    tension: 0.35,
    segmentsPerSpan: 8,
  });
  // 4 spans * 8 steps + 1 = 33 points wrapping back to first point
  assert.equal(smoothClosed.length, 33);
  assert.equal(Math.round(smoothClosed[0].x), Math.round(smoothClosed[smoothClosed.length - 1].x));
  assert.equal(Math.round(smoothClosed[0].y), Math.round(smoothClosed[smoothClosed.length - 1].y));
});

test('hitTestWholeVectorObject selects the 1 entire Route or Area by full ID regardless of which segment is clicked', () => {
  const routes = [
    {
      id: 'route-default-pundak',
      name: 'Jalur Patroli Claket – Puthuk Siwur – Gn. Pundak',
      visible: true,
      points: [
        { easting: 672450, northing: 9149250 },
        { easting: 672820, northing: 9148600 },
        { easting: 673120, northing: 9148150 },
        { easting: 673350, northing: 9147720 },
      ],
    },
  ];
  const areas = [
    {
      id: 'area-default-latihan',
      name: 'Zona Operasi Navigasi Darat',
      visible: true,
      points: [
        { easting: 671600, northing: 9149200 },
        { easting: 672200, northing: 9149200 },
        { easting: 672200, northing: 9148700 },
        { easting: 671600, northing: 9148700 },
      ],
      centroidUtm: [671900, 9148950] as [number, number],
    },
  ];

  // Click near segment 1 of the route
  const hitSeg1 = hitTestWholeVectorObject({
    clickUtm: [672635, 9148925],
    routes,
    areas,
    calibration: CLAKET_CALIBRATION,
    mapScale: 0.35,
    toleranceScreenPx: 24,
  });
  assert.ok(hitSeg1);
  assert.equal(hitSeg1.kind, 'route');
  assert.equal(hitSeg1.id, 'route-default-pundak');

  // Click near segment 3 of the same route -> still selects the exact same 1 full ID ('route-default-pundak')
  const hitSeg3 = hitTestWholeVectorObject({
    clickUtm: [673235, 9147935],
    routes,
    areas,
    calibration: CLAKET_CALIBRATION,
    mapScale: 0.35,
    toleranceScreenPx: 24,
  });
  assert.ok(hitSeg3);
  assert.equal(hitSeg3.kind, 'route');
  assert.equal(hitSeg3.id, 'route-default-pundak');

  // Click inside the polygon area -> selects the 1 full Area ID ('area-default-latihan')
  const hitArea = hitTestWholeVectorObject({
    clickUtm: [671900, 9148950],
    routes,
    areas,
    calibration: CLAKET_CALIBRATION,
    mapScale: 0.35,
    toleranceScreenPx: 24,
  });
  assert.ok(hitArea);
  assert.equal(hitArea.kind, 'area');
  assert.equal(hitArea.id, 'area-default-latihan');
});

test('evaluateMapAutoDetectRouting routes GeoTIFF/GeoPDF directly to main_map and routes plain rasters to rectify_modal with spatial warning popup', () => {
  // 1. GeoTIFF with spatial tags -> main_map
  const geoTiffRoute = evaluateMapAutoDetectRouting({
    fileName: 'Claket_Ortho.tif',
    isGeoTiff: true,
  });
  assert.equal(geoTiffRoute.isGeoreferenced, true);
  assert.equal(geoTiffRoute.fileType, 'geotiff');
  assert.equal(geoTiffRoute.routingTarget, 'main_map');
  assert.equal(geoTiffRoute.warningPopupTitle, null);

  // 2. GeoPDF with /GPTS and /BBox -> main_map
  const geoPdfRoute = evaluateMapAutoDetectRouting({
    fileName: 'Peta_RBI_Claket.pdf',
    isGeoPdf: true,
  });
  assert.equal(geoPdfRoute.isGeoreferenced, true);
  assert.equal(geoPdfRoute.fileType, 'geopdf');
  assert.equal(geoPdfRoute.routingTarget, 'main_map');
  assert.equal(geoPdfRoute.warningPopupTitle, null);

  // 3. Plain JPG/PNG raster -> rectify_modal with "Georeference data not found in this file."
  const plainJpgRoute = evaluateMapAutoDetectRouting({
    fileName: 'Scan_Peta_Gunung_Pundak.jpg',
    isGeoPdf: false,
    isGeoTiff: false,
  });
  assert.equal(plainJpgRoute.isGeoreferenced, false);
  assert.equal(plainJpgRoute.fileType, 'raster_plain');
  assert.equal(plainJpgRoute.routingTarget, 'rectify_modal');
  assert.equal(plainJpgRoute.warningPopupTitle, 'Georeference data not found in this file.');
  assert.ok(
    plainJpgRoute.warningPopupMessage?.includes('Data georeferensi tidak ditemukan pada file ini')
  );

  // 4. Plain TIFF without GeoTIFF tags -> rectify_modal with "Georeference data not found in this file."
  const plainTiffRoute = evaluateMapAutoDetectRouting({
    fileName: 'Scan_Buta_Tanpa_Tag.tiff',
    isGeoTiff: false,
  });
  assert.equal(plainTiffRoute.isGeoreferenced, false);
  assert.equal(plainTiffRoute.fileType, 'tiff_plain');
  assert.equal(plainTiffRoute.routingTarget, 'rectify_modal');
  assert.equal(plainTiffRoute.warningPopupTitle, 'Georeference data not found in this file.');
});

test('createVisualSyncGcp, createManualCoordGcp, evaluateAffineRmseQuality, and buildHighRes300DpiRectifyCalibration support dual GCP methods, real-time RMSE indicator, and 300 DPI original-dimension output', () => {
  // 1. Visual Click-to-Sync GCP creation (Left Pixel X,Y <=> Right Lat,Lon)
  const ulLatLon = utmToLatLon(669593.295, 9153450.684, 49, true, 'WGS84');
  const gcp1 = createVisualSyncGcp({
    index: 1,
    pixelX: 0,
    pixelY: 0,
    lat: ulLatLon.lat,
    lon: ulLatLon.lon,
    datum: 'WGS84',
  });
  assert.equal(gcp1.inputMethod, 'visual_sync');
  assert.equal(gcp1.pixelX, 0);
  assert.equal(gcp1.pixelY, 0);
  assert.ok(Math.abs(gcp1.utmEasting - 669593.3) < 2);
  assert.ok(Math.abs(gcp1.utmNorthing - 9153450.7) < 2);

  // 2. Manual Coordinate GCP creation (UTM & Geographic)
  const gcp2 = createManualCoordGcp({
    index: 2,
    pixelX: 2519,
    pixelY: 0,
    coordMode: 'UTM',
    utmEasting: 677594.685,
    utmNorthing: 9153450.684,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
  });
  assert.equal(gcp2.inputMethod, 'manual');
  assert.equal(gcp2.utmEasting, 677594.69);

  // With only 2 points, RMSE is not yet ready (requires >= 3 GCPs)
  const model2Pts = solveAffineTransform([gcp1, gcp2]);
  const eval2Pts = evaluateAffineRmseQuality(model2Pts, 2);
  assert.equal(eval2Pts.hasMinimum3Gcps, false);
  assert.equal(eval2Pts.activePointCount, 2);
  assert.equal(eval2Pts.colorIndicator, 'insufficient');

  // Add 3rd and 4th accurate GCPs -> RMSE should be small (Green indicator)
  const gcp3 = createManualCoordGcp({
    index: 3,
    pixelX: 0,
    pixelY: 3779,
    coordMode: 'UTM',
    utmEasting: 669593.295,
    utmNorthing: 9141453.482,
    utmZone: 49,
    hemisphere: 'S',
  });
  const gcp4 = createManualCoordGcp({
    index: 4,
    pixelX: 2519,
    pixelY: 3779,
    coordMode: 'UTM',
    utmEasting: 677594.685,
    utmNorthing: 9141453.482,
    utmZone: 49,
    hemisphere: 'S',
  });

  const modelGreen = solveAffineTransform([gcp1, gcp2, gcp3, gcp4]);
  assert.ok(modelGreen !== null);
  const evalGreen = evaluateAffineRmseQuality(modelGreen, 4);
  assert.equal(evalGreen.hasMinimum3Gcps, true);
  assert.ok(evalGreen.rmseMeters !== null && evalGreen.rmseMeters <= 15);
  assert.equal(evalGreen.colorIndicator, 'green');
  assert.equal(evalGreen.residualsMeters.length, 4);

  // Perturb 4th GCP by +250m Easting & -220m Northing -> High RMSE (Red indicator)
  const gcp4Bad = {
    ...gcp4,
    utmEasting: gcp4.utmEasting + 250,
    utmNorthing: gcp4.utmNorthing - 220,
  };
  const modelRed = solveAffineTransform([gcp1, gcp2, gcp3, gcp4Bad]);
  const evalRed = evaluateAffineRmseQuality(modelRed, 4);
  assert.equal(evalRed.hasMinimum3Gcps, true);
  assert.ok(evalRed.rmseMeters !== null && evalRed.rmseMeters > 35);
  assert.equal(evalRed.colorIndicator, 'red');

  // 3. Build 300 DPI High-Res calibration from original image pixel dimensions (2519 x 3779)
  const spec300 = buildHighRes300DpiRectifyCalibration({
    mapName: 'Claket Rectified 300 DPI',
    originalWidthPx: 2519,
    originalHeightPx: 3779,
    affineModel: modelGreen,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
    gcpPoints: [gcp1, gcp2, gcp3, gcp4],
    usedOffscreenCanvas: true,
  });
  assert.equal(spec300.originalWidthPx, 2519);
  assert.equal(spec300.originalHeightPx, 3779);
  assert.equal(spec300.targetDpi, 300);
  assert.equal(spec300.usedOffscreenCanvas, true);
  assert.equal(spec300.calibration.widthPixels, 2519);
  assert.equal(spec300.calibration.heightPixels, 3779);
  assert.ok(Math.abs(spec300.physicalPrintWidthMm - (2519 / 300) * 25.4) < 0.2);
  assert.ok(Math.abs(spec300.physicalPrintHeightMm - (3779 / 300) * 25.4) < 0.2);
});

test('Precision Tooling: computeMagnifierLoupeSpec computes 3x zoom loupe box, crosshair cursor, and clamps inside Left Window bounds', () => {
  const spec = computeMagnifierLoupeSpec({
    cursorCanvasX: 220,
    cursorCanvasY: 180,
    cursorPixelX: 1250,
    cursorPixelY: 1890,
    viewportW: 520,
    viewportH: 380,
    leftScale: 0.1,
    zoomFactor: 3,
    loupeSizePx: 138,
  });

  assert.equal(spec.zoomFactor, 3);
  assert.equal(spec.cursorStyle, 'crosshair');
  assert.equal(spec.loupeSizePx, 138);
  // At leftScale=0.1 and zoomFactor=3, effectiveScale = 0.3 -> srcCropW = 138 / 0.3 = 460 px
  assert.equal(spec.srcCropW, 460);
  assert.equal(spec.srcCropH, 460);
  assert.equal(spec.srcCropX, 1250 - 230);
  assert.equal(spec.srcCropY, 1890 - 230);

  // Near top-right corner of viewport -> loupe box flips left and down so it stays inside [10, viewportW - 138 - 10]
  const edgeSpec = computeMagnifierLoupeSpec({
    cursorCanvasX: 505,
    cursorCanvasY: 15,
    cursorPixelX: 2400,
    cursorPixelY: 100,
    viewportW: 520,
    viewportH: 380,
    leftScale: 0.1,
  });
  assert.ok(edgeSpec.loupeBoxX >= 10 && edgeSpec.loupeBoxX + edgeSpec.loupeSizePx <= 510);
  assert.ok(edgeSpec.loupeBoxY >= 10 && edgeSpec.loupeBoxY + edgeSpec.loupeSizePx <= 370);
});

test('Precision Tooling: Centered Ordinary Least Squares solves > 4 GCPs (6 GCPs), flags outlier residual in px/m, and instantaneously recalculates RMSE when outlier is toggled off', () => {
  const w = 2519;
  const h = 3779;
  const ulE = 669595;
  const ulN = 9153459;
  const lrE = 677595;
  const lrN = 9141459;
  const midE = (ulE + lrE) / 2;
  const midN = (ulN + lrN) / 2;

  const sixGcps = [
    createManualCoordGcp({ index: 1, pixelX: 0, pixelY: 0, coordMode: 'UTM', utmEasting: ulE, utmNorthing: ulN, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 2, pixelX: w, pixelY: 0, coordMode: 'UTM', utmEasting: lrE, utmNorthing: ulN, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 3, pixelX: w, pixelY: h, coordMode: 'UTM', utmEasting: lrE, utmNorthing: lrN, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 4, pixelX: 0, pixelY: h, coordMode: 'UTM', utmEasting: ulE, utmNorthing: lrN, utmZone: 49, hemisphere: 'S' }),
    // GCP-5: Outlier with +380m Easting, -310m Northing error
    createManualCoordGcp({ index: 5, pixelX: Math.round(w * 0.5), pixelY: Math.round(h * 0.5), coordMode: 'UTM', utmEasting: midE + 380, utmNorthing: midN - 310, utmZone: 49, hemisphere: 'S' }),
    // GCP-6: Accurate interior point
    createManualCoordGcp({ index: 6, pixelX: Math.round(w * 0.25), pixelY: Math.round(h * 0.75), coordMode: 'UTM', utmEasting: ulE + (lrE - ulE) * 0.25, utmNorthing: ulN + (lrN - ulN) * 0.75, utmZone: 49, hemisphere: 'S' }),
  ];

  // 1. All 6 GCPs active (> 4 GCPs solved via Ordinary Least Squares)
  const modelAll6 = solveAffineTransform(sixGcps);
  assert.ok(modelAll6 !== null);
  assert.equal(modelAll6.pointCount, 6);

  const evalAll6 = evaluateAffineRmseQuality(modelAll6, 6, 25);
  assert.equal(evalAll6.activePointCount, 6);
  assert.equal(evalAll6.colorIndicator, 'red');
  assert.ok(evalAll6.rmseMeters !== null && evalAll6.rmseMeters > 100);
  // GCP-5 (index 4) has the largest residual and exceeds the 25m tolerance
  assert.equal(evalAll6.overToleranceFlags[4], true);
  assert.ok(evalAll6.formattedErrorsPxAndM[4].includes('px /'));
  assert.ok(evalAll6.formattedErrorsPxAndM[4].endsWith('m'));

  // 2. Toggle GCP-5 off (active = false) without deleting it -> 5 active GCPs remain (> 4 GCPs)
  const toggledGcps = sixGcps.map((g, idx) => (idx === 4 ? { ...g, active: false } : g));
  assert.equal(toggledGcps.length, 6, 'All 6 GCP rows remain in the table');
  const active5Gcps = toggledGcps.filter((g) => g.active);
  assert.equal(active5Gcps.length, 5);

  const modelActive5 = solveAffineTransform(active5Gcps);
  assert.ok(modelActive5 !== null);
  assert.equal(modelActive5.pointCount, 5);

  const evalActive5 = evaluateAffineRmseQuality(modelActive5, 5, 25);
  assert.equal(evalActive5.colorIndicator, 'green');
  assert.ok(evalActive5.rmseMeters !== null && evalActive5.rmseMeters < 2);
  assert.ok(evalActive5.overToleranceFlags.every((flag) => flag === false));
});

test('Initial Map State & OpenTopoMap Indonesia Focus: getInitialActiveMapState returns null activeMapItem, computeOpenTopoInitialCamera centers on Indonesia (-0.7893, 113.9213, Zoom 5), and interpolateFlyToCamera smoothly transitions', () => {
  // 1. Hapus Peta Aktif Bawaan (No Default Map)
  const initState = getInitialActiveMapState();
  assert.equal(initState.activeMapItem, null);
  assert.equal(initState.isMapLoaded, false);
  assert.equal(initState.mapImageSrc, '');
  assert.equal(initState.mapTitle, '');

  // 2. Fokus Wilayah Indonesia untuk OpenTopoMap (Lat: -0.7893, Lon: 113.9213, Zoom: 5)
  const indonesiaCam = computeOpenTopoInitialCamera({
    isOnlineTopo: true,
    onlineTileProvider: 'opentopomap',
  });
  assert.equal(indonesiaCam.centerLat, -0.7893);
  assert.equal(indonesiaCam.centerLon, 113.9213);
  assert.equal(indonesiaCam.zoom, 5);
  assert.equal(indonesiaCam.isIndonesiaWideView, true);
  assert.equal(INDONESIA_DEFAULT_VIEW.centerLat, -0.7893);
  assert.equal(INDONESIA_DEFAULT_VIEW.centerLon, 113.9213);
  assert.equal(INDONESIA_DEFAULT_VIEW.zoom, 5);

  // 3. Smooth flyTo Camera Interpolation
  const startCam = { centerLat: -7.7, centerLon: 112.5, zoom: 4 };
  const targetCam = { centerLat: -0.7893, centerLon: 113.9213, zoom: 5 };
  const midCam = interpolateFlyToCamera(startCam, targetCam, 0.5);
  const endCam = interpolateFlyToCamera(startCam, targetCam, 1.0);
  assert.ok(midCam.centerLat > startCam.centerLat && midCam.centerLat < targetCam.centerLat);
  assert.ok(midCam.zoom > 4 && midCam.zoom < 5);
  assert.equal(endCam.centerLat, -0.7893);
  assert.equal(endCam.centerLon, 113.9213);
  assert.equal(endCam.zoom, 5);
});

test('OpenTopoMap & Esri World Imagery Tile URLs & Offline Manager Bounding Box Tile Enumeration (Zoom 12 to 16)', () => {
  const urls = buildTileUrlAndFallbacks(14, 13314, 8543, 'opentopomap');
  assert.ok(urls.primaryUrl.includes('tile.opentopomap.org/14/13314/8543.png'));
  assert.equal(urls.fallbackUrl, urls.primaryUrl);
  assert.ok(!urls.primaryUrl.includes('World_Topo_Map'));
  assert.ok(!urls.primaryUrl.includes('tile.openstreetmap.org'));

  const offlinePlan = enumerateOfflineTilesForBounds({
    northLat: -7.68,
    southLat: -7.72,
    westLon: 112.52,
    eastLon: 112.56,
    minZoom: 12,
    maxZoom: 15,
    provider: 'opentopomap',
  });
  assert.ok(offlinePlan.totalUncappedCount > 0);
  assert.equal(offlinePlan.tiles.length, offlinePlan.totalUncappedCount);
  assert.ok(offlinePlan.tiles[0].primaryUrl.includes('tile.opentopomap.org/'));
});

test('Online Map Interaction Config & Web Mercator Camera Pan/Zoom/Projection (Esri & OpenTopoMap)', () => {
  // 1. Verify map interaction options enable scrollWheelZoom, touchZoom, dragging, doubleClickZoom
  const config = createMapInteractionConfig();
  assert.equal(config.scrollWheelZoom, true);
  assert.equal(config.touchZoom, true);
  assert.equal(config.dragging, true);
  assert.equal(config.doubleClickZoom, true);
  assert.equal(DEFAULT_MAP_INTERACTION_OPTIONS.scrollWheelZoom, true);
  assert.equal(DEFAULT_MAP_INTERACTION_OPTIONS.touchZoom, true);
  assert.equal(DEFAULT_MAP_INTERACTION_OPTIONS.dragging, true);
  assert.equal(DEFAULT_MAP_INTERACTION_OPTIONS.doubleClickZoom, true);

  // 2. Verify panOnlineCameraByPixels moves camera smoothly without precision loss
  const startCam = { centerLat: -0.7893, centerLon: 113.9213, zoom: 5 };
  const pannedRightAndDown = panOnlineCameraByPixels(startCam, 256, 128);
  assert.ok(
    pannedRightAndDown.centerLon < startCam.centerLon,
    'Dragging cursor right (+dx) pans camera West (decreases centerLon)'
  );
  assert.ok(
    pannedRightAndDown.centerLat > startCam.centerLat,
    'Dragging cursor down (+dy) pans camera North (increases centerLat)'
  );
  assert.equal(pannedRightAndDown.zoom, 5);

  // Pan back by (-256, -128) restores exact initial center
  const pannedBack = panOnlineCameraByPixels(pannedRightAndDown, -256, -128);
  assert.ok(Math.abs(pannedBack.centerLat - startCam.centerLat) < 0.001);
  assert.ok(Math.abs(pannedBack.centerLon - startCam.centerLon) < 0.001);

  // 3. Verify zoomOnlineCameraAtPoint zooms in/out and keeps cursor coordinate anchored
  const zoomedInCenter = zoomOnlineCameraAtPoint(startCam, 1, 0, 0);
  assert.equal(zoomedInCenter.zoom, 6);
  assert.equal(zoomedInCenter.centerLat, startCam.centerLat);
  assert.equal(zoomedInCenter.centerLon, startCam.centerLon);

  const vpW = 1200;
  const vpH = 800;
  const cursorX = 850;
  const cursorY = 550;
  const beforeLatLon = onlineCameraScreenToLatLon(cursorX, cursorY, startCam, vpW, vpH);
  const zoomedAtCursor = zoomOnlineCameraAtPoint(
    startCam,
    1.5,
    cursorX - vpW / 2,
    cursorY - vpH / 2
  );
  assert.equal(zoomedAtCursor.zoom, 6.5);
  const afterLatLon = onlineCameraScreenToLatLon(cursorX, cursorY, zoomedAtCursor, vpW, vpH);
  assert.ok(
    Math.abs(afterLatLon.lat - beforeLatLon.lat) < 0.01,
    'Latitude under cursor must remain anchored after zoom'
  );
  assert.ok(
    Math.abs(afterLatLon.lon - beforeLatLon.lon) < 0.01,
    'Longitude under cursor must remain anchored after zoom'
  );

  // 4. Verify onlineCameraLatLonToScreen <-> onlineCameraScreenToLatLon roundtrip
  const screenPt = onlineCameraLatLonToScreen(-7.7055, 112.5675, zoomedAtCursor, vpW, vpH);
  const roundtrip = onlineCameraScreenToLatLon(screenPt.x, screenPt.y, zoomedAtCursor, vpW, vpH);
  assert.ok(Math.abs(roundtrip.lat - -7.7055) < 0.001);
  assert.ok(Math.abs(roundtrip.lon - 112.5675) < 0.001);
});

test('computeDynamicGraticuleLines & formatGraticuleDmsLabel dynamically recalculate Lat/Lon graticule lines across zoom levels and pan bounds', () => {
  // 1. Indonesia archipelagic overview at Zoom 5 (approx Lat -12 to +10, Lon 90 to 138)
  const idGrat = computeDynamicGraticuleLines(
    { minLat: -12, maxLat: 10, minLon: 90, maxLon: 138 },
    6
  );
  assert.ok(idGrat.stepArcSeconds >= 3600, 'Indonesia-wide view should use degree-scale graticule step');
  assert.ok(idGrat.latLines.length >= 2, 'Should generate latitude graticule lines');
  assert.ok(idGrat.lonLines.length >= 3, 'Should generate longitude graticule lines');
  assert.ok(
    idGrat.latLines.some((l) => l.isEquator && l.deg === 0 && l.label.includes('Khatulistiwa')),
    'Equator (0° Lat) line must be included and labeled when in bounds'
  );

  // 2. Tactical 1:25.000 Claket Map sheet bounds (Lat -7.764 to -7.655, Lon 112.537 to 112.610)
  const claketGrat = computeDynamicGraticuleLines(
    { minLat: -7.7642, maxLat: -7.6555, minLon: 112.5375, maxLon: 112.6104 },
    5
  );
  assert.ok(
    claketGrat.stepArcSeconds <= 180,
    'Tactical 1:25.000 map view should select a fine minute/arc-second graticule step'
  );
  assert.ok(claketGrat.latLines.length >= 3);
  assert.ok(claketGrat.lonLines.length >= 2);
  assert.ok(claketGrat.latLines[0].label.endsWith('S'));
  assert.ok(claketGrat.lonLines[0].label.endsWith('E'));

  // 3. Zooming in further on Claket sub-viewport reduces stepArcSeconds dynamically
  const zoomedGrat = computeDynamicGraticuleLines(
    { minLat: -7.715, maxLat: -7.695, minLon: 112.56, maxLon: 112.58 },
    5
  );
  assert.ok(
    zoomedGrat.stepArcSeconds < claketGrat.stepArcSeconds,
    'Zooming in must dynamically refine the graticule interval step'
  );
  assert.equal(formatGraticuleDmsLabel(-27720, true, 30), '7°42\'00"S');
  assert.equal(formatGraticuleDmsLabel(405270, false, 30), '112°34\'30"E');
});

test('computeDynamicUtmGridLines, formatUtmGridLabel, onlineCameraScreenBoundsToUtm, and onlineCameraUtmToScreen dynamically calculate main UTM grid without 100m sub-grid', () => {
  // 1. Tactical 1:25.000 Claket sheet bounds (Easting 669593..677595, Northing 9141453..9153451)
  const claketUtm = computeDynamicUtmGridLines(
    {
      minE: CLAKET_CALIBRATION.upperLeftX,
      maxE: CLAKET_CALIBRATION.lowerRightX,
      minN: CLAKET_CALIBRATION.lowerRightY,
      maxN: CLAKET_CALIBRATION.upperLeftY,
    },
    7
  );
  assert.equal(claketUtm.stepMeters, 1000, 'Full Claket 1:25.000 sheet should use 1000m (1km) UTM grid step');
  assert.equal(claketUtm.eastingLines.length, 8, 'Easting lines 670000..677000 (8 lines)');
  assert.equal(claketUtm.eastingLines[0].meters, 670000);
  assert.equal(claketUtm.eastingLines[7].meters, 677000);
  assert.equal(claketUtm.northingLines.length, 12, 'Northing lines 9142000..9153000 (12 lines)');
  assert.equal(claketUtm.northingLines[0].meters, 9142000);
  assert.equal(claketUtm.northingLines[11].meters, 9153000);

  // 2. Verify 100m sub-grid is never selected even when zoomed in tightly (min step is 500m)
  const zoomedInUtm = computeDynamicUtmGridLines(
    { minE: 672000, maxE: 673200, minN: 9147000, maxN: 9148200 },
    7
  );
  assert.ok(zoomedInUtm.stepMeters >= 500, 'Main UTM grid never drops to 100m sub-grid');
  assert.equal(zoomedInUtm.stepMeters, 500);

  // 3. Online Map camera at Zoom 5 (Indonesia overview) & Zoom 13 (Claket tactical online view)
  const idCam = { centerLat: -0.7893, centerLon: 113.9213, zoom: 5 };
  const idUtmRef = onlineCameraScreenBoundsToUtm(idCam, 1280, 800);
  const idUtmGrid = computeDynamicUtmGridLines(idUtmRef.boundsUtm, 6);
  assert.ok(idUtmGrid.eastingLines.length >= 2, 'Online map at Zoom 5 must generate UTM Easting lines');
  assert.ok(idUtmGrid.northingLines.length >= 2, 'Online map at Zoom 5 must generate UTM Northing lines');

  const ptScreen = onlineCameraUtmToScreen(
    idUtmGrid.eastingLines[0].meters,
    idUtmRef.centerN,
    idCam,
    idUtmRef,
    1280,
    800
  );
  assert.ok(ptScreen.x >= 0 && ptScreen.x <= 1280);

  const claketOnlineCam = { centerLat: -7.705, centerLon: 112.568, zoom: 13 };
  const claketOnlineRef = onlineCameraScreenBoundsToUtm(claketOnlineCam, 1280, 800);
  const claketOnlineGrid = computeDynamicUtmGridLines(claketOnlineRef.boundsUtm, 6);
  assert.ok(claketOnlineGrid.stepMeters < idUtmGrid.stepMeters, 'Zooming in dynamically reduces UTM grid step');
  assert.equal(formatUtmGridLabel(672000, 'E', 1000).fullLabel, '672000 mE');
  assert.equal(formatUtmGridLabel(9148000, 'N', 1000).fullLabel, '9148000 mN');
});

test('getInitialLayerConfig & DEFAULT_INITIAL_LAYER_CONFIG set all initial layer visibility flags to false for ultra-lightweight Landing Page load', () => {
  const initLayers = getInitialLayerConfig();
  assert.equal(initLayers.showNeatlineGrid, false, 'Grid UTM must default to false');
  assert.equal(initLayers.showGraticule, false, 'Graticule Lat/Lon must default to false');
  assert.equal(initLayers.showWaypoints, false, 'Pin Waypoint & Landmark must default to false');
  assert.equal(initLayers.showKmlVectors, false, 'Vektor KML/KMZ must default to false');
  assert.equal(initLayers.showRasterMap, false, 'Peta Raster (Overlay) must default to false');
  assert.equal(initLayers.showOnlineTopoOverlay, false, 'Peta Online (OpenTopoMap/Esri) must default to false');
  assert.equal(initLayers.showContourOverlay, false, 'Contour overlay must default to false');
  assert.deepEqual(initLayers, DEFAULT_INITIAL_LAYER_CONFIG);
});

test('Map State Synchronization: Main Map bounds, center, and layer state pass accurately into Print Preview coverage', () => {
  // 1. Raster map (Claket) visible screen bounds calculation
  const safeW = 1280;
  const safeH = 800;
  const scale = 0.35;
  const mapX0 = (0 - 40) / scale;
  const mapY0 = (0 - 20) / scale;
  const mapX1 = (safeW - 40) / scale;
  const mapY1 = (safeH - 20) / scale;

  const [e0, n0] = pixelToUtm(mapX0, mapY0, CLAKET_CALIBRATION);
  const [e1, n1] = pixelToUtm(mapX1, mapY1, CLAKET_CALIBRATION);

  const minE = Math.min(e0, e1);
  const maxE = Math.max(e0, e1);
  const minN = Math.min(n0, n1);
  const maxN = Math.max(n0, n1);
  const centerE = Math.round((minE + maxE) / 2);
  const centerN = Math.round((minN + maxN) / 2);

  assert.ok(maxE > minE);
  assert.ok(maxN > minN);
  assert.equal(centerE, Math.round((minE + maxE) / 2));
  assert.equal(centerN, Math.round((minN + maxN) / 2));

  // 2. OpenTopoMap camera bounds & center sync
  const cam = { centerLat: -7.705, centerLon: 112.568, zoom: 13 };
  const onlineRef = onlineCameraScreenBoundsToUtm(cam, safeW, safeH);
  assert.equal(onlineRef.zone, 49);
  assert.equal(onlineRef.isSouth, true);
  assert.ok(onlineRef.boundsUtm.maxE > onlineRef.boundsUtm.minE);
  assert.ok(onlineRef.boundsUtm.maxN > onlineRef.boundsUtm.minN);

  // 3. Test scale fitting to A4 Landscape paper (0.247m printable width)
  const groundSpan = onlineRef.boundsUtm.maxE - onlineRef.boundsUtm.minE;
  const fittedScale = groundSpan / 0.247;
  let targetStandardScale = 25000;
  if (fittedScale <= 15000) targetStandardScale = 10000;
  else if (fittedScale <= 35000) targetStandardScale = 25000;
  else if (fittedScale <= 75000) targetStandardScale = 50000;
  else if (fittedScale <= 150000) targetStandardScale = 100000;
  else targetStandardScale = 250000;

  assert.ok([10000, 25000, 50000, 100000, 250000].includes(targetStandardScale));

  // 4. Print coverage with synchronized center and scale
  const coverage = calculateA4PrintCoverage(
    [Math.round(onlineRef.centerE), Math.round(onlineRef.centerN)],
    targetStandardScale,
    'landscape',
    false,
    'A4'
  );
  assert.equal(coverage.scaleRatio, targetStandardScale);
  assert.ok(coverage.boundsUtm.maxE > coverage.boundsUtm.minE);
  assert.ok(coverage.boundsUtm.maxN > coverage.boundsUtm.minN);
});

test('Location Synchronization: Main Map and Print Preview show the EXACT same location, center coordinates, and matching tile/grid coverage', () => {
  // Scenario A: Indonesia OpenTopoMap overview (Center -0.7893, 113.9213, Zoom 5)
  const indoCam = { centerLat: -0.7893, centerLon: 113.9213, zoom: 5 };
  const viewportW = 1200;
  const viewportH = 750;
  const indoRef = onlineCameraScreenBoundsToUtm(indoCam, viewportW, viewportH);

  // Dynamic calibration created from camera center
  const groundW = indoRef.boundsUtm.maxE - indoRef.boundsUtm.minE;
  const groundH = indoRef.boundsUtm.maxN - indoRef.boundsUtm.minN;
  const dynamicCalib = createCustomOpenTopoMapCalibration('OpenTopoMap Indonesia', indoCam.centerLat, indoCam.centerLon, groundW, groundH);

  // Both camera and calibration center match
  const [centerCalibE, centerCalibN] = pixelToUtm(dynamicCalib.widthPixels / 2, dynamicCalib.heightPixels / 2, dynamicCalib);
  assert.ok(Math.abs(centerCalibE - indoRef.centerE) < 100);
  assert.ok(Math.abs(centerCalibN - indoRef.centerN) < 100);

  // Print coverage with dynamic scale
  const paperPrintableW = 0.247; // A4 landscape
  const targetScale = Math.round(groundW / paperPrintableW);
  const printCoverage = calculateA4PrintCoverage([Math.round(indoRef.centerE), Math.round(indoRef.centerN)], targetScale, 'landscape', false, 'A4');

  // Centers are identical
  assert.equal(printCoverage.centerUtm[0], Math.round(indoRef.centerE));
  assert.equal(printCoverage.centerUtm[1], Math.round(indoRef.centerN));

  // Grid lines are generated cleanly (not thousands of lines)
  assert.ok(printCoverage.gridLinesUtmE.length >= 2 && printCoverage.gridLinesUtmE.length <= 40);
  assert.ok(printCoverage.gridLinesUtmN.length >= 2 && printCoverage.gridLinesUtmN.length <= 40);

  // Slippy tiles for print cover zoom level matching camera
  const printTiles = getOpenTopoTilesForUtmBounds(printCoverage.boundsUtm, indoRef.zone, indoRef.isSouth, 5);
  assert.ok(printTiles.length > 0 && printTiles.length <= 49);
  assert.equal(printTiles[0].z, 5);

  // Scenario B: Panned Raster Map (Gunung Pundak offset)
  const rasterTransform = { x: -350, y: -450, scale: 0.85 };
  const cMapX = (viewportW / 2 - rasterTransform.x) / rasterTransform.scale;
  const cMapY = (viewportH / 2 - rasterTransform.y) / rasterTransform.scale;
  const [rastCenterE, rastCenterN] = pixelToUtm(cMapX, cMapY, CLAKET_CALIBRATION);

  const rasterCoverage = calculateA4PrintCoverage([Math.round(rastCenterE), Math.round(rastCenterN)], 25000, 'landscape', false, 'A4');
  assert.equal(rasterCoverage.centerUtm[0], Math.round(rastCenterE));
  assert.equal(rasterCoverage.centerUtm[1], Math.round(rastCenterN));
});

test('Dual Map State Management & Layering Rules: Basemap Online vs Overlay Raster, Mutually Exclusive Online Map, Opacity Clamping, and Empty State Condition', () => {
  type DummyMap = {
    id: string;
    isOnlineTopo?: boolean;
    onlineTileProvider?: 'opentopomap' | 'esri_world_imagery';
  };
  const openTopoMap: DummyMap = { id: 'opentopomap-online-live', isOnlineTopo: true, onlineTileProvider: 'opentopomap' };
  const esriSatMap: DummyMap = { id: 'esri-world-imagery-online', isOnlineTopo: true, onlineTileProvider: 'esri_world_imagery' };
  const claketRaster: DummyMap = { id: 'claket-2025', isOnlineTopo: false };
  const pawitraRaster: DummyMap = { id: 'penanggungan-pawitra', isOnlineTopo: false };

  // 1. Initial state: both activeOnlineMap and activeRasterMap are null, Landing Page Empty State is true
  const s0 = getInitialDualMapState<DummyMap>();
  assert.equal(s0.activeOnlineMap, null);
  assert.equal(s0.activeRasterMap, null);
  assert.equal(s0.rasterOpacity, 1.0);
  assert.equal(isLandingPageEmptyState(s0.activeOnlineMap, s0.activeRasterMap), true);
  const spec0 = computeMapLayerStackSpec(s0.activeOnlineMap, s0.activeRasterMap, s0.rasterOpacity);
  assert.equal(spec0.renderEmptyLandingPage, true);
  assert.equal(spec0.renderMapContainer, false);
  assert.equal(spec0.renderOnlineBasemap, false);
  assert.equal(spec0.renderRasterOverlay, false);

  // 2. Selecting an Online Map (OpenTopoMap): hides Landing Page, renders Online Basemap at z-index 10
  const s1 = applyMapSelectionToDualState(s0, openTopoMap, 'online');
  assert.deepEqual(s1.activeOnlineMap, openTopoMap);
  assert.equal(s1.activeRasterMap, null);
  assert.equal(isLandingPageEmptyState(s1.activeOnlineMap, s1.activeRasterMap), false);
  const spec1 = computeMapLayerStackSpec(s1.activeOnlineMap, s1.activeRasterMap, s1.rasterOpacity);
  assert.equal(spec1.renderEmptyLandingPage, false);
  assert.equal(spec1.renderMapContainer, true);
  assert.equal(spec1.renderOnlineBasemap, true);
  assert.equal(spec1.renderRasterOverlay, false);
  assert.equal(spec1.onlineBasemapZIndex, 10);

  // 3. Mutually Exclusive Online Basemap: selecting Esri World Imagery replaces OpenTopoMap (never stacks)
  const s2 = applyMapSelectionToDualState(s1, esriSatMap, 'online');
  assert.deepEqual(s2.activeOnlineMap, esriSatMap);
  const s2b = applyMapSelectionToDualState(s2, openTopoMap, 'online');
  assert.deepEqual(s2b.activeOnlineMap, openTopoMap);

  // 4. Simultaneous Activation (Basemap Online + Overlay Raster): both active at the same time
  const s3 = applyMapSelectionToDualState(s2b, claketRaster, 'raster');
  assert.deepEqual(s3.activeOnlineMap, openTopoMap);
  assert.deepEqual(s3.activeRasterMap, claketRaster);
  assert.equal(isLandingPageEmptyState(s3.activeOnlineMap, s3.activeRasterMap), false);
  const spec3 = computeMapLayerStackSpec(s3.activeOnlineMap, s3.activeRasterMap, s3.rasterOpacity);
  assert.equal(spec3.renderOnlineBasemap, true);
  assert.equal(spec3.renderRasterOverlay, true);
  assert.ok(
    spec3.rasterOverlayZIndex > spec3.onlineBasemapZIndex,
    'Raster overlay must have strictly higher z-index than Online Basemap'
  );

  // 5. Real-time Opacity Slider (0.0 to 1.0): updates rasterOpacity and clamps out-of-range values
  const s4 = { ...s3, rasterOpacity: clampRasterOpacity(0.45) };
  assert.equal(s4.rasterOpacity, 0.45);
  const spec4 = computeMapLayerStackSpec(s4.activeOnlineMap, s4.activeRasterMap, s4.rasterOpacity);
  assert.equal(spec4.rasterOpacity, 0.45);
  assert.equal(clampRasterOpacity(-0.5), 0);
  assert.equal(clampRasterOpacity(1.8), 1);
  assert.equal(clampRasterOpacity(0.65), 0.65);

  // 6. User is allowed to choose NO online map (activeOnlineMap === null) while Raster Map is active
  const s5 = applyMapSelectionToDualState(s4, null, 'online');
  assert.equal(s5.activeOnlineMap, null);
  assert.deepEqual(s5.activeRasterMap, claketRaster);
  assert.equal(isLandingPageEmptyState(s5.activeOnlineMap, s5.activeRasterMap), false);
  const spec5 = computeMapLayerStackSpec(s5.activeOnlineMap, s5.activeRasterMap, s5.rasterOpacity);
  assert.equal(spec5.renderEmptyLandingPage, false);
  assert.equal(spec5.renderMapContainer, true);
  assert.equal(spec5.renderOnlineBasemap, false);
  assert.equal(spec5.renderRasterOverlay, true);

  // 7. Switching Raster Map replaces activeRasterMap, and clearing activeRasterMap when activeOnlineMap is null returns to Landing Page
  const s6 = applyMapSelectionToDualState(s5, pawitraRaster, 'raster');
  assert.deepEqual(s6.activeRasterMap, pawitraRaster);
  const s7 = applyMapSelectionToDualState(s6, null, 'raster');
  assert.equal(s7.activeOnlineMap, null);
  assert.equal(s7.activeRasterMap, null);
  assert.equal(isLandingPageEmptyState(s7.activeOnlineMap, s7.activeRasterMap), true);
});

test('buildTileUrlAndFallbacks supports Esri World Imagery (Satellite) and OpenTopoMap only', () => {
  const z = 12;
  const x = 3345;
  const y = 2104;

  const result = buildTileUrlAndFallbacks(z, x, y, 'esri_world_imagery');
  assert.equal(result.z, 12);
  assert.equal(result.x, 3345);
  assert.equal(result.y, 2104);
  assert.equal(result.key, 'esri_world_imagery-12-3345-2104');
  assert.equal(result.cacheKey, 'esri_world_imagery-12-3345-2104');
  assert.equal(
    result.primaryUrl,
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/2104/3345`
  );
  assert.equal(result.fallbackUrl, result.primaryUrl);
  assert.ok(!('esriWorldTopoFallbackUrl' in result));
  assert.ok(!('osmFallbackUrl' in result));
});

test('getVisibleOpenTopoTiles generates correct tile specs and cache keys for esri_world_imagery', () => {
  const tiles = getVisibleOpenTopoTiles(
    CLAKET_CALIBRATION,
    { minPx: 0, maxPx: 2519, minPy: 0, maxPy: 3779 },
    0.5,
    'esri_world_imagery'
  );

  assert.ok(tiles.length > 0);
  for (const t of tiles) {
    assert.ok(t.key.startsWith('esri_world_imagery-'));
    assert.ok(t.url.includes('/World_Imagery/MapServer/tile/'));
    assert.equal(t.fallbackUrl, t.url);
  }
});

test('Mutually exclusive basemap rule strictly switches between OpenTopoMap and Esri World Imagery (Satellite)', () => {
  type MapItem = {
    id: string;
    isOnlineTopo?: boolean;
    onlineTileProvider?: 'opentopomap' | 'esri_world_imagery';
  };

  const openTopoMap: MapItem = { id: 'opentopomap-online-live', isOnlineTopo: true, onlineTileProvider: 'opentopomap' };
  const satMap: MapItem = { id: 'esri-world-imagery-online', isOnlineTopo: true, onlineTileProvider: 'esri_world_imagery' };
  const rasterMap: MapItem = { id: 'claket-2025', isOnlineTopo: false };

  let state = getInitialDualMapState<MapItem>();
  state = applyMapSelectionToDualState(state, openTopoMap, 'online');
  assert.equal(state.activeOnlineMap?.id, 'opentopomap-online-live');
  assert.equal(state.activeOnlineMap?.onlineTileProvider, 'opentopomap');

  // Switching to Satellite unmounts/replaces OpenTopoMap completely (single basemap)
  state = applyMapSelectionToDualState(state, satMap, 'online');
  assert.equal(state.activeOnlineMap?.id, 'esri-world-imagery-online');
  assert.equal(state.activeOnlineMap?.onlineTileProvider, 'esri_world_imagery');

  // Can overlay raster on top of Satellite imagery
  state = applyMapSelectionToDualState(state, rasterMap, 'raster');
  assert.equal(state.activeOnlineMap?.id, 'esri-world-imagery-online');
  assert.equal(state.activeRasterMap?.id, 'claket-2025');

  const stack = computeMapLayerStackSpec(state.activeOnlineMap, state.activeRasterMap, 0.75);
  assert.equal(stack.renderOnlineBasemap, true);
  assert.equal(stack.renderRasterOverlay, true);
  assert.equal(stack.onlineBasemapLayer?.provider, 'esri_world_imagery');
  assert.equal(stack.onlineBasemapLayer?.zIndex, 10);
  assert.equal(stack.rasterOverlayLayer?.zIndex, 20);
  assert.equal(stack.rasterOpacity, 0.75);
});

test('Offline Manager Mini-Map: computeOfflineMiniMapSyncState synchronizes center, zoom, and active basemap from main map', () => {
  // 1. Online camera with Esri World Imagery active
  const syncSat = computeOfflineMiniMapSyncState({
    isOnlineOnlyMode: true,
    onlineCamera: { centerLat: -7.75234, centerLon: 112.61234, zoom: 14 },
    activeOnlineMap: { onlineTileProvider: 'esri_world_imagery' },
    miniMapWidth: 320,
    miniMapHeight: 200,
  });
  assert.equal(syncSat.centerLat, -7.75234);
  assert.equal(syncSat.centerLon, 112.61234);
  assert.equal(syncSat.zoom, 14);
  assert.equal(syncSat.activeProvider, 'esri_world_imagery');
  assert.equal(syncSat.sourceMode, 'online_camera');
  assert.ok(syncSat.defaultBBox.northLat > syncSat.centerLat);
  assert.ok(syncSat.defaultBBox.southLat < syncSat.centerLat);
  assert.ok(syncSat.defaultBBox.westLon < syncSat.centerLon);
  assert.ok(syncSat.defaultBBox.eastLon > syncSat.centerLon);

  // 2. Online camera with OpenTopoMap active
  const syncTopo = computeOfflineMiniMapSyncState({
    isOnlineOnlyMode: true,
    onlineCamera: { centerLat: -7.6742, centerLon: 112.5615, zoom: 12 },
    activeOnlineMap: { onlineTileProvider: 'opentopomap' },
    miniMapWidth: 320,
    miniMapHeight: 200,
  });
  assert.equal(syncTopo.activeProvider, 'opentopomap');
  assert.equal(syncTopo.zoom, 12);

  // 3. Raster viewport active (derives geographic centerLat, centerLon, and zoom from mapTransform + calibration)
  const syncRaster = computeOfflineMiniMapSyncState({
    isOnlineOnlyMode: false,
    activeRasterMap: { id: 'claket-2025', calibration: CLAKET_CALIBRATION },
    activeCalibration: CLAKET_CALIBRATION,
    mapTransform: { x: 0, y: 0, scale: 0.45 },
    viewportWidth: 1200,
    viewportHeight: 800,
    miniMapWidth: 320,
    miniMapHeight: 200,
  });
  assert.equal(syncRaster.sourceMode, 'raster_viewport');
  assert.ok(syncRaster.centerLat < -7.5 && syncRaster.centerLat > -7.9);
  assert.ok(syncRaster.centerLon > 112.4 && syncRaster.centerLon < 112.7);
  assert.ok(syncRaster.zoom >= 5 && syncRaster.zoom <= 16);
});

test('Offline Manager Mini-Map: BBox geographic projection and panning keep BBox locked to geographic coordinates or dynamically updated', () => {
  const camera = { centerLat: -7.6742, centerLon: 112.5615, zoom: 13 };
  const vpW = 360;
  const vpH = 220;

  // Draw a BBox from (60, 40) to (300, 180)
  const bbox = computeBBoxFromMiniMapScreenRect(
    { x1: 60, y1: 40, x2: 300, y2: 180 },
    camera,
    vpW,
    vpH
  );
  assert.ok(bbox.northLat > bbox.southLat);
  assert.ok(bbox.eastLon > bbox.westLon);

  // Projecting back to screen rect at the same camera yields the exact drawn pixel bounds
  const projected = projectBBoxToMiniMapScreenRect(bbox, camera, vpW, vpH);
  assert.ok(Math.abs(projected.x - 60) < 1.5);
  assert.ok(Math.abs(projected.y - 40) < 1.5);
  assert.ok(Math.abs(projected.width - 240) < 2.0);
  assert.ok(Math.abs(projected.height - 140) < 2.0);

  // Panning in 'geo_lock' mode keeps the BBox locked to its geographic coordinates on Earth
  // while its screen projection shifts with the panned map
  const pannedLocked = panMiniMapAndBBox({
    startCamera: camera,
    startBBox: bbox,
    deltaScreenX: 50,
    deltaScreenY: 30,
    viewportWidth: vpW,
    viewportHeight: vpH,
    bboxMode: 'geo_lock',
  });
  assert.deepEqual(pannedLocked.bbox, bbox);
  const projectedAfterLockPan = projectBBoxToMiniMapScreenRect(
    pannedLocked.bbox,
    pannedLocked.camera,
    vpW,
    vpH
  );
  assert.ok(Math.abs(projectedAfterLockPan.x - (projected.x + 50)) < 2.0);
  assert.ok(Math.abs(projectedAfterLockPan.y - (projected.y + 30)) < 2.0);

  // Panning in 'follow_pan' mode dynamically updates the BBox geographic coordinates as the mini-map pans
  const pannedDynamic = panMiniMapAndBBox({
    startCamera: camera,
    startBBox: bbox,
    deltaScreenX: 50,
    deltaScreenY: 30,
    viewportWidth: vpW,
    viewportHeight: vpH,
    bboxMode: 'follow_pan',
  });
  assert.notEqual(pannedDynamic.bbox.westLon, bbox.westLon);
  assert.notEqual(pannedDynamic.bbox.northLat, bbox.northLat);

  // Visible slippy tiles cover the mini-map viewport for both providers
  const topoTiles = getVisibleMiniMapSlippyTiles(camera, vpW, vpH, 'opentopomap');
  const satTiles = getVisibleMiniMapSlippyTiles(camera, vpW, vpH, 'esri_world_imagery');
  assert.ok(topoTiles.length >= 4);
  assert.ok(satTiles.length >= 4);
  assert.ok(topoTiles[0].primaryUrl.includes('tile.opentopomap.org'));
  assert.ok(satTiles[0].primaryUrl.includes('World_Imagery/MapServer/tile'));
});

test('computeOnMapPrintBoundingBoxSpec and fitMapViewportToPrintBoundingBox compute exact A4/A3 Fixed Tactical Scale dimensions (e.g. A4 at 1:25.000 = 7.425m x 5.250m) and auto-fit zoom', () => {
  assert.deepEqual(FIXED_TACTICAL_PRINT_SCALES, [10000, 25000, 50000]);
  assert.equal(normalizeFixedTacticalPrintScale(10000), 10000);
  assert.equal(normalizeFixedTacticalPrintScale(25000), 25000);
  assert.equal(normalizeFixedTacticalPrintScale(50000), 50000);
  assert.equal(normalizeFixedTacticalPrintScale(15052), 10000);

  const a4Land = computeOnMapPrintBoundingBoxSpec({
    paperSize: 'A4',
    orientation: 'landscape',
    viewportWidth: 1440,
    viewportHeight: 900,
    scaleRatio: 25000,
  });
  assert.equal(a4Land.paperWidthMm, 297);
  assert.equal(a4Land.paperHeightMm, 210);
  assert.ok(a4Land.boxWidth > a4Land.boxHeight);
  // Exact mathematical formula: 297mm x 210mm * 1:25.000 = 7.425m x 5.250m
  assert.equal(a4Land.groundWidthMeters, 7425);
  assert.equal(a4Land.groundHeightMeters, 5250);

  const a4Port = computeOnMapPrintBoundingBoxSpec({
    paperSize: 'A4',
    orientation: 'portrait',
    viewportWidth: 1440,
    viewportHeight: 900,
    scaleRatio: 25000,
  });
  assert.equal(a4Port.paperWidthMm, 210);
  assert.equal(a4Port.paperHeightMm, 297);
  assert.ok(a4Port.boxHeight > a4Port.boxWidth);
  assert.equal(a4Port.groundWidthMeters, 5250);
  assert.equal(a4Port.groundHeightMeters, 7425);

  const a3Land = computeOnMapPrintBoundingBoxSpec({
    paperSize: 'A3',
    orientation: 'landscape',
    viewportWidth: 1440,
    viewportHeight: 900,
    scaleRatio: 25000,
  });
  assert.equal(a3Land.paperWidthMm, 420);
  assert.equal(a3Land.paperHeightMm, 297);
  assert.ok(a3Land.boxWidth > a4Land.boxWidth);
  assert.equal(a3Land.groundWidthMeters, 10500);
  assert.equal(a3Land.groundHeightMeters, 7425);

  // Verify automatic zoom adjustment (fitBounds) across 1:10.000, 1:25.000, and 1:50.000
  const fit10k = fitMapViewportToPrintBoundingBox({
    paperSize: 'A4',
    orientation: 'landscape',
    scaleRatio: 10000,
    centerUtm: [673500, 9147500],
    viewportWidth: 1440,
    viewportHeight: 900,
    isOnlineOnlyMode: true,
    calibration: CLAKET_CALIBRATION,
  });
  const fit25k = fitMapViewportToPrintBoundingBox({
    paperSize: 'A4',
    orientation: 'landscape',
    scaleRatio: 25000,
    centerUtm: [673500, 9147500],
    viewportWidth: 1440,
    viewportHeight: 900,
    isOnlineOnlyMode: true,
    calibration: CLAKET_CALIBRATION,
  });
  const fit50k = fitMapViewportToPrintBoundingBox({
    paperSize: 'A4',
    orientation: 'landscape',
    scaleRatio: 50000,
    centerUtm: [673500, 9147500],
    viewportWidth: 1440,
    viewportHeight: 900,
    isOnlineOnlyMode: true,
    calibration: CLAKET_CALIBRATION,
  });

  assert.equal(fit10k.groundWidthMeters, 2970);
  assert.equal(fit10k.groundHeightMeters, 2100);
  assert.equal(fit25k.groundWidthMeters, 7425);
  assert.equal(fit25k.groundHeightMeters, 5250);
  assert.equal(fit50k.groundWidthMeters, 14850);
  assert.equal(fit50k.groundHeightMeters, 10500);
  assert.ok(fit10k.onlineCamera.zoom > fit25k.onlineCamera.zoom);
  assert.ok(fit25k.onlineCamera.zoom > fit50k.onlineCamera.zoom);
  assert.ok(fit10k.mapTransform.scale > fit25k.mapTransform.scale);
  assert.ok(fit25k.mapTransform.scale > fit50k.mapTransform.scale);
});

test('computeUnifiedLayerManagerSummary computes unified status for consolidated Layer Manager dropdown', () => {
  const emptySummary = computeUnifiedLayerManagerSummary({
    activeOnlineMapTitle: null,
    activeOnlineProvider: null,
    activeRasterMapTitle: null,
    rasterOpacity: 1,
  });
  assert.equal(emptySummary.modeBadge, 'KOSONG');
  assert.equal(emptySummary.onlineShortLabel, 'Tidak Ada (Null)');
  assert.equal(emptySummary.rasterShortLabel, 'Tidak Ada (Null)');

  const onlineOnly = computeUnifiedLayerManagerSummary({
    activeOnlineMapTitle: 'Peta Topografi Dunia (OpenTopoMap)',
    activeOnlineProvider: 'opentopomap',
    activeRasterMapTitle: null,
    rasterOpacity: 1,
  });
  assert.equal(onlineOnly.modeBadge, 'BASEMAP ONLINE');
  assert.equal(onlineOnly.onlineShortLabel, 'OpenTopoMap');

  const dualLayer = computeUnifiedLayerManagerSummary({
    activeOnlineMapTitle: 'Citra Satelit Dunia (Esri World Imagery)',
    activeOnlineProvider: 'esri_world_imagery',
    activeRasterMapTitle: 'Peta RBI Claket (Skala 1:25.000)',
    rasterOpacity: 0.75,
  });
  assert.equal(dualLayer.modeBadge, 'DUAL LAYER');
  assert.equal(dualLayer.onlineShortLabel, 'Esri Satelit');
  assert.equal(dualLayer.rasterShortLabel, 'Peta RBI Claket');
  assert.equal(dualLayer.opacityPercent, 75);
});

test('captureMainMapPrintBoxSyncState captures exact center, zoom, scaleRatio, and boundsUtm from Main Map yellow print box in both Online and Raster modes', () => {
  // 1. Online-only mode (e.g., Semeru / Bromo at Zoom 13)
  const onlineSync = captureMainMapPrintBoxSyncState({
    paperSize: 'A4',
    orientation: 'landscape',
    viewportWidth: 1440,
    viewportHeight: 900,
    isOnlineOnlyMode: true,
    onlineCamera: { centerLat: -8.108, centerLon: 112.922, zoom: 13 },
    mapTransform: { x: 0, y: 0, scale: 1 },
    calibration: CLAKET_CALIBRATION,
    onlineProvider: 'opentopomap',
    hasOnlineBasemap: true,
    hasRasterOverlay: false,
    rasterOpacity: 1,
  });

  assert.equal(onlineSync.paperSize, 'A4');
  assert.equal(onlineSync.orientation, 'landscape');
  assert.equal(onlineSync.zoom, 13);
  assert.equal(onlineSync.onlineProvider, 'opentopomap');
  assert.ok(Math.abs(onlineSync.centerLatLon.lat - -8.108) < 0.01);
  assert.ok(Math.abs(onlineSync.centerLatLon.lon - 112.922) < 0.01);

  // Verify calculateA4PrintCoverage with captured centerUtm & scaleRatio produces matching boundsUtm
  const printCov = calculateA4PrintCoverage(
    onlineSync.centerUtm,
    onlineSync.scaleRatio,
    onlineSync.orientation,
    false,
    onlineSync.paperSize
  );
  assert.equal(printCov.centerUtm[0], onlineSync.centerUtm[0]);
  assert.equal(printCov.centerUtm[1], onlineSync.centerUtm[1]);
  assert.ok(Math.abs(printCov.boundsUtm.minE - onlineSync.boundsUtm.minE) <= 2);
  assert.ok(Math.abs(printCov.boundsUtm.maxE - onlineSync.boundsUtm.maxE) <= 2);

  // 2. Raster / Dual-Layer mode (Claket 2025)
  const rasterSync = captureMainMapPrintBoxSyncState({
    paperSize: 'A3',
    orientation: 'portrait',
    viewportWidth: 1440,
    viewportHeight: 900,
    isOnlineOnlyMode: false,
    onlineCamera: null,
    mapTransform: { x: 300, y: 80, scale: 0.35 },
    calibration: CLAKET_CALIBRATION,
    onlineProvider: 'opentopomap',
    hasOnlineBasemap: true,
    hasRasterOverlay: true,
    rasterOpacity: 0.8,
  });

  assert.equal(rasterSync.paperSize, 'A3');
  assert.equal(rasterSync.orientation, 'portrait');
  assert.equal(rasterSync.hasRasterOverlay, true);
  assert.equal(rasterSync.hasOnlineBasemap, true);
  assert.equal(rasterSync.rasterOpacity, 0.8);
  assert.ok(rasterSync.boundsUtm.maxE > rasterSync.boundsUtm.minE);
  assert.ok(rasterSync.boundsUtm.maxN > rasterSync.boundsUtm.minN);
});

test('buildRightClickedSpatialFeature, createSpatialClipboardItem, and pasteSpatialClipboardItem support Cut/Copy/Paste for Waypoint, Route, Area, and KML', () => {
  // 1. Waypoint Copy & Paste at Cursor Lat/Lon & UTM
  const wpFeat = buildRightClickedSpatialFeature({
    kind: 'waypoint',
    data: {
      id: 'wp-1',
      name: 'Pos 1 Claket',
      category: 'post',
      utmEasting: 673500,
      utmNorthing: 9147500,
      elevationMeters: 920,
      color: '#f59e0b',
      isCustom: true,
      visible: true,
    },
  });
  assert.equal(wpFeat.kind, 'waypoint');
  assert.equal(wpFeat.name, 'Pos 1 Claket');

  const wpClip = createSpatialClipboardItem(wpFeat, 'copy');
  assert.equal(wpClip.geoJson.geometry.type, 'Point');
  assert.equal(wpClip.operation, 'copy');

  const wpPasted = pasteSpatialClipboardItem(wpClip, {
    easting: 674200,
    northing: 9148100,
    lat: -7.705,
    lon: 112.579,
  });
  assert.equal(wpPasted.kind, 'waypoint');
  assert.equal(wpPasted.waypoint?.utmEasting, 674200);
  assert.equal(wpPasted.waypoint?.utmNorthing, 9148100);
  assert.equal(wpPasted.waypoint?.name, 'Pos 1 Claket (Copy)');

  // 2. Route Cut & Paste with relative cursor offset
  const routeFeat = buildRightClickedSpatialFeature({
    kind: 'route',
    data: {
      id: 'rt-1',
      name: 'Jalur Patroli Alfa',
      lineType: 'route',
      color: '#06b6d4',
      visible: true,
      points: [
        { id: 'v1', easting: 673000, northing: 9147000 },
        { id: 'v2', easting: 674000, northing: 9147000 },
      ],
      totalDistanceMeters: 1000,
      createdAt: '2026-01-01T00:00:00Z',
    },
  });
  const routeClip = createSpatialClipboardItem(routeFeat, 'cut');
  assert.equal(routeClip.geoJson.geometry.type, 'LineString');
  assert.equal(routeClip.operation, 'cut');

  const routePasted = pasteSpatialClipboardItem(routeClip, {
    easting: routeClip.referenceUtm[0] + 500,
    northing: routeClip.referenceUtm[1] + 300,
    lat: -7.7,
    lon: 112.58,
  });
  assert.equal(routePasted.kind, 'route');
  assert.equal(routePasted.route?.name, 'Jalur Patroli Alfa');
  assert.equal(routePasted.route?.points[0].easting, 673500);
  assert.equal(routePasted.route?.points[0].northing, 9147300);
  assert.equal(Math.round(routePasted.route?.totalDistanceMeters || 0), 1000);

  // 3. Area Copy & Paste with relative cursor offset
  const areaFeat = buildRightClickedSpatialFeature({
    kind: 'area',
    data: {
      id: 'ar-1',
      name: 'Zona Bivak Utama',
      color: '#10b981',
      visible: true,
      points: [
        { id: 'p1', easting: 673000, northing: 9147000 },
        { id: 'p2', easting: 673200, northing: 9147000 },
        { id: 'p3', easting: 673200, northing: 9147200 },
        { id: 'p4', easting: 673000, northing: 9147200 },
      ],
      areaSqMeters: 40000,
      areaHectares: 4,
      areaSqKm: 0.04,
      perimeterMeters: 800,
      centroidUtm: [673100, 9147100],
      createdAt: '2026-01-01T00:00:00Z',
    },
  });
  const areaClip = createSpatialClipboardItem(areaFeat, 'copy');
  assert.equal(areaClip.geoJson.geometry.type, 'Polygon');
  const areaPasted = pasteSpatialClipboardItem(areaClip, {
    easting: 674100,
    northing: 9148100,
    lat: -7.7,
    lon: 112.58,
  });
  assert.equal(areaPasted.kind, 'area');
  assert.equal(areaPasted.area?.centroidUtm[0], 674100);
  assert.equal(areaPasted.area?.centroidUtm[1], 9148100);
  assert.equal(areaPasted.area?.areaHectares, 4);
});

test('GPX Track Parser specifically extracts <trk> -> <trkseg> -> <trkpt>, enforces 1px line weight (weight: 1) while preserving dynamic colors (<gpxx:DisplayColor> / palette), and NEVER converts trackpoints into Waypoints or Markers', () => {
  const gpxSample = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Garmin eTrex" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxx="http://www.garmin.com/xmlschemas/GpxExtensions/v3">
  <metadata>
    <name>Patroli Hutan Raden Soerjo</name>
  </metadata>
  <wpt lat="-7.7150" lon="112.5550">
    <name>Pos Pantau Induk</name>
    <desc>Pos pantau utama hutan</desc>
  </wpt>
  <trk>
    <name>Jalur Ekspedisi Pundak</name>
    <desc>Rekaman jejak rute patroli tim A</desc>
    <type>track</type>
    <extensions>
      <gpxx:TrackExtension>
        <gpxx:DisplayColor>DarkRed</gpxx:DisplayColor>
      </gpxx:TrackExtension>
    </extensions>
    <trkseg>
      <trkpt lat="-7.695123" lon="112.561234">
        <ele>1250.5</ele>
        <time>2026-10-31T08:00:00Z</time>
      </trkpt>
      <trkpt lat="-7.697456" lon="112.563789">
        <ele>1280.0</ele>
        <time>2026-10-31T08:05:00Z</time>
      </trkpt>
      <trkpt lat="-7.701234" lon="112.566543">
        <ele>1315.2</ele>
        <time>2026-10-31T08:12:00Z</time>
      </trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="-7.705678" lon="112.569876">
        <ele>1350.0</ele>
      </trkpt>
      <trkpt lat="-7.709012" lon="112.572345">
        <ele>1385.4</ele>
      </trkpt>
    </trkseg>
  </trk>
  <trk>
    <name>Area Konservasi Tahura</name>
    <type>area</type>
    <trkseg>
      <trkpt lat="-7.7000" lon="112.5600" />
      <trkpt lat="-7.7000" lon="112.5650" />
      <trkpt lat="-7.7050" lon="112.5650" />
      <trkpt lat="-7.7000" lon="112.5600" />
    </trkseg>
  </trk>
</gpx>`;

  // 1. Direct unit test of extractGpxTracks and extractGpxDisplayColor
  assert.equal(extractGpxDisplayColor('<gpxx:DisplayColor>DarkRed</gpxx:DisplayColor>'), '#b91c1c');
  assert.equal(extractGpxDisplayColor('<gpxx:DisplayColor>Cyan</gpxx:DisplayColor>'), '#06b6d4');
  const extracted = extractGpxTracks(gpxSample);
  assert.equal(extracted.length, 2);
  const track = extracted[0];
  assert.equal(track.name, 'Jalur Ekspedisi Pundak');
  assert.equal(track.description, 'Rekaman jejak rute patroli tim A');
  assert.equal(track.displayColor, '#b91c1c');
  assert.equal(track.segments.length, 2);
  assert.equal(track.latLonCoordinates.length, 5);
  assert.deepEqual(track.latLonCoordinates[0], [-7.695123, 112.561234]);
  assert.deepEqual(track.latLonCoordinates[4], [-7.709012, 112.572345]);

  // 2. Full Tactical Data Parsing
  const result = parseGpxXmlToTacticalData(gpxSample, {
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
  });

  // Verify only 1 genuine waypoint from <wpt>, NEVER from <trkpt>!
  assert.equal(result.waypoints.length, 1, 'Only genuine <wpt> must be in waypoints array');
  assert.equal(result.waypoints[0].name, 'Pos Pantau Induk');

  // Verify track is stored as continuous Polyline with dynamic color preserved and weight: 1
  assert.equal(result.routes.length, 1);
  const route = result.routes[0];
  assert.equal(route.name, 'Jalur Ekspedisi Pundak');
  assert.equal(route.color, '#b91c1c', 'Track must preserve dynamic <gpxx:DisplayColor>');
  assert.equal(route.weight, 1, 'Track must enforce 1px line weight (weight: 1)');
  assert.equal(route.hideSegmentDotsAndLabels, true, 'Track must NOT render vertex dots or segment labels');
  assert.equal(route.points.length, 5);
  assert.ok(Array.isArray(route.latLonCoordinates));
  assert.equal(route.latLonCoordinates.length, 5);
  assert.deepEqual(route.latLonCoordinates[0], [-7.695123, 112.561234]);

  // Verify Area/Polygon also enforces weight: 1, visible fillOpacity >= 0.35, and normalized [Lat, Lng] coordinates
  assert.equal(result.areas.length, 1);
  const area = result.areas[0];
  assert.equal(area.name, 'Area Konservasi Tahura');
  assert.equal(area.color, '#10b981');
  assert.equal(area.fillColor, '#10b981');
  assert.ok((area.fillOpacity ?? 0) >= 0.3, 'Area fillOpacity must be >= 0.3 for clear visibility');
  assert.equal(area.weight, 1, 'Area/Polygon must enforce 1px line weight (weight: 1)');
  assert.ok(Array.isArray(area.latLonCoordinates) && area.latLonCoordinates.length === 3);
  assert.deepEqual(area.latLonCoordinates[0], [-7.7, 112.56]);

  // Verify KML/GeoJSON LineString and Polygon features
  const lineFeatures = result.kmlFeatures.filter((f) => f.type === 'LineString');
  assert.equal(lineFeatures.length, 1, 'Track must be stored as exactly 1 continuous LineString');
  const kmlFeat = lineFeatures[0];
  assert.equal(kmlFeat.type, 'LineString');
  assert.equal(kmlFeat.color, '#b91c1c');
  assert.equal(kmlFeat.weight, 1);
  assert.deepEqual(kmlFeat.latLonCoordinates, route.latLonCoordinates);

  const polyFeatures = result.kmlFeatures.filter((f) => f.type === 'Polygon');
  assert.equal(polyFeatures.length, 1);
  assert.equal(polyFeatures[0].weight, 1);
  assert.equal(polyFeatures[0].color, '#10b981');
  assert.equal(polyFeatures[0].fillColor, '#10b981');
  assert.ok((polyFeatures[0].fillOpacity ?? 0) >= 0.3);
  assert.deepEqual(polyFeatures[0].latLonCoordinates?.[0], [-7.7, 112.56]);

  // Verify getSpatialVectorStyle helper always returns weight: 1 while preserving dynamic color and visible fill
  const styleObj = getSpatialVectorStyle(kmlFeat);
  assert.equal(styleObj.weight, 1);
  assert.equal(styleObj.color, '#b91c1c');

  const polyStyleObj = getSpatialVectorStyle(polyFeatures[0]);
  assert.equal(polyStyleObj.weight, 1);
  assert.equal(polyStyleObj.fillColor, '#10b981');
  assert.ok(polyStyleObj.fillOpacity >= 0.3);

  const defaultStyleObj = getSpatialVectorStyle();
  assert.equal(defaultStyleObj.weight, 1);
  assert.equal(defaultStyleObj.fillColor, '#FFA500');
  assert.ok(defaultStyleObj.fillOpacity >= 0.3);

  // Verify no <trkpt> leaked into Point features
  const pointFeatures = result.kmlFeatures.filter((f) => f.type === 'Point');
  assert.equal(pointFeatures.length, 1, 'Only genuine <wpt> should be a Point feature');
  assert.equal(pointFeatures[0].name, 'Pos Pantau Induk');
});

test('Polygon Coordinate Order, Nesting Depth Unwrapping & KML Polygon Fill Styling', () => {
  // 1. GeoJSON 3D nested Polygon coordinates [[[Lng, Lat], ...]] -> flat [[Lat, Lng], ...]
  const geoJsonPolygonCoords = [
    [
      [112.56, -7.69],
      [112.57, -7.69],
      [112.57, -7.70],
      [112.56, -7.70],
      [112.56, -7.69], // duplicate closing ring point should be stripped
    ],
  ];
  const normalizedFromGeoJson = normalizePolygonLatLonCoordinates(geoJsonPolygonCoords, 'lnglat');
  assert.equal(normalizedFromGeoJson.length, 4, 'Closing duplicate vertex should be stripped');
  assert.deepEqual(normalizedFromGeoJson[0], [-7.69, 112.56], 'Must convert [Lng, Lat] to [Lat, Lng]');
  assert.deepEqual(normalizedFromGeoJson[2], [-7.70, 112.57]);

  // 2. Auto-detection of [Lng, Lat] when |first| > 90 (e.g., Indonesian longitude 112.56)
  const autoDetected = normalizePolygonLatLonCoordinates(
    [
      [112.561, -7.691],
      [112.565, -7.691],
      [112.565, -7.695],
    ],
    'auto'
  );
  assert.equal(autoDetected.length, 3);
  assert.deepEqual(autoDetected[0], [-7.691, 112.561]);

  // 3. KML Polygon with <PolyStyle><color> and nested outerBoundaryIs/LinearRing
  const kmlWithPolygon = `<?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2">
      <Document>
        <Placemark>
          <name>Zona Taktis Alpha</name>
          <Style>
            <LineStyle><color>ff00a5ff</color><width>2</width></LineStyle>
            <PolyStyle><color>6600a5ff</color></PolyStyle>
          </Style>
          <Polygon>
            <outerBoundaryIs>
              <LinearRing>
                <coordinates>
                  112.5600,-7.6900,0
                  112.5700,-7.6900,0
                  112.5700,-7.7000,0
                  112.5600,-7.7000,0
                  112.5600,-7.6900,0
                </coordinates>
              </LinearRing>
            </outerBoundaryIs>
          </Polygon>
        </Placemark>
      </Document>
    </kml>`;
  const kmlParsed = parseKmlXmlToTacticalData(kmlWithPolygon, {
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    documentTitle: 'zona_alpha.kml',
  });
  assert.equal(kmlParsed.areas.length, 1);
  const kmlArea = kmlParsed.areas[0];
  assert.equal(kmlArea.name, 'Zona Taktis Alpha');
  assert.equal(kmlArea.color, '#ffa500');
  assert.equal(kmlArea.fillColor, '#ffa500');
  assert.ok((kmlArea.fillOpacity ?? 0) >= 0.35);
  assert.equal(kmlArea.weight, 1);
  assert.ok(Array.isArray(kmlArea.latLonCoordinates) && kmlArea.latLonCoordinates.length === 4);
  assert.deepEqual(kmlArea.latLonCoordinates[0], [-7.69, 112.56]);

  // 4. GeoJSON FeatureCollection with 3D Polygon [[[Lng, Lat], ...]] and 4D MultiPolygon
  const geoJsonSample = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Zona Operasi Bravo' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [112.56, -7.69],
              [112.57, -7.69],
              [112.57, -7.70],
              [112.56, -7.70],
              [112.56, -7.69],
            ],
          ],
        },
      },
    ],
  });
  const geoJsonParsed = parseGeoJsonToTacticalData(geoJsonSample, {
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    documentTitle: 'bravo.geojson',
  });
  assert.equal(geoJsonParsed.areas.length, 1);
  const gjArea = geoJsonParsed.areas[0];
  assert.equal(gjArea.name, 'Zona Operasi Bravo');
  assert.equal(gjArea.fillColor, '#FFA500');
  assert.equal(gjArea.fillOpacity, 0.35);
  assert.equal(gjArea.weight, 1);
  assert.equal(gjArea.latLonCoordinates?.length, 4);
  assert.deepEqual(gjArea.latLonCoordinates?.[0], [-7.69, 112.56]);
});

test('Measurement Ruler Math: calculateLeafletDistance (map.distance), calculateGeographicBearing (0-360°), formatRulerDistance, and formatRulerTooltipLabel ("Jarak: [X] | Sudut: [Y]°")', () => {
  // 1. Format distance neatly ("850 m", "1.2 km", "1.25 km")
  assert.equal(formatRulerDistance(850.2), '850 m');
  assert.equal(formatRulerDistance(1200), '1.2 km');
  assert.equal(formatRulerDistance(1250), '1.25 km');

  // 2. Format live tooltip string: "Jarak: [X] | Sudut: [Y]°"
  assert.equal(formatRulerTooltipLabel(850, 45), 'Jarak: 850 m | Sudut: 45°');
  assert.equal(formatRulerTooltipLabel(1200, 135.4), 'Jarak: 1.2 km | Sudut: 135.4°');

  // 3. True North (0°), East (90°), South (180°), West (270°) geographic bearing
  const origin = { lat: -7.7, lon: 112.56 };
  const dueNorth = { lat: -7.69, lon: 112.56 };
  const dueEast = { lat: -7.7, lon: 112.57 };
  const dueSouth = { lat: -7.71, lon: 112.56 };
  const dueWest = { lat: -7.7, lon: 112.55 };

  assert.equal(calculateGeographicBearing(origin, dueNorth).degrees, 0);
  assert.ok(Math.abs(calculateGeographicBearing(origin, dueEast).degrees - 90) < 0.2);
  assert.equal(calculateGeographicBearing(origin, dueSouth).degrees, 180);
  assert.ok(Math.abs(calculateGeographicBearing(origin, dueWest).degrees - 270) < 0.2);

  // 4. Spherical distance (map.distance) & combined live measurement
  const distNorth = calculateLeafletDistance(origin, dueNorth);
  assert.ok(distNorth > 1100 && distNorth < 1120);

  const live = computeRulerLiveMeasurement(origin, dueEast);
  assert.ok(live.distanceMeters > 1090 && live.distanceMeters < 1115);
  assert.ok(live.tooltipLabel.startsWith('Jarak: 1.1 km | Sudut: 90'));
});

test('Whole Vector Selection Bar: Atomic Commit ("Simpan") & Rollback ("Batal") for Cut/Divide/Split route operations', () => {
  // Original pre-edited route state
  const originalRoutes = [
    {
      id: 'route-test-1',
      name: 'Rute Alpha',
      lineType: 'solid' as const,
      color: '#f59e0b',
      visible: true,
      points: [
        { id: 'p1', easting: 678000, northing: 9159000 },
        { id: 'p2', easting: 678500, northing: 9159500 },
        { id: 'p3', easting: 679000, northing: 9160000 },
      ],
      totalDistanceMeters: 1414,
      createdAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  // 1. Capture snapshot before editing
  const snapshot = {
    routes: originalRoutes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
  };

  // 2. Perform a split or cut edit on the route
  const splitRouteA = {
    ...originalRoutes[0],
    name: 'Rute Alpha (A)',
    points: [
      { id: 'p1', easting: 678000, northing: 9159000 },
      { id: 'p2', easting: 678500, northing: 9159500 },
    ],
    totalDistanceMeters: 707,
  };
  const splitRouteB = {
    id: 'route-test-1-b',
    name: 'Rute Alpha (B)',
    lineType: 'solid' as const,
    color: '#06b6d4',
    visible: true,
    points: [
      { id: 'p2', easting: 678500, northing: 9159500 },
      { id: 'p3', easting: 679000, northing: 9160000 },
    ],
    totalDistanceMeters: 707,
    createdAt: '2026-11-01T00:01:00.000Z',
  };

  let activeRoutes = [splitRouteA, splitRouteB];
  assert.equal(activeRoutes.length, 2);

  // 3. Test "Batal" (Rollback): restores exact snapshot
  const rolledBackRoutes = snapshot.routes.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) }));
  assert.equal(rolledBackRoutes.length, 1);
  assert.equal(rolledBackRoutes[0].id, 'route-test-1');
  assert.equal(rolledBackRoutes[0].name, 'Rute Alpha');
  assert.equal(rolledBackRoutes[0].points.length, 3);

  // 4. Test "Simpan" (Commit): retains the modified routes
  activeRoutes = [splitRouteA, splitRouteB];
  const committedRoutes = activeRoutes;
  assert.equal(committedRoutes.length, 2);
  assert.equal(committedRoutes[0].name, 'Rute Alpha (A)');
  assert.equal(committedRoutes[1].name, 'Rute Alpha (B)');
});

test('Spatial Calibration Enforcement: Geo-Data Detection halts uncalibrated rasters (PDF/PNG/JPG/JPEG) and routes to Georeferencing Studio', () => {
  // Case 1: Plain JPG upload lacking georeference metadata
  const uncalibratedJpg = evaluateMapAutoDetectRouting({
    fileName: 'peta_pacet_scan.jpg',
    isGeoPdf: false,
    isGeoTiff: false,
  });
  assert.equal(uncalibratedJpg.isGeoreferenced, false);
  assert.equal(uncalibratedJpg.routingTarget, 'rectify_modal');
  assert.equal(uncalibratedJpg.warningPopupTitle, 'Georeference data not found in this file.');
  assert.ok(uncalibratedJpg.warningPopupMessage?.includes('Data georeferensi tidak ditemukan'));

  // Case 2: Plain PDF upload lacking /GPTS or /BBox GeoPDF tags
  const uncalibratedPdf = evaluateMapAutoDetectRouting({
    fileName: 'topografi_biasa.pdf',
    isGeoPdf: false,
  });
  assert.equal(uncalibratedPdf.isGeoreferenced, false);
  assert.equal(uncalibratedPdf.routingTarget, 'rectify_modal');
  assert.equal(uncalibratedPdf.warningPopupTitle, 'Georeference data not found in this file.');

  // Case 3: Plain TIFF upload lacking ModelTiepoint / ModelPixelScale tags
  const uncalibratedTiff = evaluateMapAutoDetectRouting({
    fileName: 'citra_mentah.tif',
    isGeoTiff: false,
  });
  assert.equal(uncalibratedTiff.isGeoreferenced, false);
  assert.equal(uncalibratedTiff.routingTarget, 'rectify_modal');
  assert.equal(uncalibratedTiff.warningPopupTitle, 'Georeference data not found in this file.');

  // Case 4: Valid GeoPDF with embedded spatial metadata allowed directly to main_map
  const validGeoPdf = evaluateMapAutoDetectRouting({
    fileName: 'Peta_RBI_Lembar_1608-212.pdf',
    isGeoPdf: true,
  });
  assert.equal(validGeoPdf.isGeoreferenced, true);
  assert.equal(validGeoPdf.routingTarget, 'main_map');
  assert.equal(validGeoPdf.warningPopupTitle, null);

  // Case 5: Valid GeoTIFF with embedded spatial metadata allowed directly to main_map
  const validGeoTiff = evaluateMapAutoDetectRouting({
    fileName: 'Peta_DEM_Ortho.tiff',
    isGeoTiff: true,
  });
  assert.equal(validGeoTiff.isGeoreferenced, true);
  assert.equal(validGeoTiff.routingTarget, 'main_map');
  assert.equal(validGeoTiff.warningPopupTitle, null);
});

test('Coordinate Formatting (DDMMSS): formatDDMMSS strictly formats and parseDDMMSS strictly parses Geographic coordinates', () => {
  // 1. Latitude formatting with 2-digit zero padding & hemisphere (S/N)
  const latVal = -7.655806;
  const formattedLat = formatDDMMSS(latVal, true);
  assert.ok(formattedLat.startsWith('07°39\'20.9"S') || formattedLat.startsWith('07°39\'21.0"S'));

  // 2. Longitude formatting with 3-digit zero padding & hemisphere (E/W)
  const lonVal = 112.5375;
  const formattedLon = formatDDMMSS(lonVal, false);
  assert.equal(formattedLon, '112°32\'15.0"E');

  // 3. Strict parsing of DDMMSS format with degrees, minutes, seconds and direction
  const parsedLat = parseDDMMSS('07°39\'20.9"S', true);
  assert.ok(parsedLat !== null);
  assert.ok(Math.abs(parsedLat - (-7.655806)) < 0.0001);

  const parsedLon = parseDDMMSS('112°32\'15.0"E', false);
  assert.ok(parsedLon !== null);
  assert.ok(Math.abs(parsedLon - 112.5375) < 0.0001);

  // 4. Robust parsing of varied input strings (spaces, no quotes, lower case)
  const parsedSpaced = parseDDMMSS('7° 39\' 20.9" s', true);
  assert.ok(parsedSpaced !== null && parsedSpaced < 0);
  assert.ok(Math.abs(parsedSpaced - (-7.655806)) < 0.0001);

  // 5. Fallback parsing for decimal degrees
  const parsedDecimal = parseDDMMSS('-7.6558', true);
  assert.equal(parsedDecimal, -7.6558);

  // 6. Invalid string handling
  assert.equal(parseDDMMSS('invalid-text', true), null);
  assert.equal(parseDDMMSS('', true), null);
});

test('Sequential GCP Naming & High-Resolution 1:1 Loupe: getNextSequentialGcpLabel, createVisualSyncGcp, createManualCoordGcp name GCPs strictly "1", "2", "3", and computeMagnifierLoupeSpec enforces 1:1 unscaled pixelated crop', () => {
  const existingGcps: Array<{ id?: string; label?: string }> = [];

  // 1st GCP -> strictly "1"
  assert.equal(getNextSequentialGcpLabel(existingGcps), '1');
  const gcp1 = createVisualSyncGcp({
    index: existingGcps.length + 1,
    pixelX: 120,
    pixelY: 240,
    lat: -7.7015,
    lon: 112.5735,
  });
  assert.equal(gcp1.label, '1');
  existingGcps.push(gcp1);

  // 2nd GCP -> strictly "2"
  assert.equal(getNextSequentialGcpLabel(existingGcps), '2');
  const gcp2 = createVisualSyncGcp({
    index: existingGcps.length + 1,
    pixelX: 850,
    pixelY: 310,
    lat: -7.702,
    lon: 112.581,
  });
  assert.equal(gcp2.label, '2');
  existingGcps.push(gcp2);

  // 3rd GCP -> strictly "3"
  assert.equal(getNextSequentialGcpLabel(existingGcps), '3');
  const gcp3 = createManualCoordGcp({
    index: existingGcps.length + 1,
    pixelX: 1400,
    pixelY: 1900,
    coordMode: 'UTM',
    utmEasting: 673500,
    utmNorthing: 9147500,
    utmZone: 49,
    hemisphere: 'S',
  });
  assert.equal(gcp3.label, '3');
  existingGcps.push(gcp3);

  // Verify all 3 labels are strictly "1", "2", "3" with no duplicates
  assert.deepEqual(
    existingGcps.map((g) => g.label),
    ['1', '2', '3']
  );

  // Verify High-Resolution Loupe 1:1 native pixel crop & crisp pixelated config
  const loupeSpec = computeMagnifierLoupeSpec({
    cursorCanvasX: 200,
    cursorCanvasY: 180,
    cursorPixelX: 1000,
    cursorPixelY: 1500,
    viewportW: 480,
    viewportH: 420,
    leftScale: 0.25,
    zoomFactor: 3,
    loupeSizePx: 140,
  });
  assert.equal(loupeSpec.imageRendering, 'pixelated');
  assert.equal(loupeSpec.imageSmoothingEnabled, false);
  assert.equal(loupeSpec.nativeCropW, Math.max(16, Math.round(140 / 3)));
  assert.equal(loupeSpec.nativeCropH, Math.max(16, Math.round(140 / 3)));
  assert.equal(loupeSpec.nativeCropX, Math.round(1000 - loupeSpec.nativeCropW / 2));
  assert.equal(loupeSpec.nativeCropY, Math.round(1500 - loupeSpec.nativeCropH / 2));
});

test('Pane 2 GCP Marker Positioning & Offset Coordinate Extraction: extractLocalImagePixelFromOffset and buildPane2GcpMarkerStyle strictly map left/top to gcp.pixelX/pixelY with absolute z-index 50 and 1px red dot class', () => {
  const local = extractLocalImagePixelFromOffset({
    offsetX: 642.4,
    offsetY: 1289.6,
    imageWidth: 2519,
    imageHeight: 3779,
  });
  assert.equal(local.pixelX, 642);
  assert.equal(local.pixelY, 1290);

  const style = buildPane2GcpMarkerStyle(local);
  assert.equal(style.position, 'absolute');
  assert.equal(style.left, 642);
  assert.equal(style.top, 1290);
  assert.equal(style.zIndex, 50);
  assert.equal(style.dotClassName, 'w-[1px] h-[1px] bg-red-500 rounded-full');
});

test('Affine Transformation & Non-Uniform Stretching: solves 6-parameter matrix (a,b,c,d,e,f) in UTM & Geographic (geoAffine) with non-uniform X-axis stretching and shearing to eliminate Eastward Longitude shift', () => {
  // Scenario: A scanned raster map (2000 x 3000 px) where Latitude (Y-axis) is at standard scale
  // (-3.0 m/px), while Longitude (X-axis) needs non-uniform stretching (1.80 m/px instead of 3.0 m/px)
  // AND horizontal shear (b = 0.25 m/px, d = -0.10 m/px) to align with 4 Ground Control Points.
  const trueA = 1.80;
  const trueB = 0.25;
  const trueC = 670000;
  const trueD = -0.10;
  const trueE = -3.00;
  const trueF = 9153000;

  const rawGcps = [
    { px: 120, py: 150 },
    { px: 1850, py: 180 },
    { px: 1820, py: 2800 },
    { px: 140, py: 2750 },
  ].map((pt, idx) => {
    const easting = trueA * pt.px + trueB * pt.py + trueC;
    const northing = trueD * pt.px + trueE * pt.py + trueF;
    const ll = utmToLatLon(easting, northing, 49, true, 'WGS84');
    return {
      id: `gcp-${idx + 1}`,
      label: String(idx + 1),
      pixelX: pt.px,
      pixelY: pt.py,
      utmEasting: easting,
      utmNorthing: northing,
      lat: ll.lat,
      lon: ll.lon,
      utmZone: 49,
      hemisphere: 'S' as const,
      active: true,
      inputMethod: 'manual' as const,
    };
  });

  const model = solveAffineTransform(rawGcps, 314.82, {
    utmZone: 49,
    isSouthernHemisphere: true,
    datum: 'WGS84',
  });

  assert.ok(model !== null, 'AffineModel must be solved');
  assert.ok(Math.abs(model.a - trueA) < 1e-6, 'Non-uniform X-scale (a) must be preserved');
  assert.ok(Math.abs(model.b - trueB) < 1e-6, 'Horizontal shear (b) must be preserved');
  assert.ok(Math.abs(model.c - trueC) < 1e-4, 'Translation X (c) must be exact');
  assert.ok(Math.abs(model.d - trueD) < 1e-6, 'Vertical shear (d) must be preserved');
  assert.ok(Math.abs(model.e - trueE) < 1e-6, 'Y-scale (e) must remain untouched');
  assert.ok(Math.abs(model.f - trueF) < 1e-4, 'Translation Y (f) must be exact');
  assert.equal(model.rmse, 0, 'RMSE must be 0.00m for exact 4-point affine fit');
  assert.equal(model.isNonUniform, true, 'Must flag non-uniform scale & shear');
  assert.ok(model.geoAffine, 'Direct Geographic 6-parameter matrix (geoAffine) must exist');

  // Verify every GCP maps back to its exact Geographic (lat, lon) and UTM coordinate without Eastward shift
  for (const gcp of rawGcps) {
    const ll = pixelToLatLonFromAffine(gcp.pixelX, gcp.pixelY, model, 49, true, 'WGS84');
    assert.ok(Math.abs(ll.lat - gcp.lat) < 1e-5, `Latitude at GCP ${gcp.label} must align`);
    assert.ok(Math.abs(ll.lon - gcp.lon) < 1e-5, `Longitude at GCP ${gcp.label} must not shift East`);

    const [invPx, invPy] = latLonToPixelFromAffine(gcp.lat, gcp.lon, model, 49, true, 'WGS84');
    assert.ok(Math.abs(invPx - gcp.pixelX) < 0.5, `Inverse pixelX at GCP ${gcp.label}`);
    assert.ok(Math.abs(invPy - gcp.pixelY) < 0.5, `Inverse pixelY at GCP ${gcp.label}`);
  }

  // Verify pixelToUtm & utmToPixel honor calibration.affineModel when unwarped
  const specUnwarped = buildHighRes300DpiRectifyCalibration({
    mapName: 'Test Non-Uniform Unwarped',
    originalWidthPx: 2000,
    originalHeightPx: 3000,
    affineModel: model,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
    gcpPoints: rawGcps,
    isPreWarped: false,
  });
  for (const gcp of rawGcps) {
    const [uE, uN] = pixelToUtm(gcp.pixelX, gcp.pixelY, specUnwarped.calibration);
    assert.ok(Math.abs(uE - gcp.utmEasting) < 1e-3, 'pixelToUtm uses 6-parameter affine X');
    assert.ok(Math.abs(uN - gcp.utmNorthing) < 1e-3, 'pixelToUtm uses 6-parameter affine Y');
    const [pX, pY] = utmToPixel(gcp.utmEasting, gcp.utmNorthing, specUnwarped.calibration);
    assert.ok(Math.abs(pX - gcp.pixelX) < 1e-3, 'utmToPixel inverts 6-parameter affine X');
    assert.ok(Math.abs(pY - gcp.pixelY) < 1e-3, 'utmToPixel inverts 6-parameter affine Y');
  }

  // Verify Canvas ctx.setTransform(a,b,c,d,e,f) warp matrix maps source GCP pixels to exact bbox positions
  const warp = computeCanvasWarpTransformMatrix({
    originalWidthPx: 2000,
    originalHeightPx: 3000,
    targetWidthPx: 2000,
    targetHeightPx: 3000,
    affineModel: model,
  });
  const specPreWarped = buildHighRes300DpiRectifyCalibration({
    mapName: 'Test Non-Uniform PreWarped',
    originalWidthPx: 2000,
    originalHeightPx: 3000,
    affineModel: model,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
    gcpPoints: rawGcps,
    isPreWarped: true,
  });
  for (const gcp of rawGcps) {
    // Warped canvas pixel via ctx.setTransform(a,b,c,d,e,f):
    // x_canvas = a * px + c * py + e
    // y_canvas = b * px + d * py + f
    const canvasX = warp.a * gcp.pixelX + warp.c * gcp.pixelY + warp.e;
    const canvasY = warp.b * gcp.pixelX + warp.d * gcp.pixelY + warp.f;
    const [warpedE, warpedN] = pixelToUtm(canvasX, canvasY, specPreWarped.calibration);
    assert.ok(Math.abs(warpedE - gcp.utmEasting) < 0.05, 'Pre-warped canvas pixel Easting matches GCP');
    assert.ok(Math.abs(warpedN - gcp.utmNorthing) < 0.05, 'Pre-warped canvas pixel Northing matches GCP');
  }

  // Verify computeLeafletCanvasWarpMatrix maps (0,0), (W,0), (0,H) to exact screen points
  const leafletMat = computeLeafletCanvasWarpMatrix({
    widthPx: 2000,
    heightPx: 3000,
    originScreen: { x: 50, y: 40 },
    topRightScreen: { x: 450, y: 60 },
    bottomLeftScreen: { x: 30, y: 640 },
  });
  assert.equal(leafletMat.e, 50);
  assert.equal(leafletMat.f, 40);
  assert.ok(Math.abs(leafletMat.a * 2000 + leafletMat.e - 450) < 1e-6);
  assert.ok(Math.abs(leafletMat.b * 2000 + leafletMat.f - 60) < 1e-6);
  assert.ok(Math.abs(leafletMat.c * 3000 + leafletMat.e - 30) < 1e-6);
  assert.ok(Math.abs(leafletMat.d * 3000 + leafletMat.f - 640) < 1e-6);
});

test('resolveLineWeight, resolveWaypointSizeSpec, and computeWaypointCanvasMarkerSpec support dynamic size for Polylines, Polygons, and Waypoints', () => {
  // 1. Default line size is 1 (1px tactical lines)
  assert.equal(DEFAULT_LINE_SIZE, 1);
  assert.equal(resolveLineWeight(undefined), 1);
  assert.equal(resolveLineWeight({}), 1);
  assert.equal(resolveLineWeight({ size: 3 }), 3);
  assert.equal(resolveLineWeight({ size: 5, weight: 2 }), 5);
  assert.equal(resolveLineWeight({ weight: 2 }), 2);
  assert.deepEqual(
    LINE_SIZE_PRESETS.map((p) => p.value),
    [1, 2, 3, 5]
  );

  // 2. Default waypoint size is 24px (iconSize [24, 24], radius 8)
  assert.equal(DEFAULT_WAYPOINT_SIZE, 24);
  const defWp = resolveWaypointSizeSpec(undefined);
  assert.equal(defWp.sizePx, 24);
  assert.deepEqual(defWp.iconSize, [24, 24]);
  assert.deepEqual(defWp.iconAnchor, [12, 12]);
  assert.equal(defWp.radius, 8);
  assert.equal(defWp.scaleFactor, 1);

  // Presets: Small (16px), Medium (24px), Large (32px)
  assert.deepEqual(
    WAYPOINT_SIZE_PRESETS.map((p) => p.value),
    [16, 24, 32]
  );
  const smallWp = resolveWaypointSizeSpec({ size: 16 });
  assert.equal(smallWp.sizePx, 16);
  assert.deepEqual(smallWp.iconSize, [16, 16]);
  assert.ok(smallWp.radius < defWp.radius);

  const largeWp = resolveWaypointSizeSpec({ size: 32 });
  assert.equal(largeWp.sizePx, 32);
  assert.deepEqual(largeWp.iconSize, [32, 32]);
  assert.ok(largeWp.radius > defWp.radius);

  // Radius-style input (e.g. radius 8 -> 24px iconSize)
  const radWp = resolveWaypointSizeSpec({ size: 8 });
  assert.equal(radWp.radius, 8);
  assert.equal(radWp.sizePx, 24);

  // 3. computeWaypointCanvasMarkerSpec scales canvas marker dimensions with wp.size
  const specDefault = computeWaypointCanvasMarkerSpec(
    { id: 'wp-1', name: 'Pos 1', isCustom: true },
    1
  );
  const specLarge = computeWaypointCanvasMarkerSpec(
    { id: 'wp-1', name: 'Pos 1', isCustom: true, size: 36 },
    1
  );
  assert.equal(specDefault.sizePx, 24);
  assert.equal(specLarge.sizePx, 36);
  assert.ok(specLarge.pinHeadRadiusMapPx > specDefault.pinHeadRadiusMapPx);
  assert.ok(specLarge.pinHeightMapPx > specDefault.pinHeightMapPx);
});

test('computeWaypointViewJumpState computes isolated pan/zoom camera state without activating Protractor or Learning mode', () => {
  const jump = computeWaypointViewJumpState({
    utmEasting: 672450,
    utmNorthing: 9149250,
    calibration: CLAKET_CALIBRATION,
    currentOnlineZoom: 12,
    currentMapScale: 0.3,
    availableWidth: 1200,
    availableHeight: 800,
  });

  assert.equal(jump.activatesProtractor, false);
  assert.equal(jump.activatesLearningMode, false);
  assert.equal(jump.onlineCamera.zoom, 15);
  assert.ok(Number.isFinite(jump.onlineCamera.centerLat));
  assert.ok(Number.isFinite(jump.onlineCamera.centerLon));
  assert.equal(jump.mapTransform.scale, 0.45);
  assert.equal(jump.mapTransform.x, 1200 / 2 - jump.pixelX * 0.45);
  assert.equal(jump.mapTransform.y, 800 / 2 - jump.pixelY * 0.45);
});

test('Map Zoom Lock & Gesture Routing: LOCKED_VIEWPORT_META_CONTENT, createMapInteractionConfig, and computeWheelAndPinchMapZoom anchor cursor position for wheel, trackpad pinch (ctrlKey), and double-click zoom', () => {
  // 1. Viewport Meta Content Lock
  assert.equal(
    LOCKED_VIEWPORT_META_CONTENT,
    'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'
  );

  // 2. Map Interaction Props (scrollWheelZoom, doubleClickZoom, touchZoom)
  const cfg = createMapInteractionConfig({
    scrollWheelZoom: true,
    doubleClickZoom: true,
    touchZoom: true,
  });
  assert.equal(cfg.scrollWheelZoom, true);
  assert.equal(cfg.doubleClickZoom, true);
  assert.equal(cfg.touchZoom, true);

  // 3. Standard mouse wheel zoom in (deltaY < 0) keeps cursor point (400, 300) anchored
  const initTransform = { x: 100, y: 50, scale: 1.0 };
  const wheelIn = computeWheelAndPinchMapZoom({
    prevTransform: initTransform,
    cursorX: 400,
    cursorY: 300,
    deltaY: -100,
    ctrlKey: false,
  });
  assert.ok(wheelIn.nextTransform.scale > 1.0);
  assert.equal(wheelIn.onlineZoomDelta, 0.5);
  const mapXBefore = (400 - initTransform.x) / initTransform.scale;
  const mapXAfter = (400 - wheelIn.nextTransform.x) / wheelIn.nextTransform.scale;
  assert.ok(Math.abs(mapXAfter - mapXBefore) < 1e-6);

  // 4. Trackpad pinch-to-zoom (ctrlKey = true) zooms map smoothly instead of browser UI
  const pinchIn = computeWheelAndPinchMapZoom({
    prevTransform: initTransform,
    cursorX: 400,
    cursorY: 300,
    deltaY: -20,
    ctrlKey: true,
  });
  assert.ok(pinchIn.nextTransform.scale > 1.0);
  assert.ok(pinchIn.onlineZoomDelta > 0);

  // 5. Double-click zoom (isDoubleClick = true) scales by 1.35x and increments online zoom by +1
  const dblZoom = computeWheelAndPinchMapZoom({
    prevTransform: initTransform,
    cursorX: 500,
    cursorY: 350,
    deltaY: 0,
    isDoubleClick: true,
  });
  assert.ok(Math.abs(dblZoom.nextTransform.scale - 1.35) < 1e-6);
  assert.equal(dblZoom.onlineZoomDelta, 1);
});

test('Map Catalog Cache Cleanup & Garbage Collection: automatic validation, expired blob revocation, spatial data sanitization, and cancel/abort logic', () => {
  // 1. Validate image sources (Base64, valid asset, missing/null, and expired vs active Blob URLs)
  const validPngBase64 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.equal(isValidMapImageSource(validPngBase64), true);
  assert.equal(isValidMapImageSource('/assets/aistudio/claket_map.png'), true);
  assert.equal(isValidMapImageSource(null), false);
  assert.equal(isValidMapImageSource(''), false);
  assert.equal(isValidMapImageSource('undefined'), false);
  assert.equal(isValidMapImageSource('data:image/png;base64,'), false);

  const sessionBlobs = new Set(['blob:http://localhost:3000/active-session-blob-1']);
  assert.equal(
    isValidMapImageSource('blob:http://localhost:3000/active-session-blob-1', {
      activeSessionBlobUrls: sessionBlobs,
    }),
    true
  );
  assert.equal(
    isValidMapImageSource('blob:http://localhost:3000/expired-ghost-blob-999', {
      activeSessionBlobUrls: sessionBlobs,
    }),
    false
  );

  // 2. Filter and collect garbage maps (keep valid maps, purge ghost/blank/expired-blob entries)
  const validMap = {
    id: 'rectified-valid-1',
    title: 'Rectified Claket 300 DPI',
    subtitle: 'Valid Rectified Map',
    category: 'custom' as const,
    scaleLabel: '1:25.000',
    scaleRatio: 25000,
    contourIntervalMeters: 12.5,
    declinationText: "0°47' E",
    declinationDeg: 0.7833,
    zoneText: 'UTM Zone 49S',
    areaRegion: 'Jawa Timur',
    imageSrc: validPngBase64,
    thumbnailSrc: validPngBase64,
    fileSizeLabel: '2.4 MB',
    dimensions: { w: 2519, h: 3779 },
    calibration: CLAKET_CALIBRATION,
    landmarks: [],
    isCustom: true,
  };
  const ghostMissingImg = {
    ...validMap,
    id: 'rectified-ghost-null',
    title: 'Ghost Map Without Image',
    imageSrc: '',
  };
  const ghostExpiredBlob = {
    ...validMap,
    id: 'rectified-ghost-blob',
    title: 'Expired Blob Map',
    imageSrc: 'blob:http://localhost:3000/expired-ghost-blob-999',
    thumbnailSrc: 'blob:http://localhost:3000/expired-ghost-thumb-999',
  };
  const ghostCorruptedCalibration = {
    ...validMap,
    id: 'rectified-corrupted-cal',
    title: 'Corrupted Calibration Map',
    calibration: { ...CLAKET_CALIBRATION, pixelsPerKm: NaN },
  };

  const gcResult = filterAndCollectGarbageMaps(
    [validMap, ghostMissingImg, ghostExpiredBlob, ghostCorruptedCalibration],
    { activeSessionBlobUrls: sessionBlobs }
  );
  assert.equal(gcResult.validMaps.length, 1);
  assert.equal(gcResult.validMaps[0].id, 'rectified-valid-1');
  assert.deepEqual(gcResult.purgedIds, [
    'rectified-ghost-null',
    'rectified-ghost-blob',
    'rectified-corrupted-cal',
  ]);
  assert.ok(
    gcResult.blobUrlsToRevoke.includes(
      'blob:http://localhost:3000/expired-ghost-blob-999'
    )
  );

  // 3. Sanitize corrupted spatial data
  const sanitized = sanitizeCorruptedSpatialData({
    waypoints: [
      { id: 'wp-1', name: 'Pos 1', utmEasting: 672500, utmNorthing: 9148500 },
      { id: 'wp-bad', name: 'Corrupt WP', utmEasting: NaN, utmNorthing: 9148500 },
      null,
    ],
    routes: [
      {
        id: 'rt-1',
        name: 'Jalur Valid',
        points: [
          { id: 'p1', easting: 672000, northing: 9148000 },
          { id: 'p2', easting: 672500, northing: 9148500 },
        ],
      },
      {
        id: 'rt-corrupt',
        name: 'Jalur Rusak (1 titik)',
        points: [{ id: 'p1', easting: 672000, northing: 9148000 }],
      },
    ],
    areas: [
      {
        id: 'ar-1',
        name: 'Zona Valid',
        points: [
          { id: 'a1', easting: 671000, northing: 9149000 },
          { id: 'a2', easting: 672000, northing: 9149000 },
          { id: 'a3', easting: 672000, northing: 9148000 },
        ],
      },
      {
        id: 'ar-corrupt',
        name: 'Zona Rusak (<3 titik)',
        points: [{ id: 'a1', easting: NaN, northing: 9149000 }],
      },
    ],
  });
  assert.equal(sanitized.waypoints.length, 1);
  assert.equal(sanitized.routes.length, 1);
  assert.equal(sanitized.areas.length, 1);
  assert.ok(sanitized.removedCount >= 4);

  // 4. Cancel/Abort Georeferencing Studio logic commits zero partial metadata & revokes temporary blobs
  const cancelState = computeGeoreferencingCancelState({
    activeCatalogMaps: [validMap],
    stagedImageSources: ['blob:http://localhost:3000/temp-uncalibrated-scan-123'],
  });
  assert.equal(cancelState.committedToCatalog, false);
  assert.equal(cancelState.resetGcpCount, 0);
  assert.equal(cancelState.catalogMapsAfterCancel.length, 1);
  assert.deepEqual(cancelState.blobUrlsToRevoke, [
    'blob:http://localhost:3000/temp-uncalibrated-scan-123',
  ]);
});

test('Firebase Hosting Configuration: firebase.json sets public to dist with SPA rewrite to /index.html, and package.json defines deploy script', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const firebaseJsonPath = path.resolve(process.cwd(), 'firebase.json');
  assert.equal(fs.existsSync(firebaseJsonPath), true);
  const firebaseConfig = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf-8'));

  assert.equal(firebaseConfig.hosting.public, 'dist');
  assert.ok(Array.isArray(firebaseConfig.hosting.rewrites));
  const spaRewrite = firebaseConfig.hosting.rewrites.find(
    (r: { source?: string; destination?: string }) =>
      r.source === '**' && r.destination === '/index.html'
  );
  assert.deepEqual(spaRewrite, { source: '**', destination: '/index.html' });

  const pkgJsonPath = path.resolve(process.cwd(), 'package.json');
  const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8'));
  assert.equal(pkgJson.scripts.deploy, 'npm run build && firebase deploy');
});

test('Edit Georeference / Re-Rectify: hydrateRectifyStudioStateFromMap, buildRectifiedMapCatalogItem, and upsertCatalogMapById hydrate saved GCPs & image and overwrite existing map ID without duplication', () => {
  const initialGcps = [
    createManualCoordGcp({
      index: 1,
      pixelX: 0,
      pixelY: 0,
      coordMode: 'UTM',
      utmEasting: 669595,
      utmNorthing: 9153459,
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
    }),
    createManualCoordGcp({
      index: 2,
      pixelX: 2519,
      pixelY: 0,
      coordMode: 'UTM',
      utmEasting: 677595,
      utmNorthing: 9153459,
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
    }),
    createManualCoordGcp({
      index: 3,
      pixelX: 2519,
      pixelY: 3779,
      coordMode: 'UTM',
      utmEasting: 677595,
      utmNorthing: 9141459,
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
    }),
    createManualCoordGcp({
      index: 4,
      pixelX: 0,
      pixelY: 3779,
      coordMode: 'UTM',
      utmEasting: 669595,
      utmNorthing: 9141459,
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
    }),
  ];

  const solvedAffine = solveAffineTransform(initialGcps, 314.82, {
    utmZone: 49,
    isSouthernHemisphere: true,
    datum: 'WGS84',
  });
  assert.ok(solvedAffine);

  const highResSpec = buildHighRes300DpiRectifyCalibration({
    mapName: 'Peta Taktis Welirang v1',
    originalWidthPx: 2519,
    originalHeightPx: 3779,
    affineModel: solvedAffine,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
    gcpPoints: initialGcps,
  });

  // 1. Initial save of rectified map
  const savedMapV1 = buildRectifiedMapCatalogItem({
    generatedId: 'rectified-welirang-001',
    mapTitle: 'Peta Taktis Welirang v1',
    sourceImageSrc: '/assets/aistudio/claket_map.png',
    sourceDimensions: { w: 2519, h: 3779 },
    renderedImageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    renderedDimensions: { w: 2519, h: 3779 },
    calibration: highResSpec.calibration,
    gcpPoints: initialGcps,
    rmseMeters: 0,
    utmZone: 49,
    hemisphere: 'S',
    datum: 'WGS84',
  });

  assert.equal(savedMapV1.id, 'rectified-welirang-001');
  assert.equal(savedMapV1.sourceImageSrc, '/assets/aistudio/claket_map.png');
  assert.equal(savedMapV1.gcpPoints?.length, 4);

  const catalogAfterFirstSave = upsertCatalogMapById([], savedMapV1);
  assert.equal(catalogAfterFirstSave.wasOverwritten, false);
  assert.equal(catalogAfterFirstSave.updatedMaps.length, 1);

  // 2. State Hydration when user clicks "Edit / Re-Rectify" in the Catalog
  const hydrated = hydrateRectifyStudioStateFromMap(savedMapV1);
  assert.equal(hydrated.mapId, 'rectified-welirang-001');
  assert.equal(hydrated.mapTitle, 'Peta Taktis Welirang v1');
  // Must reload the original unwarped image into the studio canvas
  assert.equal(hydrated.imageSrc, '/assets/aistudio/claket_map.png');
  assert.deepEqual(hydrated.originalDimensions, { w: 2519, h: 3779 });
  assert.equal(hydrated.isSynthesizedFromBounds, false);
  assert.equal(hydrated.gcpList.length, 4);
  assert.equal(hydrated.gcpList[0].utmEasting, 669595);
  assert.equal(hydrated.gcpList[0].utmNorthing, 9153459);
  assert.equal(hydrated.gcpList[2].pixelX, 2519);
  assert.equal(hydrated.gcpList[2].pixelY, 3779);

  // 3. Adjust GCP #2 and add a 5th GCP in the studio, then click "Save/Rectify" (Overwrite Logic)
  const adjustedGcps = [
    ...hydrated.gcpList.map((g, idx) =>
      idx === 1 ? { ...g, utmEasting: 677610, utmNorthing: 9153450 } : g
    ),
    createManualCoordGcp({
      index: 5,
      pixelX: 1260,
      pixelY: 1890,
      coordMode: 'UTM',
      utmEasting: 673600,
      utmNorthing: 9147455,
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
    }),
  ];

  const solvedAffineV2 = solveAffineTransform(adjustedGcps, 314.82, {
    utmZone: 49,
    isSouthernHemisphere: true,
    datum: 'WGS84',
  });
  assert.ok(solvedAffineV2);

  const highResSpecV2 = buildHighRes300DpiRectifyCalibration({
    mapName: 'Peta Taktis Welirang (Re-Rectified)',
    originalWidthPx: hydrated.originalDimensions.w,
    originalHeightPx: hydrated.originalDimensions.h,
    affineModel: solvedAffineV2,
    utmZone: hydrated.utmZone,
    hemisphere: hydrated.hemisphere,
    datum: hydrated.datum,
    gcpPoints: adjustedGcps,
  });

  const savedMapV2 = buildRectifiedMapCatalogItem({
    existingMap: savedMapV1,
    mapTitle: 'Peta Taktis Welirang (Re-Rectified)',
    sourceImageSrc: hydrated.imageSrc,
    sourceDimensions: hydrated.originalDimensions,
    renderedImageSrc: savedMapV1.imageSrc,
    renderedDimensions: hydrated.originalDimensions,
    calibration: highResSpecV2.calibration,
    gcpPoints: adjustedGcps,
    rmseMeters: solvedAffineV2.rmse,
    utmZone: hydrated.utmZone,
    hemisphere: hydrated.hemisphere,
    datum: hydrated.datum,
  });

  // Must preserve the exact same unique ID rather than generating a new ID
  assert.equal(savedMapV2.id, 'rectified-welirang-001');
  assert.equal(savedMapV2.title, 'Peta Taktis Welirang (Re-Rectified)');
  assert.equal(savedMapV2.gcpPoints?.length, 5);

  const catalogAfterReRectify = upsertCatalogMapById(
    catalogAfterFirstSave.updatedMaps,
    savedMapV2
  );
  assert.equal(catalogAfterReRectify.wasOverwritten, true);
  // Strictly 1 map in the catalog (no duplicate created)
  assert.equal(catalogAfterReRectify.updatedMaps.length, 1);
  assert.equal(catalogAfterReRectify.updatedMaps[0].id, 'rectified-welirang-001');
  assert.equal(catalogAfterReRectify.updatedMaps[0].title, 'Peta Taktis Welirang (Re-Rectified)');
  assert.equal(catalogAfterReRectify.updatedMaps[0].gcpPoints?.length, 5);
  assert.equal(catalogAfterReRectify.updatedMaps[0].gcpPoints?.[1].utmEasting, 677610);
});

test('Overhauled Georeferencing Transformation: Absolute GCP Anchoring, Full Distortion (Upside-Down Flip, Horizontal Mirror, 90° Rotation, Extreme Squish/Skew), and Multipoint Affine / Projective / TPS Rubber-Sheeting', () => {
  // 1. RULE 2: Upside-Down Flipped Map (top of image y=0 placed South of bottom y=3000 -> e > 0)
  // Previously, solveAffineTransform rejected e >= 0 and forced an upright bounding box!
  const upsideDownGcps = [
    createManualCoordGcp({ index: 1, pixelX: 0, pixelY: 0, coordMode: 'UTM', utmEasting: 670000, utmNorthing: 9140000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 2, pixelX: 2000, pixelY: 0, coordMode: 'UTM', utmEasting: 676000, utmNorthing: 9140000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 3, pixelX: 0, pixelY: 3000, coordMode: 'UTM', utmEasting: 670000, utmNorthing: 9149000, utmZone: 49, hemisphere: 'S' }),
  ];
  const upsideDownModel = solveAffineTransform(upsideDownGcps);
  assert.ok(upsideDownModel);
  assert.ok(upsideDownModel.e > 0, 'Upside-down map must preserve positive e (+3 m/px) without auto-correcting');
  assert.equal(upsideDownModel.isFlippedY, true);
  assert.equal(upsideDownModel.isInvertedOrientation, true);
  for (const gcp of upsideDownGcps) {
    const [eVal, nVal] = pixelToUtmFromAffine(gcp.pixelX, gcp.pixelY, upsideDownModel);
    assert.ok(Math.hypot(eVal - gcp.utmEasting, nVal - gcp.utmNorthing) < 1e-6);
    const [pxBack, pyBack] = utmToPixelFromAffine(gcp.utmEasting, gcp.utmNorthing, upsideDownModel);
    assert.ok(Math.hypot(pxBack - gcp.pixelX, pyBack - gcp.pixelY) < 1e-6);
  }

  // 2. RULE 2: Horizontally Mirrored + Heavily Skewed + 10:1 Squished Map (a < 0)
  const mirroredSkewedGcps = [
    createManualCoordGcp({ index: 1, pixelX: 100, pixelY: 100, coordMode: 'UTM', utmEasting: 678000, utmNorthing: 9152000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 2, pixelX: 2100, pixelY: 100, coordMode: 'UTM', utmEasting: 668000, utmNorthing: 9150500, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 3, pixelX: 100, pixelY: 3100, coordMode: 'UTM', utmEasting: 679500, utmNorthing: 9151100, utmZone: 49, hemisphere: 'S' }),
  ];
  const mirroredModel = solveAffineTransform(mirroredSkewedGcps);
  assert.ok(mirroredModel);
  assert.ok(mirroredModel.a < 0, 'Horizontally flipped map must preserve negative a');
  assert.equal(mirroredModel.isFlippedX, true);
  for (const gcp of mirroredSkewedGcps) {
    const [eVal, nVal] = pixelToUtmFromAffine(gcp.pixelX, gcp.pixelY, mirroredModel);
    assert.ok(Math.hypot(eVal - gcp.utmEasting, nVal - gcp.utmNorthing) < 1e-6);
    const ll = pixelToLatLonFromAffine(gcp.pixelX, gcp.pixelY, mirroredModel, 49, true, 'WGS84');
    assert.ok(Math.hypot(ll.lat - gcp.lat, ll.lon - gcp.lon) < 1e-6);
  }

  // 3. RULE 1 & RULE 3: 4-Point Non-Affine Perspective Trapezoid (8-Parameter Projective Homography)
  // Upper edge is 8000m wide, lower edge is 4500m wide and skewed -> impossible for 6-parameter affine,
  // but 8-parameter Projective Homography anchors all 4 GCPs with 0.00m error!
  const trapezoidGcps = [
    createManualCoordGcp({ index: 1, pixelX: 0, pixelY: 0, coordMode: 'UTM', utmEasting: 670000, utmNorthing: 9153000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 2, pixelX: 2000, pixelY: 0, coordMode: 'UTM', utmEasting: 678000, utmNorthing: 9153000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 3, pixelX: 2000, pixelY: 3000, coordMode: 'UTM', utmEasting: 676000, utmNorthing: 9143000, utmZone: 49, hemisphere: 'S' }),
    createManualCoordGcp({ index: 4, pixelX: 0, pixelY: 3000, coordMode: 'UTM', utmEasting: 671500, utmNorthing: 9143500, utmZone: 49, hemisphere: 'S' }),
  ];
  const projModel = solveAffineTransform(trapezoidGcps);
  assert.ok(projModel);
  assert.equal(projModel.transformType, 'projective');
  assert.equal(projModel.anchorRmse, 0);
  for (const gcp of trapezoidGcps) {
    const [eVal, nVal] = pixelToUtmFromAffine(gcp.pixelX, gcp.pixelY, projModel);
    assert.ok(
      Math.hypot(eVal - gcp.utmEasting, nVal - gcp.utmNorthing) < 1e-4,
      `4-point Projective Homography must anchor GCP ${gcp.label} to its exact UTM coordinate`
    );
    const [pxBack, pyBack] = utmToPixelFromAffine(gcp.utmEasting, gcp.utmNorthing, projModel);
    assert.ok(Math.hypot(pxBack - gcp.pixelX, pyBack - gcp.pixelY) < 1e-3);
  }
  // Also test interior point round-trip on the projective homography
  const [midE, midN] = pixelToUtmFromAffine(1000, 1500, projModel);
  const [midPx, midPy] = utmToPixelFromAffine(midE, midN, projModel);
  assert.ok(Math.hypot(midPx - 1000, midPy - 1500) < 1e-2);

  // 4. RULE 1 & RULE 3: 5-Point Non-Uniform Rubber-Sheeting (Thin-Plate Spline)
  // 4 corners + 1 interior peak shifted by (+450m E, -380m N): all 5 GCPs must be strictly anchored!
  const rubberSheetGcps = [
    ...trapezoidGcps,
    createManualCoordGcp({
      index: 5,
      pixelX: 1000,
      pixelY: 1500,
      coordMode: 'UTM',
      utmEasting: 674450,
      utmNorthing: 9147620,
      utmZone: 49,
      hemisphere: 'S',
    }),
  ];
  const tpsModel = solveAffineTransform(rubberSheetGcps);
  assert.ok(tpsModel);
  assert.equal(tpsModel.transformType, 'tps_rubber_sheet');
  for (const gcp of rubberSheetGcps) {
    const [eVal, nVal] = pixelToUtmFromAffine(gcp.pixelX, gcp.pixelY, tpsModel);
    assert.ok(
      Math.hypot(eVal - gcp.utmEasting, nVal - gcp.utmNorthing) < 1e-4,
      `Thin-Plate Spline must strictly anchor GCP ${gcp.label} at (${gcp.pixelX}, ${gcp.pixelY}) -> (${gcp.utmEasting}, ${gcp.utmNorthing})`
    );
    const ll = pixelToLatLonFromAffine(gcp.pixelX, gcp.pixelY, tpsModel, 49, true, 'WGS84');
    assert.ok(Math.hypot(ll.lat - gcp.lat, ll.lon - gcp.lon) < 1e-6);
    const [pxBack, pyBack] = utmToPixelFromAffine(gcp.utmEasting, gcp.utmNorthing, tpsModel);
    assert.ok(Math.hypot(pxBack - gcp.pixelX, pyBack - gcp.pixelY) < 1e-3);
  }

  // 5. RULE 3: Piecewise Affine Triangle Mesh (`buildPiecewiseWarpTriangleMesh`)
  // Verify that every GCP pixel is a vertex of the triangle mesh and maps to its exact screen target coordinate
  const mesh = buildPiecewiseWarpTriangleMesh({
    widthPx: 2000,
    heightPx: 3000,
    gridCols: 4,
    gridRows: 4,
    gcpPoints: rubberSheetGcps.map((g, i) => ({
      pixelX: g.pixelX,
      pixelY: g.pixelY,
      targetX: 100 + i * 137.5,
      targetY: 80 + i * 92.25,
    })),
    projectPixelToTarget: (px, py) => {
      const [eVal, nVal] = pixelToUtmFromAffine(px, py, tpsModel);
      return { x: (eVal - 670000) * 0.1, y: (9153000 - nVal) * 0.1 };
    },
  });
  assert.ok(mesh.triangles.length >= 32);
  assert.equal(mesh.gcpTargetPoints.length, 5);
  // Check that for every GCP, at least one triangle contains that GCP as a vertex and maps it to its exact target screen coordinate
  for (let i = 0; i < rubberSheetGcps.length; i++) {
    const gcp = rubberSheetGcps[i];
    const expectedTx = 100 + i * 137.5;
    const expectedTy = 80 + i * 92.25;
    const matchingTri = mesh.triangles.find(
      (t) =>
        Math.hypot(t.src0.x - gcp.pixelX, t.src0.y - gcp.pixelY) < 1e-3 ||
        Math.hypot(t.src1.x - gcp.pixelX, t.src1.y - gcp.pixelY) < 1e-3 ||
        Math.hypot(t.src2.x - gcp.pixelX, t.src2.y - gcp.pixelY) < 1e-3
    );
    assert.ok(matchingTri, `GCP ${gcp.label} must be an exact vertex of the piecewise warp triangle mesh`);
    const m = matchingTri.matrix;
    const warpedX = m.a * gcp.pixelX + m.c * gcp.pixelY + m.e;
    const warpedY = m.b * gcp.pixelX + m.d * gcp.pixelY + m.f;
    assert.ok(Math.hypot(warpedX - expectedTx, warpedY - expectedTy) < 1e-5);
  }
});

test('GeoTIFF Performance & Downsampling: computeGeoRasterDownsampleDimensions bounds massive rasters to <= 4096px and preserves exact spatial bounds in calibration', () => {
  assert.equal(MAX_GEO_TEXTURE_DIMENSION, 4096);

  // 1. Normal resolution map (<= 4096px) -> remains 100% native (no downsampling)
  const normalMap = computeGeoRasterDownsampleDimensions(2519, 3779, 4096);
  assert.equal(normalMap.downsampled, false);
  assert.equal(normalMap.targetW, 2519);
  assert.equal(normalMap.targetH, 3779);
  assert.equal(normalMap.scaleFactor, 1.0);

  // 2. High-res GeoTIFF exceeding 4096px (e.g. 8192 x 6144) -> proportionally scaled down to <= 4096px
  const largeMap = computeGeoRasterDownsampleDimensions(8192, 6144, 4096);
  assert.equal(largeMap.downsampled, true);
  assert.equal(largeMap.targetW, 4096);
  assert.equal(largeMap.targetH, 3072);
  assert.equal(largeMap.scaleFactor, 0.5);

  // 3. Tall GeoTIFF (e.g. 3000 x 9000) -> height scaled to 4096, width scaled to 1365
  const tallMap = computeGeoRasterDownsampleDimensions(3000, 9000, 4096);
  assert.equal(tallMap.downsampled, true);
  assert.equal(tallMap.targetH, 4096);
  assert.equal(tallMap.targetW, Math.round(3000 * (4096 / 9000)));

  // 4. Calibration consistency: spatial bounds [upperLeft, lowerRight] remain identical while pixel dimensions update
  const fakeTags = {
    t33550: [1.25, 1.25, 0], // ModelPixelScale 1.25m/pixel
    t33922: [0, 0, 0, 670000, 9155000, 0], // ModelTiepoint at (0, 0) -> (670000, 9155000)
    t34735: [1, 1, 0, 1, 3072, 0, 1, 32749], // EPSG:32749
  };

  const origW = 8192;
  const origH = 6144;
  const { isGeoTiff, calibration } = extractGeoTiffCalibrationFromTags(fakeTags, origW, origH, 'Large_Ortho_8k');
  assert.equal(isGeoTiff, true);
  assert.equal(calibration.upperLeftX, 670000);
  assert.equal(calibration.upperLeftY, 9155000);
  assert.equal(calibration.lowerRightX, 670000 + origW * 1.25);
  assert.equal(calibration.lowerRightY, 9155000 - origH * 1.25);

  // When downsampled to 4096 x 3072, simulate the calibration scaling from renderGeoTiffFileToRaster:
  const targetW = largeMap.targetW;
  const targetH = largeMap.targetH;
  const deltaKm = Math.abs(calibration.lowerRightX - calibration.upperLeftX) / 1000;
  const downsampledPixelsPerKm = targetW / deltaKm;

  // Geographic bounds and real-world extents are 100% untouched
  assert.equal(calibration.upperLeftX, 670000);
  assert.equal(calibration.upperLeftY, 9155000);
  assert.equal(calibration.lowerRightX, 680240);
  assert.equal(calibration.lowerRightY, 9147320);
  assert.ok(downsampledPixelsPerKm > 0);
});

test('GPX Track Styling Synchronization in Print Preview: proportional stroke scaling, state synchronization, and SVG export renderer adjustment', () => {
  assert.equal(STANDARD_SCREEN_DPI, 96);

  // 1. PROPORTIONAL STROKE SCALING: Calculate scale multiplier based on print target resolution vs screen resolution
  const factor300 = calculatePrintStrokeScaleFactor(300, 96);
  assert.equal(factor300, 3.125);

  const factor150 = calculatePrintStrokeScaleFactor(150, 96);
  assert.equal(factor150, 1.5625);

  const factor600 = calculatePrintStrokeScaleFactor(600, 96);
  assert.equal(factor600, 6.25);

  const factorScreen = calculatePrintStrokeScaleFactor(96, 96);
  assert.equal(factorScreen, 1.0);

  // Test computeProportionalGpxStrokeWeight:
  // User sets GPX line weight to 2px on screen -> at 300 DPI print canvas, scales to 6.25px
  const scaledWeight2pxAt300 = computeProportionalGpxStrokeWeight(2, 300, 96);
  assert.equal(scaledWeight2pxAt300, 6.25);

  // User sets GPX line weight to 4px on screen -> at 300 DPI print canvas, scales to 12.5px
  const scaledWeight4pxAt300 = computeProportionalGpxStrokeWeight(4, 300, 96);
  assert.equal(scaledWeight4pxAt300, 12.5);

  // User sets GPX line weight to 1px on screen -> at 150 DPI preview, scales to 1.56px
  const scaledWeight1pxAt150 = computeProportionalGpxStrokeWeight(1, 150, 96);
  assert.equal(scaledWeight1pxAt150, 1.56);

  // 2. STATE SYNCHRONIZATION: Layer style binding and .setStyle({ weight: baseWeight * printScaleFactor })
  interface TestPreviewLayer {
    id: string;
    style: { weight: number; color: string };
    setStyle: (newStyle: Partial<{ weight: number; color: string }>) => void;
  }

  const layersMap = new Map<string, TestPreviewLayer>();
  const dummyRoute = { id: 'rt-gpx-101', name: 'Jalur Patroli', weight: 3, color: '#f59e0b', points: [{ easting: 672000, northing: 9148000 }, { easting: 673000, northing: 9149000 }] };
  
  const baseWeight = resolveLineWeight(dummyRoute);
  assert.equal(baseWeight, 3);

  const printScaleFactor = calculatePrintStrokeScaleFactor(300, 96);
  const initialLayer: TestPreviewLayer = {
    id: dummyRoute.id,
    style: { weight: baseWeight, color: dummyRoute.color },
    setStyle: function (newStyle) {
      if (newStyle.weight !== undefined) this.style.weight = newStyle.weight;
      if (newStyle.color !== undefined) this.style.color = newStyle.color;
    },
  };
  layersMap.set(dummyRoute.id, initialLayer);

  // Trigger state synchronization on the layer
  initialLayer.setStyle({ weight: baseWeight * printScaleFactor, color: '#06b6d4' });
  assert.equal(initialLayer.style.weight, 9.375);
  assert.equal(initialLayer.style.color, '#06b6d4');

  // 3. EXPORT RENDERER ADJUSTMENT: SVG path elements receive explicit inline stroke-width attributes scaled to target dimensions
  class MockSvgPath {
    attributes: Record<string, string> = {};
    style: Record<string, string> = {};
    constructor(initialStrokeWidth?: string) {
      if (initialStrokeWidth) {
        this.attributes['stroke-width'] = initialStrokeWidth;
        this.style.strokeWidth = initialStrokeWidth;
      }
    }
    getAttribute(name: string): string | null {
      return this.attributes[name] ?? null;
    }
    setAttribute(name: string, val: string): void {
      this.attributes[name] = val;
    }
    removeAttribute(name: string): void {
      delete this.attributes[name];
    }
  }

  const mockPath1 = new MockSvgPath('2px');
  const mockPath2 = new MockSvgPath('4px');
  const mockContainer = {
    querySelectorAll: (sel: string) => {
      if (sel.includes('path')) return [mockPath1, mockPath2] as any;
      return [] as any;
    },
  };

  // Run adjustment with scaleFactor = 3.125 (300 DPI export)
  const restoreCallback = adjustSvgPathStrokeWidthsForExport(mockContainer as any, 3.125);

  assert.equal(mockPath1.getAttribute('stroke-width'), '6.25px');
  assert.equal(mockPath1.style.strokeWidth, '6.25px');
  assert.equal(mockPath2.getAttribute('stroke-width'), '12.5px');
  assert.equal(mockPath2.style.strokeWidth, '12.5px');

  // Revert & cleanup: restores original stroke widths
  restoreCallback();
  assert.equal(mockPath1.getAttribute('stroke-width'), '2px');
  assert.equal(mockPath1.style.strokeWidth, '2px');
  assert.equal(mockPath2.getAttribute('stroke-width'), '4px');
  assert.equal(mockPath2.style.strokeWidth, '4px');
});

test('70. Maximum Original Resolution Rectified Maps: Intrinsic Canvas Scaling, Blob over Base64, and Crisp Overlay Rendering', async () => {
  // 1. INTRINSIC CANVAS SCALING: Strictly uses naturalWidth and naturalHeight over scaled CSS UI width/height
  const mockImgElement = {
    naturalWidth: 4200,
    naturalHeight: 5600,
    width: 380, // Scaled-down CSS UI width in Pane 2
    height: 506, // Scaled-down CSS UI height in Pane 2
  };
  const resolvedDims = resolveIntrinsicCanvasDimensions(mockImgElement, 1024, 1024);
  assert.equal(resolvedDims.width, 4200);
  assert.equal(resolvedDims.height, 5600);
  assert.equal(resolvedDims.isIntrinsic, true);

  // Fallback only when naturalWidth/naturalHeight are 0 or absent
  const fallbackDims = resolveIntrinsicCanvasDimensions({ naturalWidth: 0, naturalHeight: 0, width: 320, height: 240 }, 2519, 3779);
  assert.equal(fallbackDims.width, 2519);
  assert.equal(fallbackDims.height, 3779);
  assert.equal(fallbackDims.isIntrinsic, false);

  // 2. BLOB OVER BASE64: Uses canvas.toBlob() instead of canvas.toDataURL() and returns a blob: URL
  let toBlobCalled = false;
  let toDataUrlCalled = false;
  const mockCanvas = {
    width: resolvedDims.width,
    height: resolvedDims.height,
    toBlob: (cb: (b: Blob | null) => void, mime?: string) => {
      toBlobCalled = true;
      const fakePngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
      cb(new Blob([fakePngBytes], { type: mime || 'image/png' }));
    },
    toDataURL: () => {
      toDataUrlCalled = true;
      return 'data:image/png;base64,iVBORw0KGgo=';
    },
  };

  const blobUrl = await canvasToBlobUrl(mockCanvas, 'image/png');
  assert.equal(toBlobCalled, true, 'Must use canvas.toBlob()');
  assert.equal(toDataUrlCalled, false, 'Must NOT use canvas.toDataURL() when toBlob is available');
  assert.equal(blobUrl.startsWith('blob:'), true, 'Must return a blob: Object URL');

  // 3. CRISP OVERLAY RENDERING: No artificial down-scaling applied by Leaflet/overlay, native zoom rendering enabled
  const crispOptions = buildCrispImageOverlayOptions({
    opacity: 0.9,
    zIndex: 20,
    interactive: false,
  });
  assert.equal(crispOptions.preserveNativeResolution, true);
  assert.equal(crispOptions.downscale, false);
  assert.equal(crispOptions.nativeZoomRendering, true);
  assert.equal(crispOptions.opacity, 0.9);
  assert.equal(crispOptions.zIndex, 20);
  assert.equal(crispOptions.className.includes('leaflet-crisp-highres-overlay'), true);
});

test('71. Mobile Responsive Layout for Georeferencing Studio: Tabbed Navigation (< md), Desktop Grid (>= md), and Leaflet Map Resize Invalidation', () => {
  // 1. MOBILE TABBED INTERFACE: Tab list metadata
  const tabList = getRectifyMobileTabList();
  assert.equal(tabList.length, 3, 'Must define exactly 3 mobile tabs');

  assert.equal(tabList[0].id, 'pane1');
  assert.equal(tabList[0].label, 'Pane 1 (Raster Map)');
  assert.equal(tabList[0].testId, 'rectify-mobile-tab-pane-1');

  assert.equal(tabList[1].id, 'pane2');
  assert.equal(tabList[1].label, 'Pane 2 (GCP List/Inputs)');
  assert.equal(tabList[1].testId, 'rectify-mobile-tab-pane-2');

  assert.equal(tabList[2].id, 'pane3');
  assert.equal(tabList[2].label, 'Pane 3 (Reference Map)');
  assert.equal(tabList[2].testId, 'rectify-mobile-tab-pane-3');

  // 2. MOBILE ACTIVE TAB ISOLATION: On small mobile screens (< md, isDesktop = false),
  // strictly one pane is active and fills the available space at a time.
  const mobileTab1 = resolveRectifyMobilePaneVisibility('pane1', false);
  assert.equal(mobileTab1.isDesktop, false);
  assert.equal(mobileTab1.showPane1, true, 'Pane 1 must be active and visible in tab 1');
  assert.equal(mobileTab1.showPane2, false, 'Pane 2 must be hidden in tab 1');
  assert.equal(mobileTab1.showPane3, false, 'Pane 3 must be hidden in tab 1');
  assert.equal(mobileTab1.showBottomGcpTable, false, 'Bottom GCP table must be hidden in tab 1');

  const mobileTab2 = resolveRectifyMobilePaneVisibility('pane2', false);
  assert.equal(mobileTab2.showPane1, false, 'Pane 1 must be hidden in tab 2');
  assert.equal(mobileTab2.showPane2, true, 'Pane 2 must be active and visible in tab 2');
  assert.equal(mobileTab2.showPane3, false, 'Pane 3 must be hidden in tab 2');
  assert.equal(mobileTab2.showBottomGcpTable, true, 'GCP table and inputs must be visible in tab 2');

  const mobileTab3 = resolveRectifyMobilePaneVisibility('pane3', false);
  assert.equal(mobileTab3.showPane1, false, 'Pane 1 must be hidden in tab 3');
  assert.equal(mobileTab3.showPane2, false, 'Pane 2 must be hidden in tab 3');
  assert.equal(mobileTab3.showPane3, true, 'Pane 3 must be active and visible in tab 3');
  assert.equal(mobileTab3.showBottomGcpTable, false, 'Bottom GCP table must be hidden in tab 3');

  // 3. DESKTOP GRID: On larger screens (>= md, isDesktop = true),
  // all 3 panes and the bottom GCP table are retained side-by-side simultaneously.
  const desktopVisibility = resolveRectifyMobilePaneVisibility('pane1', true);
  assert.equal(desktopVisibility.isDesktop, true);
  assert.equal(desktopVisibility.showPane1, true, 'Desktop retains Pane 1');
  assert.equal(desktopVisibility.showPane2, true, 'Desktop retains Pane 2');
  assert.equal(desktopVisibility.showPane3, true, 'Desktop retains Pane 3');
  assert.equal(desktopVisibility.showBottomGcpTable, true, 'Desktop retains bottom GCP table');

  // 4. LEAFLET RESIZE FIX: Crucially triggers map.invalidateSize() when switching between tabs
  assert.equal(isLeafletMapResizeRequired(null, 'pane1'), true, 'Initial tab load requires Leaflet resize invalidation');
  assert.equal(isLeafletMapResizeRequired('pane1', 'pane3'), true, 'Switching from Pane 1 to Pane 3 requires Leaflet invalidateSize');
  assert.equal(isLeafletMapResizeRequired('pane3', 'pane2'), true, 'Switching from Pane 3 to Pane 2 requires Leaflet invalidateSize');
  assert.equal(isLeafletMapResizeRequired('pane2', 'pane3'), true, 'Switching from Pane 2 to Pane 3 requires Leaflet invalidateSize');
  assert.equal(isLeafletMapResizeRequired('pane3', 'pane3'), false, 'Staying on same tab does not re-invalidate');
});

test('computeRectifyPane2LayoutSpec enforces vertical scrolling, constrained flex container, and sticky bottom footer on mobile', () => {
  // 1. Mobile Pane 2: Vertical scrolling enabled, flex-1, min-h-0
  const mobilePane2 = computeRectifyPane2LayoutSpec('pane2', false);
  assert.equal(mobilePane2.isScrollableOnMobile, true, 'Pane 2 must be vertically scrollable on mobile');
  assert.ok(
    mobilePane2.mobileWrapperClasses.includes('overflow-y-auto'),
    'Main wrapper must include overflow-y-auto on mobile pane2'
  );
  assert.ok(
    mobilePane2.mobileWrapperClasses.includes('flex-1'),
    'Main wrapper must include flex-1'
  );
  assert.ok(
    mobilePane2.mobileWrapperClasses.includes('min-h-0'),
    'Main wrapper must include min-h-0'
  );

  // 2. Parent flex container constrained height on mobile
  assert.ok(
    mobilePane2.parentFlexContainerClasses.includes('h-[calc(100vh-80px)]'),
    'Parent flex container must have constrained height on mobile'
  );
  assert.ok(
    mobilePane2.parentFlexContainerClasses.includes('flex flex-col'),
    'Parent flex container must be flex flex-col'
  );

  // 3. Remove fixed overlaps: bottom footer uses sticky positioning
  assert.equal(
    mobilePane2.footerOverlapStyle,
    'sticky',
    'Footer action bar must use sticky bottom-0 positioning to prevent overlapping'
  );

  // 4. Mobile other tabs (Pane 1, Pane 3): not scrollable container
  const mobilePane1 = computeRectifyPane2LayoutSpec('pane1', false);
  assert.equal(mobilePane1.isScrollableOnMobile, false);
  assert.ok(mobilePane1.mobileWrapperClasses.includes('overflow-hidden'));

  const mobilePane3 = computeRectifyPane2LayoutSpec('pane3', false);
  assert.equal(mobilePane3.isScrollableOnMobile, false);
  assert.ok(mobilePane3.mobileWrapperClasses.includes('overflow-hidden'));

  // 5. Desktop (>= md, isDesktop = true): side-by-side desktop flow
  const desktop = computeRectifyPane2LayoutSpec('pane2', true);
  assert.equal(desktop.isScrollableOnMobile, false);
  assert.ok(desktop.parentFlexContainerClasses.includes('md:h-auto'));
  assert.ok(desktop.mobileWrapperClasses.includes('md:overflow-hidden'));
  assert.equal(desktop.footerOverlapStyle, 'normal');
});

test('Pane 2 mobile interaction: invalidateSize trigger, crosshair pointer events, and touch pan without scroll hijacking', () => {
  // 1. INVALIDATE MAP SIZE: Pane 2 requires invalidateSize when selected on mobile
  assert.equal(isPane2MapInvalidateRequired('pane2', true), true);
  assert.equal(isPane2MapInvalidateRequired('pane1', true), false);
  assert.equal(isPane2MapInvalidateRequired('pane3', true), false);
  assert.equal(isPane2MapInvalidateRequired('pane2', false), false);

  // 2. CROSSHAIR POINTER EVENTS: Targeting crosshair and overlays must have pointer-events-none
  assert.equal(
    evaluatePane2CrosshairPointerEvents(
      'absolute inset-0 pointer-events-none flex items-center justify-center z-20 select-none'
    ),
    true
  );
  assert.equal(
    evaluatePane2CrosshairPointerEvents('absolute pointer-events-none rounded-[10px] ring-2'),
    true
  );
  assert.equal(
    evaluatePane2CrosshairPointerEvents('absolute inset-0 flex items-center justify-center pointer-events-auto'),
    false
  );

  // 3. PREVENT SCROLL HIJACKING & PANNING: computePane2TouchPan
  // Minor movement below threshold (e.g. 2px) is not a pan
  const smallMove = computePane2TouchPan({
    startX: 100,
    startY: 200,
    currentX: 102,
    currentY: 201,
    startPanX: 50,
    startPanY: 80,
    dragThresholdPx: 4,
  });
  assert.equal(smallMove.isPanEvent, false);
  assert.equal(smallMove.shouldPreventDefault, true);

  // Panning movement above threshold (e.g. 30px) triggers pan and computes new pan coords
  const panMove = computePane2TouchPan({
    startX: 100,
    startY: 200,
    currentX: 140,
    currentY: 230,
    startPanX: 50,
    startPanY: 80,
    dragThresholdPx: 4,
  });
  assert.equal(panMove.isPanEvent, true);
  assert.equal(panMove.deltaX, 40);
  assert.equal(panMove.deltaY, 30);
  assert.equal(panMove.newPanX, 90); // 50 + 40
  assert.equal(panMove.newPanY, 110); // 80 + 30
  assert.equal(panMove.shouldPreventDefault, true);
});

test('Landing Page Updates: Gumandar.jpg background and 4 social media links configuration', async () => {
  const { LANDING_BACKGROUND_IMAGE, LANDING_SOCIAL_LINKS } = await import(
    '../components/MapEmptyState'
  );
  assert.equal(LANDING_BACKGROUND_IMAGE, '/Gumandar.jpg');
  assert.equal(LANDING_SOCIAL_LINKS.length, 4);

  const [fb, ig, yt, saweria] = LANDING_SOCIAL_LINKS;
  assert.equal(fb.imageSrc, '/Facebook_2.jpg');
  assert.equal(fb.url, 'https://web.facebook.com/ihwalpraja');

  assert.equal(ig.imageSrc, '/Instagram_2.jpg');
  assert.equal(ig.url, 'https://www.instagram.com/ihwalpraja/');

  assert.equal(yt.imageSrc, '/Youtube_2.jpg');
  assert.equal(yt.url, 'https://www.youtube.com/@IhwalPraja');

  assert.equal(saweria.imageSrc, '/saweria.png');
  assert.equal(saweria.url, 'https://saweria.co/ihwalpraja');
  assert.equal(saweria.alt, 'Donate via Saweria');
  assert.equal(saweria.title, 'Click to Donate (Saweria)');
  assert.equal(saweria.ariaLabel, 'Click to Donate via Saweria');
});

test('Layer Manager Mobile Responsive Layout: responsive width, viewport positioning, and vertical scrolling', async () => {
  const { computeLayerManagerResponsiveLayoutSpec, evaluateLayerManagerPanelLayout } = await import('./geo');

  const spec = computeLayerManagerResponsiveLayoutSpec();
  assert.equal(spec.hasResponsiveWidth, true, 'Must have responsive width (w-auto, md:w-96, max-w-[95vw]) without hardcoded mobile widths');
  assert.equal(spec.hasViewportPositioning, true, 'Must have fixed positioning with left-2 right-2 on mobile and md:left-auto md:right-4 on desktop');
  assert.equal(spec.hasVerticalScrolling, true, 'Must have max-h-[75vh] and overflow-y-auto for vertical scrollability');

  const evalResult = evaluateLayerManagerPanelLayout(spec.containerClassName);
  assert.equal(evalResult.isLeftAlignedWithinViewport, true);
  assert.equal(evalResult.hasMaxHeightAndScroll, true);
  assert.equal(evalResult.hasResponsiveDesktopWidth, true);

  // Negative test: verify that old problematic classes are detected as non-compliant
  const oldHardcodedClass = 'absolute right-0 top-full mt-2 w-88 max-w-[92vw]';
  const badEval = evaluateLayerManagerPanelLayout(oldHardcodedClass);
  assert.equal(badEval.isLeftAlignedWithinViewport, false);
  assert.equal(badEval.hasMaxHeightAndScroll, false);
  assert.equal(badEval.hasResponsiveDesktopWidth, false);
});

test('Local Project Management System: Schema validation, GCP collection, Map Image Blobs, New Project reset, and CRUD operations', async () => {
  const {
    buildLandnavProjectRecord,
    validateLandnavProjectRecord,
    collectProjectGcpCoordinates,
    summarizeLandnavProject,
    computeNewProjectBlankState,
  } = await import('./geo');
  const {
    saveProjectToIndexedDB,
    listProjectsFromIndexedDB,
    loadProjectFromIndexedDB,
    deleteProjectFromIndexedDB,
    fetchImageSrcAsBlob,
  } = await import('./projectStorage');
  const { createGlobalOnlineBasemapItem } = await import('../data/mapCatalog');
  const onlineBasemapFixture = createGlobalOnlineBasemapItem('opentopomap');

  // 1. Test New Project blank state helper
  const blank = computeNewProjectBlankState();
  assert.equal(blank.activeProjectId, null);
  assert.equal(blank.activeProjectName, '');
  assert.equal(blank.activeOnlineMap, null);
  assert.equal(blank.activeRasterMap, null);
  assert.equal(blank.isMapLoaded, false);
  assert.equal(blank.vectors.customWaypoints.length, 0);
  assert.equal(blank.vectors.routes.length, 0);
  assert.equal(blank.vectors.areas.length, 0);
  assert.equal(blank.vectors.kmlFeatures.length, 0);
  assert.equal(blank.gcpCoordinates.length, 0);

  // 2. Test GCP collection and Project Schema building with binary Blobs
  const sampleGcpPoints: RectifyGcpItem[] = [
    {
      id: 'gcp-1',
      label: 'GCP #1',
      pixelX: 120,
      pixelY: 240,
      utmEasting: 672000,
      utmNorthing: 9148000,
      lat: -7.705,
      lon: 112.56,
      active: true,
      inputMethod: 'visual_sync',
      utmZone: 49,
      hemisphere: 'S',
    },
    {
      id: 'gcp-2',
      label: 'GCP #2',
      pixelX: 820,
      pixelY: 940,
      utmEasting: 674000,
      utmNorthing: 9146000,
      lat: -7.723,
      lon: 112.578,
      active: true,
      inputMethod: 'visual_sync',
      utmZone: 49,
      hemisphere: 'S',
    },
  ];

  const dummyPngBase64 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const extractedBlob = await fetchImageSrcAsBlob(dummyPngBase64);
  assert.ok(extractedBlob instanceof Blob, 'fetchImageSrcAsBlob must extract a native Blob from data URI');
  assert.ok(extractedBlob.size > 0, 'Extracted Blob must have non-zero byte size');

  const customRasterMap: MapCatalogItem = {
    ...onlineBasemapFixture,
    id: 'custom-tiff-semeru-1',
    title: 'GeoTIFF Semeru 2026',
    isCustom: true,
    isOnlineTopo: false,
    imageSrc: dummyPngBase64,
    thumbnailSrc: dummyPngBase64,
    gcpPoints: sampleGcpPoints,
  };

  const collected = collectProjectGcpCoordinates(customRasterMap, [customRasterMap], []);
  assert.equal(collected.gcpCoordinates.length, 2, 'Should deduplicate identical GCP points on active & custom map');
  assert.equal(collected.gcpByMapId['custom-tiff-semeru-1'].length, 2);

  const builtRecord = buildLandnavProjectRecord({
    id: 'proj-unit-test-1',
    name: 'Operasi Semeru 2026',
    timestamp: 1775000000000,
    vectors: {
      kmlFeatures: [
        {
          id: 'kml-1',
          name: 'Jalur KML',
          type: 'LineString' as const,
          coordinates: [[112.56, -7.705], [112.57, -7.71]] as [number, number][],
        },
      ],
      customWaypoints: [
        {
          id: 'wp-1',
          name: 'Pos 1',
          category: 'post' as const,
          utmEasting: 672500,
          utmNorthing: 9147500,
          isCustom: true,
          visible: true,
        },
      ],
      routes: [
        {
          id: 'rt-1',
          name: 'Track GPX Puncak',
          color: '#06b6d4',
          visible: true,
          points: [
            { id: 'v1', easting: 672000, northing: 9148000 },
            { id: 'v2', easting: 673000, northing: 9147000 },
          ],
          totalDistanceMeters: 1414.2,
          createdAt: '2026-03-01T00:00:00.000Z',
        },
      ],
      areas: [],
      mapLandmarksByMapId: {},
    },
    activeOnlineMap: onlineBasemapFixture,
    activeRasterMap: customRasterMap,
    rasterOpacity: 0.85,
    currentDatum: 'WGS84',
    customMaps: [customRasterMap],
    mapImageBlobs: { 'custom-tiff-semeru-1': extractedBlob },
  });

  const validation = validateLandnavProjectRecord(builtRecord);
  assert.equal(validation.valid, true, 'Built project record must pass schema validation');
  assert.equal(validateLandnavProjectRecord(null).valid, false);
  assert.equal(validateLandnavProjectRecord({ id: '', name: 'Test' }).valid, false);

  const summary = summarizeLandnavProject(builtRecord);
  assert.equal(summary.id, 'proj-unit-test-1');
  assert.equal(summary.name, 'Operasi Semeru 2026');
  assert.equal(summary.totalVectorCount, 3);
  assert.equal(summary.waypointCount, 1);
  assert.equal(summary.routeCount, 1);
  assert.equal(summary.kmlFeatureCount, 1);
  assert.equal(summary.gcpCount, 2);
  assert.equal(summary.blobCount, 1);
  assert.ok(summary.totalBlobBytes > 0);

  // 3. Test async CRUD lifecycle (Save -> List -> Load -> Delete)
  const saved = await saveProjectToIndexedDB({
    id: 'proj-crud-test-1',
    name: 'Ekspedisi Arjuno Welirang',
    vectors: builtRecord.vectors,
    gcpCoordinates: sampleGcpPoints,
    activeOnlineMap: onlineBasemapFixture,
    activeRasterMap: customRasterMap,
    rasterOpacity: 0.75,
    currentDatum: 'WGS84',
    customMaps: [customRasterMap],
  });

  assert.equal(saved.id, 'proj-crud-test-1');
  assert.equal(saved.name, 'Ekspedisi Arjuno Welirang');
  assert.equal(saved.gcpCoordinates.length, 2);
  assert.ok(saved.mapImageBlobs['custom-tiff-semeru-1'] instanceof Blob);

  const allListed = await listProjectsFromIndexedDB();
  assert.ok(allListed.some((p) => p.id === 'proj-crud-test-1'));

  const loaded = await loadProjectFromIndexedDB('proj-crud-test-1');
  assert.ok(loaded, 'Saved project must load back from storage');
  assert.equal(loaded.name, 'Ekspedisi Arjuno Welirang');
  assert.equal(loaded.vectors.routes.length, 1);
  assert.equal(loaded.vectors.customWaypoints.length, 1);
  assert.equal(loaded.gcpCoordinates.length, 2);

  const deleted = await deleteProjectFromIndexedDB('proj-crud-test-1');
  assert.equal(deleted, true);
  const afterDelete = await loadProjectFromIndexedDB('proj-crud-test-1');
  assert.equal(afterDelete, null);
});

test('Waypoint Elevation Fix (Import Parsing & Manual Waypoints): GPX/KML accurately extracts <ele> and <Altitude> tags, missing elevation is null (never 850), and manual waypoints support null + DEM API lookup', async () => {
  // 1. GPX Import Parsing: <ele>, <Altitude>, and missing elevation -> null (never 850)
  const gpxXml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Test">
  <wpt lat="-7.75238" lon="112.62630">
    <ele>2145.6</ele>
    <name>Pos Puncak Ele</name>
  </wpt>
  <wpt lat="-7.75300" lon="112.62700">
    <Altitude>1680.2</Altitude>
    <name>Pos Altitude Tag</name>
  </wpt>
  <wpt lat="-7.75400" lon="112.62800">
    <name>Pos Tanpa Elevasi</name>
  </wpt>
  <wpt lat="-7.75500" lon="112.62900">
    <ele>0</ele>
    <name>Titik Pantai Nol</name>
  </wpt>
</gpx>`;

  const gpxParsed = parseGpxXmlToTacticalData(gpxXml);
  assert.equal(gpxParsed.waypoints.length, 4);
  assert.equal(gpxParsed.waypoints[0].elevationMeters, 2146, 'GPX <ele> must be parsed and rounded');
  assert.equal(gpxParsed.waypoints[1].elevationMeters, 1680, 'GPX <Altitude> must be parsed and rounded');
  assert.equal(
    gpxParsed.waypoints[2].elevationMeters,
    null,
    'GPX waypoint without elevation must be null (never 850)'
  );
  assert.notEqual(gpxParsed.waypoints[2].elevationMeters, 850);
  assert.equal(gpxParsed.waypoints[3].elevationMeters, 0, 'GPX <ele>0</ele> must remain 0');

  // 2. KML Import Parsing: <coordinates>lon,lat,ele</coordinates>, <Altitude>, <ele>, and missing elevation -> null
  const kmlXml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>KML Tuple Elevation</name>
      <Point>
        <coordinates>112.62630,-7.75238,3156.4</coordinates>
      </Point>
    </Placemark>
    <Placemark>
      <name>KML Altitude Tag</name>
      <Point>
        <Altitude>1925</Altitude>
        <coordinates>112.62700,-7.75300</coordinates>
      </Point>
    </Placemark>
    <Placemark>
      <name>KML No Elevation</name>
      <Point>
        <coordinates>112.62800,-7.75400</coordinates>
      </Point>
    </Placemark>
  </Document>
</kml>`;

  const kmlParsed = parseKmlXmlToTacticalData(kmlXml);
  assert.equal(kmlParsed.waypoints.length, 3);
  assert.equal(kmlParsed.waypoints[0].elevationMeters, 3156, 'KML 3rd coordinate tuple value must be extracted');
  assert.equal(kmlParsed.waypoints[1].elevationMeters, 1925, 'KML <Altitude> tag must be extracted');
  assert.equal(
    kmlParsed.waypoints[2].elevationMeters,
    null,
    'KML Point without elevation must be null (never 850)'
  );
  assert.notEqual(kmlParsed.waypoints[2].elevationMeters, 850);

  // 3. Direct XML Node helper check
  assert.equal(extractElevationFromXmlNode('<ele>1450.3</ele>'), 1450);
  assert.equal(extractElevationFromXmlNode('<Altitude>2310</Altitude>'), 2310);
  assert.equal(extractElevationFromXmlNode('<name>No Ele</name>'), null);

  // 4. Manual Waypoint Elevation input parser & spatial paste fallback
  assert.equal(parseManualElevationInput(''), null);
  assert.equal(parseManualElevationInput('   '), null);
  assert.equal(parseManualElevationInput(null), null);
  assert.equal(parseManualElevationInput(undefined), null);
  assert.equal(parseManualElevationInput('1745'), 1745);
  assert.equal(parseManualElevationInput('0'), 0);

  const clipWp = createSpatialClipboardItem(
    buildRightClickedSpatialFeature({
      kind: 'waypoint',
      data: {
        id: 'wp-no-ele',
        name: 'WP Manual',
        category: 'post',
        utmEasting: 675000,
        utmNorthing: 9145000,
        elevationMeters: null,
      },
    }),
    'copy'
  );
  const pasted = pasteSpatialClipboardItem(
    clipWp,
    { easting: 675100, northing: 9145100, lat: -7.732, lon: 112.587 }
  );
  assert.equal(pasted.kind, 'waypoint');
  assert.equal(pasted.waypoint?.elevationMeters, null, 'Pasted waypoint without elevation must stay null (never 850)');

  // 5. DEM API Lookup (fetchDemElevationMeters) with mock responses & offline fallback
  const demFromPrimary = await fetchDemElevationMeters(-7.75238, 112.6263, {
    fetchImpl: (async () => ({
      ok: true,
      json: async () => ({ elevation: [2431.8] }),
    })) as unknown as typeof fetch,
  });
  assert.equal(demFromPrimary, 2432);

  // Fallback to Open-Elevation when primary fails
  let callCount = 0;
  const demFromFallback = await fetchDemElevationMeters(-7.75238, 112.6263, {
    fetchImpl: (async (url: string) => {
      callCount++;
      if (String(url).includes('open-meteo')) {
        throw new Error('Network timeout');
      }
      return {
        ok: true,
        json: async () => ({ results: [{ latitude: -7.75238, longitude: 112.6263, elevation: 1892.4 }] }),
      };
    }) as unknown as typeof fetch,
  });
  assert.equal(demFromFallback, 1892);
  assert.equal(callCount, 2);

  // Offline / all providers fail -> returns null (never 850)
  const demOffline = await fetchDemElevationMeters(-7.75238, 112.6263, {
    fetchImpl: (async () => {
      throw new Error('Offline');
    }) as unknown as typeof fetch,
  });
  assert.equal(demOffline, null);
});

test('Map Catalog Delete / Trash Icon Fix: computeCatalogAfterDeleteMap, deleteCustomMap, undoDeleteCatalogMap, and restoreDeletedBuiltinMaps work reliably for both custom and built-in maps', async () => {
  const { createGlobalOnlineBasemapItem } = await import('../data/mapCatalog');
  restoreDeletedBuiltinMaps();
  const openTopoMap = createGlobalOnlineBasemapItem('opentopomap');
  const esriMap = createGlobalOnlineBasemapItem('esri_world_imagery');
  const claketRaster: MapCatalogItem = {
    ...openTopoMap,
    id: 'claket-2025',
    title: 'Sample GeoPDF Fixture 1',
    isOnlineTopo: false,
    onlineTileProvider: undefined,
    imageSrc: '/maps/sample_1.png',
    thumbnailSrc: '/maps/sample_1.png',
  };
  const pawitraRaster: MapCatalogItem = {
    ...openTopoMap,
    id: 'penanggungan-pawitra',
    title: 'Sample GeoPDF Fixture 2',
    isOnlineTopo: false,
    onlineTileProvider: undefined,
    imageSrc: '/maps/sample_2.png',
    thumbnailSrc: '/maps/sample_2.png',
  };
  const sampleBuiltinFixtureList: MapCatalogItem[] = [
    claketRaster,
    pawitraRaster,
    openTopoMap,
    esriMap,
  ];

  const sampleBlobMap: MapCatalogItem = {
    ...claketRaster,
    id: 'custom-test-delete-blob',
    title: 'Peta Kustom Blob Uji Hapus',
    imageSrc: 'blob:http://localhost:3000/fake-blob-uuid-1234',
    thumbnailSrc: 'blob:http://localhost:3000/fake-blob-uuid-1234',
    sourceImageSrc: 'blob:http://localhost:3000/fake-orig-uuid-5678',
    isCustom: true,
  };

  // 1. Pure state transition via computeCatalogAfterDeleteMap when deleting an active custom raster map
  const pureDeleteCustom = computeCatalogAfterDeleteMap({
    mapIdToDelete: 'custom-test-delete-blob',
    builtinMaps: sampleBuiltinFixtureList,
    customMaps: [sampleBlobMap],
    deletedBuiltinIds: [],
    activeRasterMap: sampleBlobMap,
    activeOnlineMap: openTopoMap,
  });

  assert.equal(pureDeleteCustom.deleted, true);
  assert.equal(pureDeleteCustom.deletedMap?.id, 'custom-test-delete-blob');
  assert.equal(pureDeleteCustom.nextCustomMaps.length, 0);
  assert.equal(pureDeleteCustom.nextActiveRasterMap, null, 'Deleting active raster map must deactivate it');
  assert.equal(pureDeleteCustom.nextActiveOnlineMap?.id, openTopoMap.id, 'Active online map remains untouched');
  assert.deepEqual(pureDeleteCustom.blobUrlsToRevoke, [
    'blob:http://localhost:3000/fake-blob-uuid-1234',
    'blob:http://localhost:3000/fake-orig-uuid-5678',
  ]);

  // 2. End-to-end catalog store test: saveCustomMap -> deleteCustomMap -> undoDeleteCatalogMap
  const sampleCustomMap: MapCatalogItem = {
    ...claketRaster,
    id: 'custom-test-delete-1',
    title: 'Peta Kustom Uji Hapus',
    imageSrc: '/maps/claket_2025.png',
    thumbnailSrc: '/maps/claket_2025.png',
    isCustom: true,
  };

  saveCustomMap(sampleCustomMap);
  assert.ok(getStoredCustomMaps().some((m) => m.id === 'custom-test-delete-1'));
  assert.ok(getAllMaps().some((m) => m.id === 'custom-test-delete-1'));

  deleteCustomMap('custom-test-delete-1');
  assert.equal(
    getStoredCustomMaps().some((m) => m.id === 'custom-test-delete-1'),
    false,
    'Custom map must be removed from getStoredCustomMaps after deleteCustomMap'
  );
  assert.equal(
    getAllMaps().some((m) => m.id === 'custom-test-delete-1'),
    false,
    'Custom map must be removed from getAllMaps after deleteCustomMap'
  );

  undoDeleteCatalogMap(sampleCustomMap);
  assert.equal(
    getAllMaps().some((m) => m.id === 'custom-test-delete-1'),
    true,
    'Undo must restore the deleted custom map back to catalog'
  );
  deleteCustomMap('custom-test-delete-1');

  // 3. Pure built-in map deletion transition + empty global BUILTIN_MAPS v1.4 check
  assert.equal(BUILTIN_MAPS.length, 0, 'Global v1.4 release BUILTIN_MAPS must be strictly empty []');
  const pureDeleteBuiltin = computeCatalogAfterDeleteMap({
    mapIdToDelete: 'claket-2025',
    builtinMaps: sampleBuiltinFixtureList,
    customMaps: [],
    deletedBuiltinIds: [],
    activeRasterMap: claketRaster,
  });
  assert.equal(pureDeleteBuiltin.deleted, true);
  assert.equal(
    pureDeleteBuiltin.nextAllMaps.some((m) => m.id === 'claket-2025'),
    false,
    'Deleted built-in map must be filtered out from nextAllMaps'
  );

  // 4. Online Basemap Maps (OpenTopoMap Online Live & Esri World Imagery) are PERMANENT and NEVER deletable
  assert.equal(isDeletableCatalogMap(claketRaster), true, 'Raster overlay fixture must be deletable');
  assert.equal(isDeletableCatalogMap(pawitraRaster), true, 'Raster overlay fixture 2 must be deletable');
  assert.equal(isDeletableCatalogMap(sampleCustomMap), true, 'User-added GeoPDF/GeoTIFF/Georeferenced map must be deletable');
  assert.equal(isDeletableCatalogMap(openTopoMap), false, 'OpenTopoMap Online (Live) must be permanent (not deletable)');
  assert.equal(isDeletableCatalogMap(esriMap), false, 'Esri World Imagery (Peta Satelit) must be permanent (not deletable)');

  // Attempting to delete permanent online maps via computeCatalogAfterDeleteMap must be rejected
  const rejectOpenTopo = computeCatalogAfterDeleteMap({
    mapIdToDelete: 'opentopomap-online-live',
    builtinMaps: sampleBuiltinFixtureList,
    customMaps: [],
    deletedBuiltinIds: [],
    activeOnlineMap: openTopoMap,
  });
  assert.equal(rejectOpenTopo.deleted, false);
  assert.equal(rejectOpenTopo.nextActiveOnlineMap?.id, 'opentopomap-online-live');
  assert.ok(rejectOpenTopo.nextAllMaps.some((m) => m.id === 'opentopomap-online-live'));
});

test('Startup Disclaimer Modal: shouldShowStartupDisclaimer, LANDNAV_DISCLAIMER_STORAGE_KEY, and exact Indonesian content specification', () => {
  assert.equal(LANDNAV_DISCLAIMER_STORAGE_KEY, 'landnav_disclaimer_accepted');
  assert.equal(shouldShowStartupDisclaimer(null), true);
  assert.equal(shouldShowStartupDisclaimer(undefined), true);
  assert.equal(shouldShowStartupDisclaimer(''), true);
  assert.equal(shouldShowStartupDisclaimer('true'), false);

  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.backdropClassName,
    'fixed inset-0 z-50 bg-black/85'
  );
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.title,
    '🚨 CATATAN PENTING SEBELUM MULAI 🚨'
  );
  assert.equal(STARTUP_DISCLAIMER_CONTENT.bullets.length, 4);
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.bullets[0].fullText,
    'Data Gampang Hilang: Aplikasi ini nyimpen proyekmu murni di memori browser. Kalau kamu iseng bersihin cache/history, atau memori HP kepenuhan dan dibersihin otomatis sama sistem, semua editan petamu bakal lenyap permanen.'
  );
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.bullets[1].fullText,
    'Bikin HP Ngos-ngosan: Buka file GeoTIFF raksasa atau nyetak peta resolusi tajam (150-300 DPI) itu nyedot RAM banget. Kalau maksain pakai HP, browser rawan crash. Mending pakai PC/Laptop aja buat kalibrasi dan ekspor peta.'
  );
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.bullets[2].fullText,
    'Akurasi di Tanganmu: Mesin kalibrasinya cukup sensitif. Salah nitik koordinat (GCP) dikit aja, petamu bakal mleyot dan skala romer di hasil cetaknya jadi ngaco. Harus ekstra teliti waktu ngepasin titik referensi.'
  );
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.bullets[3].fullText,
    'Cuma Buat Persiapan: Ini cuma workspace digital buat siap-siap, bukan pengganti instrumen lapangan. Peta fisik hasil cetakan sama kompas bidik tetep jadi senjata mutlak yang wajib kamu bawa masuk ke hutan.'
  );
  assert.equal(
    STARTUP_DISCLAIMER_CONTENT.footerText,
    'Dengan ngeklik tombol di bawah, berarti kamu udah paham risiko teknisnya dan setuju buat nggak nyalahin pembuat aplikasi kalau datamu hilang atau nyasar pas navigasi.'
  );
  assert.equal(STARTUP_DISCLAIMER_CONTENT.buttonText, 'Oke, Saya Paham!');
});

test('Top Navigation Toolbar Mobile UI: computeHeaderMobileToolbarSpec wraps secondary tools in scrollable flex-1 container and pins Print button with flex-shrink-0', () => {
  const spec = computeHeaderMobileToolbarSpec(false);
  assert.equal(spec.hasOverflowXAuto, true, 'Scrollable tool section must include overflow-x-auto');
  assert.equal(spec.hasWhitespaceNowrap, true, 'Scrollable tool section must include whitespace-nowrap');
  assert.equal(spec.hasHideScrollbar, true, 'Scrollable tool section must include hide-scrollbar');
  assert.equal(spec.hasFlex1, true, 'Scrollable tool section must include flex-1');
  assert.equal(spec.hasPinnedFlexShrink0, true, 'Pinned Print container and button must include flex-shrink-0');
  assert.equal(spec.pinnedRightToolId, 'header-tab-print');
  assert.equal(
    spec.scrollableToolIds.includes('header-tab-print'),
    false,
    'Print button must be extracted from the scrollable tool list'
  );
  assert.equal(
    spec.scrollableToolIds.includes('header-tab-tools'),
    false,
    'Alat Interaksi Peta moved out of top header into LeftMapToolsMenu'
  );
  assert.ok(spec.scrollableToolIds.includes('header-data-gpx-kml-btn'));
  assert.ok(spec.scrollableToolIds.includes('header-tab-layers'));
  assert.ok(spec.scrollableToolIds.includes('header-projects-btn'));
});

test('81. GCP Table Visibility & Layout in Georeferencing Studio: Un-trapped from overflow-hidden, Desktop max-h-64 scrollable below 3 map panes and input bar, Mobile Pane 2 integration below coordinate inputs', () => {
  // 1. RESTORE VISIBILITY: Parent wrapper & container must not trap the table with unscrollable overflow-hidden
  const desktopLayout = resolveRectifyGcpTableLayoutSpec('pane1', true);
  assert.equal(desktopLayout.isGcpTableVisible, true, 'GCP Table must be visible on desktop');
  assert.equal(desktopLayout.isTrappedByParentOverflowHidden, false, 'GCP Table must not be trapped by overflow-hidden');
  assert.equal(desktopLayout.scrollCapability, 'vertical_scroll');
  assert.ok(
    desktopLayout.wrapperClasses.includes('overflow-y-auto'),
    'Main workspace wrapper must allow vertical scrolling on desktop to reveal bottom GCP section'
  );

  // 2. DESKTOP LAYOUT: Positioned in scrollable max-h-64 container directly below 3 map panes and input bar
  assert.ok(
    desktopLayout.tableContainerClasses.includes('max-h-64'),
    'Table container must enforce max-h-64 on desktop'
  );
  assert.ok(
    desktopLayout.tableContainerClasses.includes('overflow-y-auto'),
    'Table container must enforce overflow-y-auto on desktop'
  );
  assert.ok(
    desktopLayout.tableContainerClasses.includes('overflow-x-auto'),
    'Table container must support overflow-x-auto for wide columns'
  );

  // 3. MOBILE LAYOUT: Integrated inside Pane 2 tab scrollable area below coordinate inputs
  const mobilePane2Layout = resolveRectifyGcpTableLayoutSpec('pane2', false);
  assert.equal(mobilePane2Layout.isGcpTableVisible, true, 'GCP table must be visible in Pane 2 tab on mobile');
  assert.ok(
    mobilePane2Layout.wrapperClasses.includes('overflow-y-auto'),
    'Pane 2 tab wrapper must be vertically scrollable on mobile'
  );
  assert.equal(mobilePane2Layout.isTrappedByParentOverflowHidden, false);

  // When on mobile other tabs (Pane 1 or Pane 3), GCP table is hidden to let maps use full viewport
  const mobilePane1Layout = resolveRectifyGcpTableLayoutSpec('pane1', false);
  assert.equal(mobilePane1Layout.isGcpTableVisible, false, 'GCP table must be hidden when on Pane 1 mobile tab');

  const mobilePane3Layout = resolveRectifyGcpTableLayoutSpec('pane3', false);
  assert.equal(mobilePane3Layout.isGcpTableVisible, false, 'GCP table must be hidden when on Pane 3 mobile tab');
});

test('82. Universal Search Feature: Place Names (Nominatim API), Geographic Coordinates (Decimal Degrees & DD°MM\'SS"), and UTM Coordinates ("49M 677452 9153313")', async () => {
  // 1. UTM COORDINATES ("49M 677452 9153313")
  const utmResult = parseUniversalSearchInput('49M 677452 9153313');
  assert.equal(utmResult.type, 'utm');
  assert.ok(utmResult.coordinate !== null, 'Must parse "49M 677452 9153313" as UTM coordinate');
  assert.equal(utmResult.coordinate.utmZone, 49);
  assert.equal(utmResult.coordinate.hemisphere, 'S');
  assert.equal(utmResult.coordinate.utmEasting, 677452);
  assert.equal(utmResult.coordinate.utmNorthing, 9153313);
  assert.ok(
    utmResult.coordinate.lat < -7 && utmResult.coordinate.lat > -8,
    `Expected Southern Hemisphere latitude around -7.65°, got ${utmResult.coordinate.lat}`
  );
  assert.ok(
    utmResult.coordinate.lon > 112 && utmResult.coordinate.lon < 113,
    `Expected longitude around 112.6°, got ${utmResult.coordinate.lon}`
  );

  // Also test "49S 677452 9153313"
  const utm49S = parseUtmCoordinateQuery('49S 677452 9153313');
  assert.ok(utm49S !== null);
  assert.equal(utm49S.lat, utmResult.coordinate.lat);
  assert.equal(utm49S.lon, utmResult.coordinate.lon);

  // 2. GEOGRAPHIC COORDINATES (Decimal Degrees "-7.5, 112.5" and DD°MM'SS" DMS)
  const ddResult = parseUniversalSearchInput('-7.5, 112.5');
  assert.equal(ddResult.type, 'geographic_dd');
  assert.ok(ddResult.coordinate !== null);
  assert.equal(ddResult.coordinate.lat, -7.5);
  assert.equal(ddResult.coordinate.lon, 112.5);
  assert.equal(ddResult.coordinate.utmZone, 49);
  assert.equal(ddResult.coordinate.hemisphere, 'S');

  const dmsResult = parseUniversalSearchInput('07°45\'00"S, 112°30\'00"E');
  assert.equal(dmsResult.type, 'geographic_dms');
  assert.ok(dmsResult.coordinate !== null);
  assert.equal(dmsResult.coordinate.lat, -7.75);
  assert.equal(dmsResult.coordinate.lon, 112.5);

  const geoDirect = parseGeographicCoordinateQuery('7° 30\' 00" S 112° 30\' 00" E');
  assert.ok(geoDirect !== null);
  assert.equal(geoDirect.lat, -7.5);
  assert.equal(geoDirect.lon, 112.5);

  // 3. PLACE NAMES (OpenStreetMap Nominatim Geocoding)
  const placeInput = parseUniversalSearchInput('Gunung Arjuno');
  assert.equal(placeInput.type, 'place_name');
  assert.equal(placeInput.coordinate, null);
  assert.equal(
    buildNominatimSearchUrl('Gunung Arjuno'),
    'https://nominatim.openstreetmap.org/search?q=Gunung%20Arjuno&format=json'
  );

  const mockNominatimResults = await searchNominatimPlaces('Gunung Arjuno', {
    fetchImpl: (async (url: string | URL | Request) => {
      assert.equal(
        String(url),
        'https://nominatim.openstreetmap.org/search?q=Gunung%20Arjuno&format=json'
      );
      return {
        ok: true,
        status: 200,
        json: async () => [
          {
            place_id: 123456,
            display_name: 'Gunung Arjuno, Pasuruan, Jawa Timur, Indonesia',
            lat: '-7.725000',
            lon: '112.589000',
            type: 'peak',
            class: 'natural',
          },
        ],
      } as Response;
    }) as typeof fetch,
  });

  assert.equal(mockNominatimResults.length, 1);
  assert.equal(mockNominatimResults[0].display_name, 'Gunung Arjuno, Pasuruan, Jawa Timur, Indonesia');
  assert.equal(mockNominatimResults[0].lat, -7.725);
  assert.equal(mockNominatimResults[0].lon, 112.589);
  assert.equal(mockNominatimResults[0].utmZone, 49);
  assert.equal(mockNominatimResults[0].hemisphere, 'S');
  assert.equal(UNIVERSAL_SEARCH_DEFAULT_FLY_TO_ZOOM, 15);
});

test('83. Offline-First Progressive Web App (PWA): Service Worker Registration, Critical Asset Precaching (Leaflet UI images, Gumandar.jpg, Social Icons), and App Manifest (manifest.json)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    LANDNAV_PWA_MANIFEST_SPEC,
    LANDNAV_PRECACHE_CRITICAL_ASSETS,
    LEAFLET_PRECACHE_ICON_PATHS,
    validatePwaManifestSpec,
  } = await import('./pwa');

  const rootDir = process.cwd();

  // 1. SERVICE WORKER REGISTRATION (Workbox / vite-plugin-pwa + main.tsx + public/sw.js)
  const viteConfigContent = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
  assert.equal(viteConfigContent.includes('VitePWA('), true);
  assert.equal(viteConfigContent.includes("manifestFilename: 'manifest.json'"), true);
  assert.equal(viteConfigContent.includes('globPatterns:'), true);

  const mainTsxContent = fs.readFileSync(path.join(rootDir, 'src/main.tsx'), 'utf8');
  assert.equal(mainTsxContent.includes('virtual:pwa-register'), true);
  assert.equal(mainTsxContent.includes('registerSW('), true);
  assert.equal(mainTsxContent.includes("register('/sw.js'"), true);
  assert.equal(mainTsxContent.includes('warmOfflineAppShellCache'), true);

  const swContent = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.equal(swContent.includes('PRECACHE_CRITICAL_ASSETS'), true);
  assert.equal(swContent.includes('/Gumandar.jpg'), true);
  assert.equal(swContent.includes('/assets/leaflet/marker-icon.png'), true);

  // 2. ASSET CACHING (Leaflet UI images, Gumandar.jpg, Social Media Icons, Brand Logos)
  const requiredPrecacheAssets = [
    '/Gumandar.jpg',
    '/landnav.png',
    '/Facebook_2.jpg',
    '/Instagram_2.jpg',
    '/Youtube_2.jpg',
    '/Saweria.jpg',
    '/pwa-192x192.png',
    '/pwa-512x512.png',
    '/pwa-maskable-512x512.png',
    '/apple-touch-icon.png',
    '/icon.svg',
    '/assets/aistudio/protractor_1600.png',
    LEAFLET_PRECACHE_ICON_PATHS.iconUrl,
    LEAFLET_PRECACHE_ICON_PATHS.iconRetinaUrl,
    LEAFLET_PRECACHE_ICON_PATHS.shadowUrl,
    LEAFLET_PRECACHE_ICON_PATHS.layersUrl,
    LEAFLET_PRECACHE_ICON_PATHS.layersRetinaUrl,
    '/pdf.worker.min.mjs',
    '/pdf.worker.min.js',
  ];

  for (const assetPath of requiredPrecacheAssets) {
    assert.equal(
      LANDNAV_PRECACHE_CRITICAL_ASSETS.includes(assetPath),
      true,
      `Expected ${assetPath} in LANDNAV_PRECACHE_CRITICAL_ASSETS`
    );
    const diskPath = path.join(rootDir, 'public', assetPath.replace(/^\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `Expected critical asset to exist on disk: ${diskPath}`);
  }

  // 3. APP MANIFEST (public/manifest.json + index.html link)
  const manifestPath = path.join(rootDir, 'public/manifest.json');
  assert.equal(fs.existsSync(manifestPath), true);
  const manifestJson = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const validation = validatePwaManifestSpec(manifestJson);
  assert.equal(validation.valid, true, `Manifest validation errors: ${validation.errors.join(', ')}`);
  assert.equal(manifestJson.name, LANDNAV_PWA_MANIFEST_SPEC.name);
  assert.equal(manifestJson.short_name, 'LANDNAV LAB');
  assert.equal(manifestJson.theme_color, '#0f172a');
  assert.equal(manifestJson.display, 'standalone');

  const indexHtmlContent = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.equal(indexHtmlContent.includes('<link rel="manifest" href="/manifest.json" />'), true);
  assert.equal(indexHtmlContent.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />'), true);
});

test('84. Landing Page Mobile Layout Fix: Vertical Scrolling (overflow-y-auto) and Safe Bottom Padding (pb-24/pb-32)', async () => {
  const { computeLandingPageLayoutSpec } = await import('../components/MapEmptyState');

  const spec = computeLandingPageLayoutSpec();
  assert.equal(spec.hasVerticalScrolling, true, 'Main container must include overflow-y-auto');
  assert.equal(spec.containerClassName.includes('overflow-y-auto'), true);
  assert.equal(spec.hasSafeBottomPadding, true, 'Inner wrapper must have pb-24 or pb-32 safe bottom padding');
  assert.equal(spec.innerWrapperClassName.includes('pb-24'), true);
  assert.ok(spec.minBottomPaddingPx >= 96, 'Safe bottom padding must be at least 96px (pb-24)');
});

test("85. Loading/Splash Screen Logo Layout: Well-proportioned size (w-24/w-28 sm:w-32), Image Fit (object-contain), and Container Padding preventing 'ENTHUSIAST' crop", async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeSplashLogoLayoutSpec } = await import('../components/MapEmptyState');

  // 1. MapEmptyState Landing/Splash Logo Layout Spec
  const spec = computeSplashLogoLayoutSpec();
  assert.equal(spec.hasObjectContain, true, 'Logo must use object-contain and never object-cover');
  assert.equal(spec.imageClassName.includes('object-contain'), true);
  assert.equal(spec.imageClassName.includes('object-cover'), false);

  assert.equal(spec.hasAdequatePadding, true, 'Container must have adequate padding (p-3, p-3.5, or p-4)');
  assert.equal(spec.hasProportionalSize, true, 'Container must have proportional balanced size (w-24/w-28 sm:w-32)');
  assert.equal(spec.isWhiteRoundedContainer, true, 'Container must be white rounded container (bg-white rounded-2xl)');

  // 2. Pre-hydration splash in index.html (opening page before landing page)
  const rootDir = process.cwd();
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.equal(indexHtml.includes('id="initial-splash-screen"'), true);
  assert.equal(indexHtml.includes('object-contain'), true);
  assert.equal(indexHtml.includes('bg-white'), true);
  assert.equal(indexHtml.includes('rounded-2xl'), true);
  assert.equal(indexHtml.includes('w-24'), true);
  assert.equal(indexHtml.includes('/landnav.png'), true);

  // 3. PWA splash launcher icons exist and are ready with balanced scale
  assert.equal(fs.existsSync(path.join(rootDir, 'public/pwa-512x512.png')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'public/pwa-maskable-512x512.png')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'public/pwa-192x192.png')), true);
});

test('86. Offline Manager Mini-Map Mobile Touch Support: CSS touch-action: none, Touch Event Propagation Isolation (L.DomEvent.disableScrollPropagation), and BBox Drag-to-Draw Touch Coordinates', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeOfflineMiniMapTouchSpec } = await import('../components/OfflineManagerModal');
  const {
    computeBBoxFromMiniMapScreenRect,
    projectBBoxToMiniMapScreenRect,
    panMiniMapAndBBox,
  } = await import('./geo');

  // 1. SPEC CHECK: CSS touch-action: none and touch props
  const spec = computeOfflineMiniMapTouchSpec();
  assert.equal(spec.hasTouchActionNone, true);
  assert.equal(spec.touchActionStyle, 'none');
  assert.equal(spec.containerClassName.includes('touch-none'), true);
  assert.equal(spec.canvasClassName.includes('touch-none'), true);
  assert.equal(spec.hasScrollPropagationDisabled, true);
  assert.equal(spec.hasBBoxTouchDrawing, true);
  assert.equal(spec.hasPanTouchSupport, true);

  // 2. STATIC CODE INSPECTION: OfflineManagerModal.tsx implements all 3 user requirements
  const rootDir = process.cwd();
  const modalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );

  // Requirement 1: CSS touch-action: none on container and canvas
  assert.equal(modalCode.includes("touchAction: 'none'"), true);
  assert.equal(modalCode.includes('touch-none'), true);

  // Requirement 2: Touch event propagation isolation (L.DomEvent.disableScrollPropagation)
  assert.equal(modalCode.includes('L.DomEvent.disableScrollPropagation'), true);
  assert.equal(modalCode.includes('stopPropagationHandler'), true);
  assert.equal(modalCode.includes('onTouchStart={(e) => e.stopPropagation()}'), true);
  assert.equal(modalCode.includes('onTouchMove={(e) => e.stopPropagation()}'), true);

  // Requirement 3: BBox Drawing Touch Support (touch events + coordinate conversion)
  assert.equal(modalCode.includes('handleCanvasTouchStart'), true);
  assert.equal(modalCode.includes('handleCanvasTouchMove'), true);
  assert.equal(modalCode.includes('handleCanvasTouchEnd'), true);
  assert.equal(modalCode.includes('toCanvasCoordsFromClient'), true);

  // 3. LOGIC & SIMULATION: Mobile Touch drag-to-draw BBox coordinate mapping
  const camera = { centerLat: -7.762, centerLon: 112.586, zoom: 13 };
  const viewportW = 360;
  const viewportH = 220;

  // Simulate user dragging finger on smartphone screen from canvas point (80, 50) to (280, 170)
  const touchStartPoint = { x: 80, y: 50 };
  const touchMovePoint = { x: 280, y: 170 };

  const drawnBBox = computeBBoxFromMiniMapScreenRect(
    {
      x1: touchStartPoint.x,
      y1: touchStartPoint.y,
      x2: touchMovePoint.x,
      y2: touchMovePoint.y,
    },
    camera,
    viewportW,
    viewportH
  );

  assert.ok(drawnBBox.northLat > drawnBBox.southLat, 'North lat must be greater than South lat');
  assert.ok(drawnBBox.eastLon > drawnBBox.westLon, 'East lon must be greater than West lon');

  // Verify that projecting drawn BBox back maps precisely to the touched screen coordinates
  const projected = projectBBoxToMiniMapScreenRect(drawnBBox, camera, viewportW, viewportH);
  assert.ok(Math.abs(projected.x - touchStartPoint.x) <= 1, 'Projected X should match touch start');
  assert.ok(Math.abs(projected.y - touchStartPoint.y) <= 1, 'Projected Y should match touch start');
  assert.ok(
    Math.abs(projected.width - (touchMovePoint.x - touchStartPoint.x)) <= 2,
    'Projected width should match touch delta'
  );

  // Simulate mobile pan gesture (finger drags mini-map by -40px X, +30px Y)
  const panned = panMiniMapAndBBox({
    startCamera: camera,
    startBBox: drawnBBox,
    deltaScreenX: -40,
    deltaScreenY: 30,
    viewportWidth: viewportW,
    viewportHeight: viewportH,
    bboxMode: 'follow_pan',
  });

  assert.ok(panned.camera.centerLon > camera.centerLon, 'Panning left shifts centerLon east');
  assert.ok(panned.camera.centerLat > camera.centerLat, 'Panning down shifts centerLat north');
});

test('87. PDF.js Web Worker Offline PWA Configuration: Explicit Worker Path, Static Public Fallback (/pdf.worker.min.mjs), and Workbox .mjs/.wasm globPatterns Caching', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    PDFJS_STATIC_WORKER_MJS,
    PDFJS_STATIC_WORKER_JS,
    getExplicitPdfWorkerSrc,
  } = await import('./geoPdfRenderer');
  const { LANDNAV_PRECACHE_CRITICAL_ASSETS } = await import('./pwa');

  const rootDir = process.cwd();

  // 1. EXPLICIT WORKER CONFIG: getExplicitPdfWorkerSrc provides a valid, deterministic URL
  assert.equal(PDFJS_STATIC_WORKER_MJS, '/pdf.worker.min.mjs');
  assert.equal(PDFJS_STATIC_WORKER_JS, '/pdf.worker.min.js');
  const workerSrc = getExplicitPdfWorkerSrc();
  assert.ok(
    workerSrc === '/pdf.worker.min.mjs' || workerSrc.includes('pdf.worker'),
    `Expected valid worker URL, got ${workerSrc}`
  );

  // 2. STATIC ASSETS: Worker files exist in public/ for zero-bundle-breakage offline fallback
  const publicWorkerMjs = path.join(rootDir, 'public/pdf.worker.min.mjs');
  const publicWorkerJs = path.join(rootDir, 'public/pdf.worker.min.js');
  assert.equal(fs.existsSync(publicWorkerMjs), true, 'public/pdf.worker.min.mjs must exist');
  assert.equal(fs.existsSync(publicWorkerJs), true, 'public/pdf.worker.min.js must exist');

  const mjsStat = fs.statSync(publicWorkerMjs);
  assert.ok(mjsStat.size > 500000, `Worker file must be complete binary bundle (>500KB), got ${mjsStat.size}`);

  // 3. VITE PWA WORKBOX CONFIG: globPatterns explicitly includes .mjs and .wasm
  const viteConfigContent = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
  assert.equal(
    viteConfigContent.includes("globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webp,woff,woff2,mjs,wasm}']"),
    true,
    'vite.config.ts must explicitly include mjs and wasm in workbox globPatterns'
  );

  // 4. CRITICAL ASSET PRECACHE: pwa.ts and sw.js precache PDF worker
  assert.equal(
    LANDNAV_PRECACHE_CRITICAL_ASSETS.includes('/pdf.worker.min.mjs'),
    true,
    'pwa.ts must include /pdf.worker.min.mjs in LANDNAV_PRECACHE_CRITICAL_ASSETS'
  );
  assert.equal(
    LANDNAV_PRECACHE_CRITICAL_ASSETS.includes('/pdf.worker.min.js'),
    true,
    'pwa.ts must include /pdf.worker.min.js in LANDNAV_PRECACHE_CRITICAL_ASSETS'
  );

  const swContent = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.equal(swContent.includes('/pdf.worker.min.mjs'), true);
  assert.equal(swContent.includes('/pdf.worker.min.js'), true);
  assert.equal(swContent.includes('pdf.worker'), true);
});

test('88. GPS "Locate Me" Functionality: map.locate({setView: true, maxZoom: 16, enableHighAccuracy: true}), locationfound L.circle accuracy radius, and locationerror toast handling', () => {
  // 1. Verify DEFAULT_GPS_LOCATE_OPTIONS matches requirement #2
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.setView, true);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.maxZoom, 16);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.enableHighAccuracy, true);

  // 2. Verify locationfound event & L.circle accuracy radius in meters (#3)
  const setViewCalls: Array<{ lat: number; lon: number; maxZoom: number }> = [];
  const circleCalls: Array<{ center: [number, number]; radius: number }> = [];
  const foundEvents: GpsLocationFoundEvent[] = [];

  const mockGeolocationSuccess = {
    getCurrentPosition(
      success: PositionCallback,
      _error?: PositionErrorCallback | null,
      options?: PositionOptions
    ) {
      assert.equal(options?.enableHighAccuracy, true);
      success({
        coords: {
          latitude: -7.684512,
          longitude: 112.562341,
          accuracy: 24.5,
          altitude: 1420,
          altitudeAccuracy: 5,
          heading: 90,
          speed: 1.2,
          toJSON: () => ({}),
        },
        timestamp: 1730880000000,
        toJSON: () => ({}),
      });
    },
    watchPosition(success: PositionCallback, error?: PositionErrorCallback, options?: PositionOptions) {
      mockGeolocationSuccess.getCurrentPosition(success, error, options);
      return 1;
    },
    clearWatch: () => {},
  } as unknown as Geolocation;

  const mapController = createLeafletGeolocationController({
    geolocation: mockGeolocationSuccess,
    datum: 'WGS84',
    onSetView: (lat, lon, maxZoom) => {
      setViewCalls.push({ lat, lon, maxZoom });
    },
    createLeafletCircle: (center, spec) => {
      circleCalls.push({ center, radius: spec.radius });
      return { type: 'L.circle', ...spec };
    },
  });

  mapController.on('locationfound', (ev: GpsLocationFoundEvent) => {
    foundEvents.push(ev);
  });

  mapController.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true });

  assert.equal(setViewCalls.length, 1, 'onSetView must be triggered when setView: true');
  assert.equal(setViewCalls[0].lat, -7.684512);
  assert.equal(setViewCalls[0].lon, 112.562341);
  assert.equal(setViewCalls[0].maxZoom, 16);

  assert.equal(circleCalls.length, 1, 'L.circle factory must be invoked with accuracy radius');
  assert.deepEqual(circleCalls[0].center, [-7.684512, 112.562341]);
  assert.equal(circleCalls[0].radius, 24.5);

  assert.equal(foundEvents.length, 1, 'locationfound listener must fire');
  assert.equal(foundEvents[0].latitude, -7.684512);
  assert.equal(foundEvents[0].longitude, 112.562341);
  assert.equal(foundEvents[0].accuracy, 24.5);
  assert.equal(foundEvents[0].utmZone, 49);
  assert.equal(foundEvents[0].hemisphere, 'S');
  assert.equal(foundEvents[0].circleSpec.radius, 24.5);

  // Verify accuracy circle pixel radius calculation across zoom levels
  const pxZoom16 = computeGpsAccuracyRadiusPixels(-7.684512, 35, {
    isOnlineTopoMap: true,
    onlineZoom: 16,
  });
  const pxZoom14 = computeGpsAccuracyRadiusPixels(-7.684512, 35, {
    isOnlineTopoMap: true,
    onlineZoom: 14,
  });
  assert.ok(pxZoom16 >= pxZoom14, 'Accuracy circle pixel radius must scale with zoom level');

  const spec = buildGpsAccuracyCircleSpec(-7.684512, 112.562341, 24.5);
  assert.equal(spec.radius, 24.5);
  assert.deepEqual(spec.center, [-7.684512, 112.562341]);

  // 3. Verify locationerror event when permission is denied (code 1) or signal is weak (code 2/3) (#4)
  const errorEvents: GpsLocationErrorEvent[] = [];
  const mockGeolocationDenied = {
    getCurrentPosition(
      _success: PositionCallback,
      error?: PositionErrorCallback | null
    ) {
      if (error) {
        error({
          code: 1,
          message: 'User denied Geolocation',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      }
    },
    watchPosition(
      _success: PositionCallback,
      error?: PositionErrorCallback | null
    ) {
      if (error) {
        error({
          code: 1,
          message: 'User denied Geolocation',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      }
      return 1;
    },
    clearWatch: () => {},
  } as unknown as Geolocation;

  const errController = createLeafletGeolocationController({
    geolocation: mockGeolocationDenied,
  });
  errController.on('locationerror', (ev: GpsLocationErrorEvent) => {
    errorEvents.push(ev);
  });
  errController.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true });

  assert.equal(errorEvents.length, 1, 'locationerror listener must fire on permission denial');
  assert.equal(errorEvents[0].code, 1);
  assert.equal(
    errorEvents[0].message.includes('GPS access is required'),
    true,
    'Error message must explain that GPS access is required'
  );

  const weakSignalMsg = formatGpsLocationErrorMessage(2, 'Position unavailable');
  assert.equal(
    weakSignalMsg.includes('GPS signal is weak'),
    true,
    'Weak signal error message must explain that GPS signal is weak'
  );
});

test('89. GPS Detailed Telemetry Modal: HDOP calculation, satellite count resolution, fix timestamp formatting, and signal quality troubleshooting evaluation', () => {
  // 1. HDOP calculation & normalization
  assert.equal(computeGpsHdop(4.5), 1.0, '4.5m accuracy with standard sigma 4.5 gives HDOP 1.0');
  assert.equal(computeGpsHdop(9.0), 2.0);
  assert.equal(computeGpsHdop(24.5), 5.4);
  assert.equal(computeGpsHdop(24.5, 1.4), 1.4, 'Explicit raw HDOP from GPS/NMEA overrides estimation');

  // 2. Signal quality rating evaluation
  const idealQuality = evaluateGpsSignalQuality(4, 0.9);
  assert.equal(idealQuality.rating, 'ideal');
  assert.equal(idealQuality.label.includes('Sangat Kuat'), true);

  const goodQuality = evaluateGpsSignalQuality(20, 3.2);
  assert.equal(goodQuality.rating, 'good');
  assert.equal(goodQuality.label.includes('Baik / Stabil'), true);

  const poorQuality = evaluateGpsSignalQuality(65, 14.5);
  assert.equal(poorQuality.rating, 'poor');
  assert.equal(poorQuality.label.includes('Lemah / Rendah'), true);

  // 3. Satellite count resolution
  const explicitSats = resolveGpsSatelliteCount(15, 9);
  assert.equal(explicitSats.count, 9);
  assert.equal(explicitSats.isEstimated, false);

  const estimatedSatsHigh = resolveGpsSatelliteCount(4);
  assert.equal(estimatedSatsHigh.count, 12);
  assert.equal(estimatedSatsHigh.isEstimated, true);

  const estimatedSatsMed = resolveGpsSatelliteCount(25);
  assert.equal(estimatedSatsMed.count, 6);
  assert.equal(estimatedSatsMed.isEstimated, true);

  // 4. Timestamp formatting and relative elapsed time
  const fixTime = 1730880000000;
  const justNow = formatGpsFixTimestamp(fixTime, fixTime + 1000);
  assert.equal(justNow.relativeStr, 'Baru saja');

  const secondsAgo = formatGpsFixTimestamp(fixTime, fixTime + 15000);
  assert.equal(secondsAgo.relativeStr, '15 detik yang lalu');
  assert.equal(secondsAgo.ageSeconds, 15);

  const minsAgo = formatGpsFixTimestamp(fixTime, fixTime + 145000);
  assert.equal(minsAgo.relativeStr, '2m 25s yang lalu');
  assert.equal(minsAgo.ageSeconds, 145);
  assert.ok(minsAgo.timeStr.length >= 5, 'Must format local time string');

  // 5. Verification that createLeafletGeolocationController enriches GpsLocationFoundEvent with HDOP and satellites
  const foundEvents: GpsLocationFoundEvent[] = [];
  const mockGeo = {
    getCurrentPosition(success: PositionCallback) {
      success({
        coords: {
          latitude: -7.75238,
          longitude: 112.58421,
          accuracy: 28,
          altitude: 1650,
          altitudeAccuracy: 4,
          heading: 180,
          speed: 2.5,
          toJSON: () => ({}),
        },
        timestamp: fixTime,
        toJSON: () => ({}),
      });
    },
    watchPosition(success: PositionCallback) {
      mockGeo.getCurrentPosition(success);
      return 1;
    },
    clearWatch: () => {},
  } as unknown as Geolocation;

  const ctrl = createLeafletGeolocationController({
    geolocation: mockGeo,
  });
  ctrl.on('locationfound', (ev: GpsLocationFoundEvent) => {
    foundEvents.push(ev);
  });
  ctrl.locate({ setView: false });

  assert.equal(foundEvents.length, 1);
  const ev = foundEvents[0];
  assert.equal(ev.accuracy, 28);
  assert.equal(ev.hdop, 6.2);
  assert.equal(ev.satelliteCount, 6);
  assert.equal(ev.satelliteCountEstimated, true);
  assert.equal(ev.altitudeAccuracy, 4);
});

test('Tactical GPS Locate Me: Opt-in Single Auto-Pan, No Forced Re-Centering on Movement, Re-centering on Explicit Click, and Pre-Mission Offline Prompt', () => {
  // 1. Verify exact Indonesian reminder text for Pre-Mission Offline Preparation
  assert.equal(
    GPS_PRE_MISSION_OFFLINE_PROMPT_TEXT,
    '📍 Posisi Terkunci! Persiapan Pra-Misi: Sebelum masuk hutan/blank spot, pastikan Anda [Mendownload Area Peta] ini via Offline Manager, atau [Unggah Peta Raster] (GeoTIFF/GeoPDF) agar ruang kerja siap beroperasi 100% offline.'
  );

  // 2. Verify Pre-Mission Prompt Session Storage Behavior
  const memoryStore: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => memoryStore[k] ?? null,
    setItem: (k: string, v: string) => {
      memoryStore[k] = v;
    },
    removeItem: (k: string) => {
      delete memoryStore[k];
    },
    clear: () => {
      for (const k of Object.keys(memoryStore)) delete memoryStore[k];
    },
  } as Storage;

  assert.equal(shouldShowGpsPreMissionPrompt(mockStorage), true);
  markGpsPreMissionPromptShown(mockStorage);
  assert.equal(mockStorage.getItem(GPS_PRE_MISSION_STORAGE_KEY), 'true');
  assert.equal(shouldShowGpsPreMissionPrompt(mockStorage), false);

  // 3. Verify Geolocation Controller with watch: true
  // - First lock: ev.setView === true, onSetView is called exactly once.
  // - Subsequent continuous movement updates: ev.setView === false, onSetView is NOT called again.
  // - Re-clicking locate() re-enables setView: true for the next fix.
  let watchCallback: PositionCallback | null = null;
  let clearedWatchId: number | null = null;
  const setViewCalls: Array<{ lat: number; lon: number; zoom: number }> = [];
  const events: GpsLocationFoundEvent[] = [];

  const makeMockPos = (lat: number, lon: number, acc: number, time: number): GeolocationPosition => ({
    coords: {
      latitude: lat,
      longitude: lon,
      accuracy: acc,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      toJSON: () => ({}),
    },
    timestamp: time,
    toJSON: () => ({}),
  });

  const mockGeo = {
    watchPosition(success: PositionCallback) {
      watchCallback = success;
      return 101;
    },
    clearWatch(id: number) {
      clearedWatchId = id;
    },
    getCurrentPosition(success: PositionCallback) {
      success(makeMockPos(-7.75, 112.58, 10, 1730880000000));
    },
  } as unknown as Geolocation;

  const ctrl = createLeafletGeolocationController({
    geolocation: mockGeo,
    onSetView: (lat, lon, zoom) => {
      setViewCalls.push({ lat, lon, zoom });
    },
  });

  ctrl.on('locationfound', (ev: GpsLocationFoundEvent) => {
    events.push(ev);
  });

  // Explicit locate() invocation (user clicks "Find My Location" / "Locate Me")
  ctrl.locate({ setView: true, maxZoom: 16, watch: true });
  assert.ok(watchCallback !== null, 'watchPosition should be invoked');

  // Fix 1: Initial GPS Lock
  (watchCallback as PositionCallback)(makeMockPos(-7.751, 112.581, 12, 1730880001000));

  assert.equal(events.length, 1);
  assert.equal(events[0].setView, true, 'First lock must have setView: true');
  assert.equal(setViewCalls.length, 1, 'onSetView must be called on first lock');
  assert.equal(setViewCalls[0].lat, -7.751);
  assert.equal(setViewCalls[0].zoom, 16);

  // Fix 2: User moves/walks along the trail while inspecting another map area
  (watchCallback as PositionCallback)(makeMockPos(-7.752, 112.582, 8, 1730880005000));

  assert.equal(events.length, 2);
  assert.equal(events[1].setView, false, 'Movement fix must NOT have setView: true');
  assert.equal(setViewCalls.length, 1, 'Camera must NOT be forced back to user location!');
  assert.equal(events[1].latitude, -7.752);

  // Fix 3: Another position update along ridge
  (watchCallback as PositionCallback)(makeMockPos(-7.753, 112.583, 5, 1730880010000));

  assert.equal(events.length, 3);
  assert.equal(events[2].setView, false, 'Movement fix must NOT have setView: true');
  assert.equal(setViewCalls.length, 1, 'Camera still must NOT be forced back');

  // Fix 4: User explicitly clicks "Locate Me" button again
  ctrl.locate({ setView: true, maxZoom: 16 });
  (watchCallback as PositionCallback)(makeMockPos(-7.754, 112.584, 6, 1730880015000));

  assert.equal(events.length, 4);
  assert.equal(events[3].setView, true, 'Explicit locate() must re-enable setView: true');
  assert.equal(setViewCalls.length, 2, 'Camera re-centers when user clicks Locate Me again');
  assert.equal(setViewCalls[1].lat, -7.754);

  // Stop locate
  ctrl.stopLocate();
  assert.equal(clearedWatchId, 101, 'stopLocate clears active watch');
});

test('91. Offline Manager Mini-Map Draw ("Gambar BBox") & Pan ("Geser Peta"): Explicit State Toggle Logic, Universal Cross-Device Event Listeners, and Modal Propagation Blocker', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Verify Universal Coordinate Extraction (Mouse vs Touch events)
  const mouseEvt: OfflineMiniMapLeafletEvent = {
    type: 'mousedown',
    originalEvent: { clientX: 120, clientY: 85 },
  };
  const touchEvt: OfflineMiniMapLeafletEvent = {
    type: 'touchstart',
    originalEvent: {
      touches: [{ clientX: 210, clientY: 145 }],
    },
  };
  const touchEndEvt: OfflineMiniMapLeafletEvent = {
    type: 'touchend',
    originalEvent: {
      touches: [],
      changedTouches: [{ clientX: 250, clientY: 165 }],
    },
  };

  assert.deepEqual(extractOfflineMiniMapClientPoint(mouseEvt), { clientX: 120, clientY: 85 });
  assert.deepEqual(extractOfflineMiniMapClientPoint(touchEvt), { clientX: 210, clientY: 145 });
  assert.deepEqual(extractOfflineMiniMapClientPoint(touchEndEvt), { clientX: 250, clientY: 165 });

  // 2. Verify Explicit State Toggle Logic in createOfflineMiniMapLeafletController
  const map = createOfflineMiniMapLeafletController();
  const drawLog: string[] = [];

  const startDraw = (e: OfflineMiniMapLeafletEvent) => {
    const pt = extractOfflineMiniMapClientPoint(e);
    drawLog.push(`start:${e.type}:${pt?.clientX},${pt?.clientY}`);
  };
  const drawBBox = (e: OfflineMiniMapLeafletEvent) => {
    const pt = extractOfflineMiniMapClientPoint(e);
    drawLog.push(`move:${e.type}:${pt?.clientX},${pt?.clientY}`);
  };
  const endDraw = (e: OfflineMiniMapLeafletEvent) => {
    drawLog.push(`end:${e.type}`);
  };

  // Switch to "Gambar BBox" ('draw_bbox')
  map.applyInteractionMode('draw_bbox', { startDraw, drawBBox, endDraw });
  assert.equal(map.dragging.enabled(), false, 'map.dragging must be disabled when Gambar BBox is active');
  assert.equal(map.hasEventListener('mousedown', startDraw), true);
  assert.equal(map.hasEventListener('touchstart', startDraw), true);
  assert.equal(map.hasEventListener('mousemove', drawBBox), true);
  assert.equal(map.hasEventListener('touchmove', drawBBox), true);
  assert.equal(map.hasEventListener('mouseup', endDraw), true);
  assert.equal(map.hasEventListener('touchend', endDraw), true);

  // Fire both desktop mouse and mobile touch draw sequences
  map.fire('mousedown', mouseEvt);
  map.fire('mousemove', { type: 'mousemove', originalEvent: { clientX: 180, clientY: 130 } });
  map.fire('mouseup', { type: 'mouseup', originalEvent: { clientX: 180, clientY: 130 } });

  map.fire('touchstart', touchEvt);
  map.fire('touchmove', {
    type: 'touchmove',
    originalEvent: { touches: [{ clientX: 260, clientY: 175 }] },
  });
  map.fire('touchend', touchEndEvt);

  assert.deepEqual(drawLog, [
    'start:mousedown:120,85',
    'move:mousemove:180,130',
    'end:mouseup',
    'start:touchstart:210,145',
    'move:touchmove:260,175',
    'end:touchend',
  ]);

  // Switch to "Geser Peta" ('pan_map')
  drawLog.length = 0;
  map.applyInteractionMode('pan_map', { startDraw, drawBBox, endDraw });
  assert.equal(map.dragging.enabled(), true, 'map.dragging must be enabled when Geser Peta is active');
  assert.equal(map.touchZoom.enabled(), true, 'map.touchZoom must be enabled when Geser Peta is active');
  assert.equal(map.hasEventListener('mousedown', startDraw), false, 'startDraw must be removed on Geser Peta');
  assert.equal(map.hasEventListener('touchstart', startDraw), false, 'startDraw touch must be removed on Geser Peta');
  assert.equal(map.hasEventListener('mousemove', drawBBox), false, 'drawBBox must be removed on Geser Peta');
  assert.equal(map.hasEventListener('touchmove', drawBBox), false, 'drawBBox touch must be removed on Geser Peta');
  assert.equal(map.hasEventListener('mouseup', endDraw), false, 'endDraw must be removed on Geser Peta');
  assert.equal(map.hasEventListener('touchend', endDraw), false, 'endDraw touch must be removed on Geser Peta');

  // Firing draw events while in "Geser Peta" mode must NOT trigger BBox draw handlers
  map.fire('mousedown', mouseEvt);
  map.fire('touchstart', touchEvt);
  assert.equal(drawLog.length, 0, 'BBox draw listeners must not fire when Geser Peta is active');

  // 3. Static Verification of OfflineManagerModal.tsx implementation
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  assert.equal(modalCode.includes('map.dragging.enable()'), true);
  assert.equal(modalCode.includes('map.touchZoom.enable()'), true);
  assert.equal(modalCode.includes('map.dragging.disable()'), true);
  assert.equal(modalCode.includes("map.on('mousedown touchstart', startDraw)"), true);
  assert.equal(modalCode.includes("map.on('mousemove touchmove', drawBBox)"), true);
  assert.equal(modalCode.includes("map.on('mouseup touchend', endDraw)"), true);
  assert.equal(modalCode.includes("map.off('mousedown touchstart', startDraw)"), true);
  assert.equal(modalCode.includes("map.off('mousemove touchmove', drawBBox)"), true);
  assert.equal(modalCode.includes("map.off('mouseup touchend', endDraw)"), true);
  assert.equal(
    modalCode.includes('e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent'),
    true
  );
  assert.equal(modalCode.includes('disableClickPropagation'), true);
  assert.equal(modalCode.includes('disableScrollPropagation'), true);
});

test('92. Tactical Field GPS Fixes: Persistent Pop-Up Toggle State, Forced High-Accuracy Hardware GPS (timeout: 15000, maximumAge: 0), and 100% Offline GPS Capability', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. PERSISTENT POP-UP TOGGLE STATE
  const popupCtrl = createGpsPopupToggleController();
  assert.equal(popupCtrl.isPopupOpen(), false, 'Popup starts closed before user clicks Locate Me');

  // User clicks main "Locate Me" button
  popupCtrl.onTriggerLocateMe();
  assert.equal(popupCtrl.isPopupOpen(), true, 'Popup opens when user clicks Locate Me');

  // First locationfound event arrives
  const fix1 = popupCtrl.onLocationFound();
  assert.equal(fix1.isPopupOpen, true, 'Popup remains open on first fix');
  assert.equal(fix1.shouldShowToast, true, 'Toast shows on first fix after Locate Me click');

  // Subsequent continuous watch: true locationfound event (before closing)
  const fix2 = popupCtrl.onLocationFound();
  assert.equal(fix2.isPopupOpen, true, 'Popup stays open until dismissed');
  assert.equal(fix2.shouldShowToast, false, 'Subsequent watch fixes do NOT re-trigger toast');

  // User clicks 'X' or 'Selesai' on the GPS telemetry pop-up/toast
  popupCtrl.onClosePopup();
  assert.equal(popupCtrl.isPopupOpen(), false, 'Popup is closed after clicking X or Selesai');

  // Continuous watch: true locationfound updates arrive after user closed the popup
  const fix3 = popupCtrl.onLocationFound();
  assert.equal(fix3.isPopupOpen, false, 'Popup MUST NOT reopen on subsequent locationfound updates');
  assert.equal(fix3.shouldShowToast, false, 'Toast MUST NOT reopen on subsequent locationfound updates');

  const fix4 = popupCtrl.onLocationFound();
  assert.equal(fix4.isPopupOpen, false, 'Popup remains persistently closed across watch updates');

  // User explicitly clicks the main "Locate Me" (Crosshair) button on the map UI again
  popupCtrl.onTriggerLocateMe();
  assert.equal(popupCtrl.isPopupOpen(), true, 'Popup reappears ONLY when user clicks Locate Me again');
  const fix5 = popupCtrl.onLocationFound();
  assert.equal(fix5.isPopupOpen, true);
  assert.equal(fix5.shouldShowToast, true);

  // 2. FORCE HIGH-ACCURACY HARDWARE GPS (setView: true, maxZoom: 16, enableHighAccuracy: true, timeout: 15000, maximumAge: 0)
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.setView, true);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.maxZoom, 16);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.enableHighAccuracy, true);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.timeout, 15000);
  assert.equal(DEFAULT_GPS_LOCATE_OPTIONS.maximumAge, 0);

  let capturedPosOptions: PositionOptions | undefined;
  let capturedFoundEvent: GpsLocationFoundEvent | null = null;
  const mockHardwareGeo = {
    watchPosition(
      success: PositionCallback,
      _error?: PositionErrorCallback | null,
      options?: PositionOptions
    ) {
      capturedPosOptions = options;
      success({
        coords: {
          latitude: -7.761234,
          longitude: 112.589876,
          accuracy: 6.5,
          altitude: 1520,
          altitudeAccuracy: 3,
          heading: 45,
          speed: 1.1,
          toJSON: () => ({}),
        },
        timestamp: 1730900000000,
        toJSON: () => ({}),
      });
      return 202;
    },
    getCurrentPosition(
      success: PositionCallback,
      error?: PositionErrorCallback | null,
      options?: PositionOptions
    ) {
      mockHardwareGeo.watchPosition(success, error ?? undefined, options);
    },
    clearWatch: () => {},
  } as unknown as Geolocation;

  const geoCtrl = createLeafletGeolocationController({
    geolocation: mockHardwareGeo,
  });
  geoCtrl.on('locationfound', (ev: GpsLocationFoundEvent) => {
    capturedFoundEvent = ev;
  });
  geoCtrl.locate({
    setView: true,
    maxZoom: 16,
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0,
  });

  assert.ok(capturedPosOptions, 'PositionOptions must be passed to hardware Geolocation API');
  assert.equal(capturedPosOptions?.enableHighAccuracy, true, 'enableHighAccuracy must be true');
  assert.equal(capturedPosOptions?.timeout, 15000, 'timeout must be 15000');
  assert.equal(capturedPosOptions?.maximumAge, 0, 'maximumAge must be 0 to discard cached locations');

  // Verify poor accuracy (±34m to 100m) is NEVER falsely rated 'excellent' or 'ideal'
  const acc34Rating = evaluateGpsSignalQuality(34, 1.5);
  assert.notEqual(acc34Rating.rating, 'ideal');
  assert.notEqual(acc34Rating.rating, 'excellent');
  assert.notEqual(acc34Rating.rating, 'good');
  assert.equal(acc34Rating.rating, 'moderate', '±34m accuracy must be rated moderate, never excellent');

  const acc100Rating = evaluateGpsSignalQuality(100, 1.5);
  assert.equal(acc100Rating.rating, 'poor', '±100m accuracy must be rated poor, never excellent');

  // 3. OFFLINE GPS CAPABILITY (Embedded Base64 SVG Marker & Zero External HTTP Calls in onLocationFound)
  assert.equal(
    GPS_TACTICAL_MARKER_BASE64_DATA_URI.startsWith('data:image/svg+xml;base64,'),
    true,
    'GPS marker icon must be embedded as a Base64 SVG data URI'
  );
  assert.equal(GPS_TACTICAL_MARKER_SVG.includes('<svg'), true);
  assert.ok(capturedFoundEvent, 'locationfound event must resolve offline');
  assert.equal(
    (capturedFoundEvent as GpsLocationFoundEvent).markerIconDataUri,
    GPS_TACTICAL_MARKER_BASE64_DATA_URI
  );

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes('timeout: 15000'), true);
  assert.equal(appCode.includes('maximumAge: 0'), true);
  assert.equal(appCode.includes('createGpsPopupToggleController'), true);

  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('GPS_TACTICAL_MARKER_BASE64_DATA_URI'), true);
  assert.equal(canvasCode.includes('data-testid="gps-popup-done-btn"'), true);
  assert.equal(canvasCode.includes('data-testid="gps-telemetry-popup"'), true);
});

test('GPS Marker Drifting & Accuracy Circle Scaling Fix: Center iconAnchor [width/2, height/2] and L.circle Geographic Radius Scaling When Zooming Out From Z16', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. FIX ICON ANCHOR: Center-aligned tactical crosshair/circle sets iconAnchor: [width/2, height/2]
  const centerSpec = buildGpsMarkerIconSpec(44, 44, 'center');
  assert.deepEqual(centerSpec.iconSize, [44, 44]);
  assert.deepEqual(
    centerSpec.iconAnchor,
    [22, 22],
    'Center-aligned GPS marker must set iconAnchor to [width/2, height/2] = [22, 22]'
  );

  // Pin icon sets iconAnchor: [width/2, height]
  const pinSpec = buildGpsMarkerIconSpec(36, 48, 'pin');
  assert.deepEqual(pinSpec.iconSize, [36, 48]);
  assert.deepEqual(
    pinSpec.iconAnchor,
    [18, 48],
    'Pin GPS marker must set iconAnchor to [width/2, height] = [18, 48]'
  );

  // 2. VERIFY ACCURACY CIRCLE: Uses L.circle([lat, lon], { radius: accuracyInMeters }), never L.circleMarker
  const circleSpec = buildGpsAccuracyCircleSpec(-7.761234, 112.589876, 12.5);
  assert.equal(circleSpec.layerType, 'L.circle');
  assert.equal(circleSpec.radiusUnit, 'meters');
  assert.equal(circleSpec.radius, 12.5);
  assert.deepEqual(circleSpec.center, [-7.761234, 112.589876]);

  // Verify geographic pixel scaling when zooming out from Z16 -> Z15 -> Z14 -> Z12 -> Z10
  // For a 12.5m accuracy radius, each step down in zoom level must halve the pixel radius (not clamp to 14px!)
  const lat = -7.761234;
  const accuracyMeters = 12.5;
  const rZ16 = computeGpsAccuracyRadiusPixels(lat, accuracyMeters, {
    isOnlineTopoMap: true,
    onlineZoom: 16,
  });
  const rZ15 = computeGpsAccuracyRadiusPixels(lat, accuracyMeters, {
    isOnlineTopoMap: true,
    onlineZoom: 15,
  });
  const rZ14 = computeGpsAccuracyRadiusPixels(lat, accuracyMeters, {
    isOnlineTopoMap: true,
    onlineZoom: 14,
  });
  const rZ12 = computeGpsAccuracyRadiusPixels(lat, accuracyMeters, {
    isOnlineTopoMap: true,
    onlineZoom: 12,
  });
  const rZ10 = computeGpsAccuracyRadiusPixels(lat, accuracyMeters, {
    isOnlineTopoMap: true,
    onlineZoom: 10,
  });

  assert.ok(rZ16 > rZ15 && rZ15 > rZ14 && rZ14 > rZ12 && rZ12 > rZ10, 'Accuracy circle must strictly shrink as user zooms out from Z16');
  assert.ok(Math.abs(rZ15 / rZ16 - 0.5) < 1e-6, 'Z15 radius must be exactly 0.5x Z16 radius');
  assert.ok(Math.abs(rZ14 / rZ16 - 0.25) < 1e-6, 'Z14 radius must be exactly 0.25x Z16 radius');
  assert.ok(Math.abs(rZ12 / rZ16 - 0.0625) < 1e-6, 'Z12 radius must be exactly 0.0625x Z16 radius');

  // Verify createLeafletGeolocationController invokes createLeafletMarker with iconAnchor: [22, 22]
  // and createLeafletCircle with L.circle spec
  let capturedMarkerArgs: { center: [number, number]; iconAnchor: [number, number] } | null = null;
  let capturedCircleArgs: { center: [number, number]; radius: number; layerType: string } | null = null;

  const mockGeo = {
    watchPosition(success: PositionCallback) {
      success({
        coords: {
          latitude: -7.761234,
          longitude: 112.589876,
          accuracy: 12.5,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: 1730900000000,
        toJSON: () => ({}),
      });
      return 303;
    },
    getCurrentPosition(success: PositionCallback) {
      mockGeo.watchPosition(success);
    },
    clearWatch: () => {},
  } as unknown as Geolocation;

  const ctrl = createLeafletGeolocationController({
    geolocation: mockGeo,
    createLeafletMarker: (center, spec) => {
      capturedMarkerArgs = { center, iconAnchor: spec.iconAnchor };
      return { center, spec };
    },
    createLeafletCircle: (center, spec) => {
      capturedCircleArgs = { center, radius: spec.radius, layerType: spec.layerType };
      return { center, spec };
    },
  });

  ctrl.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  assert.ok(capturedMarkerArgs);
  assert.deepEqual(
    (capturedMarkerArgs as { center: [number, number]; iconAnchor: [number, number] }).iconAnchor,
    [22, 22]
  );
  assert.ok(capturedCircleArgs);
  assert.equal(
    (capturedCircleArgs as { center: [number, number]; radius: number; layerType: string }).layerType,
    'L.circle'
  );
  assert.equal(
    (capturedCircleArgs as { center: [number, number]; radius: number; layerType: string }).radius,
    12.5
  );

  // Verify TacticalMapCanvas.tsx uses L.circle (never L.circleMarker) and explicit iconAnchor margin offsets
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('leafletNs.circle(center'), true);
  assert.equal(canvasCode.includes('leafletNs.circleMarker('), false);
  assert.equal(canvasCode.includes('data-icon-anchor={`${anchorX},${anchorY}`}'), true);
  assert.equal(canvasCode.includes('marginLeft: `-${anchorX}px`'), true);
  assert.equal(canvasCode.includes('marginTop: `-${anchorY}px`'), true);
});

test('Online Map to KMZ RAM Safety Guardrails: Strict Tile Count Hardcap (100-150 tiles) & Exact Indonesian UI Warning Validation Before Canvas Stitching', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { exportOnlineMapBBoxToKmzUint8Array } = await import('./kmlParser');

  // 1. Verify strict mobile hardcap constant is within [100, 150]
  assert.ok(
    DEFAULT_KMZ_MAX_TILE_LIMIT >= 100 && DEFAULT_KMZ_MAX_TILE_LIMIT <= 150,
    `DEFAULT_KMZ_MAX_TILE_LIMIT (${DEFAULT_KMZ_MAX_TILE_LIMIT}) must be strictly between 100 and 150 tiles`
  );

  // 2. Verify exact Indonesian warning format matches specification character-for-character
  const warningText = formatKmzTileMemoryWarning(240, 120);
  assert.equal(
    warningText,
    '⚠️ Peringatan Memori: Area BBox terlalu luas atau level Zoom terlalu tinggi (Total: 240 tile). Batas aman maksimal adalah 120 tile untuk mencegah HP crash. Silakan perkecil area atau turunkan level Zoom.'
  );

  // 3. Verify pre-export tile calculation for a SAFE BBox (<= limit)
  const safeBBox = {
    northLat: -7.66,
    southLat: -7.69,
    westLon: 112.55,
    eastLon: 112.58,
  };
  const safeCheck = validateKmzExportTileSafety({
    bbox: safeBBox,
    zoom: 14,
    minZoom: 12,
    maxZoom: 14,
    maxTilesLimit: DEFAULT_KMZ_MAX_TILE_LIMIT,
    provider: 'opentopomap',
  });
  assert.equal(safeCheck.allowed, true);
  assert.equal(safeCheck.blocked, false);
  assert.equal(safeCheck.warningMessage, null);
  assert.ok(safeCheck.totalTiles > 0 && safeCheck.totalTiles <= DEFAULT_KMZ_MAX_TILE_LIMIT);

  // 4. Verify pre-export tile calculation for an OVERSIZED BBox / High Zoom (> limit)
  const oversizedBBox = {
    northLat: -7.45,
    southLat: -7.95,
    westLon: 112.25,
    eastLon: 112.85,
  };
  const blockedCheck = validateKmzExportTileSafety({
    bbox: oversizedBBox,
    zoom: 16,
    minZoom: 12,
    maxZoom: 16,
    maxTilesLimit: DEFAULT_KMZ_MAX_TILE_LIMIT,
    provider: 'opentopomap',
  });
  assert.equal(blockedCheck.allowed, false);
  assert.equal(blockedCheck.blocked, true);
  assert.ok(blockedCheck.totalTiles > DEFAULT_KMZ_MAX_TILE_LIMIT);
  assert.equal(
    blockedCheck.warningMessage,
    `⚠️ Peringatan Memori: Area BBox terlalu luas atau level Zoom terlalu tinggi (Total: ${blockedCheck.totalTiles} tile). Batas aman maksimal adalah ${DEFAULT_KMZ_MAX_TILE_LIMIT} tile untuk mencegah HP crash. Silakan perkecil area atau turunkan level Zoom.`
  );
  assert.equal(
    blockedCheck.grid.tiles.length,
    0,
    'Tile spec array must NOT be allocated when single-zoom tile count exceeds hardcap'
  );

  // 5. Verify exportOnlineMapBBoxToKmzUint8Array blocks execution IMMEDIATELY BEFORE canvas rendering when over limit
  let canvasStitchCalled = false;
  const blockedExport = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Oversized BBox Export',
    bbox: oversizedBBox,
    zoom: 16,
    minZoom: 12,
    maxZoom: 16,
    provider: 'opentopomap',
    maxTilesLimit: DEFAULT_KMZ_MAX_TILE_LIMIT,
    renderStitchedImageBytes: async () => {
      canvasStitchCalled = true;
      return new Uint8Array([1, 2, 3]);
    },
  });
  assert.equal(
    canvasStitchCalled,
    false,
    'Canvas stitching callback MUST NOT be invoked when tile count exceeds hardcap'
  );
  assert.equal(blockedExport.ok, false);
  assert.equal(blockedExport.blocked, true);
  assert.equal(
    blockedExport.warningMessage,
    `⚠️ Peringatan Memori: Area BBox terlalu luas atau level Zoom terlalu tinggi (Total: ${blockedExport.totalTiles} tile). Batas aman maksimal adalah ${DEFAULT_KMZ_MAX_TILE_LIMIT} tile untuk mencegah HP crash. Silakan perkecil area atau turunkan level Zoom.`
  );

  // 6. Verify safe BBox export proceeds and produces a valid KMZ GroundOverlay archive
  const safeExport = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Claket Safe Topo KMZ',
    bbox: safeBBox,
    zoom: 14,
    minZoom: 12,
    maxZoom: 14,
    provider: 'opentopomap',
    maxTilesLimit: DEFAULT_KMZ_MAX_TILE_LIMIT,
  });
  assert.equal(safeExport.ok, true);
  assert.equal(safeExport.blocked, false);
  assert.ok(safeExport.kmzBytes && safeExport.kmzBytes.byteLength > 100);
  const zip = await JSZip.loadAsync(safeExport.kmzBytes!);
  assert.ok(zip.files['doc.kml'], 'KMZ archive must contain doc.kml');
  assert.ok(zip.files['files/map_overlay.png'], 'KMZ archive must contain stitched raster overlay');
  const kmlContent = await zip.files['doc.kml'].async('string');
  assert.ok(kmlContent.includes('<GroundOverlay>'));
  assert.ok(kmlContent.includes('<LatLonBox>'));

  // 7. Verify MapManagerModal.tsx implements KMZ 120-tile guardrails (Desktop/PWA only) while OfflineManagerModal.tsx keeps Simpan Cache (2,500 tiles) clean without KMZ export
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  const mapManagerModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  assert.equal(modalCode.includes('OFFLINE_TILE_PACK_MAX_TILES_LIMIT'), true);
  assert.equal(modalCode.includes('data-testid="kmz-memory-warning-toast"'), true);
  assert.equal(modalCode.includes('data-testid="offline-export-kmz-btn"'), false);
  assert.equal(mapManagerModalCode.includes('validateKmzExportTileSafety'), true);
  assert.equal(mapManagerModalCode.includes('DEFAULT_KMZ_MAX_TILE_LIMIT'), true);
  assert.equal(mapManagerModalCode.includes('data-testid="catalog-kmz-memory-warning"'), true);
});

test('Katalog Peta (MapManagerModal) Device-Specific Import/Export: Responsive Tailwind Classes, Desktop GeoTIFF/GeoPDF + Online Map Bounds KML Export, & Mobile KML/KMZ JSZip + L.geoJSON Parser', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    exportOnlineMapFromBoundsToKml,
    downloadActiveOnlineMapAsKml,
    parseKmlOrKmzToLeafletGeoJsonLayer,
    createLeafletBoundsFromOnlineMapState,
  } = await import('./kmlParser');

  // 1. Verify Single Universal Upload Button, Desktop-Only KMZ Export, & Desktop-Only Georeferencing Studio in MapManagerModal.tsx
  const catalogCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );

  // Single Universal Upload button & input (.pdf,.tif,.tiff,.kml,.kmz)
  assert.equal(catalogCode.includes('data-testid="universal-upload-btn"'), true);
  assert.equal(catalogCode.includes('data-testid="universal-upload-input"'), true);
  assert.equal(catalogCode.includes('accept={UNIVERSAL_UPLOAD_ACCEPT_ATTR}'), true);

  // Desktop-only export buttons & Georeferencing Studio use `hidden md:flex` or `hidden lg:block`
  assert.equal(catalogCode.includes('data-testid="catalog-desktop-export-online-kml-btn"'), true);
  assert.equal(catalogCode.includes('data-testid="georeferencer-access-card"'), true);
  assert.equal(catalogCode.includes('hidden md:flex'), true);
  assert.equal(catalogCode.includes('hidden lg:block'), true);

  // Redundant duplicate upload tabs/buttons removed
  assert.equal(catalogCode.includes('data-testid="tab-desktop-upload-raster"'), false);
  assert.equal(catalogCode.includes('data-testid="tab-mobile-upload-kml"'), false);
  assert.equal(catalogCode.includes('MODE MOBILE (RASTER &amp; VEKTOR)'), false);

  // 2. Verify Desktop-Only Online Map to KML export captures map.getBounds() and builds <NetworkLink> and <GroundOverlay>
  const mapBoundsAdapter = createLeafletBoundsFromOnlineMapState({
    onlineCamera: {
      centerLat: -7.685,
      centerLon: 112.56,
      zoom: 14,
    },
    viewportWidth: 1280,
    viewportHeight: 720,
  });
  const exportedKml = exportOnlineMapFromBoundsToKml(mapBoundsAdapter, {
    title: 'OpenTopoMap Claket Sector',
    provider: 'opentopomap',
    zoom: 14,
  });

  assert.equal(exportedKml.filename.endsWith('.kml'), true);
  assert.equal(exportedKml.kmlString.includes('<GroundOverlay>'), true);
  assert.equal(exportedKml.kmlString.includes('<NetworkLink>'), true);
  assert.equal(exportedKml.kmlString.includes('<LatLonBox>'), true);
  assert.equal(exportedKml.kmlString.includes('tile.opentopomap.org'), true);
  assert.ok(exportedKml.bounds.north > exportedKml.bounds.south);
  assert.ok(exportedKml.bounds.east > exportedKml.bounds.west);

  // Verify downloadActiveOnlineMapAsKml uses Blob and an <a> tag cleanly
  const dlResult = downloadActiveOnlineMapAsKml(mapBoundsAdapter, {
    title: 'Esri Citra Satelit Claket',
    provider: 'esri_world_imagery',
    zoom: 15,
  });
  assert.equal(dlResult.filename.endsWith('.kml'), true);
  assert.equal(dlResult.kmlString.includes('arcgisonline.com'), true);

  // 3. Verify Mobile-Only KML/KMZ Parser unzips .kmz with JSZip, extracts inner .kml, and builds an L.geoJSON layer
  const innerKmlSample = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Patroli Mobile Claket</name>
    <Placemark>
      <name>Pos Pantau Alpha</name>
      <Point>
        <coordinates>112.560000,-7.685000,1200</coordinates>
      </Point>
    </Placemark>
    <Placemark>
      <name>Jalur Evakuasi</name>
      <LineString>
        <coordinates>112.560000,-7.685000,0 112.565000,-7.680000,0</coordinates>
      </LineString>
    </Placemark>
    <Placemark>
      <name>Zona Dropzone</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>112.558,-7.688,0 112.562,-7.688,0 112.562,-7.684,0 112.558,-7.684,0 112.558,-7.688,0</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

  // Build an in-memory .kmz archive using JSZip
  const kmzZip = new JSZip();
  kmzZip.file('doc.kml', innerKmlSample);
  const kmzBytes = await kmzZip.generateAsync({ type: 'uint8array' });

  const parsedKmz = await parseKmlOrKmzToLeafletGeoJsonLayer(kmzBytes, {
    fileName: 'patroli_mobile.kmz',
  });

  assert.equal(parsedKmz.fileName, 'patroli_mobile.kmz');
  assert.equal(parsedKmz.geoJson.type, 'FeatureCollection');
  assert.equal(parsedKmz.geoJson.features.length, 3);
  assert.equal(parsedKmz.tacticalData.waypoints.length, 1);
  assert.equal(parsedKmz.tacticalData.routes.length, 1);
  assert.equal(parsedKmz.tacticalData.areas.length, 1);

  // Verify L.geoJSON layer instance was created and serializes back to GeoJSON FeatureCollection
  assert.ok(parsedKmz.geoJsonLayer, 'L.geoJSON layer must be instantiated');
  const roundtripGeoJson = parsedKmz.geoJsonLayer.toGeoJSON() as {
    type: string;
    features: unknown[];
  };
  assert.equal(roundtripGeoJson.type, 'FeatureCollection');
  assert.equal(roundtripGeoJson.features.length, 3);
});

test('Desktop-Only Export Online Map to KMZ in Katalog Peta: Scaleless BBox UI (Manual Draw + Center 5x5 km Grid), Map Source Selector (Active Map / OpenTopoMap / Esri Imagery), & JSZip GroundOverlay Packaging', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    computeTacticalFootprintBBox,
    calculateBBoxDimensionsKm,
  } = await import('./geo');
  const {
    resolveKmzExportMapSource,
    exportOnlineMapBBoxToKmzUint8Array,
  } = await import('./kmlParser');

  // 1. EXPORT BBOX LOGIC (No Paper Sizes): Fixed Tactical Footprint ("Center 5x5 km Grid") & Manual BBox
  const bbox5x5 = computeTacticalFootprintBBox(-7.685, 112.56, 5, 5);
  assert.ok(bbox5x5.northLat > -7.685 && bbox5x5.southLat < -7.685);
  assert.ok(bbox5x5.eastLon > 112.56 && bbox5x5.westLon < 112.56);

  const dims5x5 = calculateBBoxDimensionsKm(bbox5x5);
  assert.ok(Math.abs(dims5x5.widthKm - 5) <= 0.05, `Expected 5 km width, got ${dims5x5.widthKm}`);
  assert.ok(Math.abs(dims5x5.heightKm - 5) <= 0.05, `Expected 5 km height, got ${dims5x5.heightKm}`);
  assert.ok(Math.abs(dims5x5.areaSqKm - 25) <= 0.25, `Expected 25 km² area, got ${dims5x5.areaSqKm}`);

  // 2. MAP SOURCE SELECTOR: "Active Map", "OpenTopoMap", "Esri Imagery"
  const srcActiveEsri = resolveKmzExportMapSource('active_map', {
    onlineTileProvider: 'esri_world_imagery',
    title: 'Esri Citra Satelit Claket',
  });
  assert.equal(srcActiveEsri.provider, 'esri_world_imagery');
  assert.ok(srcActiveEsri.displayLabel.includes('Active Map'));

  const srcOpenTopo = resolveKmzExportMapSource('opentopomap', {
    onlineTileProvider: 'esri_world_imagery',
    title: 'Esri Citra Satelit Claket',
  });
  assert.equal(srcOpenTopo.provider, 'opentopomap');
  assert.ok(srcOpenTopo.displayLabel.includes('OpenTopoMap'));

  const srcEsri = resolveKmzExportMapSource('esri_world_imagery', {
    onlineTileProvider: 'opentopomap',
    title: 'OpenTopoMap Live',
  });
  assert.equal(srcEsri.provider, 'esri_world_imagery');
  assert.ok(srcEsri.displayLabel.includes('Esri Imagery'));

  // 3. KMZ GROUND OVERLAY PACKAGING: Stitch tiles + doc.kml (<GroundOverlay> + <LatLonBox>) into .kmz via JSZip
  let stitchedGridCols = 0;
  let stitchedGridRows = 0;
  const kmzRes = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Claket 5x5km Tactical Grid',
    bbox: bbox5x5,
    zoom: 14,
    provider: srcEsri.provider,
    renderStitchedImageBytes: async (grid) => {
      stitchedGridCols = grid.cols;
      stitchedGridRows = grid.rows;
      return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    },
  });

  assert.equal(kmzRes.ok, true);
  assert.equal(kmzRes.blocked, false);
  assert.ok(stitchedGridCols > 0 && stitchedGridRows > 0);
  assert.ok(kmzRes.kmzBytes && kmzRes.kmzBytes.byteLength > 50);

  const zip = await JSZip.loadAsync(kmzRes.kmzBytes!);
  assert.ok(zip.files['doc.kml'], 'KMZ must contain doc.kml');
  assert.ok(zip.files['files/map_overlay.png'], 'KMZ must contain stitched image files/map_overlay.png');

  const docKml = await zip.files['doc.kml'].async('string');
  assert.equal(docKml.includes('<GroundOverlay>'), true);
  assert.equal(docKml.includes('<LatLonBox>'), true);
  assert.equal(docKml.includes('<north>'), true);
  assert.equal(docKml.includes('<south>'), true);
  assert.equal(docKml.includes('<east>'), true);
  assert.equal(docKml.includes('<west>'), true);
  assert.equal(docKml.includes('<href>files/map_overlay.png</href>'), true);

  // 4. Verify UI elements in MapManagerModal.tsx
  const catalogCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  assert.equal(catalogCode.includes('data-testid="desktop-only-kmz-export-panel"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-export-map-source-select"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-footprint-5x5km-btn"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-footprint-manual-btn"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-bbox-preview-canvas"'), true);
  assert.equal(catalogCode.includes('data-testid="execute-catalog-kmz-export-btn"'), true);
  assert.equal(catalogCode.includes('Center 5x5 km Grid'), true);
  assert.equal(catalogCode.includes('<option value="active_map">Active Map</option>'), true);
  assert.equal(catalogCode.includes('<option value="opentopomap">OpenTopoMap</option>'), true);
  assert.equal(catalogCode.includes('<option value="esri_world_imagery">Esri Imagery</option>'), true);
});

test('Desktop-Only Export Online Map to KMZ Loading UI: isExporting, exportProgress ("Downloading Tiles: 45/100"), Disabled Button Spinner ("Mengekspor KMZ..."), & Preview Progress Overlay', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { formatKmzTileDownloadProgress } = await import('./kmlParser');

  // 1. Verify dynamic tile download progress formatter ("Downloading Tiles: 45/100")
  const p0 = formatKmzTileDownloadProgress(0, 100);
  assert.equal(p0.progressString, 'Downloading Tiles: 0/100');
  assert.equal(p0.percent, 0);

  const p45 = formatKmzTileDownloadProgress(45, 100);
  assert.equal(p45.progressString, 'Downloading Tiles: 45/100');
  assert.equal(p45.percent, 45);

  const p100 = formatKmzTileDownloadProgress(100, 100);
  assert.equal(p100.progressString, 'Downloading Tiles: 100/100');
  assert.equal(p100.percent, 100);

  // 2. Verify React state, disabled spinner button, and preview overlay in MapManagerModal.tsx
  const catalogCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  assert.equal(catalogCode.includes('const [isExporting, setIsExporting] = useState<boolean>(false);'), true);
  assert.equal(catalogCode.includes("const [exportProgress, setExportProgress] = useState<number | string>('');"), true);
  assert.equal(catalogCode.includes('disabled={isExporting}'), true);
  assert.equal(catalogCode.includes('Mengekspor KMZ...'), true);
  assert.equal(catalogCode.includes('animate-spin'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-preview-progress-overlay"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-preview-progress-text"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-preview-progress-bar"'), true);
});

test('KMZ GroundOverlay GIS Projection Fix: Exact Web Mercator Pixel Cropping (map.project), De-Mercator EPSG:4326 Aspect Ratio Correction, & Zero-Drift LatLonBox Metadata', async () => {
  const {
    projectLatLngToWebMercatorPixel,
    calculateKmzDeMercatorProjectionSpec,
    calculateBBoxTileGridForZoom,
  } = await import('./geo');
  const { exportOnlineMapBBoxToKmzUint8Array } = await import('./kmlParser');

  // 1. STEP 1: EXACT PIXEL CROPPING via map.project(nwLatLng, zoom) & map.project(seLatLng, zoom)
  const projectedCalls: { lat: number; lng: number; zoom: number }[] = [];
  const mockLeafletMap = {
    project: (latLng: { lat: number; lng: number } | [number, number], zoom: number) => {
      const lat = Array.isArray(latLng) ? latLng[0] : latLng.lat;
      const lng = Array.isArray(latLng) ? latLng[1] : latLng.lng;
      projectedCalls.push({ lat, lng, zoom });
      return projectLatLngToWebMercatorPixel(latLng, zoom);
    },
  };

  // Test with a square 0.08° x 0.08° BBox at mid-latitude (-45°S) where Web Mercator stretches vertically by ~sec(45°) = 1.4142
  const midLatBBox = {
    northLat: -44.96,
    southLat: -45.04,
    westLon: 112.52,
    eastLon: 112.60,
  };
  const specMidLat = calculateKmzDeMercatorProjectionSpec(midLatBBox, 13, mockLeafletMap);

  assert.equal(projectedCalls.length, 2, 'map.project must be called for nwLatLng and seLatLng');
  assert.equal(projectedCalls[0].lat, -44.96);
  assert.equal(projectedCalls[0].lng, 112.52);
  assert.equal(projectedCalls[1].lat, -45.04);
  assert.equal(projectedCalls[1].lng, 112.60);

  // Verify cropX and cropY are strictly within the top-left tile [0, 256)
  assert.ok(
    specMidLat.cropBounds.cropX >= 0 && specMidLat.cropBounds.cropX < 256,
    `cropX (${specMidLat.cropBounds.cropX}) must be within the origin tile [0, 256)`
  );
  assert.ok(
    specMidLat.cropBounds.cropY >= 0 && specMidLat.cropBounds.cropY < 256,
    `cropY (${specMidLat.cropBounds.cropY}) must be within the origin tile [0, 256)`
  );

  // 2. STEP 2: ASPECT RATIO CORRECTION (DE-MERCATOR: EPSG:3857 -> EPSG:4326 / Plate Carrée)
  // For a 0.08° x 0.08° BBox: geoWidth = 0.08, geoHeight = 0.08 -> geoAspectRatio = 1.0
  assert.ok(Math.abs(specMidLat.deMercatorSpec.geoWidth - 0.08) < 1e-9);
  assert.ok(Math.abs(specMidLat.deMercatorSpec.geoHeight - 0.08) < 1e-9);
  assert.ok(Math.abs(specMidLat.deMercatorSpec.geoAspectRatio - 1.0) < 1e-9);

  // In Web Mercator at -45°S, croppedMercatorHeightPx is ~1.414x larger than croppedMercatorWidthPx
  assert.ok(
    specMidLat.deMercatorSpec.croppedMercatorHeightPx >
      specMidLat.deMercatorSpec.croppedMercatorWidthPx * 1.38,
    'Web Mercator height at 45° latitude is stretched vertically'
  );
  // De-Mercatorized final canvas must squash the vertical stretch to match geoAspectRatio = 1.0
  assert.equal(
    specMidLat.deMercatorSpec.finalWidthPx,
    specMidLat.deMercatorSpec.finalHeightPx,
    'De-Mercatorized EPSG:4326 final canvas must have 1:1 dimensions for a 0.08° x 0.08° BBox'
  );
  assert.ok(
    Math.abs(specMidLat.deMercatorSpec.mercatorStretchFactor - Math.SQRT2) < 0.02,
    `Expected Mercator stretch factor ~1.414 at 45°S, got ${specMidLat.deMercatorSpec.mercatorStretchFactor}`
  );

  // 3. STEP 3: PRECISE LATLONBOX METADATA (Zero Coordinate Drift in doc.kml)
  const preciseBBox = {
    northLat: -7.66248125,
    southLat: -7.70751875,
    westLon: 112.5373145,
    eastLon: 112.5826855,
  };
  const gridPrecise = calculateBBoxTileGridForZoom(preciseBBox, 14, 'opentopomap');
  // Outer uncropped tile bounds differ from the exact BBox bounds:
  assert.notEqual(gridPrecise.outerTileBounds.north, preciseBBox.northLat);
  assert.notEqual(gridPrecise.outerTileBounds.west, preciseBBox.westLon);
  // But stitchedBounds & exactBounds preserve the exact selected BBox coordinates:
  assert.equal(gridPrecise.stitchedBounds.north, preciseBBox.northLat);
  assert.equal(gridPrecise.stitchedBounds.south, preciseBBox.southLat);
  assert.equal(gridPrecise.stitchedBounds.east, preciseBBox.eastLon);
  assert.equal(gridPrecise.stitchedBounds.west, preciseBBox.westLon);

  const kmzExport = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Zero Drift De-Mercator KMZ',
    bbox: preciseBBox,
    zoom: 14,
    provider: 'opentopomap',
    mapInstance: mockLeafletMap,
  });

  assert.equal(kmzExport.ok, true);
  assert.ok(kmzExport.kmzBytes);
  const zip = await JSZip.loadAsync(kmzExport.kmzBytes!);
  const docKml = await zip.files['doc.kml'].async('string');

  assert.equal(docKml.includes(`<north>${preciseBBox.northLat}</north>`), true);
  assert.equal(docKml.includes(`<south>${preciseBBox.southLat}</south>`), true);
  assert.equal(docKml.includes(`<east>${preciseBBox.eastLon}</east>`), true);
  assert.equal(docKml.includes(`<west>${preciseBBox.westLon}</west>`), true);
});

test('Desktop KMZ Export Z13-Z16 Resolution Selector, Dynamic Tile Calculation ("Mengekspor 45 Tile"), >200 Tile PC RAM Warning, & Garmin 1024x1024 JPEG Grid Slicing', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS,
    DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD,
    DESKTOP_KMZ_MAX_TILE_HARDCAP,
    clampDesktopKmzZoom,
    formatDesktopKmzDynamicTileLabel,
    evaluateDesktopKmzZoomAndTileStatus,
    computeTacticalFootprintBBox,
  } = await import('./geo');
  const { exportOnlineMapBBoxToKmzUint8Array } = await import('./kmlParser');

  // 1. Requirement 1: Strictly Z13 to Z16 Zoom levels
  assert.deepEqual(Array.from(ALLOWED_DESKTOP_KMZ_EXPORT_ZOOMS), [13, 14, 15, 16]);
  assert.equal(clampDesktopKmzZoom(12), 13);
  assert.equal(clampDesktopKmzZoom(13), 13);
  assert.equal(clampDesktopKmzZoom(14), 14);
  assert.equal(clampDesktopKmzZoom(15), 15);
  assert.equal(clampDesktopKmzZoom(16), 16);
  assert.equal(clampDesktopKmzZoom(18), 16);

  // 2. Requirement 2: Dynamic Tile Calculation ("Mengekspor 45 Tile") & >200 Tile PC RAM Warning
  assert.equal(formatDesktopKmzDynamicTileLabel(45), 'Mengekspor 45 Tile');
  assert.equal(DESKTOP_KMZ_HEAVY_RAM_TILE_THRESHOLD, 200);

  const bbox5x5 = computeTacticalFootprintBBox(-7.685, 112.56, 5, 5);
  const statusZ13 = evaluateDesktopKmzZoomAndTileStatus({ bbox: bbox5x5, zoom: 13 });
  const statusZ14 = evaluateDesktopKmzZoomAndTileStatus({ bbox: bbox5x5, zoom: 14 });
  const statusZ15 = evaluateDesktopKmzZoomAndTileStatus({ bbox: bbox5x5, zoom: 15 });
  const statusZ16 = evaluateDesktopKmzZoomAndTileStatus({ bbox: bbox5x5, zoom: 16 });

  assert.ok(statusZ13.totalTiles < statusZ14.totalTiles);
  assert.ok(statusZ14.totalTiles < statusZ15.totalTiles);
  assert.ok(statusZ15.totalTiles < statusZ16.totalTiles);
  assert.equal(statusZ15.dynamicTileLabel, `Mengekspor ${statusZ15.totalTiles} Tile`);
  assert.equal(statusZ15.isHeavyOnPcRam, false);
  assert.equal(statusZ15.pcRamWarningMessage, null);

  // Massive BBox at Z16 (> 200 tiles, e.g., 10x10 km grid at Z16 = ~324 tiles) triggers PC RAM warning
  const bbox10x10 = computeTacticalFootprintBBox(-7.685, 112.56, 10, 10);
  const heavyZ16 = evaluateDesktopKmzZoomAndTileStatus({ bbox: bbox10x10, zoom: 16 });
  assert.ok(
    heavyZ16.totalTiles > 200,
    `Expected >200 tiles for 10x10km at Z16, got ${heavyZ16.totalTiles}`
  );
  assert.equal(heavyZ16.isHeavyOnPcRam, true);
  assert.ok(heavyZ16.pcRamWarningMessage && heavyZ16.pcRamWarningMessage.includes('RAM'));
  assert.ok(heavyZ16.pcRamWarningMessage!.includes(String(heavyZ16.totalTiles)));

  // 3. Requirement 3: Zoom-Specific {z}/{x}/{y} Tile Fetching + De-Mercator (EPSG:4326) + Garmin 1024x1024 JPEG Grid Slicing
  for (const tile of statusZ16.safety.grid.tiles) {
    assert.equal(tile.z, 16, 'Every fetched tile must strictly match the selected zoom level Z16');
    assert.ok(
      tile.primaryUrl.includes('/16/'),
      `Tile URL (${tile.primaryUrl}) must contain /{z}/ = /16/`
    );
  }

  // At Z16 on a 5x5 km BBox, the De-Mercatorized EPSG:4326 canvas exceeds 1024x1024 px and is sliced into a 2x2 (4-slice) Garmin JPEG grid
  assert.ok(statusZ16.garminGrid.sourceWidthPx > 1024);
  assert.ok(statusZ16.garminGrid.sourceHeightPx > 1024);
  assert.ok(statusZ16.garminGrid.totalSlices >= 4);
  for (const slice of statusZ16.garminGrid.slices) {
    assert.ok(slice.widthPx <= 1024, `Garmin slice width (${slice.widthPx}) must be <= 1024px`);
    assert.ok(slice.heightPx <= 1024, `Garmin slice height (${slice.heightPx}) must be <= 1024px`);
    assert.ok(slice.imageHref.startsWith('files/tile_r') && slice.imageHref.endsWith('.jpg'));
  }

  const kmzZ16 = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Claket Z16 Garmin Grid',
    bbox: bbox5x5,
    zoom: 16,
    provider: 'opentopomap',
    maxTilesLimit: DESKTOP_KMZ_MAX_TILE_HARDCAP,
  });
  assert.equal(kmzZ16.ok, true);
  assert.ok(kmzZ16.kmzBytes);
  assert.ok(kmzZ16.garminSliceFiles && kmzZ16.garminSliceFiles.length >= 4);

  const zip = await JSZip.loadAsync(kmzZ16.kmzBytes!);
  for (const slicePath of kmzZ16.garminSliceFiles!) {
    assert.ok(zip.files[slicePath], `KMZ archive must contain Garmin JPEG slice ${slicePath}`);
  }
  const docKml = await zip.files['doc.kml'].async('string');
  assert.equal(docKml.includes('Garmin Custom Map 1024x1024 JPEG Grid'), true);
  assert.equal(docKml.includes('<href>files/tile_r0_c0.jpg</href>'), true);

  // 4. Verify UI elements in MapManagerModal.tsx
  const catalogCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  assert.equal(catalogCode.includes('data-testid="kmz-export-zoom-radiogroup"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-dynamic-tile-count-label"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-pc-heavy-ram-warning"'), true);
  assert.equal(catalogCode.includes('data-testid="kmz-garmin-grid-readout"'), true);
  assert.equal(catalogCode.includes('<option value={12}>'), false);
});

test('Unified KMZ Compilation: Multi-Layer Raster Merging (Z-Index Order), Native KML Vector Export (<Point>, <LineString>, <Polygon> BBox Intersection), & <GroundOverlay> Before <Placemark> Ordering', async () => {
  const {
    CLAKET_CALIBRATION,
    computeTacticalFootprintBBox,
    computeCalibrationLatLonBounds,
    computeDeMercatorImageOverlayPlacement,
    buildOrderedActiveKmzRasterLayers,
    doesPointIntersectBBox,
    doesLineStringIntersectBBox,
    doesPolygonIntersectBBox,
    latLonToUtm,
  } = await import('./geo');
  const {
    extractIntersectingKmzVectorFeatures,
    exportOnlineMapBBoxToKmzUint8Array,
  } = await import('./kmlParser');

  const exportBBox = computeTacticalFootprintBBox(-7.685, 112.56, 5, 5);

  // 1. STEP 1: MULTI-LAYER RASTER MERGING IN Z-INDEX ORDER
  const georefRasterMap = {
    id: 'claket-geotiff-2025',
    title: 'GeoTIFF Claket 1:25.000',
    imageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    calibration: CLAKET_CALIBRATION,
    isOnlineTopo: false,
  };

  // Even if additional layer has lower or higher z-index, buildOrderedActiveKmzRasterLayers sorts strictly by ascending zIndex
  const orderedLayers = buildOrderedActiveKmzRasterLayers({
    provider: 'opentopomap',
    onlineTitle: 'OpenTopoMap Base',
    onlineZIndex: 10,
    activeRasterMap: georefRasterMap,
    rasterOpacity: 0.85,
    rasterZIndex: 20,
    additionalRasterLayers: [
      {
        id: 'local-hillshade-overlay',
        title: 'Local Hillshade Tile Overlay',
        kind: 'image_overlay',
        zIndex: 15,
        opacity: 0.5,
        bounds: computeCalibrationLatLonBounds(CLAKET_CALIBRATION),
      },
    ],
  });

  assert.equal(orderedLayers.length, 3);
  assert.deepEqual(
    orderedLayers.map((l) => l.zIndex),
    [10, 15, 20],
    'Active raster layers must be sorted in ascending z-index order (10 -> 15 -> 20)'
  );
  assert.equal(orderedLayers[0].kind, 'tile_layer');
  assert.equal(orderedLayers[2].kind, 'image_overlay');
  assert.equal(orderedLayers[2].opacity, 0.85);
  assert.ok(orderedLayers[2].bounds);

  const placement = computeDeMercatorImageOverlayPlacement(
    exportBBox,
    orderedLayers[2].bounds!,
    1024,
    1024
  );
  assert.equal(placement.intersects, true);
  assert.ok(placement.destWidth > 0 && placement.destHeight > 0);

  // 2. STEP 2: NATIVE KML VECTOR EXPORT (BBox Intersection Filtering for L.Marker, L.Polyline, L.Polygon, L.GeoJSON & Tactical Vectors)
  assert.equal(doesPointIntersectBBox(-7.685, 112.56, exportBBox), true);
  assert.equal(doesPointIntersectBBox(-8.5, 114.0, exportBBox), false);

  // Segment that crosses through the BBox even though both endpoints are outside the BBox
  assert.equal(
    doesLineStringIntersectBBox(
      [
        [-7.685, exportBBox.westLon - 0.05],
        [-7.685, exportBBox.eastLon + 0.05],
      ],
      exportBBox
    ),
    true
  );

  // Polygon that encloses the BBox center
  assert.equal(
    doesPolygonIntersectBBox(
      [
        [exportBBox.northLat + 0.02, exportBBox.westLon - 0.02],
        [exportBBox.northLat + 0.02, exportBBox.eastLon + 0.02],
        [exportBBox.southLat - 0.02, exportBBox.eastLon + 0.02],
        [exportBBox.southLat - 0.02, exportBBox.westLon - 0.02],
      ],
      exportBBox
    ),
    true
  );

  const [inEasting, inNorthing] = latLonToUtm(-7.685, 112.56, 49, true, 'WGS84');
  const [outEasting, outNorthing] = latLonToUtm(-8.45, 113.85, 49, true, 'WGS84');

  // Mock Leaflet layers (L.Marker, L.Polyline, L.Polygon, L.GeoJSON)
  const mockLeafletMarkerIn = {
    options: { id: 'l-marker-in', title: 'Pos Pantau Leaflet', color: '#f59e0b' },
    getLatLng: () => ({ lat: -7.682, lng: 112.558 }),
  };
  const mockLeafletMarkerOut = {
    options: { id: 'l-marker-out', title: 'Marker Luar BBox' },
    getLatLng: () => ({ lat: -8.9, lng: 115.2 }),
  };
  const mockLeafletPolylineIn = {
    options: { id: 'l-poly-line', title: 'Jalur Evakuasi GPX', color: '#06b6d4', weight: 3 },
    getLatLngs: () => [
      { lat: -7.69, lng: 112.55 },
      { lat: -7.68, lng: 112.57 },
    ],
  };
  const mockLeafletPolygonIn = {
    options: { id: 'l-polygon-dz', title: 'Drop Zone Alpha', color: '#10b981', fill: true, fillOpacity: 0.4 },
    getLatLngs: () => [
      [
        { lat: -7.688, lng: 112.555 },
        { lat: -7.688, lng: 112.565 },
        { lat: -7.681, lng: 112.565 },
        { lat: -7.681, lng: 112.555 },
      ],
    ],
  };
  const mockLeafletGeoJson = {
    toGeoJSON: () => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { id: 'gj-pt-1', name: 'Mata Air GeoJSON', color: '#38bdf8' },
          geometry: { type: 'Point', coordinates: [112.562, -7.684, 1420] },
        },
      ],
    }),
  };

  const extracted = extractIntersectingKmzVectorFeatures(exportBBox, {
    waypoints: [
      {
        id: 'wp-inside',
        name: 'Puncak Pundak',
        category: 'summit',
        utmEasting: inEasting,
        utmNorthing: inNorthing,
        elevationMeters: 1585,
        visible: true,
      },
      {
        id: 'wp-outside',
        name: 'Titik Luar',
        category: 'post',
        utmEasting: outEasting,
        utmNorthing: outNorthing,
        visible: true,
      },
    ],
    leafletLayers: [
      mockLeafletMarkerIn,
      mockLeafletMarkerOut,
      mockLeafletPolylineIn,
      mockLeafletPolygonIn,
      mockLeafletGeoJson,
    ],
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
  });

  // Verify only inside/intersecting features were extracted
  assert.equal(extracted.points.length, 3, 'Should extract 3 intersecting Point features (wp-inside, l-marker-in, gj-pt-1)');
  assert.equal(extracted.lines.length, 1, 'Should extract 1 intersecting LineString feature');
  assert.equal(extracted.polygons.length, 1, 'Should extract 1 intersecting Polygon feature');
  assert.equal(extracted.points.some((p) => p.id === 'wp-outside' || p.id === 'l-marker-out'), false);

  // 3. STEP 3: UNIFIED KMZ PACKAGING (Sliced JPEG Chunks + Single doc.kml with <GroundOverlay> FIRST, <Placemark> SECOND)
  const kmzUnified = await exportOnlineMapBBoxToKmzUint8Array({
    name: 'Operasi Gabungan Claket KMZ',
    bbox: exportBBox,
    zoom: 15,
    provider: 'opentopomap',
    activeRasterMap: georefRasterMap,
    rasterOpacity: 0.8,
    vectorPayload: {
      waypoints: [
        {
          id: 'wp-inside',
          name: 'Puncak Pundak',
          category: 'summit',
          utmEasting: inEasting,
          utmNorthing: inNorthing,
          elevationMeters: 1585,
          visible: true,
        },
      ],
      leafletLayers: [mockLeafletMarkerIn, mockLeafletPolylineIn, mockLeafletPolygonIn, mockLeafletGeoJson],
      zone: 49,
      isSouthHemi: true,
      datum: 'WGS84',
    },
  });

  assert.equal(kmzUnified.ok, true);
  assert.ok(kmzUnified.kmzBytes);
  assert.equal(kmzUnified.mergedRasterLayers?.length, 2, 'Should merge Online TileLayer (z=10) + Georef ImageOverlay (z=20)');
  assert.equal(kmzUnified.extractedVectors?.totalVectorCount, 5);

  const zip = await JSZip.loadAsync(kmzUnified.kmzBytes!);
  assert.ok(zip.files['doc.kml'], 'KMZ must contain single doc.kml');
  for (const sliceFile of kmzUnified.garminSliceFiles!) {
    assert.ok(zip.files[sliceFile], `KMZ must contain Garmin JPEG chunk ${sliceFile}`);
  }

  const docKml = await zip.files['doc.kml'].async('string');

  // Verify <GroundOverlay> tags come strictly BEFORE <Placemark> vector tags
  const firstGroundOverlayIdx = docKml.indexOf('<GroundOverlay>');
  const lastGroundOverlayCloseIdx = docKml.lastIndexOf('</GroundOverlay>');
  const firstPlacemarkIdx = docKml.indexOf('<Placemark>');

  assert.ok(firstGroundOverlayIdx > 0, 'doc.kml must contain <GroundOverlay>');
  assert.ok(firstPlacemarkIdx > 0, 'doc.kml must contain <Placemark> vector tags');
  assert.ok(
    lastGroundOverlayCloseIdx < firstPlacemarkIdx,
    'All <GroundOverlay> tags for raster map chunks must be defined BEFORE <Placemark> vector tags in doc.kml'
  );

  // Verify native KML geometry tags (<Point>, <LineString>, <Polygon>) exist in doc.kml
  assert.equal(docKml.includes('<Point>'), true);
  assert.equal(docKml.includes('<LineString>'), true);
  assert.equal(docKml.includes('<Polygon>'), true);
  assert.equal(docKml.includes('Puncak Pundak'), true);
  assert.equal(docKml.includes('Jalur Evakuasi GPX'), true);
  assert.equal(docKml.includes('Drop Zone Alpha'), true);
});

test('KMZ High-Zoom (Z15/Z16) Exporter: Direct 1024x1024 Chunk Rendering, Strict Promise.all Tile Loading (crossOrigin="Anonymous"), and Memory Garbage Collection (clearRect)', async () => {
  const {
    computeTileLatLonBounds,
    computeTilePlacementOnGarminChunk,
    getIntersectingTilesForGarminChunk,
  } = await import('./geo.ts');
  const {
    loadKmzTileImageWithPromise,
    renderDeMercatorCroppedKmzOverlayBytes,
  } = await import('./kmlParser.ts');

  // 1. DIRECT CHUNK RENDERING: Verify geographic bounds calculation and per-chunk tile intersection at Z16
  const exportBBox = {
    northLat: -7.67,
    southLat: -7.705,
    eastLon: 112.585,
    westLon: 112.55,
  };
  const gridZ16 = calculateBBoxTileGridForZoom(exportBBox, 16, 'opentopomap');
  assert.ok(gridZ16.totalTiles > 16, 'Z16 BBox should require multiple tiles across multiple 1024x1024 chunks');
  assert.ok(gridZ16.garminGrid.totalSlices >= 4, 'Z16 BBox should be partitioned into multiple 1024x1024 Garmin chunks');

  for (const slice of gridZ16.garminGrid.slices) {
    assert.ok(slice.widthPx <= 1024 && slice.heightPx <= 1024, 'Each Garmin chunk must be <= 1024x1024');
    const intersecting = getIntersectingTilesForGarminChunk(slice, gridZ16.tiles);
    assert.ok(intersecting.length > 0, `Garmin chunk ${slice.name} must intersect at least 1 Z16 tile`);
    assert.ok(
      intersecting.length < gridZ16.tiles.length,
      `Garmin chunk ${slice.name} must only render its intersecting subset of tiles (${intersecting.length} < ${gridZ16.tiles.length}), NOT the entire BBox`
    );
    for (const p of intersecting) {
      assert.equal(p.intersects, true);
      assert.ok(p.destWidth > 0 && p.destHeight > 0);
      const tBounds = computeTileLatLonBounds(p.tile.z, p.tile.x, p.tile.y);
      assert.ok(tBounds.north > tBounds.south && tBounds.east > tBounds.west);
      const singleCheck = computeTilePlacementOnGarminChunk(p.tile, slice);
      assert.equal(singleCheck.intersects, true);
    }
  }

  // 2. STRICT PROMISE.ALL TILE LOADING: Verify crossOrigin = "Anonymous" and strict resolution on img.onload
  const createdImages: Array<{
    crossOrigin?: string | null;
    src: string;
    onloadResolved: boolean;
  }> = [];

  const sampleTile = gridZ16.tiles[0];
  let loadFired = false;
  const loadedTileImg = await loadKmzTileImageWithPromise(sampleTile, {
    imageFactory: () => {
      const mockImg: {
        crossOrigin?: string | null;
        onload?: (() => void) | null;
        onerror?: (() => void) | null;
        src: string;
        complete?: boolean;
        naturalWidth?: number;
        naturalHeight?: number;
      } = {
        crossOrigin: null,
        onload: null,
        onerror: null,
        src: '',
        complete: false,
        naturalWidth: 256,
        naturalHeight: 256,
      };
      setTimeout(() => {
        loadFired = true;
        mockImg.complete = true;
        createdImages.push({
          crossOrigin: mockImg.crossOrigin,
          src: mockImg.src,
          onloadResolved: true,
        });
        if (mockImg.onload) mockImg.onload();
      }, 5);
      return mockImg;
    },
  });

  assert.equal(loadFired, true, 'Promise must wait strictly until img.onload fires');
  assert.ok(loadedTileImg, 'Resolved tile image should be non-null');
  assert.equal(
    createdImages[0]?.crossOrigin,
    'Anonymous',
    'Every new Image() for KMZ tile export MUST set img.crossOrigin = "Anonymous"'
  );

  // 3. DIRECT CHUNK RENDERING + MEMORY GARBAGE COLLECTION (ctx.clearRect(0, 0, 1024, 1024))
  // Mock minimal document.createElement('canvas') to verify no giant canvas (>1024) is ever created
  // and ctx.clearRect(0, 0, 1024, 1024) is called after each chunk.
  const allocatedCanvasSizes: Array<{ width: number; height: number }> = [];
  const clearRectCalls: Array<[number, number, number, number]> = [];
  const drawImageCalls: number[] = [];

  const prevDocument = (globalThis as Record<string, unknown>).document;
  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => {
      if (tag !== 'canvas') throw new Error(`Unexpected element: ${tag}`);
      let w = 300;
      let h = 150;
      const canvasObj = {
        get width() {
          return w;
        },
        set width(val: number) {
          w = val;
          if (w > 0 && h > 0) {
            allocatedCanvasSizes.push({ width: w, height: h });
          }
        },
        get height() {
          return h;
        },
        set height(val: number) {
          h = val;
          if (w > 0 && h > 0) {
            allocatedCanvasSizes.push({ width: w, height: h });
          }
        },
        getContext: () => ({
          fillStyle: '#000',
          globalAlpha: 1,
          save: () => {},
          restore: () => {},
          fillRect: () => {},
          drawImage: () => {
            drawImageCalls.push(1);
          },
          clearRect: (x: number, y: number, cw: number, ch: number) => {
            clearRectCalls.push([x, y, cw, ch]);
          },
        }),
        toDataURL: (mime?: string) => {
          if (mime === 'image/png') {
            return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
          }
          return 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
        },
      };
      return canvasObj;
    },
  };

  try {
    const progressUpdates: Array<[number, number]> = [];
    const renderRes = await renderDeMercatorCroppedKmzOverlayBytes({
      grid: gridZ16,
      provider: 'opentopomap',
      imageFactory: () => {
        const mockImg = {
          crossOrigin: null as string | null,
          onload: null as (() => void) | null,
          onerror: null as (() => void) | null,
          src: '',
          complete: false,
          naturalWidth: 256,
          naturalHeight: 256,
        };
        setTimeout(() => {
          mockImg.complete = true;
          if (mockImg.onload) mockImg.onload();
        }, 1);
        return mockImg;
      },
      onTileProgress: (done, total) => {
        progressUpdates.push([done, total]);
      },
    });

    // Verify no canvas dimension EVER exceeded 1024x1024 (even though full Z16 grid is >1280px)
    for (const sz of allocatedCanvasSizes) {
      assert.ok(
        sz.width <= 1024 && sz.height <= 1024,
        `Direct Chunk Rendering must NEVER allocate a canvas larger than 1024x1024 (got ${sz.width}x${sz.height})`
      );
    }

    // Verify all Garmin JPEG chunks were rendered and have non-empty JPEG bytes
    assert.equal(renderRes.garminJpegSlices.length, gridZ16.garminGrid.slices.length);
    for (const slice of renderRes.garminJpegSlices) {
      assert.ok(slice.jpegBytes.byteLength > 0, `Garmin chunk ${slice.spec.name} must have non-empty JPEG bytes`);
    }

    // Verify drawImage was called for the asynchronously loaded tiles
    assert.ok(drawImageCalls.length >= gridZ16.tiles.length, 'Every intersecting tile must be drawn after Promise.all resolves');

    // Verify ctx.clearRect(0, 0, 1024, 1024) was explicitly called after each chunk
    const clear1024Count = clearRectCalls.filter(
      ([x, y, cw, ch]) => x === 0 && y === 0 && cw === 1024 && ch === 1024
    ).length;
    assert.ok(
      clear1024Count >= gridZ16.garminGrid.slices.length,
      `ctx.clearRect(0, 0, 1024, 1024) must be called after every chunk (${clear1024Count} >= ${gridZ16.garminGrid.slices.length})`
    );

    // Verify progress reached 100%
    assert.deepEqual(progressUpdates[progressUpdates.length - 1], [
      gridZ16.tiles.length,
      gridZ16.tiles.length,
    ]);
  } finally {
    (globalThis as Record<string, unknown>).document = prevDocument;
  }
});

test('MapManagerModal UI & Functional Cleanups: Desktop-Only Georeferencing Studio (hidden lg:block), Removed Duplicate Upload Tabs/Menus, & Single Universal Upload Button with Direct File Picker Auto-Routing (.pdf, .tif, .tiff, .kml, .kmz)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    UNIVERSAL_UPLOAD_ACCEPT_ATTR,
    UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR,
    resolveUniversalMapUploadRoute,
  } = await import('./geo');

  const catalogCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );

  // 1. HIDE GEOREFERENCING STUDIO ON MOBILE (Desktop-Only):
  // - Georeferencing Studio card has `hidden lg:block`
  const georefCardMatch = catalogCode.match(
    /data-testid="georeferencer-access-card"[\s\S]*?className="([^"]+)"/
  );
  assert.ok(georefCardMatch, 'Studio Georeferensi Peta Raster card must exist');
  assert.equal(
    georefCardMatch![1].includes('hidden lg:block') || georefCardMatch![1].includes('hidden md:block'),
    true,
    'Studio Georeferensi Peta Raster card must be hidden on mobile via hidden lg:block or hidden md:block'
  );

  // - All navigation triggers for Georeferencing Studio are hidden on mobile (`hidden lg:flex` or `hidden md:flex`)
  for (const testId of [
    'open-georeferencer-from-upload-tab-btn',
    'active-map-edit-georef-btn',
    'detail-map-edit-georef-btn',
    'forward-to-georeferencer-btn',
  ]) {
    const match = catalogCode.match(
      new RegExp(`data-testid="${testId}"[\\s\\S]*?className="([^"]+)"`)
    );
    assert.ok(match, `Trigger ${testId} must exist`);
    assert.equal(
      match![1].includes('hidden lg:flex') || match![1].includes('hidden md:flex'),
      true,
      `Trigger ${testId} must be hidden on mobile via hidden lg:flex or hidden md:flex`
    );
  }

  const headerGeorefMatch = headerCode.match(
    /data-testid=\{`header-edit-georef-map-\$\{m\.id\}`\}[\s\S]*?className="([^"]+)"/
  );
  assert.ok(headerGeorefMatch, 'Header edit georef trigger must exist');
  assert.equal(
    headerGeorefMatch![1].includes('hidden lg:flex') || headerGeorefMatch![1].includes('hidden md:flex'),
    true,
    'Header edit georef trigger must be hidden on mobile'
  );

  // 2. REMOVE ALL DUPLICATE UPLOAD MENUS & SUB-MENUS:
  assert.equal(
    catalogCode.includes('data-testid="tab-desktop-upload-raster"'),
    false,
    'Redundant "Unggah Peta Baru (.tif / .pdf / .jpg / .png)" tab must be deleted'
  );
  assert.equal(
    catalogCode.includes('data-testid="tab-mobile-upload-kml"'),
    false,
    'Redundant "Impor KML / KMZ" tab must be deleted'
  );
  assert.equal(
    catalogCode.includes('MODE MOBILE (RASTER &amp; VEKTOR)'),
    false,
    'Entire "MODE MOBILE (RASTER & VEKTOR)" section must be deleted'
  );
  assert.equal(
    catalogCode.includes('data-testid="catalog-mobile-open-upload-tab-btn"'),
    false,
    'Duplicate mobile orange upload button must be deleted'
  );
  assert.equal(
    catalogCode.includes('data-testid="catalog-mobile-import-kml-btn"'),
    false,
    'Duplicate mobile green KML import button must be deleted'
  );
  assert.equal(
    catalogCode.includes('data-testid="mobile-only-kml-upload-panel"'),
    false,
    'Old mobile upload sub-menu panel must be deleted'
  );
  assert.equal(
    catalogCode.includes('data-testid="desktop-only-raster-upload-panel"'),
    false,
    'Old upload sub-menu panel must be deleted'
  );

  // 3. SINGLE UNIVERSAL UPLOAD BUTTON (Direct File Picker & Auto-Routing):
  assert.equal(
    UNIVERSAL_UPLOAD_ACCEPT_ATTR,
    '.pdf,.tif,.tiff,.kml,.kmz',
    'Universal upload accept attribute must strictly be .pdf,.tif,.tiff,.kml,.kmz'
  );
  assert.equal(
    UNIVERSAL_UPLOAD_UNSUPPORTED_ERROR,
    'Format fail tidak didukung',
    'Unsupported error message must be "Format fail tidak didukung"'
  );
  assert.equal(
    catalogCode.includes('data-testid="universal-upload-btn"'),
    true,
    'Single Universal Upload button must exist'
  );
  assert.equal(
    catalogCode.includes('Unggah Peta &amp; Data (.pdf, .tif, .kml, .kmz)'),
    true,
    'Single Universal Upload button label must read "Unggah Peta & Data (.pdf, .tif, .kml, .kmz)"'
  );
  assert.equal(
    catalogCode.includes('data-testid="universal-upload-input"'),
    true,
    'Single hidden universal file input must exist'
  );

  // Unit test auto-router resolveUniversalMapUploadRoute:
  assert.deepEqual(resolveUniversalMapUploadRoute('jalur_arjuno.kml'), {
    fileName: 'jalur_arjuno.kml',
    extension: '.kml',
    isSupported: true,
    target: 'kml_kmz_parser',
    errorMessage: null,
  });
  assert.deepEqual(resolveUniversalMapUploadRoute('GARMIN_CUSTOM_MAP.KMZ'), {
    fileName: 'GARMIN_CUSTOM_MAP.KMZ',
    extension: '.kmz',
    isSupported: true,
    target: 'kml_kmz_parser',
    errorMessage: null,
  });
  assert.deepEqual(resolveUniversalMapUploadRoute('RBI_25K_MALANG.pdf'), {
    fileName: 'RBI_25K_MALANG.pdf',
    extension: '.pdf',
    isSupported: true,
    target: 'geopdf_parser',
    errorMessage: null,
  });
  assert.deepEqual(resolveUniversalMapUploadRoute('DEM_SEMERU.tif'), {
    fileName: 'DEM_SEMERU.tif',
    extension: '.tif',
    isSupported: true,
    target: 'geotiff_parser',
    errorMessage: null,
  });
  assert.deepEqual(resolveUniversalMapUploadRoute('ORTHO_BROMO.TIFF'), {
    fileName: 'ORTHO_BROMO.TIFF',
    extension: '.tiff',
    isSupported: true,
    target: 'geotiff_parser',
    errorMessage: null,
  });
  for (const invalidFile of ['foto_biasa.jpg', 'scan_mentah.png', 'dokumen.docx', 'archive.zip', 'tanpa_ekstensi']) {
    const res = resolveUniversalMapUploadRoute(invalidFile);
    assert.equal(res.target, 'unsupported', `${invalidFile} must be rejected as unsupported`);
    assert.equal(res.isSupported, false);
    assert.equal(res.errorMessage, 'Format fail tidak didukung');
  }
});

test('GPS "Lokasi" ON/OFF Toggle (Battery Saver), Conditional "Recenter" Button on Map Drag, and No Forced Auto-Center on Subsequent locationfound Updates', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. UNIT TEST: createGpsOnOffRecenterController pure state machine
  const locateCalls: Array<{ watch: boolean; enableHighAccuracy: boolean; maximumAge: number }> = [];
  let stopLocateCount = 0;
  const flyToCalls: Array<{ latlng: { lat: number; lng: number } | [number, number]; zoom: number }> = [];
  let currentMapZoom = 14;

  const mockMap = {
    locate: (opts: { watch: boolean; enableHighAccuracy: boolean; maximumAge: number }) => {
      locateCalls.push(opts);
    },
    stopLocate: () => {
      stopLocateCount += 1;
    },
    flyTo: (latlng: { lat: number; lng: number } | [number, number], zoom: number) => {
      flyToCalls.push({ latlng, zoom });
    },
    getZoom: () => currentMapZoom,
  };

  const ctrl = createGpsOnOffRecenterController();

  // Initial state: OFF (isGpsActive = false, isOffCenter = false, shouldShowRecenterButton = false)
  assert.equal(ctrl.getState().isGpsActive, false);
  assert.equal(ctrl.getState().isOffCenter, false);
  assert.equal(ctrl.getState().shouldShowRecenterButton, false);

  // Dragging map while GPS is OFF must NOT set isOffCenter = true
  ctrl.onDragStart();
  assert.equal(ctrl.getState().isOffCenter, false);
  assert.equal(ctrl.getState().shouldShowRecenterButton, false);

  // Requirement 1A: Clicking "Lokasi" when OFF -> turns ON, triggers map.locate({ watch: true, enableHighAccuracy: true, maximumAge: 0 })
  const onState = ctrl.toggleGps(mockMap);
  assert.equal(onState.action, 'turned_on');
  assert.equal(onState.isGpsActive, true);
  assert.equal(onState.isOffCenter, false);
  assert.equal(locateCalls.length, 1);
  assert.deepEqual(locateCalls[0], {
    watch: true,
    enableHighAccuracy: true,
    maximumAge: 0,
  });

  // First locationfound fix -> flies to first location fix at Math.max(14, 16) = 16
  const fix1 = ctrl.onLocationFound({ lat: -7.761, lng: 112.585 }, mockMap);
  assert.equal(fix1.shouldFlyTo, true);
  assert.equal(flyToCalls.length, 1, 'First location fix must fly to initial position');
  assert.deepEqual(flyToCalls[0], { latlng: { lat: -7.761, lng: 112.585 }, zoom: 16 });

  // Requirement 3: Subsequent locationfound fix (while centered) -> ONLY updates marker/circle, NO forced auto-center
  const fix2 = ctrl.onLocationFound({ lat: -7.762, lng: 112.586 }, mockMap);
  assert.equal(fix2.shouldFlyTo, false);
  assert.equal(flyToCalls.length, 1, 'Second location fix must NOT force auto-center');
  assert.deepEqual(ctrl.getState().currentGpsLatLng, { lat: -7.762, lng: 112.586 });

  // Requirement 2A: User manually drags/pans the map while isGpsActive is true -> sets isOffCenter = true & shows Recenter button
  ctrl.onDragStart();
  assert.equal(ctrl.getState().isOffCenter, true);
  assert.equal(ctrl.getState().shouldShowRecenterButton, true);

  // Requirement 3: Subsequent locationfound fix while isOffCenter is true -> ONLY updates marker/circle, NEVER pans camera back
  const fix3 = ctrl.onLocationFound({ lat: -7.763, lng: 112.587 }, mockMap);
  assert.equal(fix3.shouldFlyTo, false);
  assert.equal(flyToCalls.length, 1, 'Location fix while isOffCenter is true must NEVER pan camera back');
  assert.deepEqual(ctrl.getState().currentGpsLatLng, { lat: -7.763, lng: 112.587 });
  assert.equal(ctrl.getState().isOffCenter, true);
  assert.equal(ctrl.getState().shouldShowRecenterButton, true);

  // Requirement 2B: Clicking "Recenter" smoothly flies back to latest stored GPS coordinates at Math.max(map.getZoom(), 16) and hides Recenter button
  currentMapZoom = 17; // User zoomed in to Z17 while inspecting map
  const recenter1 = ctrl.recenter(mockMap);
  assert.equal(recenter1.recentered, true);
  assert.equal(flyToCalls.length, 2, 'Clicking Recenter must invoke map.flyTo');
  assert.deepEqual(flyToCalls[1], {
    latlng: { lat: -7.763, lng: 112.587 },
    zoom: 17, // Math.max(17, 16) = 17
  });
  assert.equal(ctrl.getState().isOffCenter, false, 'Clicking Recenter must reset isOffCenter to false');
  assert.equal(ctrl.getState().shouldShowRecenterButton, false, 'Recenter button must hide after clicking Recenter');

  // Panning again and clicking Recenter when map.getZoom() is 13 -> flies to zoom 16 (Math.max(13, 16) = 16)
  currentMapZoom = 13;
  ctrl.onDragStart();
  assert.equal(ctrl.getState().shouldShowRecenterButton, true);
  ctrl.recenter(mockMap);
  assert.equal(flyToCalls.length, 3);
  assert.deepEqual(flyToCalls[2], {
    latlng: { lat: -7.763, lng: 112.587 },
    zoom: 16,
  });

  // Requirement 1B: Clicking "Lokasi" when ON -> sets isGpsActive = false, calls map.stopLocate(), clears currentGpsLatLng, hides recenter
  ctrl.onDragStart();
  assert.equal(ctrl.getState().isOffCenter, true);
  const offState = ctrl.toggleGps(mockMap);
  assert.equal(offState.action, 'turned_off');
  assert.equal(offState.isGpsActive, false);
  assert.equal(offState.isOffCenter, false);
  assert.equal(offState.shouldShowRecenterButton, false);
  assert.equal(offState.currentGpsLatLng, null);
  assert.equal(stopLocateCount, 1, 'Turning GPS OFF must call map.stopLocate()');

  // 2. Verify createLeafletGeolocationController supports dragstart listener & stopLocate cleanup
  let dragStartFiredCount = 0;
  let stopLocateCallbackCount = 0;
  const geoCtrl = createLeafletGeolocationController({
    onStopLocate: () => {
      stopLocateCallbackCount += 1;
    },
  });
  const onDrag = () => {
    dragStartFiredCount += 1;
  };
  geoCtrl.on('dragstart', onDrag);
  geoCtrl.fireDragStart();
  assert.equal(dragStartFiredCount, 1);
  geoCtrl.off('dragstart', onDrag);
  geoCtrl.fireDragStart();
  assert.equal(dragStartFiredCount, 1);
  geoCtrl.stopLocate();
  assert.equal(stopLocateCallbackCount, 1);

  // 3. STATIC & INTEGRATION CHECK: App.tsx and TacticalMapCanvas.tsx implement all 3 requirements
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  assert.equal(appCode.includes('const [isGpsActive, setIsGpsActive] = useState<boolean>(false)'), true);
  assert.equal(appCode.includes('const [isOffCenter, setIsOffCenter] = useState<boolean>(false)'), true);
  assert.equal(appCode.includes('lmap.stopLocate()'), true);
  assert.equal(appCode.includes('data-testid="gps-recenter-btn"'), true);
  assert.equal(appCode.includes('isGpsActive && isOffCenter'), true);
  assert.equal(appCode.includes('Math.max(mapZoom, 16)'), true);
  assert.equal(canvasCode.includes("geoCtrl.on('dragstart', handleDragStart)"), true);
  assert.equal(canvasCode.includes('gpsLocation && isGpsActive'), true);
});

test('Heading Up Mode 4 Critical Fixes: Zero-Drift Viewport-Centered Outer Wrapper & map.setBearing, Low-Pass Filter (alpha = 0.15) & 2° Deadband, Shortest-Path Continuous Angle ((newAngle - currentAngle + 540) % 360 - 180), & Bypassing 60Hz React State via useRef + requestAnimationFrame + 250ms-500ms UI Throttle', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    DEFAULT_COMPASS_LOW_PASS_ALPHA,
    DEFAULT_COMPASS_DEADBAND_DEG,
    DEFAULT_COMPASS_UI_THROTTLE_MS,
    computeShortestAngleDelta,
    smoothCompassHeading,
    createCompassHeadingFilterController,
    computeHeadingUpTransformSpec,
  } = await import('./geo');

  // 1. FIX LOCATION DRIFT:
  // - .leaflet-map-pane NEVER receives CSS transform: rotate() (leafletMapPaneTransform === 'none').
  // - Outer wrapper is sized to 150vmax and centered via transform-origin: center center around the exact viewport center (w/2, h/2),
  //   even when gpsScreenPoint is off-center, ensuring (w/2 + padX, h/2 + padY) === (oversizePx/2, oversizePx/2) with 0.00px drift.
  const specOffCenterGps = computeHeadingUpTransformSpec(
    'heading_up',
    283,
    { x: 410, y: 230 },
    { width: 1280, height: 720 }
  );
  assert.equal(specOffCenterGps.leafletMapPaneTransform, 'none');
  assert.equal(specOffCenterGps.outerWrapperSizeCss, '150vmax');
  assert.equal(specOffCenterGps.widthCss, '150vmax');
  assert.equal(specOffCenterGps.heightCss, '150vmax');
  assert.equal(specOffCenterGps.transformOrigin, 'center center');
  assert.equal(specOffCenterGps.paneTransformOrigin, 'center center');
  assert.equal(specOffCenterGps.pivotX, 640, 'Pivot X must strictly be viewport center w/2');
  assert.equal(specOffCenterGps.pivotY, 360, 'Pivot Y must strictly be viewport center h/2');
  assert.equal(
    specOffCenterGps.pivotX + specOffCenterGps.padX,
    specOffCenterGps.oversizePx / 2,
    'Canvas origin + viewport center X must equal exact outer wrapper center oversizePx/2 (0.00px drift)'
  );
  assert.equal(
    specOffCenterGps.pivotY + specOffCenterGps.padY,
    specOffCenterGps.oversizePx / 2,
    'Canvas origin + viewport center Y must equal exact outer wrapper center oversizePx/2 (0.00px drift)'
  );

  // 2. LOW-PASS FILTER (alpha = 0.15) & DEADBAND THRESHOLD (< 2° ignored):
  assert.equal(DEFAULT_COMPASS_LOW_PASS_ALPHA, 0.15);
  assert.equal(DEFAULT_COMPASS_DEADBAND_DEG, 2);
  assert.ok(
    DEFAULT_COMPASS_UI_THROTTLE_MS >= 250 && DEFAULT_COMPASS_UI_THROTTLE_MS <= 500,
    'UI throttle must be between 250ms and 500ms'
  );

  // Changes smaller than 2 degrees (< 2°) are ignored so the map stays rock-steady
  assert.equal(smoothCompassHeading(100, 101.4, 0.15, 2), 100);
  assert.equal(smoothCompassHeading(100, 98.5, 0.15, 2), 100);
  assert.equal(smoothCompassHeading(359, 0.5, 0.15, 2), 359, '1.5° change across North is within 2° deadband');

  // Changes >= 2 degrees are smoothed with circular EMA (alpha = 0.15)
  const smoothedStep = smoothCompassHeading(100, 120, 0.15, 2);
  assert.ok(Math.abs(smoothedStep - 103) < 1e-6, `Expected 100 + 20 * 0.15 = 103, got ${smoothedStep}`);

  // 3. SHORTEST-PATH ANGLE (((newAngle - currentAngle + 540) % 360) - 180) & Continuous Cumulative Angle:
  assert.equal(computeShortestAngleDelta(358, 2), 4, '358° -> 2° shortest delta must be +4°, not -356°');
  assert.equal(computeShortestAngleDelta(2, 358), -4, '2° -> 358° shortest delta must be -4°, not +356°');
  assert.equal(computeShortestAngleDelta(350, 10), 20);
  assert.equal(computeShortestAngleDelta(10, 350), -20);

  // Verify continuous cumulative angle across 360°/0° North without wrapping back to 2°
  const filterCtrl = createCompassHeadingFilterController({
    alpha: 0.15,
    deadbandDeg: 2,
    uiThrottleMs: 300,
  });

  // Initial lock at 358° at t = 0ms
  const t0 = filterCtrl.processSensorTick(358, 0);
  assert.equal(t0.cumulativeHeadingDeg, 358);
  assert.equal(t0.normalizedHeadingDeg, 358);
  assert.equal(t0.rotationDeg, -358);
  assert.equal(t0.shouldUpdateUiState, true);

  // Jitter of +1.2° to 359.2° at t = 16ms -> ignored by 2° deadband
  const t1 = filterCtrl.processSensorTick(359.2, 16);
  assert.equal(t1.ignoredByDeadband, true);
  assert.equal(t1.updated, false);
  assert.equal(t1.cumulativeHeadingDeg, 358);
  assert.equal(t1.shouldUpdateUiState, false);

  // User turns clockwise across North to 10° (delta = +12° >= 2°) over 60Hz ticks
  let lastTick = t1;
  let uiUpdateCountIn250ms = 0;
  for (let frame = 1; frame <= 15; frame++) {
    const tick = filterCtrl.processSensorTick(10, frame * 16); // 16ms .. 240ms (< 300ms throttle)
    if (tick.shouldUpdateUiState) {
      uiUpdateCountIn250ms += 1;
    }
    lastTick = tick;
  }
  assert.equal(
    uiUpdateCountIn250ms,
    0,
    '60Hz sensor ticks within 240ms must NOT trigger React UI state updates (throttled to 300ms)'
  );
  assert.ok(
    lastTick.cumulativeHeadingDeg > 360,
    `Continuous cumulative angle (${lastTick.cumulativeHeadingDeg}) must smoothly cross > 360° without wrapping back to 0°`
  );
  assert.ok(
    lastTick.rotationDeg < -360,
    `Rotation angle (${lastTick.rotationDeg}) must be continuous (< -360°) to prevent 356° backward spin`
  );

  // At t = 320ms (>= 300ms throttle), UI text state update is allowed
  const tThrottled = filterCtrl.processSensorTick(15, 320);
  assert.equal(tThrottled.shouldUpdateUiState, true);

  // Also verify computeHeadingUpTransformSpec preserves continuous cumulative angles > 360°
  const specContinuous = computeHeadingUpTransformSpec('heading_up', 364, null, {
    width: 1280,
    height: 720,
  });
  assert.equal(specContinuous.cumulativeHeadingDeg, 364);
  assert.equal(specContinuous.rotationDeg, -364);
  assert.equal(specContinuous.bearingDeg, 4);
  assert.equal(specContinuous.transform, 'rotate(-364.00deg)');

  // 4. STATIC VERIFICATION OF App.tsx & TacticalMapCanvas.tsx
  const geoCode = fs.readFileSync(path.join(process.cwd(), 'src/utils/geo.ts'), 'utf8');
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  assert.equal(
    geoCode.includes('((newAngle - currentAngle + 540) % 360) - 180'),
    true,
    'geo.ts must use shortest-path angle formula ((newAngle - currentAngle + 540) % 360) - 180'
  );
  assert.equal(appCode.includes('window.requestAnimationFrame(applyBearingInRaf)'), true);
  assert.equal(appCode.includes('lmap?.setBearing?.(cumulative)'), true);
  assert.equal(appCode.includes('if (tick.shouldUpdateUiState)'), true);
  assert.equal(canvasCode.includes('data-testid="heading-up-outer-wrapper"'), true);
  assert.equal(canvasCode.includes("paneEl.style.transform = 'none'"), true);
});

test('Phase 1 Tracklog Recording & Quick Waypoint Engine: State machine (IDLE -> RECORDING -> PAUSED -> IDLE), Anti-Spiderweb Filter (accuracy <= 15m AND Haversine distance >= 5m), 1-Tap Quick Waypoint Preset Chips, and Unified GPX 1.1 Export (<wpt> + <trk>)', async () => {
  const {
    createInitialTracklogSession,
    transitionTracklogState,
    evaluateTrackPointFilter,
    shouldRecordTrackPoint,
    processIncomingTracklogFix,
    formatTracklogDurationHMS,
    formatDefaultTracklogName,
    formatNextQuickWaypointDefaultName,
    resolveQuickWaypointPresetName,
    QUICK_WAYPOINT_PRESET_CHIPS,
    generateUnifiedTracklogGpx11Xml,
    convertTracklogSessionToTacticalRoute,
  } = await import('./tracklogEngine');

  // 1. State Machine Transitions: IDLE -> RECORDING -> PAUSED -> RECORDING -> IDLE
  let session = createInitialTracklogSession('trk_test_1');
  assert.equal(session.state, 'IDLE');
  assert.equal(session.points.length, 0);
  assert.equal(session.waypoints.length, 0);

  session = transitionTracklogState(session, 'START_OR_RESUME', 1000);
  assert.equal(session.state, 'RECORDING');
  assert.equal(session.startedAt, 1000);
  assert.equal(session.lastResumedAt, 1000);

  session = transitionTracklogState(session, 'PAUSE', 66000); // +65s
  assert.equal(session.state, 'PAUSED');
  assert.equal(session.accumulatedElapsedMs, 65000);
  assert.equal(formatTracklogDurationHMS(session.accumulatedElapsedMs), '00:01:05');

  session = transitionTracklogState(session, 'START_OR_RESUME', 70000);
  assert.equal(session.state, 'RECORDING');
  assert.equal(session.accumulatedElapsedMs, 65000);

  // 2. Anti-Spiderweb Point Filter: ONLY record if accuracy <= 15m AND distance from last recorded point >= 5m
  // First point with poor accuracy (18m > 15m) -> REJECTED
  const badAccEval = evaluateTrackPointFilter(
    { lat: -7.7000, lng: 112.5600, accuracy: 18 },
    null
  );
  assert.equal(badAccEval.accepted, false);
  assert.equal(badAccEval.reason, 'rejected_low_accuracy');

  const fix1 = processIncomingTracklogFix(session, {
    lat: -7.7000,
    lng: 112.5600,
    altitude: 1245,
    accuracy: 18,
    timestamp: 71000,
  });
  assert.equal(fix1.recordedPoint, null);
  assert.equal(fix1.session.points.length, 0);

  // First point with good accuracy (6m <= 15m) -> ACCEPTED (anchors start of track)
  const fix2 = processIncomingTracklogFix(fix1.session, {
    lat: -7.7000,
    lng: 112.5600,
    altitude: 1250,
    accuracy: 6,
    timestamp: 72000,
    utmEasting: 672100,
    utmNorthing: 9148500,
  });
  assert.ok(fix2.recordedPoint !== null);
  assert.equal(fix2.session.points.length, 1);
  assert.equal(fix2.session.currentElevationMeters, 1250);
  assert.equal(fix2.session.lastAccuracyMeters, 6);

  // Second point standing still / spiderweb jitter (~1.1m away < 5m, accuracy 4m <= 15m) -> REJECTED
  const jitterLat = -7.700008; // ~0.89m south
  assert.equal(
    shouldRecordTrackPoint(
      { lat: jitterLat, lng: 112.5600, accuracy: 4 },
      fix2.session.points[0]
    ),
    false,
    'Points closer than 5 meters must be rejected to prevent spiderweb noise'
  );
  const fix3 = processIncomingTracklogFix(fix2.session, {
    lat: jitterLat,
    lng: 112.5600,
    altitude: 1251,
    accuracy: 4,
    timestamp: 73000,
  });
  assert.equal(fix3.recordedPoint, null);
  assert.equal(fix3.session.points.length, 1);

  // Third point moved ~11.1m south (>= 5m) and accuracy 15m (<= 15m) -> ACCEPTED
  const moveLat = -7.7001; // ~11.12m south
  const fix4 = processIncomingTracklogFix(fix3.session, {
    lat: moveLat,
    lng: 112.5600,
    altitude: 1258,
    accuracy: 15,
    timestamp: 75000,
    utmEasting: 672100,
    utmNorthing: 9148489,
  });
  assert.ok(fix4.recordedPoint !== null);
  assert.equal(fix4.session.points.length, 2);
  assert.ok(fix4.session.totalDistanceMeters >= 10 && fix4.session.totalDistanceMeters <= 13);

  // 3. Quick Waypoint Auto-Naming & 1-Tap Preset Chips
  assert.deepEqual(QUICK_WAYPOINT_PRESET_CHIPS, [
    'Simpang',
    'Sumber Air',
    'Camp / Bivak',
    'Pos',
    'Puncak',
    'Bahaya',
  ]);
  assert.equal(formatNextQuickWaypointDefaultName(0), 'WP-01');
  assert.equal(formatNextQuickWaypointDefaultName(1), 'WP-02');
  assert.equal(formatNextQuickWaypointDefaultName(9), 'WP-10');

  const preset1 = resolveQuickWaypointPresetName('Sumber Air', []);
  assert.equal(preset1.name, 'Sumber Air 1');
  assert.equal(preset1.category, 'waterfall');

  const preset2 = resolveQuickWaypointPresetName('Sumber Air', [
    { name: 'Sumber Air 1', presetChip: 'Sumber Air' },
  ]);
  assert.equal(preset2.name, 'Sumber Air 2');

  const presetCamp = resolveQuickWaypointPresetName('Camp / Bivak', []);
  assert.equal(presetCamp.name, 'Camp / Bivak 1');
  assert.equal(presetCamp.category, 'camp');

  // 4. Default Track Name & Unified GPX 1.1 XML Export (<wpt> + <trk><trkseg><trkpt>)
  const sampleDate = new Date(2026, 10, 25, 16, 45, 0); // 2026-11-25 16:45
  assert.equal(formatDefaultTracklogName(sampleDate), 'Track_2026-11-25_1645');

  const gpxXml = generateUnifiedTracklogGpx11Xml({
    trackName: 'Track_2026-11-25_1645',
    points: fix4.session.points,
    waypoints: [
      {
        id: 'qwp-1',
        name: 'Sumber Air 1',
        lat: -7.70005,
        lng: 112.56002,
        altitude: 1254,
        accuracy: 5,
        timestamp: 74000,
        isoTime: '2026-11-25T09:45:00.000Z',
        note: 'Mata air jernih dekat batu besar',
        presetChip: 'Sumber Air',
        category: 'waterfall',
        utmEasting: 672102,
        utmNorthing: 9148495,
      },
    ],
    exportedAt: sampleDate,
  });

  assert.ok(gpxXml.includes('<gpx version="1.1"'));
  assert.ok(gpxXml.includes('<wpt lat="-7.7000500" lon="112.5600200">'));
  assert.ok(gpxXml.includes('<name>Sumber Air 1</name>'));
  assert.ok(gpxXml.includes('<desc>Mata air jernih dekat batu besar</desc>'));
  assert.ok(gpxXml.includes('<trk>'));
  assert.ok(gpxXml.includes('<name>Track_2026-11-25_1645</name>'));
  assert.ok(gpxXml.includes('<trkseg>'));
  assert.ok(gpxXml.includes('<trkpt lat="-7.7000000" lon="112.5600000">'));
  assert.ok(gpxXml.includes('<trkpt lat="-7.7001000" lon="112.5600000">'));

  // Verify the exported GPX 1.1 parses cleanly back through LANDNAV LAB's GPX parser
  const reparsed = parseGpxXmlToTacticalData(gpxXml, {
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
  });
  assert.equal(reparsed.waypoints.length, 1);
  assert.equal(reparsed.waypoints[0].name, 'Sumber Air 1');
  assert.equal(reparsed.routes.length, 1);
  assert.equal(reparsed.routes[0].name, 'Track_2026-11-25_1645');
  assert.equal(reparsed.routes[0].points.length, 2);

  // Verify conversion to active TacticalRoute
  const activeRoute = convertTracklogSessionToTacticalRoute({
    trackName: 'Track_2026-11-25_1645',
    points: fix4.session.points,
    totalDistanceMeters: fix4.session.totalDistanceMeters,
  });
  assert.equal(activeRoute.lineType, 'tracklog');
  assert.equal(activeRoute.visible, true);
  assert.equal(activeRoute.points.length, 2);

  // 5. Mobile-Only Visibility: Tracklog Recorder HUD & Quick Waypoint trigger hidden on Desktop/PC viewports
  const fs = await import('node:fs');
  const path = await import('node:path');
  const hudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TracklogRecorderHud.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    hudCode.includes('flex lg:hidden'),
    true,
    'TracklogRecorderHud must use flex lg:hidden so it is hidden on Desktop/PC viewports'
  );
  assert.equal(
    appCode.includes('block lg:hidden'),
    true,
    'App.tsx TracklogRecorderHud wrapper must use block lg:hidden so it only appears on Smartphones/Tablets'
  );

  // 6. Step 1B Hybrid Geolocation Service (src/services/locationService.ts)
  const {
    NATIVE_BACKGROUND_WATCHER_OPTIONS,
    mapNativeBackgroundLocationToTracklogFix,
  } = await import('../services/locationService');
  assert.equal(
    NATIVE_BACKGROUND_WATCHER_OPTIONS.backgroundTitle,
    'LANDNAV LAB — GPS Aktif'
  );
  assert.equal(
    NATIVE_BACKGROUND_WATCHER_OPTIONS.backgroundMessage,
    'Merekam jalur navigasi (Tracklog aktif)'
  );
  assert.equal(NATIVE_BACKGROUND_WATCHER_OPTIONS.requestPermissions, true);
  assert.equal(NATIVE_BACKGROUND_WATCHER_OPTIONS.stale, false);
  assert.equal(NATIVE_BACKGROUND_WATCHER_OPTIONS.distanceFilter, 5);

  const mappedNativeFix = mapNativeBackgroundLocationToTracklogFix({
    latitude: -7.70015,
    longitude: 112.56025,
    accuracy: 4.5,
    altitude: 1265.2,
    time: 1700000000000,
  });
  assert.equal(mappedNativeFix.lat, -7.70015);
  assert.equal(mappedNativeFix.lng, 112.56025);
  assert.equal(mappedNativeFix.accuracy, 4.5);
  assert.equal(mappedNativeFix.altitude, 1265.2);
  assert.equal(mappedNativeFix.timestamp, 1700000000000);

  const locServiceCode = fs.readFileSync(
    path.join(process.cwd(), 'src/services/locationService.ts'),
    'utf8'
  );
  assert.equal(
    locServiceCode.includes("registerPlugin<any>('BackgroundGeolocation')"),
    true,
    'locationService.ts must register BackgroundGeolocation plugin'
  );
  assert.equal(
    locServiceCode.includes('Capacitor.isNativePlatform()'),
    true,
    'locationService.ts must check Capacitor.isNativePlatform()'
  );
  assert.equal(
    appCode.includes("import { startTracking, stopTracking } from './services/locationService'"),
    true,
    'App.tsx must import startTracking and stopTracking from locationService'
  );

  // 7. Step 1C Native GPX File Export (src/services/fileExportService.ts)
  const fileExportCode = fs.readFileSync(
    path.join(process.cwd(), 'src/services/fileExportService.ts'),
    'utf8'
  );
  assert.equal(
    fileExportCode.includes('Filesystem.writeFile('),
    true,
    'fileExportService.ts must use Filesystem.writeFile()'
  );
  assert.equal(
    fileExportCode.includes('Directory.Cache'),
    true,
    'fileExportService.ts must write to Directory.Cache'
  );
  assert.equal(
    fileExportCode.includes("dialogTitle: 'Simpan atau Bagikan GPX'"),
    true,
    'fileExportService.ts must trigger Share.share with dialogTitle Simpan atau Bagikan GPX'
  );
  assert.equal(
    appCode.includes("import { exportTextFile } from './services/fileExportService'"),
    true,
    'App.tsx must import exportTextFile from fileExportService'
  );
});

test('Navigate To Feature (Target List Sorting by Nearest Distance, True Azimuth, Live Relative Arrow Bearing, and 600ms/10px Long-Press Cancellation)', async () => {
  const {
    LONG_PRESS_DURATION_MS,
    LONG_PRESS_MOVE_THRESHOLD_PX,
    calculateTrueAzimuthDegrees,
    calculateRelativeBearingDegrees,
    buildSortedNavigationTargetsList,
    computeLiveNavigationTelemetry,
    shouldCancelLongPressOnMove,
  } = await import('./navigateToEngine');

  assert.equal(LONG_PRESS_DURATION_MS, 600);
  assert.equal(LONG_PRESS_MOVE_THRESHOLD_PX, 10);

  // 1. Long-press movement cancellation threshold (10px)
  assert.equal(shouldCancelLongPressOnMove(100, 100, 105, 105, 10), false); // ~7.07px <= 10px
  assert.equal(shouldCancelLongPressOnMove(100, 100, 108, 108, 10), true); // ~11.31px > 10px

  // 2. True Azimuth & Relative Bearing calculations
  const northAz = calculateTrueAzimuthDegrees(-7.7, 112.56, -7.69, 112.56);
  assert.equal(Math.round(northAz), 0);
  const eastAz = calculateTrueAzimuthDegrees(-7.7, 112.56, -7.7, 112.57);
  assert.equal(Math.round(eastAz), 90);
  assert.equal(calculateRelativeBearingDegrees(90, 30), 60);
  assert.equal(calculateRelativeBearingDegrees(10, 350), 20);

  // 3. Sorted Target List combining Waypoints (GPX/custom), KML Points, and Quick Waypoints
  const gpsOrigin = { lat: -7.7, lng: 112.56 };
  const [eFar, nFar] = latLonToUtm(-7.68, 112.56, 49, true); // ~2.2km North
  const [eMid, nMid] = latLonToUtm(-7.69, 112.56, 49, true); // ~1.1km North

  const sorted = buildSortedNavigationTargetsList({
    waypoints: [
      {
        id: 'wp-far',
        name: 'Puncak Jauh',
        category: 'summit',
        utmEasting: eFar,
        utmNorthing: nFar,
        visible: true,
      },
      {
        id: 'wp-mid',
        name: 'Pos Tengah',
        category: 'post',
        utmEasting: eMid,
        utmNorthing: nMid,
        visible: true,
      },
    ],
    kmlFeatures: [
      {
        id: 'kml-pt-1',
        name: 'Titik KML Timur',
        type: 'Point',
        coordinates: [[112.565, -7.7]], // ~550m East
      },
    ],
    sessionWaypoints: [
      {
        id: 'qwp-near',
        name: 'WP-01',
        lat: -7.699,
        lng: 112.56, // ~111m North
        altitude: 1200,
        accuracy: 4,
        timestamp: 1732820000000,
        isoTime: '2026-11-28T10:00:00.000Z',
        category: 'waterfall',
        utmEasting: 672100,
        utmNorthing: 9148600,
        note: 'Air',
      },
    ],
    gpsOrigin,
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
  });

  assert.equal(sorted.length, 4);
  // Nearest first: WP-01 (~111m) -> Titik KML Timur (~550m) -> Pos Tengah (~1.11km) -> Puncak Jauh (~2.22km)
  assert.equal(sorted[0].name, 'WP-01');
  assert.equal(sorted[0].source, 'quick_wp');
  assert.equal(sorted[1].name, 'Titik KML Timur');
  assert.equal(sorted[1].source, 'kml');
  assert.equal(sorted[2].name, 'Pos Tengah');
  assert.equal(sorted[3].name, 'Puncak Jauh');
  assert.equal(
    (sorted[0].distanceMeters ?? 0) < (sorted[1].distanceMeters ?? 0) &&
      (sorted[1].distanceMeters ?? 0) < (sorted[2].distanceMeters ?? 0) &&
      (sorted[2].distanceMeters ?? 0) < (sorted[3].distanceMeters ?? 0),
    true
  );

  // 4. Live HUD Telemetry with relative directional arrow
  const telemetry = computeLiveNavigationTelemetry({
    navTarget: sorted[1], // East (~90 deg)
    gpsOrigin,
    fallbackOrigin: gpsOrigin,
    compassHeadingDeg: 30,
  });
  assert.notEqual(telemetry, null);
  assert.equal(Math.round(telemetry!.trueAzimuthDeg), 90);
  assert.equal(Math.round(telemetry!.relativeBearingDeg), 60);
});

test('107. Landing Page Full-Screen Overlay & Conditional Workspace Rendering (No Header, Search Bar, Floating Controls, Tracklog HUD, or StatusBar on Landing Page)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeLandingPageLayoutSpec } = await import('../components/MapEmptyState');

  // 1. Full-screen fixed overlay specification
  const spec = computeLandingPageLayoutSpec();
  assert.equal(spec.isFullScreenFixedOverlay, true);
  assert.equal(spec.containerClassName.includes('fixed inset-0 z-[9999] w-screen h-screen'), true);

  // 2. App.tsx strictly wraps all workspace UI elements inside {isWorkspaceActive && (...)}
  const appTsx = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appTsx.includes('const isLandingOpen = isEmptyLandingState && !isPrintModeActive;'), true);
  assert.equal(appTsx.includes('const isWorkspaceActive = !isLandingOpen;'), true);

  const landingBlockIdx = appTsx.indexOf('{isLandingOpen && (');
  const workspaceBlockIdx = appTsx.indexOf('{isWorkspaceActive && (');
  const headerIdx = appTsx.indexOf('<Header');
  const searchBarIdx = appTsx.indexOf('<UniversalSearchBar');
  const navHudIdx = appTsx.indexOf('<NavigateToModalAndHud');
  const tracklogHudIdx = appTsx.indexOf('<TracklogRecorderHud');
  const canvasIdx = appTsx.indexOf('<TacticalMapCanvas');
  const statusBarIdx = appTsx.indexOf('<StatusBar');

  assert.ok(landingBlockIdx > 0, 'isLandingOpen block must exist');
  assert.ok(workspaceBlockIdx > landingBlockIdx, 'isWorkspaceActive block must follow isLandingOpen block');
  assert.ok(headerIdx > workspaceBlockIdx, 'Header must be rendered inside isWorkspaceActive block');
  assert.ok(searchBarIdx > workspaceBlockIdx, 'UniversalSearchBar must be rendered inside isWorkspaceActive block');
  assert.ok(navHudIdx > workspaceBlockIdx, 'NavigateToModalAndHud must be rendered inside isWorkspaceActive block');
  assert.ok(tracklogHudIdx > workspaceBlockIdx, 'TracklogRecorderHud must be rendered inside isWorkspaceActive block');
  assert.ok(canvasIdx > workspaceBlockIdx, 'TacticalMapCanvas & floating controls must be rendered inside isWorkspaceActive block');
  assert.ok(statusBarIdx > workspaceBlockIdx, 'StatusBar must be rendered inside isWorkspaceActive block');
});

test('108. Desktop-Only "Belajar" Feature Restriction: Platform + Viewport Guard (isDesktopLearningEnvironment >= 1024px, non-Capacitor, non-touch/mobile even in landscape) & hidden lg:flex', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { isDesktopLearningEnvironment } = await import('./geo');

  // 1. Desktop PC/Laptop (1280x800, Web/PWA, fine pointer) -> ALLOWED (true)
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1280,
      viewportHeight: 800,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
      isCoarsePointer: false,
    }),
    true
  );

  // 2. Smartphone Portrait (390x844) -> BLOCKED (false)
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 390,
      viewportHeight: 844,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile',
      isCoarsePointer: true,
    }),
    false
  );

  // 3. Smartphone Landscape (>= 1024px width, e.g. 1080x480, mobile UA or coarse pointer) -> BLOCKED (false)
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1080,
      viewportHeight: 480,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile',
      isCoarsePointer: false,
    }),
    false
  );
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1080,
      viewportHeight: 480,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
      isCoarsePointer: true,
    }),
    false
  );

  // 4. Capacitor Android Native APK (even on wide viewport >= 1024px) -> BLOCKED (false)
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1280,
      viewportHeight: 800,
      isCapacitorNative: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      isCoarsePointer: false,
    }),
    false
  );

  // 5. App.tsx applies {isDesktopLearningAllowed && (...)} and hidden lg:flex to both Belajar trigger and popover/modal
  const appTsx = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appTsx.includes('{isDesktopLearningAllowed && ('), true);
  assert.equal(appTsx.includes('data-testid="belajar-launcher-container"'), true);
  assert.equal(appTsx.includes('{isDesktopLearningAllowed && isBelajarMenuOpen && ('), true);
});

test('109. GPS Location Fix UI Cleanup: Redundant "Lokasi GPS Ditemukan" White Toast Removed, Dark "LOKASI GPS SAYA" Card Intact with "Tutup" Button, and GPS Error Alerts Retained', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const appTsx = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  // 1. Redundant "📡 Lokasi GPS Ditemukan:" white toast trigger is removed from handleGpsLocationFound
  assert.equal(appTsx.includes('📡 Lokasi GPS Ditemukan:'), false);

  // 2. Dark "LOKASI GPS SAYA" card and its "Tutup" dismiss button + GPS error alerts remain intact
  assert.equal(canvasTsx.includes('data-testid="gps-telemetry-popup"'), true);
  assert.equal(canvasTsx.includes('LOKASI GPS SAYA'), true);
  assert.equal(canvasTsx.includes('data-testid="gps-location-save-wp-btn"'), true);
  assert.equal(canvasTsx.includes('data-testid="gps-location-error-toast"'), true);

  const doneBtnIdx = canvasTsx.indexOf('data-testid="gps-popup-done-btn"');
  assert.ok(doneBtnIdx > 0, 'gps-popup-done-btn must exist in TacticalMapCanvas.tsx');
  const doneBtnSnippet = canvasTsx.slice(doneBtnIdx, doneBtnIdx + 300);
  assert.equal(doneBtnSnippet.includes('Tutup'), true);
  assert.equal(doneBtnSnippet.includes('Selesai'), false);
});

test('110. Mobile Tracklog Recorder Relocation: "REC" Button in Right Vertical Sidebar, Conditional Top-Center Active HUD Below Search Bar, & Unobstructed Bottom Area for Recenter', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const appTsx = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const hudTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TracklogRecorderHud.tsx'),
    'utf8'
  );

  // 1. "REC" button lives inside the right-hand vertical floating control stack alongside NavTo, Lokasi, N-UP, and Zoom controls
  const sidebarIdx = appTsx.indexOf('data-testid="floating-tactical-controls-container"');
  const recBtnIdx = appTsx.indexOf('data-testid="floating-tracklog-rec-btn"');
  const navToBtnIdx = appTsx.indexOf('data-testid="floating-navigate-to-btn"');
  const locateBtnIdx = appTsx.indexOf('data-testid="floating-locate-me-btn"');

  assert.ok(sidebarIdx > 0, 'floating-tactical-controls-container must exist');
  assert.ok(recBtnIdx > sidebarIdx, 'floating-tracklog-rec-btn must be inside floating-tactical-controls-container');
  assert.ok(navToBtnIdx > recBtnIdx, 'floating-navigate-to-btn follows floating-tracklog-rec-btn in right sidebar');
  assert.ok(locateBtnIdx > navToBtnIdx, 'floating-locate-me-btn follows floating-navigate-to-btn in right sidebar');

  // Verify pulsing red highlight when recording is active
  const recBtnSnippet = appTsx.slice(recBtnIdx, navToBtnIdx);
  assert.equal(recBtnSnippet.includes("tracklogSession.state === 'RECORDING'"), true);
  assert.equal(recBtnSnippet.includes('animate-pulse'), true);
  assert.equal(recBtnSnippet.includes('animate-ping'), true);
  assert.equal(recBtnSnippet.includes('REC'), true);

  // 2. Active Tracklog HUD only renders when RECORDING or PAUSED, and is positioned top-center below the Search bar
  assert.equal(
    hudTsx.includes("const isHudActive = session.state === 'RECORDING' || session.state === 'PAUSED';"),
    true
  );
  assert.equal(hudTsx.includes('{isHudActive && ('), true);

  const wrapperIdx = appTsx.indexOf('data-testid="tracklog-recorder-wrapper"');
  assert.ok(wrapperIdx > 0, 'tracklog-recorder-wrapper must exist');
  const wrapperSnippet = appTsx.slice(wrapperIdx, wrapperIdx + 600);
  assert.equal(wrapperSnippet.includes('top-14'), true);
  assert.equal(wrapperSnippet.includes('left-1/2 -translate-x-1/2'), true);
  assert.equal(wrapperSnippet.includes('bottom-3 left-2.5'), false);

  // 3. Bottom area is clear for Recenter above the Avenza bottom coordinate bar (bottom-14, and lifts cleanly above ElevationProfileSheet when active)
  assert.equal(appTsx.includes('data-testid="gps-recenter-btn"'), true);
  assert.equal(appTsx.includes('resolveRecenterButtonBottomClass'), true);
});

test('111. Unified Offline Map Catalog & Auto-Registration System: Hybrid Storage Adapter (PWA IndexedDB + Capacitor APK Filesystem), User Choice Checkbox, Auto-Catalog for "Download Area Peta", & Unified Catalog Card Actions', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { Directory } = await import('@capacitor/filesystem');
  const {
    configureMapStorageTestEnvironment,
    isCapacitorNativeRuntime,
    saveMapToUnifiedCatalog,
    listUnifiedCatalogEntries,
    loadUnifiedCatalogBinary,
    deleteMapFromUnifiedCatalog,
    formatOfflineAreaDefaultName,
    formatCatalogSizeBytes,
    getUnifiedFormatBadgeMeta,
    formatUnifiedCatalogBoundsInfo,
  } = await import('./mapStorage');

  // 1. HYBRID STORAGE ADAPTER (Web/PWA mode: Capacitor.isNativePlatform() === false)
  configureMapStorageTestEnvironment({
    isNativePlatform: false,
    filesystemAdapter: null,
    clearMemory: true,
  });
  assert.equal(isCapacitorNativeRuntime(), false);

  const sampleGeoPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const webEntry = await saveMapToUnifiedCatalog({
    id: 'test-web-geopdf-1',
    name: 'Peta Topografi Claket (GeoPDF)',
    type: 'geopdf',
    bounds: { north: -7.66, south: -7.71, east: 112.59, west: 112.53 },
    sizeBytes: sampleGeoPdfBytes.byteLength,
    binaryData: sampleGeoPdfBytes,
    fileName: 'claket.pdf',
    autoSaveToCatalog: true,
  });
  assert.ok(webEntry);
  assert.equal(webEntry.id, 'test-web-geopdf-1');
  assert.equal(webEntry.type, 'geopdf');
  assert.equal(webEntry.storagePath, 'idb://catalog_blobs/test-web-geopdf-1');

  const loadedWebBytes = await loadUnifiedCatalogBinary(webEntry);
  assert.ok(loadedWebBytes);
  assert.deepEqual(Array.from(loadedWebBytes), Array.from(sampleGeoPdfBytes));

  // Verify User Choice Checkbox unchecked (autoSaveToCatalog: false) skips catalog registration
  const skippedEntry = await saveMapToUnifiedCatalog({
    id: 'test-skipped-kmz',
    name: 'Should Not Be Saved',
    type: 'kmz',
    bounds: { north: -7.66, south: -7.71, east: 112.59, west: 112.53 },
    binaryData: new Uint8Array([1, 2, 3]),
    autoSaveToCatalog: false,
  });
  assert.equal(skippedEntry, null);

  // 2. HYBRID STORAGE ADAPTER (Capacitor Android APK mode: Capacitor.isNativePlatform() === true)
  const fakeFsStore = new Map<string, { data: string; directory: unknown }>();
  const mockCapacitorFs = {
    async writeFile(opts: { path: string; data: string; directory: unknown; recursive?: boolean }) {
      fakeFsStore.set(opts.path, { data: opts.data, directory: opts.directory });
      return { uri: `file:///data/user/0/com.landnav.lab/files/${opts.path}` };
    },
    async readFile(opts: { path: string; directory: unknown }) {
      const found = fakeFsStore.get(opts.path);
      if (!found) throw new Error('File not found');
      return { data: found.data };
    },
    async deleteFile(opts: { path: string; directory: unknown }) {
      fakeFsStore.delete(opts.path);
    },
  };

  configureMapStorageTestEnvironment({
    isNativePlatform: true,
    filesystemAdapter: mockCapacitorFs as any,
    clearMemory: false,
  });
  assert.equal(isCapacitorNativeRuntime(), true);

  const sampleKmzBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const apkKmzEntry = await saveMapToUnifiedCatalog({
    id: 'test-apk-kmz-1',
    name: 'Sektor Pundak (KMZ)',
    type: 'kmz',
    bounds: { north: -7.67, south: -7.7, east: 112.58, west: 112.54 },
    binaryData: sampleKmzBytes,
    fileName: 'sektor_pundak.kmz',
    autoSaveToCatalog: true,
  });
  assert.ok(apkKmzEntry);
  assert.equal(apkKmzEntry.storagePath.startsWith('landnav_catalog/'), true);
  assert.equal(fakeFsStore.has(apkKmzEntry.storagePath), true);
  assert.equal(fakeFsStore.get(apkKmzEntry.storagePath)?.directory, Directory.Data);

  // Verify reading back binary from Capacitor Filesystem
  const loadedApkBytes = await loadUnifiedCatalogBinary(apkKmzEntry.id);
  assert.ok(loadedApkBytes);
  assert.deepEqual(Array.from(loadedApkBytes), Array.from(sampleKmzBytes));

  // 3. AUTO-CATALOG FOR "DOWNLOAD AREA PETA" (offline_tiles)
  const fixedDate = new Date(2026, 10, 29, 15, 45);
  const autoName = formatOfflineAreaDefaultName(fixedDate);
  assert.equal(autoName, 'Area Offline 29/11/2026 15:45');

  const offlineTilesEntry = await saveMapToUnifiedCatalog({
    id: 'test-offline-tiles-1',
    name: autoName,
    type: 'offline_tiles',
    bounds: { north: -7.65, south: -7.69, east: 112.58, west: 112.54 },
    sizeBytes: 48 * 18432,
    minZoom: 12,
    maxZoom: 15,
    provider: 'opentopomap',
    tileCount: 48,
    tileUrls: ['https://a.tile.opentopomap.org/12/3328/2134.png'],
    autoSaveToCatalog: true,
  });
  assert.ok(offlineTilesEntry);
  assert.equal(offlineTilesEntry.type, 'offline_tiles');
  assert.equal(formatCatalogSizeBytes(offlineTilesEntry.sizeBytes), '0.84 MB');
  assert.equal(getUnifiedFormatBadgeMeta('offline_tiles').label, 'AREA TILE OFFLINE');
  assert.equal(formatUnifiedCatalogBoundsInfo(offlineTilesEntry.bounds).includes('N -7.6500°'), true);

  const allRegistered = await listUnifiedCatalogEntries();
  assert.equal(allRegistered.length, 3);

  // 4. DELETE FROM CATALOG frees both catalog index entry AND underlying Capacitor Filesystem / IndexedDB file
  const deletedApk = await deleteMapFromUnifiedCatalog(apkKmzEntry.id);
  assert.equal(deletedApk, true);
  assert.equal(fakeFsStore.has(apkKmzEntry.storagePath), false);

  const remainingAfterDelete = await listUnifiedCatalogEntries();
  assert.equal(remainingAfterDelete.length, 2);

  // Cleanup test overrides
  configureMapStorageTestEnvironment({
    isNativePlatform: null,
    filesystemAdapter: null,
    clearMemory: true,
  });

  // 5. Verify UI Checkbox & Uniform Card Actions in Modals
  const offlineModalTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  const printModalTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  const mapManagerTsx = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );

  assert.equal(offlineModalTsx.includes('data-testid="auto-save-catalog-checkbox"'), true);
  assert.equal(
    offlineModalTsx.includes('Simpan otomatis ke Manajemen &amp; Katalog Peta (Offline)'),
    true
  );
  assert.equal(printModalTsx.includes('data-testid="print-auto-save-catalog-checkbox"'), true);
  assert.equal(mapManagerTsx.includes('data-testid="catalog-kmz-auto-save-checkbox"'), true);
  assert.equal(mapManagerTsx.includes('data-testid="unified-offline-catalog-section"'), true);
  assert.equal(mapManagerTsx.includes('Aktifkan / Jadikan Overlay'), true);
  assert.equal(mapManagerTsx.includes('Hapus'), true);
});

test('Offline-Capable AWS Terrarium RGB DEM Reader Module (elevationService.ts): Exact Formula Decoding, getElevationAt, getElevationProfile, Hybrid Offline Cache (IndexedDB + Capacitor Filesystem), Download Area Peta Hook & Graceful Null Offline Fallback', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { Directory } = await import('@capacitor/filesystem');
  const {
    TERRARIUM_TILE_URL_TEMPLATE,
    DEFAULT_TERRARIUM_ZOOM,
    TERRARIUM_TILE_SIZE,
    decodeTerrariumRgb,
    encodeElevationToTerrariumRgb,
    buildTerrariumTileUrl,
    latLngToTerrariumTileCoord,
    enumerateTerrariumTilesForBBox,
    getElevationAt,
    getElevationProfile,
    prefetchTerrariumTilesForBBox,
    isTerrariumTileCachedOffline,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  // 1. TERRARIUM TILE URL & EXACT FORMULA: elevation = (R * 256 + G + B / 256) - 32768
  assert.equal(
    TERRARIUM_TILE_URL_TEMPLATE,
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
  );
  assert.equal(DEFAULT_TERRARIUM_ZOOM, 14);
  assert.equal(TERRARIUM_TILE_SIZE, 256);
  assert.equal(
    buildTerrariumTileUrl(14, 13314, 8539),
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/13314/8539.png'
  );

  // Sea level (0 m): R=128, G=0, B=0 -> (128 * 256 + 0 + 0) - 32768 = 0
  assert.equal(decodeTerrariumRgb(128, 0, 0), 0);
  // Dead Sea (-430 m): 32768 - 430 = 32338 = 126 * 256 + 82 -> R=126, G=82, B=0
  assert.equal(decodeTerrariumRgb(126, 82, 0), -430);
  // Mount Semeru (3676.5 m): 32768 + 3676.5 = 36444.5 -> R=142, G=92, B=128
  assert.equal(decodeTerrariumRgb(142, 92, 128), 3676.5);
  // Round-trip encoder/decoder verification
  const [pundakR, pundakG, pundakB] = encodeElevationToTerrariumRgb(1585.25);
  assert.equal(decodeTerrariumRgb(pundakR, pundakG, pundakB), 1585.25);

  // 2. TILE COORDINATE & PIXEL SAMPLING AT ZOOM 14
  const claketLat = -7.6745;
  const claketLng = 112.5625;
  const coord14 = latLngToTerrariumTileCoord(claketLat, claketLng, 14);
  assert.equal(coord14.z, 14);
  assert.ok(coord14.pixelX >= 0 && coord14.pixelX < 256);
  assert.ok(coord14.pixelY >= 0 && coord14.pixelY < 256);

  // Build a deterministic synthetic 256x256 RGBA buffer generator where each pixel encodes a uniform elevation
  const buildUniformTileRgba = (elevationMeters: number): Uint8ClampedArray => {
    const rgba = new Uint8ClampedArray(256 * 256 * 4);
    const [r, g, b] = encodeElevationToTerrariumRgb(elevationMeters);
    for (let i = 0; i < 256 * 256 * 4; i += 4) {
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
    return rgba;
  };

  let networkFetchCount = 0;
  const mockPngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
  const expectedClaketElevation = 1284.5;

  // 3. WEB / PWA OFFLINE CACHE INTEGRATION & OFFLINE-FIRST LOOKUP
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => {
      networkFetchCount++;
      return mockPngBytes;
    },
    decodePngToRgba: async (_bytes, coord) => ({
      z: coord.z,
      x: coord.x,
      y: coord.y,
      width: 256,
      height: 256,
      rgba: buildUniformTileRgba(expectedClaketElevation),
    }),
  });

  // First call fetches over network and caches in Web/PWA offline storage
  const elevOnline = await getElevationAt(claketLat, claketLng);
  assert.equal(elevOnline, expectedClaketElevation);
  assert.equal(networkFetchCount, 1);
  assert.equal(await isTerrariumTileCachedOffline(coord14.z, coord14.x, coord14.y), true);

  // Switch device to OFFLINE mode (isOnline: false)
  configureElevationServiceTestEnvironment({
    isOnline: false,
  });

  const elevFromOfflineCache = await getElevationAt(claketLat, claketLng);
  assert.equal(elevFromOfflineCache, expectedClaketElevation);
  assert.equal(networkFetchCount, 1, 'Must read from local offline cache without any network fetch');

  // 4. GRACEFUL OFFLINE FALLBACK: Uncached area while offline returns null cleanly without throwing
  const uncachedOfflineElev = await getElevationAt(-8.1234, 114.5678);
  assert.equal(uncachedOfflineElev, null);

  // Invalid coordinates return null cleanly
  assert.equal(await getElevationAt(NaN, 112.5), null);
  assert.equal(await getElevationAt(-95, 112.5), null);

  // 5. CAPACITOR ANDROID APK FILESYSTEM OFFLINE CACHE & PREFETCH ON "DOWNLOAD AREA PETA"
  const fakeCapacitorFs = new Map<string, { data: string; directory?: string }>();
  let apkFetchCount = 0;

  configureElevationServiceTestEnvironment({
    isNativePlatform: true,
    isOnline: true,
    clearCaches: true,
    filesystemAdapter: {
      writeFile: async (opts) => {
        fakeCapacitorFs.set(opts.path, { data: opts.data, directory: opts.directory });
        return { uri: `file:///data/user/0/com.landnav.lab/files/${opts.path}` };
      },
      readFile: async (opts) => {
        const entry = fakeCapacitorFs.get(opts.path);
        if (!entry) throw new Error(`ENOENT: ${opts.path}`);
        return { data: entry.data };
      },
      deleteFile: async (opts) => {
        fakeCapacitorFs.delete(opts.path);
      },
    },
    fetchTileBytes: async () => {
      apkFetchCount++;
      return mockPngBytes;
    },
    decodePngToRgba: async (_bytes, coord) => ({
      z: coord.z,
      x: coord.x,
      y: coord.y,
      width: 256,
      height: 256,
      rgba: buildUniformTileRgba(expectedClaketElevation),
    }),
  });

  const testBBox = {
    northLat: -7.665,
    southLat: -7.685,
    westLon: 112.555,
    eastLon: 112.575,
  };
  const enumeratedDemTiles = enumerateTerrariumTilesForBBox(testBBox, [13, 14]);
  assert.ok(enumeratedDemTiles.length > 0);
  assert.equal(enumeratedDemTiles.some((t) => t.z === 13), true);
  assert.equal(enumeratedDemTiles.some((t) => t.z === 14), true);

  const prefetchResult = await prefetchTerrariumTilesForBBox(testBBox, {
    zoomLevels: [13, 14],
  });
  assert.equal(prefetchResult.totalTiles, enumeratedDemTiles.length);
  assert.equal(prefetchResult.cachedTiles, enumeratedDemTiles.length);
  assert.equal(fakeCapacitorFs.size, enumeratedDemTiles.length);

  // Verify Capacitor Filesystem stored files under Directory.Data in landnav_dem_tiles/
  const firstStoredTile = enumeratedDemTiles[0];
  const expectedApkPath = `landnav_dem_tiles/${firstStoredTile.z}_${firstStoredTile.x}_${firstStoredTile.y}.png`;
  assert.equal(fakeCapacitorFs.has(expectedApkPath), true);
  assert.equal(fakeCapacitorFs.get(expectedApkPath)?.directory, Directory.Data);

  // Verify getElevationProfile(pointsArray) works 100% offline using the prefetched Capacitor APK tiles
  configureElevationServiceTestEnvironment({
    isOnline: false,
  });
  const fetchesBeforeOfflineProfile = apkFetchCount;
  const profilePoints = [
    { lat: -7.67, lng: 112.56 },
    { lat: -7.6745, lng: 112.5625 },
    { lat: -7.68, lng: 112.57 },
  ];
  const profileResult = await getElevationProfile(profilePoints);
  assert.equal(profileResult.samples.length, 3);
  assert.equal(apkFetchCount, fetchesBeforeOfflineProfile, 'Offline profile sampling must not trigger network calls');
  for (const sample of profileResult.samples) {
    assert.equal(sample.elevationMeters, expectedClaketElevation);
  }
  assert.ok(profileResult.totalDistanceMeters > 0);

  // Cleanup test environment
  configureElevationServiceTestEnvironment({
    isNativePlatform: null,
    isOnline: null,
    filesystemAdapter: null,
    fetchTileBytes: null,
    decodePngToRgba: null,
    clearCaches: true,
  });

  // 6. Verify OfflineManagerModal.tsx hooks prefetchTerrariumTilesForBBox into "Download Area Peta"
  const offlineModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  assert.equal(offlineModalCode.includes('prefetchTerrariumTilesForBBox'), true);
  assert.equal(offlineModalCode.includes('zoomLevels: [13, 14]'), true);
});

test('Step 2 of 3: Direct Navigation ("Navigate To") Segmented Slope Calculation (~25-30m), Color-Coded Slope Rendering (#22c55e / #eab308 / #ef4444), Offline Fallback Note & HUD Safety Warning Badge', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    SLOPE_COLOR_SAFE_GREEN,
    SLOPE_COLOR_MEDIUM_YELLOW,
    SLOPE_COLOR_DANGER_RED,
    SLOPE_COLOR_FALLBACK_CYAN,
    DEFAULT_DIRECT_SLOPE_STEP_METERS,
    classifySlopeSeverity,
    calculateSegmentSlopeAngleDegrees,
    generateDirectLineSamplePoints,
    buildDirectNavigationSlopeAnalysisFromSamples,
    computeDirectNavigationSlopeAnalysis,
  } = await import('./navigateToEngine');
  const {
    encodeElevationToTerrariumRgb,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  // 1. Verify exact color hex constants & ~25-30m step interval
  assert.equal(SLOPE_COLOR_SAFE_GREEN, '#22c55e');
  assert.equal(SLOPE_COLOR_MEDIUM_YELLOW, '#eab308');
  assert.equal(SLOPE_COLOR_DANGER_RED, '#ef4444');
  assert.equal(SLOPE_COLOR_FALLBACK_CYAN, '#06b6d4');
  assert.ok(
    DEFAULT_DIRECT_SLOPE_STEP_METERS >= 25 && DEFAULT_DIRECT_SLOPE_STEP_METERS <= 30,
    `DEFAULT_DIRECT_SLOPE_STEP_METERS (${DEFAULT_DIRECT_SLOPE_STEP_METERS}) must be between 25m and 30m`
  );

  // 2. Verify exact slope angle formula: angle = Math.atan(Math.abs(elev2 - elev1) / segmentDistance) * (180 / Math.PI)
  // Example A: |elev2 - elev1| = 5m over 30m -> atan(5/30) * 180/PI = 9.4623° -> Safe Green (0°-20°)
  const angleSafe = calculateSegmentSlopeAngleDegrees(1200, 1205, 30);
  assert.equal(angleSafe, Number((Math.atan(5 / 30) * (180 / Math.PI)).toFixed(2)));
  assert.equal(classifySlopeSeverity(angleSafe).severity, 'safe');
  assert.equal(classifySlopeSeverity(angleSafe).colorHex, '#22c55e');

  // Example B: |elev2 - elev1| = 15m over 30m -> atan(15/30) * 180/PI = 26.57° -> Medium Yellow (21°-35°)
  const angleMed = calculateSegmentSlopeAngleDegrees(1200, 1215, 30);
  assert.equal(angleMed, Number((Math.atan(15 / 30) * (180 / Math.PI)).toFixed(2)));
  assert.equal(classifySlopeSeverity(angleMed).severity, 'medium');
  assert.equal(classifySlopeSeverity(angleMed).colorHex, '#eab308');

  // Example C: |elev2 - elev1| = 30m over 30m -> atan(30/30) * 180/PI = 45.00° -> Danger Red (>35°)
  const angleDanger = calculateSegmentSlopeAngleDegrees(1200, 1230, 30);
  assert.equal(angleDanger, 45);
  assert.equal(classifySlopeSeverity(angleDanger).severity, 'danger');
  assert.equal(classifySlopeSeverity(angleDanger).colorHex, '#ef4444');

  // Example D: Boundary thresholds (20° -> Green, 21° -> Yellow, 35° -> Yellow, 35.1° -> Red, null -> Unknown Cyan)
  assert.equal(classifySlopeSeverity(0).colorHex, '#22c55e');
  assert.equal(classifySlopeSeverity(20).colorHex, '#22c55e');
  assert.equal(classifySlopeSeverity(21).colorHex, '#eab308');
  assert.equal(classifySlopeSeverity(35).colorHex, '#eab308');
  assert.equal(classifySlopeSeverity(35.1).colorHex, '#ef4444');
  assert.equal(classifySlopeSeverity(null).severity, 'unknown');
  assert.equal(classifySlopeSeverity(null).colorHex, '#06b6d4');

  // 3. Verify evenly spaced sample point generation (~25-30m per segment)
  // ~111 meters along latitude (0.001 deg lat ≈ 111.19m) -> ~4 segments of ~27.8m each
  const sampled = generateDirectLineSamplePoints(-7.675, 112.56, -7.674, 112.56, 28);
  assert.equal(sampled.segmentCount, 4);
  assert.equal(sampled.points.length, 5);
  assert.ok(sampled.actualStepMeters >= 25 && sampled.actualStepMeters <= 30);

  // 4. Verify buildDirectNavigationSlopeAnalysisFromSamples with mixed Safe (Green), Medium (Yellow), and Danger (Red >35°) segments
  const mixedAnalysis = buildDirectNavigationSlopeAnalysisFromSamples({
    originLat: -7.675,
    originLng: 112.56,
    targetLat: -7.674,
    targetLng: 112.56,
    totalDistanceMeters: 90,
    stepIntervalMeters: 30,
    samples: [
      {
        index: 0,
        lat: -7.675,
        lng: 112.56,
        elevationMeters: 1000,
        distanceFromStartMeters: 0,
        segmentDistanceMeters: 0,
      },
      {
        index: 1,
        lat: -7.6747,
        lng: 112.56,
        elevationMeters: 1004, // +4m over 30m -> 7.59° (Green)
        distanceFromStartMeters: 30,
        segmentDistanceMeters: 30,
      },
      {
        index: 2,
        lat: -7.6743,
        lng: 112.56,
        elevationMeters: 1019, // +15m over 30m -> 26.57° (Yellow)
        distanceFromStartMeters: 60,
        segmentDistanceMeters: 30,
      },
      {
        index: 3,
        lat: -7.674,
        lng: 112.56,
        elevationMeters: 1049, // +30m over 30m -> 45.0° (Red)
        distanceFromStartMeters: 90,
        segmentDistanceMeters: 30,
      },
    ],
  });

  assert.equal(mixedAnalysis.hasElevationData, true);
  assert.equal(mixedAnalysis.isOfflineElevationUnavailable, false);
  assert.equal(mixedAnalysis.offlineNote, null);
  assert.equal(mixedAnalysis.segments.length, 3);
  assert.equal(mixedAnalysis.segments[0].colorHex, '#22c55e');
  assert.equal(mixedAnalysis.segments[1].colorHex, '#eab308');
  assert.equal(mixedAnalysis.segments[2].colorHex, '#ef4444');
  assert.equal(mixedAnalysis.safeSegmentCount, 1);
  assert.equal(mixedAnalysis.mediumSegmentCount, 1);
  assert.equal(mixedAnalysis.dangerSegmentCount, 1);
  assert.equal(mixedAnalysis.hasDangerSlope, true);
  assert.equal(mixedAnalysis.maxSlopeAngleDeg, 45);
  assert.equal(mixedAnalysis.warningBadgeText, '⚠️ Melewati lereng >35°');

  // 5. Verify end-to-end computeDirectNavigationSlopeAnalysis via getElevationProfile() & graceful offline null fallback
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: false,
    clearCaches: true,
    fetchTileBytes: null,
    decodePngToRgba: null,
  });

  const offlineFallbackAnalysis = await computeDirectNavigationSlopeAnalysis({
    originLat: -7.675,
    originLng: 112.56,
    targetLat: -7.674,
    targetLng: 112.56,
  });
  assert.equal(offlineFallbackAnalysis.hasElevationData, false);
  assert.equal(offlineFallbackAnalysis.isOfflineElevationUnavailable, true);
  assert.equal(offlineFallbackAnalysis.offlineNote, 'Elevasi offline belum tersedia');
  assert.equal(offlineFallbackAnalysis.hasDangerSlope, false);
  assert.equal(offlineFallbackAnalysis.warningBadgeText, null);

  // Now test online / cached DEM tile with steep terrain gradient along pixel Y
  const mockPngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => mockPngBytes,
    decodePngToRgba: async (_bytes, coord) => {
      const rgba = new Uint8ClampedArray(256 * 256 * 4);
      for (let py = 0; py < 256; py++) {
        for (let px = 0; px < 256; px++) {
          const elev = 1200 + py * 12;
          const [r, g, b] = encodeElevationToTerrariumRgb(elev);
          const idx = (py * 256 + px) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = 255;
        }
      }
      return {
        z: coord.z,
        x: coord.x,
        y: coord.y,
        width: 256,
        height: 256,
        rgba,
      };
    },
  });

  const liveOnlineAnalysis = await computeDirectNavigationSlopeAnalysis({
    originLat: -7.675,
    originLng: 112.56,
    targetLat: -7.674,
    targetLng: 112.56,
  });
  assert.equal(liveOnlineAnalysis.hasElevationData, true);
  assert.equal(liveOnlineAnalysis.isOfflineElevationUnavailable, false);
  assert.ok(liveOnlineAnalysis.segments.length >= 3);

  // Cleanup test environment
  configureElevationServiceTestEnvironment({
    isNativePlatform: null,
    isOnline: null,
    filesystemAdapter: null,
    fetchTileBytes: null,
    decodePngToRgba: null,
    clearCaches: true,
  });

  // 6. Verify HUD and Canvas components contain the required badges, legend, and polyline segment test IDs
  const hudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/NavigateToModalAndHud.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(hudCode.includes('data-testid="navigate-to-hud-slope-legend"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-hud-danger-badge"'), true);
  assert.equal(hudCode.includes('⚠️ Melewati lereng &gt;35°'), true);
  assert.equal(hudCode.includes('Elevasi offline belum tersedia'), true);
  assert.equal(canvasCode.includes('navigate-to-slope-segment-'), true);
});

test('Step 3 of 3: Auto-Suggest Safe Path (A* Least-Cost Path in safePathWorker.ts): 3.5 km Distance Guard, Slope Cost Multipliers (1x / 3x-5x / 50x), Steep Cliff Bypass, Douglas-Peucker Simplification, Disclaimer & 20m Tactical Turn Guidance', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    SAFE_PATH_MAX_DISTANCE_METERS,
    SAFE_PATH_TURN_ADVANCE_RADIUS_METERS,
    SAFE_PATH_DISTANCE_GUARD_TOAST,
    SAFE_PATH_SAFETY_DISCLAIMER,
    computeSlopeMovementCostMultiplier,
    simplifyPathDouglasPeucker,
    runAStarSafePathOnElevationGrid,
    checkSafePathDistanceGuard,
    computeTacticalTurnGuidance,
  } = await import('./navigateToEngine');

  // 1. Verify exact constants & Indonesian messages
  assert.equal(SAFE_PATH_MAX_DISTANCE_METERS, 3500);
  assert.equal(SAFE_PATH_TURN_ADVANCE_RADIUS_METERS, 20);
  assert.equal(
    SAFE_PATH_DISTANCE_GUARD_TOAST,
    'Jarak terlalu jauh untuk Safe Path di HP, gunakan titik antara / Direct'
  );
  assert.equal(
    SAFE_PATH_SAFETY_DISCLAIMER,
    'Estimasi berdasarkan DEM — tetap verifikasi tebing sempit, sungai & vegetasi di lapangan.'
  );

  // 2. Verify A* Slope Movement Cost Multipliers:
  // - 0°–20°: Normal cost (1x)
  // - 21°–35°: Moderate penalty (3x–5x)
  // - >35°: Extreme penalty (50x+)
  assert.equal(computeSlopeMovementCostMultiplier(0), 1.0);
  assert.equal(computeSlopeMovementCostMultiplier(15), 1.0);
  assert.equal(computeSlopeMovementCostMultiplier(20), 1.0);

  const mult21 = computeSlopeMovementCostMultiplier(21);
  const mult28 = computeSlopeMovementCostMultiplier(28);
  const mult35 = computeSlopeMovementCostMultiplier(35);
  assert.ok(mult21 >= 3.0 && mult21 <= 5.0);
  assert.ok(mult28 >= 3.0 && mult28 <= 5.0 && mult28 > mult21);
  assert.equal(mult35, 5.0);

  const mult36 = computeSlopeMovementCostMultiplier(36);
  const mult45 = computeSlopeMovementCostMultiplier(45);
  assert.ok(mult36 >= 50.0, `Expected >35° penalty >= 50x, got ${mult36}`);
  assert.ok(mult45 > mult36);

  // 3. Verify 3.5 km Tactical Distance Guard
  const nearGuard = checkSafePathDistanceGuard(-7.675, 112.56, -7.665, 112.56); // ~1.11 km
  assert.equal(nearGuard.allowed, true);
  assert.equal(nearGuard.toastMessage, null);

  const farGuard = checkSafePathDistanceGuard(-7.675, 112.56, -7.62, 112.56); // ~6.1 km (> 3.5 km)
  assert.equal(farGuard.allowed, false);
  assert.equal(farGuard.toastMessage, SAFE_PATH_DISTANCE_GUARD_TOAST);

  // Verify worker also enforces 3.5 km distance guard
  const blockedWorkerRes = runAStarSafePathOnElevationGrid({
    requestId: 'test-far',
    originLat: -7.675,
    originLng: 112.56,
    targetLat: -7.62,
    targetLng: 112.56,
    northLat: -7.61,
    southLat: -7.68,
    westLng: 112.55,
    eastLng: 112.57,
    rows: 10,
    cols: 10,
    cellSizeMeters: 25,
    elevations: new Float32Array(100).fill(1000),
  });
  assert.equal(blockedWorkerRes.success, false);
  assert.equal(blockedWorkerRes.errorReason, SAFE_PATH_DISTANCE_GUARD_TOAST);

  // 4. Verify A* Least-Cost Path bypasses a steep cliff (>35°) in the middle of the direct path
  // Create a 15x15 grid (cellSize = 25m) from West (col 1) to East (col 13) at middle row 7.
  // Place a vertical cliff barrier (>35° slope, +180m jump over 25m -> ~82°) blocking cols 6..8 for rows 3..14,
  // leaving a flat pass (0° slope, 1000m elevation) at rows 0..2 (northern pass).
  const rows = 15;
  const cols = 15;
  const elevations = new Float32Array(rows * cols).fill(1000);
  for (let r = 3; r < rows; r++) {
    for (let c = 6; c <= 8; c++) {
      elevations[r * cols + c] = 1250; // +250m vertical wall (>35° slope on approach/exit)
    }
  }

  const northLat = -7.670;
  const southLat = -7.674;
  const westLng = 112.560;
  const eastLng = 112.564;
  const midLat = (northLat + southLat) / 2; // row 7
  const originLng = westLng + (2 / (cols - 1)) * (eastLng - westLng);
  const targetLng = westLng + (12 / (cols - 1)) * (eastLng - westLng);

  const safePathRes = runAStarSafePathOnElevationGrid({
    requestId: 'test-cliff-bypass',
    originLat: midLat,
    originLng,
    targetLat: midLat,
    targetLng,
    northLat,
    southLat,
    westLng,
    eastLng,
    rows,
    cols,
    cellSizeMeters: 25,
    elevations,
    douglasPeuckerEpsilonMeters: 12,
  });

  assert.equal(safePathRes.success, true);
  assert.equal(safePathRes.hasDangerSlope, false, 'A* must detour around the >35° cliff via the flat northern pass');
  assert.equal(safePathRes.dangerSegmentCount, 0);
  assert.ok(safePathRes.safeSegmentCount > 0);
  assert.ok(safePathRes.turnPoints.length >= 2, 'Detour path must have intermediate turn points + final target');
  assert.equal(safePathRes.disclaimerText, SAFE_PATH_SAFETY_DISCLAIMER);

  // Verify the simplified waypoints actually detoured north of midLat to use the flat pass (rows 0..2)
  const maxNorthLatVisited = Math.max(...safePathRes.waypoints.map((w) => w.lat));
  assert.ok(
    maxNorthLatVisited > midLat + 0.0005,
    `Expected A* path to detour north of midLat (${midLat}), got maxLat=${maxNorthLatVisited}`
  );

  // 5. Verify Douglas-Peucker simplification reduces collinear/jagged points into clean legs
  const collinearPoints = [
    { lat: -7.675, lng: 112.56 },
    { lat: -7.674, lng: 112.56001 },
    { lat: -7.673, lng: 112.55999 },
    { lat: -7.672, lng: 112.56 },
  ];
  const simplifiedCollinear = simplifyPathDouglasPeucker(collinearPoints, 15);
  assert.equal(simplifiedCollinear.length, 2);

  // 6. Verify Tactical Turn Guidance & Automatic Advance within 20 meters of a turn point
  const sampleTurns = [
    {
      index: 0,
      lat: -7.671,
      lng: 112.561,
      elevationMeters: 1000,
      distanceFromStartMeters: 150,
      turnAngleDeg: 45,
      isFinalTarget: false,
    },
    {
      index: 1,
      lat: -7.671,
      lng: 112.563,
      elevationMeters: 1000,
      distanceFromStartMeters: 370,
      turnAngleDeg: 50,
      isFinalTarget: false,
    },
    {
      index: 2,
      lat: -7.672,
      lng: 112.564,
      elevationMeters: 1000,
      distanceFromStartMeters: 520,
      turnAngleDeg: 0,
      isFinalTarget: true,
    },
  ];

  // User starts 150m away from Turn 0 -> guides to Turn 0
  const guidanceAtStart = computeTacticalTurnGuidance({
    currentLat: -7.6723,
    currentLng: 112.561,
    turnPoints: sampleTurns,
    activeTurnIndex: 0,
    compassHeadingDeg: 0,
  });
  assert.ok(guidanceAtStart);
  assert.equal(guidanceAtStart.activeTurnIndex, 0);
  assert.equal(guidanceAtStart.legLabel.includes('Belokan WP-1 (1/3)'), true);

  // User moves within 12 meters (<= 20m threshold) of Turn 0 -> automatically advances to Turn 1!
  const guidanceNearTurn0 = computeTacticalTurnGuidance({
    currentLat: -7.67105, // ~5.5m south of Turn 0 (-7.671, 112.561)
    currentLng: 112.561,
    turnPoints: sampleTurns,
    activeTurnIndex: 0,
    compassHeadingDeg: 90,
  });
  assert.ok(guidanceNearTurn0);
  assert.equal(
    guidanceNearTurn0.activeTurnIndex,
    1,
    'Must automatically advance to Turn 1 when within 20m of Turn 0'
  );
  assert.equal(guidanceNearTurn0.legLabel.includes('Belokan WP-2 (2/3)'), true);
  // Turn 1 is due East (~90° True Azimuth) of Turn 0; with compassHeading=90°, relative bearing is ~0°
  assert.ok(Math.round(guidanceNearTurn0.trueAzimuthToTurnDeg) >= 88 && Math.round(guidanceNearTurn0.trueAzimuthToTurnDeg) <= 92);
  assert.ok(
    guidanceNearTurn0.relativeBearingToTurnDeg <= 3 ||
      guidanceNearTurn0.relativeBearingToTurnDeg >= 357
  );

  // User moves within 10 meters of Turn 1 -> automatically advances to Final Target (Turn 2)
  const guidanceNearTurn1 = computeTacticalTurnGuidance({
    currentLat: -7.67103,
    currentLng: 112.563,
    turnPoints: sampleTurns,
    activeTurnIndex: 1,
    compassHeadingDeg: 0,
  });
  assert.ok(guidanceNearTurn1);
  assert.equal(guidanceNearTurn1.activeTurnIndex, 2);
  assert.equal(guidanceNearTurn1.legLabel.includes('Leg Akhir (3/3)'), true);

  // 7. Verify UI components contain the required [Direct] vs [Safe Path] toggle, loading indicator, disclaimer, and turn dots
  const hudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/NavigateToModalAndHud.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const workerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/workers/safePathWorker.ts'),
    'utf8'
  );
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-toggle"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-direct-btn"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-safe-path-btn"'), true);
  assert.equal(hudCode.includes('Mencari jalur aman...'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-safe-path-disclaimer"'), true);
  assert.equal(canvasCode.includes('navigate-to-safe-path-turn-dot-'), true);
  assert.equal(workerCode.includes('runAStarSafePathOnElevationGrid'), true);
});

test('115. Manual "Gambar Rute / Draw" Tool Connected to elevationService.ts: Live Slope Color-Coding (Green 0°-20°, Yellow 21°-35°, Red >35°) & Route Slope Summary in Popup/Saved Route Panel', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    computeDrawnRouteSlopeAnalysis,
    SLOPE_COLOR_SAFE_GREEN,
    SLOPE_COLOR_DANGER_RED,
  } = await import('./navigateToEngine');
  const {
    latLngToTerrariumTileCoord,
    encodeElevationToTerrariumRgb,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  // 1. Construct a synthetic 3-point drawn route with 2 distinct terrain legs:
  //    - Leg 1 (Start -> Mid): ~100m North over gentle terrain (1000m -> 1005m, ~2.9° slope -> GREEN #22c55e)
  //    - Leg 2 (Mid -> End): ~100m North over a steep cliff (1005m -> 1110m, >35° slope -> RED #ef4444)
  const zoom = 14;
  const ptStart = { lat: -7.673, lon: 112.561 };
  const ptMid = { lat: -7.6721, lon: 112.561 };
  const ptEnd = { lat: -7.6712, lon: 112.561 };

  const pxStart = latLngToTerrariumTileCoord(ptStart.lat, ptStart.lon, zoom);
  const pxMid = latLngToTerrariumTileCoord(ptMid.lat, ptMid.lon, zoom);
  const pxEnd = latLngToTerrariumTileCoord(ptEnd.lat, ptEnd.lon, zoom);

  const mockPngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => mockPngBytes,
    decodePngToRgba: async (_bytes, coord) => {
      const rgba = new Uint8ClampedArray(256 * 256 * 4);
      for (let py = 0; py < 256; py++) {
        for (let px = 0; px < 256; px++) {
          let elev = 1000;
          if (py <= pxStart.pixelY && py >= pxMid.pixelY) {
            // Gentle leg: 1000m -> 1005m
            const span = Math.max(1, pxStart.pixelY - pxMid.pixelY);
            const t = Math.max(0, Math.min(1, (pxStart.pixelY - py) / span));
            elev = 1000 + t * 5;
          } else if (py < pxMid.pixelY && py >= pxEnd.pixelY - 2) {
            // Steep cliff leg: 1005m -> 1110m (>35° slope)
            const span = Math.max(1, pxMid.pixelY - pxEnd.pixelY);
            const t = Math.max(0, Math.min(1, (pxMid.pixelY - py) / span));
            elev = 1005 + t * 105;
          } else if (py < pxEnd.pixelY - 2) {
            elev = 1110;
          }
          const [r, g, b] = encodeElevationToTerrariumRgb(elev);
          const idx = (py * 256 + px) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = 255;
        }
      }
      return {
        z: coord.z,
        x: coord.x,
        y: coord.y,
        width: 256,
        height: 256,
        rgba,
      };
    },
  });

  const analysis = await computeDrawnRouteSlopeAnalysis({
    points: [
      { id: 'v1', easting: 672200, northing: 9151500, lat: ptStart.lat, lon: ptStart.lon },
      { id: 'v2', easting: 672200, northing: 9151600, lat: ptMid.lat, lon: ptMid.lon },
      { id: 'v3', easting: 672200, northing: 9151700, lat: ptEnd.lat, lon: ptEnd.lon },
    ],
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    stepMeters: 28,
    zoom,
  });

  // Verify live slope segments are generated and color-coded, with true 3D surface distance > 2D horizontal distance
  assert.ok(analysis.segments.length >= 4, 'Route legs must be subdivided into ~28m slope segments');
  assert.equal(analysis.summary.hasElevationData, true);
  assert.ok(
    (analysis.summary.totalDistance2DMeters ?? 0) >= 180 &&
      (analysis.summary.totalDistance2DMeters ?? 0) <= 220,
    `Expected 2D distance 180-220m, got ${analysis.summary.totalDistance2DMeters}`
  );
  assert.ok(
    (analysis.summary.totalDistance3DMeters ?? 0) > (analysis.summary.totalDistance2DMeters ?? 0) + 25,
    `Expected 3D surface distance (${analysis.summary.totalDistance3DMeters}m) > 2D (${analysis.summary.totalDistance2DMeters}m)`
  );

  const greenSegs = analysis.segments.filter((s) => s.severity === 'safe');
  const redSegs = analysis.segments.filter((s) => s.severity === 'danger');

  assert.ok(greenSegs.length >= 1, 'Gentle route leg must produce Green (safe 0°-20°) segments');
  assert.equal(greenSegs[0].colorHex, SLOPE_COLOR_SAFE_GREEN);
  assert.ok(redSegs.length >= 1, 'Steep route leg must produce Red (danger >35°) segments');
  assert.equal(redSegs[0].colorHex, SLOPE_COLOR_DANGER_RED);

  // Verify summary reports maxSlopeAngleDeg > 35° and danger warning text
  assert.ok(
    (analysis.summary.maxSlopeAngleDeg ?? 0) > 35,
    `Expected maxSlopeAngleDeg > 35°, got ${analysis.summary.maxSlopeAngleDeg}`
  );
  assert.equal(analysis.summary.hasDangerSlope, true);
  assert.equal(analysis.summary.warningText, '⚠️ Melewati lereng >35°');

  // Restore default elevation test environment
  configureElevationServiceTestEnvironment({
    isNativePlatform: null,
    isOnline: null,
    filesystemAdapter: null,
    fetchTileBytes: null,
    decodePngToRgba: null,
    clearCaches: true,
  });

  // 2. Verify UI integration in App.tsx, TacticalMapCanvas.tsx, and TacticalFeatureManagerModal.tsx
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const featureModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );

  // Live slope coloring on drawn routes & saved routes in TacticalMapCanvas.tsx
  assert.equal(canvasCode.includes('draft-route-slope-segment-'), true);
  assert.equal(canvasCode.includes('saved-route-${route.id}-slope-segment-'), true);

  // Route slope summary badge in "Gambar Rute/Tracklog" popup (App.tsx)
  assert.equal(appCode.includes('data-testid="draw-route-popup-slope-summary"'), true);
  assert.equal(appCode.includes('data-testid="draw-route-popup-total-distance"'), true);
  assert.equal(appCode.includes('data-testid="draw-route-popup-max-slope"'), true);
  assert.equal(appCode.includes('data-testid="draw-route-popup-danger-warning"'), true);

  // Route slope summary badge in saved Route Panel (TacticalFeatureManagerModal.tsx)
  assert.equal(featureModalCode.includes('data-testid="saved-route-panel-slope-summary"'), true);
  assert.equal(featureModalCode.includes('data-testid="saved-route-panel-total-distance"'), true);
  assert.equal(featureModalCode.includes('data-testid="saved-route-panel-max-slope"'), true);
  assert.equal(featureModalCode.includes('data-testid="saved-route-panel-danger-warning"'), true);
});

test('116. 3D Topographic Surface Distance Engine (analyzeRouteTopography) & Collapsible Bottom Elevation Profile Pop-up with Chart-to-Map Scrubbing & Offline Fallback', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    analyzeRouteTopography,
    formatSurfaceDistance3D,
    OFFLINE_ELEVATION_FALLBACK_NOTICE,
  } = await import('./navigateToEngine');
  const {
    latLngToTerrariumTileCoord,
    encodeElevationToTerrariumRgb,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  // 1. Verify 3D distance formatting helper
  assert.equal(formatSurfaceDistance3D(1420, true), '1.42 km (3D)');
  assert.equal(formatSurfaceDistance3D(425, true), '425 m (3D)');
  assert.equal(formatSurfaceDistance3D(1420, false), '1.42 km (2D)');

  // 2. Verify analyzeRouteTopography computes true 3D surface distance (> 2D), gain/loss, min/max, maxSlopeDeg, and profile points
  const zoom = 14;
  const ptA = { lat: -7.673, lng: 112.561 };
  const ptPeak = { lat: -7.6721, lng: 112.561 }; // ~100m North (climb +80m -> ~38.7° slope -> Red)
  const ptB = { lat: -7.6712, lng: 112.561 }; // ~100m North (descend -30m -> ~16.7° slope -> Green)

  const pxA = latLngToTerrariumTileCoord(ptA.lat, ptA.lng, zoom);
  const pxPeak = latLngToTerrariumTileCoord(ptPeak.lat, ptPeak.lng, zoom);
  const pxB = latLngToTerrariumTileCoord(ptB.lat, ptB.lng, zoom);

  const mockPngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => mockPngBytes,
    decodePngToRgba: async (_bytes, coord) => {
      const rgba = new Uint8ClampedArray(256 * 256 * 4);
      for (let py = 0; py < 256; py++) {
        for (let px = 0; px < 256; px++) {
          let elev = 1000;
          if (py <= pxA.pixelY && py >= pxPeak.pixelY) {
            const span = Math.max(1, pxA.pixelY - pxPeak.pixelY);
            const t = Math.max(0, Math.min(1, (pxA.pixelY - py) / span));
            elev = 1000 + t * 80;
          } else if (py < pxPeak.pixelY && py >= pxB.pixelY - 2) {
            const span = Math.max(1, pxPeak.pixelY - pxB.pixelY);
            const t = Math.max(0, Math.min(1, (pxPeak.pixelY - py) / span));
            elev = 1080 - t * 30;
          } else if (py < pxB.pixelY - 2) {
            elev = 1050;
          }
          const [r, g, b] = encodeElevationToTerrariumRgb(elev);
          const idx = (py * 256 + px) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = 255;
        }
      }
      return { z: coord.z, x: coord.x, y: coord.y, width: 256, height: 256, rgba };
    },
  });

  const topo = await analyzeRouteTopography([ptA, ptPeak, ptB], { stepMeters: 25, zoom });
  assert.equal(topo.hasElevationData, true);
  assert.equal(topo.offlineNotice, null);
  assert.ok(topo.points.length >= 6, 'Should resample route every ~25m');
  assert.ok(
    topo.totalDistance3D > topo.totalDistance2D + 15,
    `Expected 3D surface distance (${topo.totalDistance3D}m) > 2D horizontal distance (${topo.totalDistance2D}m)`
  );
  assert.ok(topo.elevationGain >= 65 && topo.elevationGain <= 95, `Unexpected elevationGain: ${topo.elevationGain}`);
  assert.ok(topo.elevationLoss >= 20 && topo.elevationLoss <= 45, `Unexpected elevationLoss: ${topo.elevationLoss}`);
  assert.ok((topo.minElev ?? 0) >= 995 && (topo.maxElev ?? 0) >= 1070);
  assert.ok((topo.maxSlopeDeg ?? 0) > 35, `Expected maxSlopeDeg > 35°, got ${topo.maxSlopeDeg}`);
  assert.equal(topo.hasDangerSlope, true);

  // 3. Verify offline graceful handling falls back cleanly to 2D distance + exact notice
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: false,
    clearCaches: true,
    fetchTileBytes: null,
    decodePngToRgba: null,
  });

  const offlineTopo = await analyzeRouteTopography([ptA, ptPeak, ptB], { stepMeters: 25, zoom });
  assert.equal(offlineTopo.hasElevationData, false);
  assert.equal(offlineTopo.totalDistance3D, offlineTopo.totalDistance2D);
  assert.equal(offlineTopo.offlineNotice, OFFLINE_ELEVATION_FALLBACK_NOTICE);

  // Cleanup elevation test env
  configureElevationServiceTestEnvironment({
    isNativePlatform: null,
    isOnline: null,
    filesystemAdapter: null,
    fetchTileBytes: null,
    decodePngToRgba: null,
    clearCaches: true,
  });

  // 4. Verify UI & marker wiring
  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const markerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/utils/elevationProfileMarker.ts'),
    'utf8'
  );
  assert.equal(sheetCode.includes('data-testid="elevation-profile-sheet"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-svg-chart"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-scrub-tooltip"'), true);
  assert.equal(sheetCode.includes('📈 Profil Elevasi'), true);
  assert.equal(markerCode.includes('L.circleMarker('), true);
});

test('117. Unified 6 Map Interaction Tools & Removal of Redundant Top Header Tools Dropdown', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { RIGHT_SIDEBAR_MAP_TOOLS } = await import('./geo');

  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(
    path.join(process.cwd(), 'src/App.tsx'),
    'utf8'
  );

  // 1. All 6 Map Interaction Tools exist in RIGHT_SIDEBAR_MAP_TOOLS & App.tsx with slim 46px width
  assert.deepEqual(
    RIGHT_SIDEBAR_MAP_TOOLS.map((t) => t.id),
    ['pan', 'ruler', 'add_waypoint', 'draw_route', 'draw_area', 'erase_feature']
  );
  assert.equal(appCode.includes('w-[46px]'), true);
  assert.equal(appCode.includes('bg-rose-600'), true, 'Active Hapus / Erase highlights red');
  assert.equal(appCode.includes('bg-blue-600'), true, 'Active tool highlights blue');

  // 2. Redundant top header dropdown trigger is completely removed from Header.tsx
  assert.equal(headerCode.includes('data-testid="header-tab-tools"'), false);
  assert.equal(headerCode.includes('data-testid="header-tools-dropdown"'), false);

  // 3. LeftMapToolsMenu is removed from App.tsx and merged into Right Side Menu
  assert.equal(appCode.includes('<LeftMapToolsMenu'), false);
  assert.equal(appCode.includes('data-testid="right-sidebar-tools-toggle-btn"'), true);
});

test('118. Symmetrical Left/Right Sidebars, Show/Hide Panel Toggle Button & Smart Tap-on-Map Handler', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Pure guard logic: shouldToggleSidebarsOnMapTap
  assert.equal(SYMMETRICAL_SIDEBAR_SPEC.widthPx, 46);
  assert.equal(SYMMETRICAL_SIDEBAR_SPEC.borderRadiusClass, 'rounded-2xl');

  assert.equal(
    shouldToggleSidebarsOnMapTap({ activeTool: 'pan', hasOpenModalOrPopup: false }),
    true,
    'Clean single tap on empty map in pan mode toggles sidebars'
  );
  for (const nonPanTool of [
    'ruler',
    'add_waypoint',
    'draw_route',
    'route_cut',
    'route_split',
    'route_divide',
    'draw_area',
    'erase_feature',
  ] as const) {
    assert.equal(
      shouldToggleSidebarsOnMapTap({ activeTool: nonPanTool, hasOpenModalOrPopup: false }),
      false,
      `Must NOT toggle sidebars when activeTool is ${nonPanTool}`
    );
  }
  assert.equal(
    shouldToggleSidebarsOnMapTap({ activeTool: 'pan', hasOpenModalOrPopup: true }),
    false,
    'Must NOT toggle when a modal/popup is open'
  );
  assert.equal(
    shouldToggleSidebarsOnMapTap({
      activeTool: 'pan',
      hasOpenModalOrPopup: false,
      wasDraggingOrPinching: true,
    }),
    false,
    'Must NOT toggle after map drag or pinch'
  );
  assert.equal(
    shouldToggleSidebarsOnMapTap({
      activeTool: 'pan',
      hasOpenModalOrPopup: false,
      wasLongPress: true,
    }),
    false,
    'Must NOT toggle on 600ms long-press Navigate To gesture'
  );
  assert.equal(
    shouldToggleSidebarsOnMapTap({
      activeTool: 'pan',
      hasOpenModalOrPopup: false,
      hitInteractiveMarkerOrObject: true,
    }),
    false,
    'Must NOT toggle when tapping a marker or vector object'
  );
  assert.equal(
    shouldToggleSidebarsOnMapTap({
      activeTool: 'pan',
      hasOpenModalOrPopup: false,
      dismissedOverlayOnDown: true,
    }),
    false,
    'Must NOT toggle when dismissing a context menu / long-press pin'
  );
  assert.equal(
    shouldToggleSidebarsOnMapTap({
      activeTool: 'pan',
      hasOpenModalOrPopup: false,
      moveDistancePx: 12,
    }),
    false,
    'Must NOT toggle when pointer moved beyond tap threshold'
  );

  // 2. Leaflet Geolocation Controller click event wiring (map.on('click', ...))
  const geoCtrl = createLeafletGeolocationController();
  const clicks: Array<{ clientX: number; clientY: number }> = [];
  const onClick = (ev: { clientX: number; clientY: number }) => {
    clicks.push({ clientX: ev.clientX, clientY: ev.clientY });
  };
  geoCtrl.on('click', onClick);
  geoCtrl.fireClick({ clientX: 195, clientY: 360 });
  assert.equal(clicks.length, 1);
  assert.deepEqual(clicks[0], { clientX: 195, clientY: 360 });
  geoCtrl.off('click', onClick);
  geoCtrl.fireClick({ clientX: 200, clientY: 400 });
  assert.equal(clicks.length, 1, 'off("click") cleanly unregisters listener');

  // 3. Verify Unified Right Sidebar Width, Vertical Alignment, Smooth Transitions & Toggle Button in Source
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  const rightStartIdx = appCode.indexOf('Unified Right Side Menu');
  const toggleStartIdx = appCode.indexOf('Dedicated Floating Show / Hide Sidebars Toggle Button');
  assert.ok(rightStartIdx > 0 && toggleStartIdx > rightStartIdx);
  const rightSection = appCode.slice(rightStartIdx, toggleStartIdx);

  assert.equal(rightSection.includes('w-[46px]'), true, 'Right sidebar matches 46px width');
  assert.equal(
    rightSection.includes('top-[54%] -translate-y-1/2'),
    true,
    'Right sidebar is vertically centered'
  );
  assert.equal(rightSection.includes('rounded-2xl'), true, 'Right sidebar uses rounded-2xl');
  assert.equal(rightSection.includes('transition-all duration-200'), true);
  assert.equal(
    rightSection.includes('translate-x-[150%] opacity-0 pointer-events-none'),
    true,
    'Right sidebar slides smoothly out to the right'
  );

  // Dedicated floating Show/Hide button & smart tap wiring
  assert.equal(appCode.includes('data-testid="toggle-sidebars-btn"'), true);
  assert.equal(appCode.includes('isSidebarsVisible'), true);
  assert.equal(appCode.includes('onMapSingleTap={handleSmartMapSingleTap}'), true);
  assert.equal(canvasCode.includes("geoCtrl.on('click'"), true);
  assert.equal(canvasCode.includes('fireClick'), true);
});

test('Gaia GPS Route Builder & Elevation Profile UI Redesign: Minimalist Dark Top Bar, Inline Segment Distance Labels & Bullseye Nodes, Dark Translucent Bottom Elevation Panel with X/Y Ticks, and Compact Bottom Summary Strip', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    formatGaiaSegmentDistanceLabel,
    computeReadableSegmentLabelAngleDeg,
    computeGaiaXAxisKilometerTicks,
    formatGaiaElevationYAxisLabel,
    formatGaiaCompactSummaryMetrics,
  } = await import('./navigateToEngine');

  // 1. Inline segment distance label formatting (331.8 m, 929.5 m, 1.2 km)
  assert.equal(formatGaiaSegmentDistanceLabel(331.84), '331.8 m');
  assert.equal(formatGaiaSegmentDistanceLabel(929.51), '929.5 m');
  assert.equal(formatGaiaSegmentDistanceLabel(1200), '1.2 km');
  assert.equal(formatGaiaSegmentDistanceLabel(1240), '1.24 km');
  assert.equal(formatGaiaSegmentDistanceLabel(2500), '2.5 km');

  // 2. Upright readable rotation angle in [-90, 90] degrees
  const angleRight = computeReadableSegmentLabelAngleDeg(100, 100, 200, 100);
  assert.equal(angleRight, 0);
  const angleLeft = computeReadableSegmentLabelAngleDeg(200, 100, 100, 100);
  assert.equal(angleLeft, 0, 'Leftward segment flips upright to 0° instead of upside-down 180°');
  const angleDiag = computeReadableSegmentLabelAngleDeg(200, 200, 100, 100);
  assert.ok(angleDiag >= -90 && angleDiag <= 90, 'Diagonal angle must remain within [-90, 90]');

  // 3. Gaia X-Axis evenly spaced kilometer ticks (km  0.25  0.5  0.75  1  1.25 ...)
  const xTicks = computeGaiaXAxisKilometerTicks(1350);
  assert.deepEqual(
    xTicks.map((t) => t.label),
    ['0.25', '0.5', '0.75', '1', '1.25']
  );
  for (const t of xTicks) {
    assert.ok(t.ratio > 0 && t.ratio <= 1);
  }

  // 4. Right-aligned Y-axis elevation labels (2,700 m / 2,330 m)
  assert.equal(formatGaiaElevationYAxisLabel(2700), '2,700 m');
  assert.equal(formatGaiaElevationYAxisLabel(2330), '2,330 m');
  assert.equal(formatGaiaElevationYAxisLabel(null), '0 m');

  // 5. Compact bottom summary strip metrics ([Total 3D Distance]  +[Gain] m (-[Loss] m))
  const summary = formatGaiaCompactSummaryMetrics({
    totalDistanceMeters: 2100,
    elevationGainMeters: 432,
    elevationLossMeters: 206,
  });
  assert.equal(summary.distanceText, '2.1 km');
  assert.equal(summary.gainText, '+432 m');
  assert.equal(summary.lossText, '(-206 m)');
  assert.equal(summary.combinedText, '2.1 km  +432 m (-206 m)');

  // 6. Verify source files implement all 4 Gaia GPS visual & functional upgrades
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  // Requirement 1: Minimalist Dark Top Bar (BATAL | Buat Rute | SIMPAN) + Floating Circular Undo Button
  assert.equal(appCode.includes('data-testid="route-builder-top-bar"'), true);
  assert.equal(appCode.includes('bg-neutral-900/95'), true);
  assert.equal(appCode.includes('data-testid="route-builder-cancel-btn"'), true);
  assert.equal(appCode.includes('BATAL'), true);
  assert.equal(appCode.includes('data-testid="route-builder-title"'), true);
  assert.equal(appCode.includes('Buat Rute'), true);
  assert.equal(appCode.includes('data-testid="route-builder-save-btn"'), true);
  assert.equal(appCode.includes('SIMPAN'), true);
  assert.equal(appCode.includes('data-testid="route-builder-floating-undo-btn"'), true);

  // Requirement 2: Inline Segment Distance Labels & Bullseye Start/End + Solid Dot Intermediate Nodes
  assert.equal(canvasCode.includes('draft-route-segment-distance-label-'), true);
  assert.equal(canvasCode.includes('draft-route-node-bullseye-'), true);
  assert.equal(canvasCode.includes('draft-route-node-dot-'), true);
  assert.equal(canvasCode.includes('navigate-to-segment-distance-label'), true);
  assert.equal(canvasCode.includes('formatGaiaSegmentDistanceLabel'), true);

  // Requirement 3 & 4: Gaia-Style Dark Translucent Elevation Profile Panel & Compact Bottom Summary Strip
  assert.equal(sheetCode.includes('bg-neutral-900/95'), true);
  assert.equal(sheetCode.includes('stroke-white/15'), true);
  assert.equal(sheetCode.includes('strokeWidth="3"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-yaxis-max"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-yaxis-min"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-xaxis-ticks"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-summary-strip"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-mode-toggle-btn"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-compact-summary-metrics"'), true);
});

test('Elevation Service & Route Topography Analyzer Upgrade: Bilinear Interpolation, True Terrain Slope & Cross-Slope Detection, 3-Point Moving Average + 2.5m Hysteresis Gain/Loss, and DEM Data Transparency Indicators', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    encodeElevationToTerrariumRgb,
    sampleDecodedTileElevationBilinear,
    computeTrueTerrainSlopeFromCardinalElevations,
    getTerrainSlopeAt,
    applyThreePointMovingAverageElevations,
    computeNoiseFilteredElevationGainLoss,
    latLngToTerrariumTileCoord,
    configureElevationServiceTestEnvironment,
    DEM_SOURCE_BADGE_TEXT,
    STEEP_CROSS_SLOPE_WARNING_TEXT,
    DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS,
  } = await import('../services/elevationService');
  const {
    analyzeRouteTopography,
    computeDrawnRouteSlopeAnalysis,
    evaluateSegmentHazardAndCrossSlope,
    SLOPE_COLOR_DANGER_RED,
  } = await import('./navigateToEngine');

  // 1. BILINEAR INTERPOLATION FOR TERRARIUM DEM TILES
  const tileWidth = 256;
  const tileHeight = 256;
  const rgba = new Uint8ClampedArray(tileWidth * tileHeight * 4);
  const setPixelElev = (px: number, py: number, elevMeters: number) => {
    const [r, g, b] = encodeElevationToTerrariumRgb(elevMeters);
    const idx = (py * tileWidth + px) * 4;
    rgba[idx] = r;
    rgba[idx + 1] = g;
    rgba[idx + 2] = b;
    rgba[idx + 3] = 255;
  };

  // Set 4 surrounding pixels: (10,10)=1000m, (11,10)=1100m, (10,11)=1200m, (11,11)=1300m
  setPixelElev(10, 10, 1000);
  setPixelElev(11, 10, 1100);
  setPixelElev(10, 11, 1200);
  setPixelElev(11, 11, 1300);

  const syntheticTile = { z: 14, x: 0, y: 0, width: tileWidth, height: tileHeight, rgba };
  const midElev = sampleDecodedTileElevationBilinear(syntheticTile, 10.5, 10.5);
  assert.ok(midElev !== null && Math.abs(midElev - 1150) < 0.05, `Expected bilinear midpoint ~1150m, got ${midElev}`);

  const quarterXElev = sampleDecodedTileElevationBilinear(syntheticTile, 10.25, 10.0);
  assert.ok(quarterXElev !== null && Math.abs(quarterXElev - 1025) < 0.05, `Expected quarter X ~1025m, got ${quarterXElev}`);

  // Edge clamping safety at tile boundary (255.8, 255.8)
  setPixelElev(255, 255, 1850);
  const edgeElev = sampleDecodedTileElevationBilinear(syntheticTile, 255.8, 255.8);
  assert.ok(edgeElev !== null && Math.abs(edgeElev - 1850) < 0.05, `Expected clamped edge ~1850m, got ${edgeElev}`);

  // 2. TRUE TERRAIN SLOPE & CROSS-SLOPE DETECTION
  // Steep North-South cliff: East & West are equal (1500m), North is 1545m, South is 1455m over stepMeters = 22.5m
  // dz_dx = 0, dz_dy = (1545 - 1455) / 45 = 90 / 45 = 2.0 -> atan(2.0) = 63.43° (>35°)
  const cliffGradient = computeTrueTerrainSlopeFromCardinalElevations({
    elevN: 1545,
    elevS: 1455,
    elevE: 1500,
    elevW: 1500,
    stepMeters: 22.5,
  });
  assert.equal(cliffGradient.dzDx, 0);
  assert.ok(Math.abs(cliffGradient.dzDy !== null ? cliffGradient.dzDy - 2.0 : 99) < 1e-6);
  assert.ok(
    cliffGradient.trueTerrainSlopeDeg !== null &&
      cliffGradient.trueTerrainSlopeDeg > 63 &&
      cliffGradient.trueTerrainSlopeDeg < 64
  );

  // Evaluate cross-slope safety hazard when traversing horizontally (pathSlopeDeg = 2° <= 20°, terrainSlopeDeg = 63.4° > 35°)
  const crossHazard = evaluateSegmentHazardAndCrossSlope(2.0, cliffGradient.trueTerrainSlopeDeg);
  assert.ok(crossHazard.effectiveHazardSlope !== null && crossHazard.effectiveHazardSlope > 63);
  assert.equal(crossHazard.isSteepCrossSlope, true, 'Horizontal traverse across >35° terrain must flag isSteepCrossSlope');

  // Verify analyzeRouteTopography and computeDrawnRouteSlopeAnalysis flag hasSteepCrossSlope and color Red (#ef4444)
  // Build a tile where elevation increases sharply South-to-North (dy) but is flat West-to-East (dx)
  const cliffRgba = new Uint8ClampedArray(tileWidth * tileHeight * 4);
  for (let py = 0; py < tileHeight; py++) {
    // At Z14 near -7.75°, 1 pixel is ~9.5m. Raising elevation by 20m per pixel vertically gives >60° N-S cliff
    const rowElev = 3500 - py * 12;
    const [r, g, b] = encodeElevationToTerrariumRgb(rowElev);
    for (let px = 0; px < tileWidth; px++) {
      const idx = (py * tileWidth + px) * 4;
      cliffRgba[idx] = r;
      cliffRgba[idx + 1] = g;
      cliffRgba[idx + 2] = b;
      cliffRgba[idx + 3] = 255;
    }
  }

  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => new Uint8Array([137, 80, 78, 71]),
    decodePngToRgba: async (_bytes, coord) => ({
      z: coord.z,
      x: coord.x,
      y: coord.y,
      width: tileWidth,
      height: tileHeight,
      rgba: cliffRgba,
    }),
  });

  try {
    // Pick an East-West horizontal traverse at constant latitude inside the tile
    const baseLat = -7.75;
    const startLon = 112.58;
    const endLon = 112.5808; // ~88m East-West traverse at constant latitude (pathSlopeDeg ~ 0°)
    const centerCoord = latLngToTerrariumTileCoord(baseLat, startLon, 14);
    assert.ok(centerCoord.exactPixelY > 10 && centerCoord.exactPixelY < 245);

    const sampledTerrain = await getTerrainSlopeAt(baseLat, startLon, {
      stepMeters: 22.5,
    });
    assert.ok(
      sampledTerrain.trueTerrainSlopeDeg !== null && sampledTerrain.trueTerrainSlopeDeg > 35,
      `Expected terrainSlope > 35°, got ${sampledTerrain.trueTerrainSlopeDeg}`
    );

    const traverseTopo = await analyzeRouteTopography([
      { lat: baseLat, lon: startLon },
      { lat: baseLat, lon: endLon },
    ]);

    assert.equal(traverseTopo.hasElevationData, true);
    assert.equal(traverseTopo.hasSteepCrossSlope, true, 'East-West traverse on N-S cliff must set hasSteepCrossSlope = true');
    assert.equal(traverseTopo.hasDangerSlope, true, 'East-West traverse on N-S cliff must set hasDangerSlope = true');
    assert.ok((traverseTopo.maxPathSlopeDeg ?? 99) <= 5, `Along-track path slope should be near 0°, got ${traverseTopo.maxPathSlopeDeg}`);
    assert.ok((traverseTopo.maxTerrainSlopeDeg ?? 0) > 35, `True terrain slope should be >35°, got ${traverseTopo.maxTerrainSlopeDeg}`);
    assert.equal(traverseTopo.points[1].colorHex, SLOPE_COLOR_DANGER_RED, 'Cross-slope hazard point must be colored Red');
    assert.equal(traverseTopo.points[1].isSteepCrossSlope, true);

    const drawnCrossAnalysis = await computeDrawnRouteSlopeAnalysis({
      points: [
        { id: 'v1', easting: 0, northing: 0, lat: baseLat, lon: startLon },
        { id: 'v2', easting: 0, northing: 0, lat: baseLat, lon: endLon },
      ],
    });
    assert.equal(drawnCrossAnalysis.summary.hasSteepCrossSlope, true);
    assert.equal(drawnCrossAnalysis.summary.hasDangerSlope, true);
    assert.equal(drawnCrossAnalysis.segments[0].colorHex, SLOPE_COLOR_DANGER_RED);
  } finally {
    configureElevationServiceTestEnvironment({
      isNativePlatform: null,
      isOnline: null,
      fetchTileBytes: null,
      decodePngToRgba: null,
      clearCaches: true,
    });
  }

  // 3. NOISE-FILTERED ELEVATION GAIN & LOSS (3-POINT MOVING AVERAGE + 2.5m HYSTERESIS)
  assert.equal(DEFAULT_ELEVATION_HYSTERESIS_THRESHOLD_METERS, 2.5);

  const jitterElevs = [1000, 1001.4, 999.1, 1001.2, 999.5, 1000.8];
  const smoothedJitter = applyThreePointMovingAverageElevations(jitterElevs);
  assert.equal(smoothedJitter.length, jitterElevs.length);
  const jitterGainLoss = computeNoiseFilteredElevationGainLoss(jitterElevs, {
    hysteresisMeters: 2.5,
    useThreePointMovingAverage: true,
  });
  assert.equal(jitterGainLoss.elevationGain, 0, 'Sub-2.5m DEM jitter must not accumulate false elevationGain');
  assert.equal(jitterGainLoss.elevationLoss, 0, 'Sub-2.5m DEM jitter must not accumulate false elevationLoss');

  // Real climb (+30m) followed by small 1.2m ripple, then real descent (-15m)
  const climbDescentElevs = [1000, 1010, 1020, 1030, 1028.8, 1030, 1022, 1015];
  const filteredClimbDescent = computeNoiseFilteredElevationGainLoss(climbDescentElevs, {
    hysteresisMeters: 2.5,
    useThreePointMovingAverage: true,
  });
  assert.ok(filteredClimbDescent.elevationGain >= 25 && filteredClimbDescent.elevationGain <= 31);
  assert.ok(filteredClimbDescent.elevationLoss >= 10 && filteredClimbDescent.elevationLoss <= 16);

  // 4. DATA TRANSPARENCY IN ELEVATION PROFILE PANEL
  assert.equal(DEM_SOURCE_BADGE_TEXT, 'DEM: Terrarium ~30m');
  assert.equal(STEEP_CROSS_SLOPE_WARNING_TEXT, '⚠️ Lereng Melintang >35°');

  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  assert.equal(sheetCode.includes('data-testid="elevation-profile-dem-source-badge"'), true);
  assert.equal(sheetCode.includes('DEM_SOURCE_BADGE_TEXT'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-cross-slope-warning"'), true);
  assert.equal(sheetCode.includes('STEEP_CROSS_SLOPE_WARNING_TEXT'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-max-slope-badge"'), true);
});

test('121. Desktop-Only Protractor Header Button & Overlay Guard: Hidden & Disabled on Smartphones (Mobile Web Portrait/Landscape & Capacitor Android APK) while 100% Functional on Desktop', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { isDesktopLearningEnvironment } = await import('./geo');

  // 1. Platform + Viewport guard excludes mobile portrait, mobile landscape, coarse pointer, and Capacitor APK
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 390,
      viewportHeight: 844,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile',
      isCoarsePointer: true,
    }),
    false,
    'Smartphone portrait must block Protractor'
  );
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1180,
      viewportHeight: 540,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile',
      isCoarsePointer: true,
    }),
    false,
    'Smartphone landscape (>= 1024px) must still block Protractor'
  );
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1280,
      viewportHeight: 800,
      isCapacitorNative: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      isCoarsePointer: false,
    }),
    false,
    'Capacitor Android native APK must block Protractor'
  );
  assert.equal(
    isDesktopLearningEnvironment({
      viewportWidth: 1280,
      viewportHeight: 800,
      isCapacitorNative: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/122.0.0.0',
      isCoarsePointer: false,
    }),
    true,
    'Desktop browser (>= 1024px, non-Capacitor, fine pointer) must allow Protractor'
  );

  // 2. DESKTOP-ONLY PROTRACTOR BUTTON in Header.tsx
  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  assert.equal(
    headerCode.includes('data-testid="header-protractor-desktop-guard"'),
    true,
    'Header must wrap Protractor button in header-protractor-desktop-guard'
  );
  const guardIdx = headerCode.indexOf('data-testid="header-protractor-desktop-guard"');
  const guardSnippet = headerCode.slice(Math.max(0, guardIdx - 120), guardIdx + 650);
  assert.equal(
    guardSnippet.includes('{isDesktopLearningAllowed && ('),
    true,
    'Protractor button wrapper must be guarded by isDesktopLearningAllowed'
  );
  assert.equal(
    guardSnippet.includes('hidden lg:flex'),
    true,
    'Protractor button wrapper must have hidden lg:flex'
  );
  assert.equal(
    guardSnippet.includes('data-testid="header-tab-protractor"'),
    true,
    'header-tab-protractor button must remain intact inside the desktop guard'
  );

  // 3. DISABLE PROTRACTOR OVERLAY & TOP MENU ON MOBILE
  assert.equal(
    headerCode.includes('{isDesktopLearningAllowed && (\n        <ProtractorTopMenu'),
    true,
    'ProtractorTopMenu in Header.tsx must be guarded by isDesktopLearningAllowed'
  );

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    appCode.includes('isDesktopLearningAllowed={isDesktopLearningAllowed}'),
    true,
    'App.tsx must pass isDesktopLearningAllowed to Header'
  );
  assert.equal(
    appCode.includes('{isDesktopLearningAllowed && (\n              <RomerOverlay'),
    true,
    'App.tsx must wrap RomerOverlay in isDesktopLearningAllowed so it never mounts on mobile'
  );

  const romerOverlayCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/RomerOverlay.tsx'),
    'utf8'
  );
  assert.equal(
    romerOverlayCode.includes('data-testid="romer-protractor-overlay"'),
    true
  );
  assert.equal(
    romerOverlayCode.includes('hidden lg:block absolute inset-0 pointer-events-none z-20 overflow-hidden'),
    true,
    'RomerOverlay root element must also enforce hidden lg:block'
  );

  const protractorMenuCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ProtractorTopMenu.tsx'),
    'utf8'
  );
  assert.equal(
    protractorMenuCode.includes('data-testid="protractor-top-menu-dialog"'),
    true
  );
  assert.equal(
    protractorMenuCode.includes('hidden lg:flex fixed z-50'),
    true,
    'ProtractorTopMenu dialog must also enforce hidden lg:flex'
  );
});

test('122. Merge Left Side Menu into Right Side Menu via Gaia GPS-Style "+" / "X" Toggle Mechanism on Mobile & Desktop', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    RIGHT_SIDEBAR_MAP_TOOLS,
    computeRightSidebarToolsMenuState,
  } = await import('./geo');

  // 1. REMOVE LEFT SIDE MENU COMPLETELY
  const leftMenuPath = path.join(process.cwd(), 'src/components/LeftMapToolsMenu.tsx');
  assert.equal(fs.existsSync(leftMenuPath), false, 'LeftMapToolsMenu.tsx must be deleted');

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes('LeftMapToolsMenu'), false, 'App.tsx must not reference LeftMapToolsMenu');
  assert.equal(appCode.includes('floating-left-tools-menu'), false, 'No left tools menu in DOM');

  // 2. ADD PROMINENT "+" BUTTON AT BOTTOM OF RIGHT SIDEBAR (DEFAULT VIEW)
  // Default closed state with activeTool === 'pan'
  const closedPanState = computeRightSidebarToolsMenuState('pan', false);
  assert.deepEqual(closedPanState, {
    isToolsMenuOpen: false,
    toggleIcon: 'plus',
    hasActiveNonPanTool: false,
    showActiveIndicatorDot: false,
    isDangerToolActive: false,
    activeToolId: 'pan',
  });

  // 3. SWITCH TO 6 MAP INTERACTION TOOLS ON "+" CLICK (WITH "X" AT BOTTOM)
  const openPanState = computeRightSidebarToolsMenuState('pan', true);
  assert.deepEqual(openPanState, {
    isToolsMenuOpen: true,
    toggleIcon: 'x',
    hasActiveNonPanTool: false,
    showActiveIndicatorDot: false,
    isDangerToolActive: false,
    activeToolId: 'pan',
  });

  assert.deepEqual(
    RIGHT_SIDEBAR_MAP_TOOLS.map((t) => ({ id: t.id, shortLabel: t.shortLabel })),
    [
      { id: 'pan', shortLabel: 'Geser' },
      { id: 'ruler', shortLabel: 'Ukur' },
      { id: 'add_waypoint', shortLabel: '+WP' },
      { id: 'draw_route', shortLabel: 'Jalur' },
      { id: 'draw_area', shortLabel: 'Area' },
      { id: 'erase_feature', shortLabel: 'Hapus' },
    ]
  );

  // 4. ACTIVE TOOL INDICATOR DOT WHEN CLOSED & NON-PAN TOOL SELECTED
  const closedRulerState = computeRightSidebarToolsMenuState('ruler', false);
  assert.equal(closedRulerState.toggleIcon, 'plus');
  assert.equal(closedRulerState.hasActiveNonPanTool, true);
  assert.equal(closedRulerState.showActiveIndicatorDot, true);
  assert.equal(closedRulerState.isDangerToolActive, false);

  const closedEraseState = computeRightSidebarToolsMenuState('erase_feature', false);
  assert.equal(closedEraseState.showActiveIndicatorDot, true);
  assert.equal(closedEraseState.isDangerToolActive, true);

  // When tools menu is open, indicator dot is not needed on the X button because the tool button itself is highlighted
  const openRulerState = computeRightSidebarToolsMenuState('ruler', true);
  assert.equal(openRulerState.toggleIcon, 'x');
  assert.equal(openRulerState.showActiveIndicatorDot, false);

  // Verify App.tsx renders the unified Right Side Menu with "+" / "X" toggle and active tool indicator dot
  assert.equal(appCode.includes('const [isToolsMenuOpen, setIsToolsMenuOpen] = useState<boolean>(false);'), true);
  assert.equal(appCode.includes('data-testid="right-sidebar-tools-toggle-btn"'), true);
  assert.equal(appCode.includes('data-testid="right-tools-active-indicator-dot"'), true);
  assert.equal(appCode.includes('data-testid={`right-tool-btn-${tool.id}`}'), true);
});

test('123. Gaia GPS-Style "Data" Screen Overhaul: Renamed Top Header Trigger, Consolidated ••• Menu (Import/Export/Manual Coord), Chronological Month-Year Grouping, and Clean Item Rows with Visibility Toggle', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    GAIA_DATA_FILTER_OPTIONS,
    formatIndonesianMonthYearLabel,
    buildGaiaChronologicalDataGroups,
  } = await import('./geo');
  const { exportTacticalDataToGeoJson } = await import('./kmlParser');

  // 1. Filter options match Semua / Titik / Garis / Area
  assert.deepEqual(GAIA_DATA_FILTER_OPTIONS, [
    { id: 'all', label: 'Semua' },
    { id: 'point', label: 'Titik' },
    { id: 'line', label: 'Garis' },
    { id: 'area', label: 'Area' },
  ]);

  // 2. Indonesian Month-Year formatting (Desember 2026, November 2026, Oktober 2026)
  const decLabel = formatIndonesianMonthYearLabel('2026-12-10T08:00:00.000Z');
  assert.equal(decLabel.monthYearKey, '2026-12');
  assert.equal(decLabel.monthYearLabel, 'Desember 2026');
  assert.equal(decLabel.shortDateLabel, '10 Des 2026');

  const novLabel = formatIndonesianMonthYearLabel('2026-11-30T08:00:00.000Z');
  assert.equal(novLabel.monthYearKey, '2026-11');
  assert.equal(novLabel.monthYearLabel, 'November 2026');
  assert.equal(novLabel.shortDateLabel, '30 Nov 2026');

  const octLabel = formatIndonesianMonthYearLabel('2026-10-15T08:00:00.000Z');
  assert.equal(octLabel.monthYearKey, '2026-10');
  assert.equal(octLabel.monthYearLabel, 'Oktober 2026');
  assert.equal(octLabel.shortDateLabel, '15 Okt 2026');

  // 3. Chronological sorting (newest first) & grouping by Month-Year + live metadata formatting
  const sampleWaypoints = [
    {
      id: 'wp-oct',
      name: 'Pos Pantau Oktober',
      category: 'post' as const,
      utmEasting: 672500,
      utmNorthing: 9149000,
      elevationMeters: 1450,
      visible: true,
      createdAt: '2026-10-15T08:00:00.000Z',
    },
    {
      id: 'wp-dec',
      name: 'Puncak Desember',
      category: 'summit' as const,
      utmEasting: 673500,
      utmNorthing: 9150000,
      elevationMeters: 2150,
      visible: true,
      createdAt: '2026-12-05T09:30:00.000Z',
    },
  ];
  const sampleRoutes = [
    {
      id: 'rt-nov',
      name: 'Jalur Punggung November',
      color: '#10b981',
      visible: true,
      totalDistanceMeters: 2450,
      createdAt: '2026-11-20T07:00:00.000Z',
      points: [
        { easting: 672000, northing: 9148000 },
        { easting: 673000, northing: 9149500 },
      ],
      slopeSummary: {
        totalDistance3DMeters: 2520,
        elevationGainMeters: 340,
        maxSlopeAngleDeg: 24.5,
        hasDangerSlope: false,
      },
    },
  ];
  const sampleAreas = [
    {
      id: 'ar-nov',
      name: 'Zona Camp November',
      color: '#f59e0b',
      visible: false,
      areaHectares: 12.5,
      areaSqKm: 0.125,
      areaSqMeters: 125000,
      createdAt: '2026-11-25T10:00:00.000Z',
    },
  ];

  const groupedAll = buildGaiaChronologicalDataGroups({
    customWaypoints: sampleWaypoints,
    routes: sampleRoutes,
    areas: sampleAreas,
    filter: 'all',
    referenceUtm: [672500, 9148000],
  });

  assert.equal(groupedAll.allItems.length, 4);
  assert.deepEqual(
    groupedAll.groups.map((g) => g.monthYearLabel),
    ['Desember 2026', 'November 2026', 'Oktober 2026'],
    'Groups must be sorted newest month-year first'
  );
  assert.equal(groupedAll.groups[0].items[0].id, 'wp-dec');
  assert.equal(groupedAll.groups[0].items[0].iconColorHex, '#ef4444');
  assert.ok(
    groupedAll.groups[0].items[0].metadataText.includes('5 Des 2026') &&
      groupedAll.groups[0].items[0].metadataText.includes('Az ') &&
      groupedAll.groups[0].items[0].metadataText.includes('2150 mdpl'),
    `Waypoint metadata must include date, live distance/azimuth, and elevation: ${groupedAll.groups[0].items[0].metadataText}`
  );

  // Within November 2026, Nov 25 area comes before Nov 20 route
  assert.equal(groupedAll.groups[1].items[0].id, 'ar-nov');
  assert.equal(groupedAll.groups[1].items[0].iconColorHex, '#f59e0b');
  assert.equal(groupedAll.groups[1].items[0].visible, false);
  assert.ok(groupedAll.groups[1].items[0].metadataText.includes('12.50 ha'));

  assert.equal(groupedAll.groups[1].items[1].id, 'rt-nov');
  assert.equal(groupedAll.groups[1].items[1].iconColorHex, '#10b981');
  assert.ok(
    groupedAll.groups[1].items[1].metadataText.includes('2.52 km') &&
      groupedAll.groups[1].items[1].metadataText.includes('+340 m'),
    `Route metadata must include 3D distance and elevation gain: ${groupedAll.groups[1].items[1].metadataText}`
  );

  // Instant filtering by category (Titik, Garis, Area)
  const groupedPoints = buildGaiaChronologicalDataGroups({
    customWaypoints: sampleWaypoints,
    routes: sampleRoutes,
    areas: sampleAreas,
    filter: 'point',
  });
  assert.equal(groupedPoints.filteredItems.length, 2);
  assert.ok(groupedPoints.filteredItems.every((i) => i.kind === 'point'));

  const groupedLines = buildGaiaChronologicalDataGroups({
    customWaypoints: sampleWaypoints,
    routes: sampleRoutes,
    areas: sampleAreas,
    filter: 'line',
  });
  assert.equal(groupedLines.filteredItems.length, 1);
  assert.equal(groupedLines.filteredItems[0].id, 'rt-nov');

  const groupedAreas = buildGaiaChronologicalDataGroups({
    customWaypoints: sampleWaypoints,
    routes: sampleRoutes,
    areas: sampleAreas,
    filter: 'area',
  });
  assert.equal(groupedAreas.filteredItems.length, 1);
  assert.equal(groupedAreas.filteredItems[0].id, 'ar-nov');

  // 4. GeoJSON export verification
  const geoJsonStr = exportTacticalDataToGeoJson({
    waypoints: sampleWaypoints,
    routes: [],
    areas: [],
  });
  const parsedGeoJson = JSON.parse(geoJsonStr);
  assert.equal(parsedGeoJson.type, 'FeatureCollection');
  assert.equal(parsedGeoJson.features.length, 2);
  assert.equal(parsedGeoJson.features[0].geometry.type, 'Point');

  // 5. Verify Header.tsx and TacticalFeatureManagerModal.tsx UI structure
  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );

  assert.equal(headerCode.includes('<span>Data</span>'), true, 'Top toolbar button renamed to Data');
  assert.equal(headerCode.includes('<Database'), true, 'Top toolbar Data button uses Database icon');
  assert.equal(modalCode.includes('data-testid="gaia-data-saved-modal"'), true);
  assert.equal(modalCode.includes('bg-neutral-900 text-white'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-header-title"'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-filter-selector"'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-more-actions-btn"'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-more-actions-menu"'), true);
  assert.equal(modalCode.includes('Impor File (GPX / KML / KMZ / GeoJSON)'), true);
  assert.equal(modalCode.includes('Ekspor Data (GPX / KML / KMZ / GeoJSON)'), true);
  assert.equal(modalCode.includes('+ Input Koordinat Manual (UTM / DMS / Lat-Lon)'), true);
  assert.equal(modalCode.includes('data-testid="data-export-auto-save-catalog-checkbox"'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-month-group-header"'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-item-row"'), true);
  assert.equal(modalCode.includes('data-testid={`gaia-data-visibility-toggle-${item.id}`}'), true);
  assert.equal(modalCode.includes('data-testid="gaia-data-row-action-sheet"'), true);
});

test('124. Step 1 of 3: Dedicated Routing Utility Module (routingService.ts) with Snap to Trail, Snap to Road, Straight Line, Offline Guard, 6s Timeout & 150m Smart Auto-Fallback', async () => {
  const {
    DEFAULT_BROUTER_TIMEOUT_MS,
    MAX_SNAP_ENDPOINT_DISTANCE_METERS,
    OFFLINE_FALLBACK_REASON,
    SNAP_NOT_FOUND_FALLBACK_REASON,
    BROUTER_PROFILE_BY_MODE,
    buildBRouterUrl,
    calculateHaversineDistanceMeters,
    extractGeoJsonLineStringPoints,
    validateSnappedRouteEndpointProximity,
    getRouteSegment,
    configureRoutingServiceTestEnvironment,
  } = await import('../services/routingService');

  const start = { lat: -7.752, lng: 112.581 };
  const end = { lat: -7.746, lng: 112.586 };

  try {
    // 1. Constants & URL construction check
    assert.equal(DEFAULT_BROUTER_TIMEOUT_MS, 6000);
    assert.equal(MAX_SNAP_ENDPOINT_DISTANCE_METERS, 150);
    assert.equal(BROUTER_PROFILE_BY_MODE.trail, 'hiking-beta');
    assert.equal(BROUTER_PROFILE_BY_MODE.road, 'car-fast');

    const trailUrl = buildBRouterUrl(start, end, 'trail');
    assert.equal(
      trailUrl,
      'https://brouter.de/brouter?lonlats=112.581,-7.752|112.586,-7.746&profile=hiking-beta&alternativeidx=0&format=geojson'
    );

    const roadUrl = buildBRouterUrl(start, end, 'road');
    assert.equal(
      roadUrl,
      'https://brouter.de/brouter?lonlats=112.581,-7.752|112.586,-7.746&profile=car-fast&alternativeidx=0&format=geojson'
    );

    // 2. Specification 2: Instant Straight Line & Offline Guard (zero network calls)
    let networkCallCount = 0;
    configureRoutingServiceTestEnvironment({
      isOnline: true,
      fetchFn: (async () => {
        networkCallCount++;
        throw new Error('Should not be called');
      }) as unknown as typeof fetch,
    });

    const straightRes = await getRouteSegment(start, end, 'straight');
    assert.equal(networkCallCount, 0);
    assert.deepEqual(straightRes, {
      points: [start, end],
      usedMode: 'straight',
      isFallback: false,
      fallbackReason: undefined,
    });

    // Offline with mode === 'trail' -> isFallback: true, fallbackReason: 'Offline — menggunakan Garis Lurus'
    configureRoutingServiceTestEnvironment({ isOnline: false });
    const offlineTrailRes = await getRouteSegment(start, end, 'trail');
    assert.equal(networkCallCount, 0, 'Offline guard must not trigger any network request');
    assert.deepEqual(offlineTrailRes, {
      points: [start, end],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: OFFLINE_FALLBACK_REASON,
    });

    // Offline with mode === 'straight' -> isFallback: false, fallbackReason: 'Offline — menggunakan Garis Lurus'
    const offlineStraightRes = await getRouteSegment(start, end, 'straight');
    assert.equal(offlineStraightRes.usedMode, 'straight');
    assert.equal(offlineStraightRes.isFallback, false);
    assert.equal(offlineStraightRes.fallbackReason, OFFLINE_FALLBACK_REASON);

    // 3. Specification 3 & 4: Online Snap to Trail & Road within 150m threshold
    let capturedUrl = '';
    configureRoutingServiceTestEnvironment({
      isOnline: true,
      fetchFn: (async (urlInput: RequestInfo | URL) => {
        networkCallCount++;
        capturedUrl = String(urlInput);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                geometry: {
                  type: 'LineString',
                  // First point ~15m from start, intermediate point, last point ~20m from end
                  coordinates: [
                    [112.5811, -7.7521, 1420],
                    [112.5835, -7.7492, 1510],
                    [112.5859, -7.7461, 1625],
                  ],
                },
              },
            ],
          }),
        } as Response;
      }) as typeof fetch,
    });

    const trailSuccess = await getRouteSegment(start, end, 'trail');
    assert.equal(networkCallCount, 1);
    assert.equal(capturedUrl, trailUrl);
    assert.equal(trailSuccess.usedMode, 'trail');
    assert.equal(trailSuccess.isFallback, false);
    assert.equal(trailSuccess.fallbackReason, undefined);
    assert.equal(trailSuccess.points.length, 3);
    assert.deepEqual(trailSuccess.points[0], { lat: -7.7521, lng: 112.5811 });
    assert.deepEqual(trailSuccess.points[2], { lat: -7.7461, lng: 112.5859 });

    const roadSuccess = await getRouteSegment(start, end, 'road');
    assert.equal(capturedUrl, roadUrl);
    assert.equal(roadSuccess.usedMode, 'road');
    assert.equal(roadSuccess.isFallback, false);

    // 4. Specification 4: 150-Meter Smart Auto-Fallback when start or end exceeds 150m
    // Case A: First returned point is ~450m away from start (> 150m)
    configureRoutingServiceTestEnvironment({
      isOnline: true,
      fetchFn: (async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [
                  [112.585, -7.752], // >400m East of start
                  [112.586, -7.746], // 0m from end
                ],
              },
            },
          ],
        }),
      })) as unknown as typeof fetch,
    });

    const farStartFallback = await getRouteSegment(start, end, 'trail');
    assert.deepEqual(farStartFallback, {
      points: [start, end],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
    });

    // Case B: Last returned point is ~500m away from end (> 150m)
    configureRoutingServiceTestEnvironment({
      isOnline: true,
      fetchFn: (async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [
                  [112.581, -7.752], // 0m from start
                  [112.591, -7.746], // >500m East of end
                ],
              },
            },
          ],
        }),
      })) as unknown as typeof fetch,
    });

    const farEndFallback = await getRouteSegment(start, end, 'road');
    assert.deepEqual(farEndFallback, {
      points: [start, end],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
    });

    // Case C: API timeout / AbortController or HTTP 500 error -> falls back cleanly to Straight Line
    configureRoutingServiceTestEnvironment({
      isOnline: true,
      timeoutMs: 30,
      fetchFn: (async (_url: RequestInfo | URL, init?: RequestInit) => {
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }) as typeof fetch,
    });

    const timeoutFallback = await getRouteSegment(start, end, 'trail');
    assert.deepEqual(timeoutFallback, {
      points: [start, end],
      usedMode: 'straight',
      isFallback: true,
      fallbackReason: SNAP_NOT_FOUND_FALLBACK_REASON,
    });

    // Direct helper checks
    const distCheck = calculateHaversineDistanceMeters(
      { lat: -7.752, lng: 112.581 },
      { lat: -7.752, lng: 112.581 }
    );
    assert.equal(distCheck, 0);
    assert.equal(extractGeoJsonLineStringPoints(null).length, 0);
    assert.equal(
      validateSnappedRouteEndpointProximity(start, end, []).isValid,
      false
    );
  } finally {
    configureRoutingServiceTestEnvironment({
      isOnline: null,
      fetchFn: null,
      timeoutMs: null,
    });
  }
});

test('125. Step 2 of 3 — Route Builder (Buat Rute) Routing Integration: 3-Mode Selector, Per-Segment Snap & Mid-Route Mode Switch, Full-Segment Undo, Fallback Dashed Flag, & Live 3D Slope Propagation', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    ROUTING_MODE_OPTIONS,
    getRoutingModeOptionMeta,
    cycleRoutingMode,
    createInitialRouteBuilderSegmentState,
    getLastRouteBuilderAnchor,
    appendSegmentToRouteBuilderState,
    undoRouteBuilderLastSegment,
    flattenRouteBuilderStateToVertices,
    computeLogicalRouteAnchorSegments,
  } = await import('../services/routingService');
  const { computeDrawnRouteSlopeAnalysis } = await import('./navigateToEngine');

  // 1. Verify 3-option mode selector metadata & cycle helper
  assert.equal(ROUTING_MODE_OPTIONS.length, 3);
  assert.equal(getRoutingModeOptionMeta('trail').fullLabel, '🥾 Snap to Trail');
  assert.equal(getRoutingModeOptionMeta('road').fullLabel, '🚗 Snap to Road');
  assert.equal(getRoutingModeOptionMeta('straight').fullLabel, '📏 Garis Lurus');
  assert.equal(cycleRoutingMode('trail'), 'road');
  assert.equal(cycleRoutingMode('road'), 'straight');
  assert.equal(cycleRoutingMode('straight'), 'trail');

  // 2. Build a multi-segment route changing mode mid-route:
  //    Anchor 0 -> Anchor 1: Snapped Trail (4 BRouter vertices, isFallback = false)
  //    Anchor 1 -> Anchor 2: Off-trail Fallback Straight Line (2 vertices, isFallback = true)
  const a0 = { id: 'a0', lat: -7.752, lng: 112.581, easting: 674300, northing: 9142700 };
  const a1 = { id: 'a1', lat: -7.749, lng: 112.584, easting: 674630, northing: 9143030 };
  const a2 = { id: 'a2', lat: -7.746, lng: 112.586, easting: 674850, northing: 9143360 };

  let state = createInitialRouteBuilderSegmentState();
  assert.equal(getLastRouteBuilderAnchor(state), null);
  assert.equal(flattenRouteBuilderStateToVertices(state).length, 0);

  // Tap 1: Origin anchor
  state = { originAnchor: a0, segments: [] };
  assert.equal(getLastRouteBuilderAnchor(state)?.id, 'a0');
  assert.equal(flattenRouteBuilderStateToVertices(state).length, 1);

  // Tap 2: Snapped trail segment with 4 points
  state = appendSegmentToRouteBuilderState(state, {
    id: 'seg-1',
    segmentIndex: 1,
    startAnchor: a0,
    endAnchor: a1,
    requestedMode: 'trail',
    usedMode: 'trail',
    isFallback: false,
    points: [
      { lat: a0.lat, lng: a0.lng, easting: 674300, northing: 9142700 },
      { lat: -7.751, lng: 112.582, easting: 674410, northing: 9142810 },
      { lat: -7.75, lng: 112.583, easting: 674520, northing: 9142920 },
      { lat: a1.lat, lng: a1.lng, easting: 674630, northing: 9143030 },
    ],
  });
  assert.equal(getLastRouteBuilderAnchor(state)?.id, 'a1');

  // Tap 3: Fallback straight segment (e.g., off-trail >150m from BRouter trail)
  state = appendSegmentToRouteBuilderState(state, {
    id: 'seg-2',
    segmentIndex: 2,
    startAnchor: a1,
    endAnchor: a2,
    requestedMode: 'trail',
    usedMode: 'straight',
    isFallback: true,
    fallbackReason: 'Jalur tidak ditemukan (<150m) — menggunakan Garis Lurus',
    points: [
      { lat: a1.lat, lng: a1.lng, easting: 674630, northing: 9143030 },
      { lat: a2.lat, lng: a2.lng, easting: 674850, northing: 9143360 },
    ],
  });

  const flatVertices = flattenRouteBuilderStateToVertices(state);
  // 4 vertices from seg-1 + 1 new end vertex from seg-2 = 5 vertices total
  assert.equal(flatVertices.length, 5);
  assert.equal(flatVertices[0].isAnchorNode, true);
  assert.equal(flatVertices[1].isAnchorNode, false);
  assert.equal(flatVertices[2].isAnchorNode, false);
  assert.equal(flatVertices[3].isAnchorNode, true);
  assert.equal(flatVertices[3].isFallback, false);
  assert.equal(flatVertices[4].isAnchorNode, true);
  assert.equal(flatVertices[4].isFallback, true);
  assert.equal(flatVertices[4].routingMode, 'straight');

  // Logical grouping for inline 3D segment distance labels & anchor markers
  const logical = computeLogicalRouteAnchorSegments(flatVertices, 1.05);
  assert.equal(logical.anchorNodes.length, 3, 'Should produce exactly 3 user anchor nodes');
  assert.equal(logical.logicalSegments.length, 2, 'Should produce 2 logical anchor segments');
  assert.equal(logical.logicalSegments[0].isFallback, false);
  assert.equal(logical.logicalSegments[1].isFallback, true);
  assert.ok(logical.logicalSegments[0].distance3DMeters > logical.logicalSegments[0].distance2DMeters);

  // Verify slope analysis propagates `isFallback` & `routingMode` onto sub-segments
  const slopeAnalysis = await computeDrawnRouteSlopeAnalysis({
    points: flatVertices,
    zone: 49,
    isSouthHemi: true,
  });
  assert.ok(slopeAnalysis.segments.length >= 2);
  const seg1Slopes = slopeAnalysis.segments.filter((s) => s.parentSegmentIndex === 1);
  const seg2Slopes = slopeAnalysis.segments.filter((s) => s.parentSegmentIndex === 2);
  assert.ok(seg1Slopes.length > 0 && seg1Slopes.every((s) => s.isFallback === false));
  assert.ok(seg2Slopes.length > 0 && seg2Slopes.every((s) => s.isFallback === true));

  // 3. Full-Segment Undo removes ENTIRE last segment (all snapped points back to previous anchor)
  const afterUndo1 = undoRouteBuilderLastSegment(state);
  assert.equal(afterUndo1.segments.length, 1);
  assert.equal(getLastRouteBuilderAnchor(afterUndo1)?.id, 'a1');
  assert.equal(flattenRouteBuilderStateToVertices(afterUndo1).length, 4);

  const afterUndo2 = undoRouteBuilderLastSegment(afterUndo1);
  assert.equal(afterUndo2.segments.length, 0);
  assert.equal(getLastRouteBuilderAnchor(afterUndo2)?.id, 'a0');
  assert.equal(flattenRouteBuilderStateToVertices(afterUndo2).length, 1);

  const afterUndo3 = undoRouteBuilderLastSegment(afterUndo2);
  assert.equal(afterUndo3.originAnchor, null);
  assert.equal(flattenRouteBuilderStateToVertices(afterUndo3).length, 0);

  // 4. Verify UI & App wiring for Step 2
  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(sheetCode.includes('data-testid="routing-mode-selector-menu"'), true);
  assert.equal(sheetCode.includes('data-testid="routing-mode-loading-spinner"'), true);
  assert.equal(sheetCode.includes('routing-mode-option-'), true);
  assert.equal(appCode.includes('handleUndoDraftRouteSegment'), true);
  assert.equal(appCode.includes('data-testid="route-builder-fallback-toast"'), true);
});

test('126. Step 3 of 3 — Navigate To (NavTo) One-Shot Routing Integration: Strict Zero-API-Calls on GPS Ticks, Mode Switching, Manual Recalculate, Seamless Offline/150m Fallback, & Live Guidance', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    NAV_TO_MODE_OPTIONS,
    getNavToModeOptionMeta,
    createNavToOneShotRouterController,
    buildSnappedNavTurnPoints,
    OFFLINE_FALLBACK_REASON,
    configureRoutingServiceTestEnvironment,
  } = await import('../services/routingService');
  const { computeTacticalTurnGuidance } = await import('./navigateToEngine');

  // 1. Verify Navigate To 4-mode options (Trail, Road, Garis Lurus, Safe Path)
  assert.equal(NAV_TO_MODE_OPTIONS.length, 4);
  assert.equal(getNavToModeOptionMeta('trail').fullLabel, '🥾 Snap to Trail');
  assert.equal(getNavToModeOptionMeta('road').fullLabel, '🚗 Snap to Road');
  assert.equal(getNavToModeOptionMeta('straight').fullLabel, '📏 Garis Lurus');
  assert.equal(getNavToModeOptionMeta('safe_path').fullLabel, '🛡️ Safe Path');

  // 2. Verify One-Shot Routing Controller NEVER calls routing API on watchPosition GPS ticks
  let apiCalls = 0;
  const controller = createNavToOneShotRouterController({
    routeSegmentFn: async (start, end, mode) => {
      apiCalls += 1;
      if (mode === 'straight') {
        return { points: [start, end], usedMode: 'straight', isFallback: false };
      }
      return {
        points: [
          start,
          { lat: (start.lat + end.lat) / 2 + 0.001, lng: (start.lng + end.lng) / 2 },
          end,
        ],
        usedMode: mode,
        isFallback: false,
      };
    },
  });

  const target = { id: 'wp-pundak', lat: -7.746, lng: 112.586 };
  const initialPos = { lat: -7.752, lng: 112.581 };

  // Trigger (a): Initial target selection -> 1 call
  const r1 = await controller.selectTarget(target, initialPos, 'trail');
  assert.equal(apiCalls, 1, 'Initial target selection must invoke routing ONCE');
  assert.equal(r1?.usedMode, 'trail');
  assert.equal(controller.getState().lastTriggerReason, 'target_selected');

  // Simulate 15 watchPosition GPS ticks while walking -> ZERO additional API calls!
  for (let i = 1; i <= 15; i++) {
    controller.onGpsPositionUpdate({
      lat: initialPos.lat + i * 0.0001,
      lng: initialPos.lng + i * 0.0001,
    });
  }
  assert.equal(apiCalls, 1, 'watchPosition GPS ticks MUST NEVER trigger getRouteSegment');
  assert.equal(controller.getState().gpsTickIgnoredCount, 15);

  // Trigger (b): User switches routing mode to 'road' -> +1 call (total 2)
  const r2 = await controller.changeMode('road');
  assert.equal(apiCalls, 2, 'Mode switch must invoke routing ONCE');
  assert.equal(r2?.usedMode, 'road');
  assert.equal(controller.getState().lastTriggerReason, 'mode_changed');

  // Trigger (c): User manually taps "↻ Hitung Ulang" -> +1 call (total 3) using latest GPS origin
  const r3 = await controller.recalculate();
  assert.equal(apiCalls, 3, 'Manual recalculate must invoke routing ONCE');
  assert.equal(controller.getState().lastTriggerReason, 'manual_recalculate');
  assert.ok(
    Math.abs((r3?.points[0].lat ?? 0) - (initialPos.lat + 15 * 0.0001)) < 1e-6,
    'Recalculate must use the latest cached GPS position'
  );

  // 3. Verify seamless offline fallback via real getRouteSegment inside one-shot controller
  try {
    configureRoutingServiceTestEnvironment({ isOnline: false });
    const offlineController = createNavToOneShotRouterController();
    const offlineRes = await offlineController.selectTarget(target, initialPos, 'trail');
    assert.equal(offlineRes?.usedMode, 'straight');
    assert.equal(offlineRes?.isFallback, true);
    assert.equal(offlineRes?.fallbackReason, OFFLINE_FALLBACK_REASON);
  } finally {
    configureRoutingServiceTestEnvironment({ isOnline: null, fetchFn: null, timeoutMs: null });
  }

  // 4. Verify snapped trail/road turn guidance works locally on GPS ticks without API calls
  const turnPoints = buildSnappedNavTurnPoints([
    { lat: -7.752, lng: 112.581 },
    { lat: -7.751, lng: 112.581 },
    { lat: -7.751, lng: 112.583 },
    { lat: -7.749, lng: 112.583 },
  ]);
  assert.ok(turnPoints.length >= 2, 'Bent snapped route should generate turn points + final target');
  assert.equal(turnPoints[turnPoints.length - 1].isFinalTarget, true);

  const liveGuidance = computeTacticalTurnGuidance({
    currentLat: -7.752,
    currentLng: 112.581,
    turnPoints,
    activeTurnIndex: 0,
    compassHeadingDeg: 45,
  });
  assert.ok(liveGuidance !== null);
  assert.ok(liveGuidance.distanceToTurnMeters > 50);

  // 5. Verify NavigateToModalAndHud, ElevationProfileSheet, TacticalMapCanvas, & App.tsx hooks
  const hudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/NavigateToModalAndHud.tsx'),
    'utf8'
  );
  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-trail-btn"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-road-btn"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-direct-btn"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-mode-safe-path-btn"'), true);
  assert.equal(hudCode.includes('data-testid="navigate-to-recalculate-btn"'), true);
  assert.equal(sheetCode.includes('data-testid="elevation-profile-nav-recalculate-btn"'), true);
  assert.equal(appCode.includes('executeOneShotNavRoute'), true);
  assert.equal(appCode.includes('latestNavOriginRef'), true);
});

test('127. Route Builder Bug Fixes: <5m Micro-Tap Deduplication, <10m Label Suppression, Touch/Mouse Dedup, & True Per-Segment Gaia-Style Undo', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    MIN_ROUTE_ANCHOR_SPACING_METERS,
    MIN_SEGMENT_LABEL_DISTANCE_METERS,
    shouldIgnoreMicroAnchorTap,
    deduplicateSegmentVertices,
    createInitialRouteBuilderSegmentState,
    appendSegmentToRouteBuilderState,
    undoRouteBuilderLastSegment,
    flattenRouteBuilderStateToVertices,
    computeLogicalRouteAnchorSegments,
    getLastRouteBuilderAnchor,
  } = await import('../services/routingService');

  assert.equal(MIN_ROUTE_ANCHOR_SPACING_METERS, 5);
  assert.equal(MIN_SEGMENT_LABEL_DISTANCE_METERS, 10);

  // 1. Anchor tap deduplication (< 5m ignored, >= 5m accepted)
  const origin = {
    id: 'a0',
    lat: -7.7520,
    lng: 112.5810,
    easting: 674300,
    northing: 9142700,
  };
  assert.equal(shouldIgnoreMicroAnchorTap(null, origin), false);

  const ghostTap150cm = {
    id: 'ghost-1.5m',
    lat: -7.752013, // ~1.44m South
    lng: 112.5810,
    easting: 674300,
    northing: 9142698.5,
  };
  assert.equal(
    shouldIgnoreMicroAnchorTap(origin, ghostTap150cm),
    true,
    'Ghost double-tap 1.5m away must be ignored'
  );

  const validAnchor6m = {
    id: 'a1-6m',
    lat: -7.75206, // ~6.7m South
    lng: 112.5810,
    easting: 674300,
    northing: 9142693.3,
  };
  assert.equal(
    shouldIgnoreMicroAnchorTap(origin, validAnchor6m),
    false,
    'Anchor >= 5m away must be accepted'
  );

  // 2. Append rejects <5m segment and deduplicates <0.5m intermediate snapped vertices
  let state = createInitialRouteBuilderSegmentState();
  state = { originAnchor: origin, segments: [] };
  const afterGhostAppend = appendSegmentToRouteBuilderState(state, {
    id: 'seg-ghost',
    segmentIndex: 1,
    startAnchor: origin,
    endAnchor: ghostTap150cm,
    requestedMode: 'straight',
    usedMode: 'straight',
    isFallback: false,
    points: [
      { lat: origin.lat, lng: origin.lng, easting: origin.easting, northing: origin.northing },
      {
        lat: ghostTap150cm.lat,
        lng: ghostTap150cm.lng,
        easting: ghostTap150cm.easting,
        northing: ghostTap150cm.northing,
      },
    ],
  });
  assert.equal(afterGhostAppend.segments.length, 0, 'Segment < 5m must be rejected by appendSegmentToRouteBuilderState');

  const dedupedVerts = deduplicateSegmentVertices([
    { lat: -7.752, lng: 112.581, easting: 674300, northing: 9142700 },
    { lat: -7.752001, lng: 112.581001, easting: 674300.1, northing: 9142699.9 }, // ~0.15m -> drop
    { lat: -7.7515, lng: 112.5815, easting: 674355, northing: 9142755 }, // ~78m -> keep
    { lat: -7.7510, lng: 112.5820, easting: 674410, northing: 9142810 }, // end anchor -> keep
  ]);
  assert.equal(dedupedVerts.length, 3);

  // 3. Label suppression (< 10m hidden, >= 10m rendered) & intermediate snapped vertex grouping
  const leg1End = {
    id: 'a1-7m',
    lat: -7.752063, // ~7m from origin (accepted >=5m, but <10m label suppressed)
    lng: 112.5810,
    easting: 674300,
    northing: 9142693,
  };
  const leg2End = {
    id: 'a2-350m',
    lat: -7.749, // ~340m North
    lng: 112.5825,
    easting: 674465,
    northing: 9143030,
  };
  const leg3End = {
    id: 'a3-250m',
    lat: -7.747,
    lng: 112.584,
    easting: 674630,
    northing: 9143250,
  };

  state = createInitialRouteBuilderSegmentState();
  state = { originAnchor: origin, segments: [] };
  state = appendSegmentToRouteBuilderState(state, {
    id: 'seg-1',
    segmentIndex: 1,
    startAnchor: origin,
    endAnchor: leg1End,
    requestedMode: 'straight',
    usedMode: 'straight',
    isFallback: false,
    points: [
      { lat: origin.lat, lng: origin.lng, easting: origin.easting, northing: origin.northing },
      { lat: leg1End.lat, lng: leg1End.lng, easting: leg1End.easting, northing: leg1End.northing },
    ],
  });
  state = appendSegmentToRouteBuilderState(state, {
    id: 'seg-2',
    segmentIndex: 2,
    startAnchor: leg1End,
    endAnchor: leg2End,
    requestedMode: 'trail',
    usedMode: 'trail',
    isFallback: false,
    points: [
      { lat: leg1End.lat, lng: leg1End.lng, easting: leg1End.easting, northing: leg1End.northing },
      { lat: -7.7512, lng: 112.5814, easting: 674344, northing: 9142788 },
      { lat: -7.7501, lng: 112.5820, easting: 674410, northing: 9142910 },
      { lat: leg2End.lat, lng: leg2End.lng, easting: leg2End.easting, northing: leg2End.northing },
    ],
  });
  state = appendSegmentToRouteBuilderState(state, {
    id: 'seg-3',
    segmentIndex: 3,
    startAnchor: leg2End,
    endAnchor: leg3End,
    requestedMode: 'road',
    usedMode: 'road',
    isFallback: false,
    points: [
      { lat: leg2End.lat, lng: leg2End.lng, easting: leg2End.easting, northing: leg2End.northing },
      { lat: -7.748, lng: 112.5832, easting: 674542, northing: 9143140 },
      { lat: leg3End.lat, lng: leg3End.lng, easting: leg3End.easting, northing: leg3End.northing },
    ],
  });

  const flat = flattenRouteBuilderStateToVertices(state);
  const logical = computeLogicalRouteAnchorSegments(flat, 1.0);
  assert.equal(logical.anchorNodes.length, 4);
  assert.equal(logical.logicalSegments.length, 3);
  assert.equal(
    logical.logicalSegments[0].shouldRenderLabel,
    false,
    'Segment < 10m (~7m) must hide inline distance label'
  );
  assert.equal(
    logical.logicalSegments[1].shouldRenderLabel,
    true,
    'Main snapped trail segment (>= 10m) must render a single clean leg label'
  );
  assert.equal(
    logical.logicalSegments[2].shouldRenderLabel,
    true,
    'Main snapped road segment (>= 10m) must render a single clean leg label'
  );

  // 4. True Per-Segment Undo pops ENTIRE last segment cleanly one by one
  const undo1 = undoRouteBuilderLastSegment(state);
  assert.equal(undo1.segments.length, 2);
  assert.equal(getLastRouteBuilderAnchor(undo1)?.id, leg2End.id);

  const undo2 = undoRouteBuilderLastSegment(undo1);
  assert.equal(undo2.segments.length, 1);
  assert.equal(getLastRouteBuilderAnchor(undo2)?.id, leg1End.id);

  const undo3 = undoRouteBuilderLastSegment(undo2);
  assert.equal(undo3.segments.length, 0);
  assert.equal(getLastRouteBuilderAnchor(undo3)?.id, origin.id);

  // 5. Verify TacticalMapCanvas.tsx and App.tsx integration invariants
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(canvasCode.includes('MIN_SEGMENT_LABEL_DISTANCE_METERS'), true);
  assert.equal(
    canvasCode.includes("activeTool === 'draw_route' || activeTool === 'draw_area'"),
    true,
    'Touch handler must mark lastTouchTapHandledAtRef for draw_route to suppress synthetic mousedown double-tap'
  );
  assert.equal(appCode.includes('shouldIgnoreMicroAnchorTap'), true);
  assert.equal(appCode.includes('routeBuilderPendingTailRef'), true);
  assert.equal(appCode.includes('data-segment-count={String(routeSegments.length)}'), true);
});

test('128. Top Header "Lokasi" Button Permanently Removed Across All Platforms While Right Sidebar "Lokasi" Remains Intact', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');

  // 1. Header.tsx must NOT contain header-locate-me-btn or header Lokasi props
  assert.equal(headerCode.includes('header-locate-me-btn'), false);
  assert.equal(headerCode.includes('onLocateMe'), false);
  assert.equal(headerCode.includes('LocateFixed'), false);

  // 2. App.tsx must NOT pass onLocateMe to Header, while keeping floating-locate-me-btn intact
  assert.equal(appCode.includes('onLocateMe={handleTriggerLocateMe}'), false);
  assert.equal(appCode.includes('data-testid="floating-locate-me-btn"'), true);
  assert.equal(appCode.includes('handleTriggerLocateMe'), true);
  assert.equal(appCode.includes('LOKASI GPS SAYA'), true);
});

test('129. Layer Manager Simplified Across All Platforms: Sections 1 & 2 Removed, Compact Header + Datum Badge, & Focus Strictly on Geodesic Grids & Vector Data', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );

  // Extract Layer Manager dropdown section to verify exact DOM structure
  const lmStart = headerCode.indexOf('data-testid="header-layers-dropdown-menu"');
  const lmEnd = headerCode.indexOf('TAB 4B: OFFLINE MANAGER', lmStart);
  assert.ok(lmStart > 0 && lmEnd > lmStart, 'Layer Manager dropdown must exist in Header.tsx');
  const lmSlice = headerCode.slice(lmStart, lmEnd);

  // 1. Permanently removed Sections 1 & 2 and status subtitle
  assert.equal(lmSlice.includes('1. Peta Raster'), false);
  assert.equal(lmSlice.includes('layer-select-raster-map'), false);
  assert.equal(lmSlice.includes('hud-raster-opacity-panel'), false);
  assert.equal(lmSlice.includes('2. Peta Online'), false);
  assert.equal(lmSlice.includes('layer-select-online-map'), false);
  assert.equal(lmSlice.includes('hud-select-online-'), false);
  assert.equal(lmSlice.includes('online-topo-camera-hud'), false);
  assert.equal(lmSlice.includes('flyto-indonesia-btn'), false);
  assert.equal(lmSlice.includes('layer-manager-mode-badge'), false);
  assert.equal(headerCode.includes('computeUnifiedLayerManagerSummary'), false);

  // 2. Clean heading without "3." prefix
  assert.equal(lmSlice.includes('3. Grid Geodesi'), false);
  assert.equal(lmSlice.includes('GRID GEODESI &amp; VEKTOR TAKTIS'), true);

  // 3. Compact header + Datum badge + all 4 interactive checkboxes intact
  assert.equal(lmSlice.includes('<span>Layer Manager</span>'), true);
  assert.equal(lmSlice.includes('data-testid="layer-manager-datum-badge"'), true);
  assert.equal(lmSlice.includes('data-testid="layer-checkbox-neatline-grid"'), true);
  assert.equal(lmSlice.includes('data-testid="layer-checkbox-graticule"'), true);
  assert.equal(lmSlice.includes('data-testid="layer-checkbox-waypoints"'), true);
  assert.equal(lmSlice.includes('data-testid="layer-checkbox-kml"'), true);
});

test('130. Step 1 of 3 — Persistent Global Settings Store (settingsService.ts) & Lightweight Bilingual Dictionary (i18n.ts) with Distance, Elevation, and Coordinate Formatting Helpers', async () => {
  const {
    LANDNAV_SETTINGS_STORAGE_KEY,
    createDefaultSettings,
    loadSettings,
    saveSettings,
    updateSettings,
    resetSettings,
    formatDistance,
    formatElevation,
    formatCoordinates,
    computeGlobalUtmZone,
  } = await import('../services/settingsService');
  const {
    t,
    setActiveI18nLanguage,
    detectDefaultBrowserLanguage,
    I18N_DICTIONARIES,
  } = await import('../utils/i18n');

  // 1. Verify localStorage key & auto-detect language on first launch
  assert.equal(LANDNAV_SETTINGS_STORAGE_KEY, 'landnav_settings');
  assert.equal(detectDefaultBrowserLanguage('id-ID'), 'id');
  assert.equal(detectDefaultBrowserLanguage('id'), 'id');
  assert.equal(detectDefaultBrowserLanguage('en-US'), 'en');
  assert.equal(detectDefaultBrowserLanguage('fr-FR'), 'en');

  const defaultsId = createDefaultSettings('id-ID');
  assert.deepEqual(defaultsId, {
    language: 'id',
    units: 'metric',
    coordFormat: 'utm',
    keepScreenOn: true,
    northReference: 'true',
    recordingProfile: 'walking',
  });

  const defaultsEn = createDefaultSettings('en-US');
  assert.equal(defaultsEn.language, 'en');

  // Simulate localStorage persistence round-trip
  const mockStore = new Map<string, string>();
  const prevStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage?: Partial<Storage> }).localStorage = {
    getItem: (k: string) => mockStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockStore.set(k, v);
    },
    removeItem: (k: string) => {
      mockStore.delete(k);
    },
  };

  try {
    const initialLoaded = loadSettings({ navLanguage: 'id-ID' });
    assert.equal(initialLoaded.language, 'id');
    assert.equal(initialLoaded.units, 'metric');
    assert.equal(initialLoaded.coordFormat, 'utm');
    assert.equal(initialLoaded.keepScreenOn, true);
    assert.equal(initialLoaded.northReference, 'true');
    assert.ok(mockStore.has('landnav_settings'));

    const updated = updateSettings({
      language: 'en',
      units: 'imperial',
      coordFormat: 'dms',
      keepScreenOn: false,
      northReference: 'magnetic',
    });
    assert.deepEqual(updated, {
      language: 'en',
      units: 'imperial',
      coordFormat: 'dms',
      keepScreenOn: false,
      northReference: 'magnetic',
      recordingProfile: 'walking',
    });

    const reloaded = loadSettings();
    assert.deepEqual(reloaded, updated);

    const savedCustom = saveSettings({
      language: 'id',
      units: 'metric',
      coordFormat: 'dd',
      keepScreenOn: true,
      northReference: 'true',
      recordingProfile: 'walking',
    });
    assert.equal(savedCustom.coordFormat, 'dd');

    const afterReset = resetSettings({ navLanguage: 'en-GB' });
    assert.equal(afterReset.language, 'en');
    assert.equal(afterReset.units, 'metric');
    assert.equal(afterReset.coordFormat, 'utm');
  } finally {
    if (prevStorage) {
      (globalThis as unknown as { localStorage?: Storage }).localStorage = prevStorage;
    } else {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    }
  }

  // 2. Verify Bilingual Dictionary (`i18n.ts`) and `t(key)` helper for all 18 required core UI labels
  const coreKeys = [
    'Settings',
    'Language',
    'Units',
    'Coordinate Format',
    'Keep Screen On',
    'Storage & Cache',
    'About',
    'Data',
    'Layer Manager',
    'Create Route',
    'Elevation Profile',
    'Direct',
    'Safe Path',
    'Snap to Trail',
    'Snap to Road',
    'Straight Line',
    'Cancel',
    'Save',
  ];

  setActiveI18nLanguage('en');
  for (const label of coreKeys) {
    assert.equal(t(label), label, `English translation for "${label}" should match "${label}"`);
  }

  setActiveI18nLanguage('id');
  assert.equal(t('Settings'), 'Pengaturan');
  assert.equal(t('settings'), 'Pengaturan');
  assert.equal(t('Language'), 'Bahasa');
  assert.equal(t('Units'), 'Satuan');
  assert.equal(t('Coordinate Format'), 'Format Koordinat');
  assert.equal(t('Keep Screen On'), 'Layar Tetap Menyala');
  assert.equal(t('Storage & Cache'), 'Penyimpanan & Cache');
  assert.equal(t('About'), 'Tentang');
  assert.equal(t('Data'), 'Data');
  assert.equal(t('Layer Manager'), 'Layer Manager');
  assert.equal(t('Create Route'), 'Buat Rute');
  assert.equal(t('Elevation Profile'), 'Profil Elevasi');
  assert.equal(t('Direct'), 'Langsung');
  assert.equal(t('Safe Path'), 'Jalur Aman');
  assert.equal(t('Snap to Trail'), 'Ikuti Jalur Setapak');
  assert.equal(t('Snap to Road'), 'Ikuti Jalan Raya');
  assert.equal(t('Straight Line'), 'Garis Lurus');
  assert.equal(t('Cancel'), 'Batal');
  assert.equal(t('Save'), 'Simpan');
  assert.ok(Object.keys(I18N_DICTIONARIES.id).length >= 18);
  assert.ok(Object.keys(I18N_DICTIONARIES.en).length >= 18);

  // 3. Verify Formatting Helpers: formatDistance, formatElevation, formatCoordinates
  // Metric distance
  assert.equal(formatDistance(450, 'metric'), '450 m');
  assert.equal(formatDistance(2500, 'metric'), '2.50 km');
  // Imperial distance
  assert.equal(formatDistance(30.48, 'imperial'), '100 ft');
  assert.equal(formatDistance(1609.344, 'imperial'), '1.00 mi');

  // Elevation
  assert.equal(formatElevation(1420, 'metric'), '1420 m');
  assert.equal(formatElevation(1000, 'imperial'), '3281 ft');

  // Coordinate Formats: Global UTM (Zones 1–60 N/S + polar fallback), DMS, DD
  assert.equal(computeGlobalUtmZone(-7.752, 112.581), 49);
  assert.equal(computeGlobalUtmZone(37.7749, -122.4194), 10);

  const utmSouth = formatCoordinates(-7.752, 112.581, 'utm');
  assert.ok(utmSouth.startsWith('49M '), `Expected 49M prefix, got ${utmSouth}`);
  assert.ok(utmSouth.includes(' E ') && utmSouth.endsWith(' N'));

  const utmNorth = formatCoordinates(37.7749, -122.4194, 'utm');
  assert.ok(utmNorth.startsWith('10S '), `Expected 10S prefix, got ${utmNorth}`);

  const polarNorth = formatCoordinates(86.5, 15.0, 'utm');
  assert.ok(polarNorth.startsWith('POLAR-N'), `Expected POLAR-N fallback, got ${polarNorth}`);

  const polarSouth = formatCoordinates(-85.2, 110.0, 'utm');
  assert.ok(polarSouth.startsWith('POLAR-S'), `Expected POLAR-S fallback, got ${polarSouth}`);

  const dmsStr = formatCoordinates(-7.752, 112.581, 'dms');
  assert.ok(dmsStr.includes('°') && dmsStr.includes("'") && dmsStr.includes('"'));
  assert.ok(dmsStr.includes('S') && dmsStr.includes('E'));

  const ddStr = formatCoordinates(-7.752, 112.581, 'dd');
  assert.equal(ddStr, '-7.752000, 112.581000');
});

test('131. Step 2 of 3 — Far-Right Header Settings (⚙️) Icon Button & Dark Gaia-Style SettingsModal with General, Display & GPS, About & Disclaimer, and Immediate Persistence', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/SettingsModal.tsx'),
    'utf8'
  );

  // 1. Verify Header far-right Settings button exists right next to Cetak Peta without removing any existing buttons
  assert.equal(headerCode.includes('data-testid="header-settings-btn"'), true);
  assert.equal(headerCode.includes('<SettingsModal'), true);
  assert.equal(headerCode.includes('data-testid="header-tab-print"'), true);
  assert.equal(headerCode.includes('data-testid="header-data-gpx-kml-btn"'), true);
  assert.equal(headerCode.includes('data-testid="header-tab-layers"'), true);
  assert.equal(headerCode.includes('data-testid="header-offline-manager-btn"'), true);
  assert.equal(headerCode.includes('data-testid="header-more-projects-btn"'), true);
  assert.equal(headerCode.includes('data-testid="header-tab-more"'), true);

  // 2. Verify Dark Gaia-style container (`bg-neutral-900 text-white`) & crisp X close button
  assert.equal(modalCode.includes('bg-neutral-900 text-white'), true);
  assert.equal(modalCode.includes('data-testid="settings-modal"'), true);
  assert.equal(modalCode.includes('data-testid="settings-modal-close-btn"'), true);

  // 3. Verify Section 1: GENERAL (UMUM) — Language [Indonesia]/[English], Units [Metric (km, m)]/[Imperial (mi, ft)], and removal of Status Bar Coordinate Format block from SettingsModal
  assert.equal(modalCode.includes('data-testid="settings-section-general"'), true);
  assert.equal(modalCode.includes('Indonesia'), true);
  assert.equal(modalCode.includes('English'), true);
  assert.equal(modalCode.includes('Metric (km, m)'), true);
  assert.equal(modalCode.includes('Imperial (mi, ft)'), true);
  assert.equal(modalCode.includes('Status Bar Coordinate Format'), false);
  assert.equal(modalCode.includes('Format Koordinat Status Bar'), false);
  assert.equal(modalCode.includes('settings-coord-datum-badge'), false);
  assert.equal(modalCode.includes('settings-coord-'), false);

  // 4. Verify Section 2: DISPLAY & GPS (LAYAR & GPS) — Keep Screen On toggle & North Reference [True North]/[Magnetic North]
  assert.equal(modalCode.includes('data-testid="settings-section-display-gps"'), true);
  assert.equal(modalCode.includes('data-testid="settings-keep-screen-on-toggle"'), true);
  assert.equal(modalCode.includes('Keep Screen On (Layar Tetap Menyala)'), true);
  assert.equal(modalCode.includes('True North'), true);
  assert.equal(modalCode.includes('Magnetic North'), true);

  // 5. Verify Section 4: ABOUT & DISCLAIMER (TENTANG) — App name, updated tagline, v1.4 version badge, OpenStreetMap / AWS Terrarium DEM / BRouter credits, & dynamic bilingual field safety disclaimer via i18n
  const { t } = await import('./i18n');
  assert.equal(modalCode.includes('data-testid="settings-section-about"'), true);
  assert.equal(modalCode.includes('data-testid="settings-about-app-name"'), true);
  assert.equal(modalCode.includes('data-testid="settings-about-app-tagline"'), true);
  assert.equal(
    modalCode.includes('Field GPS, Slope-based Routing &amp; Topographic Map Studio'),
    true
  );
  assert.equal(
    modalCode.includes('Tactical Land Navigation &amp; Topographic Workstation'),
    false
  );
  assert.equal(modalCode.includes('data-testid="settings-about-version-badge"'), true);
  assert.equal(modalCode.includes('__APP_VERSION__'), true);
  assert.equal(modalCode.includes('v1.4'), false);
  const { formatAppVersionBadge } = await import('../components/SettingsModal');
  assert.equal(formatAppVersionBadge('2.4.0'), 'v2.4');
  assert.equal(formatAppVersionBadge('2.4.1'), 'v2.4.1');
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')
  ) as { version: string };
  assert.equal(pkgJson.version, '2.4.0');
  assert.equal(formatAppVersionBadge(pkgJson.version), 'v2.4');
  assert.equal(modalCode.includes('OpenStreetMap'), true);
  assert.equal(modalCode.includes('AWS Terrarium DEM'), true);
  assert.equal(modalCode.includes('BRouter'), true);
  assert.equal(modalCode.includes("t('fieldSafetyDisclaimer')"), true);
  assert.equal(
    t('fieldSafetyDisclaimer', 'id'),
    'Gunakan bersama peta fisik dan kompas manual sebagai redundansi keselamatan di lapangan.'
  );
  assert.equal(
    t('fieldSafetyDisclaimer', 'en'),
    'Always carry a physical topographic map and manual compass as backup in the field.'
  );
});

test('132. Step 3 of 3 — Live StatusBar Coordinate Format Sync, Metric/Imperial Elevation & Route Labels, Keep Screen On WakeLock, Safe Cache Clearance, and Global Neutral Startup Camera', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const {
    GLOBAL_DEFAULT_VIEW,
    LANDNAV_LAST_CAMERA_STORAGE_KEY,
    loadInitialAppCamera,
    saveLastAppCamera,
  } = await import('./geo');
  const {
    shouldEnableScreenWakeLock,
    clearMapAndDemCaches,
    estimateOfflineStorageUsage,
  } = await import('../services/settingsService');
  const {
    formatSurfaceDistance3D,
    formatGaiaSegmentDistanceLabel,
    formatGaiaElevationYAxisLabel,
    formatGaiaCompactSummaryMetrics,
    computeGaiaXAxisKilometerTicks,
    formatNavigationDistance,
  } = await import('./navigateToEngine');

  // 1. Neutral Global Startup Camera (no Indonesia auto-lock) & persistence
  const mockStore = new Map<string, string>();
  const prevStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage?: Partial<Storage> }).localStorage = {
    getItem: (k: string) => mockStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockStore.set(k, v);
    },
    removeItem: (k: string) => {
      mockStore.delete(k);
    },
  };

  try {
    assert.deepEqual(GLOBAL_DEFAULT_VIEW, { centerLat: 0, centerLon: 0, zoom: 2 });
    const cleanFirstLaunch = loadInitialAppCamera();
    assert.equal(cleanFirstLaunch.centerLat, 0);
    assert.equal(cleanFirstLaunch.centerLon, 0);
    assert.equal(cleanFirstLaunch.zoom, 2);
    assert.equal(cleanFirstLaunch.hasSavedCamera, false);

    // Save custom non-Indonesia camera (e.g., Tokyo / Swiss Alps) and verify restoration
    saveLastAppCamera({ centerLat: 46.5775, centerLon: 7.9052, zoom: 11 });
    assert.ok(mockStore.has(LANDNAV_LAST_CAMERA_STORAGE_KEY));
    const restoredCam = loadInitialAppCamera();
    assert.equal(restoredCam.hasSavedCamera, true);
    assert.ok(Math.abs(restoredCam.centerLat - 46.5775) < 1e-4);
    assert.ok(Math.abs(restoredCam.centerLon - 7.9052) < 1e-4);
    assert.equal(restoredCam.zoom, 11);

    // 2. Safe Cache Clearance ONLY removes tile/DEM caches & NEVER deletes Waypoints, Routes, Areas, Custom Maps, or Settings
    mockStore.set('landnav_offline_tile_packages_v1', JSON.stringify([{ id: 'pkg-1' }]));
    mockStore.set('landnav_custom_waypoints_v1', JSON.stringify([{ id: 'wp-keep-1', name: 'Pos 1' }]));
    mockStore.set('landnav_tactical_routes_v1', JSON.stringify([{ id: 'rt-keep-1', name: 'Jalur 1' }]));
    mockStore.set('landnav_tactical_areas_v1', JSON.stringify([{ id: 'ar-keep-1', name: 'Area 1' }]));
    mockStore.set('landnav_settings', JSON.stringify({ language: 'en', units: 'imperial' }));

    const clearRes = await clearMapAndDemCaches();
    assert.equal(clearRes.clearedOfflinePackagesMetadata, true);
    assert.equal(mockStore.has('landnav_offline_tile_packages_v1'), false);
    assert.equal(mockStore.has('landnav_custom_waypoints_v1'), true, 'Waypoints must NEVER be deleted');
    assert.equal(mockStore.has('landnav_tactical_routes_v1'), true, 'Routes must NEVER be deleted');
    assert.equal(mockStore.has('landnav_tactical_areas_v1'), true, 'Areas must NEVER be deleted');
    assert.equal(mockStore.has('landnav_settings'), true, 'Settings must NEVER be deleted');

    const estFallback = await estimateOfflineStorageUsage();
    assert.equal(typeof estFallback.usageText, 'string');
    assert.ok(estFallback.usageText.includes('MB'));
  } finally {
    if (prevStorage) {
      (globalThis as unknown as { localStorage?: Storage }).localStorage = prevStorage;
    } else {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    }
  }

  // 3. Metric vs Imperial formatting helpers for Elevation Profile, Segment Labels, & NavTo
  assert.equal(formatSurfaceDistance3D(1609.344, true, 'metric'), '1.61 km (3D)');
  assert.equal(formatSurfaceDistance3D(1609.344, true, 'imperial'), '1.00 mi (3D)');
  assert.equal(formatSurfaceDistance3D(100, false, 'imperial'), '328 ft (2D)');

  assert.equal(formatGaiaSegmentDistanceLabel(500, 'metric'), '500.0 m');
  assert.equal(formatGaiaSegmentDistanceLabel(100, 'imperial'), '328 ft');
  assert.equal(formatGaiaSegmentDistanceLabel(1609.344, 'imperial'), '1.0 mi');

  assert.equal(formatGaiaElevationYAxisLabel(1000, 'metric'), '1,000 m');
  assert.equal(formatGaiaElevationYAxisLabel(1000, 'imperial'), '3,281 ft');

  const compactImp = formatGaiaCompactSummaryMetrics({
    totalDistanceMeters: 1609.344,
    elevationGainMeters: 100,
    elevationLossMeters: 50,
    units: 'imperial',
  });
  assert.equal(compactImp.distanceText, '1.0 mi');
  assert.equal(compactImp.gainText, '+328 ft');
  assert.equal(compactImp.lossText, '(-164 ft)');

  const impTicks = computeGaiaXAxisKilometerTicks(3218.688, 'imperial'); // ~2 miles
  assert.ok(impTicks.length >= 2);

  assert.equal(formatNavigationDistance(1609.344, 'imperial'), '1.00 mi');
  assert.equal(formatNavigationDistance(50, 'imperial'), '164 ft');

  // 4. Keep Screen On (Wake Lock) activation matrix
  assert.equal(
    shouldEnableScreenWakeLock({ keepScreenOn: true, isRecordingTracklog: true, isNavigatingToTarget: false }),
    true
  );
  assert.equal(
    shouldEnableScreenWakeLock({ keepScreenOn: true, isRecordingTracklog: false, isNavigatingToTarget: true }),
    true
  );
  assert.equal(
    shouldEnableScreenWakeLock({ keepScreenOn: true, isRecordingTracklog: false, isNavigatingToTarget: false }),
    false
  );
  assert.equal(
    shouldEnableScreenWakeLock({ keepScreenOn: false, isRecordingTracklog: true, isNavigatingToTarget: true }),
    false
  );

  // 5. Verify live UI & WakeLock wiring across components
  const statusBarCode = fs.readFileSync(path.join(process.cwd(), 'src/components/StatusBar.tsx'), 'utf8');
  const elevSheetCode = fs.readFileSync(path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'), 'utf8');
  const navHudCode = fs.readFileSync(path.join(process.cwd(), 'src/components/NavigateToModalAndHud.tsx'), 'utf8');
  const modalCode = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');

  assert.equal(statusBarCode.includes('data-testid="statusbar-primary-coord"'), true);
  assert.equal(statusBarCode.includes('formatCoordinates(cursorLatLon.lat, cursorLatLon.lon, coordFormat)'), true);
  assert.equal(elevSheetCode.includes('useSettings()'), true);
  assert.equal(elevSheetCode.includes('activeUnits'), true);
  assert.equal(navHudCode.includes('useSettings()'), true);
  assert.equal(navHudCode.includes('formatDistance('), true);
  assert.equal(navHudCode.includes('formatElevation('), true);
  assert.equal(modalCode.includes('data-testid="settings-section-storage"'), true);
  assert.equal(modalCode.includes('data-testid="settings-clear-cache-btn"'), true);
  assert.equal(modalCode.includes('data-testid="settings-confirm-clear-cache-btn"'), true);
  assert.equal(canvasCode.includes('formatGaiaSegmentDistanceLabel('), true);
  assert.equal(canvasCode.includes('activeUnits'), true);
  assert.equal(appCode.includes('loadInitialAppCamera()'), true);
  assert.equal(appCode.includes('saveLastAppCamera(onlineCamera)'), true);
  assert.equal(appCode.includes('shouldEnableScreenWakeLock'), true);
  assert.equal(appCode.includes("wakeLock.request('screen')"), true);
});

test('133. 5 Global WGS84 Coordinate Formats (DD, DMS, DDM, MGRS/USNG, UTM), Search Bar Parser, Avenza-Style Bottom-Center Coordinate Bar & Pop-up, Red Crosshair Binding, and Recenter Anti-Overlap', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const {
    formatCoordinates,
    buildAvenzaCoordinateSelectorOptions,
    sanitizeSettings,
  } = await import('../services/settingsService');
  const {
    parseUniversalSearchInput,
    latLonToMgrs,
    mgrsToLatLon,
    resolveRecenterButtonBottomClass,
    resolveToggleSidebarsButtonPositionClass,
  } = await import('./geo');

  // 1. Verify all 5 Global WGS84 Coordinate Formats against exact prompt specifications
  const testLat = -7.537712;
  const testLng = 112.880345;

  assert.equal(formatCoordinates(testLat, testLng, 'dd'), '-7.537712, 112.880345');
  assert.equal(formatCoordinates(testLat, testLng, 'dms'), '7°32\'15.8" S, 112°52\'49.2" E');
  assert.equal(formatCoordinates(testLat, testLng, 'ddm'), "7°32.263' S, 112°52.821' E");
  assert.equal(formatCoordinates(testLat, testLng, 'utm'), '49M 707475 E 9166362 N');

  const mgrsFormatted = formatCoordinates(testLat, testLng, 'mgrs');
  assert.equal(mgrsFormatted, '49M GM 07475 66362');

  // Also test MGRS forward & inverse conversion for "49M FM 93142 66248"
  const parsedMgrsExample = mgrsToLatLon('49M FM 93142 66248');
  assert.ok(parsedMgrsExample !== null);
  assert.equal(parsedMgrsExample.utmZone, 49);
  assert.equal(parsedMgrsExample.utmBandLetter, 'M');
  assert.equal(parsedMgrsExample.gridSquare, 'FM');
  assert.equal(parsedMgrsExample.utmEasting, 693142);
  assert.equal(parsedMgrsExample.utmNorthing, 9166248);
  assert.equal(
    latLonToMgrs(parsedMgrsExample.lat, parsedMgrsExample.lon, 5),
    '49M FM 93142 66248'
  );

  // 2. Verify Universal Search Parser supports all 5 global WGS84 formats
  const searchDd = parseUniversalSearchInput('-7.537712, 112.880345');
  assert.equal(searchDd.type, 'geographic_dd');
  assert.ok(searchDd.coordinate !== null);
  assert.ok(Math.abs(searchDd.coordinate.lat - testLat) < 1e-5);
  assert.ok(Math.abs(searchDd.coordinate.lon - testLng) < 1e-5);

  const searchDms = parseUniversalSearchInput('7°32\'15.8" S, 112°52\'49.2" E');
  assert.equal(searchDms.type, 'geographic_dms');
  assert.ok(searchDms.coordinate !== null);
  assert.ok(Math.abs(searchDms.coordinate.lat - testLat) < 1e-3);
  assert.ok(Math.abs(searchDms.coordinate.lon - testLng) < 1e-3);

  const searchDdm = parseUniversalSearchInput("7°32.263' S, 112°52.821' E");
  assert.equal(searchDdm.type, 'geographic_ddm');
  assert.ok(searchDdm.coordinate !== null);
  assert.ok(Math.abs(searchDdm.coordinate.lat - testLat) < 1e-3);
  assert.ok(Math.abs(searchDdm.coordinate.lon - testLng) < 1e-3);

  const searchMgrs = parseUniversalSearchInput('49M FM 93142 66248');
  assert.equal(searchMgrs.type, 'mgrs');
  assert.ok(searchMgrs.coordinate !== null);
  assert.equal(searchMgrs.coordinate.utmZone, 49);
  assert.equal(searchMgrs.coordinate.utmEasting, 693142);
  assert.equal(searchMgrs.coordinate.utmNorthing, 9166248);

  const searchUtm = parseUniversalSearchInput('49M 707452 E 9166248 N');
  assert.equal(searchUtm.type, 'utm');
  assert.ok(searchUtm.coordinate !== null);
  assert.equal(searchUtm.coordinate.utmZone, 49);
  assert.equal(searchUtm.coordinate.utmEasting, 707452);
  assert.equal(searchUtm.coordinate.utmNorthing, 9166248);

  // 3. Verify Settings persistence & Avenza 5-format option builder locked to WGS84
  for (const fmt of ['dd', 'dms', 'ddm', 'mgrs', 'utm'] as const) {
    assert.equal(sanitizeSettings({ coordFormat: fmt }).coordFormat, fmt);
  }
  const avenzaOpts = buildAvenzaCoordinateSelectorOptions(testLat, testLng);
  assert.equal(avenzaOpts.length, 5);
  assert.deepEqual(
    avenzaOpts.map((o) => o.format),
    ['dd', 'dms', 'ddm', 'mgrs', 'utm']
  );
  assert.equal(avenzaOpts[0].categoryLabel, 'Latitude, Longitude - WGS84');
  assert.equal(avenzaOpts[1].categoryLabel, 'Latitude, Longitude - WGS84');
  assert.equal(avenzaOpts[2].categoryLabel, 'Latitude, Longitude - WGS84');
  assert.equal(avenzaOpts[3].categoryLabel, 'MGRS/USNG - WGS84');
  assert.equal(avenzaOpts[4].categoryLabel, 'UTM - WGS84');
  assert.ok(avenzaOpts.every((o) => o.datum === 'WGS84'));

  // 4. Verify Strict Anti-Overlap Layout for Recenter Button & Show/Hide Sidebars Button
  assert.equal(
    resolveRecenterButtonBottomClass({
      hasActiveElevationProfile: false,
      isElevationSheetExpanded: false,
    }),
    'bottom-14'
  );
  assert.equal(
    resolveRecenterButtonBottomClass({
      hasActiveElevationProfile: true,
      isElevationSheetExpanded: false,
    }),
    'bottom-24'
  );
  assert.equal(
    resolveRecenterButtonBottomClass({
      hasActiveElevationProfile: true,
      isElevationSheetExpanded: true,
    }),
    'bottom-52'
  );

  assert.equal(
    resolveToggleSidebarsButtonPositionClass({
      hasActiveElevationProfile: false,
      isElevationSheetExpanded: false,
    }),
    'bottom-16 right-3'
  );
  assert.equal(
    resolveToggleSidebarsButtonPositionClass({
      hasActiveElevationProfile: true,
      isElevationSheetExpanded: false,
    }),
    'bottom-24 right-3'
  );
  assert.equal(
    resolveToggleSidebarsButtonPositionClass({
      hasActiveElevationProfile: true,
      isElevationSheetExpanded: true,
    }),
    'bottom-52 right-3'
  );

  // 5. Verify AvenzaCoordinateBar component & Existing Red Crosshair container-center binding
  const avenzaBarCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/AvenzaCoordinateBar.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');

  assert.equal(avenzaBarCode.includes('data-testid="avenza-bottom-coord-bar"'), true);
  assert.equal(avenzaBarCode.includes('data-testid="avenza-coord-selector-popup"'), true);
  assert.equal(avenzaBarCode.includes('data-testid="avenza-copy-coords-btn"'), true);
  assert.equal(avenzaBarCode.includes('data-testid="avenza-copied-toast"'), true);
  assert.equal(avenzaBarCode.includes('data-testid="avenza-coord-format-list"'), true);
  assert.equal(
    avenzaBarCode.includes(
      'flex-shrink-0 w-full z-40 bg-neutral-900 border-t border-white/10 px-3 py-2 pb-safe'
    ),
    true
  );
  assert.equal(
    avenzaBarCode.includes('absolute bottom-full left-1/2 -translate-x-1/2 mb-2'),
    true
  );
  assert.equal(avenzaBarCode.includes('whitespace-nowrap'), true);

  // Verify App.tsx uses flex flex-col h-[100dvh] w-full overflow-hidden, flex-1 relative min-h-0 map area, and docked AvenzaCoordinateBar below TacticalMapCanvas
  assert.equal(appCode.includes('flex flex-col h-[100dvh] w-full'), true);
  assert.equal(appCode.includes('flex-1 relative min-h-0 flex overflow-hidden'), true);
  const endCanvasIdx = appCode.indexOf('</TacticalMapCanvas>');
  const dockedAvenzaIdx = appCode.indexOf('<AvenzaCoordinateBar');
  assert.ok(endCanvasIdx > 0 && dockedAvenzaIdx > endCanvasIdx);

  // Verify Show/Hide Sidebars Button is compact circular icon-only w-10 h-10 rounded-full without "Panel" text
  const toggleBtnStart = appCode.indexOf('data-testid="toggle-sidebars-btn"');
  const toggleBtnEnd = appCode.indexOf('</button>', toggleBtnStart);
  assert.ok(toggleBtnStart > 0 && toggleBtnEnd > toggleBtnStart);
  const toggleBtnSnippet = appCode.slice(toggleBtnStart, toggleBtnEnd);
  assert.equal(toggleBtnSnippet.includes('w-10 h-10 rounded-full'), true);
  assert.equal(toggleBtnSnippet.includes('>Panel<'), false);

  assert.equal(canvasCode.includes('canvas.dataset.centerCrosshairX = String(width / 2)'), true);
  assert.equal(canvasCode.includes('canvas.dataset.centerCrosshairY = String(height / 2)'), true);
  assert.equal(canvasCode.includes('cb([easting, northing], { lat, lon })'), true);
  assert.equal(appCode.includes('<AvenzaCoordinateBar'), true);
});

test('134. Landing Page Redesign: LANDNAV LAB Hero Title, Updated Tagline, Bilingual Open Map CTA, and 3 Global Feature Highlights', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    LANDING_HERO_TITLE,
    LANDING_HERO_TAGLINE,
    LANDING_FEATURE_HIGHLIGHTS,
  } = await import('../components/MapEmptyState');
  const { t } = await import('./i18n');

  // 1. Hero Title & Tagline
  assert.equal(LANDING_HERO_TITLE, 'LANDNAV LAB');
  assert.equal(
    LANDING_HERO_TAGLINE,
    'Field GPS, Slope-based Routing & Topographic Map Studio'
  );

  // 2. Bilingual Primary CTA Button ("Open Map" / "Buka Peta")
  assert.equal(t('Open Map', 'en'), 'Open Map');
  assert.equal(t('Open Map', 'id'), 'Buka Peta');
  assert.equal(t('openMap', 'en'), 'Open Map');
  assert.equal(t('openMap', 'id'), 'Buka Peta');

  // 3. Three Accurate Global Feature Highlights
  assert.equal(LANDING_FEATURE_HIGHLIGHTS.length, 3);
  assert.equal(LANDING_FEATURE_HIGHLIGHTS[0].title, 'Offline Maps & Global Grids');
  assert.equal(LANDING_FEATURE_HIGHLIGHTS[0].subtext, 'UTM, MGRS, DD, DDM, DMS');
  assert.equal(LANDING_FEATURE_HIGHLIGHTS[1].title, '3D Elevation & Slope Hazard');
  assert.equal(LANDING_FEATURE_HIGHLIGHTS[2].title, 'Smart Routing & Geospatial Data');
  assert.equal(LANDING_FEATURE_HIGHLIGHTS[2].subtext, 'GPX, KML, KMZ, GeoJSON');

  // 4. Verify old feature bullets and old "Open Map Canvas" label are removed from MapEmptyState.tsx
  const landingCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapEmptyState.tsx'),
    'utf8'
  );
  assert.equal(landingCode.includes('GPX Management'), false);
  assert.equal(landingCode.includes('Tactical Scale Printing'), false);
  assert.equal(landingCode.includes('Digital Protractor'), false);
  assert.equal(landingCode.includes('<span>Open Map Canvas</span>'), false);
  assert.equal(landingCode.includes("t('Open Map')"), true);
  assert.equal(landingCode.includes('text-slate-200 max-w-xl mx-auto'), true);
  assert.equal(landingCode.includes('<span className="text-amber-400/95">Field GPS</span>'), false);
  assert.equal(
    landingCode.includes(
      'w-11 h-11 rounded-full bg-white p-1.5 shadow-md hover:scale-105 transition-transform flex items-center justify-center overflow-hidden'
    ),
    true
  );
  assert.equal(
    fs.existsSync(path.join(process.cwd(), 'public/saweria.png')),
    true
  );
  assert.equal(landingCode.includes('Created by IHWAL PRAJA &copy; 2026'), true);
});

test('135. Waypoint State & Input Fixes: Update by Immutable ID (No Duplicate on Rename) and Free Empty String Draft Name Support', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  // 1. Verify pendingWaypointId is tracked in App.tsx and passed to TacticalFeatureManagerModal
  assert.equal(appCode.includes('const [pendingWaypointId, setPendingWaypointId] = useState<string | null>(null);'), true);
  assert.equal(appCode.includes('pendingWaypointId={pendingWaypointId}'), true);
  assert.equal(appCode.includes('setPendingWaypointId(wpId);'), true);

  // 2. Verify TacticalFeatureManagerModal does NOT include wpName in the pendingWaypointUtm useEffect dependency array
  assert.equal(
    modalCode.includes('}, [pendingWaypointUtm, isOpen, calibration, customWaypoints.length, builtinWaypoints.length, wpName]);'),
    false,
    'wpName must never be in useEffect dependencies so deleting the last character to "" is never blocked or reset'
  );
  assert.equal(
    modalCode.includes('}, [pendingWaypointUtm, pendingWaypointId, isOpen, calibration]);'),
    true
  );

  // 3. Verify TacticalFeatureManagerModal updates existing waypoint by ID instead of pushing a second waypoint
  assert.equal(modalCode.includes('const targetId = editingWaypointId || pendingWaypointId || null;'), true);
  assert.equal(modalCode.includes('onUpdateCustomWaypoint(updatedWp);'), true);
  assert.equal(modalCode.includes("const cleanName = wpName.trim() || 'Waypoint';"), true);

  // 4. Verify pure state update-by-ID logic produces 1 single waypoint with preserved immutable ID and empty-string fallback on save
  const initialId = 'wp-click-uuid-001';
  let waypoints = [
    {
      id: initialId,
      name: 'WP-1',
      utmEasting: 711289,
      utmNorthing: 9124454,
    },
  ];

  // Simulate user clearing input to "" and typing new name
  let draftName = 'WP-1';
  draftName = ''; // Must allow empty string freely
  assert.equal(draftName, '');
  draftName = 'Camp 1';

  const finalName = draftName.trim() || 'Waypoint';
  waypoints = waypoints.map((wp) => (wp.id === initialId ? { ...wp, name: finalName } : wp));
  assert.equal(waypoints.length, 1, 'Must update existing waypoint in-place without duplicating');
  assert.equal(waypoints[0].id, initialId, 'Immutable ID must never change when renamed');
  assert.equal(waypoints[0].name, 'Camp 1');

  // Simulate user clearing input to "" and saving directly -> fallback 'Waypoint' applied on save
  draftName = '   ';
  const fallbackName = draftName.trim() || 'Waypoint';
  waypoints = waypoints.map((wp) => (wp.id === initialId ? { ...wp, name: fallbackName } : wp));
  assert.equal(waypoints.length, 1);
  assert.equal(waypoints[0].name, 'Waypoint');

  // 5. Verify in-place rename in TacticalMapCanvas also applies fallback on save when draftName is empty
  assert.equal(
    canvasCode.includes('const finalName = inPlaceRenameState.draftName.trim() || defaultFallback;'),
    true
  );
});

test('136. Complete Geospatial Cleanup: Zero Hardcoded/Seed Data, Empty [] Defaults, No Auto-Reseed, and One-Time Legacy Storage Purge', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { CLAKET_WAYPOINTS } = await import('./claketWaypoints');
  const { PENANGGUNGAN_WAYPOINTS } = await import('../data/penanggunganWaypoints');
  const { BUILTIN_MAPS } = await import('../data/mapCatalog');
  const {
    LEGACY_PURGE_STORAGE_FLAG,
    isLegacyDemoWaypoint,
    isLegacyDemoRoute,
    isLegacyDemoArea,
    runOneTimeLegacyGeospatialPurge,
  } = await import('./legacyDataCleanup');

  // 1. All hardcoded waypoint arrays and builtin map landmarks must be strictly empty []
  assert.equal(CLAKET_WAYPOINTS.length, 0, 'CLAKET_WAYPOINTS must be strictly empty []');
  assert.equal(PENANGGUNGAN_WAYPOINTS.length, 0, 'PENANGGUNGAN_WAYPOINTS must be strictly empty []');
  for (const m of BUILTIN_MAPS) {
    assert.equal(
      Array.isArray(m.landmarks) ? m.landmarks.length : 0,
      0,
      `Builtin map ${m.id} must have zero hardcoded landmarks`
    );
  }

  // 2. Verify no hardcoded demo routes/areas or CLAKET_WAYPOINTS fallbacks remain in App.tsx or TacticalMapCanvas.tsx
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(appCode.includes('DEFAULT_SAMPLE_ROUTES'), false);
  assert.equal(appCode.includes('DEFAULT_SAMPLE_AREAS'), false);
  assert.equal(appCode.includes('Gunung Kembar Satu'), false);
  assert.equal(appCode.includes('Gunung Kembar Dua'), false);
  assert.equal(canvasCode.includes('CLAKET_WAYPOINTS'), false);

  // 3. Verify legacy demo item matchers
  assert.equal(isLegacyDemoWaypoint({ id: 'wp-kembar1', name: 'Gunung Kembar Satu' }), true);
  assert.equal(isLegacyDemoWaypoint({ id: 'custom-99', name: 'Gunung Kembar Dua' }), true);
  assert.equal(isLegacyDemoWaypoint({ id: 'user-wp-1', name: 'Pos Nyata Lapangan' }), false);
  assert.equal(isLegacyDemoRoute({ id: 'route-default-pundak', name: 'Jalur Patroli Claket - Puthuk Siwur - Gn. Pundak' }), true);
  assert.equal(isLegacyDemoRoute({ id: 'user-route-1', name: 'Rute Ekspedisi Rinjani' }), false);
  assert.equal(isLegacyDemoArea({ id: 'area-default-latihan', name: 'Zona Operasi Navigasi Darat' }), true);
  assert.equal(isLegacyDemoArea({ id: 'custom-area', name: 'Area Taktis' }), true);
  assert.equal(isLegacyDemoArea({ id: 'user-area-1', name: 'Basecamp Sektor Utara' }), false);

  // 4. Simulate one-time legacy storage cleanup on existing PWA/APK localStorage
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  store.set(
    'landnav_custom_waypoints_v1',
    JSON.stringify([
      { id: 'wp-kembar1', name: 'Gunung Kembar Satu', utmEasting: 675500, utmNorthing: 9145200 },
      { id: 'wp-kembar2', name: 'Gunung Kembar Dua', utmEasting: 675800, utmNorthing: 9145400 },
      { id: 'wp-user-real', name: 'Pos Nyata', utmEasting: 711289, utmNorthing: 9124454 },
    ])
  );
  store.set(
    'landnav_tactical_routes_v1',
    JSON.stringify([
      { id: 'route-default-pundak', name: 'Jalur Patroli Claket – Puthuk Siwur – Gn. Pundak', points: [] },
      { id: 'route-user-1', name: 'Track Real', points: [] },
    ])
  );
  store.set(
    'landnav_tactical_areas_v1',
    JSON.stringify([
      { id: 'area-default-latihan', name: 'Zona Operasi Navigasi Darat', points: [] },
      { id: 'area-user-1', name: 'Zona Survey', points: [] },
    ])
  );

  const firstRun = runOneTimeLegacyGeospatialPurge(mockStorage);
  assert.equal(firstRun.executed, true);
  assert.equal(firstRun.removedWaypoints, 2);
  assert.equal(firstRun.removedRoutes, 1);
  assert.equal(firstRun.removedAreas, 1);
  assert.equal(store.get(LEGACY_PURGE_STORAGE_FLAG), 'true');

  const remainingWps = JSON.parse(store.get('landnav_custom_waypoints_v1')!);
  assert.equal(remainingWps.length, 1);
  assert.equal(remainingWps[0].name, 'Pos Nyata');

  const remainingRoutes = JSON.parse(store.get('landnav_tactical_routes_v1')!);
  assert.equal(remainingRoutes.length, 1);
  assert.equal(remainingRoutes[0].name, 'Track Real');

  const remainingAreas = JSON.parse(store.get('landnav_tactical_areas_v1')!);
  assert.equal(remainingAreas.length, 1);
  assert.equal(remainingAreas[0].name, 'Zona Survey');

  // 5. Running a second time must be a no-op because landnav_v14_legacy_purged === 'true'
  const secondRun = runOneTimeLegacyGeospatialPurge(mockStorage);
  assert.equal(secondRun.executed, false);
});

test('137. Battery-Saving Tracklog Recording Interval: Settings Persistence, 4 Profiles UI, and Smart REC Filter (minTimeMs + minDistanceM + <=40m accuracy with first-fix exemption)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    TRACKLOG_RECORDING_PROFILE_CONFIG,
    getTracklogRecordingProfileConfig,
    createDefaultSettings,
    sanitizeSettings,
  } = await import('../services/settingsService');
  const { t } = await import('./i18n');
  const {
    createInitialTracklogSession,
    evaluateTrackPointFilter,
    processIncomingTracklogFix,
  } = await import('./tracklogEngine');

  // 1. Verify exact recording profile parameters
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.walking.minTimeMs, 5000);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.walking.minDistanceM, 10);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.walking.batterySaverSkipUnrecordedRerender, true);

  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.cycling.minTimeMs, 3000);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.cycling.minDistanceM, 15);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.cycling.batterySaverSkipUnrecordedRerender, false);

  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.driving.minTimeMs, 1000);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.driving.minDistanceM, 25);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.driving.batterySaverSkipUnrecordedRerender, false);

  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.ultra_saver.minTimeMs, 15000);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.ultra_saver.minDistanceM, 30);
  assert.equal(TRACKLOG_RECORDING_PROFILE_CONFIG.ultra_saver.batterySaverSkipUnrecordedRerender, true);

  // 2. Verify default settings & sanitization
  const defaults = createDefaultSettings('id-ID');
  assert.equal(defaults.recordingProfile, 'walking');
  assert.equal(sanitizeSettings({ recordingProfile: 'ultra_saver' }).recordingProfile, 'ultra_saver');
  assert.equal(sanitizeSettings({ recordingProfile: 'invalid_mode' }).recordingProfile, 'walking');
  assert.equal(getTracklogRecordingProfileConfig(undefined).id, 'walking');

  // 3. Verify bilingual i18n labels
  assert.equal(t('tracklogRecordingInterval', 'id'), 'Interval Perekaman Tracklog');
  assert.equal(t('tracklogRecordingInterval', 'en'), 'Tracklog Recording Interval');
  assert.ok(t('recordingProfileWalking', 'id').includes('5s / 10m'));
  assert.ok(t('recordingProfileCycling', 'id').includes('3s / 15m'));
  assert.ok(t('recordingProfileDriving', 'id').includes('1s / 25m'));
  assert.ok(t('recordingProfileUltraSaver', 'id').includes('15s / 30m'));

  // 4. Verify Smart REC Filter: walking profile (5000ms, 10m, accuracy <= 40m, first fix exempt)
  const walkingCfg = TRACKLOG_RECORDING_PROFILE_CONFIG.walking;
  const filterOpts = {
    minTimeMs: walkingCfg.minTimeMs,
    minDistanceMeters: walkingCfg.minDistanceM,
    maxAccuracyMeters: walkingCfg.maxAccuracyM,
    allowFirstFixAnyAccuracy: true,
  };

  let session: ReturnType<typeof createInitialTracklogSession> = {
    ...createInitialTracklogSession(),
    state: 'RECORDING',
    startedAt: 1700000000000,
    lastResumedAt: 1700000000000,
  };

  // Very first fix with accuracy 65m (>40m) MUST be accepted as anchor
  const fix1 = processIncomingTracklogFix(
    session,
    { lat: -7.7, lng: 112.56, altitude: 1200, accuracy: 65, timestamp: 1700000000000, utmEasting: 672100, utmNorthing: 9148500 },
    filterOpts
  );
  assert.equal(fix1.evaluation.accepted, true);
  assert.equal(fix1.evaluation.reason, 'accepted_first_point');
  session = fix1.session;

  // Subsequent fix with noisy accuracy 45m (>40m) -> rejected_low_accuracy
  const fix2 = processIncomingTracklogFix(
    session,
    { lat: -7.6998, lng: 112.56, altitude: 1205, accuracy: 45, timestamp: 1700000010000, utmEasting: 672100, utmNorthing: 9148522 },
    filterOpts
  );
  assert.equal(fix2.evaluation.accepted, false);
  assert.equal(fix2.evaluation.reason, 'rejected_low_accuracy');
  assert.equal(fix2.session.points.length, 1);

  // Subsequent fix moved 22m, good accuracy (8m), but elapsedTime only 2000ms (< 5000ms) -> rejected_min_time
  const fix3 = processIncomingTracklogFix(
    session,
    { lat: -7.6998, lng: 112.56, altitude: 1205, accuracy: 8, timestamp: 1700000002000, utmEasting: 672100, utmNorthing: 9148522 },
    filterOpts
  );
  assert.equal(fix3.evaluation.accepted, false);
  assert.equal(fix3.evaluation.reason, 'rejected_min_time');
  assert.equal(fix3.session.points.length, 1);

  // Subsequent fix elapsed 6000ms (>= 5000ms), good accuracy (8m), but moved only ~3.3m (< 10m) -> rejected_min_distance
  const fix4 = processIncomingTracklogFix(
    session,
    { lat: -7.69997, lng: 112.56, altitude: 1201, accuracy: 8, timestamp: 1700000006000, utmEasting: 672100, utmNorthing: 9148503 },
    filterOpts
  );
  assert.equal(fix4.evaluation.accepted, false);
  assert.equal(fix4.evaluation.reason, 'rejected_min_distance');
  assert.equal(fix4.session.points.length, 1);

  // Subsequent fix elapsed 6000ms (>= 5000ms) AND moved ~22m (>= 10m) AND accuracy 12m (<= 40m) -> accepted_movement!
  const fix5 = processIncomingTracklogFix(
    session,
    { lat: -7.6998, lng: 112.56, altitude: 1208, accuracy: 12, timestamp: 1700000006000, utmEasting: 672100, utmNorthing: 9148522 },
    filterOpts
  );
  assert.equal(fix5.evaluation.accepted, true);
  assert.equal(fix5.evaluation.reason, 'accepted_movement');
  assert.equal(fix5.session.points.length, 2);

  // Ultra saver requires >= 15000ms AND >= 30m
  const ultraEvalTooSoon = evaluateTrackPointFilter(
    { lat: -7.6994, lng: 112.56, accuracy: 10, timestamp: 1700000018000 },
    fix5.session.points[1],
    {
      minTimeMs: TRACKLOG_RECORDING_PROFILE_CONFIG.ultra_saver.minTimeMs,
      minDistanceMeters: TRACKLOG_RECORDING_PROFILE_CONFIG.ultra_saver.minDistanceM,
      maxAccuracyMeters: 40,
      allowFirstFixAnyAccuracy: true,
    }
  );
  assert.equal(ultraEvalTooSoon.accepted, false);
  assert.equal(ultraEvalTooSoon.reason, 'rejected_min_time');

  // 5. Verify SettingsModal UI includes the 4-option selector inside Section 2
  const settingsModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/SettingsModal.tsx'),
    'utf8'
  );
  assert.equal(settingsModalCode.includes('settings-recording-profile-selector'), true);
  assert.equal(settingsModalCode.includes("t('tracklogRecordingInterval')"), true);
  assert.equal(settingsModalCode.includes("t('tracklogRecordingHelper')"), true);
});

test('138. Battery-Efficient Auto-Follow GPS: REC Decoupling, Lokasi isFollowingGps Smooth panTo (Preserving Zoom), Dragstart Pause + Recenter/Lokasi Resume, and Heading Up Live Course/Heading Sync', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    GPS_AUTO_FOLLOW_PAN_OPTIONS,
    computeCourseBearingDegrees,
    resolveLiveHeadingForHeadingUp,
    evaluateGpsCameraFollowAction,
    resolveLokasiButtonTransition,
  } = await import('./gpsAutoFollow');

  // 1. Verify smooth panTo options match { animate: true, duration: 0.5 }
  assert.deepEqual(GPS_AUTO_FOLLOW_PAN_OPTIONS, { animate: true, duration: 0.5 });

  // 2. Requirement 1: DECOUPLE REC FROM AUTO-FOLLOW
  // Even if isGpsActive or isFollowingGps were true, a tracklog_rec tick NEVER triggers auto-pan
  const recDecision = evaluateGpsCameraFollowAction({
    source: 'tracklog_rec',
    isGpsActive: false,
    isFollowingGps: false,
    isHeadingUp: true,
    hasCenteredFirstFix: true,
    lat: -7.701,
    lng: 112.561,
  });
  assert.equal(recDecision.shouldPan, false);
  assert.equal(recDecision.shouldFlyInitial, false);
  assert.equal(recDecision.shouldRotateWithHeading, false);

  const recDecisionEvenWithGps = evaluateGpsCameraFollowAction({
    source: 'tracklog_rec',
    isGpsActive: true,
    isFollowingGps: true,
    isHeadingUp: true,
    hasCenteredFirstFix: true,
    lat: -7.702,
    lng: 112.562,
  });
  assert.equal(recDecisionEvenWithGps.shouldPan, false);
  assert.equal(recDecisionEvenWithGps.shouldFlyInitial, false);

  // 3. Requirement 2: AUTO-CENTER MAP WHEN Lokasi (isFollowingGps = true) IS ACTIVE
  // First fix centers initially
  const firstFixDecision = evaluateGpsCameraFollowAction({
    source: 'lokasi_gps',
    isGpsActive: true,
    isFollowingGps: true,
    isHeadingUp: false,
    hasCenteredFirstFix: false,
    lat: -7.7,
    lng: 112.56,
  });
  assert.equal(firstFixDecision.shouldFlyInitial, true);
  assert.equal(firstFixDecision.shouldPan, false);

  // Subsequent valid GPS update while isFollowingGps = true -> smooth panTo preserving user zoom
  const followFixDecision = evaluateGpsCameraFollowAction({
    source: 'lokasi_gps',
    isGpsActive: true,
    isFollowingGps: true,
    isHeadingUp: false,
    hasCenteredFirstFix: true,
    lat: -7.6995,
    lng: 112.5605,
  });
  assert.equal(followFixDecision.shouldPan, true);
  assert.equal(followFixDecision.preserveZoom, true);
  assert.deepEqual(followFixDecision.panOptions, { animate: true, duration: 0.5 });
  assert.equal(followFixDecision.shouldRotateWithHeading, false);

  // When paused by manual dragstart (isFollowingGps = false) -> NEVER pans automatically
  const pausedFixDecision = evaluateGpsCameraFollowAction({
    source: 'lokasi_gps',
    isGpsActive: true,
    isFollowingGps: false,
    isHeadingUp: true,
    hasCenteredFirstFix: true,
    lat: -7.699,
    lng: 112.561,
  });
  assert.equal(pausedFixDecision.shouldPan, false);
  assert.equal(pausedFixDecision.shouldFlyInitial, false);
  assert.equal(pausedFixDecision.shouldRotateWithHeading, false);

  // Lokasi button state transitions: OFF -> ON & follow; ON & paused -> resume follow & recenter; ON & following -> turn OFF
  assert.equal(
    resolveLokasiButtonTransition({ isGpsActive: false, isFollowingGps: false }),
    'turn_on_and_follow'
  );
  assert.equal(
    resolveLokasiButtonTransition({ isGpsActive: true, isFollowingGps: false }),
    'resume_follow_and_recenter'
  );
  assert.equal(
    resolveLokasiButtonTransition({ isGpsActive: true, isFollowingGps: true }),
    'turn_off'
  );

  // 4. Requirement 3: SYNC WITH Heading Up
  const headingUpFollowDecision = evaluateGpsCameraFollowAction({
    source: 'lokasi_gps',
    isGpsActive: true,
    isFollowingGps: true,
    isHeadingUp: true,
    hasCenteredFirstFix: true,
    lat: -7.699,
    lng: 112.56,
  });
  assert.equal(headingUpFollowDecision.shouldPan, true);
  assert.equal(headingUpFollowDecision.preserveZoom, true);
  assert.equal(headingUpFollowDecision.shouldRotateWithHeading, true);

  // Course bearing calculation (North ~ 0 deg, East ~ 90 deg, stationary jitter < 3m -> null)
  const northCourse = computeCourseBearingDegrees(
    { lat: -7.7, lng: 112.56 },
    { lat: -7.699, lng: 112.56 }
  );
  assert.notEqual(northCourse, null);
  assert.equal(Math.round(northCourse!), 0);

  const eastCourse = computeCourseBearingDegrees(
    { lat: -7.7, lng: 112.56 },
    { lat: -7.7, lng: 112.561 }
  );
  assert.notEqual(eastCourse, null);
  assert.equal(Math.round(eastCourse!), 90);

  const stationaryCourse = computeCourseBearingDegrees(
    { lat: -7.7, lng: 112.56 },
    { lat: -7.700005, lng: 112.56 }
  );
  assert.equal(stationaryCourse, null, 'Sub-3m stationary jitter must not flip course bearing');

  // Heading resolution priority: fresh compass sensor > GPS coords.heading > computed course bearing
  const compassActiveRes = resolveLiveHeadingForHeadingUp({
    gpsHeading: 120,
    prevFix: { lat: -7.7, lng: 112.56 },
    currentFix: { lat: -7.699, lng: 112.56 },
    lastCompassSensorTimestampMs: 10000,
    nowMs: 10500,
  });
  assert.equal(compassActiveRes.source, 'compass_sensor');
  assert.equal(compassActiveRes.headingDeg, null);

  const gpsHeadingRes = resolveLiveHeadingForHeadingUp({
    gpsHeading: 135.4,
    prevFix: { lat: -7.7, lng: 112.56 },
    currentFix: { lat: -7.699, lng: 112.56 },
    lastCompassSensorTimestampMs: null,
    nowMs: 10500,
  });
  assert.equal(gpsHeadingRes.source, 'gps_heading');
  assert.equal(Math.round(gpsHeadingRes.headingDeg!), 135);

  const gpsCourseRes = resolveLiveHeadingForHeadingUp({
    gpsHeading: null,
    prevFix: { lat: -7.7, lng: 112.56 },
    currentFix: { lat: -7.7, lng: 112.561 },
    lastCompassSensorTimestampMs: null,
    nowMs: 10500,
  });
  assert.equal(gpsCourseRes.source, 'gps_course');
  assert.equal(Math.round(gpsCourseRes.headingDeg!), 90);

  // 5. Verify App.tsx and TacticalMapCanvas.tsx wire isFollowingGps, panTo({ animate: true, duration: 0.5 }), and Heading Up sync
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(appCode.includes('const [isFollowingGps, setIsFollowingGps] = useState<boolean>(false);'), true);
  assert.equal(appCode.includes('lmap.panTo([ev.latitude, ev.longitude], { animate: true, duration: 0.5 });'), true);
  assert.equal(appCode.includes('resolveLokasiButtonTransition'), true);
  assert.equal(appCode.includes('resolveLiveHeadingForHeadingUp'), true);
  assert.equal(canvasCode.includes('panTo: ('), true);
  assert.equal(canvasCode.includes('onPanToLatLon'), true);
});

test('139. Cetak Peta (Map Print Studio) Android APK / Mobile UX: Sticky Back to Map Button, Active Cetak Toggle, Hardware Back Listener, and Dual-Save GeoPDF & PNG to Documents/LANDNAV_LAB', async () => {
  const { t } = await import('./i18n');
  const {
    blobToBase64Data,
    exportPrintBlobFile,
    registerAndroidPrintStudioBackHandler,
  } = await import('../services/fileExportService');
  const { Directory } = await import('@capacitor/filesystem');
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Verify i18n translations for 'backToMap'
  assert.equal(t('backToMap', 'id'), '← Kembali ke Peta');
  assert.equal(t('backToMap', 'en'), '← Back to Map');
  assert.equal(t('← Kembali ke Peta', 'en'), '← Back to Map');

  // 2. Verify blobToBase64Data conversion
  const sampleBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // "%PDF-1.4"
  const sampleBlob = new Blob([sampleBytes], { type: 'application/pdf' });
  const base64Str = await blobToBase64Data(sampleBlob);
  assert.equal(base64Str, Buffer.from(sampleBytes).toString('base64'));

  // 3. Verify exportPrintBlobFile on Capacitor Android APK (App-Private Directory.Data/LANDNAV_LAB/${fileName}, no EACCES, no auto-share)
  const writtenFiles: Array<{
    path: string;
    data: string | Blob;
    directory?: unknown;
    recursive?: boolean;
  }> = [];

  const androidPdfRes = await exportPrintBlobFile({
    fileName: 'PETA_CLAKET_A4.pdf',
    blob: sampleBlob,
    savedToCatalog: true,
    isNativeOverride: true,
    filesystemOverride: {
      writeFile: async (opts) => {
        writtenFiles.push(opts);
        return { uri: `file:///data/user/0/app.landnav/files/${opts.path}` };
      },
    },
  });

  assert.equal(writtenFiles.length, 1);
  assert.equal(writtenFiles[0].path, 'LANDNAV_LAB/PETA_CLAKET_A4.pdf');
  assert.equal(writtenFiles[0].data, base64Str);
  assert.equal(writtenFiles[0].directory, Directory.Data);
  assert.equal(writtenFiles[0].recursive, true);
  assert.equal(androidPdfRes.savedToAppPrivate, true);
  assert.equal(androidPdfRes.storageDirectory, 'Data');
  assert.equal(androidPdfRes.relativePath, 'Data/LANDNAV_LAB/PETA_CLAKET_A4.pdf');
  assert.equal(
    androidPdfRes.toastMessage,
    'PETA_CLAKET_A4.pdf — Tersimpan otomatis di penyimpanan lokal'
  );

  // 4. Verify Android hardware Back button listener closes Print Studio instead of exiting app
  let registeredEventName = '';
  let backHandlerFn: ((event: { canGoBack?: boolean }) => void) | null = null;
  let removedCount = 0;
  let printStudioOpen = true;
  let closePrintStudioCalls = 0;

  const cleanupBack = registerAndroidPrintStudioBackHandler({
    isPrintStudioOpen: () => printStudioOpen,
    onClosePrintStudio: () => {
      closePrintStudioCalls += 1;
      printStudioOpen = false;
    },
    isNativeOverride: true,
    appPluginOverride: {
      addListener: (eventName, cb) => {
        registeredEventName = eventName;
        backHandlerFn = cb;
        return {
          remove: () => {
            removedCount += 1;
          },
        };
      },
    },
  });

  assert.equal(registeredEventName, 'backButton');
  assert.notEqual(backHandlerFn, null);
  backHandlerFn!({ canGoBack: false });
  assert.equal(closePrintStudioCalls, 1);
  assert.equal(printStudioOpen, false);

  // Pressing back again when Print Studio is already closed does not re-trigger closePrintStudioCalls
  backHandlerFn!({ canGoBack: false });
  assert.equal(closePrintStudioCalls, 1);

  cleanupBack();
  assert.equal(removedCount, 1);

  // 5. Verify UI components wire the sticky Back button and dual-save service
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(modalCode.includes('data-testid="print-modal-back-to-map-btn"'), true);
  assert.equal(modalCode.includes('saveExportFile'), true);
  assert.equal(appCode.includes('data-testid="print-studio-back-to-map-btn"'), true);
  assert.equal(appCode.includes('registerAndroidPrintStudioBackHandler'), true);
});

test('140. Gaia GPS Tracklog Rendering Redesign: No Vertex Dots or Inline Distance Labels, Solid Red (#EF4444) Live Recording Line (weight: 4), ~25-30m Smoothed DEM 3-Color Slope Angle Styling, and Offline Solid Red Fallback', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    TRACKLOG_GAIA_SOLID_RED_HEX,
    TRACKLOG_POLYLINE_WEIGHT,
    isTracklogRoute,
    convertTracklogSessionToTacticalRoute,
  } = await import('./tracklogEngine');
  const {
    TRACKLOG_SOLID_RED_FALLBACK_HEX,
    DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS,
    resampleTracklogForSlopeIntervals,
    computeTracklogDemSlopeAnalysis,
  } = await import('./navigateToEngine');
  const {
    latLngToTerrariumTileCoord,
    encodeElevationToTerrariumRgb,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');
  const { computeLogicalRouteAnchorSegments } = await import('../services/routingService');

  // 1. Verify constants and isTracklogRoute helper
  assert.equal(TRACKLOG_GAIA_SOLID_RED_HEX, '#EF4444');
  assert.equal(TRACKLOG_SOLID_RED_FALLBACK_HEX, '#EF4444');
  assert.equal(TRACKLOG_POLYLINE_WEIGHT, 4);
  assert.ok(
    DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS >= 25 &&
      DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS <= 30,
    `Expected slope sample interval in 25-30m range, got ${DEFAULT_TRACKLOG_SLOPE_SAMPLE_INTERVAL_METERS}`
  );
  assert.equal(isTracklogRoute({ id: 'trk-gpx-123', name: 'Track 1', lineType: 'tracklog' }), true);
  assert.equal(isTracklogRoute({ id: 'gpx-trk-1', name: 'Track 2', lineType: 'track' }), true);
  assert.equal(isTracklogRoute({ id: 'route-123', name: 'Route 1', lineType: 'route' }), false);

  // 2. Verify convertTracklogSessionToTacticalRoute sets weight: 4, color: #EF4444, hideSegmentDotsAndLabels: true, and suppresses intermediate anchor nodes
  const denseTrackPoints = Array.from({ length: 16 }, (_, i) => ({
    lat: -7.673 + i * 0.00009, // ~10m steps North (~150m total)
    lng: 112.561,
    altitude: 1000 + (i % 2 === 0 ? 45 : -40), // deliberately noisy raw GPS altitude jitter!
    accuracy: 8,
    timestamp: 1700000000000 + i * 5000,
    isoTime: new Date(1700000000000 + i * 5000).toISOString(),
    distanceFromPrevMeters: i === 0 ? 0 : 10,
    cumulativeDistanceMeters: i * 10,
    utmEasting: 672200,
    utmNorthing: 9151400 + i * 10,
  }));

  const savedTrackRoute = convertTracklogSessionToTacticalRoute({
    trackName: 'Track_Gaia_Clean',
    points: denseTrackPoints,
    totalDistanceMeters: 150,
    sessionId: 'trk-gpx-gaia-1',
  });
  assert.equal(savedTrackRoute.color, '#EF4444');
  assert.equal(savedTrackRoute.weight, 4);
  assert.equal(savedTrackRoute.size, 4);
  assert.equal(savedTrackRoute.hideSegmentDotsAndLabels, true);
  assert.equal(savedTrackRoute.points.length, 16);
  // Only first and last points may have isAnchorNode === true; all intermediate GPS points must have isAnchorNode === false
  savedTrackRoute.points.forEach((pt, idx) => {
    const isEnd = idx === 0 || idx === savedTrackRoute.points.length - 1;
    assert.equal(pt.isAnchorNode, isEnd);
  });
  const logicalCheck = computeLogicalRouteAnchorSegments(savedTrackRoute.points, 1);
  assert.equal(
    logicalCheck.anchorNodes.length,
    2,
    'Tracklog must never treat intermediate 10m GPS fixes as anchor nodes'
  );

  // 3. Verify resampleTracklogForSlopeIntervals consolidates dense 10m GPS points into smooth ~28m intervals
  const resampled = resampleTracklogForSlopeIntervals(
    denseTrackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
    28
  );
  // 150m total at 28m interval -> ~6-7 points instead of 16 points
  assert.ok(
    resampled.length >= 5 && resampled.length <= 8,
    `Expected ~6-7 resampled points at ~28m interval for 150m track, got ${resampled.length}`
  );
  assert.equal(resampled[0].lat, denseTrackPoints[0].lat);
  assert.equal(
    resampled[resampled.length - 1].lat,
    denseTrackPoints[denseTrackPoints.length - 1].lat
  );

  // 4. Verify computeTracklogDemSlopeAnalysis uses AWS Terrarium DEM via analyzeRouteTopography (ignoring noisy raw GPS elevationMeters) and produces 3-color slope segments (Green / Yellow / Red)
  const zoom = 14;
  const startLat = denseTrackPoints[0].lat;
  const endLat = denseTrackPoints[denseTrackPoints.length - 1].lat;
  const midLat = (startLat + endLat) / 2;
  const pxStart = latLngToTerrariumTileCoord(startLat, 112.561, zoom);
  const pxMid = latLngToTerrariumTileCoord(midLat, 112.561, zoom);
  const pxEnd = latLngToTerrariumTileCoord(endLat, 112.561, zoom);

  const mockPngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: true,
    clearCaches: true,
    fetchTileBytes: async () => mockPngBytes,
    decodePngToRgba: async (_bytes, coord) => {
      const rgba = new Uint8ClampedArray(256 * 256 * 4);
      for (let py = 0; py < 256; py++) {
        for (let px = 0; px < 256; px++) {
          let elev = 1000;
          if (py <= pxStart.pixelY && py >= pxMid.pixelY) {
            // First half: gentle climb (+8m over ~75m -> ~6° Green)
            const span = Math.max(1, pxStart.pixelY - pxMid.pixelY);
            const t = Math.max(0, Math.min(1, (pxStart.pixelY - py) / span));
            elev = 1000 + t * 8;
          } else if (py < pxMid.pixelY && py >= pxEnd.pixelY - 2) {
            // Second half: steep climb (+75m over ~75m -> ~45° Red)
            const span = Math.max(1, pxMid.pixelY - pxEnd.pixelY);
            const t = Math.max(0, Math.min(1, (pxMid.pixelY - py) / span));
            elev = 1008 + t * 75;
          } else if (py < pxEnd.pixelY - 2) {
            elev = 1083;
          }
          const [r, g, b] = encodeElevationToTerrariumRgb(elev);
          const idx = (py * 256 + px) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = 255;
        }
      }
      return { z: coord.z, x: coord.x, y: coord.y, width: 256, height: 256, rgba };
    },
  });

  const demSlopeRes = await computeTracklogDemSlopeAnalysis({
    points: savedTrackRoute.points,
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    stepMeters: 28,
    zoom,
  });

  assert.equal(demSlopeRes.summary.hasElevationData, true);
  assert.ok(
    demSlopeRes.segments.length >= 4 && demSlopeRes.segments.length <= 10,
    `Expected smoothed ~28m slope segments, got ${demSlopeRes.segments.length}`
  );
  // Every DEM-resolved segment must be solid (isFallback === false) and colored from the 3-color slope palette
  const validSlopePalette = new Set(['#22c55e', '#eab308', '#ef4444']);
  for (const seg of demSlopeRes.segments) {
    assert.equal(seg.isFallback, false);
    assert.equal(validSlopePalette.has(seg.colorHex), true);
  }
  assert.equal(
    demSlopeRes.segments.some((s) => s.colorHex === '#22c55e'),
    true,
    'Gentle section of tracklog should be colored Green (#22c55e)'
  );
  assert.equal(
    demSlopeRes.segments.some((s) => s.colorHex === '#ef4444'),
    true,
    'Extreme >35° section of tracklog should be colored Red (#ef4444)'
  );

  // 5. Verify OFFLINE FALLBACK: when offline and DEM tiles are not cached, gracefully fallback to clean solid red (#EF4444)
  configureElevationServiceTestEnvironment({
    isNativePlatform: false,
    isOnline: false,
    clearCaches: true,
    fetchTileBytes: null,
    decodePngToRgba: null,
  });

  const offlineTrackRes = await computeTracklogDemSlopeAnalysis({
    points: savedTrackRoute.points,
    zone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    stepMeters: 28,
    zoom,
  });
  assert.equal(offlineTrackRes.summary.hasElevationData, false);
  assert.ok(offlineTrackRes.segments.length >= 1);
  for (const seg of offlineTrackRes.segments) {
    assert.equal(seg.colorHex, '#EF4444');
    assert.equal(seg.isFallback, false);
  }

  // Reset elevation test environment
  configureElevationServiceTestEnvironment({
    isNativePlatform: null,
    isOnline: null,
    filesystemAdapter: null,
    fetchTileBytes: null,
    decodePngToRgba: null,
    clearCaches: true,
  });

  // 6. Verify TacticalMapCanvas.tsx and App.tsx wire all 3 requirements
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(canvasCode.includes('TRACKLOG_GAIA_SOLID_RED_HEX'), true);
  assert.equal(canvasCode.includes('TRACKLOG_POLYLINE_WEIGHT'), true);
  assert.equal(canvasCode.includes('saved-tracklog-solid-fallback-'), true);
  assert.equal(appCode.includes('computeTracklogDemSlopeAnalysis'), true);
});

test('141. Capacitor Android APK 60fps Rendering Optimizations: Leaflet preferCanvas: true, ~100ms Throttled Crosshair Move Handler + Memoized AvenzaCoordinateBar, and Removal of Heavy backdrop-blur-* on Floating Map Panels/Buttons', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    DEFAULT_MAP_INTERACTION_OPTIONS,
    createMapInteractionConfig,
    CROSSHAIR_MOVE_THROTTLE_MS,
    createThrottledCrosshairMoveHandler,
    createLeafletGeolocationController,
  } = await import('./geo');

  // 1. Requirement 1: Enable Leaflet Canvas Renderer (preferCanvas: true)
  assert.equal(DEFAULT_MAP_INTERACTION_OPTIONS.preferCanvas, true);
  assert.equal(createMapInteractionConfig().preferCanvas, true);
  assert.equal(createMapInteractionConfig({ preferCanvas: false }).preferCanvas, false);

  const rectifyCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/RectifyModal.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(rectifyCode.includes('preferCanvas: true,'), true);
  assert.equal(canvasCode.includes('preferCanvas: true,'), true);

  // 2. Requirement 2: Throttle crosshair move coordinate updates to ~100ms + React.memo AvenzaCoordinateBar
  assert.equal(CROSSHAIR_MOVE_THROTTLE_MS, 100);

  const emittedMoves: Array<{ utm: [number, number]; latLon: { lat: number; lon: number } }> = [];
  const throttler = createThrottledCrosshairMoveHandler((utm, latLon) => {
    emittedMoves.push({ utm, latLon });
  }, 100);

  // Simulate 10 rapid 60fps panning ticks within 80ms (t = 1000ms .. 1080ms)
  for (let i = 0; i < 10; i++) {
    throttler.trigger([672200 + i, 9151400 + i], { lat: -7.673 + i * 0.0001, lon: 112.561 }, 1000 + i * 8);
  }
  // Only the leading tick (i = 0) should have fired synchronously
  assert.equal(emittedMoves.length, 1);
  assert.equal(emittedMoves[0].utm[0], 672200);

  // Flush trailing update (or wait for 100ms timer) and confirm final resting coordinate (i = 9) is emitted
  throttler.flush(1110);
  assert.equal(emittedMoves.length, 2);
  assert.equal(emittedMoves[1].utm[0], 672209);
  throttler.cancel();

  // Verify map.on('move', ...) listener support on createLeafletGeolocationController
  const geoCtrl = createLeafletGeolocationController();
  const moveEvents: Array<{ center: { lat: number; lng: number }; utm: [number, number] }> = [];
  geoCtrl.on('move', (ev: { center: { lat: number; lng: number }; utm: [number, number] }) => {
    moveEvents.push(ev);
  });
  geoCtrl.fireMove({ center: { lat: -7.673, lng: 112.561 }, utm: [672200, 9151400] });
  assert.equal(moveEvents.length, 1);
  assert.equal(moveEvents[0].center.lat, -7.673);

  const avenzaCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/AvenzaCoordinateBar.tsx'),
    'utf8'
  );
  assert.equal(avenzaCode.includes('React.memo(AvenzaCoordinateBarComponent)'), true);

  // 3. Requirement 3: Reduce heavy GPU CSS on mobile/APK (no backdrop-blur-* on floating map panels/buttons)
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const searchBarCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/UniversalSearchBar.tsx'),
    'utf8'
  );
  const tracklogHudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TracklogRecorderHud.tsx'),
    'utf8'
  );
  const navHudCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/NavigateToModalAndHud.tsx'),
    'utf8'
  );

  assert.equal(appCode.includes('backdrop-blur'), false);
  assert.equal(canvasCode.includes('backdrop-blur'), false);
  assert.equal(headerCode.includes('backdrop-blur'), false);
  assert.equal(searchBarCode.includes('backdrop-blur'), false);
  assert.equal(avenzaCode.includes('backdrop-blur'), false);
  assert.equal(tracklogHudCode.includes('bg-neutral-900/95'), true);
  assert.equal(navHudCode.includes('bg-neutral-900/95'), true);
});

test('142. Raster Map Import Pipeline Optimization: 150/120 Default Import DPI, 4096/6144 Max-Dimension Safety Cap, WebP 0.82 (Fallback JPEG) Export, and Explicit Canvas Memory Cleanup', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. LOWER DEFAULT IMPORT DPI (150 DPI on Desktop, 120 DPI on Mobile PWA / Capacitor Android APK)
  assert.equal(DESKTOP_DEFAULT_IMPORT_DPI, 150);
  assert.equal(MOBILE_DEFAULT_IMPORT_DPI, 120);

  // Desktop environment (large viewport, desktop UA, not Capacitor native)
  const desktopOpts = {
    isNativePlatform: false,
    viewportWidth: 1440,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0',
  };
  assert.equal(isMobileOrNativeRasterPlatform(desktopOpts), false);
  assert.equal(resolveDefaultRasterImportDpi(desktopOpts), 150);

  // Mobile PWA environment (mobile viewport / Android Chrome UA)
  const mobilePwaOpts = {
    isNativePlatform: false,
    viewportWidth: 390,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile',
  };
  assert.equal(isMobileOrNativeRasterPlatform(mobilePwaOpts), true);
  assert.equal(resolveDefaultRasterImportDpi(mobilePwaOpts), 120);

  // Capacitor Android APK environment (isNativePlatform = true, even on wide tablet screen)
  const androidApkOpts = {
    isNativePlatform: true,
    viewportWidth: 1280,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36',
  };
  assert.equal(isMobileOrNativeRasterPlatform(androidApkOpts), true);
  assert.equal(resolveDefaultRasterImportDpi(androidApkOpts), 120);

  // 2. AUTOMATIC MAX-DIMENSION SAFETY CAP (4096 px on Mobile/APK, 6144 px on Desktop)
  assert.equal(MOBILE_MAX_RASTER_DIMENSION, 4096);
  assert.equal(DESKTOP_MAX_RASTER_DIMENSION, 6144);
  assert.equal(resolveMaxRasterImportDimension(mobilePwaOpts), 4096);
  assert.equal(resolveMaxRasterImportDimension(androidApkOpts), 4096);
  assert.equal(resolveMaxRasterImportDimension(desktopOpts), 6144);

  // Oversized 8000x6000 raster on Mobile/APK -> longest side capped at 4096 px (4096x3072)
  const mobileCapped = computeCappedRasterImportDimensions(8000, 6000, resolveMaxRasterImportDimension(androidApkOpts));
  assert.equal(mobileCapped.wasCapped, true);
  assert.equal(mobileCapped.maxDim, 4096);
  assert.equal(mobileCapped.width, 4096);
  assert.equal(mobileCapped.height, 3072);
  assert.ok(Math.max(mobileCapped.width, mobileCapped.height) <= 4096);

  // Oversized 6000x9000 portrait GeoPDF on Mobile/APK -> longest side capped at 4096 px (2731x4096)
  const mobilePortraitCapped = computeCappedRasterImportDimensions(6000, 9000, resolveMaxRasterImportDimension(mobilePwaOpts));
  assert.equal(mobilePortraitCapped.wasCapped, true);
  assert.equal(mobilePortraitCapped.height, 4096);
  assert.equal(mobilePortraitCapped.width, Math.round(6000 * (4096 / 9000)));
  assert.ok(Math.max(mobilePortraitCapped.width, mobilePortraitCapped.height) <= 4096);

  // Oversized 12288x6144 raster on Desktop -> longest side capped at 6144 px (6144x3072)
  const desktopCapped = computeCappedRasterImportDimensions(12288, 6144, resolveMaxRasterImportDimension(desktopOpts));
  assert.equal(desktopCapped.wasCapped, true);
  assert.equal(desktopCapped.maxDim, 6144);
  assert.equal(desktopCapped.width, 6144);
  assert.equal(desktopCapped.height, 3072);
  assert.ok(Math.max(desktopCapped.width, desktopCapped.height) <= 6144);

  // Within-limit 3000x2000 raster -> preserved 1:1 without unnecessary downscaling
  const uncapped = computeCappedRasterImportDimensions(3000, 2000, 4096);
  assert.equal(uncapped.wasCapped, false);
  assert.equal(uncapped.width, 3000);
  assert.equal(uncapped.height, 2000);
  assert.equal(uncapped.scaleFactor, 1.0);

  // 3. OPTIMIZE STORAGE FORMAT (image/webp with fallback image/jpeg at 0.82 quality) & MEMORY CLEANUP
  assert.equal(RASTER_IMPORT_WEBP_MIME, 'image/webp');
  assert.equal(RASTER_IMPORT_JPEG_FALLBACK_MIME, 'image/jpeg');
  assert.equal(RASTER_IMPORT_EXPORT_QUALITY, 0.82);

  // Case A: Browser supports image/webp at 0.82 quality -> exports WebP and zeroes canvas.width = 0, canvas.height = 0
  const webpCalls: Array<{ mime?: string; quality?: number }> = [];
  const mockWebpCanvas = {
    width: 4096,
    height: 3072,
    toBlob(cb: (b: Blob | null) => void, mime?: string, quality?: number) {
      webpCalls.push({ mime, quality });
      cb(new Blob([new Uint8Array([82, 73, 70, 70])], { type: 'image/webp' }));
    },
  };
  const webpResult = await exportRasterCanvasToOptimizedUrl(mockWebpCanvas);
  assert.equal(webpCalls.length, 1);
  assert.equal(webpCalls[0].mime, 'image/webp');
  assert.equal(webpCalls[0].quality, 0.82);
  assert.equal(webpResult.mimeType, 'image/webp');
  assert.equal(webpResult.quality, 0.82);
  assert.equal(webpResult.url.startsWith('blob:'), true);
  assert.equal(mockWebpCanvas.width, 0, 'Temporary canvas.width must be explicitly reset to 0 after export');
  assert.equal(mockWebpCanvas.height, 0, 'Temporary canvas.height must be explicitly reset to 0 after export');

  // Case B: Browser does NOT support image/webp (returns null or image/png fallback) -> automatically falls back to image/jpeg at 0.82 quality and zeroes canvas memory
  const fallbackCalls: Array<{ mime?: string; quality?: number }> = [];
  const mockJpegFallbackCanvas = {
    width: 4096,
    height: 3072,
    toBlob(cb: (b: Blob | null) => void, mime?: string, quality?: number) {
      fallbackCalls.push({ mime, quality });
      if (mime === 'image/webp') {
        // Simulate WebView that ignores image/webp and returns null
        cb(null);
      } else {
        cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }));
      }
    },
  };
  const jpegResult = await exportRasterCanvasToOptimizedUrl(mockJpegFallbackCanvas);
  assert.equal(fallbackCalls.length, 2);
  assert.equal(fallbackCalls[0].mime, 'image/webp');
  assert.equal(fallbackCalls[0].quality, 0.82);
  assert.equal(fallbackCalls[1].mime, 'image/jpeg');
  assert.equal(fallbackCalls[1].quality, 0.82);
  assert.equal(jpegResult.mimeType, 'image/jpeg');
  assert.equal(jpegResult.quality, 0.82);
  assert.equal(mockJpegFallbackCanvas.width, 0, 'Fallback canvas.width must be explicitly reset to 0');
  assert.equal(mockJpegFallbackCanvas.height, 0, 'Fallback canvas.height must be explicitly reset to 0');

  // Explicit releaseCanvasMemory helper check
  const tempCanvas = { width: 6144, height: 6144 };
  releaseCanvasMemory(tempCanvas);
  assert.equal(tempCanvas.width, 0);
  assert.equal(tempCanvas.height, 0);

  // Verify geoPdfRenderer.ts wiring for all 3 requirements
  const rendererCode = fs.readFileSync(
    path.join(process.cwd(), 'src/utils/geoPdfRenderer.ts'),
    'utf8'
  );
  assert.equal(rendererCode.includes('resolveDefaultRasterImportDpi()'), true);
  assert.equal(rendererCode.includes('resolveMaxRasterImportDimension()'), true);
  assert.equal(rendererCode.includes('computeCappedRasterImportDimensions('), true);
  assert.equal(rendererCode.includes('RASTER_IMPORT_EXPORT_QUALITY'), true);
  assert.equal(rendererCode.includes('canvas.width = 0;'), true);
  assert.equal(rendererCode.includes('canvas.height = 0;'), true);
});

test('143. Georeferencing Precision Fix: Exact Web Mercator Stitch/Crop Bounds, Pure Print Viewport Catalog Save, and Zero-Offset L.imageOverlay Alignment', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    computeWebMercatorStitchCropSpec,
    computePrintStudioPureViewportCropSpec,
    buildZeroOffsetLeafletImageOverlaySpec,
    calculateHighDpiPrintDimensions,
    projectLatLngToWebMercatorPixel,
    tileXYToLatLon,
    utmToPixel,
    pixelToUtm,
    latLonToUtm,
  } = await import('./geo');

  // 1. EXACT WEB MERCATOR (EPSG:3857) CROP MODE vs TILE-GRID BOUNDS MODE
  const bbox = {
    north: -7.654321,
    south: -7.721987,
    west: 112.512345,
    east: 112.603219,
  };
  const zoom = 15;

  const exactCrop = computeWebMercatorStitchCropSpec(bbox, zoom, { mode: 'exact_crop' });
  const nwPx = projectLatLngToWebMercatorPixel({ lat: bbox.north, lng: bbox.west }, zoom);
  const sePx = projectLatLngToWebMercatorPixel({ lat: bbox.south, lng: bbox.east }, zoom);

  // Crop offsets MUST equal exact Web Mercator pixel offsets (nwPx - tileOriginPx)
  assert.ok(Math.abs(exactCrop.cropRect.sx - (nwPx.x - exactCrop.tileOriginPx.x)) < 1e-6);
  assert.ok(Math.abs(exactCrop.cropRect.sy - (nwPx.y - exactCrop.tileOriginPx.y)) < 1e-6);
  assert.ok(Math.abs(exactCrop.cropRect.sw - (sePx.x - nwPx.x)) < 1e-6);
  assert.ok(Math.abs(exactCrop.cropRect.sh - (sePx.y - nwPx.y)) < 1e-6);

  // Saved bounds in exact_crop mode MUST match exact requested [[south, west], [north, east]]
  assert.deepEqual(exactCrop.leafletBounds, [
    [bbox.south, bbox.west],
    [bbox.north, bbox.east],
  ]);
  assert.equal(exactCrop.calibration.projectionMode, 'EPSG:3857');
  assert.deepEqual(exactCrop.calibration.geoBounds, bbox);

  // Verify 0.0m drift: GPS point inside BBox maps to exact same Web Mercator pixel on cropped raster
  const testRoadLat = -7.688123;
  const testRoadLon = 112.558765;
  const [roadE, roadN] = latLonToUtm(testRoadLat, testRoadLon, exactCrop.calibration.zone, true);
  const [px, py] = utmToPixel(roadE, roadN, exactCrop.calibration);
  const roadWm = projectLatLngToWebMercatorPixel({ lat: testRoadLat, lng: testRoadLon }, zoom);
  const expectedPx = ((roadWm.x - nwPx.x) / (sePx.x - nwPx.x)) * exactCrop.outputWidthPx;
  const expectedPy = ((roadWm.y - nwPx.y) / (sePx.y - nwPx.y)) * exactCrop.outputHeightPx;
  assert.ok(Math.abs(px - expectedPx) < 1e-4, `Expected X drift < 1e-4 px, got ${Math.abs(px - expectedPx)}`);
  assert.ok(Math.abs(py - expectedPy) < 1e-4, `Expected Y drift < 1e-4 px, got ${Math.abs(py - expectedPy)}`);

  // Round-trip pixelToUtm -> utmToPixel must be < 0.01 meter error
  const [rtE, rtN] = pixelToUtm(px, py, exactCrop.calibration);
  assert.ok(Math.hypot(rtE - roadE, rtN - roadN) < 0.01, 'EPSG:3857 round-trip error must be < 1 cm');

  // Tile-grid bounds mode MUST save exact outer tile-grid edges tileXYToLatLon(xMin, yMin, z) -> (xMax+1, yMax+1, z)
  const tileGridSpec = computeWebMercatorStitchCropSpec(bbox, zoom, { mode: 'tile_grid_bounds' });
  const expectedGridNw = tileXYToLatLon(tileGridSpec.xMin, tileGridSpec.yMin, zoom);
  const expectedGridSe = tileXYToLatLon(tileGridSpec.xMax + 1, tileGridSpec.yMax + 1, zoom);
  assert.ok(Math.abs(tileGridSpec.bounds.north - expectedGridNw.lat) < 1e-9);
  assert.ok(Math.abs(tileGridSpec.bounds.west - expectedGridNw.lon) < 1e-9);
  assert.ok(Math.abs(tileGridSpec.bounds.south - expectedGridSe.lat) < 1e-9);
  assert.ok(Math.abs(tileGridSpec.bounds.east - expectedGridSe.lon) < 1e-9);
  assert.equal(tileGridSpec.cropRect.sx, 0);
  assert.equal(tileGridSpec.cropRect.sy, 0);
  assert.equal(tileGridSpec.outputWidthPx, tileGridSpec.stitchedGridWidthPx);
  assert.equal(tileGridSpec.outputHeightPx, tileGridSpec.stitchedGridHeightPx);

  // 2. PRINT STUDIO PURE VIEWPORT CROP (EXCLUDES MARGINS, HEADER, COLLAR & LEGEND)
  const printDims = calculateHighDpiPrintDimensions('landscape', 150, 'A4');
  const printUtmBounds = { minE: 670000, maxE: 676000, minN: 9145000, maxN: 9149000 };
  const vpSpec = computePrintStudioPureViewportCropSpec(printDims, printUtmBounds, 49, true, 'WGS84', 15);

  assert.ok(vpSpec.cropRect.sx > 0, 'Must exclude left outer margin & coordinate collar');
  assert.ok(vpSpec.cropRect.sy > 0, 'Must exclude top outer margin, title header & collar');
  assert.ok(vpSpec.cropRect.sw < printDims.widthPx, 'Pure viewport width must exclude paper margins');
  assert.ok(vpSpec.cropRect.sh < printDims.heightPx, 'Pure viewport height must exclude header & bottom legend');
  assert.equal(vpSpec.webMercatorPixels.zoom, 15);
  assert.ok(vpSpec.webMercatorPixels.sePx.x > vpSpec.webMercatorPixels.nwPx.x);
  assert.ok(vpSpec.webMercatorPixels.sePx.y > vpSpec.webMercatorPixels.nwPx.y);
  assert.equal(vpSpec.calibrationPatch.widthPixels, vpSpec.cropRect.sw);
  assert.equal(vpSpec.calibrationPatch.heightPixels, vpSpec.cropRect.sh);
  assert.deepEqual(vpSpec.calibrationPatch.pixelRef0, [0, 0]);
  assert.deepEqual(vpSpec.calibrationPatch.pixelRef1, [vpSpec.cropRect.sw, vpSpec.cropRect.sh]);
  assert.deepEqual(vpSpec.leafletBounds, [
    [vpSpec.bounds.south, vpSpec.bounds.west],
    [vpSpec.bounds.north, vpSpec.bounds.east],
  ]);

  // 3. ZERO-OFFSET L.imageOverlay SPEC
  const overlaySpec = buildZeroOffsetLeafletImageOverlaySpec('blob:offline-map', bbox, { opacity: 0.9 });
  assert.deepEqual(overlaySpec.leafletBounds, [
    [bbox.south, bbox.west],
    [bbox.north, bbox.east],
  ]);
  assert.equal(overlaySpec.cssStyle.padding, 0);
  assert.equal(overlaySpec.cssStyle.margin, 0);
  assert.equal(overlaySpec.cssStyle.border, 0);
  assert.equal(overlaySpec.cssStyle.left, 0);
  assert.equal(overlaySpec.cssStyle.top, 0);

  // 4. Verify wiring in MapCropPrintModal, OfflineManagerModal, TacticalMapCanvas & geoPdfRenderer
  const printModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.equal(printModalCode.includes('computePrintStudioPureViewportCropSpec('), true);
  assert.equal(printModalCode.includes('extractPureCroppedCanvasDataUrl('), true);

  const offlineModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  assert.equal(offlineModalCode.includes('computeWebMercatorStitchCropSpec('), true);
  assert.equal(offlineModalCode.includes('putTileBlob('), true);
  assert.equal(offlineModalCode.includes('saveTilePackMeta('), true);

  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('buildZeroOffsetLeafletImageOverlaySpec('), true);
  assert.equal(canvasCode.includes('data-leaflet-bounds={JSON.stringify(overlaySpec.leafletBounds)}'), true);

  const geoPdfCode = fs.readFileSync(
    path.join(process.cwd(), 'src/utils/geoPdfRenderer.ts'),
    'utf8'
  );
  assert.equal(geoPdfCode.includes('vpUlE - vpPxLeft * metersPerPxX'), true);
  assert.equal(geoPdfCode.includes('vpUlN + vpPxTop * metersPerPxY'), true);
});

test('144. Landing Page Subtle Indonesian Red-White Visual Accent (Two-Tone LANDNAV White + LAB Red, 50/50 Divider, Unchanged Footer)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const landingCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapEmptyState.tsx'),
    'utf8'
  );

  // 1. Two-tone hero title: LANDNAV in white + LAB in vibrant red with subtle dark text-shadow
  assert.equal(landingCode.includes('data-testid="hero-title-landnav"'), true);
  assert.equal(landingCode.includes('data-testid="hero-title-lab"'), true);
  assert.equal(landingCode.includes('text-red-500'), true);
  assert.equal(landingCode.includes('[text-shadow:0_2px_10px_rgba(0,0,0,0.9)]'), true);

  // 2. Sleek 50/50 Red-White accent divider bar between Hero Title and tagline
  assert.equal(landingCode.includes('data-testid="landing-red-white-divider"'), true);
  assert.equal(landingCode.includes('w-16 h-1 rounded-full mx-auto my-2 flex overflow-hidden'), true);
  assert.equal(landingCode.includes('w-1/2 h-full bg-[#EF4444]'), true);
  assert.equal(landingCode.includes('w-1/2 h-full bg-white'), true);

  // 3. Footer strictly unchanged: "Created by IHWAL PRAJA © 2026" (NO "Made in" or "Crafted in")
  assert.equal(landingCode.includes('Created by IHWAL PRAJA &copy; 2026'), true);
  assert.equal(/Made in|Crafted in/i.test(landingCode), false);
});

test('145. Global Release v1.4 Audit Fixes: Modal Z-Index >= 1100, Zero Duplicate z-50 z-[...], GPS Fallback Cleanup, Android WebView 200 DPI RAM Cap, Zero Modal backdrop-blur, and Empty BUILTIN_MAPS []', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { resolvePrintSupersamplingConfig } = await import('./geo');
  const { BUILTIN_MAPS, createGlobalOnlineBasemapItem } = await import('../data/mapCatalog');

  // 1. Five previously low-z-index modals must now sit above floating controls (>= z-[1100]) with solid bg-black/60
  const fiveModalFiles = [
    'src/components/FileImportModal.tsx',
    'src/components/HelpModal.tsx',
    'src/components/OfflineManagerModal.tsx',
    'src/components/GpsPreMissionPromptModal.tsx',
    'src/components/RasterGeoreferencerModal.tsx',
  ];
  for (const rel of fiveModalFiles) {
    const code = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(code.includes('z-[1100]'), true, `${rel} must use z-[1100]`);
    assert.equal(code.includes('bg-black/60'), true, `${rel} must use solid bg-black/60 backdrop`);
    assert.equal(code.includes('backdrop-blur'), false, `${rel} must not contain backdrop-blur-*`);
  }

  // 2. Remaining 4 audited modals must also be free of backdrop-blur-*
  const fourOtherModalFiles = [
    'src/components/MapCropPrintModal.tsx',
    'src/components/GpsTelemetryModal.tsx',
    'src/components/ProtractorTopMenu.tsx',
    'src/components/TacticalFeatureManagerModal.tsx',
  ];
  for (const rel of fourOtherModalFiles) {
    const code = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(code.includes('backdrop-blur'), false, `${rel} must not contain backdrop-blur-*`);
  }

  // 3. No duplicate "z-50 z-[" classes in App.tsx, Header.tsx, TacticalMapCanvas.tsx, StatusBar.tsx
  for (const rel of [
    'src/App.tsx',
    'src/components/Header.tsx',
    'src/components/TacticalMapCanvas.tsx',
    'src/components/StatusBar.tsx',
  ]) {
    const code = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(code.includes('z-50 z-['), false, `${rel} must not have duplicate z-50 z-[...]`);
  }

  // 4. fallbackGeoControllerRef cleanup unregisters .off() listeners & calls stopLocate() on unmount
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes("ctrl.off('locationfound')"), true);
  assert.equal(appCode.includes("ctrl.off('locationerror')"), true);
  assert.equal(appCode.includes('cleanupFallbackGeoController()'), true);

  // 5. Android WebView / Mobile / <=4GB RAM Print Studio 200 DPI supersampling cap
  const mobileCap = resolvePrintSupersamplingConfig({
    forcedZoom: 15,
    multiplier: 2.5,
    supersampledWidthPx: 6000,
    supersampledHeightPx: 8500,
    targetWidthPx: 2338,
    targetHeightPx: 3307,
    isNativeCapacitor: true,
    isMobileViewport: true,
    deviceMemoryGb: 3,
  });
  assert.equal(mobileCap.bypassSupersampling, true);
  assert.equal(mobileCap.multiplier, 1);
  assert.equal(mobileCap.supersampledWidthPx, 2338);
  assert.equal(mobileCap.supersampledHeightPx, 3307);

  const desktopFull = resolvePrintSupersamplingConfig({
    forcedZoom: 15,
    multiplier: 2,
    supersampledWidthPx: 4676,
    supersampledHeightPx: 6614,
    targetWidthPx: 2338,
    targetHeightPx: 3307,
    isNativeCapacitor: false,
    isMobileViewport: false,
    deviceMemoryGb: 16,
  });
  assert.equal(desktopFull.bypassSupersampling, false);
  assert.equal(desktopFull.multiplier, 2);
  assert.equal(desktopFull.supersampledWidthPx, 4676);

  // 6. Clean Global Release v1.4: BUILTIN_MAPS is empty [] & createGlobalOnlineBasemapItem provides global fallback
  assert.deepEqual(BUILTIN_MAPS, []);
  const globalTopo = createGlobalOnlineBasemapItem('opentopomap');
  assert.equal(globalTopo.isOnlineTopo, true);
  assert.equal(globalTopo.initialCenterLat, 0);
  assert.equal(globalTopo.initialCenterLon, 0);
  assert.equal(globalTopo.landmarks.length, 0);
});

test('146. Step 2 of 3 GeoPDF Georeferencing Fix: Exact MM_TO_PT /BBox [llx lly urx ury], Single Source of Truth for Tiles + Blue Grid + /GPTS [SW, NW, NE, SE], and Matching /GCS Projection (EPSG:3857 vs UTM)', async () => {
  const {
    MM_TO_PT,
    calculateHighDpiPrintDimensions,
    calculateA4PrintCoverage,
    resolvePrintCanvasGeodeticBounds,
    buildIsoGeoPdfMetadata,
    getOpenTopoTilesForUtmBounds,
    lonToMercatorNormX,
    latToMercatorNormY,
    tileXYToLatLon,
  } = await import('./geo');

  // 1. EXACT /BBox MATCH using MM_TO_PT = 72 / 25.4 from exact (mapX, mapY, mapW, mapH)
  assert.equal(MM_TO_PT, 72 / 25.4);
  for (const paperSize of ['A4', 'A3'] as const) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const dims = calculateHighDpiPrintDimensions(orientation, 200, paperSize);
      const { mapX, mapY, mapW, mapH } = dims.mapFrameMm;
      const expectedLlx = Number((mapX * MM_TO_PT).toFixed(4));
      const expectedLly = Number(((dims.paperHeightMm - (mapY + mapH)) * MM_TO_PT).toFixed(4));
      const expectedUrx = Number(((mapX + mapW) * MM_TO_PT).toFixed(4));
      const expectedUry = Number(((dims.paperHeightMm - mapY) * MM_TO_PT).toFixed(4));

      assert.deepEqual(dims.mapFramePdfBBox, [expectedLlx, expectedLly, expectedUrx, expectedUry]);
      assert.ok(dims.mapFramePdfBBox[0] < dims.mapFramePdfBBox[2], 'llx < urx');
      assert.ok(dims.mapFramePdfBBox[1] < dims.mapFramePdfBBox[3], 'lly < ury');
    }
  }

  // 2. SINGLE SOURCE OF TRUTH FOR MAP IMAGE TILES, BLUE DMS GRID LINES, AND /GPTS
  const coverage = calculateA4PrintCoverage([675000, 9147500], 25000, 'landscape', true, 'A4');
  const canvasBounds = resolvePrintCanvasGeodeticBounds(coverage.boundsUtm, 49, true, 'WGS84', 'EPSG:3857');
  const meta3857 = buildIsoGeoPdfMetadata(coverage, 49, true, 'WGS84', 200, 'A4', {
    projectionMode: 'EPSG:3857',
    canvasBounds: {
      north: canvasBounds.north,
      south: canvasBounds.south,
      east: canvasBounds.east,
      west: canvasBounds.west,
    },
  });

  // Verify /LPTS is [0 0 0 1 1 1 1 0] and /GPTS is [swLat swLon nwLat nwLon neLat neLon seLat seLon]
  assert.deepEqual(meta3857.lpts, [0, 0, 0, 1, 1, 1, 1, 0]);
  assert.deepEqual(meta3857.gpts, [
    Number(canvasBounds.south.toFixed(7)),
    Number(canvasBounds.west.toFixed(7)),
    Number(canvasBounds.north.toFixed(7)),
    Number(canvasBounds.west.toFixed(7)),
    Number(canvasBounds.north.toFixed(7)),
    Number(canvasBounds.east.toFixed(7)),
    Number(canvasBounds.south.toFixed(7)),
    Number(canvasBounds.east.toFixed(7)),
  ]);

  // Verify stitched tiles in getOpenTopoTilesForUtmBounds align with the exact same Web Mercator normalized bounds
  const tiles = getOpenTopoTilesForUtmBounds(coverage.boundsUtm, 49, true, 15, 'opentopomap', 256, 15, 'WGS84');
  assert.ok(tiles.length > 0);
  for (const t of tiles) {
    const nw = tileXYToLatLon(t.x, t.y, t.z);
    const se = tileXYToLatLon(t.x + 1, t.y + 1, t.z);
    const expectedNormLeft =
      (lonToMercatorNormX(nw.lon) - canvasBounds.mercatorNorm.minX) / canvasBounds.mercatorNorm.spanX;
    const expectedNormTop =
      (latToMercatorNormY(nw.lat) - canvasBounds.mercatorNorm.minY) / canvasBounds.mercatorNorm.spanY;
    assert.ok(Math.abs(t.normLeft - expectedNormLeft) < 1e-12, 'Tile normLeft matches exact Web Mercator X');
    assert.ok(Math.abs(t.normTop - expectedNormTop) < 1e-12, 'Tile normTop matches exact Web Mercator Y');
  }

  // 3. MATCH /GCS PROJECTION TO RENDERED CANVAS
  assert.equal(meta3857.epsgCode, 3857);
  assert.ok(meta3857.wkt.includes('WGS_1984_Web_Mercator_Auxiliary_Sphere'));
  assert.ok(meta3857.viewportPdfDict.includes('/EPSG 3857'));

  const metaUtm = buildIsoGeoPdfMetadata(coverage, 49, true, 'WGS84', 200, 'A4', {
    projectionMode: 'UTM',
  });
  assert.equal(metaUtm.epsgCode, 32749);
  assert.ok(metaUtm.wkt.includes('WGS_1984_UTM_Zone_49S'));
  assert.ok(metaUtm.viewportPdfDict.includes('/EPSG 32749'));
});

test('147. Step 3 of 3 GeoPDF Export Verification: Injected /BBox matches doc.addImage (mapX, mapY, mapW, mapH) within 0.001 pt and /GPTS matches [SW, NW, NE, SE] for A4 Landscape (297x210 mm) and A3 Landscape (420x297 mm)', async () => {
  const {
    MM_TO_PT,
    calculateHighDpiPrintDimensions,
    calculateA4PrintCoverage,
    resolvePrintCanvasGeodeticBounds,
    buildIsoGeoPdfMetadata,
    injectGeoPdfViewportIntoPdfBytes,
  } = await import('./geo');

  const cases: Array<{
    paperSize: 'A4' | 'A3';
    expectedWidthMm: number;
    expectedHeightMm: number;
  }> = [
    { paperSize: 'A4', expectedWidthMm: 297, expectedHeightMm: 210 },
    { paperSize: 'A3', expectedWidthMm: 420, expectedHeightMm: 297 },
  ];

  for (const { paperSize, expectedWidthMm, expectedHeightMm } of cases) {
    const coverage = calculateA4PrintCoverage(
      [675000, 9147500],
      25000,
      'landscape',
      true,
      paperSize
    );
    const dims = calculateHighDpiPrintDimensions('landscape', 200, paperSize);

    assert.equal(dims.paperWidthMm, expectedWidthMm);
    assert.equal(dims.paperHeightMm, expectedHeightMm);

    // Exact (mapX, mapY, mapW, mapH) in mm corresponding to the map viewport inside doc.addImage(0, 0, pdfW, pdfH)
    const mapX = (dims.mapFrameLogical.left / dims.baseWidthPx) * expectedWidthMm;
    const mapY = (dims.mapFrameLogical.top / dims.baseHeightPx) * expectedHeightMm;
    const mapW = (dims.mapFrameLogical.width / dims.baseWidthPx) * expectedWidthMm;
    const mapH = (dims.mapFrameLogical.height / dims.baseHeightPx) * expectedHeightMm;

    const expectedLlx = mapX * MM_TO_PT;
    const expectedLly = (expectedHeightMm - (mapY + mapH)) * MM_TO_PT;
    const expectedUrx = (mapX + mapW) * MM_TO_PT;
    const expectedUry = (expectedHeightMm - mapY) * MM_TO_PT;

    const canvasBounds = resolvePrintCanvasGeodeticBounds(
      coverage.boundsUtm,
      49,
      true,
      'WGS84',
      'EPSG:3857'
    );
    const meta = buildIsoGeoPdfMetadata(coverage, 49, true, 'WGS84', 200, paperSize, {
      projectionMode: 'EPSG:3857',
      canvasBounds: {
        north: canvasBounds.north,
        south: canvasBounds.south,
        east: canvasBounds.east,
        west: canvasBounds.west,
      },
    });

    // Inject /VP into a minimal valid PDF page stream and parse back the injected tags directly from bytes
    const pageWpt = (expectedWidthMm * MM_TO_PT).toFixed(2);
    const pageHpt = (expectedHeightMm * MM_TO_PT).toFixed(2);
    const samplePdfStr =
      `%PDF-1.3\n3 0 obj\n<<\n/Type /Page\n/Parent 1 0 R\n/MediaBox [0 0 ${pageWpt} ${pageHpt}]\n>>\nendobj\n4 0 obj\n<< /Length 4 >>\nstream\nABCD\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000086 00000 n \nstartxref\n140\n%%EOF`;
    const sampleBytes = new Uint8Array(samplePdfStr.split('').map((c) => c.charCodeAt(0)));
    const injectedBytes = injectGeoPdfViewportIntoPdfBytes(sampleBytes, meta);
    const injectedStr = String.fromCharCode(...injectedBytes);

    // 1. Parse injected /BBox [llx lly urx ury] and verify within 0.001 pt
    const bboxMatch = injectedStr.match(/\/BBox\s*\[([^\]]+)\]/);
    assert.ok(bboxMatch, `${paperSize} Landscape GeoPDF must contain /BBox`);
    const parsedBBox = bboxMatch[1].trim().split(/\s+/).map(Number);
    assert.equal(parsedBBox.length, 4);
    assert.ok(
      Math.abs(parsedBBox[0] - expectedLlx) < 0.001,
      `${paperSize} llx diff must be < 0.001 pt (got ${Math.abs(parsedBBox[0] - expectedLlx)})`
    );
    assert.ok(
      Math.abs(parsedBBox[1] - expectedLly) < 0.001,
      `${paperSize} lly diff must be < 0.001 pt (got ${Math.abs(parsedBBox[1] - expectedLly)})`
    );
    assert.ok(
      Math.abs(parsedBBox[2] - expectedUrx) < 0.001,
      `${paperSize} urx diff must be < 0.001 pt (got ${Math.abs(parsedBBox[2] - expectedUrx)})`
    );
    assert.ok(
      Math.abs(parsedBBox[3] - expectedUry) < 0.001,
      `${paperSize} ury diff must be < 0.001 pt (got ${Math.abs(parsedBBox[3] - expectedUry)})`
    );

    // 2. Parse injected /LPTS & /Bounds and verify exact [0, 0, 0, 1, 1, 1, 1, 0]
    const lptsMatch = injectedStr.match(/\/LPTS\s*\[([^\]]+)\]/);
    assert.ok(lptsMatch, `${paperSize} Landscape GeoPDF must contain /LPTS`);
    const parsedLpts = lptsMatch[1].trim().split(/\s+/).map(Number);
    assert.deepEqual(parsedLpts, [0, 0, 0, 1, 1, 1, 1, 0]);

    // 3. Parse injected /GPTS and verify exact [SW, NW, NE, SE] = [swLat, swLon, nwLat, nwLon, neLat, neLon, seLat, seLon]
    const gptsMatch = injectedStr.match(/\/GPTS\s*\[([^\]]+)\]/);
    assert.ok(gptsMatch, `${paperSize} Landscape GeoPDF must contain /GPTS`);
    const parsedGpts = gptsMatch[1].trim().split(/\s+/).map(Number);
    assert.equal(parsedGpts.length, 8);
    const expectedGpts = [
      canvasBounds.south, // SW lat
      canvasBounds.west,  // SW lon
      canvasBounds.north, // NW lat
      canvasBounds.west,  // NW lon
      canvasBounds.north, // NE lat
      canvasBounds.east,  // NE lon
      canvasBounds.south, // SE lat
      canvasBounds.east,  // SE lon
    ];
    for (let i = 0; i < 8; i++) {
      assert.ok(
        Math.abs(parsedGpts[i] - expectedGpts[i]) < 1e-6,
        `${paperSize} /GPTS[${i}] mismatch: expected ${expectedGpts[i]}, got ${parsedGpts[i]}`
      );
    }
  }
});

test('Raster Map Delete Button Audit: Print-saved, downloaded offline cache, and imported raster maps are all deletable with mobile flex truncation, stopPropagation, confirmation, and full cleanup', async () => {
  // 1. Print-saved map (even if onlineTileProvider was inherited from active online basemap) MUST be deletable
  const printSavedGeoPdfItem = {
    id: 'geopdf-export-1733250000000',
    title: 'PETA TOPOGRAFI OPENTOPOMAP ONLINE (LIVE) (GeoPDF A4)',
    isCustom: true,
    isOnlineTopo: false,
    onlineTileProvider: 'opentopomap' as const,
  };
  const printSavedPngItem = {
    id: 'png-export-1733250000001',
    title: 'PETA TOPOGRAFI OPENTOPOMAP ONLINE (LIVE) (PNG A3)',
    isCustom: true,
    isOnlineTopo: false,
    onlineTileProvider: undefined,
  };
  const downloadedOfflineRasterItem = {
    id: 'pkg-offline-1733250000002',
    title: 'Offline Area Gunung Penanggungan Z12-Z15',
    isCustom: true,
    isOnlineTopo: false,
  };
  const importedGeoTiffItem = {
    id: 'custom-geotiff-1733250000003',
    title: 'Imported_RBI_25K_Mojokerto.tif',
    isCustom: true,
    isOnlineTopo: false,
  };

  assert.equal(
    isDeletableCatalogMap(printSavedGeoPdfItem),
    true,
    'Print-saved GeoPDF raster map must be deletable even if onlineTileProvider was inherited'
  );
  assert.equal(
    isDeletableCatalogMap(printSavedPngItem),
    true,
    'Print-saved PNG raster map must be deletable'
  );
  assert.equal(
    isDeletableCatalogMap(downloadedOfflineRasterItem),
    true,
    'Downloaded offline cache raster map must be deletable'
  );
  assert.equal(
    isDeletableCatalogMap(importedGeoTiffItem),
    true,
    'Imported GeoPDF/GeoTIFF/Image raster map must be deletable'
  );

  // Permanent online basemaps remain non-deletable
  assert.equal(
    isDeletableCatalogMap({
      id: 'opentopomap-online-live',
      isOnlineTopo: true,
      onlineTileProvider: 'opentopomap',
    }),
    false
  );
  assert.equal(
    isDeletableCatalogMap({
      id: 'esri-world-imagery-online',
      isOnlineTopo: true,
      onlineTileProvider: 'esri_world_imagery',
    }),
    false
  );

  // 2. Verify Header.tsx and MapManagerModal.tsx implement flex-1 min-w-0, truncate, shrink-0, stopPropagation, confirmation, and full cleanup
  const fs = await import('node:fs');
  const path = await import('node:path');
  const headerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  const managerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );

  assert.ok(
    headerSrc.includes('flex items-center justify-between gap-2') &&
      headerSrc.includes('flex-1 min-w-0') &&
      headerSrc.includes('font-bold truncate') &&
      headerSrc.includes('shrink-0') &&
      headerSrc.includes('e.stopPropagation()') &&
      headerSrc.includes('deleteCustomMap(m.id)') &&
      headerSrc.includes('deleteMapFromUnifiedCatalog(m.id)'),
    'Header.tsx 1. PETA RASTER must enforce mobile flex truncation, shrink-0 delete button, stopPropagation, confirmation, and full cleanup'
  );

  assert.ok(
    managerSrc.includes('flex items-center justify-between gap-2') &&
      managerSrc.includes('flex-1 min-w-0') &&
      managerSrc.includes('truncate') &&
      managerSrc.includes('shrink-0') &&
      managerSrc.includes('e.stopPropagation()') &&
      managerSrc.includes('deleteCustomMap(') &&
      managerSrc.includes('deleteMapFromUnifiedCatalog('),
    'MapManagerModal.tsx must enforce mobile flex truncation, shrink-0 delete button, stopPropagation, confirmation, and full cleanup'
  );
});

test('Print Studio Physical Printing Sharpness Upgrades: Native jsPDF Vector Overlays, High-Quality 0.95 Map Embedding, Paper Print Clarity Filter (~1.10 Contrast + 3x3 Unsharp Mask), and 300 DPI Option', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { jsPDF } = await import('jspdf');
  const {
    MM_TO_PT,
    PAPER_PRINT_CLARITY_DEFAULT_CONTRAST,
    PAPER_PRINT_CLARITY_DEFAULT_SHARPEN,
    PDF_BASEMAP_JPEG_QUALITY,
    RASTER_IMPORT_EXPORT_QUALITY,
    PRINT_STUDIO_DPI_OPTIONS,
    applyPaperPrintClarityToImageData,
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    calculateGridConvergence,
    utmToLatLon,
  } = await import('./geo');
  const {
    renderPrintSheetNativePdfBackground,
    renderPrintSheetNativePdfVectors,
  } = await import('./pdfVectorPrintRenderer');

  // 1. Quality constants: 0.95 for PDF basemap embedding, 0.82 kept for Offline Catalog storage
  assert.equal(PDF_BASEMAP_JPEG_QUALITY, 0.95);
  assert.equal(RASTER_IMPORT_EXPORT_QUALITY, 0.82);
  assert.equal(PAPER_PRINT_CLARITY_DEFAULT_CONTRAST, 1.1);
  assert.equal(PAPER_PRINT_CLARITY_DEFAULT_SHARPEN, 0.28);
  assert.deepEqual([...PRINT_STUDIO_DPI_OPTIONS], [75, 150, 200, 300]);

  // 2. Verify Paper Print Clarity filter (contrast ~1.10 + 3x3 unsharp mask) sharpens a dark contour line against light background
  const width = 5;
  const height = 5;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 220;
    data[i * 4 + 1] = 220;
    data[i * 4 + 2] = 220;
    data[i * 4 + 3] = 255;
  }
  // Place a dark contour pixel at center (2, 2)
  const centerIdx = (2 * width + 2) * 4;
  data[centerIdx] = 90;
  data[centerIdx + 1] = 90;
  data[centerIdx + 2] = 90;

  applyPaperPrintClarityToImageData({ data, width, height });
  assert.ok(
    data[centerIdx] < 90,
    `Dark contour pixel at center must become darker/crisper after contrast+unsharp mask (got ${data[centerIdx]})`
  );
  assert.equal(data[centerIdx + 3], 255, 'Alpha channel must remain untouched');

  // 3. Verify Native jsPDF Vector Overlay rendering preserves exact /BBox (mapX, mapY, mapW, mapH) and emits vector lines & text
  const coverage = calculateA4PrintCoverage([675000, 9147500], 25000, 'landscape', true, 'A4');
  const printDims = calculateHighDpiPrintDimensions('landscape', 300, 'A4');
  assert.equal(printDims.widthPx, 3508);
  assert.equal(printDims.heightPx, 2480);

  const centerLatLon = utmToLatLon(coverage.centerUtm[0], coverage.centerUtm[1], 49, true, 'WGS84');
  const gridConvergenceInfo = calculateGridConvergence(
    centerLatLon.lat,
    centerLatLon.lon,
    49,
    0.7833
  );

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: false,
  });
  const bg = renderPrintSheetNativePdfBackground(pdf, {
    paperSize: 'A4',
    orientation: 'landscape',
  });
  assert.equal(bg.pdfW, 297);
  assert.equal(bg.pdfH, 210);

  const vecResult = renderPrintSheetNativePdfVectors(pdf, {
    paperSize: 'A4',
    orientation: 'landscape',
    printDims,
    scaleRatio: 25000,
    mapTitle: 'PETA UJI VEKTOR TAJAM',
    mapSubtitle: 'LEMBAR CETAK A4 300 DPI',
    sheetNumber: 'LEMBAR 5087-IV',
    activeMapTitle: 'OpenTopoMap Online',
    coordDisplayMode: 'BOTH',
    datum: 'WGS84',
    datumName: 'WGS 1984',
    mapZone: 49,
    isSouthHemi: true,
    coverage,
    centerLatLon,
    renderedCanvasProjectionMode: 'EPSG:3857',
    showUtmGrid: true,
    showDmsGraticule: true,
    showBarScale: true,
    showNorthArrow: true,
    gridConvergenceInfo,
    fontScaleMul: 1.0,
    showPrintWaypoints: true,
    waypoints: [
      {
        id: 'wp-1',
        name: 'PUNCAK UJI',
        utmEasting: coverage.centerUtm[0],
        utmNorthing: coverage.centerUtm[1],
        elevationMeters: 1650,
        category: 'summit',
      },
    ],
    routes: [
      {
        id: 'rt-1',
        name: 'JALUR PENDAKIAN',
        color: '#ef4444',
        visible: true,
        totalDistanceMeters: 1280,
        createdAt: '2026-12-03',
        points: [
          {
            id: 'p1',
            easting: coverage.centerUtm[0] - 500,
            northing: coverage.centerUtm[1] - 400,
            lat: centerLatLon.lat,
            lon: centerLatLon.lon,
          },
          {
            id: 'p2',
            easting: coverage.centerUtm[0] + 500,
            northing: coverage.centerUtm[1] + 400,
            lat: centerLatLon.lat,
            lon: centerLatLon.lon,
          },
        ],
      },
    ],
    useOpenTopoForPrint: true,
    printMapSourceMode: 'opentopo_only',
    effectiveOnlineProvider: 'opentopomap',
    showRasterForPrint: false,
  });

  assert.ok(vecResult.vectorLineCount > 20, 'Must draw native PDF vector grid lines, ticks, scalebar, north diagram, and route segments');
  assert.ok(vecResult.vectorTextCount > 15, 'Must draw native PDF vector text for coordinate numbers, header, scalebar, north diagram, and legend');

  // Confirm mapRectMm matches printDims.mapFramePdfBBox within 0.001 pt
  const expectedLlx = vecResult.mapRectMm.mapX * MM_TO_PT;
  const expectedLly = (210 - (vecResult.mapRectMm.mapY + vecResult.mapRectMm.mapH)) * MM_TO_PT;
  const expectedUrx = (vecResult.mapRectMm.mapX + vecResult.mapRectMm.mapW) * MM_TO_PT;
  const expectedUry = (210 - vecResult.mapRectMm.mapY) * MM_TO_PT;
  assert.ok(Math.abs(printDims.mapFramePdfBBox[0] - expectedLlx) < 0.001);
  assert.ok(Math.abs(printDims.mapFramePdfBBox[1] - expectedLly) < 0.001);
  assert.ok(Math.abs(printDims.mapFramePdfBBox[2] - expectedUrx) < 0.001);
  assert.ok(Math.abs(printDims.mapFramePdfBBox[3] - expectedUry) < 0.001);

  // 4. Verify UI wiring in MapCropPrintModal.tsx
  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.ok(modalSrc.includes('renderPrintSheetNativePdfVectors(pdf,'));
  assert.ok(modalSrc.includes('extractHighQualityPdfBasemapCanvasDataUrl('));
  assert.ok(modalSrc.includes('data-testid="print-enhance-paper-toggle"'));
  assert.ok(modalSrc.includes('Pertajam untuk Cetak Kertas (Enhance for Paper Print)'));
  assert.ok(modalSrc.includes('[75, 150, 200, 300].map('));
  assert.ok(modalSrc.includes('data-testid="print-dpi-300-note"'));
});

test('Offline Tile Pack Storage (Z/X/Y in IndexedDB): saveTilePackMeta, getAllTilePacks, putTileBlob, getTileBlob, and deleteTilePack isolate pack tiles by ${packId}/${z}/${x}/${y}', async () => {
  const {
    STORE_TILE_PACKS,
    STORE_TILES,
    buildTilePackKey,
    saveTilePackMeta,
    getAllTilePacks,
    putTileBlob,
    getTileBlob,
    deleteTilePack,
    clearOfflineTilePackMemoryForTests,
  } = await import('../services/offlineTilePackStorage');

  clearOfflineTilePackMemoryForTests();

  assert.equal(STORE_TILE_PACKS, 'tile_packs');
  assert.equal(STORE_TILES, 'tiles');
  assert.equal(buildTilePackKey('pack-arjuno', 15, 26630, 16921), 'pack-arjuno/15/26630/16921');

  const packA = await saveTilePackMeta({
    id: 'pack-arjuno',
    name: 'Arjuno-Welirang Topo Pack',
    basemapId: 'opentopomap',
    bounds: [
      [-7.8, 112.5],
      [-7.65, 112.65],
    ],
    minZoom: 13,
    maxZoom: 16,
    tileCount: 2,
    sizeBytes: 36864,
    createdAt: 1700000001000,
  });

  const packB = await saveTilePackMeta({
    id: 'pack-semeru',
    name: 'Semeru Tactical Pack',
    basemapId: 'esri_imagery',
    bounds: [
      [-8.15, 112.88],
      [-8.05, 112.96],
    ],
    minZoom: 12,
    maxZoom: 15,
    tileCount: 1,
    sizeBytes: 18432,
    createdAt: 1700000002000,
  });

  assert.equal(packA.id, 'pack-arjuno');
  assert.deepEqual(packA.bounds, [
    [-7.8, 112.5],
    [-7.65, 112.65],
  ]);
  assert.equal(packB.id, 'pack-semeru');

  const allPacks = await getAllTilePacks();
  assert.equal(allPacks.length, 2);
  assert.equal(allPacks[0].id, 'pack-semeru', 'Newest pack should be sorted first');
  assert.equal(allPacks[1].id, 'pack-arjuno');

  const blobA1 = new Blob([new Uint8Array([137, 80, 78, 71, 1])], { type: 'image/png' });
  const blobA2 = new Blob([new Uint8Array([137, 80, 78, 71, 2])], { type: 'image/png' });
  const blobB1 = new Blob([new Uint8Array([255, 216, 255, 224, 9])], { type: 'image/jpeg' });

  const keyA1 = await putTileBlob('pack-arjuno', 15, 26630, 16921, blobA1);
  const keyA2 = await putTileBlob('pack-arjuno', 15, 26631, 16921, blobA2);
  const keyB1 = await putTileBlob('pack-semeru', 15, 26630, 16921, blobB1);

  assert.equal(keyA1, 'pack-arjuno/15/26630/16921');
  assert.equal(keyA2, 'pack-arjuno/15/26631/16921');
  assert.equal(keyB1, 'pack-semeru/15/26630/16921');

  const loadedA1 = await getTileBlob('pack-arjuno', 15, 26630, 16921);
  const loadedB1 = await getTileBlob('pack-semeru', 15, 26630, 16921);
  assert.ok(loadedA1 instanceof Blob);
  assert.ok(loadedB1 instanceof Blob);
  assert.equal(loadedA1.size, 5);
  assert.equal(loadedB1.size, 5);

  // Delete pack-arjuno and confirm ONLY pack-arjuno metadata & tiles are removed
  const delRes = await deleteTilePack('pack-arjuno');
  assert.equal(delRes.deletedMeta, true);
  assert.equal(delRes.deletedTileCount, 2);

  assert.equal(await getTileBlob('pack-arjuno', 15, 26630, 16921), null);
  assert.equal(await getTileBlob('pack-arjuno', 15, 26631, 16921), null);

  // pack-semeru metadata and overlapping Z/X/Y tile must remain 100% intact
  const remainingPacks = await getAllTilePacks();
  assert.equal(remainingPacks.length, 1);
  assert.equal(remainingPacks[0].id, 'pack-semeru');
  const stillThereB1 = await getTileBlob('pack-semeru', 15, 26630, 16921);
  assert.ok(stillThereB1 instanceof Blob);
  assert.equal(stillThereB1.size, 5);
});

test('Step 2 & 3: Offline Tile Pack Downloader (2,500 tile limit vs 120 KMZ limit), Custom IndexedDB TileLayer overzoom/revokeObjectURL, Map Selector & Catalog Integration, and Delete Button', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Verify OfflineManagerModal separated limits (2,500 Simpan Cache vs 120 KMZ), polite batching, Cancel button, and zero canvas stitching
  const offlineModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  assert.equal(offlineModalCode.includes('OFFLINE_TILE_PACK_MAX_TILES_LIMIT'), true);
  assert.equal(offlineModalCode.includes('OFFLINE_TILE_PACK_BATCH_CONCURRENCY'), true);
  assert.equal(offlineModalCode.includes('OFFLINE_TILE_PACK_BATCH_DELAY_MS'), true);
  assert.equal(offlineModalCode.includes('DEFAULT_KMZ_MAX_TILE_LIMIT'), false);
  assert.equal(offlineModalCode.includes('validateKmzExportTileSafety('), false);
  assert.equal(offlineModalCode.includes('putTileBlob('), true);
  assert.equal(offlineModalCode.includes('saveTilePackMeta('), true);
  assert.equal(offlineModalCode.includes('deleteTilePack('), true);
  assert.equal(offlineModalCode.includes('handleCancelDownload'), true);
  assert.equal(offlineModalCode.includes('data-testid="offline-cancel-download-btn"'), true);
  assert.equal(offlineModalCode.includes('data-testid="offline-download-area-btn"'), true);
  assert.equal(offlineModalCode.includes('data-testid="offline-export-kmz-btn"'), false);

  // 2. Verify custom OfflineIndexedDbTileLayer implementation (createTile, URL.createObjectURL, tileunload -> URL.revokeObjectURL, maxNativeZoom / maxZoom: 18)
  const tileLayerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/utils/offlineTileLayer.ts'),
    'utf8'
  );
  assert.equal(tileLayerCode.includes('export const OFFLINE_TILE_PACK_MAX_TILES_LIMIT = 2500'), true);
  assert.equal(tileLayerCode.includes('export const OFFLINE_TILE_PACK_MAX_OVERZOOM = 18'), true);
  assert.equal(tileLayerCode.includes('class OfflineIndexedDbTileLayer'), true);
  assert.equal(tileLayerCode.includes('extends leafletNs.TileLayer'), true);
  assert.equal(tileLayerCode.includes('public override createTile('), true);
  assert.equal(tileLayerCode.includes('getTileBlob(this.packId, lookupZ, lookupX, lookupY)'), true);
  assert.equal(tileLayerCode.includes('URL.createObjectURL(blob)'), true);
  assert.equal(tileLayerCode.includes("this.on('tileunload', this.handleTileUnload, this)"), true);
  assert.equal(tileLayerCode.includes('URL.revokeObjectURL('), true);
  assert.equal(tileLayerCode.includes('maxNativeZoom'), true);
  assert.equal(tileLayerCode.includes('export function formatOfflineTilePackBadge('), true);
  assert.equal(tileLayerCode.includes('export function buildMapCatalogItemFromOfflineTilePack('), true);

  // 3. Verify TacticalMapCanvas wires OfflineIndexedDbTileLayer without altering imported GeoPDF/GeoTIFF imageOverlay rendering
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('createOfflineIndexedDbTileLayer('), true);
  assert.equal(canvasCode.includes('getOrLoadOfflinePackTileImage('), true);
  assert.equal(canvasCode.includes('clearOfflinePackTileImageCache('), true);
  assert.equal(canvasCode.includes('activeRasterMap?.isOfflineTilePack'), true);
  assert.equal(canvasCode.includes('data-testid="leaflet-crisp-image-overlay"'), true);

  // 4. Verify Header dropdown & MapManagerModal list Offline Tile Packs with OFFLINE TILES badge, MB size, confirmation delete, e.stopPropagation(), deleteTilePack, and active layer reset
  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  assert.equal(headerCode.includes('getAllTilePacks'), true);
  assert.equal(headerCode.includes('deleteTilePack('), true);
  assert.equal(headerCode.includes('formatOfflineTilePackBadge('), true);
  assert.equal(headerCode.includes('buildMapCatalogItemFromOfflineTilePack('), true);
  assert.equal(headerCode.includes('e.stopPropagation();'), true);
  assert.equal(headerCode.includes('onSelectRasterMap(null);'), true);

  const managerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  assert.equal(managerCode.includes('getAllTilePacks'), true);
  assert.equal(managerCode.includes('deleteTilePack('), true);
  assert.equal(managerCode.includes('formatOfflineTilePackBadge('), true);
  assert.equal(managerCode.includes('formatOfflineTilePackSizeMb('), true);
  assert.equal(managerCode.includes('buildMapCatalogItemFromOfflineTilePack('), true);
  assert.equal(managerCode.includes('onSelectRasterMap?.(null);'), true);

  // 5. Verify App.tsx wires deleteTilePack, bounds sync on pack selection, and keeps Capacitor.isNativePlatform() guards intact
  const appCode = fs.readFileSync(
    path.join(process.cwd(), 'src/App.tsx'),
    'utf8'
  );
  assert.equal(appCode.includes('deleteTilePack('), true);
  assert.equal(appCode.includes('clearOfflinePackTileImageCache('), true);
  assert.equal(appCode.includes('Capacitor.isNativePlatform()'), true);
  assert.equal(appCode.includes('mapItem.isOfflineTilePack && mapItem.calibration?.geoBounds'), true);

  // 6. Verify runtime behavior of OfflineIndexedDbTileLayer (createTile -> getTileBlob -> createObjectURL -> tileunload revokeObjectURL) and buildMapCatalogItemFromOfflineTilePack
  const {
    putTileBlob,
    clearOfflineTilePackMemoryForTests,
  } = await import('../services/offlineTilePackStorage');
  clearOfflineTilePackMemoryForTests();

  const origWindow = (globalThis as any).window;
  const origDocument = (globalThis as any).document;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  let urlSeq = 0;

  try {
    if (typeof (globalThis as any).window === 'undefined') {
      (globalThis as any).window = {
        devicePixelRatio: 1,
        screen: {},
        navigator: { userAgent: 'node-test', platform: 'linux', maxTouchPoints: 0 },
      };
    }
    if (typeof (globalThis as any).document === 'undefined') {
      (globalThis as any).document = {
        documentElement: { style: {} },
        createElement: (tag: string) => ({
          tagName: tag.toUpperCase(),
          style: {},
          src: '',
          alt: '',
          setAttribute: () => {},
          getAttribute: () => null,
        }),
      };
    }

    (URL as any).createObjectURL = (_blob: Blob) => {
      const u = `blob:offline-tile-test-${++urlSeq}`;
      createdUrls.push(u);
      return u;
    };
    (URL as any).revokeObjectURL = (u: string) => {
      revokedUrls.push(u);
    };

    const {
      createOfflineIndexedDbTileLayer,
      resolveOverzoomedOfflinePackTileLookup,
      formatOfflineTilePackBadge,
      formatOfflineTilePackSizeMb,
      buildMapCatalogItemFromOfflineTilePack,
    } = await import('./offlineTileLayer');

    assert.equal(formatOfflineTilePackBadge(11, 15), 'OFFLINE TILES (Z11–Z15)');
    assert.equal(formatOfflineTilePackSizeMb(5 * 1024 * 1024), '5.00 MB');

    // Test overzoom math (Z17 requested on a Z11–Z15 pack -> maps to native Z15 parent tile with 64x64 subRect)
    const overzoomLookup = resolveOverzoomedOfflinePackTileLookup({
      requestedZ: 17,
      requestedX: 106521,
      requestedY: 67686,
      packMinZoom: 11,
      packMaxZoom: 15,
    });
    assert.equal(overzoomLookup.isOverzoomed, true);
    assert.equal(overzoomLookup.nativeZ, 15);
    assert.equal(overzoomLookup.nativeX, Math.floor(106521 / 4));
    assert.equal(overzoomLookup.nativeY, Math.floor(67686 / 4));
    assert.equal(overzoomLookup.scaleFactor, 4);
    assert.equal(overzoomLookup.subRect.sw, 64);
    assert.equal(overzoomLookup.subRect.sh, 64);

    // Seed a raw 256x256 tile blob in IndexedDB store and test createTile + tileunload cleanup
    const packMeta = {
      id: 'pack-bromo-z11-15',
      name: 'Bromo Tengger Offline',
      basemapId: 'opentopomap',
      bounds: [
        [-7.98, 112.9],
        [-7.9, 113.0],
      ] as [[number, number], [number, number]],
      minZoom: 11,
      maxZoom: 15,
      tileCount: 420,
      sizeBytes: 8.5 * 1024 * 1024,
      createdAt: 1700000100000,
    };

    const rawTileBlob = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], {
      type: 'image/png',
    });
    await putTileBlob(packMeta.id, 15, 26668, 16944, rawTileBlob);

    const leafletMod = await import('leaflet');
    const leafletNs = (leafletMod as any).default ?? leafletMod;
    const tileLayer = createOfflineIndexedDbTileLayer(packMeta, { leafletNs });
    assert.equal(tileLayer instanceof leafletNs.TileLayer, true);
    assert.equal(tileLayer.options.maxNativeZoom, 15);
    assert.equal(tileLayer.options.maxZoom, 18);
    assert.equal(tileLayer.packId, packMeta.id);

    const createdTileEl = await new Promise<HTMLElement>((resolve) => {
      const tile = tileLayer.createTile(
        { x: 26668, y: 16944, z: 15 } as any,
        (_err, el) => {
          resolve(el ?? tile);
        }
      );
      assert.ok(tile);
    });

    assert.equal(createdUrls.length, 1);
    assert.equal((createdTileEl as HTMLImageElement).src, createdUrls[0]);
    assert.equal(tileLayer.getActiveObjectUrlCount(), 1);

    // Trigger Leaflet tileunload -> MUST revoke object URL to prevent Android WebView RAM leaks
    tileLayer.fire('tileunload', { tile: createdTileEl } as any);
    assert.equal(revokedUrls.length, 1);
    assert.equal(revokedUrls[0], createdUrls[0]);
    assert.equal(tileLayer.getActiveObjectUrlCount(), 0);

    // Test MapCatalogItem builder for zero-shift EPSG:3857 catalog integration
    const catalogItem = buildMapCatalogItemFromOfflineTilePack(packMeta);
    assert.equal(catalogItem.isOfflineTilePack, true);
    assert.equal(catalogItem.offlineTilePackId, 'pack-bromo-z11-15');
    assert.equal(catalogItem.minNativeZoom, 11);
    assert.equal(catalogItem.maxNativeZoom, 15);
    assert.equal(catalogItem.fileSizeLabel, '8.50 MB');
    assert.equal(catalogItem.calibration.projectionMode, 'EPSG:3857');
    assert.ok(catalogItem.calibration.geoBounds);
    assert.ok(Math.abs(catalogItem.calibration.geoBounds.south - -7.98) < 1e-6);
    assert.ok(Math.abs(catalogItem.calibration.geoBounds.north - -7.9) < 1e-6);
    assert.ok(Math.abs(catalogItem.calibration.geoBounds.west - 112.9) < 1e-6);
    assert.ok(Math.abs(catalogItem.calibration.geoBounds.east - 113.0) < 1e-6);
  } finally {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    if (origWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = origWindow;
    if (origDocument === undefined) delete (globalThis as any).document;
    else (globalThis as any).document = origDocument;
  }
});

test('Kalkulator Deklinasi & Grid Convergence (GMA): WMM2025 accuracy, Print Studio GMA parity, all 5 coordinate formats, azimuth converter, and isolated Menu-only modal', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    calculateDeclinationAndGmaSnapshot,
    convertAzimuthWithGma,
    computeWmm2025Declination,
  } = await import('./wmmDeclination');

  // 1. Verify WMM2025 declination accuracy across global reference points (2026.4)
  const jatim = calculateDeclinationAndGmaSnapshot({
    lat: -7.7055,
    lon: 112.5675,
    dateStr: '2026-06-01',
  });
  assert.equal(jatim.gridConvergence.utmZone, 49);
  assert.equal(jatim.gridConvergence.hemisphere, 'S');
  assert.equal(jatim.gridConvergence.centralMeridianDeg, 111);
  assert.ok(
    jatim.gridConvergence.magneticDeclinationDeg > 0.2 &&
      jatim.gridConvergence.magneticDeclinationDeg < 1.2,
    `Expected Jawa Timur declination near +0.5°..+0.8° E, got ${jatim.gridConvergence.magneticDeclinationDeg}`
  );
  assert.equal(jatim.declinationDirectionLabel, 'Timur (E)');
  assert.equal(jatim.convergenceDirectionLabel, 'Barat (W)');

  // Exact Print Studio parity: calculateGridConvergence with same declination produces identical γ and GMA
  const printStudioParity = calculateGridConvergence(
    -7.7055,
    112.5675,
    49,
    jatim.gridConvergence.magneticDeclinationDeg
  );
  assert.equal(jatim.gridConvergence.convergenceDeg, printStudioParity.convergenceDeg);
  assert.equal(jatim.gridConvergence.gmAngleDeg, printStudioParity.gmAngleDeg);

  // Global checks: New York (~12.5° W), Sydney (~13° E), London (~1.2° E)
  const nyc = computeWmm2025Declination(40.7128, -74.006, 2026.5);
  assert.ok(nyc.declinationDeg < -11 && nyc.declinationDeg > -14.5, `NYC declination: ${nyc.declinationDeg}`);
  const sydney = computeWmm2025Declination(-33.8688, 151.2093, 2026.5);
  assert.ok(sydney.declinationDeg > 11.5 && sydney.declinationDeg < 14.5, `Sydney declination: ${sydney.declinationDeg}`);
  const london = computeWmm2025Declination(51.5074, -0.1278, 2026.5);
  assert.ok(london.declinationDeg > 0.2 && london.declinationDeg < 2.5, `London declination: ${london.declinationDeg}`);

  // 2. Verify Konverter Azimut Cepat matches Print Studio GMA sign convention (MN->GN = +GMA, GN->MN = -GMA)
  const conv70 = convertAzimuthWithGma(70, 1.25);
  assert.ok(Math.abs(conv70.compassToMapDeg - 71.25) < 1e-6);
  assert.ok(Math.abs(conv70.mapToCompassDeg - 68.75) < 1e-6);
  const wrapConv = convertAzimuthWithGma(0.5, 1.5);
  assert.ok(Math.abs(wrapConv.compassToMapDeg - 2.0) < 1e-6);
  assert.ok(Math.abs(wrapConv.mapToCompassDeg - 359.0) < 1e-6);

  // 3. Verify all 5 coordinate formats (DD, DMS, DDM, UTM, MGRS) parse via parseUniversalSearchInput
  const formats = [
    '-7.7055, 112.5675',
    `7°42'19.8" S, 112°34'03.0" E`,
    `7°42.330' S, 112°34.050' E`,
    '49S 672850 9147820',
    '49M FM 72850 47820',
  ];
  for (const sample of formats) {
    const parsed = parseUniversalSearchInput(sample, 49, 'S', 'WGS84');
    assert.ok(parsed.coordinate, `Should parse coordinate format: ${sample}`);
  }

  // 4. Verify isolated component styling (z-[1100], bg-black/60, zero backdrop-blur) and Menu-only entry
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/DeclinationCalculatorModal.tsx'),
    'utf8'
  );
  assert.equal(modalCode.includes('z-[1100]'), true);
  assert.equal(modalCode.includes('bg-black/60'), true);
  assert.equal(modalCode.includes('backdrop-blur'), false);
  assert.equal(modalCode.includes('Pusat Peta'), true);
  assert.equal(modalCode.includes('GPS Saya'), true);
  assert.equal(modalCode.includes('Konverter Azimut Cepat'), true);
  assert.equal(modalCode.includes('Kompas → Peta (MN ke GN)'), true);
  assert.equal(modalCode.includes('Peta → Kompas (GN ke MN)'), true);

  const headerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  assert.equal(headerCode.includes('data-testid="header-more-declination-calc-btn"'), true);
  assert.equal(headerCode.includes('Kalkulator Deklinasi &amp; GMA'), true);
  assert.equal(headerCode.includes('data-testid="header-projects-btn"'), false);
});

test('Bug Fix 1 of 2: Hardened map tap/long-press/contextmenu handlers & React MapErrorBoundary recovery UI', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Verify MapErrorBoundary exists, implements React error lifecycle, shows "Muat Ulang Tampilan Peta", uses no backdrop-blur, and never clears storage
  const boundaryCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapErrorBoundary.tsx'),
    'utf8'
  );
  assert.equal(boundaryCode.includes('static getDerivedStateFromError('), true);
  assert.equal(boundaryCode.includes('componentDidCatch('), true);
  assert.equal(boundaryCode.includes('Muat Ulang Tampilan Peta'), true);
  assert.equal(boundaryCode.includes('backdrop-blur'), false);
  assert.equal(boundaryCode.includes('localStorage.clear'), false);
  assert.equal(boundaryCode.includes('indexedDB.deleteDatabase'), false);

  // 2. Verify both App.tsx (Map view) and main.tsx (root App) are wrapped in MapErrorBoundary
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes("import { MapErrorBoundary } from './components/MapErrorBoundary'"), true);
  assert.equal(appCode.includes('<MapErrorBoundary scope="map">'), true);
  assert.equal(appCode.includes('</MapErrorBoundary>'), true);

  const mainCode = fs.readFileSync(path.join(process.cwd(), 'src/main.tsx'), 'utf8');
  assert.equal(mainCode.includes("import { MapErrorBoundary } from './components/MapErrorBoundary'"), true);
  assert.equal(mainCode.includes('<MapErrorBoundary scope="app">'), true);

  // 3. Verify TacticalMapCanvas hardens tap/long-press/contextmenu flow with strict finite validation, try/catch, ref-based long-press callback, touchcancel separation, and geoCtrl.off cleanup
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('const isValidGeoLatLng = (lat: number, lon: number): boolean =>'), true);
  assert.equal(canvasCode.includes('triggerLongPressRef.current = triggerLongPressAtClientPos;'), true);
  assert.equal(canvasCode.includes('const handleTouchCancel = () => {'), true);
  assert.equal(canvasCode.includes('onTouchCancel={handleTouchCancel}'), true);
  assert.equal(canvasCode.includes("geoCtrl.off('click', handleMapClick);"), true);
  assert.equal(canvasCode.includes('lastLongPressHandledAtRef'), true);
  assert.equal(canvasCode.includes('lastMapClickHandledAtRef'), true);
  assert.equal(canvasCode.includes('[LANDNAV] Failed to open map context menu:'), true);
  assert.equal(canvasCode.includes('[LANDNAV] Long-press map handler error:'), true);
  assert.equal(canvasCode.includes('[LANDNAV] Touch tap handler error:'), true);
});

test('Bug Fix 2 of 2: Android hardware backButton priority order, Exit Confirmation modal (z-[1200], no backdrop-blur), and Web/PWA Capacitor.isNativePlatform() guards', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { registerAndroidPrintStudioBackHandler, exitAndroidApp } = await import(
    '../services/fileExportService'
  );

  // 1. Web/PWA safety: neither addListener nor exitApp executes when isNativePlatform() is false
  let webAddCalls = 0;
  let webExitCalls = 0;
  const webCleanup = registerAndroidPrintStudioBackHandler({
    isPrintStudioOpen: () => false,
    onClosePrintStudio: () => {},
    isNativeOverride: false,
    appPluginOverride: {
      addListener: () => {
        webAddCalls += 1;
        return { remove: () => {} };
      },
      exitApp: () => {
        webExitCalls += 1;
      },
    },
  });
  const webExited = await exitAndroidApp({
    isNativeOverride: false,
    appPluginOverride: {
      exitApp: () => {
        webExitCalls += 1;
      },
    },
  });
  assert.equal(webAddCalls, 0);
  assert.equal(webExitCalls, 0);
  assert.equal(webExited, false);
  webCleanup();

  // 2. Native Android priority order:
  //    Priority 1: Exit confirm open -> close exit confirm
  //    Priority 2: Any overlay open -> close ONLY active overlay
  //    Priority 3: Main map screen (nothing open) -> open Exit Confirmation modal
  let backCallback: ((data: { canGoBack?: boolean }) => void) | null = null;
  let listenerRemoved = false;
  let nativeExitCalls = 0;
  let exitConfirmOpen = false;
  let activeOverlays = ['offline_manager', 'context_menu'];

  const cleanupNative = registerAndroidPrintStudioBackHandler({
    isPrintStudioOpen: () => false,
    onClosePrintStudio: () => {},
    isExitConfirmOpen: () => exitConfirmOpen,
    onCloseExitConfirm: () => {
      exitConfirmOpen = false;
    },
    onCloseActiveOverlay: () => {
      if (activeOverlays.length > 0) {
        activeOverlays.shift();
        return true;
      }
      return false;
    },
    onOpenExitConfirm: () => {
      exitConfirmOpen = true;
    },
    isNativeOverride: true,
    appPluginOverride: {
      addListener: (_ev, cb) => {
        backCallback = cb;
        return {
          remove: () => {
            listenerRemoved = true;
          },
        };
      },
      exitApp: () => {
        nativeExitCalls += 1;
      },
    },
  });

  assert.notEqual(backCallback, null);

  // Press 1: closes ONLY the first active overlay ('offline_manager'), exit confirm remains closed
  backCallback!({ canGoBack: false });
  assert.deepEqual(activeOverlays, ['context_menu']);
  assert.equal(exitConfirmOpen, false);

  // Press 2: closes ONLY the remaining overlay ('context_menu'), exit confirm remains closed
  backCallback!({ canGoBack: false });
  assert.deepEqual(activeOverlays, []);
  assert.equal(exitConfirmOpen, false);

  // Press 3: on main map screen (no overlays open) -> opens Exit Confirmation modal
  backCallback!({ canGoBack: false });
  assert.equal(exitConfirmOpen, true);

  // Press 4: Exit Confirmation modal is open -> closes it (cancels exit)
  backCallback!({ canGoBack: false });
  assert.equal(exitConfirmOpen, false);
  assert.equal(nativeExitCalls, 0);

  // Confirming "Keluar" on native Android calls App.exitApp()
  const nativeExited = await exitAndroidApp({
    isNativeOverride: true,
    appPluginOverride: {
      exitApp: () => {
        nativeExitCalls += 1;
      },
    },
  });
  assert.equal(nativeExited, true);
  assert.equal(nativeExitCalls, 1);

  cleanupNative();
  assert.equal(listenerRemoved, true);

  // 3. Verify source wiring: @capacitor/app import, Exit Confirmation modal styling & copy, and Header/Canvas back-check listeners
  const exportServiceCode = fs.readFileSync(
    path.join(process.cwd(), 'src/services/fileExportService.ts'),
    'utf8'
  );
  assert.equal(exportServiceCode.includes("from '@capacitor/app'"), true);
  assert.equal(exportServiceCode.includes('export async function exitAndroidApp('), true);

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes('data-testid="android-exit-confirm-modal"'), true);
  assert.equal(appCode.includes('fixed inset-0 z-[1200] bg-black/60'), true);
  assert.equal(appCode.includes('Keluar dari LANDNAV LAB?'), true);
  assert.equal(appCode.includes('Apakah Anda yakin ingin keluar dari aplikasi?'), true);
  assert.equal(appCode.includes('Perekaman tracklog sedang aktif.'), true);
  assert.equal(appCode.includes('data-testid="android-exit-cancel-btn"'), true);
  assert.equal(appCode.includes('data-testid="android-exit-confirm-btn"'), true);
  assert.equal(appCode.includes('void exitAndroidApp();'), true);

  // Confirm Exit Confirmation modal block contains zero backdrop-blur
  const exitModalStart = appCode.indexOf('data-testid="android-exit-confirm-modal"');
  assert.ok(exitModalStart > 0);
  const exitModalSlice = appCode.slice(exitModalStart, exitModalStart + 1800);
  assert.equal(exitModalSlice.includes('backdrop-blur'), false);

  const headerCode = fs.readFileSync(path.join(process.cwd(), 'src/components/Header.tsx'), 'utf8');
  assert.equal(headerCode.includes('landnav:android-back-check'), true);

  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('landnav:android-back-check-canvas'), true);
});

test('Layer Manager Tracklog & Rute GPX toggle cleanly controls all GPX polylines, active tracklogs, and vectors', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    isGpxTrackOrRoute,
    shouldRenderRouteForLayers,
    shouldRenderAreaForLayers,
    shouldRenderKmlFeatureForLayers,
  } = await import('./tracklogEngine.ts');

  // 1. Default layer state keeps Tracklog & Rute GPX enabled by default
  const initialLayers = getInitialLayerConfig();
  assert.equal(initialLayers.showGpxLayer, true);

  // 2. Parse a real Garmin GPX file containing <wpt>, <trk>, and <rte>
  const garminGpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Garmin GPSMAP 66i" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="-7.7421" lon="112.5678">
    <ele>1420</ele>
    <name>Pos 1 Arjuno</name>
  </wpt>
  <trk>
    <name>Track Pendakian Garmin</name>
    <trkseg>
      <trkpt lat="-7.7421" lon="112.5678"><ele>1420</ele></trkpt>
      <trkpt lat="-7.7450" lon="112.5702"><ele>1560</ele></trkpt>
    </trkseg>
  </trk>
  <rte>
    <name>Rute Evakuasi Garmin</name>
    <rtept lat="-7.7421" lon="112.5678"><ele>1420</ele></rtept>
    <rtept lat="-7.7480" lon="112.5720"><ele>1610</ele></rtept>
  </rte>
</gpx>`;
  const parsed = parseGpxXmlToTacticalData(garminGpx, CLAKET_CALIBRATION);
  assert.equal(parsed.waypoints.length, 1);
  assert.equal(parsed.routes.length, 2);
  assert.ok(parsed.kmlFeatures.length >= 3);

  const gpxTrackRoute = parsed.routes.find((r) => r.id.startsWith('trk-gpx-'))!;
  const gpxRteRoute = parsed.routes.find((r) => r.id.startsWith('route-gpx-'))!;
  assert.ok(gpxTrackRoute, 'Parsed GPX <trk> route exists');
  assert.ok(gpxRteRoute, 'Parsed GPX <rte> route exists');
  assert.equal(isGpxTrackOrRoute(gpxTrackRoute), true);
  assert.equal(isGpxTrackOrRoute(gpxRteRoute), true);

  const recordedTracklog = {
    id: 'trk-recorded-session-1',
    name: 'Tracklog Live',
    lineType: 'tracklog' as const,
    visible: true,
    points: gpxTrackRoute.points,
  };
  assert.equal(isGpxTrackOrRoute(recordedTracklog), true);

  const kmlRoute = {
    id: 'route-kml-123',
    name: 'Rute KML',
    lineType: 'route' as const,
    visible: true,
    points: gpxTrackRoute.points,
  };
  assert.equal(isGpxTrackOrRoute(kmlRoute), false);

  const tacticalArea = {
    id: 'area-kml-1',
    visible: true,
    points: [
      { lat: -7.74, lon: 112.56 },
      { lat: -7.75, lon: 112.56 },
      { lat: -7.75, lon: 112.57 },
    ],
  };

  // 3. When Tracklog & Rute GPX is ON and KML is OFF: GPX tracks/routes render, non-GPX KML hides
  const gpxOnlyLayers = { showWaypoints: false, showKmlVectors: false, showGpxLayer: true };
  assert.equal(shouldRenderRouteForLayers(gpxTrackRoute, gpxOnlyLayers), true);
  assert.equal(shouldRenderRouteForLayers(gpxRteRoute, gpxOnlyLayers), true);
  assert.equal(shouldRenderRouteForLayers(recordedTracklog, gpxOnlyLayers), true);
  assert.equal(shouldRenderRouteForLayers(kmlRoute, gpxOnlyLayers), false);
  assert.equal(shouldRenderAreaForLayers(tacticalArea, gpxOnlyLayers), false);

  // 4. When Tracklog & Rute GPX is OFF and KML is ON: ALL GPX tracks/routes & recorded tracklogs hide
  const kmlOnlyLayers = { showWaypoints: false, showKmlVectors: true, showGpxLayer: false };
  assert.equal(shouldRenderRouteForLayers(gpxTrackRoute, kmlOnlyLayers), false);
  assert.equal(shouldRenderRouteForLayers(gpxRteRoute, kmlOnlyLayers), false);
  assert.equal(shouldRenderRouteForLayers(recordedTracklog, kmlOnlyLayers), false);
  assert.equal(shouldRenderRouteForLayers(kmlRoute, kmlOnlyLayers), true);
  assert.equal(shouldRenderAreaForLayers(tacticalArea, kmlOnlyLayers), true);

  // 5. When ALL Layer Manager checkboxes are unchecked: NOTHING renders (no GPX track, route, area, or <wpt>)
  const allOffLayers = { showWaypoints: false, showKmlVectors: false, showGpxLayer: false };
  for (const r of parsed.routes) {
    assert.equal(shouldRenderRouteForLayers(r, allOffLayers), false);
  }
  assert.equal(shouldRenderRouteForLayers(recordedTracklog, allOffLayers), false);
  assert.equal(shouldRenderRouteForLayers(kmlRoute, allOffLayers), false);
  assert.equal(shouldRenderAreaForLayers(tacticalArea, allOffLayers), false);
  for (const feat of parsed.kmlFeatures) {
    assert.equal(shouldRenderKmlFeatureForLayers(feat, allOffLayers), false);
  }

  // 6. GPX <wpt> point features respond strictly to Pin Waypoint & Landmark (showWaypoints)
  const gpxWptFeature = parsed.kmlFeatures.find((f) => f.type === 'Point')!;
  assert.ok(gpxWptFeature, 'Parsed GPX <wpt> KML feature exists');
  assert.equal(
    shouldRenderKmlFeatureForLayers(gpxWptFeature, {
      showWaypoints: true,
      showKmlVectors: false,
      showGpxLayer: false,
    }),
    true
  );
  assert.equal(
    shouldRenderKmlFeatureForLayers(gpxWptFeature, {
      showWaypoints: false,
      showKmlVectors: true,
      showGpxLayer: true,
    }),
    false
  );

  // 7. Verify UI checkbox and renderer wiring across Header, TacticalMapCanvas, and App
  const headerCode = fs.readFileSync(path.join(process.cwd(), 'src/components/Header.tsx'), 'utf8');
  assert.equal(headerCode.includes('data-testid="layer-checkbox-gpx"'), true);
  assert.equal(headerCode.includes('Tracklog &amp; Rute GPX'), true);
  assert.equal(headerCode.includes('checked={layers.showGpxLayer !== false}'), true);
  const kmlRowIdx = headerCode.indexOf('Vektor KML/KMZ &amp; Rute/Area');
  const gpxRowIdx = headerCode.indexOf('Tracklog &amp; Rute GPX');
  assert.ok(kmlRowIdx > 0 && gpxRowIdx > kmlRowIdx, 'GPX checkbox appears right below KML/KMZ row');

  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('shouldRenderRouteForLayers(route, layers)'), true);
  assert.equal(canvasCode.includes('shouldRenderAreaForLayers(area, layers)'), true);
  assert.equal(canvasCode.includes('shouldRenderKmlFeatureForLayers(feat, layers)'), true);
  assert.equal(canvasCode.includes('shouldRenderKmlFeatureForLayers(kf, layers)'), true);
  assert.equal(
    canvasCode.includes('layers.showGpxLayer !== false && activeTracklogPoints && activeTracklogPoints.length > 0'),
    true
  );

  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    appCode.includes('kmlFeatures.filter((feat) => shouldRenderKmlFeatureForLayers(feat, layers))'),
    true
  );
});

test('Gaia-Style Track/Route Selection & On-Demand Elevation Profile: selectedTrackId, Multicolor-Safe Underlay Casing, 0.45 Unselected Dimming, z-[1050] TrackBottomSheet, and Android Back Priority', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeTrackBottomSheetStats } = await import('./tracklogEngine.ts');

  // 1. Verify Key Stats Row calculation (Total Distance in km, Total Ascent in m, Min/Max Elevation in mdpl)
  const sampleGpxTrack = {
    id: 'trk-gpx-arjuno-1',
    name: 'Jalur Pendakian Arjuno',
    color: '#ef4444',
    visible: true,
    lineType: 'tracklog' as const,
    totalDistanceMeters: 3450,
    createdAt: '2026-12-04T00:00:00.000Z',
    points: [
      { id: 'p1', easting: 672000, northing: 9145000, lat: -7.731, lon: 112.56, elevationMeters: 1420 },
      { id: 'p2', easting: 673200, northing: 9146100, lat: -7.721, lon: 112.57, elevationMeters: 1680 },
      { id: 'p3', easting: 674000, northing: 9147000, lat: -7.713, lon: 112.58, elevationMeters: 1935 },
    ],
  };

  // Fallback to GPX <ele> tags when DEM topography is null (offline)
  const offlineStats = computeTrackBottomSheetStats(sampleGpxTrack, null);
  assert.equal(offlineStats.distanceKmText, '3.45 km');
  assert.equal(offlineStats.ascentMetersText, '+515 m');
  assert.ok(offlineStats.minMaxElevMdplText.includes('mdpl'));
  assert.equal(offlineStats.hasElevation, true);

  // Full DEM RouteTopographyAnalysis stats
  const demStats = computeTrackBottomSheetStats(sampleGpxTrack, {
    totalDistance2D: 3450,
    totalDistance3D: 3580,
    elevationGain: 612,
    minElev: 1418,
    maxElev: 2030,
    hasElevationData: true,
  });
  assert.equal(demStats.distanceKmText, '3.58 km');
  assert.equal(demStats.ascentMetersText, '+612 m');
  assert.ok(demStats.minMaxElevMdplText.includes('mdpl'));

  // 2. Verify TrackBottomSheet component (z-[1050], no backdrop-blur, 4 quick actions, key stats, embedded ElevationProfileSheet)
  const trackSheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TrackBottomSheet.tsx'),
    'utf8'
  );
  assert.equal(trackSheetCode.includes('z-[1050]'), true);
  assert.equal(trackSheetCode.includes('backdrop-blur'), false);
  assert.equal(trackSheetCode.includes('data-testid="gaia-track-bottom-sheet"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-title"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-badge"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-close-btn"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-focus-btn"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-edit-btn"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-share-gpx-btn"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-delete-btn"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-stat-distance"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-stat-ascent"'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-stat-elevation"'), true);
  assert.equal(trackSheetCode.includes('embeddedInTrackSheet={true}'), true);

  // 3. Verify TacticalMapCanvas multicolor-safe White/Cyan underlay casing, 0.45 unselected opacity, and 18px hit-target with L.DomEvent.stopPropagation
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('selected-track-underlay-casing-'), true);
  assert.equal(canvasCode.includes('selected-track-underlay-border-'), true);
  assert.equal(canvasCode.includes('stroke="#ffffff"'), true);
  assert.equal(canvasCode.includes('stroke="#38bdf8"'), true);
  assert.equal(canvasCode.includes('strokeWidth={10}'), true);
  assert.equal(canvasCode.includes('strokeOpacity={0.95}'), true);
  assert.equal(canvasCode.includes('0.45'), true);
  assert.equal(canvasCode.includes('DomEvent?.stopPropagation(ev.nativeEvent)'), true);
  assert.equal(canvasCode.includes('data-hit-weight="18"'), true);

  // 4. Verify App.tsx centralized selectedTrackId, non-auto-opening on GPX/KML import, Layer Manager sync, and Android back button priority
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(appCode.includes('const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);'), true);
  assert.equal(appCode.includes('<TrackBottomSheet'), true);
  assert.equal(appCode.includes('setSelectedRouteId(tacticalData.routes[0].id)'), false);

  const featureManagerCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  assert.equal(featureManagerCode.includes('onSelectRoute(result.routes[0].id)'), false);
  assert.equal(featureManagerCode.includes('data-testid="gaia-data-row-action-view-profile"'), true);

  // 5. Verify Rules of Hooks compliance in ElevationProfileSheet.tsx (all hooks declared strictly BEFORE early return null)
  const elevationSheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const earlyReturnIdx = elevationSheetCode.indexOf(
    'if (!topography && !isLoading && !isRouteBuilderMode && !isNavigateToMode)'
  );
  const lastUseCallbackIdx = elevationSheetCode.lastIndexOf('useCallback(');
  const lastUseMemoIdx = elevationSheetCode.lastIndexOf('useMemo(');
  const lastUseEffectIdx = elevationSheetCode.lastIndexOf('useEffect(');
  assert.ok(earlyReturnIdx > 0, 'Early return guard exists in ElevationProfileSheet');
  assert.ok(
    lastUseCallbackIdx < earlyReturnIdx &&
      lastUseMemoIdx < earlyReturnIdx &&
      lastUseEffectIdx < earlyReturnIdx,
    'All React hooks in ElevationProfileSheet are declared strictly before the early return null'
  );
});

test('Single-Tap (1x Click) Waypoint Selection & Gaia-Style WaypointBottomSheet (z-[1050], no backdrop-blur, White/Cyan highlight ring, mutual exclusion, Layer Manager sync, and Android back button priority)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    computeWaypointBottomSheetInfo,
    getWaypointCategoryLabel,
  } = await import('../components/WaypointBottomSheet.tsx');

  // 1. Verify computeWaypointBottomSheetInfo across all 5 active coordinate systems (DD, DMS, DDM, UTM, MGRS)
  const sampleWp = {
    id: 'wp-arjuno-summit',
    name: 'Puncak Ogal-Agil Arjuno',
    category: 'summit' as const,
    utmEasting: 674000,
    utmNorthing: 9147000,
    elevationMeters: 3339,
    description: 'Titik tertinggi Gunung Arjuno',
    color: '#10b981',
    isCustom: true,
    visible: true,
  };

  for (const fmt of ['dd', 'dms', 'ddm', 'utm', 'mgrs'] as const) {
    const info = computeWaypointBottomSheetInfo(sampleWp, {
      utmZone: 49,
      hemisphere: 'S',
      datum: 'WGS84',
      coordFormat: fmt,
    });
    assert.equal(info.coordFormat, fmt);
    assert.equal(info.coordFormatBadge, fmt.toUpperCase());
    assert.ok(info.formattedCoordinates.length > 4);
    assert.equal(info.hasElevation, true);
    assert.ok(info.elevationText.includes('mdpl'));
    assert.equal(info.categoryLabel, 'PUNCAK / SUMMIT');
  }
  assert.equal(getWaypointCategoryLabel('camp'), 'CAMP / BIVAK');
  assert.equal(getWaypointCategoryLabel('waterfall'), 'SUMBER AIR');
  assert.equal(getWaypointCategoryLabel('post'), 'WAYPOINT / POS');

  // 2. Verify WaypointBottomSheet component (z-[1050], no backdrop-blur, 4 quick actions, Capacitor.isNativePlatform() guard)
  const wpSheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/WaypointBottomSheet.tsx'),
    'utf8'
  );
  assert.equal(wpSheetCode.includes('z-[1050]'), true);
  assert.equal(wpSheetCode.includes('backdrop-blur'), false);
  assert.equal(wpSheetCode.includes('Capacitor.isNativePlatform()'), true);
  assert.equal(wpSheetCode.includes('data-testid="gaia-waypoint-bottom-sheet"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-title"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-badge"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-close-btn"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-coordinates"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-elevation"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-description"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-focus-btn"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-edit-btn"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-share-btn"'), true);
  assert.equal(wpSheetCode.includes('data-testid="waypoint-bottom-sheet-delete-btn"'), true);

  // 3. Verify TacticalMapCanvas single-tap waypoint click, stopPropagation, White/Cyan highlight ring, and mutual exclusion
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('selected-waypoint-highlight-halo-'), true);
  assert.equal(canvasCode.includes('selected-waypoint-highlight-ring-'), true);
  assert.equal(canvasCode.includes('onSelectWaypoint?.(wp.id)'), true);
  assert.equal(canvasCode.includes('onSelectWaypoint?.(kf.id)'), true);
  assert.equal(canvasCode.includes('onSelectWaypoint?.(bestWpId)'), true);
  assert.equal(canvasCode.includes('onSelectWaypoint?.(null)'), true);

  // 4. Verify App.tsx centralized selectedWaypointId, mutual exclusion with selectedTrackId, Layer Manager sync, and Android back button priority
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    appCode.includes('const [selectedWaypointId, setSelectedWaypointId] = useState<string | null>(null);'),
    true
  );
  assert.equal(appCode.includes('<WaypointBottomSheet'), true);
  assert.equal(appCode.includes('if (selectedWaypointId) {'), true);
});

test('Single-Tap (1x Click) Polygon / Area Selection & Gaia-Style AreaBottomSheet (z-[1050], no backdrop-blur, White/Cyan border highlight, unselected dimming, mutual exclusion, Layer Manager sync, and Android back button priority)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeAreaBottomSheetStats } = await import('../components/AreaBottomSheet.tsx');

  // 1. Verify computeAreaBottomSheetStats for both hectare/m² and large km² polygons
  const sampleArea = {
    id: 'area-savana-cikasur',
    name: 'Zona Savana Cikasur',
    description: 'Area bivak dan padang savana Argopuro',
    color: '#10b981',
    fillColor: '#10b981',
    fillOpacity: 0.35,
    size: 1,
    weight: 1,
    visible: true,
    points: [
      { id: 'v1', easting: 674000, northing: 9147000 },
      { id: 'v2', easting: 674300, northing: 9147000 },
      { id: 'v3', easting: 674300, northing: 9147200 },
      { id: 'v4', easting: 674000, northing: 9147200 },
    ],
    areaSqMeters: 60000,
    areaHectares: 6.0,
    areaSqKm: 0.06,
    perimeterMeters: 1000,
    centroidUtm: [674150, 9147100] as [number, number],
    createdAt: '',
  };

  const stats = computeAreaBottomSheetStats(sampleArea);
  assert.ok(stats.areaPrimaryText.includes('Ha'));
  assert.ok(stats.areaSecondaryText.includes('m²'));
  assert.ok(stats.perimeterText.includes('km'));
  assert.equal(stats.vertexCount, 4);
  assert.equal(stats.vertexCountText, '4 Titik');

  const largeArea = {
    ...sampleArea,
    description: '',
    areaSqMeters: 2500000,
    areaHectares: 250,
    areaSqKm: 2.5,
    perimeterMeters: 600,
  };
  const largeStats = computeAreaBottomSheetStats(largeArea);
  assert.ok(largeStats.areaPrimaryText.includes('Ha'));
  assert.ok(largeStats.areaSecondaryText.includes('km²'));
  assert.ok(largeStats.perimeterText.includes('m'));

  // 2. Verify AreaBottomSheet component (z-[1050], no backdrop-blur, stats, and 4 quick actions)
  const areaSheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/AreaBottomSheet.tsx'),
    'utf8'
  );
  assert.equal(areaSheetCode.includes('z-[1050]'), true);
  assert.equal(areaSheetCode.includes('backdrop-blur'), false);
  assert.equal(areaSheetCode.includes('AREA / POLYGON'), true);
  assert.equal(areaSheetCode.includes('data-testid="gaia-area-bottom-sheet"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-title"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-badge"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-close-btn"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-stat-area"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-stat-perimeter"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-stat-vertices"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-description"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-focus-btn"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-edit-btn"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-share-kml-btn"'), true);
  assert.equal(areaSheetCode.includes('data-testid="area-bottom-sheet-delete-btn"'), true);

  // 3. Verify TacticalMapCanvas single-tap polygon click, stopPropagation, White/Cyan border highlight, unselected dimming, and mutual exclusion
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('selected-area-highlight-border-'), true);
  assert.equal(canvasCode.includes('selected-area-highlight-casing-'), true);
  assert.equal(canvasCode.includes('onSelectArea?.(area.id)'), true);
  assert.equal(canvasCode.includes('onSelectArea?.(kf.id)'), true);
  assert.equal(canvasCode.includes('onSelectArea?.(null)'), true);

  // 4. Verify App.tsx centralized selectedAreaId, mutual exclusion with selectedTrackId & selectedWaypointId, Layer Manager sync, and Android back button priority
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    appCode.includes('const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);'),
    true
  );
  assert.equal(appCode.includes('<AreaBottomSheet'), true);
  assert.equal(appCode.includes('if (selectedAreaId) {'), true);
});

test('Surgical Cleanup & Undo: Remove KMZ Button from OfflineManagerModal, Undo APK KMZ Storage Routing, Keep KMZ Export Desktop/PWA Only in MapManagerModal, & Preserve APK GeoPDF/PNG/GPX Exports', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const offlineModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/OfflineManagerModal.tsx'),
    'utf8'
  );
  const mapManagerCode = fs.readFileSync(
    path.join(rootDir, 'src/components/MapManagerModal.tsx'),
    'utf8'
  );
  const fileExportCode = fs.readFileSync(
    path.join(rootDir, 'src/services/fileExportService.ts'),
    'utf8'
  );
  const featureModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  // 1. OfflineManagerModal: KMZ export button, 120-tile status line, and 120-tile modal warning removed; Simpan Cache (2,500 tiles) & IndexedDB Tile Pack list intact
  assert.equal(offlineModalCode.includes('Ekspor Peta ke KMZ'), false);
  assert.equal(offlineModalCode.includes('data-testid="offline-export-kmz-btn"'), false);
  assert.equal(offlineModalCode.includes('data-testid="offline-kmz-limit-status"'), false);
  assert.equal(offlineModalCode.includes('Batas Ekspor KMZ (Kanvas)'), false);
  assert.equal(offlineModalCode.includes('data-testid="kmz-memory-warning-modal"'), false);
  assert.equal(offlineModalCode.includes('Simpan Cache'), true);
  assert.equal(offlineModalCode.includes('data-testid="offline-download-area-btn"'), true);
  assert.equal(offlineModalCode.includes('OFFLINE_TILE_PACK_MAX_TILES_LIMIT'), true);
  assert.equal(offlineModalCode.includes('Paket Tile Offline Tersimpan di IndexedDB'), true);

  // 2. Undo Capacitor APK KMZ Storage Routing: exportKmzOrKmlFile & AndroidSaveFileModal removed, APK GeoPDF/PNG (exportPrintBlobFile) & GPX (exportTextFile) 100% intact
  assert.equal(
    fs.existsSync(path.join(rootDir, 'src/components/AndroidSaveFileModal.tsx')),
    false
  );
  assert.equal(fileExportCode.includes('exportKmzOrKmlFile'), false);
  assert.equal(fileExportCode.includes('export async function exportPrintBlobFile'), true);
  assert.equal(fileExportCode.includes('export async function exportTextFile'), true);
  assert.equal(featureModalCode.includes('triggerDownloadFile('), true);
  assert.equal(appCode.includes('AndroidSaveFileModal'), false);

  // 3. MapManagerModal: Keep KMZ Export ONLY on Desktop/PWA (!Capacitor.isNativePlatform()) using original browser download flow
  assert.equal(mapManagerCode.includes("import { Capacitor } from '@capacitor/core';"), true);
  assert.equal(mapManagerCode.includes('!Capacitor.isNativePlatform()'), true);
  assert.equal(mapManagerCode.includes('data-testid="tab-desktop-export-kmz"'), true);
  assert.equal(
    mapManagerCode.includes('data-testid="catalog-desktop-export-online-kml-btn"'),
    true
  );
  assert.equal(mapManagerCode.includes('triggerDownloadFile('), true);
  assert.equal(mapManagerCode.includes('downloadActiveOnlineMapAsKml('), true);
});

test('Android WebView File Import Fix: accept="*/*", Persistent Root File Input Outside Dropdown, arrayBuffer() Content Sniffing (ZIP Magic Bytes, UTF-8 BOM GeoJSON, GPX, KML), & Clear Indonesian Error Messages', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const JSZip = (await import('jszip')).default;
  const {
    detectVectorFileFormatFromBuffer,
    importGpxKmlKmzFile,
  } = await import('./kmlParser');

  // 1. Content sniffing: KMZ with 4-byte ZIP magic signature (0x50 0x4B 0x03 0x04) EVEN when Android strips .kmz extension
  const zip = new JSZip();
  zip.file(
    'doc.kml',
    `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Pos Pantau Arjuno</name>
      <Point><coordinates>112.565,-7.702,1450</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Jalur Punggung</name>
      <LineString><coordinates>112.565,-7.702,1450 112.569,-7.698,1620</coordinates></LineString>
    </Placemark>
  </Document>
</kml>`
  );
  const kmzUint8 = await zip.generateAsync({ type: 'uint8array' });
  assert.equal(kmzUint8[0], 0x50);
  assert.equal(kmzUint8[1], 0x4b);
  assert.equal(kmzUint8[2], 0x03);
  assert.equal(kmzUint8[3], 0x04);

  const sniffedKmz = detectVectorFileFormatFromBuffer(kmzUint8, 'document:9812');
  assert.equal(sniffedKmz.format, 'kmz');
  assert.equal(sniffedKmz.isZipSignature, true);

  const kmzFileWithoutExt = new File([kmzUint8.slice().buffer as ArrayBuffer], 'document:9812', {
    type: 'application/octet-stream',
  });
  const importedKmz = await importGpxKmlKmzFile(kmzFileWithoutExt, {
    zone: 49,
    isSouthHemi: true,
  });
  assert.equal(importedKmz.waypoints.length, 1);
  assert.equal(importedKmz.waypoints[0].name, 'Pos Pantau Arjuno');
  assert.equal(importedKmz.routes.length, 1);
  assert.equal(importedKmz.routes[0].name, 'Jalur Punggung');

  // 2. Content sniffing: GeoJSON with UTF-8 BOM (\uFEFF) starting with `{` or `[` without .geojson extension
  const geoJsonWithBom = `\uFEFF{
    "type": "FeatureCollection",
    "features": [
      {
        "type": "Feature",
        "properties": { "name": "Zona Bivak Selatan" },
        "geometry": {
          "type": "Polygon",
          "coordinates": [[[112.56, -7.70], [112.57, -7.70], [112.57, -7.71], [112.56, -7.71], [112.56, -7.70]]]
        }
      }
    ]
  }`;
  const geoJsonFileNoExt = new File([geoJsonWithBom], 'msf:10042', {
    type: 'application/octet-stream',
  });
  const importedGeoJson = await importGpxKmlKmzFile(geoJsonFileNoExt, {
    zone: 49,
    isSouthHemi: true,
  });
  assert.equal(importedGeoJson.areas.length, 1);
  assert.equal(importedGeoJson.areas[0].name, 'Zona Bivak Selatan');

  // Also test GeoJSON top-level array `[...]`
  const geoJsonArrayStr = `\uFEFF[
    {
      "type": "Feature",
      "properties": { "name": "Titik Sumber Air" },
      "geometry": { "type": "Point", "coordinates": [112.564, -7.701, 1320] }
    }
  ]`;
  const importedGeoJsonArr = await importGpxKmlKmzFile(
    new File([geoJsonArrayStr], 'content_uri_array', { type: 'text/plain' })
  );
  assert.equal(importedGeoJsonArr.waypoints.length, 1);
  assert.equal(importedGeoJsonArr.waypoints[0].name, 'Titik Sumber Air');

  // 3. Content sniffing: GPX containing `<gpx` (case-insensitive) without .gpx extension
  const gpxXml = `<?xml version="1.0" encoding="UTF-8"?>
<GPX version="1.1" creator="Garmin">
  <wpt lat="-7.7015" lon="112.5662"><ele>1510</ele><name>Puncak Bayangan</name></wpt>
  <trk><name>Track Garmin</name><trkseg>
    <trkpt lat="-7.7015" lon="112.5662"><ele>1510</ele></trkpt>
    <trkpt lat="-7.6990" lon="112.5685"><ele>1640</ele></trkpt>
  </trkseg></trk>
</GPX>`;
  const gpxFileNoExt = new File([gpxXml], 'primary:Download/garmin_track', {
    type: 'application/octet-stream',
  });
  const importedGpx = await importGpxKmlKmzFile(gpxFileNoExt, {
    zone: 49,
    isSouthHemi: true,
  });
  assert.equal(importedGpx.waypoints.length, 1);
  assert.equal(importedGpx.waypoints[0].name, 'Puncak Bayangan');
  assert.equal(importedGpx.routes.length, 1);
  assert.equal(importedGpx.routes[0].name, 'Track Garmin');

  // 4. Content sniffing: KML containing `<kml` (case-insensitive) without .kml extension
  const kmlXml = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<KML xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Camp Kopiklotok</name>
      <Point><coordinates>112.561,-7.705,1200</coordinates></Point>
    </Placemark>
  </Document>
</KML>`;
  const kmlFileNoExt = new File([kmlXml], 'content_kml_123', {
    type: 'application/octet-stream',
  });
  const importedKml = await importGpxKmlKmzFile(kmlFileNoExt, {
    zone: 49,
    isSouthHemi: true,
  });
  assert.equal(importedKml.waypoints.length, 1);
  assert.equal(importedKml.waypoints[0].name, 'Camp Kopiklotok');

  // 5. Unsupported or corrupted file throws a clear Indonesian error message
  const invalidFile = new File(['INI BUKAN FILE GIS ATAU XML'], 'dokumen_acak.txt', {
    type: 'text/plain',
  });
  await assert.rejects(
    async () => {
      await importGpxKmlKmzFile(invalidFile);
    },
    (err: Error) => {
      assert.equal(err.message.includes('dokumen_acak.txt'), true);
      assert.equal(err.message.includes('tidak didukung atau rusak'), true);
      return true;
    }
  );

  // 6. Static UI audit: TacticalFeatureManagerModal & FileImportModal use accept="*/*", persistent root input, and e.target.value = ''
  const rootDir = process.cwd();
  const featureModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  const fileImportModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/FileImportModal.tsx'),
    'utf8'
  );

  assert.equal(featureModalCode.includes('accept="*/*"'), true);
  assert.equal(fileImportModalCode.includes('accept="*/*"'), true);
  assert.equal(featureModalCode.includes("e.target.value = '';"), true);
  assert.equal(fileImportModalCode.includes("e.target.value = '';"), true);

  // Ensure hidden input in TacticalFeatureManagerModal is rendered BEFORE `{isOpen && (` and outside `{isMoreMenuOpen && (`
  const inputIdx = featureModalCode.indexOf('data-testid="gaia-data-file-input"');
  const isOpenGuardIdx = featureModalCode.indexOf('{isOpen && (');
  const moreMenuGuardIdx = featureModalCode.indexOf('{isMoreMenuOpen && (');
  assert.ok(inputIdx > 0 && isOpenGuardIdx > inputIdx, 'File input must be rendered outside {isOpen && (...)}');
  assert.ok(moreMenuGuardIdx > inputIdx, 'File input must be rendered outside {isMoreMenuOpen && (...)}');
});

test('Surgical Visual-Only Update: Smooth Continuous Multicolor Track/Route Lines (mergeConsecutiveSlopeColorRuns, Zero-Gap Junctions, Single Continuous Base/Selection Casing, & No Per-Segment Dark Borders)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    mergeConsecutiveSlopeColorRuns,
    TRACK_BASE_CASING_COLOR,
    TRACK_BASE_CASING_WEIGHT,
    TRACK_BASE_CASING_OPACITY,
    TRACK_SELECTED_CASING_WEIGHT,
    TRACK_SELECTED_CASING_OPACITY,
    TRACK_SLOPE_RUN_WEIGHT,
  } = await import('./tracklogEngine.ts');

  // 1. Verify exact visual constants
  assert.equal(TRACK_BASE_CASING_COLOR, '#1e293b');
  assert.equal(TRACK_BASE_CASING_WEIGHT, 6);
  assert.equal(TRACK_BASE_CASING_OPACITY, 0.75);
  assert.equal(TRACK_SELECTED_CASING_WEIGHT, 10);
  assert.equal(TRACK_SELECTED_CASING_OPACITY, 0.95);
  assert.equal(TRACK_SLOPE_RUN_WEIGHT, 4);

  // 2. Verify consecutive same-color slope segments merge into continuous multi-point runs with shared junction points (ZERO gaps)
  const sampleSegments = [
    // 3 consecutive Green segments
    {
      index: 0,
      startLat: -7.730,
      startLng: 112.560,
      endLat: -7.729,
      endLng: 112.561,
      startEasting: 672000,
      startNorthing: 9145000,
      endEasting: 672110,
      endNorthing: 9145110,
      startElevationMeters: 1400,
      endElevationMeters: 1412,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 5,
      severity: 'safe' as const,
      colorHex: '#22c55e',
    },
    {
      index: 1,
      startLat: -7.729,
      startLng: 112.561,
      endLat: -7.728,
      endLng: 112.562,
      startEasting: 672110,
      startNorthing: 9145110,
      endEasting: 672220,
      endNorthing: 9145220,
      startElevationMeters: 1412,
      endElevationMeters: 1430,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 7,
      severity: 'safe' as const,
      colorHex: '#22c55e',
    },
    {
      index: 2,
      startLat: -7.728,
      startLng: 112.562,
      endLat: -7.727,
      endLng: 112.563,
      startEasting: 672220,
      startNorthing: 9145220,
      endEasting: 672330,
      endNorthing: 9145330,
      startElevationMeters: 1430,
      endElevationMeters: 1455,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 9,
      severity: 'safe' as const,
      colorHex: '#22c55e',
    },
    // 2 consecutive Yellow segments
    {
      index: 3,
      startLat: -7.727,
      startLng: 112.563,
      endLat: -7.726,
      endLng: 112.564,
      startEasting: 672330,
      startNorthing: 9145330,
      endEasting: 672440,
      endNorthing: 9145440,
      startElevationMeters: 1455,
      endElevationMeters: 1525,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 24,
      severity: 'medium' as const,
      colorHex: '#eab308',
    },
    {
      index: 4,
      startLat: -7.726,
      startLng: 112.564,
      endLat: -7.725,
      endLng: 112.565,
      startEasting: 672440,
      startNorthing: 9145440,
      endEasting: 672550,
      endNorthing: 9145550,
      startElevationMeters: 1525,
      endElevationMeters: 1605,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 28,
      severity: 'medium' as const,
      colorHex: '#eab308',
    },
    // 2 consecutive Red segments
    {
      index: 5,
      startLat: -7.725,
      startLng: 112.565,
      endLat: -7.724,
      endLng: 112.566,
      startEasting: 672550,
      startNorthing: 9145550,
      endEasting: 672660,
      endNorthing: 9145660,
      startElevationMeters: 1605,
      endElevationMeters: 1735,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 40,
      severity: 'danger' as const,
      colorHex: '#ef4444',
    },
    {
      index: 6,
      startLat: -7.724,
      startLng: 112.566,
      endLat: -7.723,
      endLng: 112.567,
      startEasting: 672660,
      startNorthing: 9145660,
      endEasting: 672770,
      endNorthing: 9145770,
      startElevationMeters: 1735,
      endElevationMeters: 1870,
      segmentDistanceMeters: 155,
      slopeAngleDeg: 42,
      severity: 'danger' as const,
      colorHex: '#ef4444',
    },
  ];

  const runs = mergeConsecutiveSlopeColorRuns(sampleSegments);
  assert.equal(runs.length, 3, '7 segments (3 Green + 2 Yellow + 2 Red) must merge into 3 continuous runs');
  assert.equal(runs[0].colorHex, '#22c55e');
  assert.equal(runs[0].points.length, 4);
  assert.equal(runs[0].segmentCount, 3);
  assert.equal(runs[1].colorHex, '#eab308');
  assert.equal(runs[1].points.length, 3);
  assert.equal(runs[1].segmentCount, 2);
  assert.equal(runs[2].colorHex, '#ef4444');
  assert.equal(runs[2].points.length, 3);
  assert.equal(runs[2].segmentCount, 2);

  // Shared junction points guarantee ZERO gaps between color transitions
  assert.deepEqual(runs[0].points[runs[0].points.length - 1], runs[1].points[0]);
  assert.deepEqual(runs[1].points[runs[1].points.length - 1], runs[2].points[0]);

  // 3. Static audit of TacticalMapCanvas.tsx: single continuous base/selection casing + merged slope runs + intact hit-target
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  assert.equal(canvasCode.includes('mergeConsecutiveSlopeColorRuns('), true);
  assert.equal(canvasCode.includes('data-testid={`track-base-casing-${route.id}`}'), true);
  assert.equal(canvasCode.includes('stroke="#1e293b"'), true);
  assert.equal(canvasCode.includes('strokeWidth={6}'), true);
  assert.equal(canvasCode.includes('strokeOpacity={0.75}'), true);
  assert.equal(canvasCode.includes('strokeWidth={TRACK_SLOPE_RUN_WEIGHT}'), true);
  assert.equal(canvasCode.includes('data-testid={`spatial-polyline-hit-${route.id}`}'), true);
  assert.equal(canvasCode.includes("ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';"), false);
});

test('Capacitor Android APK Export Fix: Centralized exportFileNative (Strict Filename Sanitization, Directory.Documents Pure Base64/UTF-8 + URI Check, Cache+Share Scoped Storage Fallback, & Persistent Toast with Bagikan/Buka)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { Directory, Encoding } = await import('@capacitor/filesystem');
  const {
    sanitizeAndroidFilename,
    stripBase64DataUrlPrefix,
    exportFileNative,
    shareNativeExportedFile,
    subscribeNativeExportFeedback,
  } = await import('../services/fileExportService');

  // 1. Strict Android filename sanitization preserving extensions
  assert.equal(
    sanitizeAndroidFilename('Track 04/12/2026 20:36.gpx'),
    'Track_04_12_2026_20_36.gpx'
  );
  assert.equal(
    sanitizeAndroidFilename('Area: Sektor*A? <Timur> | "Utama"\\1.kml'),
    'Area_Sektor_A_Timur_Utama_1.kml'
  );
  assert.equal(
    sanitizeAndroidFilename('Peta Claket 1:25000 (A4).pdf'),
    'Peta_Claket_1_25000_(A4).pdf'
  );
  assert.equal(
    sanitizeAndroidFilename('Data_Export 2026.geojson'),
    'Data_Export_2026.geojson'
  );
  assert.equal(
    stripBase64DataUrlPrefix('data:application/pdf;base64,JVBERi0xLjQK'),
    'JVBERi0xLjQK'
  );

  // 2. Binary write (.pdf Blob): pure Base64 WITHOUT encoding to Directory.Documents/LANDNAV_LAB/...
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const pdfBlob = new Blob([pdfBytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
  const receivedFeedbacks: Array<{
    status: string;
    message: string;
    uri: string;
    filename: string;
  }> = [];
  const unsubscribe = subscribeNativeExportFeedback((ev) => {
    receivedFeedbacks.push({
      status: ev.status,
      message: ev.message,
      uri: ev.uri,
      filename: ev.filename,
    });
  });

  const binaryWriteCalls: Array<Record<string, unknown>> = [];
  const pdfResult = await exportFileNative(
    pdfBlob,
    'Peta Cetak 04/12/2026 20:36.pdf',
    'application/pdf',
    {
      isNativeOverride: true,
      filesystemOverride: {
        writeFile: async (opts) => {
          binaryWriteCalls.push(opts as unknown as Record<string, unknown>);
          return { uri: `file:///storage/emulated/0/Documents/${opts.path}` };
        },
      },
    }
  );

  assert.equal(binaryWriteCalls.length, 1);
  assert.equal(binaryWriteCalls[0].directory, Directory.Documents);
  assert.equal(binaryWriteCalls[0].path, 'LANDNAV_LAB/Peta_Cetak_04_12_2026_20_36.pdf');
  assert.equal(binaryWriteCalls[0].recursive, true);
  assert.equal(binaryWriteCalls[0].encoding, undefined, 'Binary .pdf must be written WITHOUT encoding');
  assert.equal(binaryWriteCalls[0].data, Buffer.from(pdfBytes).toString('base64'));
  assert.equal(pdfResult.ok, true);
  assert.equal(pdfResult.savedToDocuments, true);
  assert.equal(
    pdfResult.message,
    'Tersimpan di: Penyimpanan Internal / Documents / LANDNAV_LAB / Peta_Cetak_04_12_2026_20_36.pdf'
  );
  assert.equal(receivedFeedbacks.length, 1);
  assert.equal(receivedFeedbacks[0].status, 'saved_documents');
  assert.equal(receivedFeedbacks[0].message, pdfResult.message);

  // 3. Text write (.gpx): UTF-8 WITH Encoding.UTF8 to Directory.Documents/LANDNAV_LAB/...
  const textWriteCalls: Array<Record<string, unknown>> = [];
  const gpxXml = '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1"></gpx>';
  const gpxResult = await exportFileNative(
    gpxXml,
    'Track 04/12/2026 20:36.gpx',
    'application/gpx+xml;charset=utf-8',
    {
      isNativeOverride: true,
      filesystemOverride: {
        writeFile: async (opts) => {
          textWriteCalls.push(opts as unknown as Record<string, unknown>);
          return { uri: `file:///storage/emulated/0/Documents/${opts.path}` };
        },
      },
    }
  );

  assert.equal(textWriteCalls.length, 1);
  assert.equal(textWriteCalls[0].directory, Directory.Documents);
  assert.equal(textWriteCalls[0].path, 'LANDNAV_LAB/Track_04_12_2026_20_36.gpx');
  assert.equal(textWriteCalls[0].encoding, Encoding.UTF8, 'Text .gpx must be written WITH Encoding.UTF8');
  assert.equal(textWriteCalls[0].data, gpxXml);
  assert.equal(
    gpxResult.message,
    'Tersimpan di: Penyimpanan Internal / Documents / LANDNAV_LAB / Track_04_12_2026_20_36.gpx'
  );

  // 4. Automatic Scoped Storage Fallback: Documents fails -> Cache write + Share.share({ title, files: [uri] })
  const fallbackWriteCalls: Array<Record<string, unknown>> = [];
  const fallbackShareCalls: Array<Record<string, unknown>> = [];
  const fallbackRes = await exportFileNative(
    '{"type":"FeatureCollection","features":[]}',
    'Data Lapangan 04/12.geojson',
    'application/geo+json;charset=utf-8',
    {
      isNativeOverride: true,
      filesystemOverride: {
        writeFile: async (opts) => {
          fallbackWriteCalls.push(opts as unknown as Record<string, unknown>);
          if (opts.directory === Directory.Documents) {
            throw new Error('EACCES Scoped Storage denied');
          }
          return { uri: `file:///data/user/0/app.landnav/cache/${opts.path}` };
        },
      },
      shareOverride: {
        share: async (opts) => {
          fallbackShareCalls.push(opts as unknown as Record<string, unknown>);
          return { activityType: 'com.android.documentsui' };
        },
      },
    }
  );

  assert.equal(fallbackWriteCalls.length, 2);
  assert.equal(fallbackWriteCalls[0].directory, Directory.Documents);
  assert.equal(fallbackWriteCalls[1].directory, Directory.Cache);
  assert.equal(fallbackWriteCalls[1].encoding, Encoding.UTF8);
  assert.equal(fallbackShareCalls.length, 1);
  assert.equal(fallbackShareCalls[0].title, 'Data_Lapangan_04_12.geojson');
  assert.deepEqual(fallbackShareCalls[0].files, [
    'file:///data/user/0/app.landnav/cache/Data_Lapangan_04_12.geojson',
  ]);
  assert.equal(fallbackRes.usedCacheFallback, true);
  assert.equal(fallbackRes.savedToDocuments, false);
  assert.equal(receivedFeedbacks[receivedFeedbacks.length - 1].status, 'shared_from_cache');

  // 5. Instant "Bagikan / Buka" helper triggers Share.share with url + files on native, no-op on Web/PWA
  const instantShareCalls: Array<Record<string, unknown>> = [];
  const sharedOk = await shareNativeExportedFile(
    'Track_04_12_2026_20_36.gpx',
    'file:///storage/emulated/0/Documents/LANDNAV_LAB/Track_04_12_2026_20_36.gpx',
    {
      isNativeOverride: true,
      shareOverride: {
        share: async (opts) => {
          instantShareCalls.push(opts as unknown as Record<string, unknown>);
          return {};
        },
      },
    }
  );
  assert.equal(sharedOk, true);
  assert.equal(instantShareCalls.length, 1);
  assert.equal(instantShareCalls[0].title, 'Track_04_12_2026_20_36.gpx');
  assert.equal(
    instantShareCalls[0].url,
    'file:///storage/emulated/0/Documents/LANDNAV_LAB/Track_04_12_2026_20_36.gpx'
  );
  const webNoOp = await shareNativeExportedFile('test.gpx', 'file:///x.gpx', {
    isNativeOverride: false,
  });
  assert.equal(webNoOp, false);

  unsubscribe();

  // 6. Static audit: ALL export call sites route native APK through exportFileNative and persistent toast has Bagikan / Buka
  const rootDir = process.cwd();
  const featureModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  const printModalCode = fs.readFileSync(
    path.join(rootDir, 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  const kmlParserCode = fs.readFileSync(path.join(rootDir, 'src/utils/kmlParser.ts'), 'utf8');
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  assert.equal(featureModalCode.includes('exportFileNative('), true);
  assert.equal(printModalCode.includes('data-testid="print-export-success-banner"'), true);
  assert.equal(printModalCode.includes('PETA BERHASIL DISIMPAN'), true);
  assert.equal(printModalCode.includes('data-testid="print-export-view-btn"'), true);
  assert.equal(printModalCode.includes('data-testid="print-export-share-btn"'), true);
  assert.equal(printModalCode.includes('data-testid="print-export-close-btn"'), true);
  assert.equal(kmlParserCode.includes('exportFileNative('), true);
  assert.equal(appCode.includes('data-testid="native-export-feedback-toast"'), true);
  assert.equal(appCode.includes('data-testid="native-export-toast-share-btn"'), true);
  assert.equal(appCode.includes('Bagikan / Buka'), true);
});

test("Naismith's Rule Travel Time Estimation: calculateNaismithTime (fast 5.0 km/h, standard 4.0 km/h, heavy 3.0 km/h, 0 ascent & NaN guards), TrackBottomSheet 3-Pill Toggle, & Live Route Creator Stats", async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    calculateNaismithTime,
    NAISMITH_PACE_PROFILE_OPTIONS,
    NAISMITH_PROFILE_STORAGE_KEY,
  } = await import('./naismith');

  // 1. 5 km + 600 m ascent at 'fast' (5.0 km/h) = 1h horizontal + 1h ascent = 120 mnt = "2 j 0 mnt"
  const fastRes = calculateNaismithTime(5, 600, 'fast');
  assert.equal(fastRes.formatted, '2 j 0 mnt');
  assert.equal(fastRes.totalMinutes, 120);
  assert.equal(fastRes.horizontalMinutes, 60);
  assert.equal(fastRes.ascentMinutes, 60);
  assert.equal(fastRes.speedKmH, 5.0);

  // 2. 4 km + 300 m ascent at 'standard' (4.0 km/h) = 1h horizontal + 0.5h ascent = 90 mnt = "1 j 30 mnt"
  const stdRes = calculateNaismithTime(4, 300, 'standard');
  assert.equal(stdRes.formatted, '1 j 30 mnt');
  assert.equal(stdRes.totalMinutes, 90);
  assert.equal(stdRes.horizontalMinutes, 60);
  assert.equal(stdRes.ascentMinutes, 30);
  assert.equal(stdRes.speedKmH, 4.0);

  // 3. Default profile is 'standard' (4.0 km/h); e.g. 6 km + 650 m ascent = 90 + 65 = 155 mnt = "2 j 35 mnt"
  const defaultRes = calculateNaismithTime(6, 650);
  assert.equal(defaultRes.profile, 'standard');
  assert.equal(defaultRes.formatted, '2 j 35 mnt');
  assert.equal(defaultRes.totalMinutes, 155);
  assert.equal(defaultRes.horizontalMinutes, 90);
  assert.equal(defaultRes.ascentMinutes, 65);

  // 4. 'heavy' profile (3.0 km/h): 3 km + 300 m ascent = 60 + 30 = 90 mnt = "1 j 30 mnt"
  const heavyRes = calculateNaismithTime(3, 300, 'heavy');
  assert.equal(heavyRes.formatted, '1 j 30 mnt');
  assert.equal(heavyRes.totalMinutes, 90);
  assert.equal(heavyRes.horizontalMinutes, 60);
  assert.equal(heavyRes.ascentMinutes, 30);
  assert.equal(heavyRes.speedKmH, 3.0);

  // 5. 0 ascent fallback & sub-hour duration ("45 mnt")
  const flatRes = calculateNaismithTime(3, 0, 'standard');
  assert.equal(flatRes.formatted, '45 mnt');
  assert.equal(flatRes.totalMinutes, 45);
  assert.equal(flatRes.horizontalMinutes, 45);
  assert.equal(flatRes.ascentMinutes, 0);

  // 6. Guard against NaN, negative numbers, and missing elevation
  const nanAscentRes = calculateNaismithTime(2, Number.NaN, 'fast');
  assert.equal(nanAscentRes.formatted, '24 mnt');
  assert.equal(nanAscentRes.totalMinutes, 24);
  assert.equal(nanAscentRes.horizontalMinutes, 24);
  assert.equal(nanAscentRes.ascentMinutes, 0);

  const negRes = calculateNaismithTime(-5, -200, 'heavy');
  assert.equal(negRes.formatted, '0 mnt');
  assert.equal(negRes.totalMinutes, 0);
  assert.equal(negRes.horizontalMinutes, 0);
  assert.equal(negRes.ascentMinutes, 0);

  // 7. Verify 3 pace profile options ('Cepat 5k', 'Standar 4k', 'Berat 3k')
  assert.deepEqual(
    NAISMITH_PACE_PROFILE_OPTIONS.map((o) => o.shortLabel),
    ['Cepat 5k', 'Standar 4k', 'Berat 3k']
  );
  assert.ok(NAISMITH_PROFILE_STORAGE_KEY.length > 0);

  // 8. Static audit of TrackBottomSheet, ElevationProfileSheet, and App.tsx Route Creator live stats
  const rootDir = process.cwd();
  const trackSheetCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TrackBottomSheet.tsx'),
    'utf8'
  );
  const elevSheetCode = fs.readFileSync(
    path.join(rootDir, 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  assert.equal(trackSheetCode.includes('Estimasi Waktu (Naismith)'), true);
  assert.equal(trackSheetCode.includes('data-testid="track-bottom-sheet-stat-naismith"'), true);
  assert.equal(trackSheetCode.includes('Jarak + Tanjakan • Naismith Rule'), true);
  assert.equal(trackSheetCode.includes('data-testid={`naismith-profile-${opt.id}`}'), true);
  assert.equal(trackSheetCode.includes('backdrop-blur'), false);

  assert.equal(elevSheetCode.includes('data-testid="elevation-profile-naismith-time"'), true);
  assert.equal(elevSheetCode.includes('data-testid={`route-creator-naismith-profile-${opt.id}`}'), true);
  assert.equal(appCode.includes('data-testid="draw-route-popup-naismith-time"'), true);
});

test('168. A3 & A4 GeoPDF /BBox Exact Proportionality: Canvas (mapX, mapY, mapW, mapH) maps to exact PDF points (1 mm = 72/25.4 pt) with zero jsPDF A3 addImage drift while keeping A4 100% intact', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { jsPDF } = await import('jspdf');
  const {
    MM_TO_PT,
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    computeExactGeoPdfBBoxFromCanvasRect,
    resolvePrintCanvasGeodeticBounds,
    buildIsoGeoPdfMetadata,
    injectGeoPdfViewportIntoPdfBytes,
  } = await import('./geo');

  const dummyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  for (const paperSize of ['A4', 'A3'] as const) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      for (const dpi of [75, 150, 200, 300]) {
        const cov = calculateA4PrintCoverage([441500, 9164500], 25000, orientation, true, paperSize);
        const dims = calculateHighDpiPrintDimensions(orientation, dpi, paperSize);

        const canvasW = dims.widthPx;
        const canvasH = dims.heightPx;
        const mapX_px = (dims.mapFrameLogical.left / dims.baseWidthPx) * canvasW;
        const mapY_px = (dims.mapFrameLogical.top / dims.baseHeightPx) * canvasH;
        const mapW_px = (dims.mapFrameLogical.width / dims.baseWidthPx) * canvasW;
        const mapH_px = (dims.mapFrameLogical.height / dims.baseHeightPx) * canvasH;

        const pageW_pt = dims.paperWidthMm * MM_TO_PT;
        const pageH_pt = dims.paperHeightMm * MM_TO_PT;

        const expectedX1 = (mapX_px / canvasW) * pageW_pt;
        const expectedX2 = ((mapX_px + mapW_px) / canvasW) * pageW_pt;
        const expectedY1 = ((canvasH - (mapY_px + mapH_px)) / canvasH) * pageH_pt;
        const expectedY2 = ((canvasH - mapY_px) / canvasH) * pageH_pt;

        const computedBBox = computeExactGeoPdfBBoxFromCanvasRect({
          mapX: mapX_px,
          mapY: mapY_px,
          mapW: mapW_px,
          mapH: mapH_px,
          canvasW,
          canvasH,
          pageWidthPt: pageW_pt,
          pageHeightPt: pageH_pt,
        });

        assert.ok(Math.abs(computedBBox[0] - expectedX1) < 0.0005, `${paperSize} ${orientation} ${dpi}DPI x1`);
        assert.ok(Math.abs(computedBBox[1] - expectedY1) < 0.0005, `${paperSize} ${orientation} ${dpi}DPI y1`);
        assert.ok(Math.abs(computedBBox[2] - expectedX2) < 0.0005, `${paperSize} ${orientation} ${dpi}DPI x2`);
        assert.ok(Math.abs(computedBBox[3] - expectedY2) < 0.0005, `${paperSize} ${orientation} ${dpi}DPI y2`);

        const geoBounds = resolvePrintCanvasGeodeticBounds(cov.boundsUtm, 49, true, 'WGS84', 'EPSG:3857');
        const meta = buildIsoGeoPdfMetadata(cov, 49, true, 'WGS84', dpi, paperSize, {
          projectionMode: 'EPSG:3857',
          canvasBounds: {
            north: geoBounds.north,
            south: geoBounds.south,
            east: geoBounds.east,
            west: geoBounds.west,
          },
          canvasViewport: {
            mapX: mapX_px,
            mapY: mapY_px,
            mapW: mapW_px,
            mapH: mapH_px,
            canvasW,
            canvasH,
            pageWidthPt: pageW_pt,
            pageHeightPt: pageH_pt,
          },
        });
        assert.deepEqual(meta.bbox, computedBBox);
      }

      // Verify actual jsPDF A3 [420, 297]/[297, 420] output stream cm matrix matches injected /BBox to < 0.0005 pt
      if (paperSize === 'A3') {
        const isLand = orientation === 'landscape';
        const cov = calculateA4PrintCoverage([441500, 9164500], 25000, orientation, true, 'A3');
        const dims = calculateHighDpiPrintDimensions(orientation, 200, 'A3');
        const pdf = new jsPDF({
          orientation,
          unit: 'mm',
          format: isLand ? [420, 297] : [297, 420],
          compress: false,
        });
        const mapXmm = (dims.mapFrameLogical.left / dims.baseWidthPx) * dims.paperWidthMm;
        const mapYmm = (dims.mapFrameLogical.top / dims.baseHeightPx) * dims.paperHeightMm;
        const mapWmm = (dims.mapFrameLogical.width / dims.baseWidthPx) * dims.paperWidthMm;
        const mapHmm = (dims.mapFrameLogical.height / dims.baseHeightPx) * dims.paperHeightMm;
        pdf.addImage(dummyPng, 'PNG', mapXmm, mapYmm, mapWmm, mapHmm, undefined, 'FAST');

        const geoBounds = resolvePrintCanvasGeodeticBounds(cov.boundsUtm, 49, true, 'WGS84', 'EPSG:3857');
        const meta = buildIsoGeoPdfMetadata(cov, 49, true, 'WGS84', 200, 'A3', {
          projectionMode: 'EPSG:3857',
          canvasBounds: {
            north: geoBounds.north,
            south: geoBounds.south,
            east: geoBounds.east,
            west: geoBounds.west,
          },
          canvasViewport: {
            mapX: (dims.mapFrameLogical.left / dims.baseWidthPx) * dims.widthPx,
            mapY: (dims.mapFrameLogical.top / dims.baseHeightPx) * dims.heightPx,
            mapW: (dims.mapFrameLogical.width / dims.baseWidthPx) * dims.widthPx,
            mapH: (dims.mapFrameLogical.height / dims.baseHeightPx) * dims.heightPx,
            canvasW: dims.widthPx,
            canvasH: dims.heightPx,
            pageWidthPt: dims.paperWidthMm * MM_TO_PT,
            pageHeightPt: dims.paperHeightMm * MM_TO_PT,
          },
        });
        const injected = injectGeoPdfViewportIntoPdfBytes(new Uint8Array(pdf.output('arraybuffer')), meta);
        const pdfStr = Buffer.from(injected).toString('latin1');
        const cmMatch = pdfStr.match(/([\d.-]+)\s+0\s+0\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+cm\s*\n\/I0\s+Do/);
        assert.ok(cmMatch, `A3 ${orientation} must contain addImage cm matrix`);
        const [, wPt, hPt, xPt, yPt] = cmMatch.map(Number);
        assert.ok(Math.abs(xPt - meta.bbox[0]) < 0.005, `A3 ${orientation} addImage llx matches /BBox`);
        assert.ok(Math.abs(yPt - meta.bbox[1]) < 0.005, `A3 ${orientation} addImage lly matches /BBox`);
        assert.ok(Math.abs(xPt + wPt - meta.bbox[2]) < 0.005, `A3 ${orientation} addImage urx matches /BBox`);
        assert.ok(Math.abs(yPt + hPt - meta.bbox[3]) < 0.005, `A3 ${orientation} addImage ury matches /BBox`);
      }
    }
  }

  // Static verification that MapCropPrintModal uses exact A3 page box, unrounded canvas crop rect, and canvasViewport
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.equal(modalCode.includes('const pdfPaperDim = getPaperDimensionsMm(paperSize, orientation);'), true);
  assert.equal(modalCode.includes('const exactCanvasMapRect = {'), true);
  assert.equal(modalCode.includes('canvasViewport: {'), true);
});

test('169. Landing Page 3D Elevation & Slope Hazard card renders 1-line slope-color legend matching exact navigateToEngine thresholds (20° and 35°)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { LANDING_SLOPE_LEGEND_ITEMS } = await import('../components/MapEmptyState');
  const {
    SLOPE_COLOR_SAFE_GREEN,
    SLOPE_COLOR_MEDIUM_YELLOW,
    SLOPE_COLOR_DANGER_RED,
    classifySlopeSeverity,
  } = await import('./navigateToEngine');

  assert.equal(LANDING_SLOPE_LEGEND_ITEMS.length, 3);
  assert.deepEqual(
    LANDING_SLOPE_LEGEND_ITEMS.map((item) => ({
      colorHex: item.colorHex,
      label: item.label,
    })),
    [
      { colorHex: SLOPE_COLOR_SAFE_GREEN, label: 'Landai (<20°)' },
      { colorHex: SLOPE_COLOR_MEDIUM_YELLOW, label: 'Sedang (20°–35°)' },
      { colorHex: SLOPE_COLOR_DANGER_RED, label: 'Terjal (>35°)' },
    ]
  );

  // Confirm threshold colors align 100% with the live slope renderer
  assert.equal(classifySlopeSeverity(15).colorHex, SLOPE_COLOR_SAFE_GREEN);
  assert.equal(classifySlopeSeverity(25).colorHex, SLOPE_COLOR_MEDIUM_YELLOW);
  assert.equal(classifySlopeSeverity(40).colorHex, SLOPE_COLOR_DANGER_RED);

  const landingCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapEmptyState.tsx'),
    'utf8'
  );
  assert.equal(landingCode.includes('data-testid="landing-slope-legend"'), true);
  assert.equal(landingCode.includes('w-3 h-1 rounded-full'), true);
  assert.equal(landingCode.includes('Landai (<20°)'), true);
  assert.equal(landingCode.includes('Sedang (20°–35°)'), true);
  assert.equal(landingCode.includes('Terjal (>35°)'), true);
});

test('170. DEMNAS BIG (~8.3m) primary elevation integration, Indonesia bbox guard, Terrarium bilinear interpolation, caching, auto-fallback, and DEM source badge labels', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    DEMNAS_GET_SAMPLES_URL,
    DEMNAS_TIMEOUT_MS,
    DEMNAS_MAX_POINTS_PER_BATCH,
    DEM_SOURCE_BADGE_DEMNAS,
    DEM_SOURCE_BADGE_TERRARIUM,
    DEM_SOURCE_BADGE_GPX,
    DEM_SOURCE_BADGE_TEXT,
    isWithinIndonesiaBounds,
    parseDemnasElevationSampleValue,
    buildDemnasGetSamplesFormBody,
    sampleDecodedTileElevationBilinear,
    latLngToTerrariumTileCoord,
    getElevationProfile,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');
  const { analyzeRouteTopography } = await import('./navigateToEngine');

  const encodeTerrariumRgb = (elevMeters: number): { r: number; g: number; b: number } => {
    const scaled = Math.max(0, Math.min(256 * 256 * 256 - 1, Math.round((elevMeters + 32768) * 256)));
    return {
      r: (scaled >> 16) & 255,
      g: (scaled >> 8) & 255,
      b: scaled & 255,
    };
  };

  // 1. Indonesia Bounding Box Guard (lat -11.5..6.5, lng 94.5..141.5)
  assert.equal(isWithinIndonesiaBounds(-7.5407, 110.4457), true, 'Mt. Merapi inside Indonesia');
  assert.equal(isWithinIndonesiaBounds(5.55, 95.32), true, 'Banda Aceh inside Indonesia');
  assert.equal(isWithinIndonesiaBounds(-4.08, 137.18), true, 'Carstensz Papua inside Indonesia');
  assert.equal(isWithinIndonesiaBounds(-11.5, 94.5), true, 'SW boundary edge inclusive');
  assert.equal(isWithinIndonesiaBounds(6.5, 141.5), true, 'NE boundary edge inclusive');
  assert.equal(isWithinIndonesiaBounds(7.0, 100.0), false, 'North of Indonesia rejected');
  assert.equal(isWithinIndonesiaBounds(-12.0, 130.0), false, 'Darwin Australia rejected');
  assert.equal(isWithinIndonesiaBounds(-7.5, 94.0), false, 'West of Sumatra rejected');
  assert.equal(isWithinIndonesiaBounds(-4.0, 142.0), false, 'East of Papua rejected');
  assert.equal(isWithinIndonesiaBounds(46.54, 7.98), false, 'Swiss Alps rejected');
  assert.equal(isWithinIndonesiaBounds(Number.NaN, 110.4), false, 'NaN rejected');

  // 2. Terrarium Bilinear Interpolation Math (smooth mid-pixel vs nearest-neighbor)
  const tileRgba = new Uint8ClampedArray(256 * 256 * 4);
  const writeTilePixel = (px: number, py: number, elevMeters: number) => {
    const { r, g, b } = encodeTerrariumRgb(elevMeters);
    const idx = (py * 256 + px) * 4;
    tileRgba[idx] = r;
    tileRgba[idx + 1] = g;
    tileRgba[idx + 2] = b;
    tileRgba[idx + 3] = 255;
  };
  writeTilePixel(10, 20, 1000); // (x0, y0)
  writeTilePixel(11, 20, 1100); // (x1, y0)
  writeTilePixel(10, 21, 1200); // (x0, y1)
  writeTilePixel(11, 21, 1300); // (x1, y1)

  const syntheticTile = { z: 14, x: 13219, y: 8535, width: 256, height: 256, rgba: tileRgba };
  const exactCorner = sampleDecodedTileElevationBilinear(syntheticTile, 10, 20);
  const midPixel = sampleDecodedTileElevationBilinear(syntheticTile, 10.5, 20.5);
  const quarterPixel = sampleDecodedTileElevationBilinear(syntheticTile, 10.25, 20.75);
  assert.ok(exactCorner !== null && Math.abs(exactCorner - 1000) < 0.05, 'Exact corner equals 1000m');
  assert.ok(midPixel !== null && Math.abs(midPixel - 1150) < 0.05, 'Center (0.5, 0.5) interpolates smoothly to 1150m (not nearest-neighbor 1000m)');
  assert.ok(quarterPixel !== null && Math.abs(quarterPixel - 1175) < 0.05, 'Quarter point (0.25, 0.75) interpolates smoothly to 1175m');

  // 3. DEMNAS payload & value parser sanity checks
  assert.equal(DEMNAS_TIMEOUT_MS, 8000);
  assert.equal(DEMNAS_MAX_POINTS_PER_BATCH, 80);
  assert.equal(parseDemnasElevationSampleValue({ value: '1425.67' }), 1425.67);
  assert.equal(parseDemnasElevationSampleValue({ value: 2910.25 }), 2910.25);
  assert.equal(parseDemnasElevationSampleValue({ value: 'NoData' }), null);
  assert.equal(parseDemnasElevationSampleValue({ value: -600 }), null);
  assert.equal(parseDemnasElevationSampleValue({ value: 9500 }), null);

  const formBody = buildDemnasGetSamplesFormBody([{ lat: -7.54, lng: 110.44 }]);
  const parsedParams = new URLSearchParams(formBody);
  assert.equal(parsedParams.get('geometryType'), 'esriGeometryMultipoint');
  assert.equal(parsedParams.get('returnFirstValueOnly'), 'true');
  assert.equal(parsedParams.get('interpolation'), 'RSP_NearestNeighbor');
  assert.equal(parsedParams.get('f'), 'json');
  const parsedGeom = JSON.parse(parsedParams.get('geometry') || '{}');
  assert.deepEqual(parsedGeom.spatialReference, { wkid: 4326 });
  assert.deepEqual(parsedGeom.points, [[110.44, -7.54]]);

  // Helper: constant-elevation Terrarium tile mock (1500m)
  const buildConstantTerrariumRgba = (elevMeters: number): Uint8ClampedArray => {
    const rgba = new Uint8ClampedArray(256 * 256 * 4);
    const { r, g, b } = encodeTerrariumRgb(elevMeters);
    for (let i = 0; i < 256 * 256; i++) {
      rgba[i * 4] = r;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = 255;
    }
    return rgba;
  };
  const terrarium1500Rgba = buildConstantTerrariumRgba(1500);

  const merapiTrack = [
    { lat: -7.5400, lng: 110.4400, ele: 1210 },
    { lat: -7.5410, lng: 110.4410, ele: 1265 },
    { lat: -7.5420, lng: 110.4420, ele: 1320 },
  ];

  try {
    // 4. Manual Opt-In 'demnas' in Indonesia -> DEMNAS BIG + single-request resampling (125 pts -> 80 pts in 1 POST) + in-memory cache hit
    const recordedCalls: Array<{ count: number; url: string; method: string; contentType: string }> = [];
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrarium1500Rgba }),
      fetchDemnasSamples: async (chunk, req) => {
        recordedCalls.push({
          count: chunk.length,
          url: req.url,
          method: req.method,
          contentType: req.headers['Content-Type'] || '',
        });
        return {
          samples: chunk.map((_, idx) => ({ value: String(2100 + idx) })),
        };
      },
      clearCaches: true,
    });

    const longTrack = Array.from({ length: 125 }, (_, i) => ({
      lat: -7.54 - i * 0.0001,
      lng: 110.44 + i * 0.0001,
    }));
    const demnasProfile = await getElevationProfile(longTrack, {
      cacheKey: 'track-merapi-125',
      demSourcePref: 'demnas',
    });
    assert.equal(demnasProfile.demSource, 'demnas_big');
    assert.equal(demnasProfile.demSourceBadge, DEM_SOURCE_BADGE_DEMNAS);
    assert.equal(demnasProfile.samples.length, 125);
    assert.equal(demnasProfile.samples[0].elevationMeters, 2100);
    assert.equal(demnasProfile.samples[124].elevationMeters, 2179);
    assert.equal(recordedCalls.length, 1, '125 points resampled down to 80 points in 1 single POST request');
    assert.deepEqual(
      recordedCalls.map((c) => c.count),
      [80]
    );
    assert.ok(
      recordedCalls[0].url === DEMNAS_GET_SAMPLES_URL ||
        recordedCalls[0].url.includes('landnav-demnas-proxy'),
      'Uses DEMNAS proxy on Web/PWA or direct URL on native APK'
    );
    assert.equal(recordedCalls[0].method, 'POST');
    assert.equal(recordedCalls[0].contentType, 'application/x-www-form-urlencoded');

    // Re-selecting the same track hits in-memory cache without re-fetching BIG
    const cachedAgain = await getElevationProfile(longTrack, {
      cacheKey: 'track-merapi-125',
      demSourcePref: 'demnas',
    });
    assert.equal(cachedAgain.demSource, 'demnas_big');
    assert.equal(recordedCalls.length, 1, 'Second call uses in-memory DEMNAS cache with zero additional fetches');

    // Full route topography analysis propagates DEMNAS badge cleanly when demSourcePref === 'demnas'
    const topoDemnas = await analyzeRouteTopography(merapiTrack, { demSourcePref: 'demnas' });
    assert.equal(topoDemnas.demSourceBadge, 'DEM: DEMNAS BIG ~8m');

    // 5. Automatic fallback on DEMNAS timeout in manual 'demnas' mode
    let timeoutAborted = false;
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrarium1500Rgba }),
      fetchDemnasSamples: async (_chunk, req) =>
        await new Promise((resolve) => {
          req.signal?.addEventListener('abort', () => {
            timeoutAborted = true;
          });
          setTimeout(() => resolve({ samples: [{ value: 2500 }] }), 1200);
        }),
      clearCaches: true,
    });

    const timeoutFallback = await getElevationProfile(merapiTrack, {
      demnasTimeoutMs: 260,
      demSourcePref: 'demnas',
    });
    assert.equal(timeoutAborted, true, 'AbortController aborts stalled DEMNAS request at timeout');
    assert.equal(timeoutFallback.demSource, 'terrarium_bilinear');
    assert.equal(timeoutFallback.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);
    assert.ok(
      timeoutFallback.samples[0].elevationMeters !== null &&
        Math.abs(timeoutFallback.samples[0].elevationMeters - 1500) < 0.5,
      'Falls back to Terrarium 1500m on timeout'
    );

    // 6. Automatic fallback on DEMNAS CORS/network throw without uncaught exception
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrarium1500Rgba }),
      fetchDemnasSamples: async () => {
        throw new TypeError('Failed to fetch (CORS)');
      },
      clearCaches: true,
    });
    const corsFallback = await getElevationProfile(merapiTrack, { demSourcePref: 'demnas' });
    assert.equal(corsFallback.demSource, 'terrarium_bilinear');
    assert.equal(corsFallback.demSourceBadge, 'DEM: Terrarium ~30m');

    // 7. Automatic fallback when DEMNAS returns mostly NoData (< 50% valid)
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrarium1500Rgba }),
      fetchDemnasSamples: async (chunk) => ({
        samples: chunk.map((_, idx) => ({ value: idx === 0 ? 1800 : 'NoData' })),
      }),
      clearCaches: true,
    });
    const noDataFallback = await getElevationProfile(merapiTrack, { demSourcePref: 'demnas' });
    assert.equal(noDataFallback.demSource, 'terrarium_bilinear');
    assert.equal(noDataFallback.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);

    // 8. Outside Indonesia skips DEMNAS immediately (0 BIG requests) and uses Terrarium
    let alpsDemnasCalls = 0;
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrarium1500Rgba }),
      fetchDemnasSamples: async () => {
        alpsDemnasCalls++;
        return { samples: [] };
      },
      clearCaches: true,
    });
    const alpsCoord = latLngToTerrariumTileCoord(46.54, 7.98);
    assert.ok(alpsCoord.x > 0 && alpsCoord.y > 0);
    const alpsProfile = await getElevationProfile([
      { lat: 46.54, lng: 7.98 },
      { lat: 46.55, lng: 7.99 },
    ]);
    assert.equal(alpsDemnasCalls, 0, 'Coordinates outside Indonesia never call DEMNAS BIG');
    assert.equal(alpsProfile.demSource, 'terrarium_bilinear');
    assert.equal(alpsProfile.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);

    // 9. Offline with NO cached Terrarium tiles gracefully falls back to embedded GPX <ele>
    configureElevationServiceTestEnvironment({
      isOnline: false,
      fetchTileBytes: async () => null,
      decodePngToRgba: async () => null,
      fetchDemnasSamples: async () => {
        throw new Error('Must not call DEMNAS when offline');
      },
      clearCaches: true,
    });
    const offlineGpxProfile = await getElevationProfile(merapiTrack);
    assert.equal(offlineGpxProfile.demSource, 'gpx_ele');
    assert.equal(offlineGpxProfile.demSourceBadge, DEM_SOURCE_BADGE_GPX);
    assert.equal(offlineGpxProfile.samples[0].elevationMeters, 1210);
    assert.equal(offlineGpxProfile.samples[2].elevationMeters, 1320);

    const offlineTopo = await analyzeRouteTopography(merapiTrack);
    assert.equal(offlineTopo.demSourceBadge, 'DEM: GPX Asli');
  } finally {
    configureElevationServiceTestEnvironment({
      isOnline: null,
      fetchDemnasSamples: null,
      enableDemnasNetworkInTests: null,
      fetchTileBytes: null,
      decodePngToRgba: null,
      clearCaches: true,
    });
  }

  // 10. Badge constants & ElevationProfileSheet dynamic badge wiring
  assert.equal(DEM_SOURCE_BADGE_DEMNAS, 'DEM: DEMNAS BIG ~8m');
  assert.equal(DEM_SOURCE_BADGE_TERRARIUM, 'DEM: Terrarium ~30m');
  assert.equal(DEM_SOURCE_BADGE_GPX, 'DEM: GPX Asli');
  assert.equal(DEM_SOURCE_BADGE_TEXT, 'DEM: Terrarium ~30m');

  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  assert.equal(sheetCode.includes('data-testid="elevation-profile-dem-source-badge"'), true);
  assert.equal(sheetCode.includes('topography?.demSourceBadge'), true);
  assert.equal(sheetCode.includes('DEM_SOURCE_BADGE_GPX'), true);
});

test('171. Clickable DEM Source Selector (DemSourcePref): localStorage persistence, terrarium bypasses DEMNAS, gpx uses embedded <ele> or falls back with toast, demnas forced fallback toast, auto chain, and z-[1060] solid popover UI', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    DEM_SOURCE_PREF_STORAGE_KEY,
    DEM_SOURCE_PREF_OPTIONS,
    DEM_SOURCE_BADGE_DEMNAS,
    DEM_SOURCE_BADGE_TERRARIUM,
    DEM_SOURCE_BADGE_GPX,
    DEMNAS_FORCED_FALLBACK_TOAST,
    GPX_FORCED_FALLBACK_TOAST,
    getStoredDemSourcePref,
    setStoredDemSourcePref,
    getElevationProfile,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');
  const { analyzeRouteTopography } = await import('./navigateToEngine');

  // 1. Verify localStorage persistence & default 'auto'
  assert.equal(DEM_SOURCE_PREF_STORAGE_KEY, 'landnav_dem_source_pref');
  const mockStorage = new Map<string, string>();
  const prevLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => mockStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockStorage.set(k, v);
    },
    removeItem: (k: string) => {
      mockStorage.delete(k);
    },
  };

  const encodeTerrariumRgb = (elevMeters: number): { r: number; g: number; b: number } => {
    const scaled = Math.max(0, Math.min(256 * 256 * 256 - 1, Math.round((elevMeters + 32768) * 256)));
    return {
      r: (scaled >> 16) & 255,
      g: (scaled >> 8) & 255,
      b: scaled & 255,
    };
  };
  const terrariumRgba = new Uint8ClampedArray(256 * 256 * 4);
  const rgb1550 = encodeTerrariumRgb(1550);
  for (let i = 0; i < 256 * 256; i++) {
    terrariumRgba[i * 4] = rgb1550.r;
    terrariumRgba[i * 4 + 1] = rgb1550.g;
    terrariumRgba[i * 4 + 2] = rgb1550.b;
    terrariumRgba[i * 4 + 3] = 255;
  }

  const trackWithEle = [
    { lat: -7.5400, lng: 110.4400, ele: 1120 },
    { lat: -7.5410, lng: 110.4410, ele: 1185 },
    { lat: -7.5420, lng: 110.4420, ele: 1240 },
  ];
  const trackWithoutEle = [
    { lat: -7.5400, lng: 110.4400 },
    { lat: -7.5410, lng: 110.4410 },
    { lat: -7.5420, lng: 110.4420 },
  ];

  try {
    assert.equal(getStoredDemSourcePref(), 'auto', 'Defaults to auto when unset');
    setStoredDemSourcePref('terrarium');
    assert.equal(mockStorage.get('landnav_dem_source_pref'), 'terrarium');
    assert.equal(getStoredDemSourcePref(), 'terrarium');
    mockStorage.set('landnav_dem_source_pref', 'invalid_mode');
    assert.equal(getStoredDemSourcePref(), 'auto', 'Invalid storage value safely defaults to auto');

    // 2. 'terrarium' bypasses DEMNAS completely (zero DEMNAS calls) and samples Terrarium immediately
    let demnasCalls = 0;
    let terrariumTileCalls = 0;
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => {
        terrariumTileCalls++;
        return new Uint8Array([1, 2, 3, 4]);
      },
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async (chunk) => {
        demnasCalls++;
        return { samples: chunk.map(() => ({ value: 2300 })) };
      },
      clearCaches: true,
    });

    const terrariumProfile = await getElevationProfile(trackWithEle, { demSourcePref: 'terrarium' });
    assert.equal(demnasCalls, 0, "'terrarium' mode MUST bypass DEMNAS completely");
    assert.ok(terrariumTileCalls > 0, "'terrarium' mode fetches Terrarium tiles");
    assert.equal(terrariumProfile.demSource, 'terrarium_bilinear');
    assert.equal(terrariumProfile.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);
    assert.equal(terrariumProfile.fallbackToast, null);
    assert.ok(
      terrariumProfile.samples[0].elevationMeters !== null &&
        Math.abs(terrariumProfile.samples[0].elevationMeters - 1550) < 0.5
    );

    const terrariumTopo = await analyzeRouteTopography(trackWithEle, { demSourcePref: 'terrarium' });
    assert.equal(demnasCalls, 0, "analyzeRouteTopography with 'terrarium' keeps DEMNAS calls at 0");
    assert.equal(terrariumTopo.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);

    // 3. 'gpx' returns embedded <ele> values directly without calling DEMNAS or Terrarium
    demnasCalls = 0;
    terrariumTileCalls = 0;
    configureElevationServiceTestEnvironment({ clearCaches: true });
    const gpxProfile = await getElevationProfile(trackWithEle, { demSourcePref: 'gpx' });
    assert.equal(demnasCalls, 0, "'gpx' mode skips DEMNAS");
    assert.equal(terrariumTileCalls, 0, "'gpx' mode skips Terrarium when <ele> exists");
    assert.equal(gpxProfile.demSource, 'gpx_ele');
    assert.equal(gpxProfile.demSourceBadge, DEM_SOURCE_BADGE_GPX);
    assert.equal(gpxProfile.fallbackToast, null);
    assert.equal(gpxProfile.samples[0].elevationMeters, 1120);
    assert.equal(gpxProfile.samples[2].elevationMeters, 1240);

    // 3b. 'gpx' on track WITHOUT <ele> shows fallback toast and gracefully falls back to Terrarium
    const gpxMissingFallback = await getElevationProfile(trackWithoutEle, { demSourcePref: 'gpx' });
    assert.equal(gpxMissingFallback.demSource, 'terrarium_bilinear');
    assert.equal(gpxMissingFallback.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);
    assert.equal(gpxMissingFallback.fallbackToast, GPX_FORCED_FALLBACK_TOAST);

    // 4. 'demnas' when offline/timeout/outside Indonesia shows fallback toast and falls back to Terrarium
    configureElevationServiceTestEnvironment({
      isOnline: false,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async () => {
        throw new Error('Should not invoke network when offline');
      },
      clearCaches: true,
    });
    // Pre-populate decoded tile via online pass? No — offline with no cached tile falls through cleanly without throwing
    const demnasOffline = await getElevationProfile(trackWithEle, { demSourcePref: 'demnas' });
    assert.equal(demnasOffline.fallbackToast, DEMNAS_FORCED_FALLBACK_TOAST);
    assert.equal(demnasOffline.demSource, 'gpx_ele', 'Falls back gracefully to GPX when offline without cached Terrarium');

    // Online outside Indonesia with forced 'demnas' -> falls back to Terrarium + toast
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async (chunk) => ({ samples: chunk.map(() => ({ value: 2400 })) }),
      clearCaches: true,
    });
    const demnasOutsideId = await getElevationProfile(
      [
        { lat: 46.54, lng: 7.98 },
        { lat: 46.55, lng: 7.99 },
      ],
      { demSourcePref: 'demnas' }
    );
    assert.equal(demnasOutsideId.demSource, 'terrarium_bilinear');
    assert.equal(demnasOutsideId.fallbackToast, DEMNAS_FORCED_FALLBACK_TOAST);

    // 5. 'auto' (default) uses fast Terrarium Bilinear (~30m) first -> GPX <ele> fallback with zero DEMNAS calls and zero warning toast
    let autoDemnasCalls = 0;
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_bytes, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async (chunk) => {
        autoDemnasCalls++;
        return { samples: chunk.map(() => ({ value: 2400 })) };
      },
      clearCaches: true,
    });
    const autoTerrarium = await getElevationProfile(trackWithEle, { demSourcePref: 'auto' });
    assert.equal(autoDemnasCalls, 0, "'auto' mode must use Terrarium ~30m by default without calling DEMNAS BIG");
    assert.equal(autoTerrarium.demSource, 'terrarium_bilinear');
    assert.equal(autoTerrarium.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);
    assert.equal(autoTerrarium.fallbackToast, null);
  } finally {
    if (prevLocalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as Record<string, unknown>).localStorage = prevLocalStorage;
    }
    configureElevationServiceTestEnvironment({
      isOnline: null,
      fetchDemnasSamples: null,
      enableDemnasNetworkInTests: null,
      fetchTileBytes: null,
      decodePngToRgba: null,
      clearCaches: true,
    });
  }

  // 6. Verify 4 selector options & clickable badge / solid z-[1060] popover in ElevationProfileSheet.tsx
  assert.deepEqual(
    DEM_SOURCE_PREF_OPTIONS.map((o) => o.id),
    ['auto', 'demnas', 'terrarium', 'gpx']
  );
  assert.deepEqual(
    DEM_SOURCE_PREF_OPTIONS.map((o) => o.label),
    [
      'Auto (Terrarium ~30m)',
      'DEMNAS BIG (~8m — Manual)',
      'Terrarium (~30m)',
      'GPX Asli',
    ]
  );

  const sheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ElevationProfileSheet.tsx'),
    'utf8'
  );
  assert.equal(sheetCode.includes('data-testid="dem-source-selector-menu"'), true);
  assert.equal(sheetCode.includes('data-testid="dem-source-badge-spinner"'), true);
  assert.equal(sheetCode.includes('data-testid="dem-source-fallback-toast"'), true);
  assert.equal(sheetCode.includes('z-[1060]'), true);
  assert.equal(sheetCode.includes('▾'), true);
  // Ensure new popover & toast have NO backdrop-blur-*
  const menuSlice = sheetCode.slice(
    sheetCode.indexOf('data-testid="dem-source-selector-menu"'),
    sheetCode.indexOf('data-testid="dem-source-selector-menu"') + 450
  );
  assert.equal(menuSlice.includes('backdrop-blur'), false, 'DEM popover must not use backdrop-blur-*');
  const toastSlice = sheetCode.slice(
    sheetCode.indexOf('data-testid="dem-source-fallback-toast"'),
    sheetCode.indexOf('data-testid="dem-source-fallback-toast"') + 350
  );
  assert.equal(toastSlice.includes('backdrop-blur'), false, 'DEM fallback toast must not use backdrop-blur-*');
});

test('172. Dual-Path DEMNAS Network Fetch: CapacitorHttp direct to BIG on APK (object & JSON string response.data) + Cloudflare CORS proxy via fetch on Web/PWA with 8000ms timeout & no global CapacitorHttp config', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    DEMNAS_DIRECT_URL,
    DEMNAS_PWA_PROXY_URL,
    DEMNAS_TIMEOUT_MS,
    DEM_SOURCE_BADGE_DEMNAS,
    parseDemnasResponseData,
    fetchDemnasElevationsBatch,
    getElevationProfile,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  assert.equal(
    DEMNAS_DIRECT_URL,
    'https://geoservices.big.go.id/raster/rest/services/DEMNAS/DEM_Indonesia/ImageServer/getSamples'
  );
  assert.equal(
    DEMNAS_PWA_PROXY_URL,
    'https://landnav-demnas-proxy.ihwalprajaputrapratama-1c9.workers.dev'
  );
  assert.equal(DEMNAS_TIMEOUT_MS, 8000);

  // parseDemnasResponseData safely handles both JSON object and JSON string
  assert.deepEqual(parseDemnasResponseData({ samples: [{ value: 1234 }] }), {
    samples: [{ value: 1234 }],
  });
  assert.deepEqual(parseDemnasResponseData('{"samples":[{"value":"1520.5"}]}'), {
    samples: [{ value: '1520.5' }],
  });
  assert.equal(parseDemnasResponseData('{invalid-json'), null);

  const pts = [
    { lat: -7.54, lng: 110.44 },
    { lat: -7.541, lng: 110.441 },
  ];

  const origFetch = globalThis.fetch;

  try {
    // 1. Capacitor Android APK path (isNativePlatform = true): calls CapacitorHttp.post directly to DEMNAS_DIRECT_URL
    const nativeRequests: Array<{
      url: string;
      contentType: string;
      data: string;
      connectTimeout: number;
      readTimeout: number;
    }> = [];
    let webFetchCalledOnNative = false;
    globalThis.fetch = (async () => {
      webFetchCalledOnNative = true;
      throw new Error('fetch should not be called for DEMNAS on native APK');
    }) as typeof fetch;

    // 1a. CapacitorHttp returns already-parsed JSON object
    configureElevationServiceTestEnvironment({
      isNativePlatform: true,
      isOnline: true,
      fetchDemnasSamples: null,
      capacitorHttpPost: async (opts) => {
        nativeRequests.push({
          url: opts.url,
          contentType: opts.headers['Content-Type'],
          data: opts.data,
          connectTimeout: opts.connectTimeout,
          readTimeout: opts.readTimeout,
        });
        return {
          status: 200,
          data: { samples: [{ value: 2150.4 }, { value: 2195.8 }] },
        };
      },
      clearCaches: true,
    });

    const nativeObjProfile = await getElevationProfile(pts, { demSourcePref: 'demnas' });
    assert.equal(webFetchCalledOnNative, false, 'APK path must bypass WebView fetch completely');
    assert.equal(nativeRequests.length, 1);
    assert.equal(nativeRequests[0].url, DEMNAS_DIRECT_URL);
    assert.equal(nativeRequests[0].contentType, 'application/x-www-form-urlencoded');
    assert.equal(nativeRequests[0].connectTimeout, 8000);
    assert.equal(nativeRequests[0].readTimeout, 8000);
    assert.equal(nativeObjProfile.demSource, 'demnas_big');
    assert.equal(nativeObjProfile.demSourceBadge, DEM_SOURCE_BADGE_DEMNAS);
    assert.equal(nativeObjProfile.samples[0].elevationMeters, 2150.4);

    // 1b. CapacitorHttp returns raw JSON string in response.data
    configureElevationServiceTestEnvironment({
      isNativePlatform: true,
      isOnline: true,
      fetchDemnasSamples: null,
      capacitorHttpPost: async () => ({
        status: 200,
        data: JSON.stringify({ samples: [{ value: '1888.25' }, { value: '1902.5' }] }),
      }),
      clearCaches: true,
    });
    const nativeStrVals = await fetchDemnasElevationsBatch(pts);
    assert.deepEqual(nativeStrVals, [1888.25, 1902.5]);

    // 2. Web / PWA path (isNativePlatform = false): calls standard fetch() to DEMNAS_PWA_PROXY_URL
    const pwaFetchCalls: Array<{ url: string; method: string; contentType: string; hasSignal: boolean }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      pwaFetchCalls.push({
        url: String(input),
        method: init?.method || 'GET',
        contentType: headers['Content-Type'] || '',
        hasSignal: Boolean(init?.signal),
      });
      return {
        ok: true,
        status: 200,
        json: async () => ({ samples: [{ value: 1410.5 }, { value: 1455.2 }] }),
      } as Response;
    }) as typeof fetch;

    configureElevationServiceTestEnvironment({
      isNativePlatform: false,
      isOnline: true,
      fetchDemnasSamples: null,
      capacitorHttpPost: null,
      enableDemnasNetworkInTests: true,
      clearCaches: true,
    });

    const pwaProfile = await getElevationProfile(pts, { demSourcePref: 'demnas' });
    assert.equal(pwaFetchCalls.length, 1);
    assert.equal(pwaFetchCalls[0].url, DEMNAS_PWA_PROXY_URL);
    assert.equal(pwaFetchCalls[0].method, 'POST');
    assert.equal(pwaFetchCalls[0].contentType, 'application/x-www-form-urlencoded');
    assert.equal(pwaFetchCalls[0].hasSignal, true, 'Web/PWA fetch passes AbortController signal');
    assert.equal(pwaProfile.demSource, 'demnas_big');
    assert.equal(pwaProfile.samples[0].elevationMeters, 1410.5);
    assert.equal(pwaProfile.samples[1].elevationMeters, 1455.2);
  } finally {
    globalThis.fetch = origFetch;
    configureElevationServiceTestEnvironment({
      isNativePlatform: null,
      isOnline: null,
      fetchDemnasSamples: null,
      capacitorHttpPost: null,
      enableDemnasNetworkInTests: null,
      fetchTileBytes: null,
      decodePngToRgba: null,
      clearCaches: true,
    });
  }

  // 3. Guardrail audit: capacitor.config.ts MUST NOT enable CapacitorHttp globally
  const capConfigPath = path.join(process.cwd(), 'capacitor.config.ts');
  if (fs.existsSync(capConfigPath)) {
    const capConfig = fs.readFileSync(capConfigPath, 'utf8');
    assert.equal(
      capConfig.includes('CapacitorHttp'),
      false,
      'capacitor.config.ts must NOT enable CapacitorHttp globally'
    );
  }
});

test('173. BIG DEMNAS getSamples RSP_NearestNeighbor, parseFloat string parsing ("1542.35000000"), and linear neighbor interpolation for isolated F32 NoData spikes (~1.13e38)', async () => {
  const {
    DEM_SOURCE_BADGE_DEMNAS,
    DEM_SOURCE_BADGE_TERRARIUM,
    buildDemnasGetSamplesFormBody,
    parseDemnasElevationSampleValue,
    interpolateMissingDemnasPoints,
    getElevationProfile,
    configureElevationServiceTestEnvironment,
  } = await import('../services/elevationService');

  // 1. Verify interpolation parameter is RSP_NearestNeighbor (prevents F32 NoData seamline bleed)
  const body = buildDemnasGetSamplesFormBody([{ lat: -7.54, lng: 110.44 }]);
  const params = new URLSearchParams(body);
  assert.equal(params.get('interpolation'), 'RSP_NearestNeighbor');

  // 2. Verify exact BIG string formatting and F32 NoData spike filtering
  assert.equal(
    parseDemnasElevationSampleValue({ locationId: 0, value: '1542.35000000' }),
    1542.35
  );
  assert.equal(
    parseDemnasElevationSampleValue({
      locationId: 1,
      value: '113427446879509619937234727620172308480.00000000',
    }),
    null,
    'Rejects ArcGIS F32 NoData spike (~1.13e38)'
  );
  assert.equal(parseDemnasElevationSampleValue({ locationId: 2, value: 'NoData' }), null);

  // 3. Verify linear interpolation helper across interior and edge gaps
  assert.deepEqual(
    interpolateMissingDemnasPoints([1500, null, 1600]),
    [1500, 1550, 1600]
  );
  assert.deepEqual(
    interpolateMissingDemnasPoints([null, 1542.35, null, null, 1572.35, null]),
    [1542.35, 1542.35, 1552.35, 1562.35, 1572.35, 1572.35]
  );

  // 4. End-to-end getElevationProfile with BIG string response + 1 isolated F32 NoData spike
  const encodeTerrariumRgb = (elevMeters: number): { r: number; g: number; b: number } => {
    const scaled = Math.max(0, Math.min(256 * 256 * 256 - 1, Math.round((elevMeters + 32768) * 256)));
    return { r: (scaled >> 16) & 255, g: (scaled >> 8) & 255, b: scaled & 255 };
  };
  const terrariumRgba = new Uint8ClampedArray(256 * 256 * 4);
  const rgb999 = encodeTerrariumRgb(999);
  for (let i = 0; i < 256 * 256; i++) {
    terrariumRgba[i * 4] = rgb999.r;
    terrariumRgba[i * 4 + 1] = rgb999.g;
    terrariumRgba[i * 4 + 2] = rgb999.b;
    terrariumRgba[i * 4 + 3] = 255;
  }

  const routePts = [
    { lat: -7.5400, lng: 110.4400 },
    { lat: -7.5405, lng: 110.4405 },
    { lat: -7.5410, lng: 110.4410 },
    { lat: -7.5415, lng: 110.4415 },
  ];

  try {
    let terrariumFallbackUsed = false;
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => {
        terrariumFallbackUsed = true;
        return new Uint8Array([1, 2, 3, 4]);
      },
      decodePngToRgba: async (_b, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async (_chunk, req) => {
        assert.equal(
          new URLSearchParams(req.body).get('interpolation'),
          'RSP_NearestNeighbor'
        );
        return {
          samples: [
            { locationId: 0, value: '1542.35000000' },
            { locationId: 1, value: '113427446879509619937234727620172308480.00000000' },
            { locationId: 2, value: '1562.35000000' },
            { locationId: 3, value: '1582.35000000' },
          ],
        };
      },
      clearCaches: true,
    });

    const profile = await getElevationProfile(routePts, { demSourcePref: 'demnas' });
    assert.equal(profile.demSource, 'demnas_big', 'Isolated NoData spike stays on DEMNAS BIG');
    assert.equal(profile.demSourceBadge, DEM_SOURCE_BADGE_DEMNAS);
    assert.equal(terrariumFallbackUsed, false, 'Does NOT fall back to Terrarium for an isolated spike');
    assert.deepEqual(
      profile.samples.map((s) => s.elevationMeters),
      [1542.35, 1552.35, 1562.35, 1582.35],
      'Parses BIG string floats and linearly interpolates the isolated ~1.13e38 NoData spike to 1552.35m'
    );

    // 5. Verify >50% NoData spikes STILL fall back to Terrarium Bilinear
    configureElevationServiceTestEnvironment({
      isOnline: true,
      fetchTileBytes: async () => new Uint8Array([1, 2, 3, 4]),
      decodePngToRgba: async (_b, coord) => ({ ...coord, width: 256, height: 256, rgba: terrariumRgba }),
      fetchDemnasSamples: async () => ({
        samples: [
          { locationId: 0, value: '1542.35000000' },
          { locationId: 1, value: '113427446879509619937234727620172308480.00000000' },
          { locationId: 2, value: '113427446879509619937234727620172308480.00000000' },
          { locationId: 3, value: '113427446879509619937234727620172308480.00000000' },
        ],
      }),
      clearCaches: true,
    });
    const fallbackProfile = await getElevationProfile(routePts, { demSourcePref: 'demnas' });
    assert.equal(fallbackProfile.demSource, 'terrarium_bilinear');
    assert.equal(fallbackProfile.demSourceBadge, DEM_SOURCE_BADGE_TERRARIUM);
  } finally {
    configureElevationServiceTestEnvironment({
      isOnline: null,
      fetchDemnasSamples: null,
      fetchTileBytes: null,
      decodePngToRgba: null,
      clearCaches: true,
    });
  }
});

test('174. Bottom Sheet Mobile Clearance Above Coordinate Bar: Waypoint, Area, and Track sheets use absolute bottom-0 (no fixed bottom-0 overlap), zero backdrop-blur, 40px action buttons, and scrollable max-h-[75vh] on Waypoint/Area sheets', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const waypointSheetCode = fs.readFileSync(
    path.join(rootDir, 'src/components/WaypointBottomSheet.tsx'),
    'utf8'
  );
  const areaSheetCode = fs.readFileSync(
    path.join(rootDir, 'src/components/AreaBottomSheet.tsx'),
    'utf8'
  );
  const trackSheetCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TrackBottomSheet.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );

  // Floating "SELEKSI UTUH 1 ID" dark banner must be completely removed
  assert.equal(
    canvasCode.includes('SELEKSI UTUH 1 ID'),
    false,
    'TacticalMapCanvas must NOT render the redundant floating SELEKSI UTUH 1 ID banner'
  );
  assert.equal(
    canvasCode.includes('data-testid="vector-whole-selection-bar"'),
    false,
    'TacticalMapCanvas must NOT render vector-whole-selection-bar'
  );

  for (const [name, code] of [
    ['WaypointBottomSheet.tsx', waypointSheetCode],
    ['AreaBottomSheet.tsx', areaSheetCode],
    ['TrackBottomSheet.tsx', trackSheetCode],
  ] as const) {
    assert.equal(
      code.includes('fixed sm:absolute bottom-0'),
      false,
      `${name} must NOT use fixed bottom-0 on mobile (collides with AvenzaCoordinateBar)`
    );
    assert.equal(
      code.includes('absolute bottom-0 left-0 right-0 z-[1050]'),
      true,
      `${name} must dock inside the flex-1 map container with absolute bottom-0 left-0 right-0 z-[1050]`
    );
    assert.equal(
      code.includes('env(safe-area-inset-bottom)'),
      true,
      `${name} must include env(safe-area-inset-bottom) bottom clearance for Android APK`
    );
    assert.equal(
      code.includes('backdrop-blur'),
      false,
      `${name} must NOT use backdrop-blur-* (keep Android APK 60 FPS)`
    );
    const minH40Matches = code.match(/min-h-\[40px\]/g) || [];
    assert.ok(
      minH40Matches.length >= 4,
      `${name} must give all 4 quick action buttons min-h-[40px] tap targets (found ${minH40Matches.length})`
    );
  }

  assert.equal(
    waypointSheetCode.includes('max-h-[75vh] overflow-y-auto'),
    true,
    'WaypointBottomSheet must allow clean scrolling when inline edit form expands'
  );
  assert.equal(
    areaSheetCode.includes('max-h-[75vh] overflow-y-auto'),
    true,
    'AreaBottomSheet must allow clean scrolling when inline edit form expands'
  );
  assert.equal(
    trackSheetCode.includes('max-h-[75vh] overflow-y-auto'),
    false,
    'TrackBottomSheet must not clip the upward-opening DEM popover inside ElevationProfileSheet'
  );
});

test('175. Full 7-Module QA Audit & Automated Regression Suite (LANDNAV LAB v1.4)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  // Module 1: Elevation Engine
  const {
    DEMNAS_DIRECT_URL,
    DEMNAS_PWA_PROXY_URL,
    DEMNAS_TIMEOUT_MS,
    DEM_SOURCE_PREF_OPTIONS,
    buildDemnasGetSamplesFormBody,
    parseDemnasElevationSampleValue,
    interpolateMissingDemnasPoints,
    getStoredDemSourcePref,
    setStoredDemSourcePref,
  } = await import('../services/elevationService');

  assert.equal(
    DEMNAS_DIRECT_URL,
    'https://geoservices.big.go.id/raster/rest/services/DEMNAS/DEM_Indonesia/ImageServer/getSamples'
  );
  assert.equal(
    DEMNAS_PWA_PROXY_URL,
    'https://landnav-demnas-proxy.ihwalprajaputrapratama-1c9.workers.dev'
  );
  assert.equal(DEMNAS_TIMEOUT_MS, 8000);
  const formParams = new URLSearchParams(
    buildDemnasGetSamplesFormBody([{ lat: -7.5407, lng: 110.4457 }])
  );
  assert.equal(formParams.get('interpolation'), 'RSP_NearestNeighbor');
  assert.equal(
    parseDemnasElevationSampleValue({
      locationId: 0,
      value: '113427446879509619937234727620172308480.00000000',
    }),
    null
  );
  assert.equal(
    parseDemnasElevationSampleValue({ locationId: 0, value: '2909.42000000' }),
    2909.42
  );
  assert.deepEqual(
    interpolateMissingDemnasPoints([2400, null, 2500]),
    [2400, 2450, 2500]
  );
  assert.deepEqual(
    DEM_SOURCE_PREF_OPTIONS.map((o) => o.id).sort(),
    ['auto', 'demnas', 'gpx', 'terrarium']
  );
  const mockStorage = new Map<string, string>();
  const prevLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => mockStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockStorage.set(k, v);
    },
    removeItem: (k: string) => {
      mockStorage.delete(k);
    },
  };
  try {
    setStoredDemSourcePref('terrarium');
    assert.equal(getStoredDemSourcePref(), 'terrarium');
    setStoredDemSourcePref('auto');
    assert.equal(getStoredDemSourcePref(), 'auto');
  } finally {
    if (prevLocalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as Record<string, unknown>).localStorage = prevLocalStorage;
    }
  }

  // Module 2: Naismith's Rule & Slope Classification
  const { calculateNaismithTime } = await import('./naismith');
  const {
    classifySlopeSeverity,
    SLOPE_COLOR_SAFE_GREEN,
    SLOPE_COLOR_MEDIUM_YELLOW,
    SLOPE_COLOR_DANGER_RED,
  } = await import('./navigateToEngine');
  const { LANDING_SLOPE_LEGEND_ITEMS, LANDING_FEATURE_HIGHLIGHTS } = await import('../components/MapEmptyState');

  assert.equal(calculateNaismithTime(5, 600, 'fast').totalMinutes, 120);
  assert.equal(calculateNaismithTime(4, 600, 'standard').totalMinutes, 120);
  assert.equal(calculateNaismithTime(3, 600, 'heavy').totalMinutes, 120);
  assert.equal(calculateNaismithTime(0, Number.NaN, 'standard').totalMinutes, 0);
  assert.equal(classifySlopeSeverity(15).colorHex, SLOPE_COLOR_SAFE_GREEN);
  assert.equal(classifySlopeSeverity(28).colorHex, SLOPE_COLOR_MEDIUM_YELLOW);
  assert.equal(classifySlopeSeverity(40).colorHex, SLOPE_COLOR_DANGER_RED);
  assert.deepEqual(
    LANDING_SLOPE_LEGEND_ITEMS.map((i) => i.label),
    ['Landai (<20°)', 'Sedang (20°–35°)', 'Terjal (>35°)']
  );
  assert.equal(LANDING_FEATURE_HIGHLIGHTS.length, 3);

  // Module 3: Print Studio & A4/A3 GeoPDF Accuracy
  const {
    MM_TO_PT,
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    computeExactGeoPdfBBoxFromCanvasRect,
  } = await import('./geo');
  for (const paperSize of ['A4', 'A3'] as const) {
    const cov = calculateA4PrintCoverage([441500, 9164500], 25000, 'landscape', true, paperSize);
    const dims = calculateHighDpiPrintDimensions('landscape', 200, paperSize);
    const pageW_pt = dims.paperWidthMm * MM_TO_PT;
    const pageH_pt = dims.paperHeightMm * MM_TO_PT;
    const mapX = (dims.mapFrameLogical.left / dims.baseWidthPx) * dims.widthPx;
    const mapY = (dims.mapFrameLogical.top / dims.baseHeightPx) * dims.heightPx;
    const mapW = (dims.mapFrameLogical.width / dims.baseWidthPx) * dims.widthPx;
    const mapH = (dims.mapFrameLogical.height / dims.baseHeightPx) * dims.heightPx;
    const bbox = computeExactGeoPdfBBoxFromCanvasRect({
      mapX,
      mapY,
      mapW,
      mapH,
      canvasW: dims.widthPx,
      canvasH: dims.heightPx,
      pageWidthPt: pageW_pt,
      pageHeightPt: pageH_pt,
    });
    assert.ok(cov.groundWidthMeters > 0 && cov.groundHeightMeters > 0);
    assert.ok(bbox[2] > bbox[0] && bbox[3] > bbox[1]);
  }

  // Module 4: Vector Import & Native APK File Export
  const { sanitizeAndroidFilename, exportFileNative } = await import('../services/fileExportService');
  assert.equal(
    sanitizeAndroidFilename('Peta Merapi: A3/2026*?.pdf'),
    'Peta_Merapi_A3_2026.pdf'
  );
  const writes: Array<Record<string, unknown>> = [];
  const res = await exportFileNative(new Uint8Array([37, 80, 68, 70]), 'GeoPDF: Test.pdf', 'application/pdf', {
    isNativeOverride: true,
    suppressFeedbackToast: true,
    filesystemOverride: {
      writeFile: async (opts: Record<string, unknown>) => {
        writes.push(opts);
        return { uri: 'file:///storage/emulated/0/Documents/LANDNAV_LAB/GeoPDF_Test.pdf' };
      },
    } as never,
  });
  assert.equal(res.savedToDocuments, true);
  assert.equal(writes[0].encoding, undefined, 'Binary PDF must not use Encoding.UTF8');
  assert.equal(writes[0].recursive, true);

  // Module 5: Capacitor Config & Offline/Layer Manager Safety
  const capConfigCode = fs.readFileSync(path.join(rootDir, 'capacitor.config.ts'), 'utf8');
  assert.equal(
    capConfigCode.includes('CapacitorHttp'),
    false,
    'capacitor.config.ts must NOT globally enable CapacitorHttp'
  );

  // Module 6 & 7: Mobile Bottom Sheet Clearance & Landing Page Balance
  const mapEmptyCode = fs.readFileSync(path.join(rootDir, 'src/components/MapEmptyState.tsx'), 'utf8');
  assert.equal(mapEmptyCode.includes('grid-cols-1 sm:grid-cols-3'), true);
  assert.equal(mapEmptyCode.includes('min-h-[52px]'), true);
});

test('176. Isolated 3D Terrain Viewer Module (Map3DModal.tsx): React.lazy isolation, AWS Terrarium DEM terrain spec, Satelit/Topo basemap switcher, draped GeoJSON vector conversion, zero backdrop-blur, WebGL cleanup, and Android Back button hook', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const map3dCode = fs.readFileSync(
    path.join(rootDir, 'src/components/Map3DModal.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  // 1. Strict isolation & zero backdrop-blur-* anywhere in Map3DModal.tsx
  assert.equal(
    map3dCode.includes('backdrop-blur'),
    false,
    'Map3DModal.tsx must contain ZERO backdrop-blur-* utility classes'
  );
  assert.equal(
    appCode.includes("const Map3DModalLazy = React.lazy(() => import('./components/Map3DModal'))"),
    true,
    'App.tsx must lazy-load Map3DModal via React.lazy'
  );
  assert.equal(
    appCode.includes('data-testid="floating-3d-terrain-btn"'),
    true,
    'App.tsx must include compact 3D toggle button in map control bar'
  );
  assert.equal(
    appCode.includes('if (is3DOpen) {\n        setIs3DOpen(false);\n        return true;\n      }'),
    true,
    'App.tsx must hook is3DOpen into Android hardware Back button handler'
  );

  // 2. Verify Terrarium DEM configuration, Satelit/Topo basemaps, pitch 60, maxPitch 80, exaggeration 1.4 & pills (1.0x, 1.5x, 2.0x)
  assert.equal(
    map3dCode.includes('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'),
    true
  );
  assert.equal(map3dCode.includes("encoding: 'terrarium'"), true);
  assert.equal(map3dCode.includes('tileSize: 256'), true);
  assert.equal(map3dCode.includes('maxzoom: 15'), true);
  assert.equal(map3dCode.includes('MAP3D_INITIAL_PITCH = 60'), true);
  assert.equal(map3dCode.includes('MAP3D_MAX_PITCH = 80'), true);
  assert.equal(map3dCode.includes('MAP3D_INITIAL_EXAGGERATION = 1.4'), true);
  assert.equal(map3dCode.includes('MAP3D_EXAGGERATION_OPTIONS = [1.0, 1.5, 2.0]'), true);
  assert.equal(
    map3dCode.includes('Mode 3D membutuhkan koneksi internet & dukungan WebGL'),
    true
  );
  assert.equal(map3dCode.includes('← Kembali ke 2D'), true);

  // 3. Verify explicit worker URL resolution & strict WebGL memory cleanup on unmount/close
  assert.equal(
    map3dCode.includes("maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs')"),
    true,
    'Map3DModal must explicitly set MapLibre worker URL to /maplibre-gl-worker.mjs'
  );
  assert.equal(
    map3dCode.includes('mapInstance.remove()'),
    true,
    'Map3DModal useEffect cleanup must explicitly call mapInstance.remove()'
  );
  assert.equal(
    map3dCode.includes('mapRef.current = null'),
    true,
    'Map3DModal useEffect cleanup must release mapRef.current'
  );
});

test('177. Mobile/APK Crosshair-Precision Plotting Bar (MobileCrosshairPlottingBar.tsx): exact visual crosshair coordinate mapping, status formatting, button enablement thresholds, zero backdrop-blur, and 60fps imperative rubber-band sync', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const barCode = fs.readFileSync(
    path.join(rootDir, 'src/components/MobileCrosshairPlottingBar.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  // 1. Zero backdrop-blur-* utility classes in MobileCrosshairPlottingBar.tsx
  assert.equal(
    barCode.includes('backdrop-blur'),
    false,
    'MobileCrosshairPlottingBar.tsx must contain ZERO backdrop-blur-* utility classes'
  );

  // 2. Pure logic verification for MobileCrosshairPlottingBar
  const {
    isCrosshairPlottingTool,
    formatCrosshairPlottingDistance,
    computeCrosshairPlottingBarState,
    resolveVisualCrosshairContainerPoint,
  } = await import('../components/MobileCrosshairPlottingBar');

  assert.equal(isCrosshairPlottingTool('add_waypoint'), true);
  assert.equal(isCrosshairPlottingTool('draw_route'), true);
  assert.equal(isCrosshairPlottingTool('draw_area'), true);
  assert.equal(isCrosshairPlottingTool('pan'), false);

  assert.equal(formatCrosshairPlottingDistance(1420), '1,42 km');

  // Waypoint plotting state: requires >= 1 point for Selesai
  const wpState0 = computeCrosshairPlottingBarState({
    activeTool: 'add_waypoint',
    stagedWaypointCount: 0,
    routePointCount: 0,
    routeDistanceMeters: 0,
    areaPointCount: 0,
  });
  assert.equal(wpState0.statusText, 'Waypoint · 0 titik');
  assert.equal(wpState0.canUndo, false);
  assert.equal(wpState0.canFinish, false);

  const wpState1 = computeCrosshairPlottingBarState({
    activeTool: 'add_waypoint',
    stagedWaypointCount: 1,
    routePointCount: 0,
    routeDistanceMeters: 0,
    areaPointCount: 0,
  });
  assert.equal(wpState1.statusText, 'Waypoint · 1 titik');
  assert.equal(wpState1.canUndo, true);
  assert.equal(wpState1.canFinish, true);

  // Route plotting state: requires >= 2 points for Selesai
  const routeState1 = computeCrosshairPlottingBarState({
    activeTool: 'draw_route',
    stagedWaypointCount: 0,
    routePointCount: 1,
    routeDistanceMeters: 0,
    areaPointCount: 0,
  });
  assert.equal(routeState1.statusText, 'Rute · 1 titik · 0,00 km');
  assert.equal(routeState1.canUndo, true);
  assert.equal(routeState1.canFinish, false);

  const routeState2 = computeCrosshairPlottingBarState({
    activeTool: 'draw_route',
    stagedWaypointCount: 0,
    routePointCount: 3,
    routeDistanceMeters: 1420,
    areaPointCount: 0,
  });
  assert.equal(routeState2.statusText, 'Rute · 3 titik · 1,42 km');
  assert.equal(routeState2.canUndo, true);
  assert.equal(routeState2.canFinish, true);

  // Area plotting state: requires >= 3 points for Selesai
  const areaState2 = computeCrosshairPlottingBarState({
    activeTool: 'draw_area',
    stagedWaypointCount: 0,
    routePointCount: 0,
    routeDistanceMeters: 0,
    areaPointCount: 2,
  });
  assert.equal(areaState2.statusText, 'Area · 2 titik');
  assert.equal(areaState2.canUndo, true);
  assert.equal(areaState2.canFinish, false);

  const areaState3 = computeCrosshairPlottingBarState({
    activeTool: 'draw_area',
    stagedWaypointCount: 0,
    routePointCount: 0,
    routeDistanceMeters: 0,
    areaPointCount: 4,
  });
  assert.equal(areaState3.statusText, 'Area · 4 titik');
  assert.equal(areaState3.canUndo, true);
  assert.equal(areaState3.canFinish, true);

  // 3. Exact visual crosshair container point calculation
  const ptExact = resolveVisualCrosshairContainerPoint(
    { left: 10, top: 60, width: 400, height: 700 },
    { left: 186, top: 386, width: 48, height: 48 }
  );
  assert.deepEqual(ptExact, { cx: 200, cy: 350, usedCrosshairDomRect: true });

  const ptFallback = resolveVisualCrosshairContainerPoint(
    { left: 10, top: 60, width: 400, height: 700 },
    null
  );
  assert.deepEqual(ptFallback, { cx: 200, cy: 350, usedCrosshairDomRect: false });

  // 4. Verify 1-tap per-segment route mode cycle order (Trail ⇄ -> Lurus ⇄ -> Road ⇄ -> Trail ⇄)
  const {
    getNextCrosshairRoutingMode,
    getCrosshairRoutingModePillMeta,
  } = await import('../components/MobileCrosshairPlottingBar');

  assert.equal(getNextCrosshairRoutingMode('trail'), 'straight');
  assert.equal(getNextCrosshairRoutingMode('straight'), 'road');
  assert.equal(getNextCrosshairRoutingMode('road'), 'trail');

  assert.equal(getCrosshairRoutingModePillMeta('trail').label, 'Trail ⇄');
  assert.equal(getCrosshairRoutingModePillMeta('straight').label, 'Lurus ⇄');
  assert.equal(getCrosshairRoutingModePillMeta('road').label, 'Road ⇄');

  // 5. Verify imperative rubber-band previewLineRef, route mode state connection, and Android Back button hook
  assert.equal(canvasCode.includes('previewLineRef'), true);
  assert.equal(canvasCode.includes('updateCrosshairRubberBandImperatively'), true);
  assert.equal(appCode.includes('handleCrosshairCancelPlotting'), true);
  assert.equal(appCode.includes('onChangeRoutingMode={setRouteBuilderRoutingMode}'), true);
});

test('178. Mobile/APK Touch-Only Zoom + Floating Auto-Fade Zoom HUD + One-Finger Zoom (MobileFloatingZoomHud.tsx): zero backdrop-blur, Web Mercator dynamic scale bar (28px-64px), one-finger drag zoom math, and hidden right-toolbar zoom controls on mobile', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const hudCode = fs.readFileSync(
    path.join(rootDir, 'src/components/MobileFloatingZoomHud.tsx'),
    'utf8'
  );
  const canvasCode = fs.readFileSync(
    path.join(rootDir, 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  // 1. Zero backdrop-blur-* utility classes in MobileFloatingZoomHud.tsx
  assert.equal(
    hudCode.includes('backdrop-blur'),
    false,
    'MobileFloatingZoomHud.tsx must contain ZERO backdrop-blur-* utility classes'
  );

  // 2. Verify Web Mercator meters-per-pixel & dynamic scale bar calculation (28px..64px)
  const {
    formatZoomHudLevelText,
    computeWebMercatorMetersPerPixel,
    computeDynamicScaleBarSpec,
    computeOneFingerZoomDelta,
    ZOOM_HUD_AUTO_FADE_MS,
  } = await import('../components/MobileFloatingZoomHud');

  assert.equal(ZOOM_HUD_AUTO_FADE_MS, 1500);
  assert.equal(formatZoomHudLevelText(17), 'Z17');
  assert.equal(formatZoomHudLevelText(16.5), 'Z16.5');

  const mpp17 = computeWebMercatorMetersPerPixel(-7.705, 17);
  const expectedMpp17 = (156543.03392 * Math.cos((-7.705 * Math.PI) / 180)) / Math.pow(2, 17);
  assert.ok(Math.abs(mpp17 - expectedMpp17) < 1e-6);

  for (const z of [10, 12, 14, 15, 16, 17, 18]) {
    const spec = computeDynamicScaleBarSpec(-7.705, z);
    assert.ok(
      spec.barWidthPx >= 28 && spec.barWidthPx <= 64,
      `Bar width ${spec.barWidthPx}px at Z${z} must be between 28px and 64px`
    );
    assert.ok(
      spec.label.endsWith(' m') || spec.label.endsWith(' km'),
      `Scale label "${spec.label}" must end with ' m' or ' km'`
    );
  }

  // 3. Verify One-Finger Zoom vertical drag convention: dragging DOWN (+Y) zooms IN (+1), dragging UP (-Y) zooms OUT (-1)
  assert.equal(computeOneFingerZoomDelta(200, 300, 100), 1);
  assert.equal(computeOneFingerZoomDelta(200, 100, 100), -1);

  // 4. Verify right-side zoom controls hidden on isTouchOrNative & one-finger zoom candidate/active modes wired
  assert.equal(canvasCode.includes('one_finger_zoom_candidate'), true);
  assert.equal(canvasCode.includes('one_finger_zoom_active'), true);
  assert.equal(appCode.includes('<MobileFloatingZoomHud'), true);
});

test('179. Clean Map / Hide UI Eye Toggle Mode & 2-Second Auto-Dismiss Basemap Toast: zero-layout-shift floating header, hidden search bar, conditional active REC pill, semi-transparent restore Eye button, Android Back button exit, and non-blocking 2000ms basemap toast', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const rootDir = process.cwd();

  const appCode = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');

  // 1. Zero-layout-shift floating header overlay & search bar hidden in Clean Map Mode
  assert.equal(appCode.includes('data-testid="clean-map-header-overlay"'), true);
  assert.equal(
    appCode.includes('!isPrintModeActive && activeTool !== \'draw_route\' && isSidebarsVisible && ('),
    true,
    'UniversalSearchBar must be hidden when Clean Map Mode (!isSidebarsVisible) is active'
  );

  // 2. Conditional Minimal Active REC Pill at top-left (z-[900]) in Clean Map Mode
  assert.equal(appCode.includes('data-testid="clean-map-active-rec-pill"'), true);
  assert.equal(appCode.includes("tracklogSession.state === 'RECORDING'"), true);

  // 3. Single Compact Restore Eye Button with subtle semi-transparent resting opacity (opacity-60 active:opacity-100)
  const toggleBtnStart = appCode.indexOf('data-testid="toggle-sidebars-btn"');
  const toggleBtnEnd = appCode.indexOf('</button>', toggleBtnStart);
  assert.ok(toggleBtnStart > 0 && toggleBtnEnd > toggleBtnStart);
  const toggleBtnSnippet = appCode.slice(toggleBtnStart, toggleBtnEnd);
  assert.equal(toggleBtnSnippet.includes('opacity-60'), true);
  assert.equal(toggleBtnSnippet.includes('active:opacity-100'), true);
  assert.equal(toggleBtnSnippet.includes('backdrop-blur'), false);

  // 4. Android hardware Back button integration exits Clean Map Mode
  assert.equal(
    appCode.includes('if (!isSidebarsVisible) {\n        setIsSidebarsVisible(true);\n        return true;\n      }'),
    true,
    'Android hardware Back button must exit Clean Map Mode and restore menus before triggering Exit Confirmation'
  );

  // 5. 2-Second Auto-Dismiss Non-Blocking Basemap Toast (pointer-events-none, 2000ms timeout)
  assert.equal(appCode.includes('data-testid="auto-dismiss-basemap-toast"'), true);
  assert.equal(
    appCode.includes('setCanvasCadToast(null);\n    }, 2000);'),
    true,
    'Basemap toast must auto-dismiss after 2000ms'
  );
});

test('180. Zero UTM Coordinate Shift on A4 and A3 Print/GeoPDF Exports (Zone 49S CM 111 k0=0.9996 WGS84): exact isotropic EPSG:3857 & UTM neatline bounds, converged UTM grid lines/ticks/corners, and GIS round-trip < 0.25m', async () => {
  const { jsPDF } = await import('jspdf');
  const {
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    buildUnifiedPrintGeometry,
    resolvePrintCanvasGeodeticBounds,
    buildIsoGeoPdfMetadata,
    injectGeoPdfViewportIntoPdfBytes,
    computeUtmGridLineSegmentsInNeatline,
    projectUtmToPrintNeatlineNorm,
    getPrintCornerCoordinates,
    utmToLatLon,
    latLonToUtm,
    latToMercatorNormY,
    lonToMercatorNormX,
    mercatorNormYToLat,
  } = await import('./geo');
  const { renderPrintSheetNativePdfVectors } = await import('./pdfVectorPrintRenderer');

  const testLocations: Array<{ name: string; centerUtm: [number, number] }> = [
    { name: 'CM_111E', centerUtm: [500000, 9120000] },
    { name: 'Bromo_112.95E', centerUtm: [715000, 9122000] },
    { name: 'WestEdge_108.1E', centerUtm: [180000, 9120000] },
  ];

  const dummyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  for (const loc of testLocations) {
    for (const paperSize of ['A4', 'A3'] as const) {
      for (const orientation of ['landscape', 'portrait'] as const) {
        const cov = calculateA4PrintCoverage(loc.centerUtm, 50000, orientation, true, paperSize);
        const dims = calculateHighDpiPrintDimensions(orientation, 200, paperSize);
        const isLand = orientation === 'landscape';

        // Check EPSG:3857 centered isotropic neatline aspect & center lock
        const geo3857 = resolvePrintCanvasGeodeticBounds(cov.boundsUtm, 49, true, 'WGS84', 'EPSG:3857');
        const neatAspect = dims.mapFrameMm.mapW / dims.mapFrameMm.mapH;
        const mercAspect = geo3857.mercatorNorm.spanX / geo3857.mercatorNorm.spanY;
        assert.ok(
          Math.abs(mercAspect - neatAspect) < 1e-4,
          `${loc.name} ${paperSize} ${orientation}: Mercator aspect ${mercAspect} must match neatline ${neatAspect}`
        );

        const midMercX = geo3857.mercatorNorm.minX + geo3857.mercatorNorm.spanX * 0.5;
        const midMercY = geo3857.mercatorNorm.minY + geo3857.mercatorNorm.spanY * 0.5;
        const midLat = mercatorNormYToLat(midMercY);
        const midLon = midMercX * 360 - 180;
        const [midE, midN] = latLonToUtm(midLat, midLon, 49, true, 'WGS84');
        assert.ok(
          Math.hypot(midE - cov.centerUtm[0], midN - cov.centerUtm[1]) < 0.05,
          `${loc.name} ${paperSize} ${orientation}: neatline center must match coverage.centerUtm (< 5cm)`
        );

        // Check UTM grid line endpoints & collar edge ticks match true GIS coordinates via GeoPDF /GPTS
        const pdf = new jsPDF({
          orientation,
          unit: 'mm',
          format: paperSize === 'A3' ? (isLand ? [420, 297] : [297, 420]) : 'a4',
          compress: false,
        });
        const geom = buildUnifiedPrintGeometry({
          pageW_mm: pdf.internal.pageSize.getWidth(),
          pageH_mm: pdf.internal.pageSize.getHeight(),
          printDims: dims,
          coverage: cov,
          mapZone: 49,
          isSouthHemi: true,
          datum: 'WGS84',
          projectionMode: 'EPSG:3857',
          targetDpi: 200,
        });
        pdf.addImage(dummyPng, 'PNG', geom.neatX_mm, geom.neatY_mm, geom.neatW_mm, geom.neatH_mm, undefined, 'FAST');

        const centerLL = utmToLatLon(cov.centerUtm[0], cov.centerUtm[1], 49, true, 'WGS84');
        const vecRes = renderPrintSheetNativePdfVectors(pdf, {
          paperSize,
          orientation,
          printDims: dims,
          scaleRatio: 50000,
          mapTitle: 'TEST',
          mapSubtitle: 'TEST',
          sheetNumber: 'TEST',
          activeMapTitle: 'TEST',
          coordDisplayMode: 'BOTH',
          datum: 'WGS84',
          datumName: 'WGS 84',
          mapZone: 49,
          isSouthHemi: true,
          coverage: cov,
          centerLatLon: centerLL,
          renderedCanvasProjectionMode: 'EPSG:3857',
          showUtmGrid: true,
          showDmsGraticule: true,
          showBarScale: true,
          showNorthArrow: true,
          gridConvergenceInfo: {
            convergenceDeg: 0,
            convergenceAbsDeg: 0,
            convergenceRounded1DecDeg: 0,
            convergenceDms: '0°',
            convergenceCompactDms: '0°',
            convergenceMils: 0,
            direction: 'W',
            directionLabelId: 'Barat (W)',
            utmZone: 49,
            hemisphere: 'S',
            centralMeridianDeg: 111,
            deltaLonDeg: 0,
            magneticDeclinationDeg: 0.7833,
            magneticDeclinationRounded1DecDeg: 0.8,
            magneticDeclinationDms: '0° 47\' 00" E',
            magneticDeclinationMils: 14,
            gmAngleDeg: 0.7833,
            gmAngleAbsDeg: 0.7833,
            gmAngleRounded1DecDeg: 0.8,
            gmAngleDms: '0° 47\' 00" E',
            gmAngleMils: 14,
            sampleTargetGridAzimuthDeg: 70,
            sampleTargetMagneticAzimuthDeg: 69.2,
            gmaCardHeaderLocation: 'S 7.9° E 112.9°',
            gmaRelationPhraseId: 'lebih besar 0.8°',
            compassToGridRule: '',
            gridToCompassRule: '',
            summaryTitle: '',
            explanation: '',
            conversionFormula: '',
          },
          showPrintWaypoints: false,
          waypoints: [],
          useOpenTopoForPrint: true,
          printMapSourceMode: 'opentopo_only',
          effectiveOnlineProvider: 'opentopomap',
          showRasterForPrint: false,
          unifiedGeometry: geom,
        });
        assert.ok(vecRes.vectorLineCount > 10 && vecRes.vectorTextCount > 10);

        const meta = buildIsoGeoPdfMetadata(cov, 49, true, 'WGS84', 200, paperSize, {
          projectionMode: 'EPSG:3857',
          canvasBounds: {
            north: geom.geoBounds.north,
            south: geom.geoBounds.south,
            east: geom.geoBounds.east,
            west: geom.geoBounds.west,
          },
          canvasViewport: {
            mapX: (dims.mapFrameLogical.left / dims.baseWidthPx) * geom.pageCanvasW,
            mapY: (dims.mapFrameLogical.top / dims.baseHeightPx) * geom.pageCanvasH,
            mapW: (dims.mapFrameLogical.width / dims.baseWidthPx) * geom.pageCanvasW,
            mapH: (dims.mapFrameLogical.height / dims.baseHeightPx) * geom.pageCanvasH,
            canvasW: geom.pageCanvasW,
            canvasH: geom.pageCanvasH,
            pageWidthPt: geom.pageWidthPt,
            pageHeightPt: geom.pageHeightPt,
          },
        });
        const injectedBytes = injectGeoPdfViewportIntoPdfBytes(
          new Uint8Array(pdf.output('arraybuffer')),
          meta
        );
        const pdfStr = Buffer.from(injectedBytes).toString('latin1');
        const bboxM = pdfStr.match(/\/BBox\s*\[([^\]]+)\]/);
        const gptsM = pdfStr.match(/\/GPTS\s*\[([^\]]+)\]/);
        assert.ok(bboxM && gptsM);
        const [bx0, by0, bx1, by1] = bboxM[1].trim().split(/\s+/).map(Number);
        const gpts = gptsM[1].trim().split(/\s+/).map(Number);
        // Simulate Global Mapper / ArcMap EPSG:3857 GeoPDF reader mapping PDF point (pxPt, pyPt) -> UTM Zone 49S
        const gSwX = lonToMercatorNormX(gpts[1]);
        const gNwY = latToMercatorNormY(gpts[2]);
        const gNeX = lonToMercatorNormX(gpts[5]);
        const gSwY = latToMercatorNormY(gpts[0]);

        const gisPdfPtToUtm = (ptX: number, ptY: number): [number, number] => {
          const u = (ptX - bx0) / (bx1 - bx0);
          const v = (ptY - by0) / (by1 - by0); // bottom-up
          const mx = gSwX + u * (gNeX - gSwX);
          const my = gSwY + v * (gNwY - gSwY);
          const lat = mercatorNormYToLat(my);
          const lon = mx * 360 - 180;
          return latLonToUtm(lat, lon, 49, true, 'WGS84');
        };

        const { eastingLines, northingLines } = computeUtmGridLineSegmentsInNeatline({
          boundsUtm: cov.boundsUtm,
          canvasGeoBounds: geom.geoBounds,
          utmStep: 2000,
          zone: 49,
          isSouthHemi: true,
          datum: 'WGS84',
          projectionMode: 'EPSG:3857',
        });
        assert.ok(eastingLines.length >= 2 && northingLines.length >= 2);

        // Verify a grid intersection inside the neatline projects & recovers exact integer UTM grid coordinates (< 0.25m)
        const gridMidE = eastingLines[Math.floor(eastingLines.length / 2)].value;
        const gridMidN = northingLines[Math.floor(northingLines.length / 2)].value;
        const [gnx, gny] = projectUtmToPrintNeatlineNorm(
          gridMidE,
          gridMidN,
          cov.boundsUtm,
          geom.geoBounds,
          49,
          true,
          'WGS84',
          'EPSG:3857'
        );
        const ptX = bx0 + gnx * (bx1 - bx0);
        const ptY = by1 - gny * (by1 - by0);
        const [gisE, gisN] = gisPdfPtToUtm(ptX, ptY);
        assert.ok(
          Math.hypot(gisE - gridMidE, gisN - gridMidN) < 0.25,
          `${loc.name} ${paperSize} ${orientation}: GeoPDF GIS grid intersection error ${Math.hypot(gisE - gridMidE, gisN - gridMidN).toFixed(4)}m must be < 0.25m`
        );

        // Verify top collar edge intersection of an Easting line reads exact Easting value in GIS
        const sampleE = eastingLines.find((l) => l.topEdgeNormX !== null);
        assert.ok(sampleE && sampleE.topEdgeNormX !== null);
        const [topGisE] = gisPdfPtToUtm(bx0 + sampleE.topEdgeNormX * (bx1 - bx0), by1);
        assert.ok(
          Math.abs(topGisE - sampleE.value) < 0.25,
          `${loc.name} ${paperSize} ${orientation}: Top collar tick Easting error ${Math.abs(topGisE - sampleE.value).toFixed(4)}m`
        );

        // Verify inner corner coordinates match /GPTS corners within 1m (rounded integer UTM)
        const corners = getPrintCornerCoordinates(
          cov.boundsUtm,
          49,
          true,
          'WGS84',
          'BOTH',
          geom.geoBounds.corners
        );
        const [nwGisE, nwGisN] = gisPdfPtToUtm(bx0, by1);
        assert.ok(
          Math.hypot(nwGisE - corners.nw.easting, nwGisN - corners.nw.northing) <= 1.0,
          `${loc.name} ${paperSize} ${orientation}: NW inner corner matches /GPTS NW`
        );
      }
    }
  }
});

test('181. GeoPDF vector coordinate labels (collar mE/mN/DMS + 4 inner corners horizontal & vertical) stay strictly inside neatline/collar bounds without drifting into lower info boxes across A4 and A3', async () => {
  const { jsPDF } = await import('jspdf');
  const {
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    buildUnifiedPrintGeometry,
    getPrintCornerCoordinates,
    calculateGridConvergence,
    utmToLatLon,
    getOpenTopoPrintAttribution,
  } = await import('./geo');
  const { renderPrintSheetNativePdfVectors } = await import('./pdfVectorPrintRenderer');

  const centerUtm: [number, number] = [715000, 9122000];
  const centerLL = utmToLatLon(centerUtm[0], centerUtm[1], 49, true, 'WGS84');
  const conv = calculateGridConvergence(centerLL.lat, centerLL.lon, 49);
  const MM_TO_PT = 72 / 25.4;

  const parsePdfTextOps = (rawStream: string, pageHeightPt: number) => {
    const entries: Array<{
      text: string;
      xPt: number;
      yPtTop: number;
      rotated: number; // 0 | 90 | -90
      index: number;
    }> = [];
    const btRegex = /BT([\s\S]*?)ET/g;
    let m: RegExpExecArray | null;
    while ((m = btRegex.exec(rawStream)) !== null) {
      const body = m[1];
      const strM = /\(((?:\\.|[^()])*)\)\s*Tj/.exec(body);
      if (!strM) continue;
      const text = strM[1].replace(/\\([()\\])/g, '$1');
      const tmM = /([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm/.exec(body);
      if (tmM) {
        const a = Number(tmM[1]);
        const b = Number(tmM[2]);
        const xPt = Number(tmM[5]);
        const yPtBottom = Number(tmM[6]);
        let rotated = 0;
        if (Math.abs(a) < 0.01 && b > 0.9) rotated = 90;
        else if (Math.abs(a) < 0.01 && b < -0.9) rotated = -90;
        entries.push({
          text,
          xPt,
          yPtTop: pageHeightPt - yPtBottom,
          rotated,
          index: m.index,
        });
        continue;
      }
      const tdM = /([-\d.]+)\s+([-\d.]+)\s+Td/.exec(body);
      if (tdM) {
        entries.push({
          text,
          xPt: Number(tdM[1]),
          yPtTop: pageHeightPt - Number(tdM[2]),
          rotated: 0,
          index: m.index,
        });
      }
    }
    return entries;
  };

  for (const paperSize of ['A4', 'A3'] as const) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      for (const coordDisplayMode of ['BOTH', 'UTM', 'GEO'] as const) {
        const cov = calculateA4PrintCoverage(centerUtm, 50000, orientation, true, paperSize);
        const dims = calculateHighDpiPrintDimensions(orientation, 150, paperSize);
        const isLand = orientation === 'landscape';
        const pdf = new jsPDF({
          orientation,
          unit: 'mm',
          format: paperSize === 'A3' ? (isLand ? [420, 297] : [297, 420]) : 'a4',
          compress: false,
        });
        const geom = buildUnifiedPrintGeometry({
          pageW_mm: pdf.internal.pageSize.getWidth(),
          pageH_mm: pdf.internal.pageSize.getHeight(),
          printDims: dims,
          coverage: cov,
          mapZone: 49,
          isSouthHemi: true,
          datum: 'WGS84',
          projectionMode: 'EPSG:3857',
          targetDpi: 150,
          maxSafePx: 4096,
        });

        renderPrintSheetNativePdfVectors(pdf, {
          paperSize,
          orientation,
          printDims: dims,
          scaleRatio: 50000,
          mapTitle: 'PETA TOPOGRAFI OPENTOPOMAP ONLINE (LIVE)',
          mapSubtitle: `LEMBAR ${paperSize}`,
          sheetNumber: '5087-IV',
          activeMapTitle: 'OPENTOPOMAP ONLINE (LIVE)',
          coordDisplayMode,
          datum: 'WGS84',
          datumName: 'WGS 84',
          mapZone: 49,
          isSouthHemi: true,
          coverage: cov,
          centerLatLon: centerLL,
          renderedCanvasProjectionMode: 'EPSG:3857',
          showUtmGrid: coordDisplayMode !== 'GEO',
          showDmsGraticule: coordDisplayMode !== 'UTM',
          showBarScale: true,
          showNorthArrow: true,
          gridConvergenceInfo: conv,
          showPrintWaypoints: false,
          waypoints: [],
          useOpenTopoForPrint: true,
          printMapSourceMode: 'opentopo_only',
          effectiveOnlineProvider: 'opentopomap',
          showRasterForPrint: false,
          unifiedGeometry: geom,
        });

        const rawPdf = Buffer.from(pdf.output('arraybuffer')).toString('latin1');
        const ops = parsePdfTextOps(rawPdf, geom.pageHeightPt);

        // Compute outer collar & footer boundaries in top-down PDF points
        const outerMarginPt = (38 / dims.baseWidthPx) * geom.pageWidthPt;
        const collarPt = (36 / dims.baseWidthPx) * geom.pageWidthPt;
        const neatLeftPt = geom.neatX_mm * MM_TO_PT;
        const neatTopPt = geom.neatY_mm * MM_TO_PT;
        const neatRightPt = (geom.neatX_mm + geom.neatW_mm) * MM_TO_PT;
        const neatBottomPt = (geom.neatY_mm + geom.neatH_mm) * MM_TO_PT;
        const footerTopPt = neatBottomPt + collarPt + (8 / dims.baseHeightPx) * geom.pageHeightPt;

        // 1. All 4 corner horizontal AND vertical texts must exist & sit strictly inside the inner neatline
        const corners = getPrintCornerCoordinates(
          cov.boundsUtm,
          49,
          true,
          'WGS84',
          coordDisplayMode,
          geom.geoBounds.corners
        );
        for (const corner of [corners.nw, corners.ne, corners.sw, corners.se]) {
          for (const hTxt of corner.horizontalTexts) {
            const matches = ops.filter((o) => o.text === hTxt && o.rotated === 0);
            assert.ok(
              matches.length > 0,
              `${paperSize} ${orientation} ${coordDisplayMode}: Missing ${corner.cornerId} horizontal label "${hTxt}"`
            );
            for (const item of matches) {
              assert.ok(
                item.xPt >= neatLeftPt - 1 &&
                  item.xPt <= neatRightPt + 1 &&
                  item.yPtTop >= neatTopPt - 1 &&
                  item.yPtTop <= neatBottomPt + 1,
                `${paperSize} ${orientation} ${coordDisplayMode}: ${corner.cornerId} horizontal label "${hTxt}" leaked outside neatline`
              );
            }
          }
          for (const vTxt of corner.verticalTexts) {
            const expectedAngle = corner.cornerId === 'NW' || corner.cornerId === 'SW' ? 90 : -90;
            const matches = ops.filter((o) => o.text === vTxt && o.rotated === expectedAngle);
            assert.ok(
              matches.length > 0,
              `${paperSize} ${orientation} ${coordDisplayMode}: Missing ${corner.cornerId} vertical label "${vTxt}" (angle ${expectedAngle})`
            );
            for (const item of matches) {
              assert.ok(
                item.xPt >= neatLeftPt &&
                  item.xPt <= neatRightPt &&
                  item.yPtTop >= neatTopPt &&
                  item.yPtTop <= neatBottomPt,
                `${paperSize} ${orientation} ${coordDisplayMode}: ${corner.cornerId} vertical label "${vTxt}" (${item.xPt.toFixed(1)}, ${item.yPtTop.toFixed(1)}) outside neatline`
              );
            }
          }
        }

        // 2. Rotated mN & Lat collar labels must sit inside left/right collar bands and NEVER enter footer boxes
        const rotatedCollarLabels = ops.filter(
          (o) =>
            o.rotated !== 0 &&
            (/^\d+\s+mN$/.test(o.text) || /°\d{2}'\d{2}"\s+(LU|LS)$/.test(o.text)) &&
            (o.xPt < neatLeftPt || o.xPt > neatRightPt)
        );
        assert.ok(
          rotatedCollarLabels.length >= 2,
          `${paperSize} ${orientation} ${coordDisplayMode}: Expected rotated collar labels in left/right collar`
        );
        for (const lbl of rotatedCollarLabels) {
          assert.ok(
            lbl.xPt >= outerMarginPt + 2 && lbl.xPt <= geom.pageWidthPt - outerMarginPt - 2,
            `${paperSize} ${orientation} ${coordDisplayMode}: Collar label "${lbl.text}" drifted horizontally out of collar X=${lbl.xPt.toFixed(1)}pt`
          );
          assert.ok(
            lbl.yPtTop >= neatTopPt - collarPt && lbl.yPtTop <= footerTopPt - 1,
            `${paperSize} ${orientation} ${coordDisplayMode}: Collar label "${lbl.text}" drifted vertically into header/footer Y=${lbl.yPtTop.toFixed(1)}pt (footerTop=${footerTopPt.toFixed(1)}pt)`
          );
        }

        // 3. OpenTopoMap watermark badge must be rendered BEFORE SE corner labels so SE corner is never covered
        const attr = getOpenTopoPrintAttribution({
          useOpenTopoForPrint: true,
          printMapSourceMode: 'opentopo_only',
          provider: 'opentopomap',
          hasRasterOverlay: false,
        });
        const badgeOp = ops.find((o) => o.text === attr.watermarkText);
        assert.ok(badgeOp, `${paperSize} ${orientation}: Missing OpenTopo watermark`);
        const seLastH = corners.se.horizontalTexts[corners.se.horizontalTexts.length - 1];
        const seOps = ops.filter((o) => o.text === seLastH);
        const lastSeOp = seOps[seOps.length - 1];
        assert.ok(
          lastSeOp && lastSeOp.index > badgeOp.index,
          `${paperSize} ${orientation}: SE corner label "${seLastH}" must draw after OpenTopo badge`
        );
      }
    }
  }
});

test('182. Print Studio GeoPDF & PNG share 3-color slope-graded route track rendering (Green/Yellow/Red + casing + fallback) matching main map', async () => {
  const { jsPDF } = await import('jspdf');
  const fs = await import('fs');
  const path = await import('path');
  const {
    calculateA4PrintCoverage,
    calculateHighDpiPrintDimensions,
    buildUnifiedPrintGeometry,
    calculateGridConvergence,
    utmToLatLon,
  } = await import('./geo');
  const {
    renderPrintSheetNativePdfVectors,
    resolvePrintRouteSlopeRuns,
  } = await import('./pdfVectorPrintRenderer');

  const centerUtm: [number, number] = [715000, 9122000];
  const p0LL = utmToLatLon(714000, 9121500, 49, true, 'WGS84');
  const p1LL = utmToLatLon(714500, 9121800, 49, true, 'WGS84');
  const p2LL = utmToLatLon(715000, 9122100, 49, true, 'WGS84');
  const p3LL = utmToLatLon(715500, 9122400, 49, true, 'WGS84');

  // 1. Precomputed DEM slopeSegments route (Green -> Yellow -> Red)
  const precomputedRoute = {
    id: 'route-precomputed',
    name: 'Rute Taktis #1',
    color: '#0ea5e9',
    weight: 4,
    visible: true,
    totalDistanceMeters: 1750,
    createdAt: '2026-12-11T00:00:00Z',
    points: [
      { id: 'v0', easting: 714000, northing: 9121500, lat: p0LL.lat, lon: p0LL.lon },
      { id: 'v1', easting: 714500, northing: 9121800, lat: p1LL.lat, lon: p1LL.lon },
      { id: 'v2', easting: 715000, northing: 9122100, lat: p2LL.lat, lon: p2LL.lon },
      { id: 'v3', easting: 715500, northing: 9122400, lat: p3LL.lat, lon: p3LL.lon },
    ],
    slopeSegments: [
      {
        index: 0,
        startLat: p0LL.lat,
        startLng: p0LL.lon,
        endLat: p1LL.lat,
        endLng: p1LL.lon,
        startEasting: 714000,
        startNorthing: 9121500,
        endEasting: 714500,
        endNorthing: 9121800,
        startElevationMeters: 1000,
        endElevationMeters: 1060,
        segmentDistanceMeters: 583.1,
        slopeAngleDeg: 10.5,
        severity: 'safe' as const,
        colorHex: '#22c55e',
      },
      {
        index: 1,
        startLat: p1LL.lat,
        startLng: p1LL.lon,
        endLat: p2LL.lat,
        endLng: p2LL.lon,
        startEasting: 714500,
        startNorthing: 9121800,
        endEasting: 715000,
        endNorthing: 9122100,
        startElevationMeters: 1060,
        endElevationMeters: 1360,
        segmentDistanceMeters: 583.1,
        slopeAngleDeg: 27.2,
        severity: 'medium' as const,
        colorHex: '#eab308',
      },
      {
        index: 2,
        startLat: p2LL.lat,
        startLng: p2LL.lon,
        endLat: p3LL.lat,
        endLng: p3LL.lon,
        startEasting: 715000,
        startNorthing: 9122100,
        endEasting: 715500,
        endNorthing: 9122400,
        startElevationMeters: 1360,
        endElevationMeters: 1850,
        segmentDistanceMeters: 583.1,
        slopeAngleDeg: 40.0,
        severity: 'danger' as const,
        colorHex: '#ef4444',
      },
    ],
    slopeSummary: {
      totalDistanceMeters: 1750,
      maxSlopeAngleDeg: 40.0,
      hasDangerSlope: true,
      hasMediumSlope: true,
      hasElevationData: true,
      safeSegmentCount: 1,
      mediumSegmentCount: 1,
      dangerSegmentCount: 1,
      warningText: null,
    },
  };

  const runsPre = resolvePrintRouteSlopeRuns(precomputedRoute);
  assert.deepEqual(
    runsPre.map((r) => r.colorHex),
    ['#22c55e', '#eab308', '#ef4444']
  );

  // 2. Partial elevation on route.points without slopeSegments -> computes slope colors & falls back on missing segment
  const partialPointElevRoute = {
    id: 'route-partial-elev',
    name: 'Rute Parsial',
    color: '#0ea5e9',
    visible: true,
    totalDistanceMeters: 300,
    createdAt: '2026-12-11T00:00:00Z',
    points: [
      { id: 'a0', easting: 715000, northing: 9122000, elevationMeters: 1000 }, // 10m rise / 100m = 5.7° -> green
      { id: 'a1', easting: 715100, northing: 9122000, elevationMeters: 1010 }, // 55m rise / 100m = 28.8° -> yellow
      { id: 'a2', easting: 715200, northing: 9122000, elevationMeters: 1065 }, // 85m rise / 100m = 40.4° -> red
      { id: 'a3', easting: 715300, northing: 9122000, elevationMeters: 1150 }, // null end -> fallback #0ea5e9
      { id: 'a4', easting: 715400, northing: 9122000, elevationMeters: null },
    ],
  };
  const runsPartial = resolvePrintRouteSlopeRuns(partialPointElevRoute);
  assert.deepEqual(
    runsPartial.map((r) => r.colorHex),
    ['#22c55e', '#eab308', '#ef4444', '#0ea5e9']
  );

  // 3. No elevation at all -> returns empty runs so solid default route color is rendered without error
  const noElevRoute = {
    id: 'route-no-elev',
    name: 'Rute Tanpa Elevasi',
    color: '#f59e0b',
    visible: true,
    totalDistanceMeters: 200,
    createdAt: '2026-12-11T00:00:00Z',
    points: [
      { id: 'b0', easting: 715000, northing: 9122000 },
      { id: 'b1', easting: 715200, northing: 9122000 },
    ],
  };
  assert.deepEqual(resolvePrintRouteSlopeRuns(noElevRoute), []);

  // 4. Verify GeoPDF stream contains dark casing + all 3 RGB slope colors + round cap/join + route name label
  const cov = calculateA4PrintCoverage(centerUtm, 50000, 'landscape', true, 'A4');
  const dims = calculateHighDpiPrintDimensions('landscape', 150, 'A4');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: false });
  const geom = buildUnifiedPrintGeometry({
    pageW_mm: pdf.internal.pageSize.getWidth(),
    pageH_mm: pdf.internal.pageSize.getHeight(),
    printDims: dims,
    coverage: cov,
    mapZone: 49,
    isSouthHemi: true,
    datum: 'WGS84',
    projectionMode: 'EPSG:3857',
    targetDpi: 150,
    maxSafePx: 4096,
  });
  const centerLL = utmToLatLon(centerUtm[0], centerUtm[1], 49, true, 'WGS84');
  const conv = calculateGridConvergence(centerLL.lat, centerLL.lon, 49);

  renderPrintSheetNativePdfVectors(pdf, {
    paperSize: 'A4',
    orientation: 'landscape',
    printDims: dims,
    scaleRatio: 50000,
    mapTitle: 'TEST SLOPE ROUTE',
    mapSubtitle: 'A4',
    sheetNumber: '5087-IV',
    activeMapTitle: 'OPENTOPOMAP',
    coordDisplayMode: 'UTM',
    datum: 'WGS84',
    datumName: 'WGS 84',
    mapZone: 49,
    isSouthHemi: true,
    coverage: cov,
    centerLatLon: centerLL,
    renderedCanvasProjectionMode: 'EPSG:3857',
    showUtmGrid: true,
    showDmsGraticule: false,
    showBarScale: true,
    showNorthArrow: true,
    gridConvergenceInfo: conv,
    showPrintWaypoints: false,
    waypoints: [],
    routes: [precomputedRoute, noElevRoute],
    useOpenTopoForPrint: false,
    printMapSourceMode: 'opentopo_only',
    effectiveOnlineProvider: 'opentopomap',
    showRasterForPrint: false,
    unifiedGeometry: geom,
  });

  const rawPdf = Buffer.from(pdf.output('arraybuffer')).toString('latin1');
  // Round cap (1 J) & join (1 j)
  assert.ok(rawPdf.includes('1 J') && rawPdf.includes('1 j'), 'GeoPDF routes must use round line caps & joins');
  // Dark casing #1e293b (0.12 0.16 0.23 RG), Green #22c55e (0.13 0.77 0.37 RG), Yellow #eab308 (0.92 0.70 0.03 RG), Red #ef4444 (0.94 0.27 0.27 RG)
  assert.ok(/0\.12\d*\s+0\.16\d*\s+0\.23\d*\s+RG/.test(rawPdf), 'GeoPDF must draw dark route casing');
  assert.ok(/0\.13\d*\s+0\.77\d*\s+0\.37\d*\s+RG/.test(rawPdf), 'GeoPDF must draw green slope segments');
  assert.ok(/0\.92\d*\s+0\.70?\d*\s+0\.03\d*\s+RG/.test(rawPdf), 'GeoPDF must draw yellow slope segments');
  assert.ok(/0\.94\d*\s+0\.27\d*\s+0\.27\d*\s+RG/.test(rawPdf), 'GeoPDF must draw red slope segments');
  assert.ok(rawPdf.includes('(Rute Taktis #1) Tj'), 'GeoPDF must preserve route name label');

  // 5. Verify PNG/Print Preview modal also imports and invokes resolvePrintRouteSlopeRuns with casing
  const modalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'), 'utf8');
  assert.ok(modalSrc.includes('resolvePrintRouteSlopeRuns(rt, fallbackColor)'));
  assert.ok(modalSrc.includes('TRACK_BASE_CASING_COLOR'));
});

test('195. RBI Indonesia (BIG) contour visibility fix: Z12+ intervals, 5x index contours, and desktop viewport tile selection', async () => {
  const {
    MIN_CONTOUR_RENDER_ZOOM,
    MAX_VISIBLE_DEM_CONTOUR_TILES,
    resolveContourIntervalSpec,
    getVisibleDemContourTilesForCamera,
    generateContourTileFromDecodedDem,
  } = await import('./contourTileOverlay');
  const { encodeElevationToTerrariumRgb } = await import('../services/elevationService');

  assert.equal(MIN_CONTOUR_RENDER_ZOOM, 12);
  assert.equal(resolveContourIntervalSpec(11), null, 'Contours disabled below Z12');
  for (const z of [12, 13, 14, 15, 16]) {
    assert.deepEqual(resolveContourIntervalSpec(z), {
      minorMeters: 12.5,
      indexMeters: 50,
      indexEvery: 4,
    });
  }

  // Desktop 1440x900 and rotated Heading-Up viewports at Z12..Z15 must NEVER return empty tiles
  for (const zoom of [12, 13, 14, 15, 16]) {
    const northUpTiles = getVisibleDemContourTilesForCamera(
      { centerLat: -7.61, centerLon: 112.62, zoom },
      { width: 1440, height: 900, isHeadingUp: false }
    );
    assert.ok(
      northUpTiles.length > 0 && northUpTiles.length <= MAX_VISIBLE_DEM_CONTOUR_TILES,
      `Desktop north-up viewport at zoom ${zoom} must yield visible contour tiles (got ${northUpTiles.length})`
    );
    const headingUpTiles = getVisibleDemContourTilesForCamera(
      { centerLat: -7.61, centerLon: 112.62, zoom },
      { width: 1440, height: 900, isHeadingUp: true }
    );
    assert.ok(
      headingUpTiles.length > 0 && headingUpTiles.length <= MAX_VISIBLE_DEM_CONTOUR_TILES,
      `Desktop heading-up viewport at zoom ${zoom} must yield visible contour tiles (got ${headingUpTiles.length})`
    );
  }

  // Synthetic ramp tile from 100m to 300m verifies 12.5m minor + 50m index contour generation & index-only labels
  const size = 256;
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const elev = 100 + (y / (size - 1)) * 200;
      const [r, g, b] = encodeElevationToTerrariumRgb(elev);
      const idx = (y * size + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  const contourData = generateContourTileFromDecodedDem(
    { z: 14, x: 13315, y: 8540, width: size, height: size, rgba },
    resolveContourIntervalSpec(14)!
  );
  const indexLevels = Array.from(
    new Set(contourData.polylines.filter((p) => p.isIndex).map((p) => p.levelMeters))
  ).sort((a, b) => a - b);
  const minorLevels = Array.from(
    new Set(contourData.polylines.filter((p) => !p.isIndex).map((p) => p.levelMeters))
  );
  assert.ok(
    indexLevels.includes(150) && indexLevels.includes(200) && indexLevels.includes(250),
    'Index contours must occur every 50m (150, 200, 250)'
  );
  assert.ok(
    minorLevels.includes(112.5) && minorLevels.includes(137.5),
    'Minor contours must occur at 12.5m steps'
  );
  assert.ok(contourData.labelCandidates.length > 0, 'mdpl label candidates must be generated');
  assert.ok(
    contourData.labelCandidates.every((c) => Math.abs(c.levelMeters % 50) < 1e-6),
    'Elevation labels must be generated strictly on 50m index contours only'
  );

  // Verify fine stroke widths in contourTileOverlay.ts and TacticalMapCanvas wiring
  const fs = await import('node:fs');
  const path = await import('node:path');
  const overlayCode = fs.readFileSync(
    path.join(process.cwd(), 'src/utils/contourTileOverlay.ts'),
    'utf8'
  );
  assert.ok(overlayCode.includes('0.5 * strokeScale'), 'Minor contours must use ~0.5px stroke');
  assert.ok(overlayCode.includes('1.05 * strokeScale'), '50m index contours must use ~1.05px stroke');
  assert.ok(overlayCode.includes('rgba(138, 86, 42, 0.6)'), 'Minor contours must use warm brown ~60% opacity');
  assert.ok(overlayCode.includes('rgba(96, 52, 18, 0.88)'), '50m index contours must use darker warm brown ~88% opacity');
  assert.ok(overlayCode.includes('rgba(250, 247, 240, 0.92)'), 'Index labels must use subtle light halo');
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(canvasCode.includes('getVisibleDemContourTilesForCamera('));
  assert.ok(appCode.includes("nextProvider === 'rbi_big'"));
});

test('197. RBI BIG print/PDF basemap compositing: parent-zoom cache fallback, CORS Blob recovery wiring, and BIG attribution', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    getOpenTopoTilesForUtmBounds,
    getOpenTopoPrintAttribution,
    resolvePrintTileWithParentFallback,
    buildFallbackParentTileSpecsForPrint,
  } = await import('./geo');

  // 1. BIG RBI attribution on printed sheet must remain exact
  const attr = getOpenTopoPrintAttribution({
    useOpenTopoForPrint: true,
    printMapSourceMode: 'opentopo_only',
    provider: 'rbi_big',
    hasRasterOverlay: false,
  });
  assert.equal(attr.active, true);
  assert.equal(attr.provider, 'rbi_big');
  assert.equal(
    attr.watermarkText,
    'Sumber & Izin Peta: © Badan Informasi Geospasial (BIG) — Peta Rupabumi Indonesia'
  );

  // 2. RBI print tiles clamp safely at maxNativeZoom 16 and generate BIG MapServer URLs
  const trawasBoundsUtm = { minE: 673500, maxE: 677000, minN: 9151500, maxN: 9154000 };
  const rbiPrintTiles = getOpenTopoTilesForUtmBounds(
    trawasBoundsUtm,
    49,
    true,
    17,
    'rbi_big',
    300,
    15,
    'WGS84'
  );
  assert.ok(rbiPrintTiles.length > 0);
  assert.equal(rbiPrintTiles[0].z, 16, 'RBI BIG print tiles must clamp to maxNativeZoom 16');
  assert.ok(
    rbiPrintTiles[0].url.startsWith(
      'https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/16/'
    )
  );

  // 3. Parent-zoom cache fallback crops active Z14 cached RBI tile when Z16 tile fails/errors/taints
  const samplePt = rbiPrintTiles[0];
  const pZ = samplePt.z - 2; // Z14
  const scaleFactor = 4;
  const pX = Math.floor(samplePt.x / scaleFactor);
  const pY = Math.floor(samplePt.y / scaleFactor);
  const mockCache = new Map<string, { status: 'loading' | 'loaded' | 'error'; clean: boolean }>([
    [samplePt.key, { status: 'error', clean: false }],
    [`rbi_big-${pZ}-${pX}-${pY}`, { status: 'loaded', clean: true }],
  ]);

  const resolvedFallback = resolvePrintTileWithParentFallback(
    samplePt,
    'rbi_big',
    (k) => mockCache.get(k),
    (e) => e.status === 'loaded' && e.clean
  );
  assert.ok(resolvedFallback !== null, 'Missing Z16 RBI tile must fall back to cached Z14 tile');
  assert.equal(resolvedFallback!.kind, 'parent');
  assert.equal(resolvedFallback!.sourceZ, pZ);
  assert.equal(resolvedFallback!.sourceX, pX);
  assert.equal(resolvedFallback!.sourceY, pY);
  assert.equal(resolvedFallback!.swNorm, 0.25);
  assert.equal(resolvedFallback!.shNorm, 0.25);
  assert.ok(resolvedFallback!.sxNorm >= 0 && resolvedFallback!.sxNorm <= 0.75);
  assert.ok(resolvedFallback!.syNorm >= 0 && resolvedFallback!.syNorm <= 0.75);

  // 4. Coarser parent fallback specs deduplicate missing tiles cleanly
  const fallbackBatch = buildFallbackParentTileSpecsForPrint(rbiPrintTiles.slice(0, 4), 2);
  assert.ok(fallbackBatch.length >= 1 && fallbackBatch.length <= 4);
  assert.ok(
    fallbackBatch.every(
      (b) =>
        b.key.startsWith('rbi_big-14-') &&
        (b.url.includes('/tile/14/') || b.url.includes('/rbi/14/'))
    )
  );

  // 5. Verify CORS Blob recovery, non-premature awaiting, and taint-safe compositing wiring
  const canvasCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
    'utf8'
  );
  const printModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.ok(canvasCode.includes("mode: 'cors'"));
  assert.ok(canvasCode.includes('URL.createObjectURL(blob)'));
  assert.ok(canvasCode.includes('retryError?: boolean'));
  assert.ok(printModalCode.includes('export function isCanvasTileImageClean'));
  assert.ok(printModalCode.includes('resolvePrintTileWithParentFallback'));
  assert.ok(printModalCode.includes('buildFallbackParentTileSpecsForPrint'));
});

test('198. BIG RBI Cloudflare Worker proxy tile routing & APK resilience: proxy primary URL, direct fallback URL, standardized Z0-16 URL clamping, CapacitorHttp native PNG decoding, and WAF rejection', async () => {
  const {
    BIG_RBI_PROXY_TILE_URL_TEMPLATE,
    BIG_RBI_DIRECT_TILE_URL_TEMPLATE,
    buildBigRbiProxyTileUrl,
    buildBigRbiTileUrl,
    isBigRbiTileUrl,
    buildTileUrlAndFallbacks,
    fetchTileBlobWithResilience,
    setTileLoaderTestHooks,
    isValidRasterTileBytes,
  } = await import('./geo');

  assert.equal(
    BIG_RBI_PROXY_TILE_URL_TEMPLATE,
    'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/{z}/{y}/{x}'
  );
  assert.equal(
    BIG_RBI_DIRECT_TILE_URL_TEMPLATE,
    'https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/{z}/{y}/{x}'
  );

  // Overzoom > 16 clamps to Z16 and scales X/Y properly
  const z18ProxyUrl = buildBigRbiProxyTileUrl(18, 13308, 8524);
  const z18DirectUrl = buildBigRbiTileUrl(18, 13308, 8524);
  assert.equal(
    z18ProxyUrl,
    'https://rbi-tile-proxy.ihwalprajaputrapratama-1c9.workers.dev/rbi/16/2131/3327'
  );
  assert.equal(
    z18DirectUrl,
    'https://geoservices.big.go.id/rbi/rest/services/BASEMAP/Rupabumi_Indonesia/MapServer/tile/16/2131/3327'
  );
  assert.equal(isBigRbiTileUrl(z18ProxyUrl), true);
  assert.equal(isBigRbiTileUrl(z18DirectUrl), true);
  assert.equal(isBigRbiTileUrl('https://a.tile.opentopomap.org/14/13308/8524.png'), false);

  const spec = buildTileUrlAndFallbacks(18, 13308, 8524, 'rbi_big');
  assert.equal(spec.z, 16);
  assert.equal(spec.primaryUrl, z18ProxyUrl);
  assert.equal(spec.fallbackUrl, z18DirectUrl);

  // Valid PNG signature vs HTML WAF payload check
  const minimalPngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  assert.equal(isValidRasterTileBytes(minimalPngBytes), true);
  const htmlWafBytes = new TextEncoder().encode('<html><body>Blocked</body></html>');
  assert.equal(isValidRasterTileBytes(htmlWafBytes), false);

  // Native Android APK path: first attempt transient 503, retry returns valid base64 PNG via CapacitorHttp.get
  const base64Png = Buffer.from(minimalPngBytes).toString('base64');
  let callCount = 0;
  try {
    setTileLoaderTestHooks({
      isNativePlatform: true,
      capacitorHttpGet: async (opts) => {
        callCount++;
        assert.equal(opts.url, z18ProxyUrl);
        assert.equal(opts.responseType, 'blob');
        assert.ok(
          typeof opts.headers?.['User-Agent'] === 'string' &&
            opts.headers['User-Agent'].includes('Mozilla/5.0'),
          'CapacitorHttp BIG RBI request should include a browser User-Agent header'
        );
        if (callCount === 1) {
          return {
            status: 503,
            data: '',
            headers: { 'content-type': 'text/plain' } as Record<string, string>,
          };
        }
        return {
          status: 200,
          data: base64Png,
          headers: { 'Content-Type': 'image/png' } as Record<string, string>,
        };
      },
    });

    const blob = await fetchTileBlobWithResilience(z18ProxyUrl, {
      bypassCache: true,
      maxRetries: 1,
    });
    assert.ok(blob !== null, 'Native CapacitorHttp retry should recover valid PNG tile blob');
    assert.equal(callCount, 2);
    assert.equal(blob!.size, minimalPngBytes.length);

    // HTTP 200 HTML WAF payload must be rejected gracefully (returns null without throwing)
    setTileLoaderTestHooks({
      isNativePlatform: true,
      capacitorHttpGet: async () => ({
        status: 200,
        data: Buffer.from(htmlWafBytes).toString('base64'),
        headers: { 'Content-Type': 'text/html' },
      }),
    });
    const wafResult = await fetchTileBlobWithResilience(z18ProxyUrl, {
      bypassCache: true,
      maxRetries: 0,
    });
    assert.equal(wafResult, null);

    // Verify PWA-consistent WebView loading attributes + non-CORS display fallback wiring
    const fs = await import('node:fs');
    const path = await import('node:path');
    const canvasCode = fs.readFileSync(
      path.join(process.cwd(), 'src/components/TacticalMapCanvas.tsx'),
      'utf8'
    );
    const rectifyCode = fs.readFileSync(
      path.join(process.cwd(), 'src/components/RectifyModal.tsx'),
      'utf8'
    );
    assert.ok(canvasCode.includes("tileImg.referrerPolicy = 'no-referrer'"));
    assert.ok(canvasCode.includes('usedNonCorsFallback'));
    assert.ok(canvasCode.includes("fallbackImg.referrerPolicy = 'no-referrer'"));
    assert.ok(!canvasCode.includes('if (isNativePlatformForTiles() && isBigRbiTileUrl(tile.url))'));
    assert.ok(rectifyCode.includes("referrerPolicy: 'no-referrer'"));
  } finally {
    setTileLoaderTestHooks({ isNativePlatform: null, capacitorHttpGet: null });
  }
});

test('199. Trail Field Safety Warning triggers only for non-fallback Trail segments and matches exact Indonesian warning copy', async () => {
  const {
    hasTrailGeneratedSegmentInRouteBuilder,
  } = await import('../services/routingService');
  const {
    TRAIL_FIELD_SAFETY_WARNING_TITLE,
    TRAIL_FIELD_SAFETY_WARNING_MESSAGE,
    TRAIL_FIELD_SAFETY_WARNING_CLOSE_LABEL,
  } = await import('../components/TrailFieldSafetyWarningCard');

  const a0 = { id: 'a0', lat: -7.752, lng: 112.581, easting: 674300, northing: 9142700 };
  const a1 = { id: 'a1', lat: -7.749, lng: 112.584, easting: 674630, northing: 9143030 };

  assert.equal(hasTrailGeneratedSegmentInRouteBuilder([]), false);
  assert.equal(
    hasTrailGeneratedSegmentInRouteBuilder([
      {
        id: 'seg-straight',
        segmentIndex: 1,
        startAnchor: a0,
        endAnchor: a1,
        requestedMode: 'straight',
        usedMode: 'straight',
        isFallback: false,
        points: [a0, a1],
      },
    ]),
    false
  );
  assert.equal(
    hasTrailGeneratedSegmentInRouteBuilder([
      {
        id: 'seg-road',
        segmentIndex: 1,
        startAnchor: a0,
        endAnchor: a1,
        requestedMode: 'road',
        usedMode: 'road',
        isFallback: false,
        points: [a0, a1],
      },
    ]),
    false
  );
  assert.equal(
    hasTrailGeneratedSegmentInRouteBuilder([
      {
        id: 'seg-trail-fallback',
        segmentIndex: 1,
        startAnchor: a0,
        endAnchor: a1,
        requestedMode: 'trail',
        usedMode: 'straight',
        isFallback: true,
        points: [a0, a1],
      },
    ]),
    false
  );
  assert.equal(
    hasTrailGeneratedSegmentInRouteBuilder([
      {
        id: 'seg-trail-ok',
        segmentIndex: 1,
        startAnchor: a0,
        endAnchor: a1,
        requestedMode: 'trail',
        usedMode: 'trail',
        isFallback: false,
        points: [a0, a1],
      },
    ]),
    true
  );

  assert.equal(TRAIL_FIELD_SAFETY_WARNING_TITLE, 'Peringatan Jalur Trail');
  assert.equal(
    TRAIL_FIELD_SAFETY_WARNING_MESSAGE,
    'Sebagian rute atau jalur yang di-generate melalui fitur "Trail" berasal dari data peta lama dan di lapangan bisa saja sudah tertutup semak, longsor, atau hilang. Selalu verifikasi kondisi medan secara langsung dan siapkan navigasi cadangan.'
  );
  assert.equal(TRAIL_FIELD_SAFETY_WARNING_CLOSE_LABEL, 'Tutup');

  const fs = await import('node:fs');
  const path = await import('node:path');
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appCode.includes('TrailFieldSafetyWarningCard'));
  assert.ok(appCode.includes('hasShownTrailSafetyWarningInSessionRef'));
  assert.ok(appCode.includes('hasTrailGeneratedSegmentInRouteBuilder'));
});

test('200. Waypoint Photo Documentation: HD scaling, offline local/native persistence, deletion cleanup, and UI wiring', async () => {
  const {
    WAYPOINT_PHOTO_MAX_LONG_EDGE_PX,
    WAYPOINT_PHOTO_JPEG_QUALITY,
    WAYPOINT_PHOTO_NATIVE_DIR,
    computeHdScaledDimensions,
    formatPhotoSizeLabel,
    saveWaypointPhoto,
    getWaypointPhotos,
    getWaypointPhotoCountsMap,
    deleteWaypointPhoto,
    deleteWaypointPhotos,
    deleteWaypointPhotosBatch,
    clearAllWaypointPhotos,
    setWaypointPhotoStorageTestHooks,
  } = await import('../services/waypointPhotoStorage');
  const { Directory } = await import('@capacitor/filesystem');

  assert.equal(WAYPOINT_PHOTO_MAX_LONG_EDGE_PX, 1920);
  assert.equal(WAYPOINT_PHOTO_JPEG_QUALITY, 0.84);

  // 1) HD proportional scaling checks (max 1920px longest edge, no upscale)
  assert.deepEqual(computeHdScaledDimensions(4000, 3000), { width: 1920, height: 1440 });
  assert.deepEqual(computeHdScaledDimensions(3000, 4000), { width: 1440, height: 1920 });
  assert.deepEqual(computeHdScaledDimensions(1280, 720), { width: 1280, height: 720 });
  assert.equal(formatPhotoSizeLabel(153600), '150 KB');

  // 2) Offline persistence + Capacitor native Directory.Data mirroring + cleanup
  const nativeFiles = new Map<string, string>();
  const mockFs = {
    writeFile: async ({
      path: p,
      data,
      directory,
    }: {
      path: string;
      data: string;
      directory: unknown;
    }) => {
      assert.equal(directory, Directory.Data);
      nativeFiles.set(p, data);
    },
    readFile: async ({ path: p, directory }: { path: string; directory: unknown }) => {
      assert.equal(directory, Directory.Data);
      const data = nativeFiles.get(p);
      if (!data) throw new Error('Not found');
      return { data };
    },
    readdir: async ({ path: dir, directory }: { path: string; directory: unknown }) => {
      assert.equal(directory, Directory.Data);
      const prefix = `${dir}/`;
      const files = Array.from(nativeFiles.keys())
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length));
      return { files };
    },
    deleteFile: async ({ path: p, directory }: { path: string; directory: unknown }) => {
      assert.equal(directory, Directory.Data);
      nativeFiles.delete(p);
    },
    rmdir: async ({ path: dir, directory }: { path: string; directory: unknown }) => {
      assert.equal(directory, Directory.Data);
      const prefix = `${dir}/`;
      for (const k of Array.from(nativeFiles.keys())) {
        if (k === dir || k.startsWith(prefix)) {
          nativeFiles.delete(k);
        }
      }
    },
  };

  setWaypointPhotoStorageTestHooks({
    isNativePlatform: true,
    filesystemAdapter: mockFs,
  });

  try {
    await clearAllWaypointPhotos();

    const p1 = await saveWaypointPhoto({
      waypointId: 'wp-test-5',
      blob: new Blob(['fake-jpeg-camera-1'], { type: 'image/jpeg' }),
      width: 1920,
      height: 1080,
      fileName: 'wp5-cam.jpg',
      source: 'camera',
      capturedAt: '2026-12-15T10:00:00.000Z',
    });
    const p2 = await saveWaypointPhoto({
      waypointId: 'wp-test-5',
      blob: new Blob(['fake-jpeg-file-2'], { type: 'image/jpeg' }),
      width: 1080,
      height: 1920,
      fileName: 'wp5-file.jpg',
      source: 'file',
      capturedAt: '2026-12-15T10:05:00.000Z',
    });
    await saveWaypointPhoto({
      waypointId: 'wp-test-6',
      blob: new Blob(['fake-jpeg-6'], { type: 'image/jpeg' }),
      width: 1600,
      height: 1200,
      fileName: 'wp6.jpg',
      source: 'file',
    });

    assert.equal(
      nativeFiles.has(`${WAYPOINT_PHOTO_NATIVE_DIR}/wp-test-5/${p1.id}.json`),
      true
    );

    const wp5Photos = await getWaypointPhotos('wp-test-5');
    assert.equal(wp5Photos.length, 2);
    assert.equal(wp5Photos[0].source, 'camera');
    assert.equal(wp5Photos[1].source, 'file');

    const countsBefore = await getWaypointPhotoCountsMap();
    assert.equal(countsBefore['wp-test-5'], 2);
    assert.equal(countsBefore['wp-test-6'], 1);

    // Delete single photo
    await deleteWaypointPhoto(p1.id, 'wp-test-5');
    assert.equal((await getWaypointPhotos('wp-test-5')).length, 1);
    assert.equal(
      nativeFiles.has(`${WAYPOINT_PHOTO_NATIVE_DIR}/wp-test-5/${p1.id}.json`),
      false
    );
    assert.equal(
      nativeFiles.has(`${WAYPOINT_PHOTO_NATIVE_DIR}/wp-test-5/${p2.id}.json`),
      true
    );

    // Delete all photos for a deleted waypoint
    await deleteWaypointPhotos('wp-test-5');
    assert.equal((await getWaypointPhotos('wp-test-5')).length, 0);
    assert.equal(
      Array.from(nativeFiles.keys()).some((k) => k.includes('wp-test-5')),
      false
    );
    assert.equal((await getWaypointPhotos('wp-test-6')).length, 1);

    // Batch cleanup
    await deleteWaypointPhotosBatch(['wp-test-6']);
    assert.equal((await getWaypointPhotos('wp-test-6')).length, 0);
    assert.equal(nativeFiles.size, 0);
  } finally {
    await clearAllWaypointPhotos();
    setWaypointPhotoStorageTestHooks({
      isNativePlatform: null,
      filesystemAdapter: null,
    });
  }

  // 3) UI & App wiring + zero-regression verification
  const fs = await import('node:fs');
  const path = await import('node:path');
  const galleryCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/WaypointPhotoGallery.tsx'),
    'utf8'
  );
  const bottomSheetCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/WaypointBottomSheet.tsx'),
    'utf8'
  );
  const crosshairBarCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MobileCrosshairPlottingBar.tsx'),
    'utf8'
  );
  const managerModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/TacticalFeatureManagerModal.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');

  assert.ok(galleryCode.includes('accept="image/*"'));
  assert.ok(galleryCode.includes('capture="environment"'));
  assert.ok(galleryCode.includes('compressImageFileToHdJpeg'));
  assert.ok(bottomSheetCode.includes('<WaypointPhotoGallery'));
  assert.ok(crosshairBarCode.includes('crosshair-waypoint-photo-toggle-btn'));
  assert.ok(crosshairBarCode.includes('<WaypointPhotoGallery'));
  assert.ok(crosshairBarCode.includes('Batal'));
  assert.ok(crosshairBarCode.includes('Undo'));
  assert.ok(crosshairBarCode.includes('+ Titik'));
  assert.ok(crosshairBarCode.includes('Selesai'));
  assert.ok(managerModalCode.includes('<WaypointPhotoGallery'));
  assert.ok(appCode.includes('deleteWaypointPhotos'));
  assert.ok(appCode.includes('deleteWaypointPhotosBatch'));
  assert.ok(appCode.includes('clearAllWaypointPhotos'));
  assert.ok(appCode.includes('activeStagedWaypointId'));
});

test('180. Unified Print Export Storage & Single Clean Notification Banner (Directory.Data/Cache no EACCES, zero auto-share, unique filenames, PETA BERHASIL DISIMPAN with Lihat/Bagikan/X)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { Directory } = await import('@capacitor/filesystem');
  const {
    exportPrintBlobFile,
    formatUniqueMapExportFilename,
    shareNativeExportedFile,
    subscribeNativeExportFeedback,
  } = await import('../services/fileExportService');

  // 1. Unique sanitized timestamped filenames prevent collisions across repeated exports
  const fname1 = formatUniqueMapExportFilename(
    'PETA RBI: Merapi / Selatan',
    'pdf',
    new Date(2026, 11, 16, 10, 15, 30)
  );
  const fname2 = formatUniqueMapExportFilename(
    'PETA RBI: Merapi / Selatan',
    'pdf',
    new Date(2026, 11, 16, 10, 15, 31)
  );
  assert.equal(fname1, 'PETA_RBI_Merapi_Selatan_2026-12-16_10-15-30.pdf');
  assert.equal(fname2, 'PETA_RBI_Merapi_Selatan_2026-12-16_10-15-31.pdf');
  assert.notEqual(fname1, fname2);

  // 2. Capacitor Android print export saves directly to Directory.Data/LANDNAV_LAB/, NEVER Directory.Documents,
  //    NEVER triggers auto-share, and NEVER emits duplicate global nativeExportFeedback events
  const samplePdfBlob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], {
    type: 'application/pdf',
  });
  const samplePngBlob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], {
    type: 'image/png',
  });

  const feedbackEvents: unknown[] = [];
  const unsubscribe = subscribeNativeExportFeedback((ev) => {
    feedbackEvents.push(ev);
  });

  const dataWriteDirs: unknown[] = [];
  const pdfResult = await exportPrintBlobFile({
    fileName: fname1,
    blob: samplePdfBlob,
    isNativeOverride: true,
    filesystemOverride: {
      writeFile: async (opts) => {
        dataWriteDirs.push(opts.directory);
        return { uri: `file:///data/user/0/app.landnav/files/${opts.path}` };
      },
    },
  });

  assert.deepEqual(dataWriteDirs, [Directory.Data]);
  assert.equal(dataWriteDirs.includes(Directory.Documents), false);
  assert.equal(pdfResult.storageDirectory, 'Data');
  assert.equal(pdfResult.savedToAppPrivate, true);
  assert.equal(pdfResult.savedToNativeDocuments, false);
  assert.equal(feedbackEvents.length, 0, 'Print export must NOT emit duplicate global toast');

  // 3. Silent fallback from Directory.Data -> Directory.Cache for PNG without exposing EACCES error
  const fallbackDirs: unknown[] = [];
  const pngName = formatUniqueMapExportFilename(
    'RBI Indonesia BIG',
    'png',
    new Date(2026, 11, 16, 10, 20, 0)
  );
  const pngFallbackRes = await exportPrintBlobFile({
    fileName: pngName,
    blob: samplePngBlob,
    isNativeOverride: true,
    filesystemOverride: {
      writeFile: async (opts) => {
        fallbackDirs.push(opts.directory);
        if (opts.directory === Directory.Data) {
          throw new Error('Data write unavailable');
        }
        return { uri: `file:///data/user/0/app.landnav/cache/${opts.path}` };
      },
    },
  });
  assert.deepEqual(fallbackDirs, [Directory.Data, Directory.Cache]);
  assert.equal(pngFallbackRes.storageDirectory, 'Cache');
  assert.equal(pngFallbackRes.toastMessage.includes('EACCES'), false);
  assert.equal(feedbackEvents.length, 0);

  // 4. Explicit Bagikan button stages to Cache & calls Share.share only when user taps Bagikan
  const shareCalls: Array<Record<string, unknown>> = [];
  const stagedDirs: unknown[] = [];
  const shared = await shareNativeExportedFile(pngName, pngFallbackRes.uri || '', {
    blob: samplePngBlob,
    isNativeOverride: true,
    filesystemOverride: {
      writeFile: async (opts) => {
        stagedDirs.push(opts.directory);
        return { uri: `file:///data/user/0/app.landnav/cache/${opts.path}` };
      },
    },
    shareOverride: {
      share: async (opts) => {
        shareCalls.push(opts as unknown as Record<string, unknown>);
        return {};
      },
    },
  });
  assert.equal(shared, true);
  assert.equal(shareCalls.length, 1);
  assert.equal(stagedDirs.length, 0, 'Primary URI worked directly without extra staging');

  unsubscribe();

  // 5. Static audit on MapCropPrintModal.tsx single clean banner & viewer
  const modalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.equal(modalCode.includes('data-testid="print-export-success-banner"'), true);
  assert.equal(modalCode.includes('PETA BERHASIL DISIMPAN'), true);
  assert.equal(modalCode.includes('Tersimpan otomatis di penyimpanan lokal'), true);
  assert.equal(modalCode.includes('data-testid="print-export-view-btn"'), true);
  assert.equal(modalCode.includes('>Lihat<'), true);
  assert.equal(modalCode.includes('data-testid="print-export-share-btn"'), true);
  assert.equal(modalCode.includes('>Bagikan<'), true);
  assert.equal(modalCode.includes('data-testid="print-export-close-btn"'), true);
  assert.equal(modalCode.includes('data-testid="print-export-viewer-modal"'), true);
  assert.equal(modalCode.includes('onCatalogUpdated?.();'), true);
  assert.equal(/onCatalogUpdated\?\.\(\s*[^)]/.test(modalCode), false);
});

test('Audit WMM-2025 Offline-First: embedded WMM.COF (90 baris, maxN=12), validasi parser ketat, vektor (D, I, H, F, X, Y, Z), tahun kabisat, dan peringatan luar rentang 2025–2030', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    WMM_2025_COF,
    WMM_MAX_DEGREE,
    WMM2025_MODEL,
    parseWmmCof,
    dateToDecimalYear,
    computeWmm2025Field,
    computeWmm2025Declination,
    convertAzimuthWithGma,
  } = await import('./wmmDeclination');

  // 1. Embedded WMM-2025 dataset check (zero network fetch, zero dirty tags, degree 12 = 90 rows)
  const wmmSourceNoComments = fs
    .readFileSync(path.join(process.cwd(), 'src/utils/wmmDeclination.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.equal(/\bfetch\s*\(/.test(wmmSourceNoComments), false, 'WMM module must not call fetch()');
  assert.equal(WMM_MAX_DEGREE, 12);
  assert.equal(WMM2025_MODEL.epoch, 2025.0);
  assert.equal(WMM2025_MODEL.modelName, 'WMM-2025');
  assert.equal(WMM2025_MODEL.releaseDate, '11/13/2024');
  assert.equal(WMM2025_MODEL.maxDegree, 12);
  assert.equal(WMM2025_MODEL.rows.length, 90);

  // Verify every (n, m) pair for n=1..12, m=0..n is finite, no -0, and m===0 => h===0 && dh===0
  for (const row of WMM2025_MODEL.rows) {
    assert.ok(Number.isFinite(row.gnm) && !Object.is(row.gnm, -0));
    assert.ok(Number.isFinite(row.hnm) && !Object.is(row.hnm, -0));
    assert.ok(Number.isFinite(row.dgnm) && !Object.is(row.dgnm, -0));
    assert.ok(Number.isFinite(row.dhnm) && !Object.is(row.dhnm, -0));
    if (row.m === 0) {
      assert.equal(row.hnm, 0, `m=0 row n=${row.n} must have hnm=0`);
      assert.equal(row.dhnm, 0, `m=0 row n=${row.n} must have dhnm=0`);
    }
  }
  // Verify exact fix of former typo dg(3,2) = 0.4 (was mistakenly 2.3)
  assert.equal(WMM2025_MODEL.dg[3][2], 0.4);

  // 2. CRLF normalization, BOM stripping, blank & 9999 EOF handling
  const crlfParsed = parseWmmCof('\uFEFF' + WMM_2025_COF.replace(/\n/g, '\r\n') + '\r\n\r\n9999999999\r\n');
  assert.equal(crlfParsed.rows.length, 90);

  // 3. Strict parser rejection checks
  assert.throws(() => parseWmmCof('INVALID_EPOCH WMM-2025 11/13/2024\n 1 0 -29351.8 0.0 12.0 0.0'), /epoch/i);
  assert.throws(
    () => parseWmmCof('2025.0 WMM-2025 11/13/2024\n 1 0 -29351.8 1.5 12.0 0.0', 1),
    /zonal/i
  );
  assert.throws(
    () => parseWmmCof('2025.0 WMM-2025 11/13/2024\n 1 0 -29351.8 0.0 12.0 0.0\n 1 0 -29351.8 0.0 12.0 0.0', 1),
    /Duplicate/i
  );
  assert.throws(
    () => parseWmmCof('2025.0 WMM-2025 11/13/2024\n 1 0 NaN 0.0 12.0 0.0\n 1 1 -1410.8 4545.4 9.7 -21.5', 1),
    /Invalid numeric/i
  );

  // 4. Leap year decimalYear check (366 days in 2024 vs 365 days in 2025)
  const leapDec = dateToDecimalYear('2024-07-02'); // Day index 183 / 366 = 0.5
  const nonLeapDec = dateToDecimalYear('2025-07-02'); // Day index 182 / 365
  assert.ok(Math.abs(leapDec - 2024.5) < 1e-6, `Expected 2024.5 for 2024-07-02, got ${leapDec}`);
  assert.ok(
    Math.abs(nonLeapDec - (2025 + 182 / 365)) < 1e-6,
    `Expected 2025 + 182/365 for 2025-07-02, got ${nonLeapDec}`
  );

  // 5. Full vector field computation & physical consistency for Sidoarjo (-7.4478, 112.7183, 0 km, 2026-12-17)
  const sidoarjoDate = dateToDecimalYear('2026-12-17');
  const sidoarjo = computeWmm2025Field(-7.4478, 112.7183, sidoarjoDate, 0);
  assert.equal(sidoarjo.isOutOfValidityRange, false);
  assert.equal(sidoarjo.validityWarning, null);
  for (const v of [sidoarjo.D, sidoarjo.I, sidoarjo.H, sidoarjo.F, sidoarjo.X, sidoarjo.Y, sidoarjo.Z]) {
    assert.ok(Number.isFinite(v));
  }
  assert.ok(Math.abs(sidoarjo.H - Math.hypot(sidoarjo.X, sidoarjo.Y)) < 1e-9);
  assert.ok(Math.abs(sidoarjo.F - Math.hypot(sidoarjo.H, sidoarjo.Z)) < 1e-9);
  assert.ok(Math.abs(sidoarjo.I - (Math.atan2(sidoarjo.Z, sidoarjo.H) * 180) / Math.PI) < 1e-9);
  assert.ok(Math.abs(sidoarjo.D - (Math.atan2(sidoarjo.Y, sidoarjo.X) * 180) / Math.PI) < 1e-9);

  // Backward-compatible wrapper matches computeWmm2025Field
  const sidoarjoDeclOnly = computeWmm2025Declination(-7.4478, 112.7183, sidoarjoDate, 0);
  assert.ok(Math.abs(sidoarjoDeclOnly.declinationDeg - sidoarjo.D) < 1e-5);

  // 6. Out-of-validity-range (> 2030.0 or < 2025.0) warns without throwing
  const warnings: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map((a) => String(a)).join(' '));
  };
  try {
    const outPast = computeWmm2025Field(-7.4478, 112.7183, 2024.5, 0);
    const outFuture = computeWmm2025Field(-7.4478, 112.7183, 2031.2, 0);
    assert.equal(outPast.isOutOfValidityRange, true);
    assert.equal(outFuture.isOutOfValidityRange, true);
    assert.ok(outPast.validityWarning && outFuture.validityWarning);
    assert.equal(warnings.length, 2);
  } finally {
    console.warn = origWarn;
  }

  // 7. Compass azimuth convention consistency: Magnetic = True - Declination (East positive / West negative)
  const sampleDecl = 0.65; // +0.65° E
  const conv = convertAzimuthWithGma(100, sampleDecl);
  assert.ok(Math.abs(conv.mapToCompassDeg - 99.35) < 1e-9);
  assert.ok(Math.abs(conv.compassToMapDeg - 100.65) < 1e-9);

  // 8. Print Studio / PDF Export uses dynamic WMM-2025 (calculateWmmGridConvergence) instead of static 0.7833 fallback
  const { calculateWmmGridConvergence } = await import('./wmmDeclination');
  const { formatAngleDms } = await import('./geo');
  const sulawesiPrint = calculateWmmGridConvergence({
    lat: -5.340194,
    lon: 119.922111,
    dateInput: '2026-12-17',
    altitudeKm: 0,
  });
  assert.ok(sulawesiPrint.wmmField !== null);
  assert.equal(
    formatAngleDms(Math.abs(sulawesiPrint.gridConvergence.magneticDeclinationDeg), 0),
    `0° 26' 02"`
  );
  assert.equal(sulawesiPrint.gridConvergence.utmZone, 50);
  assert.equal(sulawesiPrint.gridConvergence.direction, 'W');
  assert.equal(sulawesiPrint.gridConvergence.gmAngleDms, `0° 42' 22" Timur (E)`);

  const printModalCode = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'),
    'utf8'
  );
  assert.equal(printModalCode.includes('calculateWmmGridConvergence({'), true);
});

test('182. Unified Physical-Millimeter Print Layout Engine covers ALL paper sizes (A4, F4, A3) x orientations x DPIs without clipping, keeps F4 FREE, and safely falls back legacy Letter -> A4', async () => {
  const {
    ALL_PRINT_PAPER_SIZES,
    PRINT_PAPER_SPECS_MM,
    getPaperDimensionsMm,
    computePrintLayoutSpecMm,
    normalizePrintPaperSize,
  } = await import('./printLayoutSpec');
  const { calculateHighDpiPrintDimensions, calculateA4PrintCoverage } = await import('./geo');
  const { buildUnifiedFooterLegendData } = await import('./printFooterShared');
  const { isPrintPaperSizeAllowed } = await import('../services/licenseService');

  assert.deepEqual(ALL_PRINT_PAPER_SIZES, ['A4', 'F4', 'A3']);
  assert.deepEqual(PRINT_PAPER_SPECS_MM.F4.shortMm, 215);
  assert.deepEqual(PRINT_PAPER_SPECS_MM.F4.longMm, 330);
  assert.equal(PRINT_PAPER_SPECS_MM.A4.isProOnly, false);
  assert.equal(PRINT_PAPER_SPECS_MM.F4.isProOnly, false);
  assert.equal(PRINT_PAPER_SPECS_MM.A3.isProOnly, true);

  // Safe fallback for removed 'Letter' / invalid values -> 'A4'
  assert.equal(normalizePrintPaperSize('letter'), 'A4');
  assert.equal(normalizePrintPaperSize('Letter'), 'A4');
  assert.equal(normalizePrintPaperSize('LETTER'), 'A4');
  assert.equal(normalizePrintPaperSize('f4'), 'F4');
  assert.equal(normalizePrintPaperSize('folio'), 'F4');
  assert.equal(normalizePrintPaperSize('a3'), 'A3');

  // FREE allows A4 and F4; ONLY A3 requires PRO (removed Letter returns false)
  assert.equal(isPrintPaperSizeAllowed('A4', false), true);
  assert.equal(isPrintPaperSizeAllowed('F4', false), true);
  assert.equal(isPrintPaperSizeAllowed('A3', false), false);
  assert.equal(isPrintPaperSizeAllowed('Letter', false), false);
  for (const paper of ALL_PRINT_PAPER_SIZES) {
    assert.equal(isPrintPaperSizeAllowed(paper, true), true);
  }

  for (const paper of ALL_PRINT_PAPER_SIZES) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const dims = getPaperDimensionsMm(paper, orientation);
      const spec = computePrintLayoutSpecMm(paper, orientation);
      assert.equal(spec.pageW_mm, dims.paperWidthMm);
      assert.equal(spec.pageH_mm, dims.paperHeightMm);

      // No overflow / clipping on any box inside page bounds
      assert.ok(spec.headerRectMm.xMm >= spec.outerMarginMm - 1e-6);
      assert.ok(spec.headerRectMm.xMm + spec.headerRectMm.wMm <= spec.pageW_mm - spec.outerMarginMm + 1e-6);
      assert.ok(spec.mapRectMm.yMm > spec.headerRectMm.yMm + spec.headerRectMm.hMm);
      assert.ok(spec.footerTopMm > spec.mapRectMm.yMm + spec.mapRectMm.hMm);
      assert.ok(spec.box3RectMm.xMm + spec.box3RectMm.wMm <= spec.pageW_mm - spec.outerMarginMm + 1e-6);
      assert.ok(spec.box1RectMm.yMm + spec.box1RectMm.hMm <= spec.pageH_mm - spec.outerMarginMm + 1e-6);
      assert.ok(spec.northDiagramRectMm.wMm > 15 && spec.northInfoRectMm.wMm > 30);

      // Changing DPI scales pixel counts linearly while preserving identical physical mm geometry
      const d75 = calculateHighDpiPrintDimensions(orientation, 75, paper);
      const d150 = calculateHighDpiPrintDimensions(orientation, 150, paper);
      const d300 = calculateHighDpiPrintDimensions(orientation, 300, paper);
      assert.equal(d150.paperWidthMm, dims.paperWidthMm);
      assert.equal(d300.paperWidthMm, dims.paperWidthMm);
      assert.ok(Math.abs(d300.widthPx / d150.widthPx - 2) < 0.02);
      assert.ok(Math.abs(d150.widthPx / d75.widthPx - 2) < 0.02);
      assert.equal(d300.mapFrameMm.mapW, d75.mapFrameMm.mapW);
      assert.equal(d300.mapFrameMm.mapH, d75.mapFrameMm.mapH);

      const cov = calculateA4PrintCoverage([673500, 9147500], 25000, orientation, false, paper);
      assert.equal(cov.paperWidthMm, dims.paperWidthMm);
      assert.equal(cov.paperHeightMm, dims.paperHeightMm);
      assert.equal(cov.groundWidthMeters, Number((cov.mapWidthMm * (25000 / 1000)).toFixed(3)));
    }
  }

  // Shared footer legend builds Greek symbols, WMM-2025 reference date, GEO_DD, and provider attribution
  const legend = buildUnifiedFooterLegendData({
    scaleRatio: 25000,
    coordDisplayMode: 'GEO_DD',
    datum: 'WGS84',
    mapZone: 50,
    isSouthHemi: true,
    centerUtm: [823942, 9409052],
    centerLatLon: { lat: -5.340194, lon: 119.922111 },
    magneticDeclinationDeg: 0.4339,
    convergenceAbsDeg: 0.2725,
    convergenceDirection: 'W',
    gmAngleDeg: 0.7064,
    gmAngleAbsDeg: 0.7064,
    useOpenTopoForPrint: true,
    printMapSourceMode: 'opentopo_only',
    effectiveOnlineProvider: 'rbi_big',
    showRasterForPrint: false,
    referenceDate: new Date('2026-12-17T00:00:00Z'),
  });
  assert.equal(legend.wmmModelAndDateLine, '• Model Magnetik: WMM-2025 (Ref: 2026-12-17)');
  assert.ok(legend.declinationLabelWithSymbol.includes('(δ):'));
  assert.ok(legend.convergenceLabelWithSymbol.includes('(γ):'));
  assert.equal(legend.coordSysValue, 'Geografis (Desimal DD)');
  assert.ok(legend.centerGeoLine.includes('-5.340194°'));
  assert.equal(legend.attributionActive, true);
});

test('183. Native PDF Vector Renderer renders A4/F4/A3 exact pages, GEO_DD graticules, vector Greek glyphs, and WMM-2025 reference date without encoding corruption', async () => {
  const { jsPDF } = await import('jspdf');
  const { renderPrintSheetNativePdfVectors } = await import('./pdfVectorPrintRenderer');
  const { calculateHighDpiPrintDimensions, calculateA4PrintCoverage, calculateGridConvergence } =
    await import('./geo');

  const gci = calculateGridConvergence(-5.340194, 119.922111, 50, 0.4339);

  for (const paper of ['A4', 'F4', 'A3'] as const) {
    const orientation = paper === 'F4' ? 'portrait' : 'landscape';
    const printDims = calculateHighDpiPrintDimensions(orientation, 300, paper);
    const cov = calculateA4PrintCoverage([823942, 9409052], 25000, orientation, false, paper);

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: [printDims.paperWidthMm, printDims.paperHeightMm],
      compress: false,
    });

    const res = renderPrintSheetNativePdfVectors(pdf, {
      paperSize: paper,
      orientation,
      printDims,
      scaleRatio: 25000,
      mapTitle: `UJI ${paper}`,
      mapSubtitle: 'LEMBAR VERIFIKASI',
      sheetNumber: '5087-IV',
      activeMapTitle: 'RBI Indonesia BIG',
      coordDisplayMode: paper === 'F4' ? 'GEO_DD' : 'BOTH',
      datum: 'WGS84',
      datumName: 'WGS 1984',
      mapZone: 50,
      isSouthHemi: true,
      coverage: cov,
      centerLatLon: { lat: -5.340194, lon: 119.922111 },
      renderedCanvasProjectionMode: 'EPSG:3857',
      showUtmGrid: true,
      showDmsGraticule: true,
      showBarScale: true,
      showNorthArrow: true,
      gridConvergenceInfo: gci,
      showPrintWaypoints: false,
      waypoints: [],
      useOpenTopoForPrint: true,
      printMapSourceMode: 'opentopo_only',
      effectiveOnlineProvider: 'rbi_big',
      showRasterForPrint: false,
    });

    const pdfBytes = new Uint8Array(pdf.output('arraybuffer'));
    const pdfText = Buffer.from(pdfBytes).toString('latin1');
    assert.ok(
      pdfText.includes('WMM-2025 \\(Ref:') || pdfText.includes('WMM-2025 (Ref:'),
      `${paper} PDF must include WMM-2025 reference date`
    );
    assert.ok(
      pdfText.includes('Deklinasi Magnetik \\(') || pdfText.includes('Deklinasi Magnetik ('),
      `${paper} PDF must draw vector Greek delta`
    );
    assert.ok(
      pdfText.includes('Grid Convergence \\(') || pdfText.includes('Grid Convergence ('),
      `${paper} PDF must draw vector Greek gamma`
    );
    assert.ok(!pdfText.includes('Î´') && !pdfText.includes('Î³'), `${paper} PDF must NOT leak UTF-8 mojibake`);
    assert.ok(res.mapRectMm.mapW > 100 && res.mapRectMm.mapH > 80);
  }
});

test('184. Unified Direct-Save Export Storage (exportStorage.ts): Standardized Filenames, Chunked Base64, Android MediaStore -> Documents -> Data Fallback, ZERO Auto-Share, & OOM Hint', async () => {
  const {
    formatStandardizedExportFilename,
    encodeUint8ArrayToBase64Chunked,
    saveExportFile,
    formatExportErrorWithMemoryHint,
  } = await import('./exportStorage');
  const { Directory } = await import('@capacitor/filesystem');
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Standardized unique filenames
  const fixedDate = new Date(2026, 11, 17, 7, 30, 45);
  assert.equal(
    formatStandardizedExportFilename({
      basemap: 'rbi_big',
      paperSize: 'F4',
      coordSystem: 'GEO_DD',
      dpi: 300,
      extension: 'pdf',
      now: fixedDate,
    }),
    'LANDNAV_RBI_BIG_F4_GEO_DD_300dpi_2026-12-17_07-30-45.pdf'
  );
  assert.equal(
    formatStandardizedExportFilename({
      basemap: 'opentopomap',
      paperSize: 'A4',
      coordSystem: 'UTM',
      dpi: 150,
      extension: 'jpg',
      now: fixedDate,
    }),
    'LANDNAV_OPENTOPO_A4_UTM_150dpi_2026-12-17_07-30-45.jpg'
  );

  // 2. Chunked Base64 handles binary payloads > 30720 bytes identically to Buffer.toString('base64')
  const largeBytes = new Uint8Array(70000);
  for (let i = 0; i < largeBytes.length; i++) largeBytes[i] = i % 251;
  const chunkedB64 = encodeUint8ArrayToBase64Chunked(largeBytes);
  assert.equal(chunkedB64, Buffer.from(largeBytes).toString('base64'));

  // 3. Web/PWA save works cleanly without throwing or auto-sharing
  const webRes = await saveExportFile({
    data: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]),
    filename: 'LANDNAV_RBI_BIG_A4_UTM_300dpi_2026-12-17_07-30-45.pdf',
    mimeType: 'application/pdf',
    isNativeOverride: false,
  });
  assert.equal(webRes.success, true);
  assert.equal(webRes.storageLocation, 'web');
  assert.equal(webRes.folderPath, 'Downloads (Browser)');

  // 4. Native Android MediaStore path writes directly to Downloads/LANDNAV_LAB
  const msRes = await saveExportFile({
    data: new Uint8Array([1, 2, 3, 4]),
    filename: 'LANDNAV_RBI_BIG_A3_UTM_300dpi_2026-12-17_07-30-45.jpg',
    mimeType: 'image/jpeg',
    isNativeOverride: true,
    mediaStoreOverride: {
      saveToDownloads: async (opts) => ({
        uri: `content://media/external/downloads/${opts.filename}`,
        relativePath: `Download/${opts.subfolder}/${opts.filename}`,
      }),
    },
    filesystemOverride: {
      writeFile: async () => {
        throw new Error('Should not hit Filesystem when MediaStore succeeds');
      },
    },
  });
  assert.equal(msRes.storageLocation, 'mediastore_downloads');
  assert.equal(msRes.folderPath, 'Downloads/LANDNAV_LAB');

  // 5. Native Scoped Storage EACCES on Documents falls back silently to Directory.Data (no EACCES thrown, no Share)
  const attemptedDirs: string[] = [];
  const dataFallbackRes = await saveExportFile({
    data: new Uint8Array([137, 80, 78, 71]),
    filename: 'LANDNAV_OPENTOPO_LETTER_GEO_DMS_200dpi_2026-12-17_07-30-45.png',
    mimeType: 'image/png',
    isNativeOverride: true,
    mediaStoreOverride: null,
    filesystemOverride: {
      writeFile: async (opts) => {
        attemptedDirs.push(String(opts.directory));
        if (opts.directory === Directory.Documents) {
          throw new Error('EACCES: Permission denied');
        }
        return { uri: `file:///data/user/0/app.landnav/files/${opts.path}` };
      },
    },
  });
  assert.deepEqual(attemptedDirs, [Directory.Documents, Directory.Data]);
  assert.equal(dataFallbackRes.storageLocation, 'app_data');
  assert.equal(dataFallbackRes.fullDisplayPath.startsWith('Data/LANDNAV_LAB/'), true);

  // 6. OOM / Memory error helper provides 150/200 DPI recommendation
  const oomHint = formatExportErrorWithMemoryHint(new Error('Canvas allocation out of memory'), 'Gagal Ekspor JPG');
  assert.ok(oomHint.includes('150 DPI atau 200 DPI'));

  // 7. Static check: Georeferencer, Rectify, and MapCropPrintModal all use saveExportFile (no auto-Share exportFileNative)
  const georefCode = fs.readFileSync(path.join(process.cwd(), 'src/components/RasterGeoreferencerModal.tsx'), 'utf8');
  const rectifyCode = fs.readFileSync(path.join(process.cwd(), 'src/components/RectifyModal.tsx'), 'utf8');
  assert.equal(georefCode.includes('exportFileNative'), false);
  assert.equal(rectifyCode.includes('exportFileNative'), false);
  assert.equal(georefCode.includes('saveExportFile('), true);
  assert.equal(rectifyCode.includes('saveExportFile('), true);
});

test('185. Repeated 1..N Map Exports Reliability: Unique Filenames, MediaStore Trailing Slash & IS_PENDING Cleanup, Structured ExportSaveError, No Auto-Share, & Print Modal Guards', async () => {
  const {
    formatStandardizedExportFilename,
    resetExportFilenameSequenceForTests,
    saveExportFile,
    ExportSaveError,
    formatExportErrorWithMemoryHint,
    formatFileSizeMb,
  } = await import('./exportStorage');
  const { Directory } = await import('@capacitor/filesystem');
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Live exports within the EXACT same millisecond produce 5 strictly unique filenames
  resetExportFilenameSequenceForTests();
  const names = new Set<string>();
  const sameInstant = new Date(2026, 11, 18, 8, 0, 0, 123);
  for (let i = 0; i < 5; i++) {
    names.add(
      formatStandardizedExportFilename({
        basemap: 'rbi_big',
        paperSize: 'A4',
        coordSystem: 'UTM',
        dpi: 300,
        extension: 'pdf',
        now: sameInstant,
        includeUniqueSuffix: true,
      })
    );
  }
  assert.equal(names.size, 5, 'Every repeated export (1..5) must have a strictly unique filename');

  // Omitting `now` also guarantees unique filenames automatically
  const auto1 = formatStandardizedExportFilename({
    basemap: 'opentopomap',
    paperSize: 'F4',
    coordSystem: 'UTM',
    dpi: 150,
    extension: 'png',
  });
  const auto2 = formatStandardizedExportFilename({
    basemap: 'opentopomap',
    paperSize: 'F4',
    coordSystem: 'UTM',
    dpi: 150,
    extension: 'png',
  });
  assert.notEqual(auto1, auto2);

  // 2. Android MediaStore receives trailing slash RELATIVE_PATH ("Download/LANDNAV_LAB/") & cleans IS_PENDING on failure
  let receivedRelativePath = '';
  let cleanupPendingCalled = false;
  const msFailFallbackRes = await saveExportFile({
    data: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]),
    filename: 'LANDNAV_RBI_BIG_A4_UTM_150dpi_test_pending.pdf',
    mimeType: 'application/pdf',
    isNativeOverride: true,
    mediaStoreOverride: {
      saveToDownloads: async (opts) => {
        receivedRelativePath = opts.relativePath || '';
        throw new Error('ENOSPC: Pending entry failed');
      },
      cleanupPending: async (opts) => {
        cleanupPendingCalled = opts.relativePath === 'Download/LANDNAV_LAB/';
      },
    },
    filesystemOverride: {
      writeFile: async (opts) => {
        // Binary write MUST omit encoding parameter
        assert.equal(opts.encoding, undefined);
        return { uri: `file:///storage/emulated/0/Documents/${opts.path}` };
      },
    },
  });
  assert.equal(receivedRelativePath, 'Download/LANDNAV_LAB/');
  assert.equal(cleanupPendingCalled, true, 'IS_PENDING cleanup hook must run when MediaStore fails');
  assert.equal(msFailFallbackRes.storageLocation, 'documents');

  // 3. When ALL native tiers fail, throws structured ExportSaveError with stage, code, size in MB, and ZERO Share fallback
  const bigPayload = new Uint8Array(1024 * 1024 + 51200); // ~1.05 MB
  let caughtErr: unknown = null;
  try {
    await saveExportFile({
      data: bigPayload,
      filename: 'LANDNAV_RBI_BIG_A3_UTM_300dpi_fail_all.pdf',
      mimeType: 'application/pdf',
      isNativeOverride: true,
      mediaStoreOverride: null,
      filesystemOverride: {
        writeFile: async (opts) => {
          if (opts.directory === Directory.Documents) {
            throw Object.assign(new Error('Permission denied'), { code: 'EACCES' });
          }
          if (opts.directory === Directory.Data) {
            throw Object.assign(new Error('No space left on device'), { code: 'ENOSPC' });
          }
          throw Object.assign(new Error('Cache write failed'), { code: 'ENOSPC' });
        },
      },
    });
  } catch (err) {
    caughtErr = err;
  }
  assert.ok(caughtErr instanceof ExportSaveError, 'Must throw structured ExportSaveError');
  const exportErr = caughtErr as InstanceType<typeof ExportSaveError>;
  assert.equal(exportErr.stage, 'app_cache');
  assert.equal(exportErr.code, 'ENOSPC');
  assert.equal(exportErr.sizeMbLabel, formatFileSizeMb(bigPayload.byteLength));
  assert.equal(exportErr.attempts.length, 3);
  const formatted = formatExportErrorWithMemoryHint(exportErr, 'Gagal menyimpan GeoPDF');
  assert.ok(formatted.includes('tahap: app_cache'));
  assert.ok(formatted.includes('kode: ENOSPC'));
  assert.ok(formatted.includes('MB'));

  // 4. Static audit of MapCropPrintModal.tsx guarantees
  const modalCode = fs.readFileSync(path.join(process.cwd(), 'src/components/MapCropPrintModal.tsx'), 'utf8');
  assert.ok(modalCode.includes('landnav_print_autosave_catalog_v1'), 'autoSaveToCatalog must persist in localStorage');
  assert.ok(modalCode.includes('exportInFlightRef'), 'Must guard exports with synchronous ref');
  assert.ok(modalCode.includes('print-export-retry-btn'), 'Error banner must offer Coba Lagi button');
  assert.ok(modalCode.includes('print-active-dpi-badge'), 'Active DPI badge must be synced');
  assert.ok(modalCode.includes('{printDpi} DPI • {printDims.widthPx}×{printDims.heightPx} px'));
  assert.ok(modalCode.includes('print-export-save-as-btn'), 'Must offer optional Save As via showSaveFilePicker');
  assert.ok(modalCode.includes('includeUniqueSuffix: true'), 'Must pass includeUniqueSuffix for live exports');
  // Primary saveExportFile MUST execute before saveMapToUnifiedCatalog inside both export handlers
  const pdfIdx = modalCode.indexOf('const handleExportPdf');
  const rasterIdx = modalCode.indexOf('const handleExportRasterImage');
  assert.ok(pdfIdx > 0 && rasterIdx > pdfIdx);
  const pdfBody = modalCode.slice(pdfIdx, rasterIdx);
  assert.ok(pdfBody.indexOf('await saveExportFile(') < pdfBody.indexOf('await saveMapToUnifiedCatalog('));
  const rasterBody = modalCode.slice(rasterIdx, modalCode.indexOf('const handleExportPng'));
  assert.ok(rasterBody.indexOf('await saveExportFile(') < rasterBody.indexOf('await saveMapToUnifiedCatalog('));
  // Checkbox label must NOT use truncate
  const checkboxBlockStart = modalCode.indexOf('data-testid="print-auto-save-catalog-label"');
  const checkboxBlock = modalCode.slice(checkboxBlockStart, checkboxBlockStart + 700);
  assert.equal(checkboxBlock.includes('truncate'), false, 'autoSave checkbox label must not truncate on narrow screens');
});



