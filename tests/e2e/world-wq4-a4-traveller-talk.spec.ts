/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A4 in the real game (world v2): talk with a road traveller. Next to traveller 0 resting on a roadside bench
 * the left column shows "💬 Talk to the traveller"; the tap shows their line: the village they walk to with the metres
 * still to go, and (resting on the bench) "Sit down, rest your legs". 956x440 emulated touch (not an iPhone).
 * WQ4 A5: the line ends with a rumour ("They say there is a cave mouth about 300 m north-east.").
 * Shot: docs/shots/world-wq4-a4-traveller-talk-956x440.png.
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

test('road traveller: talk chip and their line', async () => {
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
  const say = page.locator('#tf-tv-say');
  await expect(say).toBeVisible();
  await expect(say).toContainText(/\d+ (m|м)/);
  await expect(say).toContainText(/Sit down|Присядь/);
  // WQ4 A5: and a rumour about a place nearby, with metres and a compass way
  await expect(say).toContainText(/They say there is .+ about \d+ m (north|south|east|west)|Говорят, в \d+ м на /);
  for (let k = 0; k < 4; k++) {
    await page.waitForTimeout(150);
    await quiet(page);
  }
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'docs/shots/world-wq4-a4-traveller-talk-956x440.png' });
  await browser.close();
});
