/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD (owner 2026-12-07: "Jacqueline — I asked you to remove her for now"). A player's game (?jac=0 = what Safari gets) has no
 *  companion: she is not present, not drawn, and the Team menu has no companion toggle. Her save data is kept (hiddenByFeature).
 *  Chromium + SwiftShader emulation, not a physical iPhone. */
test('no Jacqueline in a player game; save keeps her for later @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => {
    const j = (window as any).__tf.state.companions.jacqueline;
    const tg = document.querySelector('[data-party="jac-toggle"]') as HTMLElement | null;
    return { present: j.present, hidden: j.hiddenByFeature === true, toggleShown: !!tg && !tg.hidden && tg.offsetParent !== null };
  });
  expect(s.present).toBe(false);
  expect(s.hidden).toBe(true);
  expect(s.toggleShown).toBe(false);
  await browser.close();
});
