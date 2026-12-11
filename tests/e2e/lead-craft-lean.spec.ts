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
  // the boom distance itself (screen height of the hero also moves with the boot-time camera settle and the FOV, and the
  // software-GL frame rate makes the 15 % ease take seconds: poll instead of sleeping a fixed time)
  const dist = () => page.evaluate(() => (window as any).__tf.cameraHeroDist() as number);
  const stable = async () => {
    let prev = await dist();
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      const d = await dist();
      if (Math.abs(d - prev) < 0.02) return d;
      prev = d;
    }
    return prev;
  };
  const idle = await stable();
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.inventory.push({ id: 'fiber', qty: 40 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_cloth_hat', qty: 5 });
  });
  await page.waitForFunction(() => (window as any).__tf.state.player.anim === 'craft', null, { timeout: 30_000 });
  await expect.poll(dist, { timeout: 40_000, intervals: [500] }).toBeLessThan(idle * 0.95);
  const crafting = await stable();
  await page.evaluate(() => { (window as any).__tf.state.craftQueue.length = 0; });
  await expect.poll(dist, { timeout: 40_000, intervals: [500] }).toBeGreaterThan(crafting * 1.03);
  const after = await stable();
  console.log('LEAN boom idle/craft/after', idle.toFixed(2), crafting.toFixed(2), after.toFixed(2));
  await browser.close();
});
