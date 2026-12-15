import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-19 things on the ground look like what they are, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). In the camp
 * yard: a legendary axe and a worn standard axe, a canvas coat, trail boots, a bow, meat, ingots, arrows, a saddle and a
 * horseshoe lie on the ground, plus a real `dropItem` of a unique pick from the bag. Checks: each pile is its item's art
 * (no golden cube), lies still (no spin), the worn axe's metal differs from the legendary one's, ?droplook=0 brings the
 * old piles back. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

const SET: [string, string, number, Record<string, unknown> | null, number, number][] = [
  ['gfx19-axe-l', 'axe', 1, { g: 4 }, -1.2, -0.6],
  ['gfx19-axe-w', 'axe', 1, { g: 0, durShare: 0.05 }, -0.4, -0.9],
  ['gfx19-coat', 'canvas_coat', 1, { g: 1, durShare: 1 }, 0.5, -0.5],
  ['gfx19-boots', 'trail_boots', 1, { g: 0, durShare: 1 }, 1.3, -0.8],
  ['gfx19-bow', 'bow', 1, null, -1.4, 0.5],
  ['gfx19-meat', 'meat', 3, null, -0.5, 0.4],
  ['gfx19-ingot', 'ingot', 10, null, 0.4, 0.6],
  ['gfx19-arrow', 'arrow', 20, null, 1.2, 0.3],
  ['gfx19-saddle', 'saddle', 1, null, 0.0, 1.4],
  ['gfx19-shoe', 'horseshoe', 2, null, 1.3, 1.3],
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(async (set) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const { heldMax } = await import('/src/actors/held-look-model.ts');
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const cx = st.camp.x + 3, cz = st.camp.z + 3;
    st.drops = (st.drops ?? []).filter((d: { id: string }) => !d.id.startsWith('gfx19-'));
    for (const [id, item, qty, row, dx, dz] of set) {
      const x = cx + dx, z = cz + dz, y = tf.heightAt(x, z);
      const r = row ? { id: item, qty: 1, uid: `${id}-u`, g: row.g, ...(row.durShare !== undefined ? { dur: Math.round(heldMax(item, row.g as never) * (row.durShare as number)) } : {}) } : undefined;
      st.drops.push({ id, item, qty, x, y, z, fx: x, fy: y, fz: z, t: 9, ...(r ? { row: r } : {}) });
    }
    const p = st.player.position;
    p.x = cx - 5; p.z = cz + 6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - cx, a.z - cz) < 20) { a.x = cx + 40; a.z = cz + 40; }
  }, SET);
  await o.page.waitForTimeout(1500);
  return o;
}

const arts = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const out: Record<string, { art: string | null; metal: number; ry: number }> = {};
  tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (typeof o.name !== 'string' || !o.name.startsWith('drop-look:')) return;
    const pile = o.parent;
    const d = (tf.state.drops ?? []).find((x: { x: number; z: number }) => Math.hypot(x.x - pile.position.x, x.z - pile.position.z) < 0.05);
    let metal = -1;
    o.traverse((m: any) => { if (metal < 0 && m.isMesh && m.material?.metalness >= 0.4) metal = m.material.color.getHex(); }); // eslint-disable-line @typescript-eslint/no-explicit-any
    if (d) out[d.id] = { art: o.userData.dropArt ?? null, metal, ry: pile.rotation.y };
  });
  return out;
});

const view = (page: Page, eye: [number, number, number], at: [number, number, number]) =>
  page.evaluate(([e, a]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const cx = st.camp.x + 3, cz = st.camp.z + 3, y = tf.heightAt(cx, cz);
    tf.camAt([cx + e[0], y + e[1], cz + e[2]], [cx + a[0], y + a[1], cz + a[2]]);
  }, [eye, at] as const);

test('GFX-19: dropped items lie as what they are; a real dropItem too; ?droplook=0 brings the old piles back', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const a = await arts(page);
  const want: Record<string, string> = { 'gfx19-axe-l': 'tool', 'gfx19-axe-w': 'tool', 'gfx19-coat': 'gear', 'gfx19-boots': 'gear', 'gfx19-bow': 'tool', 'gfx19-meat': 'tool', 'gfx19-ingot': 'goods', 'gfx19-arrow': 'bundle', 'gfx19-saddle': 'tack', 'gfx19-shoe': 'goods' };
  for (const [id, art] of Object.entries(want)) expect(a[id]?.art, id).toBe(art);
  expect(a['gfx19-axe-w']!.metal).not.toBe(a['gfx19-axe-l']!.metal); // rust vs legendary steel
  // lying still: the pile's yaw does not move over time
  await page.waitForTimeout(700);
  const b = await arts(page);
  expect(b['gfx19-coat']!.ry).toBe(a['gfx19-coat']!.ry);
  await cleanUi(page);
  await view(page, [-3.3, 3.2, 0.7], [0.1, 0.05, 0.3]);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/gfx19-ground-items-956x440.png' });
  await view(page, [-0.8, 1.1, 0.4], [-0.8, 0.05, -0.75]);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/gfx19-axes-legendary-worn-956x440.png' });

  // A real dropItem of a unique pick from the bag lies as a pick.
  const dropped = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.inventory.push({ id: 'pick', qty: 1, uid: 'gfx19-pick', g: 2, dur: 40 });
    tf.command({ type: 'dropItem', uid: 'gfx19-pick', txId: 'gfx19-drop' });
    return (st.drops ?? []).find((d: { row?: { uid?: string } }) => d.row?.uid === 'gfx19-pick')?.id ?? null;
  });
  expect(dropped).toBeTruthy();
  await page.waitForFunction((id) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    let ok = false;
    tf.scene.traverse((o: any) => { if (o.name === 'drop-look:pick') ok = true; }); // eslint-disable-line @typescript-eslint/no-explicit-any
    return ok && !!id;
  }, dropped, { timeout: 15_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&droplook=0');
  expect(Object.keys(await arts(off.page))).toEqual([]);
  await off.browser.close();
});
