import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-C1a at 956x440: (1) the Bag-mode clothing strip (#tf-gear, fixed at the top) no longer covers the Backpack
 * title or close button; (2) cloth + fiber in the bag (sleeping bag affordable) no longer throws in the HUD thought line,
 * which left the windows empty. SwiftShader: browser layout only, no phone claim.
 */
const VP = { width: 956, height: 440 };
type Box = { x: number; y: number; width: number; height: number };
const hit = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

for (const loc of ['en', 'ru'] as const) {
  test(`I-C1a bag: title + close clear of the clothing strip, no HUD crash with cloth (${loc})`, async () => {
    test.setTimeout(90_000);
    const { browser, page } = await launch(VP);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const st = (window as unknown as { __tf: { state: { inventory: { id: string; qty: number }[] } } }).__tf.state;
      st.inventory.push({ id: 'cloth', qty: 3 }, { id: 'rope', qty: 2 });
    });
    await page.waitForTimeout(800);
    if (loc === 'ru') await page.locator('[data-act="lang"]').first().click();
    await page.evaluate(() => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: 'inventory' }));
    await page.waitForSelector('#panel .inv-sum', { timeout: 10_000 });
    await page.waitForSelector('#tf-gear:not([hidden])', { timeout: 10_000 });
    await page.waitForTimeout(400);
    const strip = await box(page, '#tf-gear');
    const title = await box(page, '#panel h3');
    const close = await box(page, '#panel .pn-head button, #panel [data-close], #panel .x');
    const pnl = await box(page, '#panel');
    expect(hit(strip, pnl), `strip ${JSON.stringify(strip)} vs bag window ${JSON.stringify(pnl)}`).toBe(false);
    expect(hit(strip, title), 'strip vs title').toBe(false);
    expect(hit(strip, close), 'strip vs close').toBe(false);
    for (const b of [title, close]) expect(b.y + b.height).toBeLessThanOrEqual(VP.height);
    expect(pnl.y + pnl.height).toBeLessThanOrEqual(VP.height + 0.5);
    expect(await page.locator('#panel [data-inv], #panel .inv-gear').count()).toBeGreaterThan(0);
    expect(errs, errs.join('\n')).toEqual([]);
    await expect(page.locator('#panel h3').first()).toHaveText(loc === 'ru' ? /Рюкзак/ : /Backpack/);
    await page.screenshot({ path: `docs/shots/items-ic1a-bag-${loc}-956x440.png` });
    await browser.close();
  });
}
