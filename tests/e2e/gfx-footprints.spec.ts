import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-52 «footprints in snow and mud» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero walks 8 m: on a dry
 * meadow no prints; on snow cover (the snowline pinned under the hero) left/right boot prints; on soaked ground dark mud
 * prints. ?footprints=0: no layer. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(e: number[] | null, t?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type FP = { placed: number; live: number; last: string; surface: string; snow: number; wet: number; qaWet(v: number): void; qaShow(v: boolean): void; qaPoints(s: string): { x: number; y: number; z: number }[] };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const h of st.horses ?? []) { h.x = p.x + 40; h.z = p.z + 40; }
  });
  await o.page.waitForTimeout(600);
  return o;
}
/** Walk the hero `m` metres toward the camp (the bare dirt path, no meadow grass over the prints) in small steps. */
const walk = (page: import('@playwright/test').Page, m: number) =>
  page.evaluate(async (m) => {
    const w = window as unknown as { __tf: TF; __tfFootprints?: FP };
    const st = w.__tf.state, p = st.player.position;
    const p0 = w.__tfFootprints?.placed ?? 0;
    const dx = st.camp.x - p.x, dz = st.camp.z - p.z, L = Math.hypot(dx, dz) || 1;
    for (let d = 0; d < m; d += 0.25) {
      p.x += (dx / L) * 0.25; p.z += (dz / L) * 0.25; p.y = w.__tf.heightAt(p.x, p.z) + 0.05; st.player.yaw = Math.atan2(dx, dz);
      await new Promise((r) => setTimeout(r, 70));
    }
    await new Promise((r) => setTimeout(r, 400));
    return { placed: (w.__tfFootprints?.placed ?? 0) - p0, fp: w.__tfFootprints ? JSON.parse(JSON.stringify(w.__tfFootprints)) : null };
  }, m);

/** Mean brightness (0..255) in 7x7 px squares round the given screen points of a PNG screenshot, decoded in the page. */
const lumAt = (page: import('@playwright/test').Page, png: Buffer, pts: { left: number; top: number }[]) =>
  page.evaluate(async ([b64, pts]) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const k = img.width / window.innerWidth;
    let s = 0, n = 0;
    for (const p of pts) {
      const d = g.getImageData(Math.round(p.left * k) - 3, Math.round(p.top * k) - 3, 7, 7).data;
      for (let i = 0; i < d.length; i += 4) { s += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!; n++; }
    }
    return n ? s / n : NaN;
  }, [png.toString('base64'), pts] as const);
/** The same view with the footprint layer on and off: how much darker the screen is right at the prints of `surface`. */
const darkening = async (page: import('@playwright/test').Page, name: string, surface: string) => {
  const pts = await page.evaluate((surface) => {
    const w = window as unknown as { __tf: { screenOf(x: number, y: number, z: number): { left: number; top: number; inFront: boolean } }; __tfFootprints: FP };
    return w.__tfFootprints.qaPoints(surface).map((p) => w.__tf.screenOf(p.x, p.y, p.z))
      .filter((s) => s.inFront && s.left > 10 && s.top > 10 && s.left < innerWidth - 10 && s.top < innerHeight - 70);
  }, surface);
  const on = await page.screenshot({ path: `docs/shots/${name}.png` });
  await page.evaluate(() => (window as unknown as { __tfFootprints: FP }).__tfFootprints.qaShow(false));
  await page.waitForTimeout(500);
  const off = await page.screenshot();
  await page.evaluate(() => (window as unknown as { __tfFootprints: FP }).__tfFootprints.qaShow(true));
  return { n: pts.length, d: (await lumAt(page, off, pts)) - (await lumAt(page, on, pts)) };
};

/** Back to the start spot (camp + 9, -9), the dirt path toward the camp ahead; returns it. */
const back = (page: import('@playwright/test').Page) =>
  page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state, p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.05;
    await new Promise((r) => setTimeout(r, 300));
    return { x: p.x, z: p.z, cx: st.camp.x, cz: st.camp.z };
  });
/** A camera 2.6 m up, just behind and beside the start, looking down the first 4 m of the trail. */
const lookAtTrail = (page: import('@playwright/test').Page, s: { x: number; z: number; cx: number; cz: number }) =>
  page.evaluate((s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const dx = s.cx - s.x, dz = s.cz - s.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const ax = s.x + ux * 3, az = s.z + uz * 3, ay = tf.heightAt(ax, az);
    tf.camAt([s.x - ux * 1.2 + uz * 1.6, ay + 2.6, s.z - uz * 1.2 - ux * 1.6], [ax, ay, az]);
  }, s);

test('GFX-52: boot prints on snow and in mud, none on a dry meadow', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await back(page);
  const dry = await walk(page, 6);
  expect(dry.placed).toBe(0);
  // snow cover under the hero
  await page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfSnow: { force(y: number): void } };
    const p = w.__tf.state.player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) - 25);
  });
  await page.waitForTimeout(800);
  const start = await back(page);
  const snow = await walk(page, 6);
  expect(snow.fp.surface).toBe('snow');
  expect(snow.placed).toBeGreaterThanOrEqual(7);
  expect(snow.fp.live).toBeGreaterThanOrEqual(7);
  // look down the trail from behind and above the start
  await lookAtTrail(page, start);
  await cleanUi(page);
  await page.waitForTimeout(900);
  const dSnow = await darkening(page, 'gfx52-footprints-snow', 'snow');
  expect(dSnow.n).toBeGreaterThanOrEqual(4);
  console.log('FP snow', JSON.stringify(dSnow));
  expect(dSnow.d).toBeGreaterThan(8); // right at the prints the snow is clearly darker (some lie in grass)
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.camAt(null));
  // back below the line, soaked ground: mud prints
  await page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfSnow: { force(y: number): void }; __tfFootprints: FP };
    const p = w.__tf.state.player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) + 300);
    w.__tf.state.weather = 'rain';
    w.__tfFootprints.qaWet(0.9);
  });
  await page.waitForTimeout(600);
  const s2 = await back(page);
  const mud = await walk(page, 6);
  expect(mud.fp.surface).toBe('mud');
  expect(mud.placed).toBeGreaterThanOrEqual(7);
  await lookAtTrail(page, s2);
  await page.waitForTimeout(900);
  // the rain stops for the shot (the ground stays soaked): no moving streaks in the before/after compare
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'clear'; });
  await page.waitForTimeout(1500);
  const dMud = await darkening(page, 'gfx52-footprints-mud', 'mud');
  console.log('FP darkening', JSON.stringify({ dSnow, dMud }));
  expect(dMud.n).toBeGreaterThanOrEqual(4);
  expect(dMud.d).toBeGreaterThan(5);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&footprints=0');
  expect(await off.page.evaluate(() => !!(window as unknown as { __tfFootprints?: unknown }).__tfFootprints)).toBe(false);
  await off.browser.close();
});
