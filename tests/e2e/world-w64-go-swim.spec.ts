/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W64 (S-7ee2a24) in the real client: the child map (world v2) shows «🏊 Go swimming» above the goal button; a
 * real tap starts the routed walk to the bank behind the diving stone and closes the map; the child gets there.
 * Adults do not get the button. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w64-go-swim-956x440.png.
 */
test('child map: «Go swimming» walks to the swimming hole', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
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
  const sb = page.locator('#mapGoSwim');
  await expect(sb).toBeVisible();
  expect(await sb.textContent()).toMatch(/Go swimming|Иди купаться/);
  const bb = (await sb.boundingBox())!;
  expect(bb.height).toBeGreaterThanOrEqual(44);
  // it does not sit on the goal button
  const gb = page.locator('#mapGoGoal');
  if (await gb.isVisible()) {
    const g = (await gb.boundingBox())!;
    expect(bb.y + bb.height).toBeLessThanOrEqual(g.y + 1);
  }
  await page.screenshot({ path: 'docs/shots/world-w64-go-swim-956x440.png' });
  await tap(cdp, { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 });
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => ({ tap: document.getElementById('mapV2Canvas')!.dataset.tap ?? '', walking: !!(window as any).__tf.state.walkTarget }));
  console.log('W64 go', JSON.stringify(r));
  expect(r.walking).toBe(true);
  expect(r.tap).toBe('618,423'); // the bank 3 m behind the diving stone (swimWalkTarget, same on every seed)
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 });
  const end = await page.evaluate(() => {
    const tf = (window as any).__tf;
    for (let i = 0; i < 20 * 300 && tf.state.walkTarget; i++) tf.tick(0.05);
    const p = tf.state.player.position;
    return { walking: !!tf.state.walkTarget, d: Math.hypot(p.x - 618.2, p.z - 422.63) };
  });
  console.log('W64 end', JSON.stringify(end));
  expect(end.walking).toBe(false);
  expect(end.d).toBeLessThan(2);
  await browser.close();
});

test('adult: no «Go swimming» button', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(600);
  await expect(page.locator('#mapGoSwim')).toBeHidden();
  await browser.close();
});
