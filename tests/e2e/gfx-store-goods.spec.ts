import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-7 goods on crates at 956x440 on the iPhone path (iPhone UA, ?gpu=1). Three crates by the player: wood + stone,
 * ingots + bricks + planks, food. One page, the same frame with the goods hidden and shown (in-page A/B), shots to
 * docs/shots. Checks: pieces follow the contents (empty crate → none, emptied crate → its heap goes), at most 4 extra
 * draw calls, no WebGL errors, ?goods=0 leaves nothing. SwiftShader renders it: not an iPhone FPS claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[], at: number[]): void; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Goods = { forced: boolean | null; counts(): Record<string, number> };

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = 243; p.z = -195; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const crate = (uid: string, dx: number, dz: number, rot: number, slots: unknown[]) => {
      const x = p.x + dx, z = p.z + dz;
      st.builds = (st.builds || []).filter((b: { uid: string }) => b.uid !== uid);
      st.builds.push({ uid, id: 'crate', mat: 'wood', x, y: tf.heightAt(x, z), z, rot, owner: st.activeId, access: 'public', store: { slots } });
    };
    crate('gfx7a', 2.2, 0.6, 0.2, [{ id: 'wood', qty: 60 }, { id: 'stone', qty: 12 }]);
    crate('gfx7b', 2.4, -0.9, -0.3, [{ id: 'ingot', qty: 9 }, { id: 'brick', qty: 20 }, { id: 'plank', qty: 4 }]);
    crate('gfx7c', 1.0, -1.9, 0.5, [{ id: 'flour', qty: 6 }, { id: 'vegetables', qty: 10 }, { id: 'axe', qty: 1, g: 2, dur: 50 }]);
    crate('gfx7d', 0.6, 1.9, 0, []);
  });
  return { browser, page, errors };
}

const look = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position;
    tf.camAt([p.x - 1.4, p.y + 2.6, p.z + 0.2], [p.x + 2.0, p.y + 0.6, p.z - 0.4]);
  });

const counts = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as { __tfGoods: Goods }).__tfGoods.counts());
const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);

test('GFX-7: crates show their goods; follow the contents; ≤ 4 instanced draws; ?goods=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await open('?gpu=1');
  await look(page);
  await page.waitForTimeout(2500);
  const out: Record<string, unknown> = {};
  const calls: Record<string, number> = {};
  for (const [tag, f] of [['off', false], ['on', true]] as const) {
    await page.evaluate((ff) => { (window as unknown as { __tfGoods: Goods }).__tfGoods.forced = ff; }, f);
    await look(page);
    await page.waitForTimeout(700);
    calls[tag] = await page.evaluate(() => (window as unknown as { __tf: { sceneInfo(): { drawCalls: number } } }).__tf.sceneInfo().drawCalls);
    await page.screenshot({ path: `docs/shots/gfx7-goods-${tag}-956x440.png` });
  }
  const on = await counts(page);
  out.counts = on;
  out.calls = calls;
  // wood 60 + stone 12 → logs + stones; ingot/brick/plank → blocks; flour + vegetables → sacks; the axe is not drawn.
  expect(on.log).toBeGreaterThanOrEqual(5);
  expect(on.stone).toBeGreaterThanOrEqual(1);
  expect(on.block).toBeGreaterThanOrEqual(6);
  expect(on.sack).toBeGreaterThanOrEqual(2);
  // Draw calls between two frames are noisy in SwiftShader (fauna, governor); the bound is structural: ≤ 4 instanced meshes.
  const draws = await page.evaluate(() => (window as unknown as { __tfGoods: { group: { children: { visible: boolean }[] } } }).__tfGoods.group.children.filter((c) => c.visible).length);
  out.draws = draws;
  expect(draws).toBeLessThanOrEqual(4);
  // Empty the wood crate: its logs go, the others stay.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.builds.find((b: { uid: string }) => b.uid === 'gfx7a').store.slots = [];
  });
  await page.waitForTimeout(600);
  const after = await counts(page);
  out.after = after;
  expect(after.log).toBe(0);
  expect(after.block).toBe(on.block);
  await page.evaluate(() => { (window as unknown as { __tfGoods: Goods }).__tfGoods.forced = null; });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&goods=0');
  await look(off.page);
  await off.page.waitForTimeout(1500);
  out.offCounts = await counts(off.page);
  expect(total(out.offCounts as Record<string, number>)).toBe(0);
  await off.browser.close();
  console.log('GFX7', JSON.stringify(out));
});

type B = { uid: string; x: number; z: number; rot: number; side: number };
const yardView = async (page: import('@playwright/test').Page, w: B) => {
  await page.evaluate((w) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position;
    p.x = w.x + 1; p.z = w.z + 1; p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, w);
  await page.waitForTimeout(400);
  const c = await pile(page);
  await page.evaluate(([w, cx, cz]) => {
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const tf = (window as unknown as { __tf: TF }).__tf;
    // Look at the pile from the free direction (eye farthest from every building), 6 m out, 3.4 m up.
    let best = [0, 0], bestD = -1;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, ex = cx + Math.cos(a) * 6, ez = cz + Math.sin(a) * 6;
      const d = Math.min(...tf.state.builds.map((b: { x: number; z: number }) => Math.hypot(b.x - ex, b.z - ez)));
      if (d > bestD) { bestD = d; best = [ex, ez]; }
    }
    void w;
    const gy = tf.heightAt(cx, cz);
    const p = tf.state.player.position;
    // The hero stands behind the camera (not in the shot); the one-off install toast is closed.
    p.x = best[0]! + (best[0]! - cx) * 0.4; p.z = best[1]! + (best[1]! - cz) * 0.4; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const e of [...document.querySelectorAll('body *')]) {
      if (/Install the game|Установите игру/.test(e.textContent ?? '') && ![...e.children].some((c) => /Install the game|Установите игру/.test(c.textContent ?? ''))) {
        (e.closest('[class*=toast],[class*=tip],[role=status],[role=alert]') ?? e.parentElement ?? e).remove();
        break;
      }
    }
    tf.camAt([best[0]!, gy + 3.4, best[1]!], [cx, gy + 0.4, cz]);
  }, [w, c.cx, c.cz] as const);
};
/** Largest gap between a piece and the terrain under it, and the pieces' centre. */
function pile(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const g = (window as unknown as { __tfGoods: { group: { children: { count: number; instanceMatrix: { array: ArrayLike<number> } }[] } } }).__tfGoods.group;
    let worst = 0, sx = 0, sz = 0, n = 0;
    for (const mesh of g.children) {
      const a = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) {
        const x = a[i * 16 + 12]!, y = a[i * 16 + 13]!, z = a[i * 16 + 14]!;
        worst = Math.max(worst, Math.abs(y - tf.heightAt(x, z)));
        sx += x; sz += z; n++;
      }
    }
    return { worst, cx: sx / Math.max(1, n), cz: sz / Math.max(1, n), n };
  });
}

test('GFX-8: the village stock lies by the hearth, then by the finished warehouse; on the ground; render creates no store', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await open('?gpu=1');
  const info = await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.builds = st.builds.filter((b: { uid: string }) => !b.uid.startsWith('gfx7'));
    for (const v of st.villages) {
      const wh = v.buildings.find((x: { type: string; stage: string }) => x.type === 'warehouse' && x.stage !== 'done');
      const he = v.buildings.find((x: { type: string; stage: string }) => x.type === 'hearth' && x.stage === 'done');
      if (!wh || !he) continue;
      Object.assign(v.stock, { wood: 60, stone: 25, fiber: 12, food: 40, hide: 6, goods: 4 });
      return { village: v.id, hearth: { uid: he.id, x: he.x, z: he.z, rot: he.rot, side: 2.9 }, wh: { uid: wh.id, x: wh.x, z: wh.z, rot: wh.rot, side: 3.4 }, hadStore: 'store' in wh };
    }
    return null;
  });
  expect(info, 'a village with a finished hearth and an unfinished warehouse').not.toBeNull();
  const out: Record<string, unknown> = { info };
  await yardView(page, info!.hearth);
  await page.waitForTimeout(2500);
  for (const [tag, f] of [['off', false], ['on', true]] as const) {
    await page.evaluate((ff) => { (window as unknown as { __tfGoods: Goods }).__tfGoods.forced = ff; }, f);
    await yardView(page, info!.hearth);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `docs/shots/gfx8-hearth-${tag}-956x440.png` });
  }
  const c = await counts(page);
  const atHearth = await pile(page);
  out.hearth = { c, atHearth };
  expect(total(c)).toBeGreaterThanOrEqual(13);
  expect(c.log).toBeGreaterThanOrEqual(1);
  expect(c.sack).toBeGreaterThanOrEqual(1);
  expect(atHearth.worst).toBeLessThan(0.6);
  expect(Math.hypot(atHearth.cx - info!.hearth.x, atHearth.cz - info!.hearth.z)).toBeLessThan(4.5);

  // The warehouse is finished: the pile moves beside it.
  await page.evaluate((id) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    for (const v of st.villages) for (const vb of v.buildings) if (vb.id === id) vb.stage = 'done';
    for (const b of st.builds) if (b.uid === id) b.stage = 'done';
  }, info!.wh.uid);
  await yardView(page, info!.wh);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/gfx8-warehouse-on-956x440.png' });
  const atWh = await pile(page);
  out.warehouse = atWh;
  expect(atWh.n).toBe(atHearth.n);
  expect(atWh.worst).toBeLessThan(0.6);
  expect(Math.hypot(atWh.cx - info!.wh.x, atWh.cz - info!.wh.z)).toBeLessThan(5);
  expect(Math.hypot(atWh.cx - info!.hearth.x, atWh.cz - info!.hearth.z)).toBeGreaterThan(3);
  const created = await page.evaluate((uid) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    for (const v of st.villages) for (const vb of v.buildings) if (vb.id === uid) return 'store' in vb;
    return null;
  }, info!.wh.uid);
  if (!info!.hadStore) expect(created, 'drawing the yard must not create a store on the village building').toBe(false);
  await page.evaluate(() => { (window as unknown as { __tfGoods: Goods }).__tfGoods.forced = null; });
  expect(errors).toEqual([]);
  await browser.close();
  console.log('GFX8', JSON.stringify(out));
});
