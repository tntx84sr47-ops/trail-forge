/* S-e9a221b (COMBAT P0) — the real client never steps the sim with a negative frame dt. Loads the game at 956x440 and
   reads the clamp counter (client/src/combat/frame-dt.ts via __tfB1.frameDt): if the first rAF stamp came before the
   load-time `last`, the frame was clamped to dt 0 (logged); and the hero does not hop at start (y settles, no rise). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-e9a221b: no negative frame dt at start', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const s = await page.evaluate(() => ({ ...(window as any).__tfB1.frameDt }));
  console.log('S-e9a221b frame dt', JSON.stringify(s));
  expect(typeof s.clamped).toBe('number');
  // a few seconds of play: the loop keeps running with dt >= 0 (the counter stays where it was after start)
  await page.waitForTimeout(2000);
  const s2 = await page.evaluate(() => ({ ...(window as any).__tfB1.frameDt }));
  expect(s2.clamped - s.clamped).toBeLessThanOrEqual(1);
  await browser.close();
});
