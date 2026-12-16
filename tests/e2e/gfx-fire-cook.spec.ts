import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-29 what cooks on the fire, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Beside the camp a built campfire;
 * real craftQueue commands: jerky (2 meat) → strips on a spit that brown as the unit cooks; cancelled (craftCancel) →
 * gone; bread (2 flour) → a loaf on a hot stone; resin (2 wood) → a pot on a tripod. Nothing without a campfire recipe.
 * ?firecook=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type FC = { now: { look: string; t: number; fire: { uid: string; x: number; y: number; z: number } } | null; group: { visible: boolean } };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const fx = st.camp.x + 5, fz = st.camp.z - 4;
    st.builds.push({ uid: 'gfx29-fire', id: 'campfire', mat: 'stone_wall', x: fx, y: tf.heightAt(fx, fz), z: fz, rot: 0, owner: st.activeId });
    const p = st.player.position;
    p.x = fx + 1.4; p.z = fz + 0.6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = fx + 14; st.companion.z = fz + 14; }
    const j = st.companions?.jacqueline; if (j) { j.x = fx + 15; j.z = fz + 13; }
    for (const [id, n] of [['meat', 6], ['flour', 4], ['wood', 6]] as const) {
      const r = st.inventory.find((x: { id: string; uid?: string; g?: number; dur?: number }) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (r) r.qty += n;
      else st.inventory.push({ id, qty: n });
    }
  });
  await o.page.waitForTimeout(1200);
  return o;
}
const cook = (page: Page) => page.evaluate(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.now);
const queue = (page: Page, recipeId: string) => page.evaluate((recipeId) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  while (tf.state.craftQueue.length) tf.command({ type: 'craftCancel', index: 0 });
  tf.command({ type: 'craftQueue', recipeId, qty: 2 });
  return tf.state.craftQueue[0]?.recipeId ?? null;
}, recipeId);
const frame = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const f = (window as unknown as { __tfFireCook: FC }).__tfFireCook.now!.fire;
  tf.camAt([f.x + 0.5, f.y + 1.1, f.z - 1.75], [f.x, f.y + 0.4, f.z]); // from the side away from the camp props
});

test('GFX-29: a spit browns while jerky cooks, a loaf for bread, a pot for resin; cancelled → gone; ?firecook=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect(await cook(page)).toBeNull(); // nothing cooking

  expect(await queue(page, 'craft_jerky')).toBe('craft_jerky');
  await page.waitForFunction(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.now?.look === 'spit', null, { timeout: 10_000 });
  const a = await cook(page);
  expect(a!.fire.uid).toBe('gfx29-fire');
  // The unit cooks on: the meat gets more done (sim time runs with the frames).
  await page.waitForFunction((t0) => ((window as unknown as { __tfFireCook: FC }).__tfFireCook.now?.t ?? 0) > t0 + 0.25, a!.t, { timeout: 60_000 });
  await frame(page);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/gfx29-fire-spit.png' });

  // Cancelled: the spit goes.
  await page.evaluate(() => { const tf = (window as unknown as { __tf: TF }).__tf; while (tf.state.craftQueue.length) tf.command({ type: 'craftCancel', index: 0 }); });
  await page.waitForFunction(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.now === null, null, { timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.group.visible)).toBe(false);

  expect(await queue(page, 'craft_bread')).toBe('craft_bread');
  await page.waitForFunction(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.now?.look === 'loaf', null, { timeout: 10_000 });
  expect(await queue(page, 'craft_resin')).toBe('craft_resin');
  await page.waitForFunction(() => (window as unknown as { __tfFireCook: FC }).__tfFireCook.now?.look === 'pot', null, { timeout: 10_000 });
  await frame(page);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/gfx29-fire-pot.png' });
  await page.evaluate(() => { const tf = (window as unknown as { __tf: TF }).__tf; while (tf.state.craftQueue.length) tf.command({ type: 'craftCancel', index: 0 }); });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&firecook=0');
  await queue(off.page, 'craft_jerky');
  await off.page.waitForTimeout(1000);
  expect(await cook(off.page)).toBeNull();
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
