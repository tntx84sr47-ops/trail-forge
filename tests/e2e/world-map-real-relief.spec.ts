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
  if (!q.includes('relief=0')) await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 }); // MAP-REAL-5: the woods check adds ~60 slices on the ~2 FPS test browser
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  // the slow (no ?bgfast) relief wait lasts ~2.5 min, long enough for the story's chats («Skip all ⏭») to open over the
  // HUD one after another and take the tap: close them and tap again until the map opens
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    await page.waitForTimeout(300);
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    const open = await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false);
    if (open) break;
  }
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 2_000 }); // a tap-to-open takes ~4 s on the ~2 FPS software-GPU test browser; 10 s flaked under load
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
  return { browser, page, info, cdp };
}

test('MAP-REAL: the v2 map draws the shaded relief of the real terrain; ?relief=0 keeps the flat base', async () => {
  test.setTimeout(420_000);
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
  test.setTimeout(420_000);
  let { browser, page, info } = await openMap('', true);
  console.log('MAP-REAL-2 v1 relief', JSON.stringify(info));
  expect(info.relief).toBe('1');
  expect(String(info.stats.key).startsWith('v1|')).toBe(true);
  expect(info.stats.woodsPx, 'MAP-REAL-9: the family map shows its woods').toBeGreaterThan(1000);
  const sc1 = await page.evaluate(() => (window as any).__tfMapScale);
  console.log('MAP-REAL-6 v1 scale', JSON.stringify(sc1));
  expect([50, 100, 200, 250], 'MAP-REAL-6: the v1 map has the scale bar too').toContain(sc1.m);
  expect(sc1.px).toBeGreaterThan(40);
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-relief-956x440.png' });
  await browser.close();
  ({ browser, page, info } = await openMap('?relief=0', true));
  console.log('MAP-REAL-2 v1 flat', JSON.stringify(info));
  expect(info.relief).toBe('0');
  await page.screenshot({ path: 'docs/shots/world-map-real-v1-flat-956x440.png' });
  await browser.close();
});

test('MAP-REAL-5: the v2 map relief shows the woods (?woods=0 without) and a scale bar in the corner', async () => {
  test.setTimeout(420_000);
  let { browser, page, info } = await openMap('?world=2');
  const scale = await page.evaluate(() => (window as any).__tfMapScale);
  console.log('MAP-REAL-5 woods', JSON.stringify(info.stats), JSON.stringify(scale));
  expect(info.relief).toBe('1');
  expect(info.stats.woodsPx, 'wooded pixels on the 256² relief').toBeGreaterThan(5000);
  expect([100, 200, 250, 500, 1000]).toContain(scale.m);
  expect(scale.label).toBe(`${scale.m} m`);
  expect(scale.px).toBeGreaterThan(40);
  await page.screenshot({ path: 'docs/shots/world-map-real-woods-956x440.png' });
  await browser.close();
  ({ browser, page, info } = await openMap('?world=2&woods=0'));
  console.log('MAP-REAL-5 no woods', JSON.stringify(info.stats));
  expect(info.stats.woodsPx).toBe(0);
  await page.screenshot({ path: 'docs/shots/world-map-real-nowoods-956x440.png' });
  await browser.close();
});

test('MAP-REAL-7: the zoomed v2 map swaps in a sharp 512² relief; a legend chip (woods / trail / river / contours)', async () => {
  test.setTimeout(420_000);
  const { browser, page, info, cdp } = await openMap('?world=2&bgfast=1');
  expect(info.relief).toBe('1');
  const lg = await page.evaluate(() => ({ legend: (window as any).__tfMapLegend, res: document.getElementById('mapV2Canvas')!.dataset.reliefRes }));
  console.log('MAP-REAL-7 legend', JSON.stringify(lg));
  expect(lg.res).toBe('256');
  expect(lg.legend.shown).toBe(true);
  expect(lg.legend.items).toEqual(['Woods', 'Trail', 'Cart road', 'River', 'Fields', 'Gardens', 'Contours']); // MAP-REAL-31: + cart road
  const fields = await page.evaluate(() => (window as any).__tfMapFields);
  console.log('MAP-REAL-11 fields', JSON.stringify(fields));
  expect(fields.fields, 'MAP-REAL-11: the Meadow fields on the map').toBeGreaterThan(4);
  expect(fields.drawn).toBe(fields.fields);
  expect(fields.mill).toBe(true);
  await page.screenshot({ path: 'docs/shots/world-map-real-legend-956x440.png' });
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '2', null, { timeout: 5_000 });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefRes === '512', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => (window as any).__tfRelief);
  console.log('MAP-REAL-7 zoom', JSON.stringify(st));
  expect(st.res).toBe(512);
  expect(String(st.key).endsWith('|512')).toBe(true);
  await page.screenshot({ path: 'docs/shots/world-map-real-zoom512-956x440.png' });
  await browser.close();
});
