/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD CRAFT-2 3c: while the hero works at a craft the camera boom eases 15 % closer (he reads larger on screen) and goes
 *  back when the craft ends. Chromium + SwiftShader emulation. */
test('camera leans in while crafting and back out after @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
  });
  const heroPx = () => page.evaluate(() => {
    const tf = (window as any).__tf; const p = tf.state.player.position;
    const a = tf.screenOf(p.x, p.y, p.z), b = tf.screenOf(p.x, p.y + 1.7, p.z);
    return Math.abs(a.top - b.top);
  });
  await page.waitForTimeout(2500);
  const idle = await heroPx();
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.inventory.push({ id: 'fiber', qty: 40 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_cloth_hat', qty: 5 });
  });
  await page.waitForFunction(() => (window as any).__tf.state.player.anim === 'craft', null, { timeout: 30_000 });
  await page.waitForTimeout(3500);
  const crafting = await heroPx();
  expect(crafting).toBeGreaterThan(idle * 1.05);
  await page.evaluate(() => { (window as any).__tf.state.craftQueue.length = 0; });
  await page.waitForTimeout(4000);
  const after = await heroPx();
  expect(after).toBeLessThan(crafting * 0.98);
  console.log('LEAN px idle/craft/after', Math.round(idle), Math.round(crafting), Math.round(after));
  await browser.close();
});
