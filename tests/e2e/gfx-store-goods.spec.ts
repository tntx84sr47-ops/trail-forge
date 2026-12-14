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
