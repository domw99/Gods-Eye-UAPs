import { expect } from '@playwright/test';

// Live services the smoke tests don't need; blocking them keeps runs fast and steady.
const BLOCK = /open-meteo|thespacedevs|wikipedia\.org|wikimedia\.org|photon\.komoot|celestrak|gibs\.earthdata|archive\.org/;

/** Open the app and wait until the globe and the case list are up. Returns the page errors seen. */
export async function openApp(page, path = '/') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(BLOCK, (route) => route.abort());
  await page.goto(path);
  await expect(page.locator('#case-list .case-item').first()).toBeAttached({ timeout: 60_000 });
  // On a phone an address that opens a case shows the case, with the list hidden behind it.
  await expect(page.locator('#case-list .case-item, #dossier:not(.hidden) .d-title').filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => Boolean(window.__uap?.viewer));
  return errors;
}

/** Unfold the layer switches (folded by default on a laptop-sized or smaller window). */
export async function openLayers(page) {
  const toggle = page.locator('#layers-toggle');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(page.locator('#layers')).toBeVisible();
}

export const caseCount =async (page) => Number((await page.locator('#case-count').textContent()).match(/\d+/)[0]);
