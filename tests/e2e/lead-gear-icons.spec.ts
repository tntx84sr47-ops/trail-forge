import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT ui-art-icons in the equipment screen: the doll silhouette and the better / different / locked / broken marks. */
test('gear screen uses the ChatGPT icons', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    const st = tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.inventory.push({ id: 'axe', qty: 1, g: 3, dur: 120, uid: 'zz-axe-better' });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(1500);
  const worn = page.locator('[data-ld-tab="worn"], .inv-tabs button').filter({ hasText: /worn|надет|на мне/i }).first();
  if (await worn.count()) await worn.click();
  await page.waitForTimeout(800);
  const doll = await page.locator('.eq-hero svg[viewBox="0 0 160 220"]').count();
  console.log('doll icon', doll);
  await page.screenshot({ path: 'docs/shots/lead-gear-icons-956x440.png' });
  expect(doll).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await browser.close();
});
