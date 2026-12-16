import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-26 the exchange hub shows what is for sale, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first
 * village (always an exchange hub) a trestle table stands off a corner of its market building (a young village: its
 * hall / warehouse / hearth). Real resting sell orders (orderPlace, far above the book so they rest) put their goods
 * on it; a real orderCancel takes them off. ?hubstall=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Stack = { id: string; qty: number };
type HS = { stalls: { v: string; x: number; z: number; tx: number; tz: number; goods: Stack[] }[]; counts(): Record<string, number>; forced: boolean | null };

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
    for (const [id, n] of [['wood', 40], ['stone', 20], ['plank', 12]] as const) {
      const r = st.inventory.find((x: { id: string; uid?: string; g?: number; dur?: number }) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (r) r.qty += n;
      else st.inventory.push({ id, qty: n });
    }
    (window as unknown as { __tfHubStall: HS }).__tfHubStall.forced = true; // SwiftShader at a village is over the decor budget (as GFX-7/25)
    return v.id as string;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, hub };
}
const stall = (page: Page, hub: string) => page.evaluate((hub) => {
  const hs = (window as unknown as { __tfHubStall: HS }).__tfHubStall;
  const s = hs.stalls.find((x) => x.v === hub) ?? null;
  return { s, counts: hs.counts() };
}, hub);
const qty = (goods: Stack[] | undefined, id: string) => goods?.find((g) => g.id === id)?.qty ?? 0;

test('GFX-26: resting sells lie on the hub table, a cancel takes them off; ?hubstall=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, hub } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });

  const before = await stall(page, hub);
  expect(before.s).not.toBeNull(); // the table stands even before anything is offered
  expect(before.counts.table).toBeGreaterThan(0);

  const placed = await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    for (const [item, q, tx] of [['wood', 30, 'gfx26-w'], ['stone', 14, 'gfx26-s'], ['plank', 10, 'gfx26-p']] as const) {
      tf.command({ type: 'orderPlace', villageId: hub, side: 'sell', item, qty: q, price: 9000, txId: tx });
    }
    return (tf.state.market?.book?.orders ?? []).filter((o: { pid: string; side: string }) => o.pid === tf.state.activeId && o.side === 'sell').length;
  }, hub);
  expect(placed).toBe(3);
  await page.waitForFunction(({ hub, w }) => {
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === hub);
    return (s?.goods.find((g) => g.id === 'wood')?.qty ?? 0) >= w;
  }, { hub, w: qty(before.s!.goods, 'wood') + 30 }, { timeout: 10_000 });
  const full = await stall(page, hub);
  const book = await page.evaluate((hub) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const sum = (id: string) => st.market.book.orders.filter((o: { v: string; side: string; item: string }) => o.v === hub && o.side === 'sell' && o.item === id).reduce((a: number, o: { qty: number }) => a + o.qty, 0);
    return { wood: sum('wood'), stone: sum('stone'), plank: sum('plank') };
  }, hub);
  expect(qty(full.s!.goods, 'wood')).toBe(book.wood); // the table is the real book
  expect(qty(full.s!.goods, 'stone')).toBe(book.stone);
  expect(qty(full.s!.goods, 'plank')).toBe(book.plank);
  expect(full.counts.log).toBeGreaterThan(0);
  expect(full.counts.stone).toBeGreaterThan(0);
  expect(full.counts.block).toBeGreaterThan(0);

  // Shot: from outside the corner, looking at the table with the building behind it.
  await page.evaluate((hub) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === hub)!;
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const ex = s.tx + (dx / d) * 3.2, ez = s.tz + (dz / d) * 3.2;
    if (st.companion) { st.companion.x = s.tx + 30; st.companion.z = s.tz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = s.tx + 31; j.z = s.tz + 29; }
    const p = st.player.position; p.x = s.tx + (dz / d) * 6; p.z = s.tz - (dx / d) * 6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.3, ez], [s.tx, tf.heightAt(s.tx, s.tz) + 0.7, s.tz]);
  }, hub);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx26-hub-stall.png' });

  // A real cancel takes the wood off the table (the goods go back to the hub box).
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const o = tf.state.market.book.orders.find((x: { pid: string; item: string; side: string }) => x.pid === tf.state.activeId && x.item === 'wood' && x.side === 'sell');
    tf.command({ type: 'orderCancel', id: o.id, txId: 'gfx26-c' });
  });
  await page.waitForFunction(({ hub, w }) => {
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === hub);
    return (s?.goods.find((g) => g.id === 'wood')?.qty ?? 0) === w;
  }, { hub, w: book.wood - 30 }, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&hubstall=0');
  await off.page.waitForTimeout(800);
  const c = await off.page.evaluate(() => (window as unknown as { __tfHubStall: HS }).__tfHubStall.counts());
  expect(Object.values(c).every((n) => n === 0)).toBe(true);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
