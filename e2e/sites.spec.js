import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openApp, openLayers } from './helpers.js';

/** Look straight down at a place from 300 km up and click the middle of the globe. */
async function clickAt(page, lat, lon) {
  await page.evaluate(({ lat, lon }) => {
    const { viewer } = window.__uap;
    viewer.camera.cancelFlight();
    const p = viewer.scene.globe.ellipsoid.cartographicToCartesian({ longitude: (lon * Math.PI) / 180, latitude: (lat * Math.PI) / 180, height: 300_000 });
    viewer.camera.setView({ destination: p, orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 } });
  }, { lat, lon });
  await page.waitForTimeout(1500);
  const box = await page.locator('#globe canvas').first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.describe('Nuclear sites and military bases', () => {
  test.describe.configure({ timeout: 180_000 }); // two camera moves and clicks on a software-rendered globe
  test('the two layers load on demand, and a click on a site opens what Wikidata says about it', async ({ page }) => {
    const errors = await openApp(page);
    await openLayers(page); // the layer list starts folded
    const requested = [];
    page.on('request', (r) => requested.push(r.url()));
    const nuclear = page.locator('#layers [data-layer="nuclear"]');
    const bases = page.locator('#layers [data-layer="bases"]');
    await expect(nuclear).toContainText('Nuclear sites');
    await expect(bases).toContainText('Military bases');
    await expect(nuclear).toHaveAttribute('aria-pressed', 'false');
    expect(requested.some((u) => /nuclear-sites|military-bases/.test(u))).toBe(false); // nothing fetched until asked for
    // Case markers would sit on top of a site; this test is about the sites.
    for (const id of ['cases', 'official']) await page.locator(`#layers [data-layer="${id}"]`).click();
    await nuclear.click();
    await bases.click();
    await expect(nuclear).toHaveAttribute('aria-pressed', 'true');
    await expect(nuclear.locator('.state')).toHaveText(/^\d{3}$/, { timeout: 30_000 });
    await expect(bases.locator('.state')).toHaveText(/^\d,\d{3}$/, { timeout: 30_000 });

    await clickAt(page, 51.014, 2.136);
    await expect(page.locator('#dossier-id')).toHaveText('NUCLEAR SITE', { timeout: 20_000 });
    const body = page.locator('#dossier-body');
    await expect(body.locator('.d-title')).toContainText('Gravelines Nuclear Power Station', { timeout: 20_000 });
    await expect(body).toContainText('nuclear power plant · France');
    await expect(body).toContainText('1974–');
    await expect(body).toContainText('Sites as Wikidata lists them today');
    await expect(body.locator('a[href="https://www.wikidata.org/wiki/Q1739407"]')).toBeVisible();

    await clickAt(page, 49.437, 7.6);
    await expect(page.locator('#dossier-id')).toHaveText('MILITARY BASE', { timeout: 20_000 });
    await expect(body.locator('.d-title')).toContainText('Ramstein Air Base', { timeout: 20_000 });
    await expect(body).toContainText('air base · Germany');
    expect(errors).toEqual([]);
  });

  test('a case file names the nearest nuclear site and base, and says when one opened after the case', async ({ page }) => {
    const errors = await openApp(page, '/#/case/rendlesham-1980');
    const sites = page.locator('#d-sites');
    await expect(sites.locator('li')).not.toHaveCount(0, { timeout: 30_000 });
    await expect(sites).toContainText('Woodbridge');
    await expect(sites).toContainText('Sizewell B');
    await expect(sites).toContainText('Opened in 1988, after this case.');
    await expect(sites).toContainText('Sites as Wikidata lists them today');
    // The new rows and the warning keep their contrast, and the layer rows their names.
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).include('#d-sites').include('#layers').analyze();
    expect(audit.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    // In German, the kinds and the warning follow the language.
    await page.selectOption('#lang', 'de');
    await expect(page.locator('#d-sites')).toContainText('Eröffnet 1988, nach diesem Fall.', { timeout: 20_000 });
    expect(errors).toEqual([]);
  });
});
