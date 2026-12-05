import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS E12: a wandering trader no longer pays a coin for a single cheap item (it paid 2× the value when sold one by one);
 * the goods stay in the bag and a toast asks for more; the whole batch is paid (rounded down). E12b: the price falls with every
 * unit sold (online market), so a second batch right after pays less.
 * Real game in Chromium at 956x440 with touch; not a physical iPhone.
 */
test('E12: trader refuses a sale worth less than a coin, pays the batch', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const t = st.npcs.find((x: any) => x.role === 'trader');
    if (!t) return null;
    st.player.position.x = t.x + 1;
    st.player.position.z = t.z;
    st.inventory.push({ id: 'plank', qty: 10 });
    const planks = () => st.inventory.filter((x: any) => x.id === 'plank' && x.uid === undefined).reduce((a: number, x: any) => a + x.qty, 0);
    const c0 = st.coins;
    tf.command({ type: 'sellToTrader', item: 'plank', qty: 1 });
    return { c0, c1: st.coins, p1: planks() };
  });
  expect(r).not.toBeNull();
  console.log('E12 single', JSON.stringify(r));
  expect(r!.c1).toBe(r!.c0);
  expect(r!.p1).toBe(10);
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/so little|малость/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-e12-trader-small-956x440.png' });
  const b = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const c0 = st.coins;
    tf.command({ type: 'sellToTrader', item: 'plank', qty: 10 });
    return { paid: st.coins - c0, left: st.inventory.filter((x: any) => x.id === 'plank').reduce((a: number, x: any) => a + x.qty, 0) };
  });
  console.log('E12 batch', JSON.stringify(b));
  expect(b.paid).toBe(4);
  expect(b.left).toBe(0);
  // E12b: an online market: right after that sale the same goods fetch less
  const c = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const row = st.inventory.find((x: any) => x.id === 'stone' && x.uid === undefined);
    if (row) row.qty += 60;
    else st.inventory.push({ id: 'stone', qty: 60 }); // one plain row: equal batches of 30
    const c0 = st.coins;
    tf.command({ type: 'sellToTrader', item: 'stone', qty: 30 });
    const first = st.coins - c0;
    const c1 = st.coins;
    tf.command({ type: 'sellToTrader', item: 'stone', qty: 30 });
    return { first, second: st.coins - c1 };
  });
  console.log('E12b', JSON.stringify(c));
  expect(c.second).toBeLessThan(c.first);
  expect(c.second).toBeGreaterThan(0);
  await browser.close();
});
