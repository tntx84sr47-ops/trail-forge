import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS IQ1: the craft sheet on a phone. "Max" fills a stack batch up to 100 (was 20), the queue label shows used/slots,
 * and ▲ moves a waiting job up. SHOT_TAG=before on main shoots the old sheet for the before/after report.
 */
const VP = { width: 956, height: 440 };
const TAG = process.env.SHOT_TAG ?? 'after';
type G = { state: any; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('IQ1: craft queue — big batch, slots counter, reorder', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: G }).__tf;
    document.getElementById('tutSkip')?.click();
    tf.state.inventory.push({ id: 'wood', qty: 150 }, { id: 'fiber', qty: 12 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_cloth', qty: 2 }); // a running job first
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  await page.locator('.craft-sheet [data-rid="craft_plank"]').first().click({ timeout: 10_000 });
  await page.locator('.craft-sheet [data-q="max"]').click({ timeout: 10_000 });
  await page.locator('.craft-sheet [data-make]').click({ timeout: 10_000 });
  const q = await page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.craftQueue.map((j: { recipeId: string; qty: number }) => `${j.recipeId}x${j.qty}`));
  if (TAG === 'before') expect(q).toEqual(['craft_clothx2', 'craft_plankx20']);
  else {
    expect(q).toEqual(['craft_clothx2', 'craft_plankx100']);
    await expect(page.locator('.craft-sheet .cs-qslots')).toHaveText(/^2\/\d+$/);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/shots/items-iq1-queue-${TAG}-956x440.png` });
  if (TAG !== 'before') {
    await page.locator('.craft-sheet [data-cqu="1"]').click({ timeout: 10_000 });
    const q2 = await page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.craftQueue.map((j: { recipeId: string }) => j.recipeId));
    expect(q2).toEqual(['craft_plank', 'craft_cloth']);
    // cancel the moved 100-plank batch: the wood comes back (minus any plank already finished)
    await page.locator('.craft-sheet [data-cqx="0"]').click({ timeout: 10_000 });
    const wood = await page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.inventory.filter((r: { id: string; g?: number }) => r.id === 'wood' && r.g === undefined).reduce((a: number, r: { qty: number }) => a + r.qty, 0));
    expect(wood).toBeGreaterThanOrEqual(149);
  }
  await browser.close();
});
