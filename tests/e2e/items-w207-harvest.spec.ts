import { test, expect, chromium, type Page } from '@playwright/test';
import { SWIFT, APP, centerOf, tap } from './helpers/touch';

/**
 * ITEMS W2-07 stage 5 at 956x440 touch: the harvest festival market (G192) with a skilled trader. Only `Date.now` is moved to
 * a harvest day (20 September; the game loop keeps its real clock). At Ridge, trader rank 3, food stock 35: the window shows
 * the harvest banner; real taps Buy ×5 food, then Sell ×5 food. Each button's price is what the trade charged / paid, and
 * the round trip loses coins (before W2-07 s5 the same taps earned +17, repeatable). Shot: items-w207-harvest-en-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const HARVEST = Date.UTC(2026, 8, 20, 12);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const read = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { coins: s.coins, meat: s.inventory.filter((r: { id: string }) => r.id === 'meat').reduce((a: number, r: { qty: number }) => a + r.qty, 0) };
  });
const price = async (page: Page, sel: string) => Number((await page.locator(sel).locator('small').innerText()).replace(/\D+/g, ''));

test('W2-07 s5: harvest market, skilled trader — the buy→sell round trip earns nothing (real taps)', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
  await context.addInitScript((t) => {
    const real = Date.now.bind(Date);
    const off = t - real();
    Date.now = () => real() + off;
  }, HARVEST);
  const page = await context.newPage();
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge');
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
    s.skills[s.player.id] = { ...(s.skills[s.player.id] ?? { builder: 0, tracker: 0, farmer: 0 }), trader: 3 };
    s.inventory = s.inventory.filter((r: { id: string }) => r.id !== 'meat');
    s.coins = 300;
    v.stock.food = 35; // above the village's own food reserve, and room on the stall after the buy
    v.stock.coins = 300;
    tf.command({ type: 'closePanel' });
    tf.command({ type: 'openPanel', panel: 'market' });
  });
  await expect(page.locator('[data-liveops]').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-k="food"][data-harvest="1"]').first()).toBeVisible();
  await tapSel(page, cdp, '[data-mq="5"]');
  await page.evaluate(() => document.querySelector('[data-k="food"]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-w207-harvest-en-956x440.png' });
  const a = await read(page);
  const buyShown = await price(page, '[data-k="food"] [data-mb="food"]');
  await tapSel(page, cdp, '[data-k="food"] [data-mb="food"]');
  await expect.poll(async () => (await read(page)).meat).toBe(a.meat + 5);
  const b = await read(page);
  expect(a.coins - b.coins).toBe(buyShown); // the button said what it charged
  const sellShown = await price(page, '[data-k="food"] [data-ms="food"]');
  await tapSel(page, cdp, '[data-k="food"] [data-ms="food"]');
  await expect.poll(async () => (await read(page)).meat).toBe(a.meat);
  const c = await read(page);
  expect(c.coins - b.coins).toBe(sellShown); // and what it paid
  expect(c.coins - a.coins).toBeLessThanOrEqual(0); // no free coins at the festival
  expect(errs).toEqual([]);
  await browser.close();
});
