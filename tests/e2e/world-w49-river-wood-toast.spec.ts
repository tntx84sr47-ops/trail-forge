/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W49 (S-69068fc) in the real client: a child waits on the lake shore, a log afloat nearby washes up (W43) and
 * a green toast says «The river brought wood!» / «Река принесла дрова!». 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w49-river-wood-toast-956x440.png.
 */
test('wood washed up near a child gets a kid toast', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    const s = tf.state;
    const L = { x: 180, z: -120 }; // the v2 lake centre (data/world-map.json)
    const a = Math.atan2(s.camp.z - L.z, s.camp.x - L.x);
    const px = L.x + Math.cos(a) * 80;
    const pz = L.z + Math.sin(a) * 80;
    Object.assign(s.player.position, { x: px, y: tf.game.heightAt(px, pz) + 1, z: pz });
    s.player.yaw = Math.atan2(L.x - px, L.z - pz); // looking out over the lake
    const x = L.x + Math.cos(a) * 55;
    const z = L.z + Math.sin(a) * 55;
    (s.logs ??= []).push({ id: 'lgW49', sx: x - 1, sz: z, x, y: 4.4, z, yaw: 0.6, tilt: Math.PI / 2, w: 0, roll: 0, vx: 0.4, vz: 0, len: 5, r: 0.3, phase: 'float', qty: 4, t: 0 });
  });
  await expect(page.locator('#tf-river-wood')).toBeHidden();
  await page.waitForFunction(() => !((window as any).__tf.state.logs ?? []).some((l: any) => l.id === 'lgW49'), null, { timeout: 60_000 });
  await expect(page.locator('#tf-river-wood')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#tf-river-wood')).toContainText(/The river brought wood|Река принесла дрова/);
  expect(await page.evaluate(() => (window as any).__tfLogRace.riverWood.count)).toBe(1);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.screenshot({ path: 'docs/shots/world-w49-river-wood-toast-956x440.png' });
  // it goes away on its own after a few seconds
  await expect(page.locator('#tf-river-wood')).toBeHidden({ timeout: 60_000 });
  await browser.close();
});
