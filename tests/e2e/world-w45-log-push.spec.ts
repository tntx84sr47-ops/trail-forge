/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W45 (S-1eb051b) in the real client: a log lying on a v2 river bank next to a kid → "Push the log into the
 * river — then race it!"; the log rolls into the water (as when Dad walks into it, tested in
 * tests/world-w45-log-push.test.ts) → the W41 race starts with its flag. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w45-log-push-956x440.png (the hint by the log).
 */
test('a kid by a log at the river is told to push it in; once it floats the race starts', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  const spot = await page.evaluate(() => (window as any).__tfLogRace.qaRiverSpot((window as any).__tf.state));
  expect(spot).not.toBeNull();
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    const nx = s.uz;
    const nz = -s.ux; // right of the flow
    const bx = s.x + nx * (s.bank + 1);
    const bz = s.z + nz * (s.bank + 1);
    const y = tf.game.heightAt(bx, bz);
    (tf.state.logs ??= []).push({ id: 'lgW45', sx: bx - 1, sz: bz, x: bx, y: y + 0.3, z: bz, yaw: Math.atan2(s.ux, s.uz), tilt: Math.PI / 2, w: 0, roll: 0, vx: 0, vz: 0, len: 5, r: 0.3, phase: 'rest', qty: 3, t: 0 });
    // the kid on the bank beside the log, looking at it and the river
    const kx = bx + nx * 2.6 - s.ux * 1;
    const kz = bz + nz * 2.6 - s.uz * 1;
    Object.assign(tf.state.player.position, { x: kx, y: tf.game.heightAt(kx, kz) + 1, z: kz });
    tf.state.player.yaw = Math.atan2(-nx, -nz);
    (window as any).__w45 = { nx, nz };
  }, spot);
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'hint', null, { timeout: 20_000 });
  await expect(page.locator('#tf-log-race')).toContainText(/Push the log|Толкни бревно/);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/world-w45-log-push-956x440.png' });
  // the push: the log rolls toward the water
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const { nx, nz } = (window as any).__w45;
    const l = tf.state.logs.find((q: any) => q.id === 'lgW45');
    Object.assign(l, { phase: 'ground', vx: -nx * 2.5, vz: -nz * 2.5 });
  });
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'run', null, { timeout: 30_000 });
  await expect(page.locator('#tf-log-race')).toContainText(/Race the log|Обгони бревно/);
  await browser.close();
});
