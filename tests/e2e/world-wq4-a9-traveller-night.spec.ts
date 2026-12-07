/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A9 in the real game (world v2): after dusk a walking traveller carries a lit lantern on the staff
 * (stats.lit ≥ 1); by day none is lit. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-wq4-a9-traveller-night-956x440.png.
 */
const quiet = (page: any) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    const j = tf.state.companions?.jacqueline;
    if (j) j.present = false;
  });

test('traveller lantern at night, none by day', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel?.plans ?? 0), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  // a moment when traveller 0 is walking: 22 s after its first bench rest
  const t = await page.evaluate(() => (window as any).__tfTravel.when(0, 'sit', 'rs:') + 22);
  await page.evaluate((t: number) => { const tf = (window as any).__tf; tf.state.simTime = t; tf.state.timeOfDay = 0.86; }, t);
  await quiet(page);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.poses[0]?.clip)).toBe('walk');
  const pose = await page.evaluate(() => (window as any).__tfTravel.poses[0]);
  await page.evaluate((pose: any) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    p.x = pose.x + Math.sin(pose.yaw) * 4 + Math.cos(pose.yaw) * 1.5;
    p.z = pose.z + Math.cos(pose.yaw) * 4 - Math.sin(pose.yaw) * 1.5;
    p.y = tf.heightAt(p.x, p.z) + 0.5;
    tf.state.player.yaw = pose.yaw + Math.PI;
    tf.state.simTime = (window as any).__tfTravelT ?? tf.state.simTime;
  }, pose);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.lit ?? 0)).toBeGreaterThanOrEqual(1);
  for (let k = 0; k < 6; k++) {
    await page.waitForTimeout(150);
    await quiet(page);
    await page.evaluate((t: number) => { const tf = (window as any).__tf; tf.state.timeOfDay = 0.86; tf.state.simTime = t; }, t);
  }
  await page.screenshot({ path: 'docs/shots/world-wq4-a9-traveller-night-956x440.png' });
  await page.evaluate(() => { (window as any).__tf.state.timeOfDay = 0.5; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.lit ?? 0)).toBe(0);
  await browser.close();
});
