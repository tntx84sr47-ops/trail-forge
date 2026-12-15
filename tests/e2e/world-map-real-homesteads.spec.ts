/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-13: each village's homestead lots (gardens in rows, orchards, bee yards) and the walls / hedgerows along
 * the roads leaving it (LIVEOPS GFX-HOMESTEADS) on the v2 world map — whole and zoomed round the camp — and on the
 * minimap tile; legend «Gardens». 956x440 emulated touch.
 * Shots: docs/shots/world-map-real-homesteads-{map,zoom,minimap}-956x440.png.
 */
test('MAP-REAL-13: village gardens, orchards and walls on the v2 map and the minimap', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => ((window as any).__tfMiniRelief?.ready ?? false), null, { timeout: 180_000, polling: 250 });
  const mini = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfMapHomes)));
  console.log('MAP-REAL-13 minimap', JSON.stringify(mini));
  expect(mini.mini, 'the camp minimap tile shows the nearest village gardens / walls').toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-map-real-homesteads-minimap-956x440.png' });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfMapHomes)));
  console.log('MAP-REAL-13 map', JSON.stringify(s));
  expect(s.lots).toBeGreaterThan(8);
  expect(s.walls).toBeGreaterThan(8);
  expect(s.drawn).toBeGreaterThan(15);
  const legend = await page.evaluate(() => (window as any).__tfMapLegend.items);
  expect(legend).toContain('Gardens');
  await page.screenshot({ path: 'docs/shots/world-map-real-homesteads-map-956x440.png' });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-map-real-homesteads-zoom-956x440.png' });
  await browser.close();
});
