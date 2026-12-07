/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD: owner could not take a crafted sling "as a weapon" — the item card was below the long bag list, off screen at 956x440.
 *  Now the card is on screen after one tap and "In hand" puts the tool in a hotbar slot and selects it. SwiftShader. */
test('bag: tap the sling, its card is visible, In hand equips it', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    for (let i = 0; i < 6; i++) st.inventory.push({ id: 'stone', qty: 1, uid: 'f' + i }); // a long list
    st.inventory.push({ id: 'sling', qty: 1, uid: 'zz1' });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(1000);
  const idx = await page.evaluate(() => (window as any).__tf.state.inventory.findIndex((i: any) => i.id === 'sling'));
  await page.click(`[data-inv="${idx}"]`);
  await page.waitForTimeout(500);
  const box = await page.evaluate(() => { const b = (document.querySelector('[data-hand]') as HTMLElement).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; });
  expect(box.top).toBeGreaterThan(0);
  expect(box.bottom).toBeLessThan(box.h);
  await page.click('[data-hand]');
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const s = (window as any).__tf.state; return { tool: s.hotbar[s.hotbarIndex], slots: s.hotbar.slice() }; });
  expect(r.tool).toBe('sling');
  await browser.close();
});
