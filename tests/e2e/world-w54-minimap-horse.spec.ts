/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W54 (S-6ac8d5e): the tamed horse beyond the 180 m minimap range shows as 🐴 on the minimap edge, on the side
 * where it is (here: to the hero's right); within range it is the usual dot and the edge mark goes. 956x440 emulated
 * touch (not an iPhone). Shot: docs/shots/world-w54-minimap-horse-956x440.png
 */
test('the tamed horse out of range sits on the minimap edge', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  const ok = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.childMode = false; // the child sees the 🗺️ button instead of the minimap disc
    const h = tf.state.horses[0];
    if (!h) return false;
    h.tamed = true;
    const p = tf.state.player.position;
    const yaw = tf.state.player.yaw;
    // 300 m to the hero's screen-right = (−cos yaw, sin yaw)
    const hold = () => {
      h.x = p.x - Math.cos(yaw) * 300;
      h.z = p.z + Math.sin(yaw) * 300;
      tf.state.player.yaw = yaw;
      (window as any).__w54 = requestAnimationFrame(hold);
    };
    hold();
    return true;
  });
  expect(ok, 'the world has a horse').toBe(true);
  await page.waitForFunction(() => !!document.getElementById('minimap')!.dataset.horseEdge, null, { timeout: 15_000 });
  const [ex, ey] = await page.evaluate(() => document.getElementById('minimap')!.dataset.horseEdge!.split(',').map(Number));
  const w = await page.evaluate(() => (document.getElementById('minimap') as HTMLCanvasElement).width);
  expect(ex!).toBeGreaterThan(w * 0.75); // the right edge
  expect(Math.abs(ey! - w / 2)).toBeLessThan(w * 0.1);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-w54-minimap-horse-956x440.png' });
  // close by: the normal dot, no edge mark
  await page.evaluate(() => {
    cancelAnimationFrame((window as any).__w54);
    const s = (window as any).__tf.state;
    const h = s.horses.find((x: any) => x.tamed);
    h.x = s.player.position.x + 30;
    h.z = s.player.position.z;
  });
  await page.waitForFunction(() => document.getElementById('minimap')!.dataset.horseEdge === '', null, { timeout: 15_000 });
  await browser.close();
});
