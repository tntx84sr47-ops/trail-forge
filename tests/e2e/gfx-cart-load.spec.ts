import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-14 the cart shows its load, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A cart is built next to the hero
 * in the camp yard; goods go in through the real `cartLoad` / `cartUnload` commands. Checks: the load sits in the cart
 * bed (above the cart's y, on the cart), follows the cargo (wood → wood + stone + fibre → empty), follows the cart when a
 * hitched horse tows it, and ?load=0 draws nothing. Shots: empty, wood, mixed. SwiftShader renders it: not an iPhone
 * FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type CL = { pieces: number; where(): { x: number; y: number; z: number } | null };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const cx = p.x + 2.5, cz = p.z + 1.5;
    st.builds = st.builds.filter((b: { id: string }) => b.id !== 'cart');
    st.builds.push({ uid: 'e2e-cart', id: 'cart', mat: 'wood', x: cx, y: tf.heightAt(cx, cz), z: cz, rot: 0.5, hp: 200 });
    // shots: the family's horses wait 14 m away (one walked into the frame)
    for (const a of st.animals ?? []) if (Math.hypot(a.x - cx, a.z - cz) < 14) { a.x = cx + 30; a.z = cz + 30; }
    for (const [i, h] of st.horses.entries()) { h.follow = 'stay'; h.mounted = false; h.x = cx - 14 - i * 3; h.z = cz + 8; h.y = tf.heightAt(h.x, h.z); }
    st.cart = { id: 'e2e-cart', x: cx, y: tf.heightAt(cx, cz), z: cz, yaw: 0, hitchedHorseId: null, cargo: {} };
  });
  return o;
}

/** Empties the cart, then loads `goods` through the real command (from the bag). Returns the cart's cargo. */
const load = (page: import('@playwright/test').Page, goods: [string, number][]) =>
  page.evaluate((goods) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    // the commands need the hero at the cart (it may have been towed away)
    const p = st.player.position;
    if (Math.hypot(p.x - st.cart.x, p.z - st.cart.z) > 3) { p.x = st.cart.x - 2; p.z = st.cart.z - 1; p.y = tf.heightAt(p.x, p.z) + 0.1; }
    for (const [id, q] of Object.entries(st.cart.cargo ?? {})) tf.command({ type: 'cartUnload', item: id, qty: q });
    for (const [id, qty] of goods) {
      const row = st.inventory.find((x: { id: string }) => x.id === id);
      if (row) row.qty = Math.max(row.qty, qty);
      else st.inventory.push({ id, qty });
      tf.command({ type: 'cartLoad', item: id, qty });
    }
    return { ...(st.cart.cargo ?? {}) };
  }, goods);

const info = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const L = (window as unknown as { __tfCartLoad: CL }).__tfCartLoad;
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const b = st.builds.find((x: { uid: string }) => x.uid === 'e2e-cart');
    const w = L.where();
    return { pieces: L.pieces, w, bx: b.x, by: b.y, bz: b.z, dy: w ? w.y - b.y : 0, dxz: w ? Math.hypot(w.x - b.x, w.z - b.z) : 0 };
  });

/** Three-quarter view over the cart from the hero's side. */
const look = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const b = tf.state.builds.find((x: { uid: string }) => x.uid === 'e2e-cart');
    tf.camAt([b.x - 1.9, b.y + 3.6, b.z - 1.8], [b.x, b.y + 0.55, b.z]);
  });

const shot = async (page: import('@playwright/test').Page, tag: string) => {
  await look(page);
  await cleanUi(page);
  await page.waitForTimeout(600);
  await cleanUi(page);
  await page.screenshot({ path: `docs/shots/gfx14-cart-${tag}-956x440.png` });
};

test('GFX-14: the cart shows its load; follows the cargo and the towed cart; ?load=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const out: Record<string, Awaited<ReturnType<typeof info>>> = {};
  await page.waitForTimeout(600);
  out.empty = await info(page);
  await shot(page, 'empty');

  const wood = await load(page, [['wood', 80]]);
  await page.waitForTimeout(400);
  out.wood = await info(page);
  await shot(page, 'wood');

  const mixed = await load(page, [['stone', 30], ['wood', 30], ['fiber', 20]]);
  await page.waitForTimeout(400);
  out.mixed = await info(page);
  await shot(page, 'mixed');

  // Hitch a tamed horse and lead it 6 m: the cart (and its load) follow.
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed) ?? st.horses[0];
    h.tamed = true; h.summoned = true; h.yaw = 0; h.mounted = false; h.follow = 'stay';
    h.x = st.cart.x + 2.6; h.z = st.cart.z; h.y = tf.heightAt(h.x, h.z); h.yaw = Math.PI / 2;
    tf.command({ type: 'hitchCart' });
  });
  const before = await info(page);
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const h = tf.state.horses.find((x: { id: string }) => x.id === tf.state.cart.hitchedHorseId);
      if (!h) return;
      h.x += 0.5; h.y = tf.heightAt(h.x, h.z);
    });
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(400);
  out.towed = await info(page);
  const hitched = await page.evaluate(() => !!(window as unknown as { __tf: TF }).__tf.state.cart.hitchedHorseId);

  await load(page, []);
  await page.waitForTimeout(400);
  out.unloaded = await info(page);
  console.log(JSON.stringify({ wood, mixed, out, before, hitched }));
  await browser.close();

  expect(out.empty!.pieces).toBe(0);
  expect(out.empty!.w).toBeNull();
  expect(wood.wood).toBe(80);
  expect(out.wood!.pieces).toBe(10);
  expect(Object.keys(mixed).sort()).toEqual(['fiber', 'stone', 'wood']);
  expect(out.mixed!.pieces).toBeGreaterThan(out.wood!.pieces - 5);
  for (const k of ['wood', 'mixed'] as const) {
    const r = out[k]!;
    expect(r.w).not.toBeNull();
    expect(r.dy).toBeGreaterThan(0.5); // in the bed, over the ground the cart stands on
    expect(r.dy).toBeLessThan(1.3);
    expect(r.dxz).toBeLessThan(0.6); // on the cart, not beside it
  }
  expect(hitched).toBe(true);
  expect(Math.hypot(out.towed!.bx - before.bx, out.towed!.bz - before.bz)).toBeGreaterThan(2); // the cart moved…
  expect(out.towed!.dxz).toBeLessThan(0.6); // …and the load with it
  expect(out.unloaded!.pieces).toBe(0);
  expect(errors).toEqual([]);

  const off = await setup('?gpu=1&load=0');
  await load(off.page, [['wood', 80]]);
  await off.page.waitForTimeout(500);
  const none = await off.page.evaluate(() => (window as unknown as { __tfCartLoad?: unknown }).__tfCartLoad === undefined);
  await off.browser.close();
  expect(none).toBe(true);
});
