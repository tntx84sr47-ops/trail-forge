import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-23 the kit on the body, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero holds an axe with a pick,
 * a sickle, a lasso and a bow on the hotbar: the sickle hangs at the right hip, the pick is slung across the back, the
 * lasso is coiled at the left hip; the bow (the back is taken) and the axe (in the hand) are not duplicated. Switching
 * to the pick moves the axe to the hip and the pick off the back. A worn pick on the back looks worn. ?stowkit=0: none.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SK = { members: Record<string, Record<string, string>> };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const cx = st.camp.x + 3, cz = st.camp.z + 3;
    const p = st.player.position;
    p.x = cx - 1; p.z = cz + 1; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = cx - 12; st.companion.z = cz + 12; }
    const j = st.companions?.jacqueline; if (j) { j.x = cx - 13; j.z = cz + 11; }
    for (const id of ['axe', 'pick', 'sickle', 'lasso', 'bow']) if (!st.inventory.some((r: { id: string }) => r.id === id)) st.inventory.push({ id, qty: 1 });
    st.hotbar = ['axe', 'pick', 'sickle', 'lasso', 'bow', null];
    st.hotbarIndex = 0;
  });
  await o.page.waitForTimeout(1500);
  return o;
}

const kit = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  return (window as unknown as { __tfStowKit?: SK }).__tfStowKit?.members[tf.state.activeId] ?? null;
});
const onBody = (page: Page) => page.evaluate(() => {
  const out: Record<string, string> = {};
  (window as unknown as { __tf: TF }).__tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (typeof o.name === 'string' && o.name.startsWith('stow-') && o.parent) out[o.name.slice(5)] = `${o.parent.name}:${o.children[0]?.name ?? ''}`;
  });
  return out;
});
/** Camera around the hero: `ang` 0 = behind, PI/2 = right side, PI = front. */
const around = (page: Page, ang: number, dist = 2.4, up = 1.3) => page.evaluate(([ang, dist, up]) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state, p = st.player.position, yaw = st.player.yaw ?? 0;
  const a = yaw + Math.PI + ang;
  const y = tf.heightAt(p.x, p.z);
  tf.camAt([p.x + Math.sin(a) * dist, y + up, p.z + Math.cos(a) * dist], [p.x, y + 0.95, p.z]);
}, [ang, dist, up] as const);

test('GFX-23: hotbar tools not in the hand hang on the body; switching moves them; ?stowkit=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await page.waitForFunction(() => !!(window as unknown as { __tfStowKit?: SK }).__tfStowKit, null, { timeout: 10_000 });
  expect(await kit(page)).toEqual({ back: 'pick', hip: 'sickle', coil: 'lasso' });
  const b = await onBody(page);
  expect(b.hip).toMatch(/^gear-pants:tool:sickle/);
  expect(b.back).toMatch(/^gear-vest:tool:pick/);
  expect(b.coil).toMatch(/^gear-pants:tool:lasso/);

  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await around(page, 0.5);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/gfx23-kit-back.png' });
  await around(page, Math.PI * 0.62, 2.2, 1.2);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/gfx23-kit-side.png' });
  await around(page, Math.PI * 1.35, 2.2, 1.2);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/gfx23-kit-left.png' });

  // switch to the pick: the axe goes to the hip, the pick leaves the back, the bow takes the back
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.hotbarIndex = 1; });
  await page.waitForFunction(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const k = (window as unknown as { __tfStowKit?: SK }).__tfStowKit?.members[tf.state.activeId];
    return k?.hip === 'axe' && k?.back === 'bow';
  }, null, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&stowkit=0');
  expect(await onBody(off.page)).toEqual({});
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
