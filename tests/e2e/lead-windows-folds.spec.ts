import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** S-79d10da: Controls and Build are folded and carry a one-line hint; Craft has a name search. */
test('controls folds, build hint and craft search', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const open = (panel: string) => page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), panel);
  await open('controls');
  await page.waitForSelector('#cSense');
  expect(await page.locator('.win-hint').count()).toBe(1);
  expect(await page.locator('details.pr-sec[data-sec^="c-"]').count()).toBe(3);
  expect(await page.locator('#cSense').isVisible()).toBe(true);
  expect(await page.locator('#cScale').isVisible()).toBe(false); // folded away until opened
  await page.locator('summary', { hasText: /Кнопки|Buttons/ }).click();
  expect(await page.locator('#cScale').isVisible()).toBe(true);
  await open('build');
  await page.waitForSelector('[data-b]');
  expect(await page.locator('.win-hint').count()).toBe(1);
  expect(await page.locator('details[data-sec="b-pieces"] [data-b]').first().isVisible()).toBe(true);
  for (const pn of ['inventory', 'journal', 'skills']) {
    await open(pn);
    await expect.poll(() => page.locator('.win-hint').count(), { message: pn }).toBeGreaterThan(0);
  }
  await open('craft');
  await page.waitForSelector('.cs-search');
  const total = await page.locator('.cs-tile').count();
  await page.fill('.cs-search', 'zzzzqq');
  await expect.poll(() => page.locator('.cs-tile').count()).toBe(0);
  await page.fill('.cs-search', 'wood'); // an ingredient name finds the recipes that use it
  await expect.poll(() => page.locator('.cs-tile').count()).toBeGreaterThan(0);
  await page.fill('.cs-search', '');
  await expect.poll(() => page.locator('.cs-tile').count()).toBeGreaterThan(0);
  expect(total).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/lead-windows-folds.png' });
  await browser.close();
});
