import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I-H14 at 956x440: a hammer bought at a village market shows «Bought in <village>» on its bag card (EN), «Куплено: …»
 * after the language switch (RU). The buy goes through the real villageTrade command; the bag and the card use real touches.
 * SwiftShader: browser correctness only, no GPU / phone claim.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(200);
}

test('I-H14: a bought hammer says where it was bought (EN, then RU)', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  const vid = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const t = (window as unknown as { __tf: TF }).__tf;
    const v = t.state.villages[0];
    t.state.player.position.x = v.center.x;
    t.state.player.position.z = v.center.z;
    v.stock.tools = 10;
    v.stock.coins = Math.max(v.stock.coins, 100);
    t.state.coins = Math.max(t.state.coins, 200);
    t.command({ type: 'villageTrade', villageId: v.id, side: 'buy', key: 'tools', amount: 1, txId: 'e2e-h14' });
    return v.id as string;
  });
  await expect.poll(async () => (await S(page)).inventory.some((r: { by?: string }) => r.by === 'v:' + vid), { timeout: 10_000 }).toBe(true);
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = (await S(page)).inventory.findIndex((r: { by?: string }) => r.by === 'v:' + vid);
  await expect.poll(async () => {
    if (!(await page.locator('[data-items-card] [data-bought]').count())) await tapSel(page, cdp, `[data-inv="${idx}"]`);
    return page.locator('[data-items-card] [data-bought]').count();
  }, { timeout: 15_000, intervals: [500, 1000] }).toBe(1);
  const line = page.locator('[data-items-card] [data-bought]');
  await expect(line).toContainText('Bought in');
  await expect(line).toHaveAttribute('data-bought', vid);
  await line.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-h14-bought-en-956x440.png' });
  // close the bag, switch the language with the HUD button, reopen the bag (as items-b4 does)
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await tapSel(page, cdp, '[data-act="bag"]');
  await expect.poll(async () => {
    if (!(await page.locator('[data-items-card] [data-bought]').count())) await tapSel(page, cdp, `[data-inv="${idx}"]`);
    return (await page.locator('[data-items-card] [data-bought]').textContent()) ?? '';
  }, { timeout: 15_000, intervals: [500, 1000] }).toContain('Куплено');
  await page.locator('[data-items-card] [data-bought]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-h14-bought-ru-956x440.png' });
  await browser.close();
});
