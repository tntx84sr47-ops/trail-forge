import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-E7 at 956x440 touch: Ridge → Workshops → Forge shows its tool condition. Fresh tools: «full speed», no repair.
 * Worn tools (30 %): red line «speed ×0.75» + «Repair: wood 3 scrap 2»; a real tap repairs to 100 and takes the materials.
 * I-E8: a village out of food shows «speed ×0.75 · sell the village food» under it.
 * I-E10: worn again with no materials — «⚒ Smith: 🪙 N» repairs for coins (village treasury).
 * Shots: docs/shots/items-ie7-tools-worn-{en,ru}-956x440.png, items-ie8-hungry-crew-en-956x440.png, items-ie10-smith-ru-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const qty = (page: Page, id: string) =>
  page.evaluate((i) => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string; uid?: string }) => x.id === i && !x.uid).reduce((a: number, x: { qty: number }) => a + x.qty, 0), id);

test('I-E7: workshop tools — condition, slow-down, repair with a real tap', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'wood' && x.id !== 'scrap');
    s.inventory.push({ id: 'wood', qty: 10 }, { id: 'scrap', qty: 5 });
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '[data-ws="tab"][data-id^="forge:"]');
  const tools = page.locator('[data-ws-tools]');
  await expect(tools).toContainText(/Tools 100% · full speed/);
  await expect(page.locator('[data-ws="fix"]')).toHaveCount(0);
  const site = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    const id = `forge:${v.id}`;
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    s.market.prod.wear = { [id]: 30 };
    return id;
  });
  await expect(tools).toHaveAttribute('data-ws-tools', '30');
  await expect(tools).toHaveClass(/worn/);
  await expect(tools).toContainText(/speed ×0\.75/);
  await expect(page.locator('[data-ws="fix"]')).toContainText(/Repair/);
  await tools.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ie7-tools-worn-en-956x440.png' });
  // I-E8: the village runs out of food → the crew line turns red with the fix; food back → «Crew fed»
  await expect(page.locator('[data-ws-fed="1"]')).toContainText('Crew fed');
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    // the village's own farmers refill the stock every tick; hold it at 0 to show a famine
    const vid = v.id;
    (window as unknown as { __ie8: number }).__ie8 = window.setInterval(() => {
      const t = (window as unknown as { __tf: TF }).__tf.state; // look it up each time: the state object can be replaced
      const x = t.villages.find((y: { id: string }) => y.id === vid);
      if (x) x.stock.food = 0;
    }, 20) as unknown as number;
  });
  const hungry = page.locator('[data-ws-fed="0"]');
  await expect(hungry).toContainText(/out of food · speed ×0\.75 · sell the village food/);
  await hungry.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ie8-hungry-crew-en-956x440.png' });
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    window.clearInterval((window as unknown as { __ie8: number }).__ie8);
    v.stock.food = 30;
  });
  await expect(page.locator('[data-ws-fed="1"]')).toBeVisible();
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(tools).toContainText(/Инструмент 30%/);
  await tools.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ie7-tools-worn-ru-956x440.png' });
  const w0 = await qty(page, 'wood');
  const s0 = await qty(page, 'scrap');
  await tapSel(page, cdp, '[data-ws="fix"]');
  await expect
    .poll(() => page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.state.market.prod.wear[id], site))
    .toBe(100);
  expect(await qty(page, 'wood')).toBe(w0 - 3);
  expect(await qty(page, 'scrap')).toBe(s0 - 2);
  await expect(tools).toHaveAttribute('data-ws-tools', '100');
  // I-E10: worn again, no wood/scrap — the village smith repairs for coins (paid into the village treasury)
  const vc0 = await page.evaluate((id) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    s.market.prod.wear[id] = 10;
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'wood' && x.id !== 'scrap');
    s.coins = Math.max(s.coins, 100);
    return s.villages.find((x: { id: string }) => `forge:${x.id}` === id).stock.coins as number;
  }, site);
  const smith = page.locator('[data-ws="smith"]');
  await expect(smith).toContainText(/Кузнец: 🪙 \d+/);
  await expect(page.locator('[data-ws="fix"]')).toBeDisabled();
  await smith.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ie10-smith-ru-956x440.png' });
  const fee = Number(await smith.getAttribute('data-ws-smith'));
  const c0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins as number);
  await tapSel(page, cdp, '[data-ws="smith"]');
  await expect
    .poll(() => page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.state.market.prod.wear[id], site))
    .toBe(100);
  const after = await page.evaluate((id) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { c: s.coins as number, v: s.villages.find((x: { id: string }) => `forge:${x.id}` === id).stock.coins as number };
  }, site);
  expect(fee).toBeGreaterThan(0);
  expect(after.c).toBe(c0 - fee);
  expect(after.v).toBeGreaterThanOrEqual(vc0 + fee); // + any wages the village earned meanwhile
  expect(errs).toEqual([]);
  await browser.close();
});
