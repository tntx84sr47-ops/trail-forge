import { test, expect } from '@playwright/test';
import { launch, touch, tap, centerOf } from './helpers/touch';

/** Owner phone bug: Action held at a signpost opened the travel window, then no button could close it (hold re-opened it every frame). */
test('L11: signpost window closes even if the Action finger never lifts @874x402', async () => {
  test.setTimeout(120_000);
  const { page, cdp } = await launch({ width: 874, height: 402 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.familyMode = false;
    tf.state.player.position.x = tf.state.camp.x + 4.5;
    tf.state.player.position.z = tf.state.camp.z - 3.5;
    tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(500);
  const a = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ id: 7, x: a.x, y: a.y }]); // finger stays down: no touchEnd, like the phone
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe('travel');
  const close = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Close' && x.getBoundingClientRect().width > 0)!;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await touch(cdp, 'touchEnd', []); // physical release (the browser may or may not tell the orb)
  await page.waitForTimeout(300);
  await touch(cdp, 'touchStart', [{ id: 8, x: close.x, y: close.y }]);
  await page.waitForTimeout(80);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe(null);
});

test('L11: tapping the world closes the signpost window; Craft/Bag open on the first tap @874x402', async () => {
  test.setTimeout(120_000);
  const { page, cdp } = await launch({ width: 874, height: 402 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.familyMode = false;
    tf.state.player.position.x = tf.state.camp.x + 4.5;
    tf.state.player.position.z = tf.state.camp.z - 3.5;
    tf.command({ type: 'openPanel', panel: 'travel' });
  });
  await page.waitForTimeout(400);
  const panel = () => page.evaluate(() => (window as any).__tf.state.panel);
  await tap(cdp, { x: 100, y: 200 }); // empty world, left of the window
  await page.waitForTimeout(400);
  expect(await panel()).toBe(null);
  // hold Action (finger stays), window opens, then Bag and Craft must work on first tap
  const a = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ id: 7, x: a.x, y: a.y }]);
  await page.waitForTimeout(400);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  await tap(cdp, await centerOf(page, '[data-act="bag"]'));
  await page.waitForTimeout(500);
  expect(await panel()).toBe('inventory');
  await tap(cdp, await centerOf(page, '[data-act="craft"]'));
  await page.waitForTimeout(500);
  expect(await panel()).toBe('craft');
});
