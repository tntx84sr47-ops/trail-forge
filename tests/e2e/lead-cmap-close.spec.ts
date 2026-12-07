/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/** LEAD (e2e audit 2026-12-07): the Craft map ✕ must be the topmost thing at its centre (the EN chip used to sit over it), a real tap closes it
 *  and does not flip the language. Chromium + SwiftShader emulation, not a physical iPhone. */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`craft map close is topmost and closes by a real tap @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(120_000);
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      (window as any).__tf.state.quests.scenes.length = 0;
      (window as any).__tf.command({ type: 'openPanel', panel: 'craftmap' });
    });
    await page.waitForSelector('.cm-close', { state: 'visible' });
    await page.waitForTimeout(600);
    const lang0 = await page.evaluate(() => document.documentElement.lang || localStorage.getItem('tf_lang') || '');
    const top = await page.evaluate(() => {
      const e = document.querySelector('.cm-close') as HTMLElement;
      const b = e.getBoundingClientRect();
      const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) as HTMLElement | null;
      return !!t && (t === e || e.contains(t));
    });
    expect(top, 'the ✕ is topmost').toBe(true);
    await tap(cdp, await centerOf(page, '.cm-close'));
    await page.waitForFunction(() => (window as any).__tf.state.panel === null, null, { timeout: 5000 });
    const lang1 = await page.evaluate(() => document.documentElement.lang || localStorage.getItem('tf_lang') || '');
    expect(lang1, 'the tap did not flip the language').toBe(lang0);
    await browser.close();
  });
}

test('pause ✕ is topmost and closes by a real tap @844x390 (the Craft icon used to cover it)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 844, height: 390 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    (window as any).__tf.state.quests.scenes.length = 0;
    (window as any).__tf.command({ type: 'openPanel', panel: 'pause' });
  });
  await page.waitForSelector('.pn-x', { state: 'visible' });
  await page.waitForTimeout(600);
  const top = await page.evaluate(() => {
    const e = document.querySelector('.pn-x') as HTMLElement;
    const b = e.getBoundingClientRect();
    const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) as HTMLElement | null;
    return !!t && (t === e || e.contains(t));
  });
  expect(top, 'the ✕ is topmost').toBe(true);
  await tap(cdp, await centerOf(page, '.pn-x'));
  await page.waitForFunction(() => (window as any).__tf.state.panel === null, null, { timeout: 5000 });
  await browser.close();
});
