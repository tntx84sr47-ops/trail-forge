/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W33 (S-7a91b78) in the real client: a child stands at a tree with a third of its wood left — an orange strip
 * on the ground shows where it will fall (away from the child). Adults see none. 956x440 emulated touch (not an
 * iPhone). Shot: docs/shots/world-w33-fall-warn-956x440.png.
 */
test('child sees where a nearly-chopped tree will fall; an adult does not', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const setUp = (child: boolean) =>
    page.evaluate((child) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      tf.command({ type: 'setChildMode', on: child });
      const p = tf.state.player.position;
      const trees = tf.state.resources.filter((r: any) => r.kind === 'tree' && r.hp > 0);
      const alone = (t: any) => !trees.some((o: any) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 12);
      const t = trees
        .filter((r: any) => alone(r) && Math.hypot(r.x - tf.state.camp.x, r.z - tf.state.camp.z) > 30)
        .sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      t.hp = t.maxHp * 0.3;
      // stand 2.5 m west of an open-ground tree, looking north: the strip runs east (away from us), across the view
      p.x = t.x - 2.5;
      p.z = t.z;
      p.y = tf.state.player.position.y;
      tf.state.player.yaw = 0;
      return t.id as string;
    }, child);
  await page.waitForTimeout(3000);
  await setUp(false);
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as any).__tfFallWarn.shown)).toBe(0);
  await setUp(true);
  await page.waitForFunction(() => (window as any).__tfFallWarn.shown >= 1, null, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  // the prologue's story card and the region card are UI over the scene; hide them for the shot only
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, .q1-scene, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-w33-fall-warn-956x440.png' });
  // the child walks off (> 4 m): nobody is chopping, the strip fades
  await page.evaluate(() => {
    const p = (window as any).__tf.state.player.position;
    p.x -= 8;
    p.z -= 8;
  });
  await page.waitForFunction(() => (window as any).__tfFallWarn.shown === 0, null, { timeout: 30_000 });
  await browser.close();
});
