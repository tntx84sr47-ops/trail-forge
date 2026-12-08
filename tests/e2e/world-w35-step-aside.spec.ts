/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W35 (W33 follow-up) in the real client: Dad (a second member) chops a tree with a third of its wood left; the
 * kid stands where it will fall → a big "Step aside — the tree falls here" chip; one step out of the strip → it goes.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w35-step-aside-956x440.png.
 */
test('a kid inside the fall strip is told to step aside; outside, nothing', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    tf.state.familyMode = true;
    tf.game.addPlayer('dad', { profile: 'adult', char: 'hero' });
    const trees = tf.state.resources.filter((r: any) => r.kind === 'tree' && r.hp > 0);
    const alone = (t: any) => !trees.some((o: any) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 12);
    const t = trees.filter((r: any) => alone(r) && Math.hypot(r.x - tf.state.camp.x, r.z - tf.state.camp.z) > 30)[0];
    t.hp = t.maxHp * 0.3;
    // Dad chops from the south; the tree will fall north; the kid stands 4 m north of the stump, looking at Dad
    Object.assign(tf.state.slices.dad.player.position, { x: t.x, z: t.z - 1.8 });
    Object.assign(tf.state.player.position, { x: t.x, z: t.z + 4 });
    tf.state.player.yaw = Math.PI;
    (window as any).__w35 = t.id;
  });
  await page.waitForFunction(() => (window as any).__tfFallWarn.aside, null, { timeout: 20_000 });
  const txt = await page.locator('#tf-fall-aside').textContent();
  expect(txt).toMatch(/Step aside|Отойди/);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/world-w35-step-aside-956x440.png' });
  // three metres to the side: out of the strip → the chip goes (after ~1 s)
  await page.evaluate(() => {
    (window as any).__tf.state.player.position.x += 3;
  });
  await page.waitForFunction(() => !(window as any).__tfFallWarn.aside, null, { timeout: 30_000 });
  await browser.close();
});
