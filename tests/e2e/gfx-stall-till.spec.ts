import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-41 the stall's till shows its takings, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A built crate with goods
 * beside the camp is opened as a stall with the real shopOpen: a cash box stands before it, lid shut (empty till).
 * Takings arrive (`shop.till` set in the state: a villager purchase needs a village walk-in, a member purchase a second
 * member): the lid is thrown open over a coin heap. The owner empties the till with the real shopTill: the lid shuts.
 * ?till=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type ST = { tills: Record<string, number>; counts(): { boxes: number; coins: number }; forced: boolean | null };
const UID = 'gfx41-stall';

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate((uid) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe)
    st.builds.push({ uid, id: 'crate', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', store: { slots: [{ id: 'bread', qty: 8 }, { id: 'cloth', qty: 5 }] } }); // front faces −z (a rock lies on the +z side)
    const p = st.player.position; p.x = x0 + 0.5; p.z = z0 + 1.1; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 + 22; q.z = z0 - 22; }
    (window as unknown as { __tfStallTill: ST }).__tfStallTill.forced = true; // over the decor budget on SwiftShader
    const g = (window as unknown as { __tfGoods?: { forced: boolean | null } }).__tfGoods; if (g) g.forced = true;
    const a = (window as unknown as { __tfShopAwning?: { forced: boolean | null } }).__tfShopAwning; if (a) a.forced = true;
    tf.command({ type: 'shopOpen', uid, name: 'Anna', txId: 'gfx41-open' });
    return { x0, z0, open: !!st.builds.find((b: { uid: string }) => b.uid === uid).shop };
  }, UID);
  await o.page.waitForTimeout(1000);
  return { ...o, ...at };
}
const drawn = (page: Page) => page.evaluate(() => {
  const t = (window as unknown as { __tfStallTill: ST }).__tfStallTill;
  return { tills: t.tills, n: t.counts() };
});

test('GFX-41: an open stall has a cash box, shut when empty, open with coins by the till; shopTill → shut; ?till=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0, open } = await setup('?gpu=1');
  expect(open).toBe(true);
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await page.waitForFunction((u) => (window as unknown as { __tfStallTill: ST }).__tfStallTill.tills[u] === 0, UID, { timeout: 10_000 });
  expect((await drawn(page)).n).toEqual({ boxes: 1, coins: 0 });

  await page.evaluate((uid) => { (window as unknown as { __tf: TF }).__tf.state.builds.find((b: { uid: string }) => b.uid === uid).shop.till = 60; }, UID);
  await page.waitForFunction((u) => ((window as unknown as { __tfStallTill: ST }).__tfStallTill.tills[u] ?? 0) > 0, UID, { timeout: 10_000 });
  const d = await drawn(page);
  console.log('GFX-41 till', JSON.stringify(d));
  expect(d.n.boxes).toBe(1);
  expect(d.n.coins).toBeGreaterThanOrEqual(6);

  // Shot: the stall front (world −z here) with the open cash box, close, the hero waiting behind the camera.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position; p.x = x0 - 7; p.z = z0 - 7; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const bx = x0 - 0.3, bz = z0 - 0.7; // the box: crate-local (0.3, 0.7) turned by π
    const ex = bx - 0.25, ez = bz - 1.25;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.05, ez], [bx + 0.25, tf.heightAt(bx, bz) + 0.5, bz + 0.3]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx41-stall-till.png' });

  // The owner empties the till with the real command (at the stall): the lid shuts, no coins.
  const res = await page.evaluate(({ uid, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0 + 0.5; p.z = z0 + 1.1;
    const c0 = st.coins;
    tf.command({ type: 'shopTill', uid, txId: 'gfx41-till' });
    return st.coins - c0;
  }, { uid: UID, x0, z0 });
  expect(res).toBe(60);
  await page.waitForFunction((u) => (window as unknown as { __tfStallTill: ST }).__tfStallTill.tills[u] === 0, UID, { timeout: 10_000 });
  expect((await drawn(page)).n).toEqual({ boxes: 1, coins: 0 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&till=0');
  await off.page.waitForTimeout(800);
  expect(await off.page.evaluate(() => (window as unknown as { __tfStallTill: ST }).__tfStallTill.counts().boxes)).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
