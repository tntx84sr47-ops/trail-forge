import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS IQ1b on the real HUD: the horse bar's feed button with meat AND hay in the bag feeds hay (the HUD may still pick
 * meat first; the ITEMS hook gives the proper fodder), meat stays in the bag. The saddlebag shows the player's kg.
 */
const VP = { width: 956, height: 440 };
type G = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('IQ1b: horse eats hay, not meat; saddlebag in the player kg', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: G }).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); // prologue cards off the shot
    const p = tf.state.player.position;
    const h = tf.state.horses[0];
    h.tamed = true;
    h.x = p.x + 2; h.z = p.z + 1;
    tf.state.inventory.push({ id: 'meat', qty: 3 }, { id: 'hay', qty: 2 }, { id: 'wood', qty: 10 });
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => { const h = (window as unknown as { __tf: G }).__tf.state.horses.find((x: { tamed?: boolean }) => x.tamed); h.hunger = 20; });
  // LEAD 2026-12-07: on foot the mount bar is folded to one chip — open it like a player does
  await page.locator('#tf-horse-aa [data-ha="toggle"]').click({ timeout: 10_000 });
  await page.evaluate(() => setInterval(() => { const q = (window as unknown as { __tf: G }).__tf.state.quests; if (q?.scenes) q.scenes.length = 0; }, 100)); // a story card hides the bar
  const feed = page.locator('[data-ha="feed"]');
  await expect(feed).toBeVisible({ timeout: 10_000 });
  await feed.click({ timeout: 10_000 });
  const r = await page.evaluate(() => {
    const st = (window as unknown as { __tf: G }).__tf.state;
    const n = (id: string) => st.inventory.filter((x: { id: string; g?: number }) => x.id === id && x.g === undefined).reduce((a: number, x: { qty: number }) => a + x.qty, 0);
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed);
    return { meat: n('meat'), hay: n('hay'), hunger: h.hunger };
  });
  expect(r.hay).toBe(1);
  expect(r.meat).toBeGreaterThanOrEqual(3);
  expect(r.hunger).toBeGreaterThan(50);
  const kg = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: G }).__tf;
    tf.command({ type: 'horseBagPut', item: 'wood', qty: 10 });
    return tf.state.horses.find((x: { tamed?: boolean }) => x.tamed).bagWeight;
  });
  expect(kg).toBeCloseTo(8, 5); // 10 wood × 0.8 kg, same as the player's bag
  // the bar re-renders every frame (never "stable" for a locator click); the feed above was a real click
  await page.evaluate(() => (document.querySelector('[data-ha="bag"]') as HTMLElement).click());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/shots/items-iq1b-saddlebag-956x440.png' });
  await browser.close();
});
