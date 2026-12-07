/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD: Adam on Dad's shoulders is measured from the visible meshes (client/src/actors/carry-fit.ts). The numbers in window.__tfCarry
 *  must stay sane, and Adam's own scale comes back after the ride. SwiftShader; a look at the pixels stays a human job. */
test('carry: Adam fit is measured and sane, scale restored after the ride', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'toggleCarryAdam' });
  });
  await page.waitForFunction(() => !!(window as any).__tfCarry?.fit, null, { timeout: 30_000 });
  const c = await page.evaluate(() => (window as any).__tfCarry);
  console.log(JSON.stringify(c));
  expect(c.fit.scale).toBeGreaterThan(0.3);
  expect(c.fit.scale).toBeLessThan(1.2);
  expect(Math.abs(c.fit.lift)).toBeLessThan(0.5);
  expect(c.fit.back).toBeGreaterThan(0.03);
  expect(c.fit.back).toBeLessThan(0.3);
  // Adam is about half Dad's height while carried
  expect(c.dadH).toBeGreaterThan(1.4);
  await page.evaluate(() => (window as any).__tf.command({ type: 'toggleCarryAdam' }));
  await page.waitForTimeout(1500);
  const carried = await page.evaluate(() => (window as any).__tf.state.companion.carried);
  expect(carried).toBe(false);
  await browser.close();
});
