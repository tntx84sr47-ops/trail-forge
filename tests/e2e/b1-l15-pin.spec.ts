/* L15 in the real client (956x440, real CDP taps): Menu → Parental. Choosing "adult" without the PIN is refused (the
   profile stays child); typing the PIN and tapping Unlock, then choosing "adult", switches the profile. */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('L15: child → adult needs the PIN (parental panel, real taps)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const profile = () => page.evaluate(() => (window as any).__tf.state.parental.profile as string);
  await page.evaluate(() => {
    const par = (window as any).__tf.state.parental;
    par.profile = 'child';
    par.pinOkUntil = 0;
  });
  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 90);
  await page.waitForFunction(() => !!document.querySelector('[data-m="parental"]'), null, { timeout: 10_000 });
  // the menu scrolls (Resume stays on top): bring the item into view, then a real tap
  await page.evaluate(() => document.querySelector('[data-m="parental"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-m="parental"]'));
  await page.waitForSelector('#prof', { state: 'visible', timeout: 10_000 });
  await page.selectOption('#prof', 'adult');
  await page.waitForTimeout(300);
  expect(await profile()).toBe('child');
  // Set the first PIN, unlock with it, then choose adult again.
  await page.fill('#pin', '2580');
  await tap(cdp, await centerOf(page, '[data-p="setpin"]'));
  await page.waitForSelector('#pin', { state: 'visible', timeout: 10_000 });
  await page.fill('#pin', '2580');
  await tap(cdp, await centerOf(page, '[data-p="unlock"]'));
  await page.waitForSelector('#prof', { state: 'visible', timeout: 10_000 });
  await page.selectOption('#prof', 'adult');
  await page.waitForFunction(() => (window as any).__tf.state.parental.profile === 'adult', null, { timeout: 5_000 });
  await page.screenshot({ path: 'docs/shots/b1-l15-pin-956x440.png' });
  await browser.close();
});
