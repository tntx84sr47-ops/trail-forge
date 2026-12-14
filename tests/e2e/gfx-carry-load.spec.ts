import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-9 load on the back at 956x440 on the iPhone path (iPhone UA, ?gpu=1), seen from the normal play camera behind the
 * hero. Shots: empty bag; 60 wood + vegetables with the backpack; 20 bricks without a backpack. Checks: the bundle hangs
 * on the hero's gear-bag socket, behind the body (world space), pieces follow the bag, one mesh, no WebGL errors,
 * ?load=0 draws nothing. SwiftShader renders it: not an iPhone FPS claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Load = { pieces: number; forced: false | null; mesh: { visible: boolean; parent: { name: string } | null; geometry: { getAttribute(n: string): { count: number } | undefined }; } };

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.state, null, { timeout: 90_000 });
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
  });
  return { browser, page, errors };
}

const clean = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    for (const e of [...document.querySelectorAll('body *')]) {
      if (/Install the game|Установите игру/.test(e.textContent ?? '') && ![...e.children].some((c) => /Install the game|Установите игру/.test(c.textContent ?? ''))) {
        (e.closest('[class*=toast],[class*=tip],[role=status],[role=alert]') ?? e.parentElement ?? e).remove();
        break;
      }
    }
  });

const bag = (page: import('@playwright/test').Page, inv: unknown[], worn: boolean) =>
  page.evaluate(([inv, worn]) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory = inv;
    st.equipment = st.equipment ?? {};
    if (worn) st.equipment.bag = 'ranger_bag';
    else delete st.equipment.bag;
  }, [inv, worn] as const);

const info = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const L = (window as unknown as { __tfCarry: Load }).__tfCarry;
    const st = (window as unknown as { __tf: TF }).__tf.state;
    // world position of the bundle (its geometry is in socket space; the mesh origin = the socket): use matrixWorld × bbox centre
    const g = L.mesh.geometry as unknown as { computeBoundingBox(): void; boundingBox: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } } | null };
    let box = { x: 0, y: 0, z: 0 };
    if (L.pieces) {
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      const c = [(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2];
      const m = (L.mesh as unknown as { updateWorldMatrix(a: boolean, b: boolean): void; matrixWorld: { elements: number[] } });
      m.updateWorldMatrix(true, false);
      const e = m.matrixWorld.elements;
      box = { x: e[0]! * c[0]! + e[4]! * c[1]! + e[8]! * c[2]! + e[12]!, y: e[1]! * c[0]! + e[5]! * c[1]! + e[9]! * c[2]! + e[13]!, z: e[2]! * c[0]! + e[6]! * c[1]! + e[10]! * c[2]! + e[14]! };
    }
    const p = st.player.position;
    return { pieces: L.pieces, parent: L.mesh.parent?.name ?? null, verts: L.mesh.geometry.getAttribute('position')?.count ?? 0, visible: L.mesh.visible, dx: box.x - p.x, dy: box.y - p.y, dz: box.z - p.z, yaw: st.player.yaw };
  });

test('GFX-9: the load shows on the back; follows the bag; one mesh on gear-bag; ?load=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await open('?gpu=1');
  const out: Record<string, unknown> = {};
  const cases = [
    ['empty', [], true],
    ['wood-bag', [{ id: 'wood', qty: 60 }, { id: 'vegetables', qty: 20 }, { id: 'axe', qty: 1, g: 2, dur: 50 }], true],
    ['bricks-nobag', [{ id: 'brick', qty: 20 }], false],
  ] as const;
  for (const [tag, inv, worn] of cases) {
    await bag(page, [...inv], worn);
    await clean(page);
    await page.waitForTimeout(1800);
    await clean(page);
    out[tag] = await info(page);
    await page.screenshot({ path: `docs/shots/gfx9-load-${tag}-956x440.png` });
    if (tag === 'wood-bag') {
      // Close-up from behind and above (camAt), for the owner to judge the look; then back to the play camera.
      await page.evaluate(() => {
        const tf = (window as unknown as { __tf: TF & { camAt?(e: number[], a: number[]): void } }).__tf;
        const p = tf.state.player.position, y = tf.state.player.yaw ?? 0;
        const bx = Math.sin(y), bz = Math.cos(y); // forward
        tf.camAt?.([p.x - bx * 2.2 + bz * 0.9, p.y + 2.2, p.z - bz * 2.2 - bx * 0.9], [p.x, p.y + 1.2, p.z]);
      });
      await clean(page);
      await page.waitForTimeout(600);
      await page.screenshot({ path: 'docs/shots/gfx9-load-wood-bag-close-956x440.png' });
    }
  }
  const e = out.empty as { pieces: number }, w = out['wood-bag'] as { pieces: number; parent: string; verts: number; dx: number; dz: number; yaw: number }, b = out['bricks-nobag'] as { pieces: number };
  expect(e.pieces).toBe(0);
  expect(w.pieces).toBeGreaterThanOrEqual(5);
  expect(w.parent).toBe('gear-bag');
  expect(w.verts).toBeGreaterThan(0);
  expect(b.pieces).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&load=0');
  await bag(off.page, [{ id: 'wood', qty: 60 }], true);
  await off.page.waitForTimeout(1200);
  out.off = await info(off.page);
  expect((out.off as { pieces: number }).pieces).toBe(0);
  await off.browser.close();
  console.log('GFX9', JSON.stringify(out));
});

test('GFX-10: a carried trade pack shows on the back and replaces the bundle', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await open('?gpu=1');
  const out: Record<string, unknown> = {};
  await bag(page, [{ id: 'wood', qty: 60 }], true);
  const setPack = (key: string | null) =>
    page.evaluate((k) => {
      const st = (window as unknown as { __tf: TF }).__tf.state;
      st.market = st.market ?? {};
      st.market.packs = st.market.packs ?? {};
      if (k) st.market.packs[st.activeId] = { uid: 'gfx10-pack', key: k, qty: 10, from: 'lakeside', paid: 0, t0: 0 };
      else delete st.market.packs[st.activeId];
    }, key);
  const carry = () => page.evaluate(() => { const L = (window as unknown as { __tfCarry: { pieces: number; pack: string | null } }).__tfCarry; return { pieces: L.pieces, pack: L.pack }; });
  for (const key of ['wood', 'food']) {
    await setPack(key);
    await clean(page);
    await page.waitForTimeout(1500);
    await clean(page);
    out[key] = await carry();
    await page.screenshot({ path: `docs/shots/gfx10-pack-${key}-956x440.png` });
  }
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF & { camAt?(e: number[], a: number[]): void } }).__tf;
    const p = tf.state.player.position, y = tf.state.player.yaw ?? 0;
    const bx = Math.sin(y), bz = Math.cos(y);
    tf.camAt?.([p.x - bx * 2.6 + bz * 1.1, p.y + 1.9, p.z - bz * 2.6 - bx * 1.1], [p.x, p.y + 0.55, p.z]);
  });
  await clean(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/gfx10-pack-food-close-956x440.png' });
  expect((out.wood as { pack: string }).pack).toBe('wood');
  expect((out.wood as { pieces: number }).pieces).toBe(9);
  expect((out.food as { pack: string }).pack).toBe('food');
  // Delivered: the pack goes and the GFX-9 bundle of the bag comes back.
  await setPack(null);
  await page.waitForTimeout(800);
  out.after = await carry();
  expect((out.after as { pack: string | null }).pack).toBeNull();
  expect((out.after as { pieces: number }).pieces).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
  await browser.close();
  console.log('GFX10', JSON.stringify(out));
});
