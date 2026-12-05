import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS E11: freight. In the real (solo) client: posting a freight escrows the goods and the pay and shows the toast; cancel
 * returns the pay and puts the goods in the board box at the start village. (Taking and delivering needs a second family
 * member: covered by tests/items-e11.test.ts on the room server.) Chromium at 956x440 with touch; not a physical iPhone.
 */
test('E11: post a freight (escrow + toast), cancel returns pay and goods to the box', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const [a, b] = st.villages;
    st.player.position.x = a.center.x;
    st.player.position.z = a.center.z;
    st.coins = 100;
    const row = st.inventory.find((x: any) => x.id === 'wood' && x.uid === undefined && x.g === undefined);
    if (row) row.qty = 40;
    else st.inventory.push({ id: 'wood', qty: 40 });
    tf.command({ type: 'frPost', from: a.id, dest: b.id, item: 'wood', qty: 30, pay: 12, col: 0, txId: 'e2e-fr-1' });
    const wood = () => st.inventory.filter((x: any) => x.id === 'wood' && x.uid === undefined).reduce((s: number, x: any) => s + x.qty, 0);
    return { a: a.id, coins: st.coins, wood: wood(), jobs: (st.market?.fr?.jobs ?? []).length, id: st.market?.fr?.jobs?.[0]?.id };
  });
  console.log('E11 post', JSON.stringify(r));
  expect(r.coins).toBe(88);
  expect(r.wood).toBe(10);
  expect(r.jobs).toBe(1);
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/Freight posted|Груз выставлен/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-e11-freight-posted-956x440.png' });
  const c = await page.evaluate((id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    tf.command({ type: 'frCancel', id, txId: 'e2e-fr-2' });
    const a = st.villages[0].id;
    return { coins: st.coins, jobs: (st.market?.fr?.jobs ?? []).length, box: st.market?.wo?.box?.[st.activeId]?.[a]?.wood ?? 0 };
  }, r.id);
  console.log('E11 cancel', JSON.stringify(c));
  expect(c.coins).toBe(100);
  expect(c.jobs).toBe(0);
  expect(c.box).toBe(30);
  await browser.close();
});
