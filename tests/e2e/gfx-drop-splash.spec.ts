import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-58 «things land with a splash or a puff» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Over deep lake water an
 * ingot, an axe and a plank are tossed in, and a stone onto the dry shore (state.drops, the real shared drop physics,
 * game time stepped directly: SwiftShader runs the world at ~0.1×). When they come to rest: splashes for the water ones,
 * the ground's puff for the stone; then bubble rings over the sunk ones and ripples round the plank. Shot just after the
 * splash. ?dropsplash=0: nothing thrown. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; game: { waterLevel: number }; tick(dt?: number): void; heightAt(x: number, z: number): number; camAt(e: number[] | null, a?: number[]): void; goLake(): string | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SS = { water: number; land: number; ripples: number; bubbles: number };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const spot = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state, wl = tf.game.waterLevel;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    tf.goLake();
    const p = st.player.position;
    let best: { x: number; z: number } | null = null;
    for (let r = 4; r < 80 && !best; r += 2)
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if ([[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([dx, dz]) => tf.heightAt(x + dx!, z + dz!) < wl - 1)) { best = { x, z }; break; }
      }
    if (!best) return null;
    // a dry spot on the way back to the shore, for the stone and the hero
    let shore: { x: number; z: number } | null = null;
    for (let r = 2; r < 60 && !shore; r += 1) { const x = best.x + r, z = best.z + r; if (tf.heightAt(x, z) > wl + 0.6) shore = { x: x + 1.5, z: z + 1.5 }; }
    p.x = shore!.x + 3; p.z = shore!.z + 3; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - best.x, a.z - best.z) < 30) { a.x = best.x + 70; a.z = best.z + 70; }
    tf.camAt([best.x + 3.4, wl + 2.1, best.z + 3.4], [best.x, wl - 0.1, best.z]);
    return { ...best, wl, shore: shore! };
  });
  return { ...o, spot };
}
const toss = (page: import('@playwright/test').Page, s: { x: number; z: number; wl: number; shore: { x: number; z: number } }) =>
  page.evaluate((s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.drops = (st.drops ?? []).filter((d: { id: string }) => !d.id.startsWith('gfx58-'));
    const add = (id: string, item: string, qty: number, x: number, z: number) => st.drops.push({ id, item, qty, x, y: s.wl, z, fx: x, fy: s.wl + 2.5, fz: z, t: 0 });
    add('gfx58-ingot', 'ingot', 10, s.x, s.z);
    add('gfx58-axe', 'axe', 1, s.x - 0.9, s.z + 0.5);
    add('gfx58-plank', 'plank', 6, s.x + 0.8, s.z - 0.6);
    add('gfx58-stone', 'stone', 8, s.shore.x, s.shore.z);
  }, s);
const stats = (page: import('@playwright/test').Page) => page.evaluate(() => ({ ...((window as unknown as { __tfDropSplash?: SS }).__tfDropSplash ?? { water: -1, land: -1, ripples: -1, bubbles: -1 }) }));
const ticks = (page: import('@playwright/test').Page, n: number) => page.evaluate((n) => { const tf = (window as unknown as { __tf: TF }).__tf; for (let i = 0; i < n; i++) tf.tick(1 / 30); }, n);

test('GFX-58: splashes in the lake, a puff on the shore, bubbles and ripples after; ?dropsplash=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, spot } = await setup('?gpu=1');
  expect(spot).not.toBeNull();
  await cleanUi(page);
  await toss(page, spot!);
  await page.waitForTimeout(700); // the renderer sees them in the air
  await ticks(page, 120); // 4 s of game time: all four come to rest
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/gfx58-splash.png' });
  const s1 = await stats(page);
  console.log('GFX-58', JSON.stringify(s1));
  expect(s1.water).toBe(3);
  expect(s1.land).toBe(1);
  await page.waitForTimeout(6000); // real seconds: ripples / bubbles are on the frame clock
  const s2 = await stats(page);
  console.log('GFX-58 after', JSON.stringify(s2));
  expect(s2.bubbles).toBeGreaterThan(0);
  expect(s2.ripples).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&dropsplash=0');
  await toss(off.page, off.spot!);
  await off.page.waitForTimeout(700);
  await ticks(off.page, 120);
  await off.page.waitForTimeout(500);
  expect((await stats(off.page)).water).toBe(-1);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
