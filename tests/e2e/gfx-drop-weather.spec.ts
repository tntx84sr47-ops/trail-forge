import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-54 «items on the ground in the weather» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). In the camp yard an
 * axe, a canvas coat, trail boots, ingots, a saddle and arrows lie on the ground. A real storm starts soaking them by
 * itself; then each pile's weather is set directly (soaking / snowing / frosting take a minute or more of game time;
 * SwiftShader runs a few fps) and the materials are read back: wet cloth darker, snow toward white, rimed steel paler.
 * Shots dry / wet / snowed over / frosted from the same camera. ?dropweather=0 leaves them as they were.
 * SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type DW = { list(): { id: string; key: string; wet: number; snow: number; rime: number; metal: number }[]; set(id: string, v: Record<string, number>): boolean };

const SET: [string, string, number, Record<string, unknown> | null, number, number][] = [
  ['gfx54-axe', 'axe', 1, { g: 1 }, -0.9, -0.4],
  ['gfx54-coat', 'canvas_coat', 1, { g: 1 }, 0.1, -0.6],
  ['gfx54-boots', 'trail_boots', 1, { g: 0 }, 1.0, -0.3],
  ['gfx54-ingot', 'ingot', 10, null, -0.7, 0.6],
  ['gfx54-saddle', 'saddle', 1, null, 0.3, 0.7],
  ['gfx54-arrow', 'arrow', 20, null, 1.2, 0.8],
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate((set) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const cx = st.camp.x + 9, cz = st.camp.z - 9;
    st.drops = (st.drops ?? []).filter((d: { id: string }) => !d.id.startsWith('gfx54-'));
    for (const [id, item, qty, row, dx, dz] of set) {
      const x = cx + dx, z = cz + dz, y = tf.heightAt(x, z);
      st.drops.push({ id, item, qty, x, y, z, fx: x, fy: y, fz: z, t: 9, ...(row ? { row: { id: item, qty: 1, uid: `${id}-u`, g: row.g } } : {}) });
    }
    const p = st.player.position;
    p.x = cx - 5; p.z = cz - 5; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - cx, a.z - cz) < 20) { a.x = cx + 40; a.z = cz + 40; }
    st.builds = (st.builds ?? []).filter((b: { id: string; x: number; z: number }) => !((b.id === 'campfire' || b.id === 'furnace') && Math.hypot(b.x - cx, b.z - cz) < 6));
  }, SET);
  await o.page.waitForTimeout(1500);
  return o;
}

/** Colour of the first metal / first non-metal mesh under each drop look. */
const colours = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const out: Record<string, { metal: number; cloth: number }> = {};
  tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (typeof o.name !== 'string' || !o.name.startsWith('drop-look:')) return;
    const pile = o.parent;
    const d = (tf.state.drops ?? []).find((x: { x: number; z: number }) => Math.hypot(x.x - pile.position.x, x.z - pile.position.z) < 0.05);
    let metal = -1, cloth = -1;
    o.traverse((m: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (!m.isMesh || !m.material?.color) return;
      if (m.material.metalness >= 0.4) { if (metal < 0) metal = m.material.color.getHex(); } else if (cloth < 0) cloth = m.material.color.getHex();
    });
    if (d) out[d.id] = { metal, cloth };
  });
  return out;
});
const sum = (h: number) => ((h >> 16) & 255) + ((h >> 8) & 255) + (h & 255);
const setAll = (page: Page, v: Record<string, number>) =>
  page.evaluate((v) => { const D = (window as unknown as { __tfDropWeather: DW }).__tfDropWeather; for (const d of D.list()) D.set(d.id, v); }, v);
const view = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state, cx = st.camp.x + 9, cz = st.camp.z - 9, y = tf.heightAt(cx, cz);
  tf.camAt([cx - 0.1, y + 1.35, cz + 2.0], [cx + 0.15, y + 0.05, cz + 0.1]);
});
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(900);
  await view(page);
  await cleanUi(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/shots/${name}.png` });
};

test('GFX-54: things on the ground get wet, snowed over and frosted; ?dropweather=0 leaves them', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const ids = await page.evaluate(() => (window as unknown as { __tfDropWeather: DW }).__tfDropWeather.list().map((d) => d.id).sort());
  expect(ids).toEqual(['gfx54-arrow', 'gfx54-axe', 'gfx54-boots', 'gfx54-coat', 'gfx54-ingot', 'gfx54-saddle']);
  const dry = await colours(page);
  await shot(page, 'gfx54-ground-dry');
  // a real storm: the piles start soaking by themselves
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'storm'; });
  await page.waitForTimeout(4000);
  const soaking = await page.evaluate(() => (window as unknown as { __tfDropWeather: DW }).__tfDropWeather.list());
  for (const d of soaking) expect(d.wet, d.id).toBeGreaterThan(0);
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'clear'; });
  // soaked: cloth and leather darker
  await setAll(page, { wet: 1, snow: 0, rime: 0 });
  await page.waitForTimeout(900);
  const wet = await colours(page);
  for (const id of ['gfx54-coat', 'gfx54-boots', 'gfx54-saddle']) expect(sum(wet[id]!.cloth), id).toBeLessThan(sum(dry[id]!.cloth));
  await shot(page, 'gfx54-ground-wet');
  // snowed over: toward white
  await setAll(page, { wet: 0, snow: 1, rime: 0 });
  await page.waitForTimeout(900);
  const snow = await colours(page);
  for (const id of ['gfx54-coat', 'gfx54-saddle']) expect(sum(snow[id]!.cloth), id).toBeGreaterThan(sum(dry[id]!.cloth));
  await shot(page, 'gfx54-ground-snowed');
  // hoar frost: the bare steel pales
  await setAll(page, { wet: 0, snow: 0, rime: 1 });
  await page.waitForTimeout(900);
  const rime = await colours(page);
  expect(sum(rime['gfx54-axe']!.metal)).toBeGreaterThan(sum(dry['gfx54-axe']!.metal));
  await shot(page, 'gfx54-ground-frost');
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&dropweather=0');
  expect(await off.page.evaluate(() => typeof (window as unknown as { __tfDropWeather?: unknown }).__tfDropWeather)).toBe('undefined');
  const base = await colours(off.page);
  await off.page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'storm'; });
  await off.page.waitForTimeout(3000);
  expect(await colours(off.page)).toEqual(base);
  await off.browser.close();
});
