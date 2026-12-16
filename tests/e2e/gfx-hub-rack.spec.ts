import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-27 the hub rack: gear for sale, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). At the first village (always an
 * exchange hub) five tools are listed as real gear lots (lotList: a legendary axe, a worn pick, a bow, a hammer and a
 * sickle). They hang on the rack at the end of the GFX-26 table, newest first, each with its own grade / wear look; a
 * real lotCancel takes one down. ?hubrack=0: nothing drawn. SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HR = { hub: string | null; items: { lot: string; id: string; g: number; cond: number }[]; at3: { x: number; z: number } | null; count(): number; forced: boolean | null };

const TOOLS = [
  { id: 'sickle', uid: 'gfx27-sickle', g: 1 },
  { id: 'hammer', uid: 'gfx27-hammer', g: 2 },
  { id: 'bow', uid: 'gfx27-bow', g: 3 },
  { id: 'pick', uid: 'gfx27-pick', g: 0, worn: true },
  { id: 'axe', uid: 'gfx27-axe', g: 4 },
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const hub = await o.page.evaluate((tools) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const v = st.villages[0];
    const p = st.player.position;
    p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const t of tools) st.inventory.push({ id: t.id, qty: 1, uid: t.uid, g: t.g, ...(t.worn ? { dur: 5 } : {}) });
    for (const k of ['__tfHubRack', '__tfHubStall']) (window as unknown as Record<string, { forced: boolean | null }>)[k].forced = true; // over the decor budget on SwiftShader
    return v.id as string;
  }, TOOLS);
  await o.page.waitForTimeout(1200);
  return { ...o, hub };
}
const rack = (page: Page) => page.evaluate(() => {
  const r = (window as unknown as { __tfHubRack: HR }).__tfHubRack;
  return { hub: r.hub, items: r.items, at3: r.at3, n: r.count() };
});

test('GFX-27: listed gear lots hang on the hub rack with their own look, a cancel takes one down; ?hubrack=0 none', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, hub } = await setup('?gpu=1');
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });

  const before = await rack(page);
  expect(before.hub).toBe(hub); // the rack stands at the hub even when nothing is listed
  const listed = await page.evaluate(({ hub, tools }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    for (const t of tools) {
      tf.state.simTime += 1; // distinct listing times: newest first is well defined
      tf.command({ type: 'lotList', villageId: hub, uid: t.uid, price: 120, txId: `gfx27-${t.uid}` });
    }
    return (tf.state.market?.book?.lots ?? []).filter((l: { pid: string; v: string }) => l.pid === tf.state.activeId && l.v === hub).length;
  }, { hub, tools: TOOLS });
  expect(listed).toBe(5);
  await page.waitForFunction(() => (window as unknown as { __tfHubRack: HR }).__tfHubRack.count() >= 5, null, { timeout: 10_000 });
  const full = await rack(page);
  // Newest first: the axe was listed last.
  expect(full.items.slice(0, 5).map((r) => r.id)).toEqual(['axe', 'pick', 'bow', 'hammer', 'sickle']);
  expect(full.items[0].g).toBe(4);
  expect(full.items[1].cond).toBeLessThan(0.2); // the worn pick keeps its wear on the rack

  // Shot: in front of the rack, a little to the side, the table beside it.
  await page.evaluate((at) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const s = (window as unknown as { __tfHubStall: { stalls: { tx: number; tz: number; x: number; z: number }[] } }).__tfHubStall.stalls[0];
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1;
    const ex = at.x + (dx / d) * 1.9, ez = at.z + (dz / d) * 1.9;
    if (st.companion) { st.companion.x = at.x + 30; st.companion.z = at.z + 30; }
    const j = st.companions?.jacqueline; if (j) { j.x = at.x + 31; j.z = at.z + 29; }
    const p = st.player.position; p.x = at.x + (dx / d) * 8 + 4; p.z = at.z + (dz / d) * 8 + 4;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.55, ez], [at.x, tf.heightAt(at.x, at.z) + 1.05, at.z]);
  }, full.at3!);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx27-hub-rack.png' });

  // A real cancel takes the axe down (it goes to the seller's gear box at the hub, never deleted).
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const l = tf.state.market.book.lots.find((x: { row: { uid: string } }) => x.row.uid === 'gfx27-axe');
    tf.command({ type: 'lotCancel', id: l.id, txId: 'gfx27-cancel' });
  });
  await page.waitForFunction(() => !(window as unknown as { __tfHubRack: HR }).__tfHubRack.items.some((r) => r.id === 'axe'), null, { timeout: 10_000 });
  expect((await rack(page)).n).toBe(full.n - 1);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&hubrack=0');
  await off.page.waitForTimeout(800);
  expect(await off.page.evaluate(() => (window as unknown as { __tfHubRack: HR }).__tfHubRack.count())).toBe(0);
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
