import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-B1 at 956x440: a burst of drops tossed out of one spot flies, bounces and settles on the ground in the live client
 * (same shared sim as the server); every pile rests on the terrain, piles of one item that land together merge, and walking over
 * a pile still picks it up. Shot: docs/shots/items-ib1-drops-956x440.png.
 */
type TF = { state: any; command?(c: unknown): void; game: { tick(dt: number): void; heightAt(x: number, z: number): number } }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('I-B1: physical drops settle on the terrain, merge, and are picked up', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += Math.cos(st.player.yaw) * 12; // step sideways, away from the horse and the camp
    p.z -= Math.sin(st.player.yaw) * 12;
    p.y = tf.game.heightAt(p.x, p.z) + 1;
    (tf as unknown as { command(c: unknown): void }).command({ type: 'look', yaw: st.player.yaw, pitch: -0.45 }); // look down at the ground ahead
    const fx = p.x - Math.sin(st.player.yaw) * 4.5;
    const fz = p.z - Math.cos(st.player.yaw) * 4.5;
    st.drops = st.drops ?? [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = fx + Math.cos(a) * (i % 2 ? 1.9 : 0.4);
      const z = fz + Math.sin(a) * (i % 2 ? 1.9 : 0.4);
      st.drops.push({ id: `ib1-${i}`, item: i % 2 ? 'stone' : 'wood', qty: 2, x, y: tf.game.heightAt(x, z) + 0.15, z, fx, fy: tf.game.heightAt(fx, fz) + 1.2, fz, t: 0 });
    }
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/items-ib1-drops-flying-956x440.png' });
  await page.waitForTimeout(3500);
  const res = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const ds = (tf.state.drops as { id: string; item: string; qty: number; x: number; y: number; z: number; rest?: boolean }[]).filter((d) => d.id.startsWith('ib1-'));
    return ds.map((d) => ({ item: d.item, qty: d.qty, rest: !!d.rest, above: d.y - tf.game.heightAt(d.x, d.z) }));
  });
  expect(res.length).toBeGreaterThan(0);
  for (const d of res) {
    expect(d.rest).toBe(true);
    expect(d.above).toBeGreaterThanOrEqual(0.15 - 1e-6);
  }
  // the four close wood drops land within the merge radius and become fewer piles; quantities are kept
  expect(res.filter((d) => d.item === 'wood').length).toBeLessThan(4);
  expect(res.filter((d) => d.item === 'wood').reduce((a, d) => a + d.qty, 0)).toBe(8);
  expect(res.filter((d) => d.item === 'stone').reduce((a, d) => a + d.qty, 0)).toBe(8);
  await page.screenshot({ path: 'docs/shots/items-ib1-drops-956x440.png' });
  // pickup unchanged: stand on a pile
  const got = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const d = st.drops.find((x: { id: string }) => x.id.startsWith('ib1-'));
    const before = st.inventory.filter((r: { id: string; uid?: string }) => r.id === d.item && !r.uid).reduce((a: number, r: { qty: number }) => a + r.qty, 0);
    st.player.position.x = d.x;
    st.player.position.z = d.z;
    await new Promise((r) => setTimeout(r, 800));
    const after = st.inventory.filter((r: { id: string; uid?: string }) => r.id === d.item && !r.uid).reduce((a: number, r: { qty: number }) => a + r.qty, 0);
    return { gone: !st.drops.some((x: { id: string }) => x.id === d.id), gained: after - before, qty: d.qty };
  });
  expect(got.gone).toBe(true);
  expect(got.gained).toBe(got.qty);
  await browser.close();
});
