/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { launch } from './helpers/touch';
import { drawCensus } from './helpers/draw-census';

function pngRgb(png: Buffer): { w: number; h: number; rgb: Buffer } {
  let i = 8, w = 0, h = 0, ch = 3;
  const idat: Buffer[] = [];
  while (i < png.length) {
    const len = png.readUInt32BE(i);
    const type = png.toString('ascii', i + 4, i + 8);
    const data = png.subarray(i + 8, i + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ch = data[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(data);
    i += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]!;
      const a = x >= ch ? out[y * stride + x - ch]! : 0;
      const b = y > 0 ? out[(y - 1) * stride + x]! : 0;
      const c = x >= ch && y > 0 ? out[(y - 1) * stride + x - ch]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pr = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * stride + x] = (v + pr) & 255;
    }
  }
  const rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = y * stride + x * ch;
    const d = (y * w + x) * 3;
    rgb[d] = out[s]!; rgb[d + 1] = out[s + 1]!; rgb[d + 2] = out[s + 2]!;
  }
  return { w, h, rgb };
}

function bandMean(png: Buffer, y0: number, y1: number): [number, number, number] {
  const { w, h, rgb } = pngRgb(png);
  const a = Math.max(0, Math.floor(h * y0));
  const b = Math.min(h, Math.floor(h * y1));
  let n = 0, r = 0, g = 0, bl = 0;
  for (let y = a; y < b; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 3;
    r += rgb[i]!; g += rgb[i + 1]!; bl += rgb[i + 2]!; n++;
  }
  return [r / n, g / n, bl / n];
}

function dist(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

async function costs(page: any) {
  const info = await page.evaluate(() => (window as any).__tf.sceneInfo());
  const census = await drawCensus(page);
  return { calls: info.drawCalls as number, tris: info.triangles as number, census: census.total, main: census.main };
}

/**
 * GX-NIGHT: stars / moon path / cool fill / fireflies.
 * 956x440 ?gpu=1&world=2. CSS grade hidden.
 */
test('phone night: sky, lake moon path and fireflies read on/off', async () => {
  test.setTimeout(220_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  // Night sky + cool fill at camp
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.goCamp();
    const p = tf.state.player.position;
    const c = tf.state.camp;
    // Look up into the night sky
    tf.camAt([c.x + 2, p.y + 1.4, c.z + 3], [c.x + 8, p.y + 12, c.z - 6]);
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    const hide = () => {
      for (const id of ['sun-glow', 'fire-glow', 'tf-grade']) {
        const el = document.getElementById(id);
        if (el) (el as HTMLElement).style.display = 'none';
      }
    };
    hide();
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.05;
      tf.state.weather = 'clear';
      hide();
    }, 16);
    tf.state.timeOfDay = 0.05;
    tf.state.weather = 'clear';
    await new Promise((r) => setTimeout(r, 2400));
    const n = (window as any).__tfPhoneNight;
    n.freeze();
    n.set(1, 0.85, 0.9, 0.7);
  });

  const skyRead = await page.evaluate(() => (window as any).__tfPhoneNight.read());
  console.log('GX-NIGHT sky', skyRead);
  expect(skyRead.star).toBeGreaterThan(0.5);
  expect(skyRead.path).toBeGreaterThan(0.5);
  expect(skyRead.cool).toBeGreaterThan(0.5);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 160)); });
  const skyOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-sky-on-956x440.png' });
  const skyOnCost = await costs(page);

  await page.evaluate(() => (window as any).__tfPhoneNight.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const skyOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-sky-off-956x440.png' });
  const skyOffCost = await costs(page);
  const skyShift = dist(bandMean(skyOn, 0.05, 0.55), bandMean(skyOff, 0.05, 0.55));
  console.log('GX-NIGHT sky costs', { shift: +skyShift.toFixed(2), on: skyOnCost, off: skyOffCost, extra: skyOnCost.calls - skyOffCost.calls });
  expect(skyShift, 'stars / moon / cool night move').toBeGreaterThan(1.0);

  // Lake moon path
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const n = (window as any).__tfPhoneNight;
    n.force('auto');
    tf.goLake();
    const lake = tf.state.lake;
    const p = tf.state.player.position;
    tf.camAt([lake.x + 18, p.y + 1.8, lake.z + 14], [lake.x + 2, (lake.y ?? p.y) + 0.1, lake.z + 2]);
    tf.state.timeOfDay = 0.05;
    tf.state.weather = 'clear';
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.05;
      tf.state.weather = 'clear';
    }, 16);
    await new Promise((r) => setTimeout(r, 1800));
    const flow = (window as any).__tfPhoneFlow;
    flow?.forceMirror?.();
    await new Promise((r) => setTimeout(r, 120));
    n.freeze();
    flow?.freeze?.();
    n.set(0.85, 1.0, 0.8, 0.2);
  });
  const lakeOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-lake-on-956x440.png' });
  const lakeOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneNight.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const lakeOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-lake-off-956x440.png' });
  const lakeOffCost = await costs(page);
  const lakeShift = dist(bandMean(lakeOn, 0.35, 0.95), bandMean(lakeOff, 0.35, 0.95));
  console.log('GX-NIGHT lake', { shift: +lakeShift.toFixed(2), on: lakeOnCost, off: lakeOffCost });
  expect(lakeShift, 'moon path on water moves').toBeGreaterThan(0.6);

  // Fireflies near water at warm evening
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const n = (window as any).__tfPhoneNight;
    n.force('auto');
    tf.state.timeOfDay = 0.82;
    tf.state.weather = 'clear';
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.82;
      tf.state.weather = 'clear';
    }, 16);
    await new Promise((r) => setTimeout(r, 900));
    n.freeze();
    n.set(0.4, 0.3, 0.5, 1.0);
  });
  const flyOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-flies-on-956x440.png' });
  const flyOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneNight.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const flyOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-night-flies-off-956x440.png' });
  const flyOffCost = await costs(page);
  const flyShift = dist(bandMean(flyOn, 0.3, 0.9), bandMean(flyOff, 0.3, 0.9));
  const flyExtra = flyOnCost.calls - flyOffCost.calls;
  console.log('GX-NIGHT flies', { shift: +flyShift.toFixed(2), on: flyOnCost, off: flyOffCost, extra: flyExtra });
  expect(flyShift, 'fireflies move').toBeGreaterThan(0.4);
  expect(Math.abs(flyExtra), 'fireflies are one Points draw').toBeLessThanOrEqual(8);
  expect(Math.abs(flyOnCost.tris - flyOffCost.tris) / Math.max(1, flyOffCost.tris)).toBeLessThan(0.05);

  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
