import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-32 freight waits for a hauler, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village, real frPost
 * freight offers (goods from the bag, pay escrowed) to two other villages: by the hearth a pallet per offer with the goods
 * on it, a signpost whose arrow points to the destination and a flag in the poster's colour. A real frCancel returns the
 * goods and the bundle goes. ?freight3d=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Job = { id: string; item: string; qty: number; dest: string; dx: number; dz: number };
type FW = { spots: { v: string; x: number; z: number; rx: number; rz: number; a: number; jobs: Job[] }[]; count(): number; forced: boolean | null };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const v = st.villages[0];
    const p = st.player.position;
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.coins = Math.max(st.coins, 100000);
    for (const [id, n] of [['wood', 30], ['stone', 20]] as const) {
      const r = st.inventory.find((x: { id: string; uid?: string; g?: number; dur?: number }) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (r) r.qty += n;
      else st.inventory.push({ id, qty: n });
    }
    for (const k of ['__tfFreightWait', '__tfHubStall']) { const o = (window as unknown as Record<string, { forced: boolean | null } | undefined>)[k]; if (o) o.forced = true; } // over the decor budget on SwiftShader
    return { v: v.id as string, dests: [st.villages[1].id, st.villages[2].id] as string[] };
  });
  await o.page.waitForTimeout(1200);
  return { ...o, ...at };
}
const spot = (page: Page, v: string) => page.evaluate((v) => {
  const fw = (window as unknown as { __tfFreightWait: FW }).__tfFreightWait;
  return { s: fw.spots.find((x) => x.v === v) ?? null, n: fw.count() };
}, v);

test('GFX-32: freight offers wait by the hearth as pallets with a signpost to the destination; cancel → gone; ?freight3d=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, v, dests } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await spot(page, v)).s).toBeNull();

  const posted = await page.evaluate(({ v, dests }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    tf.command({ type: 'frPost', from: v, dest: dests[0], item: 'wood', qty: 20, pay: 40, txId: 'gfx32-a' });
    tf.command({ type: 'frPost', from: v, dest: dests[1], item: 'stone', qty: 12, pay: 30, txId: 'gfx32-b' });
    return (st.market.fr?.jobs ?? []).filter((j: { by: string }) => j.by === st.activeId).map((j: { id: string; item: string; goods: number; dest: string }) => ({ id: j.id, item: j.item, goods: j.goods, dest: j.dest }));
  }, { v, dests });
  console.log('GFX-32 posted', JSON.stringify(posted));
  expect(posted.length).toBe(2);
  await page.waitForFunction((v) => ((window as unknown as { __tfFreightWait: FW }).__tfFreightWait.spots.find((x) => x.v === v)?.jobs.length ?? 0) >= 2, v, { timeout: 10_000 });
  const s = (await spot(page, v)).s!;
  for (const p of posted) {
    const j = s.jobs.find((x) => x.id === p.id)!;
    expect([j.item, j.qty, j.dest]).toEqual([p.item, p.goods, p.dest]);
  }
  // The arrows point the way to the destination village.
  const dirs = await page.evaluate(({ v, dests }) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const s = (window as unknown as { __tfFreightWait: FW }).__tfFreightWait.spots.find((x) => x.v === v)!;
    return dests.map((d) => {
      const dv = st.villages.find((x: { id: string }) => x.id === d);
      const j = s.jobs.find((x) => x.dest === d)!;
      const ex = dv.center.x - s.x, ez = dv.center.z - s.z, l = Math.hypot(ex, ez);
      return j.dx * (ex / l) + j.dz * (ez / l);
    });
  }, { v, dests });
  for (const d of dirs) expect(d).toBeGreaterThan(0.99);

  // Shot: the row from outside the corner, low.
  await page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfFreightWait: FW }).__tfFreightWait.spots.find((x) => x.v === v)!;
    const dx = s.rx - s.x, dz = s.rz - s.z, d = Math.hypot(dx, dz) || 1;
    const ex = s.rx + (dx / d) * 3.4 + (dz / d) * 1.2, ez = s.rz + (dz / d) * 3.4 - (dx / d) * 1.2;
    if (st.companion) { st.companion.x = s.rx + 30; st.companion.z = s.rz + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = s.rx + 31; j.z = s.rz + 29; }
    const p = st.player.position; p.x = s.rx + (dx / d) * 10 + 6; p.z = s.rz + (dz / d) * 10 + 6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [s.rx, tf.heightAt(s.rx, s.rz) + 0.6, s.rz]);
  }, v);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx32-freight-wait.png' });

  // Cancelled (the poster at the village): the goods go home and the bundle goes.
  await page.evaluate(({ v, id }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const vv = st.villages.find((x: { id: string }) => x.id === v);
    st.player.position.x = vv.center.x; st.player.position.z = vv.center.z;
    tf.command({ type: 'frCancel', id, txId: 'gfx32-cancel' });
  }, { v, id: posted[0].id });
  await page.waitForFunction(({ v, id }) => !(window as unknown as { __tfFreightWait: FW }).__tfFreightWait.spots.find((x) => x.v === v)?.jobs.some((j) => j.id === id), { v, id: posted[0].id }, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&freight3d=0');
  await off.page.evaluate(({ v, dests }) => (window as unknown as { __tf: TF }).__tf.command({ type: 'frPost', from: v, dest: dests[0], item: 'wood', qty: 20, pay: 40, txId: 'gfx32-off' }), { v: off.v, dests: off.dests });
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfFreightWait: FW }).__tfFreightWait.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
