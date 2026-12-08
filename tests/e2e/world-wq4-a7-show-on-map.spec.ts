/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A7 in the real game: "Show on map" for other panels (LEAD QUEST-UX-1). In a v2 world
 * `window.dispatchEvent(new CustomEvent('tf:map-show', { detail: { x, z, label, icon } }))` opens the v2 map with a pin
 * there (canvas data-pin); closing the map drops the pin. S-fef2336: a v1 world opens its v1 map with the pin too
 * (the market's «Show on the map»); closing it drops the pin and the minimap opens the usual card again.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq4-a7-show-on-map-956x440.png.
 */
const quiet = (page: any) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
  });
const show = (page: any, d: any) => page.evaluate((d: any) => window.dispatchEvent(new CustomEvent('tf:map-show', { detail: d })), d);

test('v2: tf:map-show opens the map with a pin; close drops it', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tf?.state?.worldV)).toBe(2);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await quiet(page);
  await show(page, { x: -585, z: -415, label: 'Find the miller', icon: '📜' });
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.pin)).toBe('-585,-415');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-wq4-a7-show-on-map-956x440.png' });
  const x = (await page.locator('#mapV2Close').boundingBox())!;
  await page.touchscreen.tap(x.x + x.width / 2, x.y + x.height / 2);
  await expect(page.locator('#mapV2')).toBeHidden();
  // reopened from the minimap: no pin any more
  const mm = (await page.locator('#minimapWrap').boundingBox())!;
  await page.touchscreen.tap(mm.x + mm.width / 2, mm.y + mm.height / 2);
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.pin)).toBe('');
  // junk is ignored
  await show(page, { x: 'a', z: null });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.pin)).toBe('');
  await browser.close();
});

test('v1: tf:map-show opens the v1 map with the pin (S-fef2336); close drops it', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await expect.poll(() => page.evaluate(() => (window as any).__tf?.state?.worldV ?? 1)).toBe(1);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await quiet(page);
  const v = (await page.evaluate(() => (window as any).__tf.state.villages[0].center)) as { x: number; z: number };
  await show(page, { x: v.x, z: v.z, label: 'Village', icon: '🏘' });
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect(page.locator('#mapV2Canvas')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.pin)).toBe(`${Math.round(v.x)},${Math.round(v.z)}`);
  const x = (await page.locator('#mapV2Close').boundingBox())!;
  await page.touchscreen.tap(x.x + x.width / 2, x.y + x.height / 2);
  await expect(page.locator('#mapV2')).toBeHidden();
  await browser.close();
});
