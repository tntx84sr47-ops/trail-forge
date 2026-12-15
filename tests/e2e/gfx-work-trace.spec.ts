import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-21 work leaves a trace, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). In the camp yard: a lightly chopped
 * tree, a cleared one, a half-broken rock, cut grass and a cleared carcass. Checks: wood chips / flakes / stems lie
 * around the worked nodes (more for more work), a carcass leaves nothing, an untouched node nothing; a real chop with
 * the E key adds chips to that tree; ?worktrace=0 draws nothing. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type WT = { stats: { nodes: number; pieces: Record<string, number>; relayouts: number } };

// id, kind, hp (of 10), dx, dz from the yard centre
const SET: [string, string, number, number, number][] = [
  ['gfx21-tree-light', 'tree', 8, -2.2, -0.5],
  ['gfx21-tree-cleared', 'tree', 0, 1.8, -2.5],
  ['gfx21-stone', 'stone', 4, -0.4, -3.2],
  ['gfx21-fiber', 'fiber', 5, 0.9, 0.6],
  ['gfx21-carcass', 'carcass', 0, -1.6, 2.2],
  ['gfx21-fresh', 'stone', 10, 2.6, 1.2],
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate((set) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const cx = st.camp.x + 3, cz = st.camp.z + 3;
    // clear real nodes out of the yard so only the staged ones count
    st.resources = st.resources.filter((r: { id: string; x: number; z: number }) => !r.id.startsWith('gfx21-') && Math.hypot(r.x - cx, r.z - cz) > 40);
    for (const [id, kind, hp, dx, dz] of set) {
      const x = cx + dx, z = cz + dz;
      st.resources.push({ id, kind, x, y: tf.heightAt(x, z), z, hp, maxHp: 10, respawn: 9999 });
    }
    const p = st.player.position;
    p.x = cx - 2; p.z = cz + 4; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = cx - 12; st.companion.z = cz + 12; }
    const j = st.companions?.jacqueline; if (j) { j.x = cx - 13; j.z = cz + 11; }
    for (const a of st.animals ?? []) if (Math.hypot(a.x - cx, a.z - cz) < 25) { a.x = cx + 40; a.z = cz + 40; }
  }, SET);
  await o.page.waitForTimeout(1500);
  return o;
}

const stats = (page: Page) => page.evaluate(() => (window as unknown as { __tfWorkTrace?: WT }).__tfWorkTrace?.stats ?? null);
/** Pieces lying within `r` m of a node, per shape, read from the instanced meshes themselves. */
const around = (page: Page, id: string, r = 1.7) => page.evaluate(([id, r]) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const n = tf.state.resources.find((x: { id: string }) => x.id === id);
  const out: Record<string, number> = {};
  tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!o.isInstancedMesh || !String(o.name).startsWith('work-trace:')) return;
    const m = new o.matrixWorld.constructor();
    let c = 0;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const e = m.elements;
      if (Math.hypot(e[12] - n.x, e[14] - n.z) <= (r as number)) c++;
    }
    out[o.name.slice(11)] = c;
  });
  return out;
}, [id, r] as const);

const view = (page: Page, eye: [number, number, number], at: [number, number, number]) =>
  page.evaluate(([e, a]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const cx = st.camp.x + 3, cz = st.camp.z + 3, y = tf.heightAt(cx, cz);
    tf.camAt([cx + e[0], y + e[1], cz + e[2]], [cx + a[0], y + a[1], cz + a[2]]);
  }, [eye, at] as const);

test('GFX-21: chips, flakes and stems around worked nodes; a real chop adds chips; ?worktrace=0 draws none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const s = await stats(page);
  expect(s).not.toBeNull();
  const light = await around(page, 'gfx21-tree-light');
  const cleared = await around(page, 'gfx21-tree-cleared');
  expect(light.chip).toBeGreaterThanOrEqual(2);
  expect(cleared.chip).toBeGreaterThan(light.chip!);
  expect((await around(page, 'gfx21-stone')).flake).toBeGreaterThanOrEqual(4);
  expect((await around(page, 'gfx21-fiber', 1)).stem).toBeGreaterThanOrEqual(4);
  const carcass = await around(page, 'gfx21-carcass', 0.9);
  expect((carcass.chip ?? 0) + (carcass.flake ?? 0) + (carcass.stem ?? 0)).toBe(0); // no gore, no debris
  expect((await around(page, 'gfx21-fresh', 0.9)).flake ?? 0).toBe(0); // untouched: nothing

  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await view(page, [0.2, 1.6, -0.4], [1.8, 0.1, -2.5]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'docs/shots/gfx21-tree-chips.png' });
  await view(page, [1.2, 1.4, -1.6], [-0.4, 0.05, -3.2]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'docs/shots/gfx21-rock-flakes.png' });

  // a real chop: stand at the light tree with an axe and hold E; its hp falls and chips are added
  const before = (await around(page, 'gfx21-tree-light')).chip!;
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const t = st.resources.find((x: { id: string }) => x.id === 'gfx21-tree-light');
    t.hp = 6;
    const p = st.player.position;
    p.x = t.x + 1.1; p.z = t.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (!st.inventory.some((r: { id: string }) => r.id === 'axe')) st.inventory.push({ id: 'axe', qty: 1, uid: 'gfx21-axe', g: 1 });
    st.hotbar = ['axe', null, null, null, null];
    st.hotbarIndex = 0;
  });
  await page.keyboard.down('KeyE');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.resources.find((x: { id: string }) => x.id === 'gfx21-tree-light')!.hp <= 3, null, { timeout: 60_000 }).catch(() => null);
  await page.keyboard.up('KeyE');
  const hp = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.resources.find((x: { id: string }) => x.id === 'gfx21-tree-light')!.hp);
  await page.waitForTimeout(800);
  const after = (await around(page, 'gfx21-tree-light')).chip!;
  console.log(`GFX21 real chop: hp 8 → ${hp}, chips ${before} → ${after}`);
  expect(hp).toBeLessThan(8);
  expect(after).toBeGreaterThan(before);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&worktrace=0');
  const none = await off.page.evaluate(() => {
    let n = 0;
    (window as unknown as { __tf: TF }).__tf.scene.traverse((o: { name?: string }) => { if (String(o.name).startsWith('work-trace:')) n++; });
    return n;
  });
  expect(none).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
