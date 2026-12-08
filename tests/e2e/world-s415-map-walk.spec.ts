import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * S-415d853 (LEAD pick, P0): in child mode a tap on the v2 world map walks the hero there on the planned route. Real taps
 * (CDP touch) at 956x440: the big child-mode Map button (the minimap is hidden there) → map → tap the nearest village on the map → the map closes, the walk starts and the hero
 * gets closer to the village along the route. Adults: the same tap does nothing (the map stays a map).
 */
const VP = { width: 956, height: 440 };
async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
}
const isOpen = (page: Page) => page.evaluate(() => !(document.getElementById('mapV2') as HTMLElement).hidden);
/** Screen point of the nearest village on the open map (same transform as map-v2 geometry). */
const villageOnMap = (page: Page) =>
  page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    const v = [...st.villages].sort((a: any, b: any) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0];
    const cv = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const r = cv.getBoundingClientRect();
    const half = Number(cv.dataset.half);
    return { v: { x: v.center.x, z: v.center.z, id: v.id }, px: { x: r.left + ((v.center.x + half) / (2 * half)) * r.width, y: r.top + ((v.center.z + half) / (2 * half)) * r.height }, start: { x: p.x, z: p.z } };
  });

test('S-415d853: child taps a village on the map, the hero walks there; an adult tap does nothing', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await ready(page);
  // adult first: a tap on the map does not start a walk
  await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: false }));
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(1500);
  expect(await isOpen(page)).toBe(true);
  const a = await villageOnMap(page);
  await tap(cdp, a.px);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).__tf.state.walkTarget)).toBeNull();
  await tap(cdp, await centerOf(page, '#mapV2Close'));
  await page.waitForTimeout(400);

  // child mode: the same tap walks
  await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: true }));
  await page.waitForTimeout(900); // the minimap is hidden in child mode: the big Map button takes its place
  await page.screenshot({ path: 'docs/shots/world-s415-kid-map-button-956x440.png' });
  await tap(cdp, await centerOf(page, '#mapV2Kid'));
  await page.waitForTimeout(1500);
  expect(await isOpen(page)).toBe(true);
  const title = await page.evaluate(() => (document.querySelector('#mapV2 div div') as HTMLElement | null)?.parentElement?.textContent ?? '');
  expect(title).toMatch(/tap a spot to walk there|нажми — пойдём туда/);
  await page.screenshot({ path: 'docs/shots/world-s415-map-child-956x440.png' });
  const c = await villageOnMap(page);
  await tap(cdp, c.px);
  await page.waitForTimeout(500);
  expect(await isOpen(page), 'the map closes so the walk is not cancelled').toBe(false);
  const wt = await page.evaluate(() => (window as any).__tf.state.walkTarget);
  expect(wt, 'the walk started').not.toBeNull();
  const d0 = Math.hypot(c.start.x - c.v.x, c.start.z - c.v.z);
  await page.waitForTimeout(12_000);
  const after = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
  const d1 = Math.hypot(after.x - c.v.x, after.z - c.v.z);
  console.log('S415 village', c.v.id, 'distance', d0.toFixed(1), '→', d1.toFixed(1));
  // headless software GL runs a few fps with dt capped, so the hero covers only metres here; the arrival itself is pinned
  // in tests/world-s415-map-walk.test.ts (same command, real dt)
  expect(d1, 'closer to the village').toBeLessThan(d0 - 3);
  expect(await page.evaluate(() => (window as any).__tf.state.walkTarget), 'still walking (not cancelled by the tap)').not.toBeNull();
  await page.screenshot({ path: 'docs/shots/world-s415-walking-956x440.png' });
  await browser.close();
});
