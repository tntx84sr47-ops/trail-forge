/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W46 (S-537b18f) in the real client: leaves drift down the v2 river ribbon (river shader). The hero stands on
 * the bank looking downstream; two shots 4 s apart show the leaves moved with the flow; no shader errors.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w46-river-leaves-956x440.png, -later-956x440.png.
 */
test('leaves drift down the river (the shader compiles; leaves on screen)', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_|WebGL|THREE/i.test(m.text())) errors.push(m.text());
  });
  await page.waitForTimeout(3000);
  const spot = await page.evaluate(() => (window as any).__tfLogRace.qaRiverSpot((window as any).__tf.state));
  expect(spot).not.toBeNull();
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    const nx = s.uz;
    const nz = -s.ux;
    // on the right bank, a little upstream, looking downstream along the river
    const x = s.x + nx * (s.bank + 1.5) - s.ux * 4;
    const z = s.z + nz * (s.bank + 1.5) - s.uz * 4;
    Object.assign(tf.state.player.position, { x, y: tf.game.heightAt(x, z) + 1, z });
    tf.state.player.yaw = Math.atan2(s.ux - nx * 0.6, s.uz - nz * 0.6);
  }, spot);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/world-w46-river-leaves-956x440.png' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/shots/world-w46-river-leaves-later-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
