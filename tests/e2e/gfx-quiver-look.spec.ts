import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-24 a quiver that shows your arrows, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Classic mode, a bow on the
 * hotbar: the quiver hangs at the back-left; with no arrows it is empty, with 4 a few shafts show, with 40 it is full —
 * always the same count as COMBAT's hotbar badge. A real shot (`bow` fire) is not needed: the count is read from the bag.
 * Family (free arrows) shows a modest full quiver. No bow on the hotbar: no quiver. ?quiver3d=0: none.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type QL = { members: Record<string, { kind: string; item: string; shown: number; count: number } | null> };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    st.familyMode = false; // Classic: arrows are counted (blunt arrows; no killing)
    const cx = st.camp.x + 3, cz = st.camp.z + 3;
    const p = st.player.position;
    p.x = cx - 1; p.z = cz + 1; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = cx - 12; st.companion.z = cz + 12; }
    const j = st.companions?.jacqueline; if (j) { j.x = cx - 13; j.z = cz + 11; }
    st.inventory = st.inventory.filter((r: { id: string }) => r.id !== 'arrow' && r.id !== 'blunt_arrow');
    if (!st.inventory.some((r: { id: string }) => r.id === 'bow')) st.inventory.push({ id: 'bow', qty: 1 });
    st.hotbar = ['axe', 'bow', null, null, null, null];
    st.hotbarIndex = 0;
  });
  await o.page.waitForTimeout(1500);
  return o;
}

const mine = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  return (window as unknown as { __tfQuiver3d?: QL }).__tfQuiver3d?.members[tf.state.activeId] ?? null;
});
const drawn = (page: Page) => page.evaluate(() => {
  let n = -1, parent = '';
  (window as unknown as { __tf: TF }).__tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (o.name === 'quiver-shafts' && o.parent?.parent?.name === 'gear-vest') { n = o.count; parent = o.parent.parent.name; }
  });
  return { n, parent };
});
const setArrows = (page: Page, qty: number) => page.evaluate((qty) => {
  const st = (window as unknown as { __tf: TF }).__tf.state;
  const item = st.familyMode ? 'blunt_arrow' : (window as unknown as { __tfQuiver3d: QL }).__tfQuiver3d.members[st.activeId]?.item ?? 'blunt_arrow';
  st.inventory = st.inventory.filter((r: { id: string }) => r.id !== item);
  if (qty > 0) st.inventory.push({ id: item, qty });
}, qty);
const badge = (page: Page) => page.evaluate(async () => {
  const { quiverCount } = await import('/src/combat/quiver-badge.ts');
  return quiverCount((window as unknown as { __tf: TF }).__tf.state, 'bow');
});
const behind = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state, p = st.player.position, yaw = st.player.yaw ?? 0;
  const a = yaw + Math.PI + 0.6, y = tf.heightAt(p.x, p.z);
  tf.camAt([p.x + Math.sin(a) * 1.7, y + 1.75, p.z + Math.cos(a) * 1.7], [p.x, y + 1.25, p.z]);
});

test('GFX-24: the quiver fills and empties with the arrows carried (= the hotbar badge); Family full; ?quiver3d=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await page.waitForFunction(() => !!(window as unknown as { __tfQuiver3d?: QL }).__tfQuiver3d?.members, null, { timeout: 10_000 });
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await behind(page);

  for (const [qty, want, shot] of [[0, 0, ''], [4, 3, 'gfx24-quiver-few'], [40, 10, 'gfx24-quiver-full']] as const) {
    await setArrows(page, qty);
    await page.waitForFunction((want) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      return (window as unknown as { __tfQuiver3d: QL }).__tfQuiver3d.members[tf.state.activeId]?.shown === want;
    }, want, { timeout: 10_000 });
    const q = await mine(page);
    expect(q!.count).toBe(qty);
    expect(await badge(page)).toBe(qty); // the quiver and COMBAT's hotbar badge agree
    expect((await drawn(page)).n).toBe(want);
    if (shot) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: `docs/shots/${shot}.png` });
    }
  }

  // Family: arrows are free, a modest full quiver
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.familyMode = true; });
  await page.waitForFunction(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    return (window as unknown as { __tfQuiver3d: QL }).__tfQuiver3d.members[tf.state.activeId]?.shown === 6;
  }, null, { timeout: 10_000 });

  // no bow on the hotbar: no quiver
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.hotbar = ['axe', null, null, null, null, null]; });
  await page.waitForFunction(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    return (window as unknown as { __tfQuiver3d: QL }).__tfQuiver3d.members[tf.state.activeId] === null;
  }, null, { timeout: 10_000 });
  expect((await drawn(page)).n).toBe(-1);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&quiver3d=0');
  await setArrows(off.page, 0).catch(() => {});
  expect((await drawn(off.page)).n).toBe(-1);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
