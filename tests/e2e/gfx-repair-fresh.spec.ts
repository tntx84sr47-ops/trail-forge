import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-42c a fresh repair shows, then weathers in, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Beside the camp: a
 * broken workbench (sdur 0, written in the state) and a badly damaged wooden wall (hp written in the state). Both are
 * mended with the real commands (repairItem {build}, buildRepair ×2): pale new boards appear on the bench top and on both
 * faces of the wall. The weathering clock is then wound on in the QA tracker (4 real minutes would be a slow test): the
 * boards darken towards the old wood and are gone once weathered in. ?freshwood=0 draws nothing.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type RF = { forced: boolean | null; ages: Record<string, number>; count(): number; tracker: { at: Map<string, number> } };
const rf = (page: Page) => page.evaluate(() => {
  const r = (window as unknown as { __tfRepairFresh?: RF }).__tfRepairFresh;
  return r ? { ages: r.ages, boards: r.count() } : null;
});
/** Winds the weathering clock: every fresh piece as if mended `s` seconds ago. */
const age = (page: Page, s: number) => page.evaluate((s) => {
  const r = (window as unknown as { __tfRepairFresh: RF }).__tfRepairFresh;
  for (const k of [...r.tracker.at.keys()]) r.tracker.at.set(k, performance.now() / 1000 - s);
}, s);

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe); fronts to −z (a rock lies on +z)
    st.builds.push({ uid: 'gfx42c-bench', id: 'workbench', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', sdur: 0 });
    const wx = x0 + 2.8; // screen-left of the bench (a tree stands on the other side)
    st.builds.push({ uid: 'gfx42c-wall', id: 'wall', mat: 'wood', x: wx, y: tf.heightAt(wx, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', hp: 12 });
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 + 24; q.z = z0 - 24; }
    const p = st.player.position; p.x = x0 + 1.4; p.z = z0 - 1.6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const r = (window as unknown as { __tfRepairFresh?: RF }).__tfRepairFresh;
    if (r) r.forced = true;
    return { x0, z0 };
  });
  await o.page.waitForTimeout(1200);
  return { ...o, ...at };
}
const shotCam = (page: Page, x0: number, z0: number) => page.evaluate(({ x0, z0 }) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state;
  const p = st.player.position; p.x = x0 + 1.4; p.z = z0 - 10; p.y = tf.heightAt(p.x, p.z) + 0.1;
  const cx = x0 + 1.3, ez = z0 - 4.6;
  tf.camAt([cx, tf.heightAt(cx, ez) + 2.4, ez], [cx, tf.heightAt(cx, z0) + 0.8, z0]);
}, { x0, z0 });

test('GFX-42c: a real repair puts pale new boards on the bench and the wall; they weather in and go; ?freshwood=0 none', async () => {
  test.setTimeout(180_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect(await rf(page)).toEqual({ ages: {}, boards: 0 }); // nothing mended yet: an old, broken bench is not "fresh"

  const after = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.inventory.push({ id: 'scrap', qty: 40 }, { id: 'wood', qty: 40 });
    tf.command({ type: 'repairItem', build: 'gfx42c-bench', txId: 'gfx42c-fix' });
    tf.command({ type: 'buildRepair', uid: 'gfx42c-wall' });
    tf.command({ type: 'buildRepair', uid: 'gfx42c-wall' });
    const by = (u: string) => st.builds.find((b: { uid: string }) => b.uid === u);
    return { sdur: by('gfx42c-bench').sdur, hp: by('gfx42c-wall').hp };
  });
  console.log('GFX-42c mended', JSON.stringify(after));
  expect(after.sdur).toBeGreaterThan(0);
  expect(after.hp).toBeGreaterThan(12);
  await page.waitForFunction(() => ((window as unknown as { __tfRepairFresh?: RF }).__tfRepairFresh?.count() ?? 0) === 6, null, { timeout: 5_000 });
  const fresh = await rf(page);
  console.log('GFX-42c fresh', JSON.stringify(fresh));
  expect(Object.keys(fresh!.ages).sort()).toEqual(['gfx42c-bench', 'gfx42c-wall']);
  for (const a of Object.values(fresh!.ages)) expect(a).toBeLessThan(0.05);

  await shotCam(page, x0, z0);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx42c-repair-fresh.png' });

  // Three of the four minutes later: the boards have darkened most of the way to the old wood.
  await age(page, 180);
  await page.waitForTimeout(800);
  const later = await rf(page);
  for (const a of Object.values(later!.ages)) expect(a).toBeGreaterThan(0.7);
  await page.screenshot({ path: 'docs/shots/gfx42c-repair-weathered.png' });

  // Weathered in: the boards are gone (the piece is simply sound wood again).
  await age(page, 300);
  await page.waitForFunction(() => ((window as unknown as { __tfRepairFresh?: RF }).__tfRepairFresh?.count() ?? 1) === 0, null, { timeout: 5_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&freshwood=0');
  await off.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.inventory.push({ id: 'scrap', qty: 40 }, { id: 'wood', qty: 40 });
    tf.command({ type: 'repairItem', build: 'gfx42c-bench', txId: 'gfx42c-fix-off' });
  });
  await off.page.waitForTimeout(800);
  expect(await rf(off.page)).toEqual({ ages: {}, boards: 0 });
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
