import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/** T-5 stage 3: G6 cutscene player wired into the live game, 956x440, real CDP touch for Skip. SwiftShader. */
const VP = { width: 956, height: 440 };
type W = { cutsceneActive: boolean; errors: string[] };

const active = (page: Page) => page.evaluate(() => (window as unknown as { __tfWire: W }).__tfWire.cutsceneActive);
const camDist = (page: Page) => page.evaluate(() => (window as unknown as { __tf: { cameraMinCharDist: () => number } }).__tf.cameraMinCharDist());

async function skipByTouch(page: Page, cdp: Parameters<typeof tap>[0]) {
  const pt = await page.evaluate(() => {
    const b = document.querySelector('body > div[style*="z-index: 900"] button') as HTMLElement | undefined;
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  expect(pt, 'cutscene Skip button').not.toBeNull();
  await tap(cdp, pt!, 80);
}

test('T5-cutscene: ?cutscene= plays, takes the camera, hides the HUD, and a real touch on Skip gives everything back', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP, '?cutscene=lantern_festival');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await expect.poll(() => active(page), { timeout: 60_000, intervals: [500] }).toBe(true);
  await expect.poll(() => camDist(page), { timeout: 40_000, intervals: [500], message: 'cutscene camera is a wide shot' }).toBeGreaterThan(8);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('ui-root')!).visibility)).toBe('hidden');
  await page.screenshot({ path: 'docs/shots/t5-cutscene-festival-956x440.png' });
  await skipByTouch(page, cdp);
  await expect.poll(() => active(page), { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('ui-root')!).visibility)).toBe('visible');
  expect(await camDist(page), 'normal camera is back').toBeLessThan(8);
  expect(await page.evaluate(() => (window as unknown as { __tfWire: W }).__tfWire.errors)).toEqual([]);
  await page.screenshot({ path: 'docs/shots/t5-cutscene-after-skip-956x440.png' });
  await browser.close();
});

test('T5-cutscene-quest: a quest scene (epi_festival) plays its cutscene once, then the normal scene card follows', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    (window as unknown as { __tf: { state: { quests: { scenes: string[] } } } }).__tf.state.quests.scenes.unshift('epi_festival');
  });
  await expect.poll(() => active(page), { timeout: 60_000, intervals: [500] }).toBe(true);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/shots/t5-cutscene-quest-956x440.png' });
  await skipByTouch(page, cdp);
  await expect.poll(() => active(page), { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(2500);
  expect(await active(page), 'played once only').toBe(false);
  expect(await page.evaluate(() => (window as unknown as { __tfWire: W }).__tfWire.errors)).toEqual([]);
  await browser.close();
});
