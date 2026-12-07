/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-A3 stage c in the real game: with ?phys=1 the hero walks (keyboard W, real input) straight at a tree trunk and
 * is stopped at it; without the flag the hero walks through it (the old hand collision has no trees). Jolt loads only
 * with the flag. SHOT env = before (no flag) / after (?phys=1). 956x440 emulated touch + keyboard (not an iPhone).
 */
const SHOT = process.env.SHOT ?? 'after';
const NAME = process.env.SHOTNAME ?? 'world-wa3-hero-phys';

test('hero vs a tree trunk: through it without ?phys=1, stopped with it', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, SHOT === 'after' ? '?phys=1' : '');
  await page.waitForTimeout(2500);
  const setup = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const v = tf.state.villages.find((x: any) => x.id === 'meadow');
    const trees = tf.state.resources.filter((r: any) => r.kind === 'tree' && r.hp > 0 && !tf.state.resources.some((o: any) => o !== r && o.hp > 0 && Math.hypot(o.x - r.x, o.z - r.z) < 4));
    trees.sort((a: any, b: any) => Math.hypot(a.x - v.center.x, a.z - v.center.z) - Math.hypot(b.x - v.center.x, b.z - v.center.z));
    const t = trees[0];
    const p = tf.state.player.position;
    p.x = t.x; p.z = t.z - 7; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.25 }); // facing +z, the tree straight ahead
    await new Promise((r) => setTimeout(r, 2500)); // Jolt loads, window builds
    return { tx: t.x, tz: t.z, phys: (window as any).__tfPhys };
  });
  console.log('setup', JSON.stringify(setup));
  await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'look', yaw: 0, pitch: -0.25 }); });
  let minD = Infinity;
  let endZ = 0;
  // |dx| from the trunk axis when the hero first gets level with the trunk (z ≥ 0): sliding round it is fine, through is not
  let passX: number | null = null;
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(150);
    const r = await page.evaluate(({ tx, tz }: any) => {
      const tf = (window as any).__tf;
      tf.command({ type: 'look', yaw: 0, pitch: -0.25 });
      const p = tf.state.player.position;
      return { d: Math.hypot(p.x - tx, p.z - tz), z: p.z - tz, x: p.x - tx };
    }, setup);
    minD = Math.min(minD, r.d);
    endZ = r.z;
    if (passX === null && r.z >= 0) passX = Math.abs(r.x);
  }
  await page.keyboard.up('KeyW');
  const stats = await page.evaluate(() => (window as any).__tfPhys);
  console.log('W-A3c', SHOT, JSON.stringify({ minD: +minD.toFixed(2), endZ: +endZ.toFixed(2), passX, stats }));
  // camera a little back to show the hero at the trunk
  await page.evaluate(async () => {
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    (window as any).__tf.command({ type: 'look', yaw: 0.5, pitch: -0.2 });
    await new Promise((r) => setTimeout(r, 1200));
  });
  await page.screenshot({ path: `docs/shots/${NAME}-${SHOT}-956x440.png` });
  if (SHOT === 'after') {
    expect(stats.ready).toBe(true);
    expect(minD, 'stopped at the trunk, not through it').toBeGreaterThan(0.55);
    // stopped in front, or (a slow frame, a slightly off-centre walk) slid round the round trunk: never through its axis
    if (endZ >= 0) expect(passX!, 'went past beside the trunk, not through it').toBeGreaterThan(0.55);
  } else {
    expect(stats.on).toBe(false);
  }
  await browser.close();
});
