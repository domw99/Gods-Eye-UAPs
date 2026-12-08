import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

// The USGS catalogue is stubbed: the tests check what the dossier makes of an answer, not the live service.
const QUERY = /earthquake\.usgs\.gov\/fdsnws\/event\/1\/query/;

// Two quakes near the Nimitz encounter (14 Nov 2004, 22:00 UTC, off Baja California): one a day before, one two hours after.
const AT = Date.UTC(2004, 10, 14, 22);
const answer = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'ci111', geometry: { type: 'Point', coordinates: [-117.2, 32.4, 12.3] }, properties: { mag: 4.4, place: '30 km W of Somewhere, B.C., MX', time: AT - 26 * 3600e3, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/ci111' } },
    { type: 'Feature', id: 'ci222', geometry: { type: 'Point', coordinates: [-117.6, 31.0, 8] }, properties: { mag: 5.1, place: 'offshore Baja California, Mexico', time: AT + 2 * 3600e3, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/ci222' } },
  ],
};

test.describe('Earthquakes near a case', () => {
  test.use({ timezoneId: 'UTC' });

  test('lists the strong quakes the USGS has around a case, as context, only when asked', async ({ page }) => {
    const asked = [];
    await page.route(QUERY, (route) => {
      asked.push(new URL(route.request().url()));
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(answer) });
    });
    const errors = await openApp(page, '/#/case/nimitz-tic-tac-2004');
    const box = page.locator('#d-quakes');
    await expect(box).toContainText('magnitude 4 or more within 300 km');
    expect(asked).toEqual([]); // nothing is asked until the button is pressed
    const button = box.getByRole('button', { name: 'CHECK EARTHQUAKES ±2 DAYS' });
    await button.click();
    await expect(box.locator('.quake-list li')).toHaveCount(2);
    expect(asked).toHaveLength(1);
    const q = Object.fromEntries(asked[0].searchParams);
    expect(q).toMatchObject({ format: 'geojson', starttime: '2004-11-12T22:00:00', endtime: '2004-11-16T22:00:00', maxradiuskm: '300', minmagnitude: '4', eventtype: 'earthquake' });
    // Closest in time first, with the magnitude, the distance and direction, the gap and a link to the USGS.
    const first = box.locator('.quake-list li').first();
    await expect(first).toContainText('M 5.1');
    await expect(first).toContainText(/\d+ km S/);
    await expect(first).toContainText('2 h after');
    await expect(first.getByRole('link')).toHaveAttribute('href', 'https://earthquake.usgs.gov/earthquakes/eventpage/ci222');
    await expect(box.locator('.quake-list li').nth(1)).toContainText('26 h before');
    await expect(box.locator('.caveat')).toContainText('Earthquakes are context, not an explanation');
    await expect(box.locator('.caveat')).not.toContainText('thin outside the United States');
    expect(errors).toEqual([]);
  });

  test('says when the catalogue cannot be reached, never puts a late answer in another case, and warns about old cases', async ({ page }) => {
    let fail = true;
    let release;
    const held = new Promise((r) => (release = r));
    await page.route(QUERY, async (route) => {
      if (fail) return route.abort();
      await held; // a slow answer, to arrive after the reader has moved on
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(answer) });
    });
    const errors = await openApp(page, '/#/case/nimitz-tic-tac-2004');
    const box = page.locator('#d-quakes');
    await box.getByRole('button', { name: /CHECK EARTHQUAKES/ }).click();
    await expect(box).toContainText('The USGS earthquake catalogue could not be reached.');
    // Try again, slowly, and open another case before the answer comes.
    fail = false;
    await box.getByRole('button', { name: 'TRY AGAIN' }).click();
    await expect(box).toContainText('Asking the USGS earthquake catalogue');
    await page.evaluate(() => (location.hash = '#/case/kenneth-arnold-1947'));
    await expect(page.locator('#dossier-body .d-title')).toContainText('Arnold');
    release();
    await page.waitForTimeout(800);
    await expect(page.locator('#d-quakes .quake-list')).toHaveCount(0);
    await expect(page.locator('#d-quakes').getByRole('button', { name: /CHECK EARTHQUAKES/ })).toBeVisible();
    // An old case's answer carries the warning that the catalogue is thin.
    await page.unroute(QUERY);
    await page.route(QUERY, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ type: 'FeatureCollection', features: [] }) }));
    await page.locator('#d-quakes').getByRole('button', { name: /CHECK EARTHQUAKES/ }).click();
    await expect(page.locator('#d-quakes')).toContainText('No earthquake of magnitude 4 or more in the USGS catalogue');
    await expect(page.locator('#d-quakes .caveat')).toContainText('Before about 1970 the catalogue is thin outside the United States');
    expect(errors).toEqual([]);
  });
});
