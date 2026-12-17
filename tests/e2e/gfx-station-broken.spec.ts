import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-42b a broken workbench says so, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Two workbenches beside the
 * camp: one worn to 50 % and one worn to 0 (`sdur` written in the state; it drops 1 per craft, 100 real crafts would take
 * an hour). Checks: only the broken bench gets the red repair tag, the split-off board and the splinters; a real
 * repairItem mends it and the whole look goes; ?brokenbench=0 draws nothing. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SB = { benches: string[]; forced: boolean | null; counts(): { tags: number; wood: number } };
const sb = (page: Page) => page.evaluate(() => {
  const s = (window as unknown as { __tfStationBroken?: SB }).__tfStationBroken;
  return s ? { benches: s.benches, ...s.counts() } : null;
});

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe); fronts to −z (a rock lies on +z)
    [['gfx42b-broken', 0], ['gfx42b-worn', 50]].forEach(([uid, sdur], i) => {
      const x = x0 - i * 2.2; // the worn one away from the camp rock
      st.builds.push({ uid, id: 'workbench', mat: 'wood', x, y: tf.heightAt(x, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', sdur });
    });
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 - 20; c.z = z0 - 20; }
    if (st.companion) { st.companion.x = x0 - 21; st.companion.z = z0 - 19; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 + 24; q.z = z0 - 24; }
    const p = st.player.position; p.x = x0 - 1.1; p.z = z0 - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const s = (window as unknown as { __tfStationBroken?: SB }).__tfStationBroken;
    if (s) s.forced = true;
    return { x0, z0 };
  });
  await o.page.waitForTimeout(1200);
  return { ...o, ...at };
}

test('GFX-42b: only a broken bench gets the red tag, split board and splinters; a repair clears them; ?brokenbench=0 none', async () => {
  test.setTimeout(180_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await page.waitForFunction(() => ((window as unknown as { __tfStationBroken?: SB }).__tfStationBroken?.benches ?? []).length > 0, null, { timeout: 10_000 });
  const s = await sb(page);
  console.log('GFX-42b', JSON.stringify(s));
  expect(s).toEqual({ benches: ['gfx42b-broken'], tags: 1, wood: 4 });

  // Shot: both benches from the front (their fronts face −z), the broken one on the left (+x is screen-left), the worn one on the right.
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const cx = x0 - 1.0, ez = z0 - 3.0;
    tf.camAt([cx, tf.heightAt(cx, ez) + 2.3, ez], [cx, tf.heightAt(cx, z0) + 0.5, z0]);
  }, { x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx42b-station-broken.png' });

  // A real repairItem (scrap + wood in the bag) mends the broken bench: the tag, the board and the splinters go.
  const fixed = await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0; p.z = z0 - 1.3; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.inventory.push({ id: 'scrap', qty: 40 }, { id: 'wood', qty: 40 });
    tf.command({ type: 'repairItem', build: 'gfx42b-broken', txId: 'gfx42b-fix' });
    return st.builds.find((b: { uid: string }) => b.uid === 'gfx42b-broken').sdur;
  }, { x0, z0 });
  console.log('GFX-42b repaired to', fixed);
  expect(fixed).toBeGreaterThan(0);
  await page.waitForFunction(() => ((window as unknown as { __tfStationBroken?: SB }).__tfStationBroken?.benches ?? ['x']).length === 0, null, { timeout: 5_000 });
  expect(await sb(page)).toEqual({ benches: [], tags: 0, wood: 0 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&brokenbench=0');
  await off.page.waitForTimeout(800);
  expect(await sb(off.page)).toEqual({ benches: [], tags: 0, wood: 0 });
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
