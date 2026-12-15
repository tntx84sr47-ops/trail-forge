/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, swipe, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-17: the family (v1) world's map gets the close-up too — 🔍 twice = a ~250 m true-scale window round you
 * with its own relief, the village houses as footprints (the 🏘️ sign gives way to the plan); a child's tap walks to the
 * spot under the finger; an adult slides it and «⌖ back to me» returns. 956x440 emulated touch.
 * Shots: docs/shots/world-map-real-closeup-v1-{village,kid}-956x440.png.
 */
async function openV1(kid: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1&bgfast=1'); // ?world: a webdriver adult may open the v1 map (canSwitchWorld)
  await page.evaluate((k) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    if (k) tf.command({ type: 'setChildMode', on: true });
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    // stand ~60 m from the first village (outside it: at a village the minimap opens the village panel / its card)
    const v = tf.state.villages[0];
    const p = tf.state.player.position;
    p.x = v.center.x + 42; p.z = v.center.z + 42; p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, kid);
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) { // the story's chats may open over the HUD: close them and tap again
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 2_000 });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '4', null, { timeout: 5_000 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  return { browser, page, cdp };
}

test('MAP-REAL-17: the family map close-up — houses as a plan, slide and back to me', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await openV1(false);
  const info = await page.evaluate(() => ({ close: document.getElementById('mapV2Canvas')!.dataset.close, b: (window as any).__tfMapBuildings, scale: (window as any).__tfMapScale }));
  console.log('MAP-REAL-17 v1', JSON.stringify(info));
  const [, , half] = info.close!.split(',').map(Number);
  expect(half).toBe(125);
  expect(info.b.drawn).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-v1-village-956x440.png' });
  const r = (await page.locator('#mapV2Canvas').boundingBox())!;
  await swipe(cdp, { x: r.x + r.width / 2 - 60, y: r.y + r.height / 2 }, { x: r.x + r.width / 2 + 60, y: r.y + r.height / 2 }, 10);
  await page.waitForFunction((c) => document.getElementById('mapV2Canvas')!.dataset.close !== c, info.close, { timeout: 10_000, polling: 250 });
  await expect(page.locator('#mapMe')).toBeVisible();
  const mb = (await page.locator('#mapMe').boundingBox())!;
  await tap(cdp, { x: mb.x + mb.width / 2, y: mb.y + mb.height / 2 });
  await page.waitForFunction((c) => document.getElementById('mapV2Canvas')!.dataset.close === c, info.close, { timeout: 10_000, polling: 250 });
  await browser.close();
});

test('MAP-REAL-17: a child tap on the family map close-up walks to the spot under the finger', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await openV1(true);
  const cv = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const p = (window as any).__tf.state.player.position;
    const [cx, cz, half] = c.dataset.close!.split(',').map(Number);
    const side = parseFloat(c.style.width);
    const k = side / (2 * half!);
    const straw = (c.dataset.straw ?? '').split(';').filter(Boolean).map((s) => s.split(',').map(Number));
    return { left: r.left, top: r.top, w: r.width, side, k, me: { x: p.x, z: p.z }, px: (p.x - cx! + half!) * k, py: (p.z - cz! + half!) * k, straw };
  });
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-v1-kid-956x440.png' });
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const dir = dirs.find(([dx, dy]) => cv.straw.every(([qx, qy]) => Math.hypot(cv.px + dx * 40 - qx!, cv.py + dy * 40 - qy!) > 26))!;
  expect(dir).toBeTruthy();
  const s = cv.w / cv.side;
  await tap(cdp, { x: cv.left + (cv.px + dir[0] * 40) * s, y: cv.top + (cv.py + dir[1] * 40) * s });
  await page.waitForTimeout(300);
  const tapped = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.tap ?? '');
  console.log('MAP-REAL-17 kid tap', tapped, 'dir', dir, 'k', cv.k);
  const [tx, tz] = tapped.split(',').map(Number);
  expect(Math.abs(tx! - (cv.me.x + dir[0] * 40 / cv.k))).toBeLessThan(3);
  expect(Math.abs(tz! - (cv.me.z + dir[1] * 40 / cv.k))).toBeLessThan(3);
  await browser.close();
});
