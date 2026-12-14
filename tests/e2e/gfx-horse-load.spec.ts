import { test, expect } from '@playwright/test';
import { cleanUi, openPhone } from './helpers/look';

/**
 * GFX-12 the horse carries its load, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A tamed horse next to the hero
 * gets goods through the real `horseBagPut` command; the bundle must hang on the horse rig, sit on the croup above the
 * horse's back, follow the stash (wood → wood + stone → empty), and be gone with ?load=0. Shots: close-up off/on, wood +
 * stone, mounted from the play camera. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Where = { x: number; y: number; z: number; onHorse: boolean; verts: number; visible: boolean } | null;
type HL = { pieces: Record<string, number>; forced: false | null; where(id: string): Where };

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

test('GFX-12: the horse carries its saddlebag load on the croup; follows the stash; ?load=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, id } = await setup('?gpu=1');
  const out: Record<string, Awaited<ReturnType<typeof info>>> = {};

  const put = await stash(page, [['wood', 40]]);
  expect(put[0]).toBe(40);
  await page.waitForTimeout(1200);
  await cleanUi(page);
  await look(page, id);
  await page.evaluate(() => ((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.forced = false));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx12-horse-off-956x440.png' });
  await page.evaluate(() => ((window as unknown as { __tfHorseLoad: HL }).__tfHorseLoad.forced = null));
  await page.waitForTimeout(500);
  await cleanUi(page);
  out.wood = await info(page, id);
  await page.screenshot({ path: 'docs/shots/gfx12-horse-wood-956x440.png' });

  await stash(page, [['wood', 20], ['stone', 10]]);
  await page.waitForTimeout(800);
  await cleanUi(page);
  await look(page, id);
  await page.waitForTimeout(400);
  await cleanUi(page);
  out.mixed = await info(page, id);
  await page.screenshot({ path: 'docs/shots/gfx12-horse-mixed-956x440.png' });

  // Mounted, seen from the normal play camera: the bundle must not hide the rider.
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF & { camAt(e: null): void } }).__tf;
    tf.camAt(null);
    tf.command({ type: 'mount' });
  });
  await page.waitForTimeout(1800);
  await cleanUi(page);
  out.mounted = await info(page, id);
  const mounted = await page.evaluate((id) => !!(window as unknown as { __tf: TF }).__tf.state.horses.find((x: { id: string }) => x.id === id)?.mounted, id);
  await page.screenshot({ path: 'docs/shots/gfx12-horse-mounted-956x440.png' });

  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'dismount' }));
  await stash(page, []);
  await page.waitForTimeout(600);
  out.empty = await info(page, id);
  console.log(JSON.stringify({ ...out, mounted }));
  await browser.close();

  for (const k of ['wood', 'mixed'] as const) {
    const r = out[k]!;
    expect(r.pieces).toBeGreaterThanOrEqual(3);
    expect(r.w?.onHorse).toBe(true);
    expect(r.w?.visible).toBe(true);
    expect(r.w!.verts).toBeGreaterThan(0);
    // On the croup: above the horse's back (≈1.6 m × coat size) and behind the saddle, not on the ground beside it.
    expect(r.dy).toBeGreaterThan(1.3);
    expect(r.dy).toBeLessThan(2.6);
    expect(r.dxz).toBeGreaterThan(0.3);
    expect(r.dxz).toBeLessThan(1.4);
  }
  expect(out.mixed!.pieces).toBeLessThanOrEqual(6);
  expect(mounted).toBe(true);
  expect(out.mounted!.w?.visible).toBe(true);
  expect(out.empty!.pieces).toBe(0);
  expect(out.empty!.w?.visible).toBe(false);
  expect(errors).toEqual([]);

  const off = await setup('?gpu=1&load=0');
  await stash(off.page, [['wood', 40]]);
  await off.page.waitForTimeout(800);
  const none = await off.page.evaluate(() => (window as unknown as { __tfHorseLoad?: unknown }).__tfHorseLoad === undefined);
  await off.browser.close();
  expect(none).toBe(true);
});
