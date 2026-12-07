import { test, expect } from '@playwright/test';
import { launch, touch, centerOf, settled } from './helpers/touch';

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
    tf.command({ type: 'setQuality', q: 'low' });
  });
  await page.waitForTimeout(400);
  const panel = () => page.evaluate(() => (window as any).__tf.state.panel);
  const stick = { id: 1, x: 120, y: 300 };
  await touch(cdp, 'touchStart', [stick]);
  await touch(cdp, 'touchMove', [{ ...stick, x: 150, y: 270 }]);
  await page.waitForTimeout(250); // a real thumb rests on the stick for more than a millisecond before the other finger comes down
  for (const [sel, want] of [['[data-act="bag"]', 'inventory'], ['[data-act="craft"]', 'craft']] as const) {
    await settled(page, sel); // the HUD buttons may still be laying out right after the launch
    const b = await centerOf(page, sel);
    await touch(cdp, 'touchStart', [{ id: 1, x: 150, y: 270 }, { id: 2, x: b.x, y: b.y }]);
    await touch(cdp, 'touchEnd', [{ id: 2, x: b.x, y: b.y }]); // a quick tap: under SwiftShader each CDP call already costs hundreds of ms of event time, and the rescue ignores presses over 500 ms
    await page.waitForTimeout(500);
    expect(await panel()).toBe(want);
  }
  await touch(cdp, 'touchEnd', []);
});
