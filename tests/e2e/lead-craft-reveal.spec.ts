/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD CRAFT-2 3a: a crafted graded item gets its moment — a card with the item, its name and the grade in words and colour
 *  (not "grade 3 (0 common … 4 legendary)"). Chromium + SwiftShader emulation. */
test('crafted graded item shows a reveal card @956x440', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    tf.state.inventory.push({ id: 'fiber', qty: 4 });
    tf.state.craftQueue.length = 0;
    tf.command({ type: 'craftQueue', recipeId: 'craft_cloth_hat', qty: 1 });
  });
  await page.waitForSelector('#tf-craft-reveal.on', { timeout: 60_000 });
  await page.evaluate(() => { (window as any).__tfRevealHold = true; });
  const txt = await page.evaluate(() => (document.getElementById('tf-craft-reveal') as HTMLElement).innerText);
  expect(txt).toMatch(/Made|Готово/);
  expect(txt).not.toMatch(/\(0 /);
  // hold the next card for the screenshot (SwiftShader capture is slower than the 1.8 s the card stays), then tap closes it
  await page.evaluate(() => { const tf = (window as any).__tf; tf.state.inventory.push({ id: 'fiber', qty: 4 }); tf.command({ type: 'craftQueue', recipeId: 'craft_cloth_hat', qty: 1 }); document.getElementById('tf-craft-reveal')!.classList.remove('on'); });
  await page.waitForSelector('#tf-craft-reveal.on', { timeout: 60_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/lead-menu/956x440-craft-reveal.png' });
  await page.locator('#tf-craft-reveal').click();
  await page.waitForFunction(() => !document.querySelector('#tf-craft-reveal.on'), null, { timeout: 5000 });
  await browser.close();
});
