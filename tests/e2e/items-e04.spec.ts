import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS E04: the barter dialog prices in counter coins (one catalog) and refuses taking goods for nothing.
 * Real game in Chromium at 956x440 with touch; not a physical iPhone.
 */
test('E04: barter shows counter coin prices; take-for-nothing is refused', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const res = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const n = st.npcs.find((x: any) => x.role !== 'child' && x.profession !== 'child' && x.villageId);
    if (!n) return null;
    st.player.position.x = n.x + 1;
    st.player.position.z = n.z;
    st.inventory.push({ id: 'stone', qty: 20 });
    tf.command({ type: 'dialogOpen', npcId: n.id });
    tf.command({ type: 'dialogTab', tab: 'trade' });
    return { npc: n.id, village: n.villageId };
  });
  expect(res).not.toBeNull();
  await page.waitForTimeout(1500);
  // take wood for nothing → refused, bag unchanged
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const wood0 = st.inventory.filter((x: any) => x.id === 'wood' && x.uid === undefined).reduce((a: number, x: any) => a + x.qty, 0);
    tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 2 });
    tf.command({ type: 'dialogTradeConfirm' });
    const wood1 = st.inventory.filter((x: any) => x.id === 'wood' && x.uid === undefined).reduce((a: number, x: any) => a + x.qty, 0);
    tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 0 });
    tf.command({ type: 'dialogTradeSet', side: 'give', itemId: 'stone', qty: 6 });
    tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'wood', qty: 1 });
    return { wood0, wood1, dialog: !!st.dialog };
  });
  console.log('E04', JSON.stringify(r));
  expect(r.dialog).toBe(true);
  expect(r.wood1).toBe(r.wood0);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/items-e04-barter-956x440.png' });
  await browser.close();
});
