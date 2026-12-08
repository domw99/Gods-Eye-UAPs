import { test, expect } from '@playwright/test';
import { openApp, openLayers } from './helpers.js';

// The FAA UAS facility map is a live service: answer for it, so the test needs no network and always reads the same cell.
const FACILITY_MAP = /FAA_UAS_FacilityMap_Data\/FeatureServer\/0\/query/;
const LANGLEY_CELL = { features: [{ attributes: { CEILING: 0, APT1_ICAO: 'KLFI', APT1_NAME: 'Langley AFB', MAP_EFF: '11/26/2026' } }] };

test.describe('Drone restrictions', () => {
  test('the layer loads the FAA’s no-drone zones and a click on one opens what it is', async ({ page }) => {
    test.slow(); // about 2,300 shapes laid on the terrain, then a click on the globe: slow on a software GPU
    const errors = await openApp(page);
    await openLayers(page); // the layer list starts folded
    const row = page.locator('#layers [data-layer="drones"]');
    await expect(row).toContainText('Drone restrictions');
    await expect(row).toHaveAttribute('aria-pressed', 'false');
    await row.click();
    await expect(row).toHaveAttribute('aria-pressed', 'true');
    await expect(row.locator('.state')).toHaveText(/^\d,\d{3}$/, { timeout: 30_000 });
    // Clear the case markers off Langley, then look straight down on the base and click the middle of the screen.
    await page.evaluate(() => {
      const { viewer, setLayer } = window.__uap;
      setLayer('cases', false);
      setLayer('official', false);
      viewer.camera.cancelFlight();
      const p = viewer.scene.globe.ellipsoid.cartographicToCartesian({ longitude: (-76.3602 * Math.PI) / 180, latitude: (37.0873 * Math.PI) / 180, height: 9_000 });
      viewer.camera.setView({ destination: p, orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 } });
    });
    await page.waitForTimeout(2500);
    const canvas = page.locator('#globe canvas').first();
    const box = await canvas.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('#dossier-id')).toHaveText('DRONE RESTRICTION', { timeout: 20_000 });
    await expect(page.locator('#dossier-body .d-sub')).toContainText('Langley');
    await expect(page.locator('#dossier-body')).toContainText('400 ft above ground');
    await expect(page.locator('#dossier-body .caveat')).toContainText('today’s restriction');
    expect(errors).toEqual([]);
  });

  test('a case file says whether the case lies inside a current no-drone zone, and the facility map ceiling there', async ({ page }) => {
    await page.route(FACILITY_MAP, (route) => route.fulfill({ json: LANGLEY_CELL, headers: { 'access-control-allow-origin': '*' } }));
    const errors = await openApp(page, '/#/case/langley-drones-2023');
    const block = page.locator('#d-drones');
    await expect(block).toContainText('Inside 1 current FAA no-drone zone', { timeout: 30_000 });
    await expect(block).toContainText('Langley');
    await expect(block).toContainText('FAA UAS facility map: 0 ft here', { timeout: 20_000 });
    await expect(block).toContainText('KLFI · Langley AFB');
    await expect(block.locator('.caveat')).toContainText('not those in force at the time of the case');
    expect(errors).toEqual([]);
  });

  test('says so when the facility map cannot be reached', async ({ page }) => {
    await page.route(FACILITY_MAP, (route) => route.abort());
    const errors = await openApp(page, '/#/case/langley-drones-2023');
    await expect(page.locator('#d-drones')).toContainText('The FAA UAS facility map could not be reached.', { timeout: 30_000 });
    expect(errors).toEqual([]);
  });
});
