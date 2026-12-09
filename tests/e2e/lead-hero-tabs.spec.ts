import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** S-79d10da: the Hero window has three short tabs (Body / Hair / Clothes); a real tap switches and a choice is applied. */
test('hero window: three tabs, a real tap on Clothes then a shoe style changes the look', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const t = (window as any).__tf;
    if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
    if (t.state.story) t.state.story.card = null;
    t.command({ type: 'openPanel', panel: 'hero' });
  });
  await page.waitForSelector('#panel [data-htab]', { timeout: 20_000 });
  expect(await page.evaluate(() => document.querySelectorAll('#panel [data-htab]').length)).toBe(3);
  const rows = (tab: string) => page.evaluate(() => document.querySelectorAll('#panel .hp-row').length);
  expect(await rows('body')).toBe(4);
  const sel = '#panel [data-htab="clothes"]';
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
  await page.waitForSelector('#panel .hp-tab.on[data-htab="clothes"]');
  expect(await rows('clothes')).toBe(3);
  const before = await page.evaluate(() => (window as any).__tf.state.heroLook.shoes);
  const chip = await page.evaluate((b) => { const c = [...document.querySelectorAll('#panel [data-hk="shoes"]')].find((e) => (e as HTMLElement).dataset.hv !== b) as HTMLElement; return c?.dataset.hv ?? null; }, before);
  expect(chip).toBeTruthy();
  const csel = `#panel [data-hk="shoes"][data-hv="${chip}"]`;
  await page.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), csel); // the shoes row is below the fold of the short window
  await settled(page, csel);
  await tap(cdp, await centerOf(page, csel), 90);
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.heroLook.shoes)).toBe(chip);
  await page.screenshot({ path: 'docs/shots/lead-hero-tabs-956x440.png' });
  await browser.close();
});
