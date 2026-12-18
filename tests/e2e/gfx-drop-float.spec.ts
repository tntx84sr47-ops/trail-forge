import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-57 «things that fall in the water float or sink» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Over deep lake
 * water a plank, a canvas coat, a bow, an ingot and an axe are tossed in (state.drops, the real shared drop physics): the
 * plank, the coat and the bow come to rest on the surface (`float`) and bob there, the ingot and the axe go to the bottom
 * (`sunk`); floating and sunk piles show no ground shadow and are soaked (GFX-54 weather). Shot from the shore.
 * SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; game: { waterLevel: number }; tick(dt?: number): void; heightAt(x: number, z: number): number; camAt(e: number[] | null, a?: number[]): void; goLake(): string | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
const ITEMS: [string, string, number, number][] = [
  ['gfx57-plank', 'plank', 0, 0],
  ['gfx57-coat', 'canvas_coat', 1.1, 0.4],
  ['gfx57-bow', 'bow', -1.0, 0.6],
  ['gfx57-ingot', 'ingot', 0.5, -1.0],
  ['gfx57-axe', 'axe', -0.6, -0.9],
];

test('GFX-57: wood, cloth and a bow float on the lake; an ingot and an axe sink', async () => {
  test.setTimeout(180_000);
  const { browser, page, errors } = await openPhone('?gpu=1');
  await hideOneOffs(page);
  const spot = await page.evaluate((items) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state, wl = tf.game.waterLevel;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    tf.goLake();
    const p = st.player.position;
    // deep water (> 1 m) nearest the hero, and the shore point toward it
    let best: { x: number; z: number } | null = null;
    for (let r = 4; r < 80 && !best; r += 2)
      for (let a = 0; a < Math.PI * 2; a += 0.2) {
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        const ok = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([dx, dz]) => tf.heightAt(x + dx!, z + dz!) < wl - 1);
        if (ok) { best = { x, z }; break; }
      }
    if (!best) return null;
    st.drops = (st.drops ?? []).filter((d: { id: string }) => !d.id.startsWith('gfx57-'));
    for (const [id, item, dx, dz] of items) {
      const x = best.x + dx, z = best.z + dz;
      st.drops.push({ id, item, qty: item === 'plank' ? 6 : 1, x, y: wl, z, fx: x, fy: wl + 2.5, fz: z, t: 0, ...(item === 'axe' || item === 'canvas_coat' || item === 'bow' ? { row: { id: item, qty: 1, uid: `${id}-u`, g: 1 } } : {}) });
    }
    for (const a of st.animals ?? []) if (Math.hypot(a.x - best.x, a.z - best.z) < 25) { a.x = best.x + 60; a.z = best.z + 60; }
    // the hero back on dry land, out of the frame
    for (let r = 2; r < 60; r += 1) { const x = best.x + r, z = best.z + r; if (tf.heightAt(x, z) > wl + 0.6) { p.x = x + 3; p.z = z + 3; p.y = tf.heightAt(p.x, p.z) + 0.1; break; } }
    return { ...best, wl };
  }, ITEMS);
  expect(spot).not.toBeNull();
  // SwiftShader runs the world slowly: 4 s of game time stepped directly (the same game.tick the frame loop calls)
  await page.evaluate(() => { const tf = (window as unknown as { __tf: TF }).__tf; for (let i = 0; i < 120; i++) tf.tick(1 / 30); });
  await page.waitForTimeout(500);
  const st = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const out: Record<string, { float: boolean; sunk: boolean; y: number; rest: boolean }> = {};
    for (const d of tf.state.drops) if (d.id.startsWith('gfx57-')) out[d.id] = { float: !!d.float, sunk: !!d.sunk, y: d.y, rest: !!d.rest };
    return out;
  });
  console.log('GFX-57', JSON.stringify(st));
  for (const id of ['gfx57-plank', 'gfx57-coat', 'gfx57-bow']) {
    expect(st[id]?.float, id).toBe(true);
    expect(st[id]!.y, id).toBeGreaterThan(spot!.wl - 0.2);
  }
  for (const id of ['gfx57-ingot', 'gfx57-axe']) {
    expect(st[id]?.sunk, id).toBe(true);
    expect(st[id]!.y, id).toBeLessThan(spot!.wl - 0.8);
  }
  // the floating items are soaked (GFX-54 weather in the water)
  await page.waitForTimeout(1200);
  const wet = await page.evaluate(() => (window as unknown as { __tfDropWeather?: { list(): { id: string; wet: number }[] } }).__tfDropWeather?.list().filter((d) => d.id === 'gfx57-coat').map((d) => d.wet)[0]);
  expect(wet).toBeGreaterThan(0.9);
  await page.evaluate((s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.camAt([s.x + 3.2, s.wl + 2.0, s.z + 3.2], [s.x, s.wl - 0.1, s.z]);
  }, spot!);
  await cleanUi(page);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/gfx57-float-and-sink.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
