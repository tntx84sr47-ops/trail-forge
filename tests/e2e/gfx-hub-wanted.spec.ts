import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-30 what the hub buys, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village (always an exchange
 * hub): real resting buy orders (orderPlace at a low limit, so they rest) put empty wicker baskets with a sample of each
 * wanted good in front of the GFX-26 table, the quantities matching the book; a real orderCancel takes the bid back.
 * ?hubwanted=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Stack = { id: string; qty: number };
type HW = { wanted: Record<string, Stack[]>; count(): number; forced: boolean | null };
type HS = { stalls: { v: string; x: number; z: number; tx: number; tz: number; a: number }[]; forced: boolean | null };
const GOODS = ['plank', 'stone', 'wood'];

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
    for (const k of ['__tfHubWanted', '__tfHubStall']) (window as unknown as Record<string, { forced: boolean | null }>)[k].forced = true; // over the decor budget on SwiftShader
    return v.id as string;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, hub };
}
const wantedNow = (page: Page, hub: string) => page.evaluate((hub) => {
  const hw = (window as unknown as { __tfHubWanted: HW }).__tfHubWanted;
  return { w: hw.wanted[hub] ?? [], n: hw.count() };
}, hub);
/** What the real book wants at the hub, by item (all accounts). */
const bookWants = (page: Page, hub: string) => page.evaluate((hub) => {
  const st = (window as unknown as { __tf: TF }).__tf.state;
  const m: Record<string, number> = {};
  for (const o of st.market.book.orders ?? []) if (o.side === 'buy' && o.v === hub && o.qty > 0) m[o.item] = (m[o.item] ?? 0) + o.qty;
  return m;
}, hub);

test('GFX-30: resting buy orders show as baskets with a sample in front of the hub table; cancel takes them back; ?hubwanted=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, hub } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });

  const ids = await page.evaluate(({ hub, goods }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    // Big bids at a low limit: they rest on the book (nobody sells that cheap) and lead the "most wanted" order.
    goods.forEach((item, i) => tf.command({ type: 'orderPlace', villageId: hub, side: 'buy', item, qty: 300 + 100 * i, price: 1, txId: `gfx30-buy-${item}` }));
    return st.market.book.orders.filter((o: { pid: string; side: string; v: string }) => o.pid === st.activeId && o.side === 'buy' && o.v === hub).map((o: { id: string; item: string }) => ({ id: o.id, item: o.item }));
  }, { hub, goods: GOODS });
  console.log('GFX-30 my bids', JSON.stringify(ids));
  expect(ids.length).toBe(GOODS.length);
  await page.waitForFunction(({ hub, goods }) => {
    const w = (window as unknown as { __tfHubWanted: HW }).__tfHubWanted.wanted[hub] ?? [];
    return goods.every((g) => w.some((x) => x.id === g));
  }, { hub, goods: GOODS }, { timeout: 10_000 });
  const book = await bookWants(page, hub);
  const now = await wantedNow(page, hub);
  console.log('GFX-30 wanted', JSON.stringify(now.w));
  for (const s of now.w) expect(s.qty).toBe(book[s.id]); // = the real book
  for (let i = 1; i < now.w.length; i++) expect(now.w[i].qty).toBeLessThanOrEqual(now.w[i - 1].qty); // most wanted first
  expect(now.n).toBe(now.w.length);

  // Shot: the baskets in front of the table, from outside the corner, low.
  await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === hub)!;
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const bx = s.tx + (dx / d) * 0.78, bz = s.tz + (dz / d) * 0.78;
    const ex = bx + (dx / d) * 2.4 + (dz / d) * 0.8, ez = bz + (dz / d) * 2.4 - (dx / d) * 0.8;
    if (st.companion) { st.companion.x = bx + 30; st.companion.z = bz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = bx + 31; j.z = bz + 29; }
    const p = st.player.position; p.x = bx + (dx / d) * 9 + 5; p.z = bz + (dz / d) * 9 + 5;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.35, ez], [bx, tf.heightAt(bx, bz) + 0.3, bz]);
  }, hub);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx30-hub-wanted.png' });

  // Cancel the plank bid: its basket goes unless someone else still bids for planks (then the quantity drops back).
  await page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.command({ type: 'orderCancel', id, txId: 'gfx30-cancel' }), ids.find((x) => x.item === 'plank')!.id);
  await page.waitForTimeout(800);
  const after = await bookWants(page, hub);
  const w2 = (await wantedNow(page, hub)).w;
  const plank = w2.find((x) => x.id === 'plank');
  if (after.plank) expect(plank?.qty ?? after.plank).toBe(after.plank);
  else expect(plank).toBeUndefined();
  expect((book.plank ?? 0) - (after.plank ?? 0)).toBe(300);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&hubwanted=0');
  await off.page.evaluate((hub) => (window as unknown as { __tf: TF }).__tf.command({ type: 'orderPlace', villageId: hub, side: 'buy', item: 'wood', qty: 300, price: 1, txId: 'gfx30-off' }), off.hub);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfHubWanted: HW }).__tfHubWanted.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
