import { test, expect, type Page } from '@playwright/test';
import { launch, bootSettled, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT W2-06 authored cutscene previews (pro_arrive, pro_mist): explicit preview only, the story mapping is unchanged.
 *  956x440, real touch for Skip; frames saved after the first subtitle line. Off-site previews do nothing. SwiftShader. */
const active = (page: Page) => page.evaluate(() => (window as any).__tfWire.cutsceneActive);
const subtitle = (page: Page) => page.evaluate(() => {
  const b = document.querySelector('body > div[style*="z-index: 900"] div:last-of-type') as HTMLElement | null;
  return (document.querySelector('body > div[style*="z-index: 900"]')?.textContent ?? '').replace('Skip', '').replace('Пропустить', '').trim() || b?.textContent || '';
});

for (const id of ['pro_arrive', 'pro_mist']) {
  test(`preview ${id}: plays at the camp with subtitles, does not mark itself seen, Skip returns the game`, async () => {
    test.setTimeout(300_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await bootSettled(page);
    const before = await page.evaluate(() => localStorage.getItem('tf.cutscenes.seen'));
    void page.evaluate((i) => (window as any).__tfWire.playCutscene(i), id);
    await expect.poll(() => active(page), { timeout: 60_000, intervals: [500] }).toBe(true);
    await expect.poll(() => subtitle(page), { timeout: 60_000, intervals: [700] }).not.toBe('');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `docs/shots/lead-cinematic-${id}-956x440.png` });
    const pt = await page.evaluate(() => {
      const b = document.querySelector('body > div[style*="z-index: 900"] button') as HTMLElement | null;
      const r = b!.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await tap(cdp, pt, 80);
    await expect.poll(() => active(page), { timeout: 20_000 }).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('tf.cutscenes.seen'))).toBe(before);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('ui-root')!).visibility)).not.toBe('hidden');
    expect(await page.evaluate(() => (window as any).__tfWire.errors)).toEqual([]);
    await browser.close();
  });
}

test('preview lake_lantern_framed far from the lake does nothing (no overlay, no seen flag)', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await bootSettled(page);
  const before = await page.evaluate(() => localStorage.getItem('tf.cutscenes.seen'));
  await page.evaluate(() => (window as any).__tfWire.playCutscene('lake_lantern_framed'));
  await page.waitForTimeout(1500);
  expect(await active(page)).toBe(false);
  expect(await page.evaluate(() => document.querySelectorAll('body > div[style*="z-index: 900"]').length)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('tf.cutscenes.seen'))).toBe(before);
  await browser.close();
});
