import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-43b what each ITEMS decor layer costs, on the iPhone path (iPhone UA, ?gpu=1, 956x440; draw counts are exact,
 * FPS is not judged). Two scenes, Low and High (real setQuality): the start camp with a broken bench, an open stall
 * with takings and a full personal crate beside it, and the first village (always an exchange hub). Every layer is
 * forced on, then for each layer its group is hidden and the frame rendered again in the same tick
 * (window.__tf.sceneInfo: main + shadow pass): the difference is exactly that layer's draws. Also its most draws (meshes
 * it owns). Writes docs/perf/gfx43-decor-draws.json; docs/perf/GFX-43-DECOR-DRAWS-2026-12-17.md is the table from it.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; sceneInfo(): { drawCalls: number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const LAYERS: [string, string][] = [
  ['station-broken', '__tfStationBroken'], ['crate-lock', '__tfCrateLock'], ['stall-till', '__tfStallTill'], ['freight-wait', '__tfFreightWait'],
  ['order-board', '__tfOrderBoard'], ['home-rack', '__tfHomeRack'], ['gear-stand', '__tfGearStand'], ['crate-full', '__tfCrateFull'],
  ['repair-fresh', '__tfRepairFresh'], ['work-yard', '__tfWorkYard'], ['store-goods', '__tfGoods'], ['hub-stall', '__tfHubStall'],
  ['hub-crates', '__tfHubCrates'], ['hub-wanted', '__tfHubWanted'], ['hub-rack', '__tfHubRack'], ['shop-awning', '__tfShopAwning'], ['price-slate', '__tfPriceSlate'],
];
type Row = { scene: string; q: string; total: number; decor: number; layers: Record<string, { now: number; max: number }> };

const measure = (page: Page) => page.evaluate((layers) => {
  const w = window as unknown as Record<string, { group: { visible: boolean; traverse(f: (o: { isMesh?: boolean }) => void): void }; forced: boolean | null } | undefined> & { __tf: TF };
  const total = w.__tf.sceneInfo().drawCalls;
  const out: Record<string, { now: number; max: number }> = {};
  for (const [name, key] of layers) {
    const l = w[key];
    if (!l) { out[name] = { now: -1, max: -1 }; continue; }
    let max = 0;
    l.group.traverse((o) => { if (o.isMesh) max++; });
    const was = l.group.visible;
    l.group.visible = false;
    const without = w.__tf.sceneInfo().drawCalls;
    l.group.visible = was;
    out[name] = { now: Math.max(0, total - without), max };
  }
  return { total, layers: out };
}, LAYERS);

const force = (page: Page) => page.evaluate((layers) => {
  const w = window as unknown as Record<string, { forced: boolean | null } | undefined>;
  for (const [, key] of layers) { const l = w[key]; if (l) l.forced = true; }
}, LAYERS);

test('GFX-43b: per-layer decor draws in camp and at the hub, Low and High', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await openPhone('?gpu=1');
  await hideOneOffs(page);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15;
    st.builds.push({ uid: 'gfx43b-bench', id: 'workbench', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', sdur: 0 });
    const p = st.player.position; p.x = x0 + 2; p.z = z0 - 1.6; p.y = tf.heightAt(p.x, p.z) + 0.1; // in reach for shopOpen
    st.builds.push({ uid: 'gfx43b-stall', id: 'crate', mat: 'wood', x: x0 + 2, y: tf.heightAt(x0 + 2, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', store: { slots: [{ id: 'bread', qty: 8 }, { id: 'cloth', qty: 5 }] } });
    tf.command({ type: 'shopOpen', uid: 'gfx43b-stall', name: 'Anna', txId: 'gfx43b-open' });
    const stall = st.builds.find((b: { uid: string }) => b.uid === 'gfx43b-stall');
    if (stall?.shop) stall.shop.till = 60;
    const slots = ['wood', 'stone', 'fiber', 'plank', 'rope', 'cloth', 'bread', 'meat', 'hide', 'ingot', 'scrap', 'flour'].map((id, i) => ({ id, qty: 30 - i }));
    st.builds.push({ uid: 'gfx43b-full', id: 'crate', mat: 'wood', x: x0 + 4, y: tf.heightAt(x0 + 4, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'personal', store: { slots } });
  });
  await force(page);
  const rows: Row[] = [];
  for (const scene of ['camp', 'hub'] as const) {
    if (scene === 'hub') {
      await page.evaluate(() => {
        const tf = (window as unknown as { __tf: TF }).__tf;
        const v = tf.state.villages[0];
        const p = tf.state.player.position; p.x = v.center.x; p.z = v.center.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
      });
    }
    for (const q of ['low', 'high'] as const) {
      await page.evaluate((q) => (window as unknown as { __tf: TF }).__tf.command({ type: 'setQuality', q }), q);
      await page.waitForTimeout(3500); // culling, LOD and the layers' 4× a second rebuild settle
      const m = await measure(page);
      const decor = Object.values(m.layers).reduce((s, l) => s + Math.max(0, l.now), 0);
      rows.push({ scene, q, total: m.total, decor, layers: m.layers });
      console.log('GFX-43b', scene, q, 'total', m.total, 'decor', decor, Object.entries(m.layers).filter(([, l]) => l.now > 0).map(([k, l]) => `${k}:${l.now}`).join(' '));
    }
  }
  for (const r of rows) for (const l of Object.values(r.layers)) expect(l.max).toBeGreaterThanOrEqual(0); // every layer is on the page
  const camp = rows.find((r) => r.scene === 'camp' && r.q === 'low')!;
  expect(camp.layers['station-broken']!.now).toBeGreaterThan(0);
  expect(camp.layers['stall-till']!.now).toBeGreaterThan(0);
  fs.writeFileSync(path.resolve('docs/perf/gfx43-decor-draws.json'), JSON.stringify({ date: '2026-12-17', path: '?gpu=1 956x440, iPhone UA, sceneInfo = main + shadow pass', rows }, null, 1) + '\n');
  expect(errors).toEqual([]);
  await browser.close();
});
