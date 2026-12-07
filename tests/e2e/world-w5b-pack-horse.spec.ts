/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W5b in the real game (world v2): road traveller 0 leads a pack horse. Walking the road, the horse follows a few
 * metres behind; resting in the far village, the horse stands tied at that village's hitching rail. 956x440 emulated
 * touch (not an iPhone). Shot: docs/shots/world-w5b-pack-horse-956x440.png.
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

test('pack horse: follows its traveller on the road, tied at the village rail during the rest', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel?.plans ?? 0), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  // walking again half a minute after the bench rest
  const t = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tv = (window as any).__tfTravel;
    const t = tv.when(0, 'sit', 'rs:') + 30;
    (window as any).__tf.state.simTime = t;
    return t as number;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.poses[0]?.clip)).toBe('walk');
  const pose = await page.evaluate(() => (window as any).__tfTravel.poses[0]);
  await page.evaluate((pose: any) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    // stand ahead of the traveller, a little off the road, looking back at them and the horse behind
    const p = st.player.position;
    p.x = pose.x + Math.sin(pose.yaw) * 7 + Math.cos(pose.yaw) * 3;
    p.z = pose.z + Math.cos(pose.yaw) * 7 - Math.sin(pose.yaw) * 3;
    p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.player.yaw = Math.atan2(pose.x - p.x, pose.z - p.z) - 0.35; // a little to the side: the hero does not hide them
    st.player.pitch = -0.45;
    if (st.companion) { st.companion.x = p.x + 40; st.companion.z = p.z + 40; }
    st.simTime = (st.simTime as number) - 5; // the shot lands about here after the waits below
  }, pose);
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.horses ?? 0)).toBeGreaterThanOrEqual(1);
  const near = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const tv = (window as any).__tfTravel;
    return { horses: tv.horses, poses: tv.poses.length };
  });
  expect(near.horses).toBeGreaterThanOrEqual(1);
  // the intro lines may pop up a moment later: watch for them for a few seconds and skip them all
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 12; k++) {
    await quiet(page);
    if (await skip.first().isVisible().catch(() => false)) await skip.first().tap();
    await page.waitForTimeout(300);
  }
  for (let k = 0; k < 6; k++) {
    await page.waitForTimeout(200);
    await quiet(page);
  }
  await page.screenshot({ path: 'docs/shots/world-w5b-pack-horse-956x440.png' });
  // the village rest: find the clock when traveller 0 rests in a village, stand near: its horse is tied at the rail
  const rest = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const tv = (window as any).__tfTravel;
    for (const v of tf.state.villages) {
      const t = tv.when(0, 'idle', v.id);
      if (t === null) continue;
      tf.state.simTime = t;
      return { t, village: v.id };
    }
    return null;
  });
  expect(rest).not.toBeNull();
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.poses[0]?.at)).toBe(rest!.village);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const pose = (window as any).__tfTravel.poses[0];
    const p = tf.state.player.position;
    p.x = pose.x + 6;
    p.z = pose.z + 6;
    p.y = tf.heightAt(p.x, p.z) + 0.5;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfTravel.tied ?? 0)).toBeGreaterThanOrEqual(1);
  expect(t).toBeGreaterThan(0);
  await browser.close();
});
