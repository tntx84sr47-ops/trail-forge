import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-34 the market price slate, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village (a young village:
 * no market building yet, so the slate stands by its warehouse), an A-frame
 * chalk slate with a row per trade good. The village is set short of wood and flooded with stone (state) → wood is a red
 * arrow up, stone a green arrow down; a real villageTrade buying 40 stone brings it back to usual → a dash. ?slate=0: none.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Row = { key: string; item: string; dir: number; trend: number };
type PS = { spots: { v: string; x: number; z: number; sx: number; sz: number; a: number; rows: Row[] }[]; count(): number; forced: boolean | null };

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
    for (const k of ['__tfPriceSlate', '__tfHubStall', '__tfFreightWait', '__tfOrderBoard']) { const o = (window as unknown as Record<string, { forced: boolean | null } | undefined>)[k]; if (o) o.forced = true; } // over the decor budget on SwiftShader
    return v.id as string;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, v };
}
const rows = (page: Page, v: string) => page.evaluate((v) => (window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.spots.find((x) => x.v === v)?.rows ?? null, v);

test('GFX-34: the market slate chalks dear goods up (red) and cheap goods down (green) from real trades; ?slate=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, v } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await page.waitForFunction((v) => !!(window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.spots.find((x) => x.v === v), v, { timeout: 10_000 });
  const before = (await rows(page, v))!;
  expect(before.length).toBe(7);

  // A village by a quarry: short of wood, flooded with stone (set in the state: a young village's treasury cannot buy a
  // big load from the player, so a real sale cannot make the glut).
  await page.evaluate((v) => {
    const vv = (window as unknown as { __tf: TF }).__tf.state.villages.find((x: { id: string }) => x.id === v);
    vv.stock.wood = 6;
    vv.stock.stone = 80;
  }, v);
  await page.waitForFunction((v) => {
    const r = (window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.spots.find((x) => x.v === v)?.rows ?? [];
    return r.find((x) => x.key === 'wood')?.dir === 1 && r.find((x) => x.key === 'stone')?.dir === -1;
  }, v, { timeout: 10_000 });
  const after = (await rows(page, v))!;
  console.log('GFX-34 rows', JSON.stringify(after.map((r) => [r.key, r.dir, r.trend])));

  // Shot: the slate face on.
  await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.spots.find((x) => x.v === v)!;
    const ox = Math.cos(s.a), oz = -Math.sin(s.a);
    const ex = s.sx + ox * 2.1 + oz * 0.3, ez = s.sz + oz * 2.1 - ox * 0.3;
    if (st.companion) { st.companion.x = s.sx + 30; st.companion.z = s.sz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = s.sx + 31; j.z = s.sz + 29; }
    const p = st.player.position; p.x = s.sx + ox * 12 + 6; p.z = s.sz + oz * 12 + 6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.2, ez], [s.sx, tf.heightAt(s.sx, s.sz) + 0.65, s.sz]);
  }, v);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx34-price-slate.png' });

  // A real purchase of 40 stone brings the stock back to the long-run 40: the green arrow becomes a dash.
  const bought = await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const vv = st.villages.find((x: { id: string }) => x.id === v);
    st.player.position.x = vv.center.x; st.player.position.z = vv.center.z;
    tf.command({ type: 'villageTrade', villageId: v, side: 'buy', key: 'stone', amount: 40, txId: 'gfx34-buy' });
    return vv.stock.stone;
  }, v);
  console.log('GFX-34 stone after the buy', bought);
  expect(bought).toBeCloseTo(40, 0);
  await page.waitForFunction((v) => (window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.spots.find((x) => x.v === v)?.rows.find((x) => x.key === 'stone')?.dir === 0, v, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&slate=0');
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfPriceSlate: PS }).__tfPriceSlate.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
