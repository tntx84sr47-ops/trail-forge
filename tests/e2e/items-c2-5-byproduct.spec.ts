import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS C2-5 at 956x440 (SwiftShader: layout only, no phone claim): a finished plank batch leaves sawdust in the bag and the
 * bag shows its name (EN). The job is set to finish on the next tick (a real craft only takes longer).
 */
type G = { state: any; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('C2-5: planks leave sawdust, visible in the bag (956x440)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: G }).__tf;
    tf.state.inventory.push({ id: 'wood', qty: 60 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 40 });
    tf.state.craftQueue[0].progress = tf.state.craftQueue[0].duration; // finish on the next tick
  });
  await page.waitForFunction(() => (window as unknown as { __tf: G }).__tf.state.craftQueue.length === 0, null, { timeout: 120_000 });
  const saw = await page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.inventory.filter((r: { id: string }) => r.id === 'sawdust').reduce((a: number, r: { qty: number }) => a + r.qty, 0));
  expect(saw).toBeGreaterThan(0);
  await page.evaluate(() => (window as unknown as { __tf: G }).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await expect(page.locator('body')).toContainText('Sawdust', { timeout: 15_000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-c2-5-byproduct-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
