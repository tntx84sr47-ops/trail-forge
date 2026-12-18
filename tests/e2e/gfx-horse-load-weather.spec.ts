import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-63 the horse's load in the weather, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A tamed horse gets wood and
 * stone through the real `horseBagPut` command (GFX-12). Dry → real rain (state.weather 'rain' soaks the load in ~40 s of
 * its own clock; the model is then set directly for the full look) → snow on the upward faces of the bundle → ?gearweather=0
 * stays plain. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Where = { x: number; y: number; z: number; onHorse: boolean; verts: number; visible: boolean } | null;
type HL = { pieces: Record<string, number>; forced: false | null; where(id: string): Where; weather: Record<string, { key: string; snowed: number; wet: number; snow: number }>; model(id: string): Record<string, number> | null };

async function setup(query: string) {
  const o = await openPhone(query);
  const id = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = 243; p.z = -195; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed) ?? st.horses[0];
    h.tamed = true;
    h.summoned = true;
    h.mounted = false;
    h.follow = 'stay';
    h.x = p.x + 2.6; h.z = p.z + 0.4; h.y = tf.heightAt(h.x, h.z);
    h.bag = [];
    h.bagWeight = 0;
    return h.id as string;
  });
  return { ...o, id };
}

const stash = (page: import('@playwright/test').Page, goods: [string, number][]) =>
  page.evaluate((goods) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed);
    for (const r of [...(h.bag ?? [])]) tf.command({ type: 'horseBagTake', item: r.id, qty: r.qty });
    const res: unknown[] = [];
    for (const [id, qty] of goods) {
      const row = st.inventory.find((x: { id: string }) => x.id === id);
      if (row) row.qty = Math.max(row.qty, qty);
      else st.inventory.push({ id, qty });
      tf.command({ type: 'horseBagPut', item: id, qty });
      res.push((h.bag ?? []).find((x: { id: string }) => x.id === id)?.qty ?? 0);
    }
    return res;
  }, goods);

/** Rear-quarter close-up: "back" = from the horse towards its bundle (the croup), "side" = across it. */
const look = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((id) => {
    const tf = (window as unknown as { __tf: TF & { camAt(e: number[], a: number[]): void } }).__tf;
    const h = tf.state.horses.find((x: { id: string }) => x.id === id);
    const w = (window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.where(id);
    let bx = Math.sin(h.yaw ?? 0), bz = Math.cos(h.yaw ?? 0);
    if (w) {
      const d = Math.hypot(w.x - h.x, w.z - h.z) || 1;
      bx = (w.x - h.x) / d; bz = (w.z - h.z) / d;
    }
    tf.camAt([h.x + bx * 2.4 + bz * 1.9, h.y + 2.6, h.z + bz * 2.4 - bx * 1.9], [h.x + bx * 0.5, h.y + 1.6, h.z + bz * 0.5]);
  }, id);

const info = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((id) => {
    const L = (window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad;
    const h = (window as unknown as { __tf: TF }).__tf.state.horses.find((x: { id: string }) => x.id === id);
    const w = L.where(id);
    return { pieces: L.pieces[id] ?? 0, w, dy: w ? w.y - h.y : 0, dxz: w ? Math.hypot(w.x - h.x, w.z - h.z) : 0, bag: h.bag };
  }, id);


const wx = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((id) => (window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id] ?? null, id);
const sky = (page: import('@playwright/test').Page, w: string) =>
  page.evaluate((w) => { (window as unknown as { __tf: TF }).__tf.state.weather = w; }, w);
const setModel = (page: import('@playwright/test').Page, id: string, v: Record<string, number>) =>
  page.evaluate(([id, v]) => Object.assign((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.model(id)!, v), [id, v] as const);

test('GFX-63: the goods on the horse soak in rain, take snow on their tops; ?gearweather=0 plain', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors, id } = await setup('?gpu=1');
  expect(await stash(page, [['wood', 20], ['stone', 10]])).toEqual([20, 10]);
  await page.waitForFunction((id) => !!(window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id], id, { timeout: 30_000 });
  await cleanUi(page);
  await hideOneOffs(page);
  await page.addStyleTag({ content: '#hud{display:none!important}' });
  const dry = (await wx(page, id))!;
  expect(dry.key).toBe('00');
  await look(page, id);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/gfx63-horse-load-dry-956x440.png' });

  // real path: rain on the world, the load's own model soaks
  await sky(page, 'rain');
  await page.waitForFunction((id) => ((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id]?.wet ?? 0) > 0.05, id, { timeout: 120_000 });
  await setModel(page, id, { wet: 1, low: 1 });
  await page.waitForFunction((id) => (window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id]?.key.startsWith('4'), id, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/gfx63-horse-load-wet-956x440.png' });

  await sky(page, 'clear');
  await setModel(page, id, { wet: 0.2, low: 0.2, snow: 1 });
  await page.waitForFunction((id) => ((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id]?.snowed ?? 0) > 0, id, { timeout: 30_000 });
  const snowed = (await wx(page, id))!;
  expect(snowed.key).toMatch(/s\d/);
  // snow melts in clear air: lay it fresh and shoot on the next step (0.5 s)
  await setModel(page, id, { snow: 1 });
  await page.waitForTimeout(1200); // the next 0.5 s steps re-lay the vertex snow at the full step
  await page.waitForFunction((id) => ((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.weather[id]?.snow ?? 0) > 0.95, id, { timeout: 30_000 });
  await page.screenshot({ path: 'docs/shots/gfx63-horse-load-snow-956x440.png' });
  console.log('GFX63', JSON.stringify({ dry, snowed }));
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&gearweather=0');
  expect(await stash(off.page, [['wood', 40]])).toEqual([40]);
  await sky(off.page, 'rain');
  await off.page.waitForTimeout(2500);
  expect(await wx(off.page, off.id)).toBeNull();
  await off.browser.close();
});
