import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openApp, openLayers } from './helpers.js';

// Keyboard and layout details of the panels (dossier, lists, timeline, Moon list).

test.describe('panels', () => {
  test('long words in a logged sighting wrap instead of widening the dossier and the list', async ({ page }) => {
    const entry = {
      id: 'wide',
      title: `Lights${'x'.repeat(70)}`,
      date: '2024-05-01T03:00:00.000Z',
      lat: 40.1,
      lon: -105.2,
      shape: 'light',
      duration: 'A'.repeat(90),
      witnesses: '3',
      description: `See https://example.com/${'a'.repeat(120)}`,
      media: `https://example.com/${'path/'.repeat(40)}file.mp4`,
    };
    await page.addInitScript((e) => localStorage.setItem('gods-eye-uap:log', JSON.stringify([e])), entry);
    await openApp(page);
    await page.evaluate(() => window.__uap.select('user:wide', 'list'));
    await expect(page.locator('#dossier-body .d-title')).toContainText('Lights');
    const fits = (sel) => page.evaluate((s) => document.querySelector(s).scrollWidth <= document.querySelector(s).clientWidth, sel);
    expect(await fits('#dossier-body')).toBe(true);
    expect(await fits('#left .panel-body')).toBe(true);
  });

  test('a button made of a case name wraps on a phone instead of widening the case file', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page);
    await page.evaluate(() => window.__uap.select('case:rendlesham-1980', 'list'));
    const button = page.locator('#dossier-body [data-action="journal-search"]');
    await expect(button).toBeAttached({ timeout: 30_000 }); // "search all journals for “Rendlesham Forest”"
    expect(await page.evaluate(() => document.getElementById('dossier-body').scrollWidth <= document.getElementById('dossier-body').clientWidth)).toBe(true);
  });

  test('the open case file is written again in the new language, where it was scrolled', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => window.__uap.select('case:nimitz-tic-tac-2004', 'list'));
    await expect(page.locator('#dossier-body .badge.path')).toHaveText('2 TRACKS');
    await page.evaluate(() => (document.getElementById('dossier-body').scrollTop = 300));
    await page.selectOption('#lang', 'de');
    await expect(page.locator('#dossier-body .badge.path')).toHaveText('2 FLUGBAHNEN'); // built in code, not by the page translator
    await expect(page.locator('#dossier-body .d-sub')).toContainText('Ortszeit');
    expect(await page.evaluate(() => document.getElementById('dossier-body').scrollTop)).toBeGreaterThan(200);
    await page.selectOption('#lang', 'en');
    await expect(page.locator('#dossier-body .badge.path')).toHaveText('2 TRACKS');
  });

  test('the star button keeps the keyboard focus when it flips', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => window.__uap.select('case:nimitz-tic-tac-2004', 'list'));
    const star = page.locator('#dossier-body [data-action="star"]');
    await star.focus();
    await page.keyboard.press('Enter');
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#dossier-body [data-action="star"]')).toBeFocused();
    await page.keyboard.press('Enter'); // and back
    await expect(page.locator('#dossier-body [data-action="star"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#dossier-body [data-action="star"]')).toBeFocused();
  });

  test('filter chips and layer switches keep the keyboard focus when they redraw', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => document.querySelector('details.filters')?.setAttribute('open', ''));
    await openLayers(page);
    for (const sel of ['[data-evidence="video"]', '[data-status="unresolved"]', '[data-layer="official"]']) {
      await page.locator(sel).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator(sel)).toBeFocused();
    }
    // Removing a chip from the "filtered by" bar hands the focus to the next one, not to the page.
    await page.locator('[data-clear-evidence="video"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#active-filters button:focus')).toHaveCount(1);
  });

  test('a choice in the map settings keeps the focus on the control that was used', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('m');
    await page.locator('#ms-light [data-light="day"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#ms-light [data-light="day"]')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#ms-light [data-light="day"]')).toBeFocused();
  });

  test('a sky check that finishes after another record was opened does not write into it', async ({ page }) => {
    const entry = (id, lat) => ({ id, title: `Light ${id}`, date: '2024-05-01T03:00:00.000Z', lat, lon: -105.2, shape: 'light', duration: '', witnesses: '', description: '', media: '' });
    await page.addInitScript((list) => localStorage.setItem('gods-eye-uap:log', JSON.stringify(list)), [entry('a', 40), entry('b', -30)]);
    await openApp(page);
    await page.route(/celestrak/, async (route) => {
      await new Promise((r) => setTimeout(r, 600)); // each element set takes a while to arrive
      route.abort();
    });
    await page.evaluate(() => window.__uap.select('user:a', 'list'));
    await page.locator('#dossier-body [data-action="skycheck"]').click();
    await expect(page.locator('#d-sky')).toContainText('Loading satellite orbits');
    await page.evaluate(() => window.__uap.select('user:b', 'list'));
    await expect(page.locator('#dossier-body .d-title')).toContainText('Light b');
    await page.waitForTimeout(8000); // the first check has answered by now
    await expect(page.locator('#d-sky')).toHaveText('');
  });

  test('the scrolling summary of a GEIPAN file can be scrolled from the keyboard', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => window.__uap.selectGeipan('1952-09-08193'));
    await expect(page.locator('#dossier-body .geipan-text')).toBeVisible({ timeout: 30_000 });
    const results = await new AxeBuilder({ page }).withRules(['scrollable-region-focusable']).analyze();
    expect(results.violations).toEqual([]);
  });

  test('the files dialog has its headings in order', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('g');
    await expect(page.locator('.file-card').first()).toBeVisible();
    const results = await new AxeBuilder({ page }).withRules(['heading-order']).analyze();
    expect(results.violations).toEqual([]);
  });

  test('the timeline play button keeps its name and says whether it is playing (a toggle, not a renamed button)', async ({ page }) => {
    await openApp(page);
    const play = page.locator('#tl-play');
    await expect(play).toHaveAttribute('aria-label', 'Play history');
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(play).toHaveAttribute('aria-label', 'Play history');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
  });

  test('a picture in a case file opens full size from the keyboard, and focus comes back', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => window.__uap.select('official:7201780', 'list')); // an official image
    const card = page.locator('#dossier-body .media-card').first();
    await expect(card).toHaveAttribute('role', 'button');
    await expect(card).toHaveAttribute('aria-label', /Enlarge picture/);
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.lightbox')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.lightbox')).toHaveCount(0);
    await expect(card).toBeFocused();
  });

  test('the map dialog does not come back after it was closed while a map style was loading', async ({ page }) => {
    await openApp(page);
    await page.route(/arcgisonline/, async (route) => {
      await new Promise((r) => setTimeout(r, 2500)); // a slow map service
      route.abort();
    });
    await page.keyboard.press('m');
    await page.locator('#ms-style [data-style="dark"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-backdrop')).toHaveCount(0);
    await expect(page.locator('#toast')).toContainText('could not be loaded', { timeout: 15_000 }); // the request is over
    await page.waitForTimeout(500);
    await expect(page.locator('.modal-backdrop')).toHaveCount(0);
  });

  test('closing the Moon dossier puts the focus back on the row it came from', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => document.querySelector('[data-world="moon"]').click());
    const row = page.locator('#moon-list .case-item').first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    const key = await row.getAttribute('data-key');
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#moon-dossier')).not.toHaveClass(/hidden/);
    await page.locator('#moon-dossier [data-moon="close-dossier"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#moon-dossier')).toHaveClass(/hidden/);
    await expect(page.locator(`#moon-list [data-key="${key}"]`)).toBeFocused();
  });

  // Fourteen layer rows filled the panel: on a 900px-high window no case was in sight until they were scrolled past.
  test('the layers fold away and name the ones that are on, a layer turned on from a link joins them, and the choice is remembered', async ({ page }) => {
    await openApp(page, '/?layers=geipan');
    const toggle = page.locator('#layers-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#layers')).toBeHidden();
    await expect(page.locator('#layers-on')).toHaveText('· 4 ON');
    await expect(page.locator('#layers-summary .layer-chip')).toHaveText(['Case files', 'Official U.S. footage', 'GEIPAN (France)', 'My sightings']);
    const first = await page.locator('#case-list .case-item').first().boundingBox();
    const panel = await page.locator('#left').boundingBox();
    expect(first.y + first.height).toBeLessThan(panel.y + panel.height); // a case in sight without scrolling
    await expect(page.locator('#case-count')).toHaveText(/^\d+ records shown$/); // the list counts official releases too
    // From the keyboard: open, turn a layer on, and the count follows.
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#layers-summary')).toBeHidden();
    await page.locator('[data-layer="fireballs"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#layers-on')).toHaveText('· 5 ON');
    // GEIPAN's row counts the files with a place, and says so.
    await expect(page.locator('[data-layer="geipan"] .state')).toHaveText(/^\d{1,3}(,\d{3})* on the map$/, { timeout: 30_000 });
    await page.reload();
    await expect(page.locator('#case-list .case-item').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#layers-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#layers')).toBeVisible();
  });

  test('the Files and Stats dialogs say how many Blue Book and GEIPAN files are on the map, beside the totals', async ({ page }) => {
    await openApp(page, '/?layers=bluebook');
    await expect(page.locator('[data-layer="bluebook"] .state')).toHaveText(/ on the map$/, { timeout: 30_000 });
    const onMap = (await page.locator('[data-layer="bluebook"] .state').textContent()).replace(' on the map', '');
    await page.locator('#btn-files').click();
    await expect(page.locator('.modal .stat', { hasText: 'BLUE BOOK FILES' }).locator('.n')).toHaveText(`${onMap} on the map`);
    await page.keyboard.press('Escape');
    await page.locator('#btn-stats').click();
    await expect(page.locator('.modal .stat', { hasText: 'BLUE BOOK FILES' }).locator('.n')).toHaveText(`${onMap} on the map`, { timeout: 30_000 });
    await expect(page.locator('.modal .lead')).toContainText('Hover the charts');
  });
});
