/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W39 in the real client: the world map's 🔍 zooms 2× round you; in child mode a tap on the zoomed map still
 * walks to the spot under the finger; closing the map resets the zoom. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w39-map-zoom-956x440.png.
 */
test('map zoom 2× round you; a child tap on the zoomed map walks to the right place', async () => {
  test.setTimeout(240_000);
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
  const r1 = (await page.locator('#mapV2Canvas').boundingBox())!;
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  expect(zb.height).toBeGreaterThanOrEqual(44);
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  await page.waitForTimeout(400);
  const r2 = (await page.locator('#mapV2Canvas').boundingBox())!;
  expect(r2.width).toBeGreaterThan(r1.width * 1.9); // drawn twice as big (clipped by the frame)
  await page.screenshot({ path: 'docs/shots/world-w39-map-zoom-956x440.png' });
  // a child taps 60 px from "You" on the zoomed map = 30 canvas px = a short walk
  const you = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { x: st.player.position.x, z: st.player.position.z };
  });
  const cv = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const o = getComputedStyle(c).transformOrigin.split(' ').map(parseFloat);
    const r = c.getBoundingClientRect();
    return { ox: o[0]!, oy: o[1]!, left: r.left, top: r.top, w: r.width, half: +c.dataset.half!, side: parseFloat(c.style.width) };
  });
  // the origin (you) sits at left + ox * 2 on screen; tap 60 screen px (30 canvas px) away in a direction with no 🎯
  // straw disc under the finger (W81: a tap on a disc walks to that target instead — e.g. the camp's disc lies east)
  const straw = (await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.straw ?? ''))
    .split(';')
    .filter(Boolean)
    .map((p) => p.split(',').map(Number));
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const dir = dirs.find(([dx, dy]) => straw.every(([qx, qy]) => Math.hypot(cv.ox + dx * 30 - qx!, cv.oy + dy * 30 - qy!) > 26))!;
  expect(dir, 'a free direction round "You"').toBeTruthy();
  const sx = cv.left + cv.ox * 2 + dir[0] * 60;
  const sy = cv.top + cv.oy * 2 + dir[1] * 60;
  await tap(cdp, { x: sx, y: sy });
  await page.waitForTimeout(200);
  const tapped = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.tap ?? '');
  console.log('you', JSON.stringify(you), 'tap', tapped, 'dir', dir, JSON.stringify(cv));
  const [tx, tz] = tapped.split(',').map(Number);
  const metresPerCssPx = (2 * cv.half) / cv.side;
  expect(Math.abs(tx! - (you.x + dir[0] * 30 * metresPerCssPx))).toBeLessThan(metresPerCssPx * 3 + 2);
  expect(Math.abs(tz! - (you.z + dir[1] * 30 * metresPerCssPx))).toBeLessThan(metresPerCssPx * 3 + 2);
  // closing resets the zoom
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 5_000 });
  expect(await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.zoom)).toBe('1');
  await browser.close();
});
