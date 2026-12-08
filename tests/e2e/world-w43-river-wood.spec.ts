/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W43 (S-7a51143) in the real client: a felled log afloat in the v2 lake settles and washes up on the nearest
 * bank as a wood pile with all its wood (state.drops), the log leaves state.logs. 956x440 emulated touch (not an
 * iPhone). Shot: docs/shots/world-w43-river-wood-956x440.png (the pile on the shore, the hero beside it).
 */
test('a log in the lake washes up on the bank as a wood pile', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  const start = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    const s = tf.state;
    // 50 m from the lake centre toward the camp: open water (the shore is ~75 m out on the default seed)
    const L = { x: 180, z: -120 }; // the v2 lake centre (authored in data/world-map.json)
    const a = Math.atan2(s.camp.z - L.z, s.camp.x - L.x);
    const x = L.x + Math.cos(a) * 50;
    const z = L.z + Math.sin(a) * 50;
    (s.logs ??= []).push({ id: 'lgW43', sx: x - 1, sz: z, x, y: 4.4, z, yaw: 0.6, tilt: Math.PI / 2, w: 0, roll: 0, vx: 0.3, vz: 0, len: 5, r: 0.3, phase: 'float', qty: 4, t: 0 });
    const drops0 = (s.drops ?? []).filter((d: any) => d.item === 'wood').length;
    return { x, z, drops0, seed: s.seed };
  });
  await page.waitForFunction(() => !((window as any).__tf.state.logs ?? []).some((l: any) => l.id === 'lgW43'), null, { timeout: 60_000 });
  const pile = await page.evaluate((st) => {
    const s = (window as any).__tf.state;
    const wood = (s.drops ?? []).filter((d: any) => d.item === 'wood');
    const near = wood.map((d: any) => ({ ...d, dist: Math.hypot(d.x - st.x, d.z - st.z) })).sort((a: any, b: any) => a.dist - b.dist)[0];
    return { n: wood.length, near };
  }, start);
  console.log('W43', JSON.stringify(pile));
  expect(pile.n).toBe(start.drops0 + 1);
  expect(pile.near.qty).toBe(4);
  expect(pile.near.dist).toBeLessThan(45);
  // stand beside the pile and look at it
  await page.evaluate((p) => {
    const tf = (window as any).__tf;
    const s = tf.state;
    // to the side along the shore, 4.5 m away, so the hero and the companion behind it do not hide the pile
    const a = Math.atan2(p.z - s.camp.z, p.x - s.camp.x) + Math.PI / 2;
    Object.assign(s.player.position, { x: p.x - Math.cos(a) * 4.5, z: p.z - Math.sin(a) * 4.5 });
    s.player.yaw = Math.atan2(p.x - s.player.position.x, p.z - s.player.position.z);
  }, pile.near);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/world-w43-river-wood-956x440.png' });
  await browser.close();
});
