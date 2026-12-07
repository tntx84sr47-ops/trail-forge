/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A6 in the real game (world v2): a traveller's rumour is marked on the map. Talk to traveller 0 on a roadside
 * bench → the place they name is stored (discovered rumour:<id>) and the v2 map (tap on the minimap) shows a '?' there
 * (canvas data-heard ≥ 1). 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq4-a6-rumour-map-956x440.png.
 */
const quiet = (page: any) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    // J1: Jacqueline is optional — not in this world, so she does not stand in front of the camera
    const j = tf.state.companions?.jacqueline;
    if (j) j.present = false;
  });

test('traveller rumour: a ? on the v2 map', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel?.plans ?? 0), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  const t = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tv = (window as any).__tfTravel;
    const t = tv.when(0, 'sit', 'rs:');
    (window as any).__tf.state.simTime = t;
    return t as number;
  });
  expect(t).not.toBeNull();
  await quiet(page);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.poses[0]?.clip)).toBe('sit');
  const pose = await page.evaluate(() => (window as any).__tfTravel.poses[0]);
  expect(pose.at).toMatch(/^rs:/);
  await page.evaluate((pose: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    // in front of the bench, a little to one side, looking at it
    p.x = pose.x + Math.sin(pose.yaw) * 2.4 + Math.cos(pose.yaw) * 1.2;
    p.z = pose.z + Math.cos(pose.yaw) * 2.4 - Math.sin(pose.yaw) * 1.2;
    p.y = tf.heightAt(p.x, p.z) + 0.5;
    tf.state.player.yaw = pose.yaw + Math.PI;
    // companions out of the picture
    const adam = tf.state.companion;
    if (adam) { adam.x = p.x + 40; adam.z = p.z + 40; }
  }, pose);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.shown)).toBeGreaterThanOrEqual(1);
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(200);
    await quiet(page);
  }
  await page.waitForTimeout(150);
  const chip = page.locator('#tf-tv-talk');
  await expect(chip).toBeVisible();
  await expect(chip).toContainText(/Talk|Поговорить/);
  await chip.tap();
  await expect(page.locator('#tf-tv-say')).toContainText(/They say|Говорят/);
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.discovered.filter((d: string) => d.startsWith('rumour:')).length)).toBe(1);
  await quiet(page);
  // a real touch at the minimap's centre (as in world2-w3-map), not locator.tap (labels overlap its edge)
  const mm = (await page.locator('#minimapWrap').boundingBox())!;
  await page.touchscreen.tap(mm.x + mm.width / 2, mm.y + mm.height / 2);
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Number((document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.heard ?? 0))).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-wq4-a6-rumour-map-956x440.png' });
  await browser.close();
});
