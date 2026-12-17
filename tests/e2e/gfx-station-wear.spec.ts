import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-42a stations show their wear, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Three workbenches beside the camp:
 * a new one, one worn to 50 % and one to 20 % (`sdur`, which drops by 1 per craft: written in the state, 80 real crafts
 * would take minutes), and a fourth at 0 — broken, crafting blocked. Checks: the sound bench has no overlay, the others
 * show weathered / cracked / broken on the top and edges; a real craft at the 50 % bench wears it by one point; a real
 * repairItem on the broken bench mends it (the overlay goes). ?bdamage=0 draws nothing. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BD = { counts: number[]; quads: { uid: string; stage: number; up?: boolean }[] };
const B = [['gfx42-new', undefined], ['gfx42-half', 50], ['gfx42-low', 20], ['gfx42-broken', 0]] as const;

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate((benches) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe); fronts to −z (a rock lies on +z)
    benches.forEach(([uid, sdur], i) => {
      const x = x0 + i * 1.9;
      st.builds.push({ uid, id: 'workbench', mat: 'wood', x, y: tf.heightAt(x, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', ...(sdur === undefined ? {} : { sdur }) });
    });
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 + 24; q.z = z0 - 24; }
    const p = st.player.position; p.x = x0 + 2.8; p.z = z0 - 1.4; p.y = tf.heightAt(p.x, p.z) + 0.1;
    return { x0, z0 };
  }, B as unknown as [string, number | undefined][]);
  await o.page.waitForTimeout(1200);
  return { ...o, ...at };
}
const stages = (page: Page) => page.evaluate(() => {
  const bd = (window as unknown as { __tfBuildDamage?: BD }).__tfBuildDamage;
  const by: Record<string, number[]> = {};
  for (const q of bd?.quads ?? []) if (q.uid.startsWith('gfx42-')) (by[q.uid] ??= []).push(q.stage);
  return { by, ups: (bd?.quads ?? []).filter((q) => q.uid.startsWith('gfx42-') && q.up).length };
});

test('GFX-42a: workbenches weather, crack and show broken by their wear; a craft wears, a repair mends; ?bdamage=0 none', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await page.waitForFunction(() => ((window as unknown as { __tfBuildDamage?: BD }).__tfBuildDamage?.quads ?? []).some((q) => q.uid === 'gfx42-broken'), null, { timeout: 10_000 });
  const s = await stages(page);
  console.log('GFX-42a', JSON.stringify(s));
  expect(s.by['gfx42-new']).toBeUndefined();
  expect(s.by['gfx42-half']).toEqual([1, 1, 1, 1, 1, 1]);
  expect(s.by['gfx42-low']).toEqual([2, 2, 2, 2, 2, 2]);
  expect(s.by['gfx42-broken']).toEqual([3, 3, 3, 3, 3, 3]);
  expect(s.ups).toBe(6);

  // Shot: the four benches from the front, the new one on the right.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0 + 2.8; p.z = z0 - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    // From above the bench row (tops are where the wear shows), the new bench on the right, the broken one on the left.
    const cx = x0 + 2.6, ez = z0 - 2.6;
    tf.camAt([cx, tf.heightAt(cx, ez) + 2.9, ez], [cx + 0.4, tf.heightAt(cx, z0) + 0.9, z0 + 0.2]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx42a-station-wear.png' });

  // A real craft at the 50 % bench (the only one in reach) wears it by one point.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    for (const b of st.builds) if (String(b.uid).startsWith('gfx42-') && b.uid !== 'gfx42-half') b.x += 30;
    const p = st.player.position; p.x = x0 + 1.9; p.z = z0 - 1.3; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.inventory.push({ id: 'cloth', qty: 2 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_bandage', qty: 1 });
  }, { x0, z0 });
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.builds.find((b: { uid: string }) => b.uid === 'gfx42-half').sdur === 49, null, { timeout: 90_000 }); // the queue's labour pace: ~40 s for a 2-labour bandage

  // The broken bench is mended with the real repairItem (scrap + wood in the bag): its overlay goes.
  const fixed = await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const b = st.builds.find((x: { uid: string }) => x.uid === 'gfx42-broken');
    b.x -= 30;
    const p = st.player.position; p.x = b.x; p.z = z0 - 1.3; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.inventory.push({ id: 'scrap', qty: 40 }, { id: 'wood', qty: 40 });
    tf.command({ type: 'repairItem', build: 'gfx42-broken', txId: 'gfx42-fix' });
    void x0;
    return b.sdur;
  }, { x0, z0 });
  console.log('GFX-42a repaired to', fixed);
  expect(fixed).toBeGreaterThan(0);
  await page.waitForFunction(() => !((window as unknown as { __tfBuildDamage?: BD }).__tfBuildDamage?.quads ?? []).some((q) => q.uid === 'gfx42-broken' && q.stage === 3), null, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&bdamage=0');
  await off.page.waitForTimeout(800);
  expect((await stages(off.page)).by).toEqual({});
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
