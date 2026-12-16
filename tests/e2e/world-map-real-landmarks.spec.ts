/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-12: the landmarks LIVEOPS placed in 3D on the v2 world map. A found discovery is a small printed-map
 * glyph (pier / bench / stone / tree / ring / post) at its GFX-PLACES spot instead of a brown dot; on Florida worlds the
 * lighthouse is a chart lighthouse symbol and the mangrove belt dark-green swamp dots (map + minimap), with legend entries.
 * 956x440 emulated touch. Shots: docs/shots/world-map-real-landmarks-{moontrail,florida,florida-minimap,florida-zoom}-956x440.png.
 */
async function openMap(page: any, cdp: any) {
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
}
const clean = (page: any) => page.evaluate(() => {
  document.getElementById('tutSkip')?.click();
  const tf = (window as any).__tf;
  if (tf.state.story) tf.state.story.card = null;
  document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
});

test('MAP-REAL-12: found discoveries are landmark glyphs at their 3D spots on the Moontrail map', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await clean(page);
  await openMap(page, cdp);
  const s0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfMapPlaces)));
  console.log('MAP-REAL-12 moontrail', JSON.stringify({ ...s0, ids: s0.ids.length }));
  expect(s0.spots).toBe(29);
  expect(s0.light).toBe(false);
  expect(s0.glyphs).toBe(0); // nothing found yet: fog of war
  // the family has found every place
  await page.evaluate((ids: string[]) => {
    const st = (window as any).__tf.state;
    st.discovered = [...(st.discovered ?? []), ...ids.map((id) => `poi:${id}`)];
  }, s0.ids);
  await page.waitForFunction(() => (window as any).__tfMapPlaces.glyphs === 29, null, { timeout: 20_000, polling: 250 });
  const legend = await page.evaluate(() => (window as any).__tfMapLegend.items);
  expect(legend).toEqual(['Woods', 'Trail', 'Cart road', 'River', 'Fields', 'Gardens', 'Contours']); // no lighthouse / mangroves inland (MAP-REAL-31: + cart road)
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-map-real-landmarks-moontrail-956x440.png' });
  await browser.close();
});

test('MAP-REAL-12: Florida map + minimap show the lighthouse and the mangrove belt', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => (window as any).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
  await page.waitForTimeout(3500);
  await clean(page);
  await openMap(page, cdp);
  const s = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfMapPlaces)));
  console.log('MAP-REAL-12 florida', JSON.stringify({ ...s, ids: s.ids.length }));
  expect(s.light).toBe(true);
  expect(s.mangroves).toBeGreaterThan(20);
  expect(s.spots).toBe(6);
  const legend = await page.evaluate(() => (window as any).__tfMapLegend.items);
  console.log('legend', legend);
  expect(legend).toContain('Mangroves');
  expect(legend).toContain('Lighthouse');
  await page.screenshot({ path: 'docs/shots/world-map-real-landmarks-florida-956x440.png' });
  // close the map, walk to 50 m from the lighthouse: the minimap tile rebuilds there with the tower and the swamp dots
  await page.locator('#mapV2Close, [data-act="close"]').first().evaluate((e: HTMLElement) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  const b0 = await page.evaluate(() => (window as any).__tfMiniRelief.builds);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const lh = (window as any).__tfLighthouse?.site;
    const p = tf.state.player.position;
    p.x = lh.x + Math.sin(lh.face) * 50; p.z = lh.z + Math.cos(lh.face) * 50; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction((b) => (window as any).__tfMiniRelief.builds > b && (window as any).__tfMiniRelief.ready, b0, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(1500);
  const mini = await page.evaluate(() => (window as any).__tfMapPlaces.mini);
  console.log('MAP-REAL-12 minimap marks', mini);
  expect(mini).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-map-real-landmarks-florida-minimap-956x440.png' });
  // the coast up close: the zoomed map round the player (the lighthouse, the mangrove belt along the river mouth)
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-map-real-landmarks-florida-zoom-956x440.png' });
  await browser.close();
});
