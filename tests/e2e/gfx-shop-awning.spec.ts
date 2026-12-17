import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-31 an open stall looks like a shop, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Beside the camp three built
 * crates with goods. A real shopOpen opens the first one, which gets a lean-to awning. The other two are set up as an open
 * Shop (tier 1) and an Emporium (tier 2): `b.shop` + `shopLvl` written into the state, because the real shopUpgrade needs
 * a Journeyman / Master profession rank. They show the striped awning with a sign, and the wide one with pennants. A real
 * shopClose takes the first awning away. ?awning=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SA = { stalls: { uid: string; tier: number; color: number }[]; count(): number; forced: boolean | null };
const UIDS = ['gfx31-a', 'gfx31-b', 'gfx31-c'];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate((uids) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground: no resource node or build within 2.5 m of the row or on the camera's line
    const goods = [[{ id: 'wood', qty: 12 }], [{ id: 'plank', qty: 8 }, { id: 'stone', qty: 6 }], [{ id: 'cloth', qty: 5 }, { id: 'ingot', qty: 4 }, { id: 'rope', qty: 6 }]];
    uids.forEach((uid, i) => {
      const x = x0 + i * 3.3, z = z0;
      st.builds.push({ uid, id: 'crate', mat: 'wood', x, y: tf.heightAt(x, z), z, rot: 0, owner: st.activeId, access: 'family', store: { slots: goods[i] } });
    });
    const p = st.player.position;
    p.x = x0 + 0.8; p.z = z0 + 0.9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = x0 + 20; st.companion.z = z0 + 20; }
    const j = st.companions?.jacqueline; if (j) { j.x = x0 + 21; j.z = z0 + 19; }
    (window as unknown as { __tfShopAwning: SA }).__tfShopAwning.forced = true; // over the decor budget on SwiftShader
    const g = (window as unknown as { __tfGoods?: { forced: boolean | null } }).__tfGoods; if (g) g.forced = true;
    return { x0, z0 };
  }, UIDS);
  await o.page.waitForTimeout(1200);
  return { ...o, ...at };
}
const drawn = (page: Page) => page.evaluate(() => {
  const sa = (window as unknown as { __tfShopAwning: SA }).__tfShopAwning;
  return { s: sa.stalls.map((x) => [x.uid, x.tier]), n: sa.count() };
});

test('GFX-31: an open stall stands under an awning that grows with its tier; closed → gone; ?awning=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await drawn(page)).n).toBe(0); // three plain crates

  const res = await page.evaluate((uids) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    tf.command({ type: 'shopOpen', uid: uids[0], name: 'Anna', txId: 'gfx31-open' });
    const open = !!st.builds.find((b: { uid: string }) => b.uid === uids[0]).shop;
    // Tier 1 and 2 need a Journeyman / Master rank for the real shopUpgrade: set up in the state.
    uids.slice(1).forEach((uid, i) => {
      const b = st.builds.find((x: { uid: string }) => x.uid === uid);
      b.shop = { name: `Shop ${i + 1}`, prices: {}, till: 0, sold: 0, acc: {}, t: st.simTime };
      b.shopLvl = i + 1;
    });
    return open;
  }, UIDS);
  expect(res).toBe(true);
  await page.waitForFunction(() => (window as unknown as { __tfShopAwning: SA }).__tfShopAwning.stalls.length === 3, null, { timeout: 10_000 });
  const d = await drawn(page);
  console.log('GFX-31 stalls', JSON.stringify(d));
  expect(d.s).toEqual([[UIDS[0], 0], [UIDS[1], 1], [UIDS[2], 2]]);
  expect(d.n).toBe(3);

  // Shot: the three in a row, from the front.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const cx = x0 + 3.3, cz = z0;
    const p = st.player.position; p.x = cx + 9; p.z = cz + 12;
    tf.camAt([cx, tf.heightAt(cx, cz + 5.6) + 1.9, cz + 5.6], [cx, tf.heightAt(cx, cz) + 1.15, cz]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx31-shop-awning.png' });

  // Closed with the real command (the owner at the stall): the awning goes, the crate stays.
  await page.evaluate(({ uid, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position; p.x = x0 + 0.8; p.z = z0 + 0.9;
    tf.command({ type: 'shopClose', uid, txId: 'gfx31-close' });
  }, { uid: UIDS[0], x0, z0 });
  await page.waitForFunction((uid) => !(window as unknown as { __tfShopAwning: SA }).__tfShopAwning.stalls.some((x) => x.uid === uid), UIDS[0], { timeout: 10_000 });
  expect((await drawn(page)).n).toBe(2);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&awning=0');
  await off.page.evaluate((uid) => (window as unknown as { __tf: TF }).__tf.command({ type: 'shopOpen', uid, txId: 'gfx31-off' }), UIDS[0]);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfShopAwning: SA }).__tfShopAwning.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
