import { test, expect, chromium, type Page } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';

/**
 * ITEMS W2-07 stage 4 at 956x440 touch, a real page reload of a v2 world (the IndexedDB / localStorage autosave → importSave
 * path every phone takes at start). Before the fix, the save guard took a village with a finished project (project = null —
 * Forest starts that way in v2) for a broken one and regenerated ALL villages on load: treasuries, stock and relations reset on
 * every reload (and the reset treasuries were free coins). Now a sale's effect on Meadow's treasury and stock survives.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function boot(page: Page, query: string | null) {
  if (query !== null) await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  else await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(2500); // autosave restore is async
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
}
const meadow = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'meadow');
    return { worldV: s.worldV ?? 1, coins: s.coins, treasury: Math.round(v.stock.coins * 100) / 100, wood: v.stock.wood, nullProjects: s.villages.filter((x: { project: unknown }) => x.project === null).length };
  });

test('W2-07 s4: a reload keeps every village as it was (v2 autosave)', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await boot(page, '?world=2');
  const a0 = await meadow(page);
  expect(a0.worldV).toBe(2);
  expect(a0.nullProjects).toBeGreaterThan(0); // the case that used to reset everything
  // sell 5 wood at Meadow: the treasury goes down, the stock up
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    const v = s.villages.find((x: { id: string }) => x.id === 'meadow');
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    tf.command({ type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'wood', amount: 5, txId: 'reload:1', upTo: true });
  });
  const a = await meadow(page);
  expect(a.treasury).toBeLessThan(a0.treasury);
  expect(a.coins).toBeGreaterThan(a0.coins);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); // the save a phone makes when backgrounded
  await page.waitForTimeout(400);
  await boot(page, null);
  const b = await meadow(page);
  expect(b.worldV).toBe(2);
  expect(b.coins).toBe(a.coins);
  expect(b.treasury).toBeCloseTo(a.treasury, 0); // not back to the opening 80
  expect(b.wood).toBeGreaterThanOrEqual(a.wood - 1); // village sims may use a little wood after the load
  // the market at Meadow after the reload: the treasury line shows what the sale left, not a fresh 80
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove());
    const v = s.villages.find((x: { id: string }) => x.id === 'meadow');
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    tf.command({ type: 'closePanel' });
    tf.command({ type: 'openPanel', panel: 'market' });
  });
  await expect(page.locator('[data-treasury]').first()).toContainText(String(Math.floor(b.treasury)));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-w207-reload-en-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
