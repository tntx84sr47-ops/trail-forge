/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W63 (S-c6f903c, S-998bf82) in the real client.
 * 1) The flat diving stone by the swimming hole: the hero stands on its top (not swimming), steps off the lip → swims.
 * 2) The toddler log-race run chip has no metres: «Run to the flag!».
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w63-diving-stone-956x440.png (the hero on the stone).
 */
const STONE = { x: 614.18, z: 425.3, dx: -0.83, dz: 0.55, lipX: 612.66, lipZ: 426.31 };

test('stand on the diving stone, step off into the swimming hole', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    // a little behind the stone centre, looking along it at the water
    Object.assign(tf.state.player.position, { x: s.x - s.dx * 0.8, y: tf.game.heightAt(s.x, s.z) + 4, z: s.z - s.dz * 0.8 });
    tf.state.player.yaw = Math.atan2(s.dx, s.dz);
    for (let i = 0; i < 40; i++) tf.tick(0.05);
  }, STONE);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  // turn the camera to look along the stone at the water (yaw → camera forward is checked, flipped if needed)
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    let yaw = Math.atan2(s.dx, s.dz);
    tf.command({ type: 'look', yaw, pitch: -0.35 });
    const f = tf.cameraBasis().forward;
    if (f[0] * s.dx + f[2] * s.dz < 0) yaw += Math.PI;
    const r = tf.cameraBasis().right;
    void r;
    tf.command({ type: 'look', yaw: yaw + 0.5, pitch: -0.35 }); // a little to the side: the stone beside the hero
  }, STONE);
  await page.waitForTimeout(800);
  const on = await page.evaluate(() => {
    const tf = (window as any).__tf;
    return { y: tf.state.player.position.y, swimming: !!tf.state.player.swimming, ground: tf.game.heightAt(tf.state.player.position.x, tf.state.player.position.z) };
  });
  console.log('W63 on stone', JSON.stringify(on));
  expect(on.swimming).toBe(false);
  expect(on.y - on.ground).toBeGreaterThan(1.1); // standing on the stone, above the bank under it
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w63-diving-stone-956x440.png' });
  const off = await page.evaluate((s) => {
    const tf = (window as any).__tf;
    Object.assign(tf.state.player.position, { x: s.lipX + s.dx * 1.2, z: s.lipZ + s.dz * 1.2 });
    for (let i = 0; i < 60; i++) tf.tick(0.05);
    return { swimming: !!tf.state.player.swimming };
  }, STONE);
  expect(off.swimming).toBe(true);
  await browser.close();
});

test('the toddler run chip has no metres', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  const spot = await page.evaluate(() => (window as any).__tfLogRace.qaRiverSpot((window as any).__tf.state));
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    (tf.state.logs ??= []).push({ id: 'lgW63', sx: s.x - 1, sz: s.z, x: s.x, y: s.y, z: s.z, yaw: Math.atan2(s.ux, s.uz), tilt: Math.PI / 2, w: 0, roll: 0, vx: 0, vz: 0, len: 5, r: 0.3, phase: 'float', qty: 3, t: 0 });
    const off = s.half + 2;
    Object.assign(tf.state.player.position, { x: s.x + s.uz * off - s.ux * 6, z: s.z - s.ux * off - s.uz * 6 });
  }, spot);
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'run', null, { timeout: 20_000 });
  const text = await page.evaluate(() => {
    const lr = (window as any).__tfLogRace;
    lr.update((window as any).__tf.state, 0, true, true); // as the toddler profile does each frame
    return document.getElementById('tf-log-race')!.textContent;
  });
  console.log('W63 toddler chip', text);
  expect(text).toMatch(/Run to the flag!|Беги к флажку!/);
  expect(text).not.toMatch(/\d/);
  await browser.close();
});
