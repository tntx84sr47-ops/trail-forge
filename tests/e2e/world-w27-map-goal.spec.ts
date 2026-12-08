/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W27 (S-507ba4a + S-4ca26a7) in the real client: child mode, both worlds. The child map shows the quest goal
 * (gold ring + "Goal") and a big "Go to the goal" button; a real tap on it starts the routed walk to the goal and closes
 * the map. 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w27-map-goal-v{1,2}-956x440.png.
 */
for (const wv of [1, 2] as const) {
  test(`child map (world v${wv}): quest goal star + 'go to the goal' button walks there`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=${wv}`);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      tf.command({ type: 'setChildMode', on: true });
    });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    await page.waitForTimeout(600);
    const goal = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.goal ?? '');
    console.log('goal', goal);
    expect(goal).not.toBe('');
    const gb = page.locator('#mapGoGoal');
    await expect(gb).toBeVisible();
    expect(await gb.textContent()).toMatch(/Go to the goal|Идти к цели/);
    await page.screenshot({ path: `docs/shots/world-w27-map-goal-v${wv}-956x440.png` });
    const bb = (await gb.boundingBox())!;
    expect(bb.height).toBeGreaterThanOrEqual(44);
    await tap(cdp, { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 });
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => ({ tap: document.getElementById('mapV2Canvas')!.dataset.tap ?? '', walking: !!(window as any).__tf.state.walkTarget }));
    console.log('go', JSON.stringify(r));
    expect(r.tap).toBe(goal);
    expect(r.walking).toBe(true);
    await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 });
    await browser.close();
  });
}

test('adult: no goal button (the map stays a map)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(600);
  await expect(page.locator('#mapGoGoal')).toBeHidden();
  await browser.close();
});
