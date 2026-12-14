/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL: the v2 world map base is the shaded relief of the real terrain (hillshade, elevation tint, contours),
 * built in the background in small slices; ?relief=0 keeps the flat region base. 956x440 emulated touch.
 * MAP-REAL-2: the v1 family map (the default world) gets the same relief over its framed view.
 * Shots: docs/shots/world-map-real-{relief,flat,v1-relief,v1-flat}-956x440.png.
 */
async function openMap(q: string, kid = false) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
  });
  if (kid) await page.evaluate(() => (window as any).__tf.command({ type: 'setChildMode', on: true }));
  if (!q.includes('relief=0')) await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 60_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const ctx = c.getContext('2d')!;
    // luminance spread of the map pixels: a shaded relief varies far more than flat pastel polygons
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const lum: number[] = [];
    for (let i = 0; i < d.length; i += 4 * 37) lum.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
    const m = lum.reduce((a, b) => a + b, 0) / lum.length;
    const sd = Math.sqrt(lum.reduce((a, b) => a + (b - m) ** 2, 0) / lum.length);
    return { relief: c.dataset.relief ?? '', stats: (window as any).__tfRelief, sd, labels: (c.dataset.labelBoxes ?? '[]').length };
  });
  return { browser, page, info };
}

test('MAP-REAL: the v2 map draws the shaded relief of the real terrain; ?relief=0 keeps the flat base', async () => {
  test.setTimeout(240_000);
  let { browser, page, info } = await openMap('?world=2');
  console.log('MAP-REAL relief', JSON.stringify(info));
  expect(info.relief).toBe('1');
  expect(info.stats.slices, 'built in many small slices, not one block').toBeGreaterThan(10);
  await page.screenshot({ path: 'docs/shots/world-map-real-relief-956x440.png' });
  const sdRelief = info.sd;
  await browser.close();
  ({ browser, page, info } = await openMap('?world=2&relief=0'));
  console.log('MAP-REAL flat', JSON.stringify(info));
  expect(info.relief).toBe('0');
  await page.screenshot({ path: 'docs/shots/world-map-real-flat-956x440.png' });
  expect(sdRelief, 'the relief has real light and shade').toBeGreaterThan(info.sd);
  await browser.close();
});

test('MAP-REAL-2: the v1 family map draws the same relief over its framed view; ?relief=0 keeps the old shading', async () => {
  test.setTimeout(240_000);
  let { browser, page, info } = await openMap('', true);
  console.log('MAP-REAL-2 v1 relief', JSON.stringify(info));
  expect(info.relief).toBe('1');
  expect(String(info.stats.key).startsWith('v1|')).toBe(true);
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-relief-956x440.png' });
  await browser.close();
  ({ browser, page, info } = await openMap('?relief=0', true));
  console.log('MAP-REAL-2 v1 flat', JSON.stringify(info));
  expect(info.relief).toBe('0');
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-flat-956x440.png' });
  await browser.close();
});
