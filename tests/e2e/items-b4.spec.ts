import { test, expect, type Page } from '@playwright/test';
import { launch, tap, touch, centerOf } from './helpers/touch';

/**
 * ITEMS B4 at 956x440, real CDP touches end to end: craft an axe in the craft window → it wears while chopping → it breaks
 * (kept) → bag → item card → Repair → quote shown → Confirm at the workbench → same uid and grade, full durability.
 * Then compare and "Odds & level" overlays; grade frames for axe/pick/trail_boots/ranger_bag × grades 0–4 + broken; RU and EN shots.
 * SwiftShader: browser correctness only, no GPU / phone claim.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt: (x: number, z: number) => number }; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(200);
}

async function inViewport(page: Page, sel: string) {
  const b = (await page.locator(sel).first().boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(VP.width + 0.5);
  expect(b.y + b.height).toBeLessThanOrEqual(VP.height + 0.5);
}

test('ITEMS-B4: craft → wear → break → repair in the UI (same uid + grade); compare; odds & level; frames; RU/EN', async () => {
  test.setTimeout(480_000); // ~5.5 min on SwiftShader (craft, wear out, repair, compare, odds, frames RU+EN): 240 s timed out on main
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const p = st.player.position;
    st.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: t.game.heightAt(p.x + 1.5, p.z), z: p.z, rot: 0 });
    for (const [id, n] of [['wood', 30], ['scrap', 30]] as const) {
      const row = st.inventory.find((r: { id: string; uid?: string }) => r.id === id && !r.uid);
      if (row) row.qty = n;
      else st.inventory.push({ id, qty: n });
    }
  });

  // 1) Craft an axe with real taps.
  await tapSel(page, cdp, '[data-act="craft"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'craft');
  await tapSel(page, cdp, '[data-ctab="tools"]');
  await tapSel(page, cdp, '[data-rid="craft_axe"]');
  // under load the first tap can land while the card redraws: tap again until the state shows the axe (the state is the judge)
  const axeMade = () => page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { id: string; uid?: string }) => r.id === 'axe' && r.uid), null, { timeout: 20_000 });
  let madeH = null as Awaited<ReturnType<typeof axeMade>> | null;
  for (let i = 0; i < 3 && !madeH; i++) {
    const queued = await page.evaluate(() => ((window as unknown as { __tf: TF }).__tf.state.craftQueue?.length ?? 0) > 0);
    if (!queued) await tapSel(page, cdp, '[data-make]');
    madeH = await axeMade().catch(() => null);
  }
  if (!madeH) throw new Error('no axe crafted after 3 taps (60 s)');
  const made = (await madeH.jsonValue()) as { uid: string; g: number; dur: number };

  // 2) Wear it out on a tree (hold Action), 3 points left so it breaks fast.
  await page.evaluate((uid) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.command({ type: 'openPanel', panel: null });
    t.command({ type: 'equipTool', uid });
    const st = t.state;
    st.inventory.find((r: { uid?: string }) => r.uid === uid).dur = 3;
    const node = st.resources.find((r: { kind: string; hp: number }) => r.kind === 'tree' && r.hp > 0);
    node.hp = node.maxHp = 500;
    st.player.position.x = node.x + 4.5;
    st.player.position.z = node.z;
    st.player.position.y = t.game.heightAt(node.x + 4.5, node.z) + 0.1;
    st.player.yaw = Math.atan2(node.x - st.player.position.x, node.z - st.player.position.z);
    for (const r of st.resources) if (r !== node) r.x += 600;
  }, made.uid);
  await page.waitForTimeout(400);
  const action = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...action, id: 1 }]);
  await page.waitForFunction((uid) => (window as unknown as { __tf: TF }).__tf.state.inventory.find((r: { uid?: string }) => r.uid === uid)?.dur === 0, made.uid, { timeout: 60_000, polling: 50 });
  await touch(cdp, 'touchEnd', []);

  // 3) Walk to the workbench (moved next to us) and repair through the UI: bag → axe cell → Repair → Confirm.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const wb = st.builds.find((b: { uid: string }) => b.uid === 'e2e_wb');
    wb.x = st.player.position.x + 1;
    wb.z = st.player.position.z;
    // a second axe (Masterwork) to compare with, and the four quality items in every grade + broken for the frames shot
    st.inventory.push({ id: 'axe', qty: 1, g: 3, dur: 140, uid: 'cmp1' });
  });
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === made.uid);
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  await expect(page.locator('[data-items-card] .it-grade.broken')).toBeVisible();
  await tapSel(page, cdp, '[data-items-card] [data-items-repair]');
  await expect(page.locator('#itemsOv')).toBeVisible();
  await expect(page.locator('[data-rp-quote]')).toBeVisible();
  const after = await page.locator('[data-rp-after]').textContent();
  expect(after).toBe(`${made.dur}/${made.dur}`); // workbench: full
  await inViewport(page, '#itemsOv .io-box');
  await page.screenshot({ path: 'docs/shots/items-b4-repair-en-956x440.png' });
  await tapSel(page, cdp, '[data-rp-confirm]');
  // I-H11: under load (2 workers) the first tap can be lost; re-tap only while the item is still broken and the button is still there.
  await expect.poll(async () => {
    const d = (await S(page)).inventory.find((r: { uid?: string }) => r.uid === made.uid)?.dur ?? 0;
    if (d <= 0 && await page.locator('[data-rp-confirm]').isVisible()) await tapSel(page, cdp, '[data-rp-confirm]');
    return d;
  }, { timeout: 20_000, intervals: [500, 1000, 1500] }).toBeGreaterThan(0);
  const fixed = (await S(page)).inventory.find((r: { uid?: string }) => r.uid === made.uid);
  expect([fixed.uid, fixed.g, fixed.dur]).toEqual([made.uid, made.g, made.dur]);
  await tapSel(page, cdp, '[data-items-close]');
  await expect(page.locator('#itemsOv')).toBeHidden();

  // 4) Compare the crafted axe with the Masterwork one.
  const idx2 = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'cmp1');
  await tapSel(page, cdp, `[data-inv="${idx2}"]`);
  await tapSel(page, cdp, '[data-items-card] [data-items-compare]');
  await expect(page.locator('[data-items-cmp]')).toBeVisible();
  await inViewport(page, '#itemsOv .io-box');
  await page.screenshot({ path: 'docs/shots/items-b4-compare-en-956x440.png' });
  await tapSel(page, cdp, '[data-items-close]');

  // 5) Odds & level.
  await tapSel(page, cdp, '[data-items-card] [data-items-odds]');
  await expect(page.locator('[data-odds="craft_axe"]')).toBeVisible();
  await expect(page.locator('[data-items-level]')).toBeVisible();
  const pct = await page.locator('[data-odds="craft_axe"] .od-bar b').allTextContents();
  expect(pct.reduce((a, s) => a + parseFloat(s), 0)).toBeGreaterThan(99.4);
  await page.screenshot({ path: 'docs/shots/items-b4-odds-en-956x440.png' });
  await tapSel(page, cdp, '[data-items-close]');

  // 6) Frames: four quality items × grades 0–4, plus broken ones; bag shot EN then RU (language toggle with a real tap).
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory = st.inventory.filter((r: { uid?: string }) => r.uid);
    let n = 0;
    for (const id of ['axe', 'pick', 'trail_boots', 'ranger_bag']) for (let g = 0; g < 5; g++) st.inventory.push({ id, qty: 1, g, dur: g === 4 && id !== 'axe' ? 0 : 90, uid: 'f' + n++ });
    st.inventory.push({ id: 'hammer', qty: 1, g: 2, dur: 40, uid: 'f' + n++ });
    st.inventory.push({ id: 'sickle', qty: 1, g: 4, dur: 0, uid: 'f' + n++ });
  });
  // LEAD hud-clear (owner 2026-12-07): the top buttons hide while a window covers them, so close by command, reopen by a tap
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="bag"]'); // reopen: fresh bag
  await page.waitForTimeout(400);
  expect(await page.locator('.cell .it-ico').count()).toBeGreaterThanOrEqual(22);
  expect(await page.locator('.cell .it-ico.broken').count()).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: 'docs/shots/items-b4-frames-en-956x440.png' });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await tapSel(page, cdp, '[data-act="bag"]');
  const i3 = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'f7');
  await tapSel(page, cdp, `[data-inv="${i3}"]`);
  await expect(page.locator('[data-items-card]')).toContainText('Отличн');
  await page.screenshot({ path: 'docs/shots/items-b4-frames-ru-956x440.png' });
  await tapSel(page, cdp, '[data-items-card] [data-items-repair]');
  await expect(page.locator('#itemsOv h3')).toHaveText('Починка');
  await page.screenshot({ path: 'docs/shots/items-b4-repair-ru-956x440.png' });
  await tapSel(page, cdp, '[data-items-close]');
  await tapSel(page, cdp, '[data-items-card] [data-items-compare]');
  await page.screenshot({ path: 'docs/shots/items-b4-compare-ru-956x440.png' });
  await tapSel(page, cdp, '[data-items-close]');
  await tapSel(page, cdp, '[data-items-card] [data-items-odds]');
  await page.screenshot({ path: 'docs/shots/items-b4-odds-ru-956x440.png' });
  await browser.close();
});
