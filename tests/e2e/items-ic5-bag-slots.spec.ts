import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-C5 at 956x440: a Legendary canvas pack (6 slots × 1.22 = 7.32 internally) shows +7 on the bag card and in the
 * grade sheet (6 / 6 / 6 / 6 / 7) — the number the bag cap really adds; before, the card said +6 and the sheet 7.3.
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
test('I-C5: graded bag shows the bag slots that work', async () => {
  test.setTimeout(90_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.inventory.push({ id: 'canvas_pack', qty: 1, uid: 'ic5_pack', g: 4, dur: 40 });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  const i = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.findIndex((r: { uid?: string }) => r.uid === 'ic5_pack'));
  await page.locator(`[data-inv="${i}"]`).click();
  const card = page.locator('#panel .inv-card');
  await expect(card).toContainText('🎒 +7');
  const sheet = page.locator('[data-items-sheet]');
  await expect(sheet).toContainText('+7');
  await expect(sheet).toContainText('6 / 6 / 6 / 6 / 7');
  await expect(sheet).not.toContainText('7.3');
  await page.locator('[data-items-sheet]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ic5-bag-slots-956x440.png' });
  await browser.close();
});
