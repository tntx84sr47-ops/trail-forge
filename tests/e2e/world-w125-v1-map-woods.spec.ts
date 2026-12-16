/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W125 V1-MAP-WOODS: the family (v1) map screen and HUD minimap draw the woods that really stand (the v1 trees
 * the forest placed, W122/W124 registry) instead of the raw MAP-REAL-9 woods field (whose lone-tree floor tinted every
 * pixel and whose dense patches are only partly planted). `?seenwoods=0` = before (the field).
 * 956x440 emulated touch (software GL). Shots: docs/shots/world-w125-v1-map-woods-956x440.png (+ -before).
 */
async function openMap(q: string) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=1&bgfast=1${q}`);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  // the map is drawn once the forest stands (the woods it shows are the planted trees)
  await page.waitForFunction(() => ((window as any).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  const mini = await page.evaluate(() => (window as any).__tfMiniRelief.woodsPx as number);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  const map = await page.evaluate(() => (window as any).__tfRelief.woodsPx as number);
  return { browser, page, mini, map };
}

test('W125: the family map shows the woods that stand', async () => {
  test.setTimeout(420_000);
  const b = await openMap('&seenwoods=0');
  await b.page.screenshot({ path: 'docs/shots/world-w125-v1-map-woods-before-956x440.png' });
  await b.browser.close();
  const a = await openMap('');
  console.log('W125 v1 map woods', JSON.stringify({ before: { mini: b.mini, map: b.map }, after: { mini: a.mini, map: a.map } }));
  // the field tinted (nearly) every pixel; the planted woods are a part of the map, but real
  expect(a.map).toBeGreaterThan(0);
  expect(a.map).toBeLessThan(b.map * 0.6);
  expect(a.mini).toBeGreaterThan(0);
  expect(a.mini).toBeLessThan(b.mini * 0.6);
  await a.page.screenshot({ path: 'docs/shots/world-w125-v1-map-woods-956x440.png' });
  await a.browser.close();
});
