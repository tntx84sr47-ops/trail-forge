/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A8 in the real game (world v2): the traveller was right. With a rumour of a place on the map ('?'), walking
 * up to that place shows the toast "The traveller was right…", the rumour becomes heard:<id> and the map has no '?'
 * left (canvas data-heard 0). 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq4-a8-rumour-kept-956x440.png.
 */
test('rumoured place found: toast, ? gone', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tf?.state?.worldV)).toBe(2);
  const id = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    // a rumour as A6 leaves it, for a place not found yet
    const p = tf.state.player.position;
    const j = tf.state.companions?.jacqueline;
    if (j) j.present = false;
    tf.state.discovered.push('rumour:saveliy_bench');
    p.x = -330; p.z = -250; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    return 'saveliy_bench';
  });
  await expect(page.locator('.toast-item', { hasText: /traveller was right|Путник не обманул/ })).toBeVisible({ timeout: 15_000 });
  const d = await page.evaluate(() => (window as any).__tf.state.discovered);
  expect(d).toContain(`heard:${id}`);
  expect(d).toContain(`poi:${id}`);
  expect(d).not.toContain(`rumour:${id}`);
  for (let k = 0; k < 4; k++) {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
    });
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: 'docs/shots/world-wq4-a8-rumour-kept-956x440.png' });
  const mm = (await page.locator('#minimapWrap').boundingBox())!;
  await page.touchscreen.tap(mm.x + mm.width / 2, mm.y + mm.height / 2);
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.heard)).toBe('0');
  await browser.close();
});
