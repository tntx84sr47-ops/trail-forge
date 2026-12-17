import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-33 work orders on the village notice board, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village,
 * real woPost orders (pay escrowed) put a roofed notice board by the hall / hearth with a sheet per order, a wax seal in the
 * poster's colour and a sample on the ledge. Part of one order is marked delivered in the state (woDeliver needs a second
 * member: the poster cannot fill their own order) → its strip fills. A real woCancel takes its sheet down.
 * ?orderboard=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Sheet = { id: string; item: string; share: number; color: number };
type OB = { spots: { v: string; x: number; z: number; bx: number; bz: number; a: number; sheets: Sheet[] }[]; count(): number; forced: boolean | null };
const GOODS = ['wood', 'plank', 'stone', 'rope'];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const v = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const v = st.villages[0];
    const p = st.player.position;
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.coins = Math.max(st.coins, 100000);
    for (const k of ['__tfOrderBoard', '__tfHubStall', '__tfFreightWait']) { const o = (window as unknown as Record<string, { forced: boolean | null } | undefined>)[k]; if (o) o.forced = true; } // over the decor budget on SwiftShader
    return v.id as string;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, v };
}
const board = (page: Page, v: string) => page.evaluate((v) => {
  const ob = (window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard;
  return { s: ob.spots.find((x) => x.v === v) ?? null, n: ob.count() };
}, v);

test('GFX-33: open work orders hang as sheets on a village notice board; deliveries fill the strip; cancel → down; ?orderboard=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, v } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await board(page, v)).s).toBeNull();

  const ids = await page.evaluate(({ v, goods }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    goods.forEach((item, i) => tf.command({ type: 'woPost', villageId: v, item, qty: 10 + i * 5, pay: 4, txId: `gfx33-${item}` }));
    return (st.market.wo?.orders ?? []).filter((o: { by: string; v: string }) => o.by === st.activeId && o.v === v).map((o: { id: string }) => o.id) as string[];
  }, { v, goods: GOODS });
  console.log('GFX-33 orders', JSON.stringify(ids));
  expect(ids.length).toBe(GOODS.length);
  await page.waitForFunction(({ v, n }) => ((window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard.spots.find((x) => x.v === v)?.sheets.length ?? 0) >= n, { v, n: GOODS.length }, { timeout: 10_000 });
  const b = (await board(page, v)).s!;
  expect(b.sheets.map((x) => x.item)).toEqual(GOODS);
  expect(b.sheets.every((x) => x.share === 0)).toBe(true);

  // A delivery of 6 of the 10 wood (state: the poster cannot deliver to their own order) → the strip shows 60 %.
  await page.evaluate(({ id }) => { const o = (window as unknown as { __tf: TF }).__tf.state.market.wo.orders.find((x: { id: string }) => x.id === id); o.filled = 6; }, { id: ids[0] });
  await page.waitForFunction(({ v, id }) => (window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard.spots.find((x) => x.v === v)?.sheets.find((s) => s.id === id)?.share === 0.6, { v, id: ids[0] }, { timeout: 10_000 });

  // Shot: the board face on, from a few metres out.
  await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard.spots.find((x) => x.v === v)!;
    const ox = Math.cos(s.a), oz = -Math.sin(s.a);
    const ex = s.bx + ox * 3.1, ez = s.bz + oz * 3.1;
    if (st.companion) { st.companion.x = s.bx + 30; st.companion.z = s.bz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = s.bx + 31; j.z = s.bz + 29; }
    const p = st.player.position; p.x = s.bx + ox * 12 + 6; p.z = s.bz + oz * 12 + 6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.55, ez], [s.bx, tf.heightAt(s.bx, s.bz) + 1.2, s.bz]);
  }, v);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx33-order-board.png' });

  // Cancelled at the village: the sheet comes down.
  await page.evaluate(({ v, id }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const vv = tf.state.villages.find((x: { id: string }) => x.id === v);
    tf.state.player.position.x = vv.center.x; tf.state.player.position.z = vv.center.z;
    tf.command({ type: 'woCancel', id, txId: 'gfx33-cancel' });
  }, { v, id: ids[1] });
  await page.waitForFunction(({ v, id }) => !(window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard.spots.find((x) => x.v === v)?.sheets.some((s) => s.id === id), { v, id: ids[1] }, { timeout: 10_000 });
  expect((await board(page, v)).n).toBe(GOODS.length - 1);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&orderboard=0');
  await off.page.evaluate((v) => (window as unknown as { __tf: TF }).__tf.command({ type: 'woPost', villageId: v, item: 'wood', qty: 10, pay: 4, txId: 'gfx33-off' }), off.v);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfOrderBoard: OB }).__tfOrderBoard.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
