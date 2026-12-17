import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-35 trade lights at night, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village (an exchange hub
 * with its GFX-26 table and GFX-34 slate), a real woPost (GFX-33 notice board) and a real shopOpen on a crate beside the
 * table (GFX-31 awning). At night every one of those places has a lit lantern where it is drawn; by day none.
 * ?tradelights=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TL = { lamps: { x: number; y: number; z: number; kind: string }[]; glow: number; count(): number };
type HS = { stalls: { v: string; x: number; z: number; tx: number; tz: number; a: number }[] };
const LAYERS = ['__tfHubStall', '__tfShopAwning', '__tfOrderBoard', '__tfPriceSlate', '__tfFreightWait', '__tfGoods'];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const v = await o.page.evaluate((layers) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.95;
    st.weather = 'clear';
    const v = st.villages[0];
    const p = st.player.position;
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.coins = Math.max(st.coins, 100000);
    for (const k of layers) { const o = (window as unknown as Record<string, { forced: boolean | null } | undefined>)[k]; if (o) o.forced = true; } // over the decor budget on SwiftShader
    return v.id as string;
  }, LAYERS);
  await o.page.waitForTimeout(1500);
  return { ...o, v };
}
const lights = (page: Page) => page.evaluate(() => { const t = (window as unknown as { __tfTradeLights: TL }).__tfTradeLights; return { kinds: t.lamps.map((l) => l.kind).sort(), glow: t.glow, n: t.count() }; });

test('GFX-35: at night every trade place has a lit lantern; by day none; ?tradelights=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, v } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });

  await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    tf.command({ type: 'woPost', villageId: v, item: 'wood', qty: 10, pay: 4, txId: 'gfx35-wo' });
    // A crate of goods a few metres off the hub table, opened as a stall.
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === v)!;
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const cx = s.tx + (dx / d) * 3.2 - (dz / d) * 1.6, cz = s.tz + (dz / d) * 3.2 + (dx / d) * 1.6;
    st.builds.push({ uid: 'gfx35-crate', id: 'crate', mat: 'wood', x: cx, y: tf.heightAt(cx, cz), z: cz, rot: Math.atan2(dx, dz), owner: st.activeId, access: 'family', store: { slots: [{ id: 'plank', qty: 8 }] } });
    st.player.position.x = cx + 0.8; st.player.position.z = cz + 0.6;
    tf.command({ type: 'shopOpen', uid: 'gfx35-crate', name: 'Night', txId: 'gfx35-open' });
  }, v);
  await page.waitForFunction(() => {
    const k = (window as unknown as { __tfTradeLights: TL }).__tfTradeLights.lamps.map((l) => l.kind);
    return k.filter((x) => x === 'hang').length >= 2 && k.includes('pole') && k.includes('stand');
  }, null, { timeout: 15_000 });
  const night = await lights(page);
  console.log('GFX-35 night', JSON.stringify(night));
  expect(night.glow).toBe(1);
  expect(night.n).toBeGreaterThanOrEqual(4); // stall awning, hub table, notice board, slate

  // Shot at night: the hub table with the stall beyond, from outside the corner.
  await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfHubStall: HS }).__tfHubStall.stalls.find((x) => x.v === v)!;
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const ex = s.tx + (dx / d) * 5 + (dz / d) * 1.2, ez = s.tz + (dz / d) * 5 - (dx / d) * 1.2;
    if (st.companion) { st.companion.x = s.tx + 30; st.companion.z = s.tz + 30; }
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = s.tx + 31; c.z = s.tz + 29; }
    const p = st.player.position; p.x = s.tx + (dx / d) * 14 + 6; p.z = s.tz + (dz / d) * 14 + 6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.9, ez], [s.tx + (dx / d) * 1.5, tf.heightAt(s.tx, s.tz) + 1.0, s.tz + (dz / d) * 1.5]);
  }, v);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'docs/shots/gfx35-trade-lights.png' });

  // By day: dark, nothing drawn.
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.5; });
  await page.waitForTimeout(800);
  const day = await lights(page);
  expect(day.glow).toBe(0);
  expect(day.n).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&tradelights=0');
  await off.page.waitForTimeout(800);
  expect(await off.page.evaluate(() => (window as unknown as { __tfTradeLights: TL }).__tfTradeLights.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
