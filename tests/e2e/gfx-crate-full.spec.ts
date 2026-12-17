import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-39 a full crate shows it, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A built crate beside the camp holds 11
 * kinds of goods (one slot free): nothing spills. A real containerPut of a 12th kind fills the last slot: goods lean
 * against the crate and lie spilled before it. A real containerTake of a whole stack frees a slot: the spill is gone.
 * ?cratefull=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type CF = { crates: string[]; count(): number; forced: boolean | null };
const UID = 'gfx39-crate';
const IDS = ['wood', 'plank', 'stone', 'brick', 'fiber', 'hay', 'cloth', 'ingot', 'rope', 'leather', 'hide'];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(({ uid, ids }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe)
    const slots = ids.map((id, i) => ({ id, qty: 30 - i * 2 }));
    st.builds.push({ uid, id: 'crate', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: 0, owner: st.activeId, access: 'family', store: { slots } });
    const p = st.player.position;
    p.x = x0 + 0.6; p.z = z0 - 1.2; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    st.inventory.push({ id: 'flour', qty: 6 });
    (window as unknown as { __tfCrateFull: CF }).__tfCrateFull.forced = true; // over the decor budget on SwiftShader
    const g = (window as unknown as { __tfGoods?: { forced: boolean | null } }).__tfGoods; if (g) g.forced = true;
    return { x0, z0 };
  }, { uid: UID, ids: IDS });
  await o.page.waitForTimeout(1000);
  return { ...o, ...at };
}
const fill = (page: Page) => page.evaluate((uid) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  tf.command({ type: 'containerPut', uid, item: 'flour', qty: 6, txId: 'gfx39-put' });
  return tf.state.builds.find((b: { uid: string }) => b.uid === uid).store.slots.length;
}, UID);
const drawn = (page: Page) => page.evaluate(() => {
  const c = (window as unknown as { __tfCrateFull: CF }).__tfCrateFull;
  return { crates: c.crates, n: c.count() };
});

test('GFX-39: the last slot filled → goods spill around the crate; a stack taken out → gone; ?cratefull=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await drawn(page)).n).toBe(0); // one slot free

  expect(await fill(page)).toBe(12);
  await page.waitForFunction(() => (window as unknown as { __tfCrateFull: CF }).__tfCrateFull.count() > 0, null, { timeout: 10_000 });
  const d = await drawn(page);
  console.log('GFX-39 spill', JSON.stringify(d));
  expect(d.crates).toEqual([UID]);
  expect(d.n).toBe(9);

  // Shot: the crate from its front (crate-local +z), the spill before it.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0 - 14; p.z = z0 - 14; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = st.companions?.jacqueline; if (j) { j.x = x0 - 18; j.z = z0 - 12; }
    const ex = x0 + 0.9, ez = z0 + 2.9;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.6, ez], [x0, tf.heightAt(x0, z0) + 0.35, z0 + 0.3]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx39-crate-full.png' });

  // A whole stack taken back with the real command (the player at the crate): a slot is free, the spill goes.
  await page.evaluate(({ uid, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position; p.x = x0 + 0.6; p.z = z0 - 1.2;
    tf.command({ type: 'containerTake', uid, item: 'hide', qty: 10, txId: 'gfx39-take' });
  }, { uid: UID, x0, z0 });
  await page.waitForFunction(() => (window as unknown as { __tfCrateFull: CF }).__tfCrateFull.count() === 0, null, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&cratefull=0');
  expect(await fill(off.page)).toBe(12);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfCrateFull: CF }).__tfCrateFull.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
