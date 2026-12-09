import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Bug found in the owner's iPhone bench: leaving the page switched Battery Saver on and nothing switched it off. Now it ends when the page is visible again. */
test('battery saver follows the page: hidden -> on, visible again -> off', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const saver = () => page.evaluate(() => (window as any).__tf.state.batterySaver as boolean);
  expect(await saver()).toBe(false);
  const setHidden = (h: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, h);
  await setHidden(true);
  await expect.poll(saver).toBe(true);
  await setHidden(false);
  await expect.poll(saver).toBe(false); // it used to stay on for the rest of the session
  await browser.close();
});
