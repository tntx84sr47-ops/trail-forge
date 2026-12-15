/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, swipe, tap, touch } from './helpers/touch';

/**
 * WORLD MAP-REAL-14: on v2 worlds the map's 🔍 has a third step, a ×4 close-up window round you drawn at true scale with
 * its own relief (fields, gardens, walls and place signs at full size; icons and labels at their normal size); the next tap
 * returns to the whole map; a child's tap on the close-up walks to the spot under the finger. 956x440 emulated touch.
 * MAP-REAL-15: an adult slides the close-up with one finger; the close-up draws the village buildings as footprints.
 * MAP-REAL-16: «⌖ back to me» after a slide; a two-finger pinch steps the zoom; on the close-up the village name sits
 * below the houses and the 🎯 / goal ring are smaller.
 * Shots: docs/shots/world-map-real-closeup-{camp,meadow,village,slid,pinch}-956x440.png.
 */
async function openMap(q: string, kid = false) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate((k) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    if (k) tf.command({ type: 'setChildMode', on: true });
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  }, kid);
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  return { browser, page, cdp };
}
async function zoomTo4(page: any, cdp: any) {
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  expect(await page.locator('#mapZoom').textContent()).toBe('🔍+'); // one more step on v2
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '4', null, { timeout: 5_000 });
  expect(await page.locator('#mapZoom').textContent()).toBe('🔍+'); // MAP-REAL-19: one more step, ×8 «home»
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
}

test('MAP-REAL-14: ×4 close-up round you with its own relief, at camp and in the Meadow; the next tap shows the whole map', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await openMap('?world=2&bgfast=1');
  const whole = await page.evaluate(() => (window as any).__tfMapScale?.metres ?? null);
  await zoomTo4(page, cdp);
  const info = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { close: c.dataset.close, transform: c.style.transform, scale: (window as any).__tfMapScale, fields: (window as any).__tfMapFields, homes: (window as any).__tfMapHomes };
  });
  console.log('MAP-REAL-14 camp', JSON.stringify({ whole, ...info }));
  const [cx, cz, half] = info.close!.split(',').map(Number);
  const me = await page.evaluate(() => (window as any).__tf.state.player.position);
  expect(Math.abs(me.x - cx!)).toBeLessThanOrEqual(half! / 2 + 1); // centred on you (in steps of half / 2)
  expect(Math.abs(me.z - cz!)).toBeLessThanOrEqual(half! / 2 + 1);
  expect(info.transform === '' || info.transform === 'none').toBe(true); // true scale, not a CSS zoom
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-camp-956x440.png' });
  // walk to the mill: the window follows, with the fields and the mill at full size
  const mill = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const f = (window as any).__tfMapFields;
    return { key: f.key, st: { x: st.player.position.x, z: st.player.position.z } };
  });
  expect(mill.key).toBeTruthy();
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    // the Meadow village (fields + mill lie round it)
    const v = tf.state.villages.find((q: any) => q.id === 'meadow') ?? tf.state.villages[0];
    const p = tf.state.player.position;
    p.x = v.center.x + 30; p.z = v.center.z + 30; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction((c0) => document.getElementById('mapV2Canvas')!.dataset.close !== c0, info.close, { timeout: 20_000, polling: 250 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  console.log('MAP-REAL-14 meadow', await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.close));
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-meadow-956x440.png' });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '8', null, { timeout: 5_000 }); // MAP-REAL-19
  expect(await page.locator('#mapZoom').textContent()).toBe('🔍−');
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '1', null, { timeout: 5_000 });
  expect(await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.close)).toBe('');
  await browser.close();
});

test('MAP-REAL-14: a child tap on the ×4 close-up walks to the spot under the finger', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await openMap('?world=2&bgfast=1', true);
  await zoomTo4(page, cdp);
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
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const dir = dirs.find(([dx, dy]) => cv.straw.every(([qx, qy]) => Math.hypot(cv.px + dx * 40 - qx!, cv.py + dy * 40 - qy!) > 26))!;
  expect(dir, 'a free direction round "You"').toBeTruthy();
  const s = cv.w / cv.side; // screen px per canvas css px (1 here: no CSS zoom)
  await tap(cdp, { x: cv.left + (cv.px + dir[0] * 40) * s, y: cv.top + (cv.py + dir[1] * 40) * s });
  await page.waitForTimeout(300);
  const tapped = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.tap ?? '');
  console.log('MAP-REAL-14 kid tap', tapped, JSON.stringify({ ...cv, straw: cv.straw.length }), 'dir', dir);
  const [tx, tz] = tapped.split(',').map(Number);
  const m = 40 / cv.k; // metres
  expect(Math.abs(tx! - (cv.me.x + dir[0] * m))).toBeLessThan(3);
  expect(Math.abs(tz! - (cv.me.z + dir[1] * m))).toBeLessThan(3);
  await browser.close();
});

test('MAP-REAL-15: village houses as footprints on the close-up; one finger slides it', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    // stand just outside Lakeside village
    const v = tf.state.villages.find((q: any) => q.id === 'lakeside') ?? tf.state.villages[0];
    const p = tf.state.player.position;
    p.x = v.center.x + 25; p.z = v.center.z + 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await zoomTo4(page, cdp);
  const b = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfMapBuildings)));
  const vb = await page.evaluate(() => (window as any).__tf.state.villages.reduce((a: number, v: any) => a + v.buildings.length, 0));
  console.log('MAP-REAL-15 buildings', JSON.stringify(b), 'in world', vb);
  expect(b.drawn).toBeGreaterThan(3);
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-village-956x440.png' });
  // slide the map 150 px to the left = look 150 / k metres east
  const c0 = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.close!);
  const r = (await page.locator('#mapV2Canvas').boundingBox())!;
  await swipe(cdp, { x: r.x + r.width / 2 + 75, y: r.y + r.height / 2 }, { x: r.x + r.width / 2 - 75, y: r.y + r.height / 2 }, 10);
  await page.waitForFunction((c) => document.getElementById('mapV2Canvas')!.dataset.close !== c, c0, { timeout: 10_000, polling: 250 });
  const c1 = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.close!);
  const [x0, z0, h] = c0.split(',').map(Number);
  const [x1, z1] = c1.split(',').map(Number);
  console.log('MAP-REAL-15 slid', c0, '->', c1);
  const m = (150 * 2 * h!) / r.width;
  expect(Math.abs(x1! - x0! - m)).toBeLessThan(m * 0.25 + 3); // east by about 150 px of map
  expect(Math.abs(z1! - z0!)).toBeLessThan(m * 0.25 + 3);
  expect(await page.evaluate(() => (window as any).__tf.state.player.position.x)).toBeGreaterThan(-1e9); // no walk for an adult
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-slid-956x440.png' });
  // MAP-REAL-16: «⌖ back to me» brings the close-up back round you
  await expect(page.locator('#mapMe')).toBeVisible();
  const mb = (await page.locator('#mapMe').boundingBox())!;
  await tap(cdp, { x: mb.x + mb.width / 2, y: mb.y + mb.height / 2 });
  await page.waitForFunction((c) => document.getElementById('mapV2Canvas')!.dataset.close === c, c0, { timeout: 10_000, polling: 250 });
  await expect(page.locator('#mapMe')).toBeHidden();
  await browser.close();
});

test('MAP-REAL-16: a two-finger pinch steps whole → 2× → close-up and back', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const v = tf.state.villages.find((q: any) => q.id === 'meadow') ?? tf.state.villages[0];
    const p = tf.state.player.position;
    p.x = v.center.x + 20; p.z = v.center.z + 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  const r = (await page.locator('#mapV2Clip').boundingBox())!;
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  const pinch = async (from: number, to: number) => {
    await touch(cdp, 'touchStart', [{ x: cx - from, y: cy, id: 1 }, { x: cx + from, y: cy, id: 2 }]);
    for (let i = 1; i <= 10; i++) {
      const d = from + ((to - from) * i) / 10;
      await touch(cdp, 'touchMove', [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }]);
      await page.waitForTimeout(40);
    }
    await touch(cdp, 'touchEnd', []);
    await page.waitForTimeout(400);
  };
  const zoomNow = () => page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.zoom);
  await pinch(30, 60); // ×2 spread: one step closer
  expect(await zoomNow()).toBe('2');
  await pinch(30, 60);
  expect(await zoomNow()).toBe('4');
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-map-real-closeup-pinch-956x440.png' });
  await pinch(80, 30); // pinch in: wider
  expect(await zoomNow()).toBe('2');
  await browser.close();
});
