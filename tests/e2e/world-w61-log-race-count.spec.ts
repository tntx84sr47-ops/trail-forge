/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W61 (S-2af7c87) in the real client: the log-race win chip counts the logs beaten on this device — with 2 wins
 * already saved, the next win reads «… Logs beaten: 3» / «Обогнано брёвен: 3» and the count is saved (localStorage).
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w61-log-race-count-956x440.png.
 */
test('the log race win chip counts the logs beaten', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => localStorage.setItem('tf.logRaceWins.v1', '2'));
  await page.reload();
  await page.waitForTimeout(4000);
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
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  // run to the flag
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = (window as any).__tfLogRace.view;
    Object.assign(tf.state.player.position, { x: v.fx + 1, z: v.fz });
  });
  await page.waitForFunction(() => (window as any).__tfLogRace.view.phase === 'won', null, { timeout: 20_000 });
  await expect(page.locator('#tf-log-race')).toContainText(/Logs beaten: 3|Обогнано брёвен: 3/);
  expect(await page.evaluate(() => localStorage.getItem('tf.logRaceWins.v1'))).toBe('3');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-w61-log-race-count-956x440.png' });
  await browser.close();
});
