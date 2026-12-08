/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * S-7de21a1: a child who opens «Show on the map» (the empty market's nearest village, S-fef2336) gets the big
 * ⭐ «Walk there» button to that pin (W27 Go). A real tap starts the walk and closes the map. 956x440 emulated touch.
 * Shot: docs/shots/world-s7de21a1-walk-there-956x440.png
 */
test('S-7de21a1: child map — «Walk there» to the market pin', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?gpu=1');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.childMode = true;
  });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'market' }));
  await page.waitForSelector('.mk-empty [data-mapgo]');
  const id = await page.evaluate(() => (document.querySelector('[data-mapgo]') as HTMLElement).dataset.mapgo);
  const v = (await page.evaluate((i) => (window as any).__tf.state.villages.find((x: any) => x.id === i).center, id)) as { x: number; z: number };
  await tap(cdp, await centerOf(page, '[data-mapgo]'), 70);
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect(page.locator('#mapGoGoal')).toBeVisible();
  await expect(page.locator('#mapGoGoal')).toHaveAttribute('data-to', 'pin');
  await expect(page.locator('#mapGoGoal')).toHaveText(/Walk there|Идти туда/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-s7de21a1-walk-there-956x440.png' });
  await tap(cdp, await centerOf(page, '#mapGoGoal'), 70);
  await expect
    .poll(() => page.evaluate(() => (window as any).__tf.state.walkTarget), { timeout: 5000 })
    .toBeTruthy();
  const wt = await page.evaluate(() => (window as any).__tf.state.walkTarget);
  expect(Math.hypot(wt.x - v.x, wt.z - v.z), 'walks to the pinned village').toBeLessThan(30);
  await expect(page.locator('#mapV2')).toBeHidden({ timeout: 5000 });
  await browser.close();
});
