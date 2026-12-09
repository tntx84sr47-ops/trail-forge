/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W66 (S-e40530f, S-1c18232) in the real client, world v2: a ripple ring where the hero jumps off the diving
 * stone into the swimming hole (on the pool's own surface, ~1.4 m under the lake level), and where a log starts to
 * float. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w66-water-rings-956x440.png.
 */
const STONE = { x: 614.18, z: 425.3, dx: -0.83, dz: 0.55, lipX: 612.66, lipZ: 426.31 };

test('rings where the hero and a log enter the water', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    Object.assign(tf.state.player.position, { x: s.x, y: tf.game.heightAt(s.x, s.z) + 4, z: s.z });
    for (let i = 0; i < 30; i++) tf.tick(0.05);
  }, STONE);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(500);
  // aim the camera along the stone at the water first (W63 way: yaw → camera forward checked, flipped if needed)
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    let yaw = Math.atan2(s.dx, s.dz);
    tf.command({ type: 'look', yaw, pitch: -0.45 });
    const f = tf.cameraBasis().forward;
    if (f[0] * s.dx + f[2] * s.dz < 0) yaw += Math.PI;
    tf.command({ type: 'look', yaw: yaw + 0.35, pitch: -0.45 });
  }, STONE);
  await page.waitForTimeout(900);
  const before = await page.evaluate(() => ({ ...(window as any).__tfCrocRipples }));
  // off the lip into the deep water
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    Object.assign(tf.state.player.position, { x: s.lipX + s.dx * 1.5, z: s.lipZ + s.dz * 1.5 });
    for (let i = 0; i < 4; i++) tf.tick(0.05);
  }, STONE);
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'docs/shots/world-w66-water-rings-956x440.png' });
  const after = await page.evaluate(() => ({ ...(window as any).__tfCrocRipples, swimming: !!(window as any).__tf.state.player.swimming, lake: (window as any).__tf.game.waterLevel }));
  console.log('W66', JSON.stringify(before), JSON.stringify(after));
  expect(after.swimming).toBe(true);
  expect(after.swim).toBe(before.swim + 1);
  expect(after.lastY).toBeLessThan(after.lake - 1); // on the pool surface, not the lake level
  // a log starts to float in the hole
  const logs = await page.evaluate((s) => {
    const tf = (window as any).__tf;
    (tf.state.logs ??= []).push({ id: 'lgW66', sx: s.lipX, sz: s.lipZ, x: s.lipX + s.dx * 2, y: 3, z: s.lipZ + s.dz * 2, yaw: 0, tilt: Math.PI / 2, w: 0, roll: 0, vx: 0, vz: 0, len: 5, r: 0.3, phase: 'ground', qty: 3, t: 0 });
    tf.tick(0.05);
    tf.state.logs.find((l: any) => l.id === 'lgW66').phase = 'float';
    return null;
  }, STONE);
  void logs;
  await page.waitForFunction((n) => (window as any).__tfCrocRipples.log > n, before.log, { timeout: 10_000 });
  await browser.close();
});
