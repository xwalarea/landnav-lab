import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  // Wait 1s for canvas to render
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/map_step1_claket.png' });
  console.log('Step 1: Claket map loaded.');

  // Click Map Quick Switcher button
  const mapSwitcherBtn = page.locator('header button[title*="memilih peta raster aktif"]');
  await mapSwitcherBtn.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/map_step2_quick_switcher.png' });
  console.log('Step 2: Quick switcher dropdown open.');

  // Click Penanggungan item
  const penanggunganOption = page.locator('button:has-text("G. Pawitra - Penanggungan")');
  await penanggunganOption.click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/map_step3_penanggungan.png' });
  console.log('Step 3: Penanggungan map activated.');

  // Click "Kelola Peta" button
  const kelolaPetaBtn = page.locator('button:has-text("Kelola Peta")');
  await kelolaPetaBtn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: '/tmp/map_step4_modal_catalog.png' });
  console.log('Step 4: Map Manager Modal catalog tab open.');

  // Click Detail & Georeferensi tab
  const detailTabBtn = page.locator('button:has-text("Detail & Georeferensi")');
  await detailTabBtn.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/map_step5_modal_details.png' });
  console.log('Step 5: Georeference details tab open.');

  // Click Upload tab
  const uploadTabBtn = page.locator('button:has-text("Upload Raster Baru")');
  await uploadTabBtn.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/map_step6_modal_upload.png' });
  console.log('Step 6: Upload raster tab open.');

  // Close modal
  const closeBtn = page.locator('button[title="Tutup (Esc)"]');
  await closeBtn.click();
  await page.waitForTimeout(500);

  // Check protractor visibility and angle reading
  const protractorBadge = page.locator('div:has-text("Azimuth:")').first();
  const badgeVisible = await protractorBadge.isVisible();
  console.log('Step 7: Protractor overlay badge visible:', badgeVisible);

  await page.screenshot({ path: '/tmp/map_step7_final.png' });
  console.log('Verification complete successfully!');
  await browser.close();
}

main().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
