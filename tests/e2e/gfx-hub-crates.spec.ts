import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-28 your goods wait at the hub, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village (always an
 * exchange hub): a real market buy (orderPlace ioc) fills against the villages' / caravan's sells and the goods land in
 * the member's hub box; a real lotList + lotCancel puts a tool in the hub gear box. A crate with the member's colour tag
 * stands by the table with those goods on it (the gear wrapped in canvas); real orderClaim + lotClaim take it away.
 * ?hubcrates=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Stack = { id: string; qty: number };
type HC = { waiting: Record<string, { pid: string; goods: Stack[]; color: number }[]>; count(): number; forced: boolean | null };
type HS = { stalls: { v: string; x: number; z: number; tx: number; tz: number; a: number }[]; forced: boolean | null };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const hub = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const v = st.villages[0];
    const p = st.player.position;
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.coins = Math.max(st.coins, 100000);
    st.inventory.push({ id: 'axe', qty: 1, uid: 'gfx28-axe', g: 2 });
    for (const k of ['__tfHubCrates', '__tfHubStall']) (window as unknown as Record<string, { forced: boolean | null }>)[k].forced = true; // over the decor budget on SwiftShader
    return v.id as string;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, hub };
}
const mine = (page: Page, hub: string) => page.evaluate((hub) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const hc = (window as unknown as { __tfHubCrates: HC }).__tfHubCrates;
  return { w: hc.waiting[hub]?.find((x) => x.pid === tf.state.activeId) ?? null, n: hc.count() };
}, hub);

test('GFX-28: bought goods and returned gear wait in a tagged crate at the hub until claimed; ?hubcrates=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, hub } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await mine(page, hub)).w).toBeNull();

  const got = await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    // Wake the book (villages and the caravan put up their quotes), then buy at market.
    tf.command({ type: 'orderPlace', villageId: hub, side: 'buy', item: 'wood', qty: 1, price: 1, txId: 'gfx28-wake' });
    for (const item of ['stone', 'wood', 'brick', 'charcoal']) tf.command({ type: 'orderPlace', villageId: hub, side: 'buy', item, qty: 6, price: 9000, ioc: true, txId: `gfx28-buy-${item}` });
    tf.command({ type: 'lotList', villageId: hub, uid: 'gfx28-axe', price: 300, txId: 'gfx28-list' });
    const lot = st.market.book.lots.find((l: { row: { uid: string } }) => l.row.uid === 'gfx28-axe');
    tf.command({ type: 'lotCancel', id: lot.id, txId: 'gfx28-cancel' });
    return { box: st.market.book.box?.[st.activeId]?.[hub] ?? {}, gear: (st.market.book.lotBox?.[st.activeId]?.[hub] ?? []).length };
  }, hub);
  console.log('GFX-28 waiting', JSON.stringify(got));
  expect(got.gear).toBe(1);
  await page.waitForFunction((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    return !!(window as unknown as { __tfHubCrates: HC }).__tfHubCrates.waiting[hub]?.some((x) => x.pid === tf.state.activeId);
  }, hub, { timeout: 10_000 });
  const w = (await mine(page, hub)).w!;
  expect(w.goods.find((g) => g.id === 'canvas')?.qty).toBe(1); // the axe waits wrapped in canvas
  for (const [id, q] of Object.entries(got.box)) if ((q as number) > 0) expect(w.goods.find((g) => g.id === id)?.qty).toBe(q); // = the real box
  expect((await mine(page, hub)).n).toBeGreaterThan(0);

  // Shot: the crate past the table's end, from outside the corner.
  await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === hub)!;
    const ry = s.a + Math.PI / 2, lx = -(1.7 / 2 + 0.55);
    const cx = s.tx + lx * Math.cos(ry), cz = s.tz - lx * Math.sin(ry);
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const ex = cx + (dx / d) * 2.2 + (cx - s.tx) * 0.6, ez = cz + (dz / d) * 2.2 + (cz - s.tz) * 0.6;
    if (st.companion) { st.companion.x = cx + 30; st.companion.z = cz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = cx + 31; j.z = cz + 29; }
    const p = st.player.position; p.x = cx + (dx / d) * 9 + 5; p.z = cz + (dz / d) * 9 + 5;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.6, ez], [cx, tf.heightAt(cx, cz) + 0.45, cz]);
  }, hub);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx28-hub-crate.png' });

  // Claimed at the hub: the crate goes (the goods are in the bag now).
  await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const v = st.villages.find((x: { id: string }) => x.id === hub);
    st.player.position.x = v.center.x; st.player.position.z = v.center.z;
    tf.command({ type: 'orderClaim', villageId: hub, txId: 'gfx28-claim' });
    tf.command({ type: 'lotClaim', villageId: hub, txId: 'gfx28-lotclaim' });
  }, hub);
  await page.waitForFunction((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    return !(window as unknown as { __tfHubCrates: HC }).__tfHubCrates.waiting[hub]?.some((x) => x.pid === tf.state.activeId);
  }, hub, { timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { uid?: string }) => r.uid === 'gfx28-axe'))).toBe(true);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&hubcrates=0');
  await off.page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'lotList', villageId: hub, uid: 'gfx28-axe', price: 300, txId: 'gfx28-off-list' });
    const lot = tf.state.market.book.lots.find((l: { row: { uid: string } }) => l.row.uid === 'gfx28-axe');
    tf.command({ type: 'lotCancel', id: lot.id, txId: 'gfx28-off-cancel' });
  }, off.hub);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfHubCrates: HC }).__tfHubCrates.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
