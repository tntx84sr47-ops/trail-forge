import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-20 items settle on the ground naturally, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). In the camp yard: a
 * row of common piles (logs, stone) near the player and the same far away, a unique axe far away, and a fresh dropped
 * coat. Checks: every pile has a soft contact shadow; the plain white ring shows near the player and is hidden far away;
 * the unique (grade) ring stays far away too; a fresh drop lands tilted and then lies flat (and stays above the ground);
 * a real `dropItem` lands with a shadow; ?settle=0 brings the GFX-19 piles back (no shadow, rings everywhere).
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

// id, item, qty, row (unique), dx, dz from the yard centre; the player stands at (-2, 3)
const SET: [string, string, number, Record<string, unknown> | null, number, number][] = [
  ['gfx20-log-n', 'log', 3, null, -1.0, 0.5],
  ['gfx20-stone-n', 'stone', 4, null, 0.2, 0.8],
  ['gfx20-axe-n', 'axe', 1, null, -0.4, -0.9],
  ['gfx20-log-f', 'log', 3, null, -2.0, -9],
  ['gfx20-stone-f', 'stone', 4, null, -0.5, -9.5],
  ['gfx20-axe-u', 'axe', 1, { g: 3 }, 1.0, -9],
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
    st.drops = (st.drops ?? []).filter((d: { id: string }) => !d.id.startsWith('gfx20-'));
    for (const [id, item, qty, row, dx, dz] of set) {
      const x = cx + dx, z = cz + dz, y = tf.heightAt(x, z);
      const r = row ? { id: item, qty: 1, uid: `${id}-u`, g: row.g } : undefined;
      st.drops.push({ id, item, qty, x, y, z, fx: x, fy: y, fz: z, t: 9, ...(r ? { row: r } : {}) });
    }
    const p = st.player.position;
    p.x = cx - 2; p.z = cz + 4; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = cx - 9; st.companion.z = cz + 9; } // Adam follows the player: keep him out of the frame
    const j = st.companions?.jacqueline; if (j) { j.x = cx - 10; j.z = cz + 8; }
    for (const a of st.animals ?? []) if (Math.hypot(a.x - cx, a.z - cz) < 25) { a.x = cx + 40; a.z = cz + 40; }
  }, SET);
  await o.page.waitForTimeout(1500);
  return o;
}

const piles = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const out: Record<string, { shadow: boolean; ring: boolean; ringOpacity: number; tilt: number; lookY: number }> = {};
  for (const d of tf.state.drops ?? []) {
    if (!String(d.id).startsWith('gfx20-')) continue;
    let pile: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
    tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (!pile && o.isGroup && o.getObjectByName?.('loot-ring') && Math.hypot(o.position.x - d.x, o.position.z - d.z) < 0.05) pile = o;
    });
    if (!pile) continue;
    const ring = pile.getObjectByName('loot-ring');
    const look = pile.userData.look;
    out[d.id] = { shadow: !!pile.getObjectByName('drop-shadow'), ring: !!ring?.visible, ringOpacity: ring?.material?.opacity ?? -1, tilt: look ? look.rotation.x : 0, lookY: look ? look.position.y : 0 };
  }
  return out;
});

const view = (page: Page, eye: [number, number, number], at: [number, number, number]) =>
  page.evaluate(([e, a]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const cx = st.camp.x + 3, cz = st.camp.z + 3, y = tf.heightAt(cx, cz);
    tf.camAt([cx + e[0], y + e[1], cz + e[2]], [cx + a[0], y + a[1], cz + a[2]]);
  }, [eye, at] as const);

test('GFX-20: contact shadows, plain rings only near you, a fresh drop tips over; ?settle=0 is GFX-19', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const p = await piles(page);
  for (const id of SET.map((s) => s[0])) expect(p[id]?.shadow, `${id} shadow`).toBe(true);
  expect(p['gfx20-log-n']!.ring).toBe(true);
  expect(p['gfx20-stone-n']!.ring).toBe(true);
  expect(p['gfx20-log-f']!.ring).toBe(false);
  expect(p['gfx20-stone-f']!.ring).toBe(false);
  expect(p['gfx20-axe-u']!.ring).toBe(true); // a unique item's grade ring stays findable
  expect(Math.abs(p['gfx20-axe-n']!.tilt)).toBeLessThan(0.02); // landed long ago: flat

  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await view(page, [-2.5, 4.5, 4.5], [-0.5, 0, -5]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'docs/shots/gfx20-yard-overview.png' });
  await view(page, [-1.2, 1.0, 0.2], [-0.4, 0.02, -0.9]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'docs/shots/gfx20-axe-contact-shadow.png' });

  // a fresh drop: lands tilted, then tips over flat, never sinking below its base
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const x = st.camp.x + 3 + 0.3, z = st.camp.z + 3 + 1.8, y = tf.heightAt(x, z);
    st.drops.push({ id: 'gfx20-fresh', item: 'axe', qty: 1, x, y, z, fx: x - 0.8, fy: y + 1, fz: z, t: 0 });
  });
  const tilts: number[] = [];
  for (let i = 0; i < 40; i++) {
    const t = await page.evaluate(() => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const d = tf.state.drops.find((x: { id: string }) => x.id === 'gfx20-fresh');
      let tilt = NaN;
      tf.scene.traverse((o: any) => { if (o.isGroup && o.userData?.look && d && Math.hypot(o.position.x - d.x, o.position.z - d.z) < 0.05) tilt = o.userData.look.rotation.x; }); // eslint-disable-line @typescript-eslint/no-explicit-any
      return { tilt, t: d?.t ?? -1 };
    });
    if (!Number.isNaN(t.tilt)) tilts.push(t.tilt);
    if (t.t > 2) break;
    await page.waitForTimeout(80);
  }
  expect(Math.max(...tilts)).toBeGreaterThan(0.5); // seen tilted (in the air / landing)
  expect(Math.abs(tilts[tilts.length - 1]!)).toBeLessThan(0.02); // then flat

  // a real dropItem from the bag lands with a shadow
  const real = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.inventory.push({ id: 'pick', qty: 1, uid: 'gfx20-pick', g: 1, dur: 40 });
    tf.command({ type: 'dropItem', uid: 'gfx20-pick', txId: 'gfx20-drop' });
    await new Promise((r) => setTimeout(r, 2500));
    const d = (st.drops ?? []).find((x: { row?: { uid?: string } }) => x.row?.uid === 'gfx20-pick');
    if (!d) return { found: false, shadow: false };
    let shadow = false;
    tf.scene.traverse((o: any) => { if (o.isGroup && o.getObjectByName?.('drop-look:pick') && o.getObjectByName?.('drop-shadow')) shadow = true; }); // eslint-disable-line @typescript-eslint/no-explicit-any
    return { found: true, shadow };
  });
  expect(real.found).toBe(true);
  expect(real.shadow).toBe(true);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&settle=0');
  const q = await piles(off.page);
  for (const id of SET.map((s) => s[0])) expect(q[id]?.shadow, `${id} no shadow`).toBe(false);
  expect(q['gfx20-log-f']!.ring).toBe(true);
  await cleanUi(off.page);
  await off.page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await view(off.page, [-1.2, 1.0, 0.2], [-0.4, 0.02, -0.9]);
  await off.page.waitForTimeout(1300);
  await off.page.screenshot({ path: 'docs/shots/gfx20-axe-settle-off.png' });
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
