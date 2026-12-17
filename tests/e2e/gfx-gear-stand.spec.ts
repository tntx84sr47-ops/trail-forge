import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-38 the armour stand at home, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A built crate beside the camp. A
 * full set of worn gear (hat, vest, trousers, gloves, boots, bag) and an axe go into it with the real containerPut by UID:
 * a wooden dummy stands beside the crate wearing the set (the hero's own worn-gear meshes), on another side than the GFX-37
 * tool rack with the axe. A real containerTake of the vest undresses that piece. ?gearstand=0: no stand. SwiftShader: not
 * an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type GS = { crate: string | null; pieces: { slot: string; id: string }[]; at3: { x: number; z: number; ry: number } | null; count(): number; forced: boolean | null };
type HR = { at3: { x: number; z: number; ry: number } | null; count(): number; forced: boolean | null };
const UID = 'gfx38-crate';
const TOOLS = [
  { id: 'cloth_hat', uid: 'gfx38-hat', qty: 1, g: 1 },
  { id: 'hide_vest', uid: 'gfx38-vest', qty: 1, g: 2 },
  { id: 'hide_pants', uid: 'gfx38-pants', qty: 1 },
  { id: 'leather_gloves', uid: 'gfx38-gloves', qty: 1 },
  { id: 'trail_boots', uid: 'gfx38-boots', qty: 1, dur: 0 },
  { id: 'ranger_bag', uid: 'gfx38-bag', qty: 1 },
  { id: 'axe', uid: 'gfx38-axe', qty: 1, g: 2 },
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(({ uid, tools }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe)
    st.builds.push({ uid, id: 'crate', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: 0, owner: st.activeId, access: 'family', store: { slots: [{ id: 'plank', qty: 8 }] } });
    const p = st.player.position;
    p.x = x0 + 0.6; p.z = z0 + 1.2; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 + 25; c.z = z0 + 25; }
    if (st.companion) { st.companion.x = x0 + 24; st.companion.z = z0 + 26; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 - 22; q.z = z0 + 20; }
    for (const t of tools) st.inventory.push({ ...t });
    (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.forced = true; // over the decor budget on SwiftShader
    (window as unknown as { __tfGearStand: GS }).__tfGearStand.forced = true;
    const g = (window as unknown as { __tfGoods?: { forced: boolean | null } }).__tfGoods; if (g) g.forced = true;
    return { x0, z0 };
  }, { uid: UID, tools: TOOLS });
  await o.page.waitForTimeout(1000);
  return { ...o, ...at };
}
const put = (page: Page) => page.evaluate(({ uid, tools }) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  for (const t of tools) tf.command({ type: 'containerPut', uid, item: t.id, qty: 1, itemUid: t.uid, txId: `gfx38-put-${t.uid}` });
  const b = tf.state.builds.find((x: { uid: string }) => x.uid === uid);
  return (b.store.slots as { uid?: string }[]).filter((s) => s.uid?.startsWith('gfx38-')).length;
}, { uid: UID, tools: TOOLS });
const drawn = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as { __tfGearStand: GS }).__tfGearStand;
  const r = (window as unknown as { __tfHomeRack: HR }).__tfHomeRack;
  return { crate: g.crate, ids: g.pieces.map((x) => `${x.slot}:${x.id}`), n: g.count(), at: g.at3, rack: r.at3, tools: r.count() };
});

test('GFX-38: worn gear put in a crate dresses a dummy beside it, apart from the tool rack; take the vest → undressed; ?gearstand=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await drawn(page)).n).toBe(0); // goods only: no stand

  expect(await put(page)).toBe(7);
  await page.waitForFunction(() => (window as unknown as { __tfGearStand: GS }).__tfGearStand.count() === 6, null, { timeout: 10_000 });
  const d = await drawn(page);
  console.log('GFX-38 stand', JSON.stringify(d));
  expect(d.crate).toBe(UID);
  expect(d.ids).toEqual(['head:cloth_hat', 'chest:hide_vest', 'legs:hide_pants', 'hands:leather_gloves', 'feet:trail_boots', 'bag:ranger_bag']);
  expect(d.tools).toBe(1);
  expect(Math.hypot(d.at!.x - d.rack!.x, d.at!.z - d.rack!.z)).toBeGreaterThan(0.9);

  // Shot: the dummy face-on from its front, the crate and rack beside it.
  await page.evaluate(({ at, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0 - 14; p.z = z0 - 14; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = st.companions?.jacqueline; if (j) { j.x = x0 - 18; j.z = z0 - 12; }
    const fx = Math.sin(at.ry), fz = Math.cos(at.ry); // the dummy's front
    const ex = at.x + fx * 3.3 + fz * 1.1, ez = at.z + fz * 3.3 - fx * 1.1;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.45, ez], [at.x - fz * 0.5, tf.heightAt(at.x, at.z) + 1.2, at.z + fx * 0.5]);
  }, { at: d.at!, x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx38-gear-stand.png' });

  // The vest is taken back with the real command: five pieces left on the dummy.
  await page.evaluate(({ uid, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position; p.x = x0 + 0.6; p.z = z0 + 1.2;
    tf.command({ type: 'containerTake', uid, item: 'hide_vest', qty: 1, itemUid: 'gfx38-vest', txId: 'gfx38-take' });
  }, { uid: UID, x0, z0 });
  await page.waitForFunction(() => (window as unknown as { __tfGearStand: GS }).__tfGearStand.count() === 5, null, { timeout: 10_000 });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&gearstand=0');
  expect(await put(off.page)).toBe(7);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfGearStand: GS }).__tfGearStand.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
