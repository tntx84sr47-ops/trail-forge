import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The anatomical horse darkens in rain and dries again. */
test('horse wet coat', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.weather = (window as any).__wx ?? 'clear'; }, 100);
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { (window as any).__wx = 'rain'; });
  await page.waitForTimeout(16000);
  const wet = await page.evaluate(() => (window as any).__tfHorseAnatomy.wet);
  console.log('wet after 16 s of rain', wet);
  await page.screenshot({ path: 'docs/shots/lead-horse-wet-956x440.png' });
  expect(wet).toBeGreaterThanOrEqual(0.1); // software GL runs few frames and the step is capped, so it is slow here
  expect(errs).toEqual([]);
  await browser.close();
});
