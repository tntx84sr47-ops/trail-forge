import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

/** Owner phone bug: with the stick held, HUD buttons often needed several taps. One tap must act exactly once. */
test('L11: Bag/Craft open on the first tap while the stick finger is down @874x402', async () => {
  test.setTimeout(120_000);
  const { page, cdp } = await launch({ width: 874, height: 402 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(400);
  const panel = () => page.evaluate(() => (window as any).__tf.state.panel);
  const stick = { id: 1, x: 120, y: 300 };
  await touch(cdp, 'touchStart', [stick]);
  await touch(cdp, 'touchMove', [{ ...stick, x: 150, y: 270 }]);
  for (const [sel, want] of [['[data-act="bag"]', 'inventory'], ['[data-act="craft"]', 'craft']] as const) {
    const b = await centerOf(page, sel);
    await touch(cdp, 'touchStart', [{ id: 1, x: 150, y: 270 }, { id: 2, x: b.x, y: b.y }]);
    await page.waitForTimeout(70);
    await touch(cdp, 'touchEnd', [{ id: 2, x: b.x, y: b.y }]);
    await page.waitForTimeout(500);
    expect(await panel()).toBe(want);
  }
  await touch(cdp, 'touchEnd', []);
});
