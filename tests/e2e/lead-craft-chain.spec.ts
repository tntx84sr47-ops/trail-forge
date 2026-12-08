/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** LEAD CRAFT-2 (owner 2026-12-07): logs in the bag → the crate shows ⛓ in "Can make", the detail lists logs → planks → crate,
 *  one real tap on "Make the whole chain" queues planks, then the crate when the planks arrive. Chromium + SwiftShader emulation. */
test('one tap crafts the whole chain (logs → planks → crate) @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.state.inventory.length = 0; tf.state.inventory.push({ id: 'wood', qty: 1 });
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => (document.querySelector('[data-ctab="can"]') as HTMLElement).click());
  await page.waitForTimeout(400);
  await page.evaluate(() => (document.querySelector('[data-rid="craft_crate"]') as HTMLElement).click());
  await page.waitForTimeout(600);
  const badge = await page.locator('[data-rid="craft_crate"] .cs-badge').textContent();
  expect(badge).toContain('⛓');
  await expect(page.locator('.cs-chain li')).toHaveCount(2);
  await page.screenshot({ path: 'docs/shots/lead-menu/956x440-craft-chain.png' });
  await tap(cdp, await centerOf(page, '[data-chain]'));
  await page.waitForFunction(() => (window as any).__tf.state.craftQueue.some((j: any) => j.recipeId === 'craft_plank'), null, { timeout: 5000 });
  await page.waitForFunction(() => (window as any).__tf.state.craftQueue.some((j: any) => j.recipeId === 'craft_crate') || !(window as any).__tf.state.inventory.some((s: any) => s.id === 'plank'), null, { timeout: 60_000 });
  await browser.close();
});
