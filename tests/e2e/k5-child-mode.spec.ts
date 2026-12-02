import { test, expect } from '@playwright/test';
import { launch, tap, swipe } from './helpers/touch';

test('K5: child mode — x1.25 buttons, only HP/stamina, tap on the ground walks there, stick cancels', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  const before = await page.evaluate(() => document.querySelector('.orb.attack')!.getBoundingClientRect().width);
  const scale0 = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('hud')!).getPropertyValue('--btn-scale')));

  await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: true }));
  await page.waitForFunction(() => document.getElementById('hud')!.classList.contains('child-mode'), null, { timeout: 15_000 });
  const scale1 = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('hud')!).getPropertyValue('--btn-scale')));
  expect(scale1 / scale0).toBeCloseTo(1.25, 2);
  const after = await page.evaluate(() => document.querySelector('.orb.attack')!.getBoundingClientRect().width);
  expect(after).toBeGreaterThanOrEqual(before * 1.1);

  const shown = await page.evaluate(() =>
    ['.bar.hp', '.bar.sta', '.bar.thi', '.bar.xp', '.bar.labor', '#minimapWrap'].map((s) => {
      const e = document.querySelector(s) as HTMLElement;
      return e && getComputedStyle(e).display !== 'none';
    }),
  );
  const hpH = await page.evaluate(() => document.querySelector('.bar.hp')!.getBoundingClientRect().height);
  expect(hpH).toBeGreaterThan(14);
  expect(shown).toEqual([true, true, false, false, false, false]);
  const tut = await page.evaluate(() => document.querySelector('.tut-text')?.getAttribute('data-i18n'));
  expect(tut).toMatch(/^tutorial\.c/);

  // real tap on the ground in the look zone
  const p0 = await page.evaluate(() => ({ ...(window as any).__tf.game.state.player.position }));
  await tap(cdp, { x: 480, y: 300 }, 90);
  await page.waitForFunction(() => !!(window as any).__tf.game.state.walkTarget, null, { timeout: 15_000 });
  const tgt = await page.evaluate(() => ({ ...(window as any).__tf.game.state.walkTarget }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/K5-child-land.png' });
  await page.waitForFunction(
    ([x, z, px, pz]) => {
      const p = (window as any).__tf.game.state.player.position;
      return Math.hypot(p.x - px, p.z - pz) > Math.hypot(x - px, z - pz) * 0.5 || !(window as any).__tf.game.state.walkTarget;
    },
    [tgt.x, tgt.z, p0.x, p0.z],
    { timeout: 90_000 },
  );

  // a swipe on the look pad (camera look) is NOT a tap-to-walk
  await page.evaluate(() => ((window as any).__tf.game.state.walkTarget = null));
  await swipe(cdp, { x: 500, y: 150 }, { x: 640, y: 160 }, 10);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).__tf.game.state.walkTarget)).toBeNull();

  // stick push cancels a running walk
  await page.evaluate(() => (window as any).__tf.command({ type: 'walkTo', x: (window as any).__tf.game.state.player.position.x + 40, z: (window as any).__tf.game.state.player.position.z }));
  await page.waitForFunction(() => !!(window as any).__tf.game.state.walkTarget);
  await swipe(cdp, { x: 120, y: 280 }, { x: 150, y: 215 }, 8);
  await page.waitForFunction(() => !(window as any).__tf.game.state.walkTarget, null, { timeout: 15_000 });
  await browser.close();
});
