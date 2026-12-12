import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS IQ2 stage 1 on the phone: the craft window lists the new materials and tier-2 gear with their own icon, name and
 * description (canvas coat card); a field hat is made by hand from canvas + thread and worn.
 */
const VP = { width: 956, height: 440 };
type G = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('IQ2 I1: new materials and the canvas coat in the craft window', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: G }).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    tf.state.inventory.push({ id: 'canvas', qty: 2 }, { id: 'strap', qty: 3 }, { id: 'thread', qty: 6 });
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  // LEAD #958: the window opens on "Can make"; the coat needs a workbench, so look in All
  await page.locator('.craft-sheet [data-ctab="all"]').click({ timeout: 10_000 });
  await page.locator('.craft-sheet [data-rid="craft_canvas_coat"]').first().click({ timeout: 10_000 });
  await expect(page.locator('.craft-sheet .cs-title')).toContainText('Canvas coat');
  await expect(page.locator('.craft-sheet .cs-desc')).toContainText('Warmest coat');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-iq2-i1-canvas-coat-956x440.png' });
  // made by hand (no station): the field hat, from the same canvas + thread
  await page.locator('.craft-sheet [data-rid="craft_field_hat"]').first().click({ timeout: 10_000 });
  await page.locator('.craft-sheet [data-make]').click({ timeout: 10_000 });
  const made = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: G }).__tf;
    for (let i = 0; i < 200 && !tf.state.inventory.some((r: { id: string }) => r.id === 'field_hat'); i++) await new Promise((r) => setTimeout(r, 100));
    tf.command({ type: 'equip', itemId: 'field_hat' });
    return tf.state.equipment.head;
  });
  expect(made).toBe('field_hat');
  await browser.close();
});
