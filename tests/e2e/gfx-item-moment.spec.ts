import { test, expect, type Page } from '@playwright/test';
import { cleanUi, heroFront, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-22 item moments in the world, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A worn axe in hand at a
 * workbench: a REAL `repairItem` makes sparks rise from the hands and a glint run along the axe; then a REAL chop with
 * the E key breaks a nearly worn axe: chips / metal bits and a dull puff at the hands. Another member's repair toast is
 * not drawn on my hands. ?itemfx=0: nothing. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type IM = { stats: { repairs: number; breaks: number; glints: number; flashes: number; last: string }; active: { glint: boolean; flash: boolean } };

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
    st.builds.push({ uid: 'gfx22_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: tf.heightAt(p.x + 1.5, p.z), z: p.z, rot: 0 });
    for (const [id, n] of [['wood', 30], ['scrap', 30]] as const) {
      const row = st.inventory.find((r: { id: string; uid?: string }) => r.id === id && !r.uid);
      if (row) row.qty = n;
      else st.inventory.push({ id, qty: n });
    }
    st.inventory.push({ id: 'axe', qty: 1, uid: 'gfx22-axe', g: 2, dur: 6 });
    tf.command({ type: 'equipTool', uid: 'gfx22-axe' });
    st.hotbar = ['axe', null, null, null, null];
    st.hotbarIndex = 0;
  });
  await o.page.waitForTimeout(1500);
  return o;
}

/** Side view of the hero's hands: from the right of the held-tool socket, slightly in front and above. */
const handsView = (page: Page, k = 1) => page.evaluate((k) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  let socket: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  tf.scene.traverse((o: any) => { if (o.name === 'hero-held-tool' && !socket) socket = o; }); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!socket) return false;
  const p = new socket.position.constructor();
  socket.getWorldPosition(p);
  const yaw = tf.state.player.yaw ?? 0;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  tf.camAt([p.x + (fx * 1.1 - rx * 0.9) * k, p.y + 0.35 * k, p.z + (fz * 1.1 - rz * 0.9) * k], [p.x, p.y - 0.05 * k, p.z]);
  return true;
}, k);

const im = (page: Page) => page.evaluate(() => {
  const m = (window as unknown as { __tfItemMoment?: IM }).__tfItemMoment;
  return m ? { stats: { ...m.stats }, active: m.active } : null;
});
const glintOnTool = (page: Page) => page.evaluate(() => {
  let on = false;
  // the glint is visible and sits in the hero's hand: within 0.6 m of the held-tool socket
  const tf = (window as unknown as { __tf: TF }).__tf;
  let socket: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  tf.scene.traverse((o: any) => { if (o.name === 'hero-held-tool' && !socket) socket = o; }); // eslint-disable-line @typescript-eslint/no-explicit-any
  tf.scene.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (o.name !== 'item-glint' || !o.visible || !socket) return;
    const a = new o.position.constructor(), b = new o.position.constructor();
    o.getWorldPosition(a); socket.getWorldPosition(b);
    if (a.distanceTo(b) < 0.6) on = true;
  });
  return on;
});

test('GFX-22: a real repair glints and sparks at the hands, a real break snaps with bits and a puff; ?itemfx=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await heroFront(page, 1.6, 1.3, 0.9, 0.7);
  await page.waitForTimeout(800);

  // another member's repair toast: not on my hands
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    (window as any).__tfItemMoment.handle({ type: 'toast', key: 'toast.repaired', args: { item: 'axe' }, pid: 'someone-else' }, tf.state.activeId, () => {}); // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  expect((await im(page))!.stats.repairs).toBe(0);

  // a REAL repair at the workbench (the glint is held mid-sweep for the shot via the QA freeze)
  const dur = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    (window as any).__tfItemMoment.freezeAt = 0.3; // eslint-disable-line @typescript-eslint/no-explicit-any
    tf.command({ type: 'repairItem', uid: 'gfx22-axe', txId: 'gfx22-r1' });
    return tf.state.inventory.find((r: { uid?: string }) => r.uid === 'gfx22-axe')?.dur;
  });
  expect(dur).toBeGreaterThan(6);
  await page.waitForFunction(() => ((window as unknown as { __tfItemMoment?: IM }).__tfItemMoment?.stats.repairs ?? 0) >= 1, null, { timeout: 10_000 });
  const r = await im(page);
  expect(r!.stats.last).toBe('repair:axe:metal');
  expect(r!.stats.glints).toBe(1);
  expect(await glintOnTool(page)).toBe(true);
  expect(await handsView(page)).toBe(true);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/gfx22-repair-glint.png' });
  await page.evaluate(() => { (window as any).__tfItemMoment.freezeAt = null; }); // eslint-disable-line @typescript-eslint/no-explicit-any
  await page.waitForFunction(() => !(window as unknown as { __tfItemMoment: IM }).__tfItemMoment.active.glint, null, { timeout: 20_000 });
  expect(await glintOnTool(page)).toBe(false); // the strip is removed after its sweep

  // a REAL break: one use left, chop a tree with E
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.inventory.find((r: { uid?: string }) => r.uid === 'gfx22-axe').dur = 1;
    (window as any).__tfItemMoment.freezeAt = 0.1; // eslint-disable-line @typescript-eslint/no-explicit-any
    st.builds = st.builds.filter((x: { uid: string }) => x.uid !== 'gfx22_wb'); // the bench is not needed to chop (and blocks the view)
    const p = st.player.position;
    const x = p.x + 1.1, z = p.z;
    st.resources.push({ id: 'gfx22-tree', kind: 'tree', x, y: tf.heightAt(x, z), z, hp: 500, maxHp: 500, respawn: 9999 });
    st.player.yaw = Math.atan2(x - p.x, z - p.z);
  });
  await page.keyboard.down('KeyE');
  await page.waitForFunction(() => ((window as unknown as { __tfItemMoment?: IM }).__tfItemMoment?.stats.breaks ?? 0) >= 1, null, { timeout: 60_000, polling: 50 });
  await page.keyboard.up('KeyE');
  const b = await im(page);
  expect(b!.stats.last).toBe('break:axe:metal');
  expect(b!.stats.flashes).toBe(1);
  expect(b!.active.flash).toBe(true);
  const kept = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { uid?: string }) => r.uid === 'gfx22-axe'));
  expect(kept).toBeTruthy(); // broken gear is never deleted
  expect(kept.dur).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&itemfx=0');
  await off.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'repairItem', uid: 'gfx22-axe', txId: 'gfx22-r2' }));
  await off.page.waitForTimeout(800);
  expect(await im(off.page)).toBeNull();
  expect(await glintOnTool(off.page)).toBe(false);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
