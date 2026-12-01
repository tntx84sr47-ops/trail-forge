import { test, expect } from '@playwright/test';
import { launch, touch, swipe } from './helpers/touch';

type Basis = { right: [number, number, number]; forward: [number, number, number] };
const basis = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __tf: { cameraBasis: () => Basis } }).__tf.cameraBasis());
const pos = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number } } } } }).__tf.state.player.position;
    return { x: p.x, z: p.z };
  });

test('H1: right half hit-test is look pad, left is stick zone', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch();
  const ids = await page.evaluate(() => {
    const id = (x: number, y: number) => document.elementFromPoint(x, y)?.id ?? document.elementFromPoint(x, y)?.className;
    return { right: id(650, 200), left: id(100, 250), mid: id(400, 300), farRight: id(800, 120) };
  });
  expect(ids.right).toBe('lookPad');
  expect(ids.farRight).toBe('lookPad');
  expect(ids.left).toBe('stickZone');
  await browser.close();
});

test('H1: real touch swipe on right turns camera right, hero does not walk', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch();
  await page.waitForTimeout(600);
  const b0 = await basis(page);
  const p0 = await pos(page);
  await swipe(cdp, { x: 600, y: 200 }, { x: 740, y: 200 }, 16);
  await page.waitForTimeout(300);
  const b1 = await basis(page);
  const p1 = await pos(page);
  const align = b1.forward[0] * b0.right[0] + b1.forward[2] * b0.right[2];
  expect(align, 'forward turns toward old right').toBeGreaterThan(0.25);
  expect(Math.hypot(p1.x - p0.x, p1.z - p0.z), 'hero did not move').toBeLessThan(0.5);
  await browser.close();
});

test('H1: stick on the left and swipe on the right work simultaneously', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch();
  await page.waitForTimeout(600);
  const b0 = await basis(page);
  const p0 = await pos(page);
  const stick = { x: 150, y: 280, id: 1 };
  const look = { x: 560, y: 200, id: 2 };
  await touch(cdp, 'touchStart', [stick, look]);
  for (let i = 1; i <= 16; i++) {
    await touch(cdp, 'touchMove', [
      { x: stick.x, y: stick.y - 4 * i, id: 1 },
      { x: look.x + 10 * i, y: look.y, id: 2 },
    ]);
    await new Promise((r) => setTimeout(r, 40));
  }
  await page.waitForTimeout(300);
  const b1 = await basis(page);
  const p1 = await pos(page);
  await touch(cdp, 'touchEnd', []);
  const align = b1.forward[0] * b0.right[0] + b1.forward[2] * b0.right[2];
  expect(align, 'camera turned right').toBeGreaterThan(0.25);
  expect(Math.hypot(p1.x - p0.x, p1.z - p0.z), 'hero walked via stick').toBeGreaterThan(0.8);
  await browser.close();
});
