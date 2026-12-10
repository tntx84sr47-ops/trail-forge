import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The craft sheet shows the profession rank of the selected recipe (ChatGPT craft-progression-art view). */
test('craft sheet profession strip', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; });
  await page.click('[data-act="craft"]');
  await page.waitForSelector('.craft-sheet');
  await page.fill('.cs-search', 'axe');
  await page.waitForTimeout(600);
  await page.locator('.cs-list > *').first().click();
  await page.waitForTimeout(600);
  const n = await page.locator('.cs-prof').count();
  console.log('strips', n, await page.locator('.cs-prof').first().textContent().catch(() => null));
  await page.screenshot({ path: 'docs/shots/lead-craft-prof-956x440.png' });
  expect(n).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await browser.close();
});
