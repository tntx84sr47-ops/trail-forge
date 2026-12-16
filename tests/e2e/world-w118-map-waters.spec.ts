/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W118 V1-MAP-WATERS: the family (v1) map shows the brook (thin at its spring, widening to the lake), its ponds,
 * the footpaths (tan dashes) and the places to cross (stepping stones, fallen trunks), drawn into the cached base.
 * 956x440 emulated touch. Shots: docs/shots/world-w118-map-{overview,crossing}-956x440.png.
 */
async function openMap(zoom: number, at?: (tf: any, qa: any) => void) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=1&bgfast=1${process.env.TFQ ?? ''}`);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  const open = async () => {
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
      const ob = (await page.locator('#mapV2Open').boundingBox())!;
      await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
      if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) return;
    }
  };
  await open();
  await page.waitForFunction(() => (window as any).__tfMapWaters?.draws > 0, null, { timeout: 30_000 });
  if (at) {
    // stand where asked
    await page.evaluate(`(${at.toString()})((window).__tf, (window).__tfMapWaters)`);
    await page.waitForTimeout(300); // the close-up below opens round the player
  }
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  for (const z of [2, 4].slice(0, zoom)) {
    await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
    await page.waitForFunction((zz) => document.getElementById('mapV2Canvas')!.dataset.zoom === String(zz), z, { timeout: 5_000 });
  }
  if (zoom) await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  else await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  return { browser, page, cdp };
}

test('W118: the family map shows the brook, its ponds, the footpaths and the crossings', async () => {
  test.setTimeout(420_000);
  const { browser, page } = await openMap(0);
  const qa = await page.evaluate(() => (window as any).__tfMapWaters);
  console.log('W118 overview', JSON.stringify({ ...qa, crossings: qa.crossings.length }));
  expect(qa.brooks).toBeGreaterThan(0);
  expect(qa.paths).toBeGreaterThan(1);
  expect(qa.stones + qa.logs).toBeGreaterThan(0);
  expect(qa.label).toBe('Brook');
  // the brook's blue really lands on the base: count blue-dominant pixels of the map canvas
  const blue = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2]! > 150 && d[i + 2]! > d[i]! + 60 && d[i + 2]! > d[i + 1]! + 20) n++;
    return n;
  });
  expect(blue).toBeGreaterThan(200);
  await page.screenshot({ path: 'docs/shots/world-w118-map-overview-956x440.png' });
  await browser.close();
});

test('W118: the close-up at a crossing shows the stones or the trunk over the brook', async () => {
  test.setTimeout(420_000);
  const { browser, page } = await openMap(2, (tf, qa) => {
    const c = qa.crossings.find((q: any) => q.kind === 'log') ?? qa.crossings[0];
    const p = tf.state.player.position;
    p.x = c.x + 14; p.z = c.z + 10; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  const qa = await page.evaluate(() => (window as any).__tfMapWaters);
  console.log('W118 close-up', JSON.stringify({ ...qa, crossings: qa.crossings.length, close: await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.close) }));
  expect(qa.draws).toBeGreaterThan(1);
  await page.screenshot({ path: 'docs/shots/world-w118-map-crossing-956x440.png' });
  await browser.close();
});

test('W118b: the round HUD minimap shows the brook and the footpaths too', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, `?world=1&bgfast=1${process.env.TFQ ?? ''}`);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  await page.waitForFunction(() => (window as any).__tf?.state, null, { timeout: 60_000 });
  // stand between the camp and a village: footpaths all round
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = tf.state.villages[0];
    const p = tf.state.player.position;
    p.x = v.center.x - 40; p.z = v.center.z + 40; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => (window as any).__tfMapWaters?.mini > 0, null, { timeout: 120_000, polling: 500 });
  await page.waitForTimeout(800);
  const qa = await page.evaluate(() => (window as any).__tfMapWaters.mini);
  console.log('W118b minimap lines', qa);
  expect(qa).toBeGreaterThan(1);
  const mm = await page.locator('#minimap').first().boundingBox().catch(() => null);
  await page.screenshot({ path: 'docs/shots/world-w118-minimap-956x440.png', clip: mm ? { x: Math.max(0, mm.x - 10), y: Math.max(0, mm.y - 10), width: mm.width + 20, height: mm.height + 20 } : undefined });
  await browser.close();
});
