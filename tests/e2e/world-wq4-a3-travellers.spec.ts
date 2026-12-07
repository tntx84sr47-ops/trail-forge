/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A3 in the real game (world v2): road travellers. At the clock when traveller 0 is resting on a roadside
 * bench, a figure is drawn there sitting (clip 'sit', at a 'rs:' sight); a little later it is walking on again along
 * the road. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq4-a3-traveller-bench-956x440.png.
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

test('road traveller: sits on a roadside bench, then walks on', async () => {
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
    p.x = pose.x + Math.sin(pose.yaw) * 3.6 + Math.cos(pose.yaw) * 1.6;
    p.z = pose.z + Math.cos(pose.yaw) * 3.6 - Math.sin(pose.yaw) * 1.6;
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
  await page.screenshot({ path: 'docs/shots/world-wq4-a3-traveller-bench-956x440.png' });
  // half a minute later the rest is over: walking again, not far from the bench
  await page.evaluate((t: number) => { (window as any).__tf.state.simTime = t + 30; }, t);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.poses[0]?.clip)).toBe('walk');
  const on = await page.evaluate(() => (window as any).__tfTravel.poses[0]);
  expect(Math.hypot(on.x - pose.x, on.z - pose.z)).toBeLessThan(30);
  await browser.close();
});
