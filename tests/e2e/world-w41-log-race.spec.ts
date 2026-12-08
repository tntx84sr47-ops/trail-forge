/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W41 (S-fbf81c2) in the real client: a log floats down a v2 river beside a kid → a yellow flag on the kid's
 * bank downstream and a "Race the log to the flag!" chip; the kid runs to the flag → "You beat the log!".
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w41-log-race-956x440.png.
 */
test('a kid races a floating log to the flag and wins', async () => {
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
    (tf.state.logs ??= []).push({ id: 'lgW41', sx: s.x - 1, sz: s.z, x: s.x, y: s.y, z: s.z, yaw: Math.atan2(s.ux, s.uz), tilt: Math.PI / 2, w: 0, roll: 0, vx: 0, vz: 0, len: 5, r: 0.3, phase: 'float', qty: 3, t: 0 });
    // the kid on the bank beside the log, a little upstream, looking downstream
    const off = s.half + 2;
    Object.assign(tf.state.player.position, { x: s.x + s.uz * off - s.ux * 6, z: s.z - s.ux * off - s.uz * 6 });
    tf.state.player.yaw = Math.atan2(s.ux, s.uz);
  }, spot);
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'run', null, { timeout: 20_000 });
  await expect(page.locator('#tf-log-race')).toContainText(/Race the log|Обгони бревно/);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w41-log-race-956x440.png' });
  // run to the flag
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = (window as any).__tfLogRace.view;
    Object.assign(tf.state.player.position, { x: v.fx + 1, z: v.fz });
  });
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'won', null, { timeout: 20_000 });
  await expect(page.locator('#tf-log-race')).toContainText(/beat the log|бревно позади/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-w41-log-race-won-956x440.png' });
  await browser.close();
});
