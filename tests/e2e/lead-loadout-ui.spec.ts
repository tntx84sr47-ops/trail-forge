/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/** LEAD LOADOUT v1: tool/weapon slots in the Bag at 956x440 — six slots topmost, sheet lists candidates, tap equips, Auto-best swaps the
 *  better axe in, a locked slot is not changed. SwiftShader. */
test('loadout: slots, sheet, equip, auto-best, lock', async () => {
  test.setTimeout(240_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.inventory.push({ id: 'sling', qty: 1 }, { id: 'bow', qty: 1 });
    st.inventory.push({ id: 'axe', qty: 1, g: 0, dur: 100, uid: 'lo1', eq: 1 }, { id: 'axe', qty: 1, g: 4, dur: 175, uid: 'lo2' });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForSelector('#tf-loadout:not([hidden])', { timeout: 15_000 });
  await page.waitForTimeout(500);
  const slots = await page.evaluate(() => [...document.querySelectorAll('.tf-lo-slot')].map((e: any) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { top: !!t && (t === e || e.contains(t)), box: [b.left, b.top, b.right, b.bottom], up: !!e.querySelector('.tf-lo-up') }; }));
  expect(slots.length).toBe(6);
  expect(slots.every((s) => s.top), 'slots topmost').toBe(true);
  expect(slots.every((s) => s.box[0] >= 0 && s.box[3] <= 440)).toBe(true);
  expect(slots[0]!.up, 'better axe hint on slot 1').toBe(true);
  await page.screenshot({ path: 'docs/shots/lead-loadout-strip.png' });
  // ranged slot: candidates include the sling and the bow, tap the sling
  await page.click('.tf-lo-slot[data-slot="3"]');
  await page.waitForSelector('#tf-loadout-sheet:not([hidden])');
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-lo-pick]')].map((e: any) => e.dataset.loPick));
  expect(ids).toEqual(expect.arrayContaining(['sling', 'bow']));
  await page.screenshot({ path: 'docs/shots/lead-loadout-sheet.png' });
  await page.click('[data-lo-pick="sling"]');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).__tf.state.hotbar[3])).toBe('sling');
  // lock slot 1 (index 0), Auto-best must leave the weak axe active there
  await page.click('.tf-lo-slot[data-slot="0"]');
  await page.click('[data-lo-lock]');
  await page.click('[data-lo-auto]');
  await page.waitForTimeout(300);
  const eq1 = await page.evaluate(() => (window as any).__tf.state.inventory.find((r: any) => r.uid === 'lo1').eq);
  expect(eq1, 'locked slot untouched').toBe(1);
  // unlock, Auto-best now equips the legendary axe
  await page.click('.tf-lo-slot[data-slot="0"]');
  await page.click('[data-lo-lock]');
  await page.click('[data-lo-auto]');
  await page.waitForTimeout(300);
  const eq2 = await page.evaluate(() => (window as any).__tf.state.inventory.find((r: any) => r.uid === 'lo2').eq);
  expect(eq2).toBe(1);
  await browser.close();
});
