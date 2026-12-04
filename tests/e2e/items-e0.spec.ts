import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** ITEMS E0 at 956x440 with real taps: a village with an empty treasury cannot buy (button disabled, "no coins" text); once it has
 *  coins the same tap sells and the coins move from the village to the player (nothing minted). SwiftShader, no phone claim. */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
}

test('ITEMS-E0: village pays only from its treasury (sell button, real taps)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  const vid = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    v.stock.coins = 0;
    v.stock.wood = 10;
    const row = st.inventory.find((r: { id: string; uid?: string }) => r.id === 'wood' && !r.uid);
    if (row) row.qty = 20;
    return v.id as string;
  });
  await page.waitForTimeout(400);
  await tapSel(page, cdp, '[data-act="menu"]');
  await tapSel(page, cdp, '[data-m="market"]');
  await expect(page.locator('.mk-row[data-k="wood"] [data-ms]')).toBeDisabled();
  await expect(page.locator('.mk-row[data-k="wood"] [data-ms]')).toContainText(/no coins|нет монет/);
  await expect(page.locator('[data-treasury]')).toContainText('0');
  await page.screenshot({ path: 'docs/shots/items-e0-unfunded-956x440.png' });
  const before = await page.evaluate((id) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.villages.find((v: { id: string }) => v.id === id).stock.coins = 500; // the village earned money
    return { coins: st.coins, vc: 500 };
  }, vid);
  await page.waitForFunction(() => !(document.querySelector('.mk-row[data-k="wood"] [data-ms]') as HTMLButtonElement)?.disabled, null, { timeout: 10_000 });
  await tapSel(page, cdp, '.mk-row[data-k="wood"] [data-ms]');
  const after = await page.evaluate((id) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    return { coins: st.coins, vc: st.villages.find((v: { id: string }) => v.id === id).stock.coins };
  }, vid);
  expect(after.coins).toBeGreaterThan(before.coins);
  expect(after.coins + after.vc).toBe(before.coins + before.vc);
  await browser.close();
});
