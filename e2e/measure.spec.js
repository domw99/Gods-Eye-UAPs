import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openApp } from './helpers.js';

test('measures between two places on the globe, and Esc puts the tool away', async ({ page }) => {
  const errors = await openApp(page);
  await page.waitForTimeout(3000); // the opening flight
  await page.keyboard.press('x');
  const panel = page.locator('#measure');
  await expect(panel).toBeVisible();
  await expect(page.locator('#map-controls [data-view="measure"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toContainText('Click the first place (A)');
  await page.locator('#globe canvas').first().click({ position: { x: 720, y: 330 } });
  await expect(panel).toContainText('Now click the second place (B)');
  await panel.getByRole('button', { name: 'CLEAR' }).click();
  await expect(panel).toContainText('Click the first place (A)');
  await page.locator('#globe canvas').first().click({ position: { x: 760, y: 330 } });
  await panel.getByRole('button', { name: 'MARK CENTRE' }).click();
  await expect(panel.locator('.measure-out')).toContainText(/km \(.*mi\).*A → B.*B → A/);
  await expect(page.locator('#dossier')).toHaveClass(/hidden/); // a click measures; it opens nothing
  await panel.getByLabel('Angle above the horizon').fill('0');
  const low = await panel.locator('.measure-height').textContent();
  await panel.getByLabel('Angle above the horizon').fill('5');
  await expect(panel.locator('.measure-height')).not.toHaveText(low);
  await panel.getByLabel('Angle above the horizon').fill('lots');
  await expect(panel.locator('.measure-height')).toHaveText('—');
  const axe = await new AxeBuilder({ page }).include('#measure').analyze();
  expect(axe.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(errors).toEqual([]);
});
