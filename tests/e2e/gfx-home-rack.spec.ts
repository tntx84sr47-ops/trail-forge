import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-37 your tools on the rack at home, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A built crate beside the camp.
 * Three tools go into it with the real containerPut by UID (an axe, a pick, a broken sickle): a small rack stands beside
 * the crate and they hang on it, the broken one first with a red repair tag. Goods in the same crate stay on its lid.
 * A real containerTake takes the axe back: one tool fewer. ?toolrack=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HR = { crate: string | null; items: { id: string; broken: boolean }[]; at3: { x: number; z: number; ry: number } | null; count(): number; tagCount(): number; forced: boolean | null };
const UID = 'gfx37-crate';
const TOOLS = [
  { id: 'axe', uid: 'gfx37-axe', qty: 1, g: 3, dur: 200 },
  { id: 'pick', uid: 'gfx37-pick', qty: 1, g: 1 },
  { id: 'sickle', uid: 'gfx37-sickle', qty: 1, g: 0, dur: 0 },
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
    const g = (window as unknown as { __tfGoods?: { forced: boolean | null } }).__tfGoods; if (g) g.forced = true;
    return { x0, z0 };
  }, { uid: UID, tools: TOOLS });
  await o.page.waitForTimeout(1000);
  return { ...o, ...at };
}
const put = (page: Page) => page.evaluate(({ uid, tools }) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  for (const t of tools) tf.command({ type: 'containerPut', uid, item: t.id, qty: 1, itemUid: t.uid, txId: `gfx37-put-${t.uid}` });
  const b = tf.state.builds.find((x: { uid: string }) => x.uid === uid);
  return (b.store.slots as { uid?: string }[]).filter((s) => s.uid?.startsWith('gfx37-')).length;
}, { uid: UID, tools: TOOLS });
const drawn = (page: Page) => page.evaluate(() => {
  const r = (window as unknown as { __tfHomeRack: HR }).__tfHomeRack;
  return { crate: r.crate, ids: r.items.map((x) => `${x.id}${x.broken ? '!' : ''}`), n: r.count(), tags: r.tagCount(), at: r.at3 };
});

test('GFX-37: tools put in a crate hang on a rack beside it, broken one tagged; take one → fewer; ?toolrack=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  expect((await drawn(page)).n).toBe(0); // goods only: no rack

  expect(await put(page)).toBe(3);
  await page.waitForFunction(() => (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.count() === 3, null, { timeout: 10_000 });
  const d = await drawn(page);
  console.log('GFX-37 rack', JSON.stringify(d));
  expect(d.crate).toBe(UID);
  expect(d.ids).toEqual(['sickle!', 'axe', 'pick']);
  expect(d.tags).toBe(1);
  expect(Math.hypot(d.at!.x - x0, d.at!.z - z0)).toBeGreaterThan(0.6);

  // Shot: the crate with its plank heap and the rack beside it, from the front.
  await page.evaluate(({ at, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position; p.x = x0 - 14; p.z = z0 - 14; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = st.companions?.jacqueline; if (j) { j.x = x0 - 18; j.z = z0 - 12; }
    // The rack's bar runs along the crate side: look at it face-on from outside, the crate behind-left.
    const ox = Math.cos(at.ry - Math.PI / 2), oz = -Math.sin(at.ry - Math.PI / 2);
    const cx = at.x - ox * 0.35, cz = at.z - oz * 0.35;
    const ex = at.x + ox * 1.9 + oz * 0.5, ez = at.z + oz * 1.9 - ox * 0.5;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.1, ez], [cx, tf.heightAt(cx, cz) + 0.8, cz]);
  }, { at: d.at!, x0, z0 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx37-home-rack.png' });

  // The axe is taken back with the real command: two tools left, the tag stays on the sickle.
  await page.evaluate(({ uid, x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position; p.x = x0 + 0.6; p.z = z0 + 1.2;
    tf.command({ type: 'containerTake', uid, item: 'axe', qty: 1, itemUid: 'gfx37-axe', txId: 'gfx37-take' });
  }, { uid: UID, x0, z0 });
  await page.waitForFunction(() => (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.count() === 2, null, { timeout: 10_000 });
  expect((await drawn(page)).tags).toBe(1);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&toolrack=0');
  expect(await put(off.page)).toBe(3);
  await off.page.waitForTimeout(1000);
  expect(await off.page.evaluate(() => (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
