import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getOpenTopoTilesForUtmBounds,
  calculateHighDpiPrintDimensions,
  calculateA4PrintCoverage,
  calculateDynamicZoomForcing,
  calculateBoundsZoom,
} from './geo';

test('Real High-Res Tile Fetching: getOpenTopoTilesForUtmBounds with maxTiles=256 retains deep-zoom without premature downscale', () => {
  const coverage = calculateA4PrintCoverage([820000, 9923000], 25000, 'landscape', true, 'A4');
  
  // 1. Screen Preview request (preferredZoom = 15, default maxTiles = 49)
  const previewTiles = getOpenTopoTilesForUtmBounds(
    coverage.boundsUtm,
    48,
    true, // South hemisphere
    15,
    'opentopomap',
    49
  );
  assert.ok(previewTiles.length <= 49, 'Preview tiles must not exceed default 49 cap');

  // 2. High-Res Export request at Zoom 16 with maxTiles = 256
  const highResTiles = getOpenTopoTilesForUtmBounds(
    coverage.boundsUtm,
    48,
    true,
    16,
    'opentopomap',
    256
  );

  assert.ok(highResTiles.length > 0, 'Must produce high-res tiles');
  // Confirm that at Zoom 16, tiles remain at zoom 16 because maxTiles is 256
  assert.ok(
    highResTiles[0].url.includes('/16/'),
    `High-res export must retain deep zoom 16, got URL: ${highResTiles[0].url}`
  );
  assert.ok(
    highResTiles.length > previewTiles.length,
    `High-res tile count (${highResTiles.length}) must exceed preview count (${previewTiles.length})`
  );
});

test('Real High-Res Tile Fetching: calculateHighDpiPrintDimensions provides exact pixel boundaries for A4/A3 at 75/150/200 DPI (Rate Limit safe)', () => {
  const a4_200 = calculateHighDpiPrintDimensions('landscape', 200, 'A4');
  assert.equal(a4_200.widthPx, 2339);
  assert.ok(Math.abs(a4_200.heightPx - 1654) <= 1, 'Height must be ~1654 px');

  const a4_150 = calculateHighDpiPrintDimensions('landscape', 150, 'A4');
  assert.equal(a4_150.widthPx, 1754);
  assert.equal(a4_150.heightPx, 1240);

  const a4_75 = calculateHighDpiPrintDimensions('landscape', 75, 'A4');
  assert.equal(a4_75.widthPx, 877);
  assert.equal(a4_75.heightPx, 620);

  const a3_200 = calculateHighDpiPrintDimensions('landscape', 200, 'A3');
  assert.equal(a3_200.widthPx, 3307);
  assert.equal(a3_200.heightPx, 2339);

  const a3_150 = calculateHighDpiPrintDimensions('landscape', 150, 'A3');
  assert.equal(a3_150.widthPx, 2480);
  assert.equal(a3_150.heightPx, 1754);
});

test('Dynamic Zoom Forcing: calculateDynamicZoomForcing forces minimal Zoom 15 and calculates proportional multiplier', () => {
  // Test scale 1:50.000 on A4 Landscape at 150 DPI
  const cov50k = calculateA4PrintCoverage([820000, 9923000], 50000, 'landscape', true, 'A4');
  const dims150 = calculateHighDpiPrintDimensions('landscape', 150, 'A4');

  const forcing50k = calculateDynamicZoomForcing(
    cov50k.boundsUtm,
    dims150,
    48,
    true,
    'WGS84',
    15
  );

  // Natural zoom for 1:50.000 at 150 DPI is around 13
  assert.ok(
    forcing50k.naturalBoundsZoom < 15,
    `Natural zoom must be < 15 for 1:50.000, got ${forcing50k.naturalBoundsZoom}`
  );
  assert.equal(forcing50k.forcedZoom, 15, 'Forced zoom must be at least 15');
  assert.ok(
    forcing50k.multiplier > 1.0,
    `Multiplier must be > 1.0 to expand container for Zoom 15, got ${forcing50k.multiplier}`
  );
  assert.ok(
    forcing50k.supersampledBoundsZoom >= 15,
    `Supersampled bounds zoom must be >= 15, got ${forcing50k.supersampledBoundsZoom}`
  );
  assert.ok(
    forcing50k.supersampledWidthPx > dims150.widthPx,
    'Supersampled container width must be larger than target width'
  );

  // Verify getOpenTopoTilesForUtmBounds with minZoom=15 preserves Zoom 15 without downgrading
  const tiles50k = getOpenTopoTilesForUtmBounds(
    cov50k.boundsUtm,
    48,
    true,
    15,
    'opentopomap',
    300,
    15
  );
  assert.ok(tiles50k.length > 0, 'Tiles must be generated');
  assert.equal(tiles50k[0].z, 15, `Tiles must remain at Zoom 15, got Zoom ${tiles50k[0].z}`);
  assert.ok(tiles50k[0].url.includes('/15/'), 'URL must reference Zoom 15');
});

test('Dynamic Zoom Forcing: scale 1:25.000 triggers Zoom 15 forcing and maintains target DPI scale down boundaries', () => {
  const cov25k = calculateA4PrintCoverage([820000, 9923000], 25000, 'landscape', true, 'A4');
  const dims200 = calculateHighDpiPrintDimensions('landscape', 200, 'A4');

  const forcing25k = calculateDynamicZoomForcing(
    cov25k.boundsUtm,
    dims200,
    48,
    true,
    'WGS84',
    15
  );

  assert.ok(forcing25k.forcedZoom >= 15, 'Must force at least Zoom 15');
  assert.ok(
    forcing25k.supersampledBoundsZoom >= 15,
    'Supersampled canvas must be sufficient to render Zoom 15+'
  );
  // Target dimensions after scale down must match 200 DPI exactly (~2339x1654)
  assert.equal(forcing25k.targetWidthPx, 2339);
  assert.ok(Math.abs(forcing25k.targetHeightPx - 1654) <= 1);
});
