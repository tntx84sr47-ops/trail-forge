import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-25 the workshop yard shows the job, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A real sawmill job is
 * started at the nearest village (the E08 command, 10 wood → 20 planks): the logs it holds lie in a pile beside the
 * village workshop (a young village without one: its warehouse yard), and as units finish the planks waiting to be claimed pile up beside them while the logs go down.
 * Claiming takes the planks away. ?workyard=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Stack = { id: string; qty: number };
type WY = {
  anchors: { id: string; piles: { site: string; inp: Stack[]; out: Stack[] }[] }[];
  spots: { site: string; x: number; z: number }[];
  forced: boolean | null;
  counts(): Record<string, number>;
};

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const site = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const p = st.player.position;
    const v = [...st.villages].sort((a: any, b: any) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.coins = Math.max(st.coins, 200);
    st.inventory.push({ id: 'wood', qty: 10 });
    return `sawmill:${v.id}`;
  });
  await o.page.waitForTimeout(1200);
  return { ...o, site };
}
const pile = (page: Page, site: string) => page.evaluate((site) => {
  const wy = (window as unknown as { __tfWorkYard: WY }).__tfWorkYard;
  const p = wy.anchors.flatMap((a) => a.piles).find((x) => x.site === site);
  const q = (rows: Stack[] | undefined, id: string) => rows?.find((r) => r.id === id)?.qty ?? 0;
  return { wood: q(p?.inp, 'wood'), plank: q(p?.out, 'plank'), counts: wy.counts(), spot: wy.spots.find((s) => s.site === site) ?? null };
}, site);
/** Moves sim time on 3 s at a time until the site's box holds `planks` planks (the job ticks on its own frame). */
async function pass(page: Page, site: string, planks: number) {
  for (let i = 0; i < 120; i++) {
    const n = await page.evaluate((site) => {
      const st = (window as unknown as { __tf: TF }).__tf.state;
      const n = st.market?.prod?.box?.[st.activeId]?.[site]?.plank ?? 0;
      if (n < 20) st.simTime += 3;
      return n;
    }, site);
    if (n >= planks) return;
    await page.waitForTimeout(250);
  }
  throw new Error('the job did not finish');
}
const look = (page: Page, site: string) => page.evaluate((site) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const wy = (window as unknown as { __tfWorkYard: WY }).__tfWorkYard;
  const st = tf.state;
  const s = wy.spots.find((x) => x.site === site)!;
  const a = wy.anchors.find((x) => x.piles.some((p) => p.site === site))! as unknown as { x: number; z: number };
  // From outside the yard, looking back at the building: the piles stand in front of its wall.
  const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz) || 1, ox = -dz / d, oz = dx / d;
  const ex = s.x + (dx / d) * 4.2 + ox * 1.6, ez = s.z + (dz / d) * 4.2 + oz * 1.6;
  if (st.companion) { st.companion.x = s.x + 30; st.companion.z = s.z + 30; }
  const j = st.companions?.jacqueline; if (j) { j.x = s.x + 31; j.z = s.z + 29; }
  const p = st.player.position; p.x = s.x - ox * 6; p.z = s.z - oz * 6;
  tf.camAt([ex, tf.heightAt(ex, ez) + 2.4, ez], [s.x, tf.heightAt(s.x, s.z) + 0.2, s.z]);
}, site);

test('GFX-25: a real sawmill job — the logs it holds lie by the workshop, the planks pile up as units finish; ?workyard=0 none', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors, site } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  // SwiftShader at a village is over the 145 draw-call budget that hides GFX-7/8/25 decor; e2e shows it regardless (as GFX-7).
  await page.evaluate(() => { (window as unknown as { __tfWorkYard: { forced: boolean | null } }).__tfWorkYard.forced = true; });
  expect((await pile(page, site)).spot).toBeNull(); // no job yet: no pile

  const started = await page.evaluate((site) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'jobStart', site, units: 10, txId: 'gfx25-a' });
    return tf.state.market?.prod?.jobs?.filter((j: { site: string }) => j.site === site).length ?? 0;
  }, site);
  expect(started).toBe(1);
  await page.waitForFunction((site) => (window as unknown as { __tfWorkYard: WY }).__tfWorkYard.spots.some((s) => s.site === site), site, { timeout: 10_000 });
  const first = await pile(page, site);
  expect(first.wood).toBeGreaterThan(0);
  expect(first.counts.log).toBeGreaterThan(0); // logs drawn

  // Units finish in sim time: planks pile up (block shape), the logs go down. Sim time is moved on in small steps (the
  // same catch-up path as coming back to the world later): SwiftShader runs at about 3 fps.
  await pass(page, site, 8);
  await page.waitForFunction((site) => {
    const wy = (window as unknown as { __tfWorkYard: WY }).__tfWorkYard;
    return (wy.anchors.flatMap((a) => a.piles).find((x) => x.site === site)?.out.find((r) => r.id === 'plank')?.qty ?? 0) >= 8;
  }, site, { timeout: 10_000 });
  const mid = await pile(page, site);
  const box = await page.evaluate((site) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const job = st.market.prod.jobs.find((j: { site: string }) => j.site === site);
    return { plank: st.market.prod.box[st.activeId][site].plank, wood: job?.res?.wood ?? 0 };
  }, site);
  expect(mid.plank).toBe(box.plank); // the pile is the real box
  expect(mid.wood).toBeLessThan(first.wood);
  expect(mid.counts.block).toBeGreaterThan(0);
  await look(page, site);
  expect(mid.spot).not.toBeNull();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/gfx25-workyard-midjob.png' });
  // A/B: the same frame with the work yard hidden (only GFX-25 pieces go away).
  await page.evaluate(() => { (window as unknown as { __tfWorkYard: WY }).__tfWorkYard.forced = false; });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/gfx25-workyard-off.png' });
  await page.evaluate(() => { (window as unknown as { __tfWorkYard: WY }).__tfWorkYard.forced = true; });

  // Claimed: the planks go to the bag and their pile goes away.
  await pass(page, site, 20);
  expect(await page.evaluate((site) => (window as unknown as { __tf: TF }).__tf.state.market.prod.jobs.some((j: { site: string }) => j.site === site), site)).toBe(false);
  await page.evaluate((site) => { (window as unknown as { __tf: TF }).__tf.command({ type: 'jobClaim', site, txId: 'gfx25-c' }); }, site);
  await page.waitForFunction((site) => !(window as unknown as { __tfWorkYard: WY }).__tfWorkYard.spots.some((s) => s.site === site), site, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&workyard=0');
  await off.page.evaluate((site) => { (window as unknown as { __tf: TF }).__tf.command({ type: 'jobStart', site, units: 4, txId: 'gfx25-off' }); }, off.site);
  await off.page.evaluate(() => { (window as unknown as { __tfWorkYard: { forced: boolean | null } }).__tfWorkYard.forced = true; });
  await off.page.waitForTimeout(1500);
  const c = await off.page.evaluate(() => (window as unknown as { __tfWorkYard: WY }).__tfWorkYard.counts());
  expect(Object.values(c).every((n) => n === 0)).toBe(true);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
