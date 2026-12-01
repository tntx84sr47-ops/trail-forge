import { test, expect } from '@playwright/test';
import { launch, touch, tap, centerOf, swipe } from './helpers/touch';

test('H3: tutorial shows one hint at a time, advances by real actions, Skip tap does not hit the menu', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch();
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: { game: { state: { hotbar: (string | null)[]; hotbarIndex: number } } } }).__tf.game.state;
    st.hotbar[0] = 'axe';
    st.hotbarIndex = 0;
  });
  const info = () =>
    page.evaluate(() => {
      const el = document.getElementById('tutorial') as HTMLElement;
      const vis = getComputedStyle(el).display !== 'none' && !el.hidden;
      return { vis, place: el.dataset.place, text: el.querySelector('.tut-text')?.textContent ?? '' };
    });
  await page.waitForTimeout(500);
  let i = await info();
  expect(i.vis).toBe(true);
  expect(i.place).toBe('stick');

  await touch(cdp, 'touchStart', [{ x: 150, y: 280, id: 1 }]);
  for (let k = 1; k <= 10; k++) {
    await touch(cdp, 'touchMove', [{ x: 150, y: 280 - 8 * k, id: 1 }]);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(200);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  i = await info();
  expect(i.place, 'after stick → look hint').toBe('look');

  await swipe(cdp, { x: 560, y: 200 }, { x: 720, y: 200 }, 14);
  await page.waitForTimeout(300);
  i = await info();
  expect(i.place, 'after swipe → action hint').toBe('action');

  await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
  await page.waitForTimeout(300);
  i = await info();
  expect(i.place, 'after action → bag hint').toBe('bag');

  await tap(cdp, await centerOf(page, '[data-act="bag"]'), 80);
  await page.waitForTimeout(400);
  expect((await info()).vis, 'hidden while panel open').toBe(false);
  await tap(cdp, await centerOf(page, '[data-act="bag"]'), 80);
  await page.waitForTimeout(300);
  await browser.close();
});

test('H3: Skip by real touch dismisses and does not open the menu', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch();
  await page.waitForTimeout(500);
  const skip = await centerOf(page, '#tutSkip');
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, skip);
  expect(hit).toBe('tutSkip');
  await tap(cdp, skip, 80);
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({
    vis: getComputedStyle(document.getElementById('tutorial')!).display !== 'none',
    panel: (window as unknown as { __tf: { state: { panel: string | null } } }).__tf.state.panel,
  }));
  expect(r.vis).toBe(false);
  expect(r.panel).toBeNull();
  await browser.close();
});
