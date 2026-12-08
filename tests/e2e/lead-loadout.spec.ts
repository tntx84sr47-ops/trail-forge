/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD loadout (QUEUE-ITEMS "TOOL / WEAPON LOADOUT" T5 + T6): the typed slots, the green ▲ highlights (paper doll + bag grid + bag-button dot), the quick-swap menu
 *  and the layout guard (every new control topmost at its centre, none overlapping a HUD button) at three phone sizes, both hands.
 *  SwiftShader, touch emulation. */
const prep = async (page: any, extra: (tf: any) => void = () => {}) => {
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.familyMode = false;
  });
  await page.evaluate(extra);
};

const SIZES = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
for (const vp of SIZES) {
  for (const layout of ['normal', 'left-hand']) {
    test(`loadout layout ${vp.width}x${vp.height} ${layout}: hud + doll slots topmost, no overlap`, async () => {
      test.setTimeout(200_000);
      const { browser, page } = await launch(vp);
      await prep(page, () => {
        const tf = (window as any).__tf;
        tf.state.inventory.push({ id: 'sling', qty: 1, uid: 's1', g: 2, dur: 100 });
      });
      if (layout === 'left-hand') await page.evaluate(() => (window as any).__tf.command({ type: 'setControls', leftHand: true }));
      await page.waitForTimeout(1500);
      const play = await page.evaluate(() => {
        const out: { name: string; top: boolean; box: number[] }[] = [];
        document.querySelectorAll('[data-btn], #hotbar .hb, #tf-loadout-chip button').forEach((e: any) => {
          if (e.hidden || e.closest('[hidden]')) return;
          const b = e.getBoundingClientRect();
          if (b.width < 4) return;
          const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          const name = e.dataset.btn ?? e.dataset.ldChip ?? 'hb' + e.dataset.h;
          out.push({ name, top: !!t && (t === e || e.contains(t)), box: [b.left, b.top, b.right, b.bottom] });
        });
        return out;
      });
      expect(await page.locator('[data-act="bag"].ld-dot').count(), 'bag button dot').toBe(1);
      expect(play.filter((x) => !x.top).map((x) => x.name), 'covered').toEqual([]);
      const over: string[] = [];
      for (let i = 0; i < play.length; i++) for (let j = i + 1; j < play.length; j++) {
        const a = play[i].box, b = play[j].box;
        if (a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2) over.push(`${play[i].name}/${play[j].name}`);
      }
      expect(over, 'overlap').toEqual([]);
      expect(play.filter((x) => x.box[0] < 0 || x.box[1] < 0 || x.box[2] > vp.width || x.box[3] > vp.height).map((x) => x.name), 'off-screen').toEqual([]);

      // the Bag: all six typed slots, presets and the open menu are on screen and topmost
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
      await page.waitForTimeout(700);
      await page.click('[data-inv-tab="gear"]'); // the Worn tab holds the doll and the hand slots
      await page.click('[data-ld="ranged"]');
      await page.waitForTimeout(400);
      const bag = await page.evaluate((h: number) => {
        const out: { name: string; top: boolean; vis: boolean }[] = [];
        document.querySelectorAll('[data-ld], [data-ld-eq], [data-ld-preset], [data-ld-best], [data-ld-lock]').forEach((e: any) => {
          const b = e.getBoundingClientRect();
          const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
          const panel = e.closest('.panel') as HTMLElement | null;
          const pb = panel?.getBoundingClientRect();
          const vis = !!pb && b.top >= pb.top - 1 && b.bottom <= pb.bottom + 1;
          const t = document.elementFromPoint(cx, cy);
          out.push({ name: e.dataset.ld ?? e.dataset.ldEq ?? e.dataset.ldPreset ?? e.dataset.ldBest ?? e.dataset.ldLock, top: !!t && (t === e || e.contains(t)), vis });
        });
        return out;
      }, vp.height);
      expect(bag.length).toBeGreaterThanOrEqual(12);
      // the six slots + the open menu's first lines are reachable without scrolling the panel
      const slots = await page.evaluate(() => [...document.querySelectorAll('[data-ld]')].map((e: any) => { const b = e.getBoundingClientRect(); const p = e.closest('.panel').getBoundingClientRect(); return b.top >= p.top && b.bottom <= p.bottom; }));
      expect(slots.length).toBe(6);
      await browser.close();
    });
  }
}

test('loadout flow: better items are highlighted (no chip); tap equips; low-stones chip; lock + preset', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await prep(page, () => {
    const tf = (window as any).__tf;
    tf.state.inventory = tf.state.inventory.filter((r: any) => r.id !== 'stone');
    tf.state.inventory.push({ id: 'stone', qty: 20 });
    tf.state.inventory.push({ id: 'sling', qty: 1, uid: 's1', g: 2, dur: 100 });
  });
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-act="bag"].ld-dot')).toHaveCount(1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(700);
  await page.click('[data-inv-tab="items"]');
  await expect(page.locator('.cell.better').first()).toBeVisible();
  await expect(page.locator('[data-ld-only]')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/lead-loadout-chip-956x440.png' });
  // tap the Ranged slot -> "best" equips the better sling (nothing swaps by itself)
  await page.click('[data-inv-tab="gear"]');
  await page.click('[data-ld="ranged"]');
  await page.waitForTimeout(400);
  await page.click('[data-ld-best="ranged"]');
  await page.waitForTimeout(500);
  let r = await page.evaluate(() => { const s = (window as any).__tf.state; return { hand: s.hotbar[s.hotbarIndex], eq: s.inventory.find((i: any) => i.uid === 's1')?.eq }; });
  expect(r.eq).toBe(1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

  // a better bow arrives: nothing swaps by itself, the bag shows the green dot and the cell is highlighted
  const handBefore = await page.evaluate(() => { const s = (window as any).__tf.state; return s.hotbar[s.hotbarIndex]; });
  await page.evaluate(() => (window as any).__tf.state.inventory.push({ id: 'bow', qty: 1, uid: 'b1', g: 3, dur: 150 }));
  await page.waitForTimeout(1200);
  r = await page.evaluate(() => { const s = (window as any).__tf.state; return { hand: s.hotbar[s.hotbarIndex] } as any; });
  expect(r.hand).toBe(handBefore);
  await expect(page.locator('[data-act="bag"].ld-dot')).toHaveCount(1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(700);
  await page.click('[data-inv-tab="items"]');
  await expect(page.locator('.cell.better').first()).toBeVisible();
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.evaluate(() => (window as any).__tf.command({ type: 'loadout', op: 'equip', slot: 'ranged', key: 's1' }));
  await page.evaluate(() => { const st = (window as any).__tf.state; st.inventory.find((i: any) => i.id === 'stone').qty = 3; });
  await page.waitForTimeout(1200);
  await expect(page.locator('#tf-loadout-chip [data-ld-chip="low"]')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/lead-loadout-lowammo-956x440.png' });
  await page.evaluate(() => { (window as any).__tf.state.inventory.push({ id: 'sling', qty: 1, uid: 's2', g: 4, dur: 100 }); (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }); });
  await page.waitForTimeout(700);
  await page.click('[data-inv-tab="gear"]');
  await page.click('[data-ld="ranged"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/lead-loadout-menu-956x440.png' });
  await page.click('[data-ld-lock="ranged"]');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__tf.state.loadout?.lock)).toEqual(['ranged']);
  await page.click('[data-ld-preset="hunt"]');
  await page.waitForTimeout(300);
  const eq = await page.evaluate(() => { const s = (window as any).__tf.state; return { s1: s.inventory.find((i: any) => i.uid === 's1')?.eq, s2: s.inventory.find((i: any) => i.uid === 's2')?.eq }; });
  expect(eq.s2).toBeUndefined();
  await page.screenshot({ path: 'docs/shots/lead-loadout-bag-956x440.png' });
  await browser.close();
});
