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

/** Share of sampled pixels whose luma is in [lo, hi] inside a y-band. */
function lumaShare(png: Buffer, y0: number, y1: number, lo: number, hi: number): number {
  const { w, h, rgb } = pngRgb(png);
  const a = Math.max(0, Math.floor(h * y0));
  const b = Math.min(h, Math.floor(h * y1));
  let n = 0, hit = 0;
  for (let y = a; y < b; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 3;
    const yv = 0.299 * rgb[i]! + 0.587 * rgb[i + 1]! + 0.114 * rgb[i + 2]!;
    n++;
    if (yv >= lo && yv <= hi) hit++;
  }
  return n ? hit / n : 0;
}

async function settle(page: any, tod: number) {
  await page.evaluate(async (t: number) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.weather = 'clear';
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.goCamp();
    const p = tf.state.player.position;
    const c = tf.state.camp;
    tf.camAt([c.x + 4, p.y + 1.7, c.z + 10], [c.x - 28, p.y + 6.5, c.z - 18]);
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
      tf.state.timeOfDay = t;
      tf.state.weather = 'clear';
      hide();
    }, 16);
    tf.state.timeOfDay = t;
    await new Promise((r) => setTimeout(r, 2200));
  }, tod);
}

async function costs(page: any) {
  const info = await page.evaluate(() => (window as any).__tf.sceneInfo());
  const census = await drawCensus(page);
  return {
    calls: info.drawCalls as number,
    tris: info.triangles as number,
    census: census.total,
    main: census.main,
    shadow: census.shadow,
  };
}

/**
 * GX-CLIMATE: drifting dome clouds + humidity haze on the phone path.
 * 956x440 ?gpu=1. CSS grade hidden so GFX-2 is not in the measurement.
 */
test('phone climate: dusk sky and ground change, draws stay put', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  await settle(page, 0.72);
  const onRead = await page.evaluate(() => {
    const g = (window as any).__tfPhoneClimate;
    g.freeze();
    return g.read();
  });
  expect(onRead.cloud).toBeGreaterThan(0.35);
  expect(onRead.haze).toBeGreaterThan(0.02);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 180)); });
  const onShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-climate-dusk-on-956x440.png' });
  const onCost = await costs(page);

  await page.evaluate(() => (window as any).__tfPhoneClimate.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 80)); });
  const offRead = await page.evaluate(() => (window as any).__tfPhoneClimate.read());
  expect(offRead.cloud).toBe(0);
  expect(offRead.haze).toBe(0);
  const offShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-climate-dusk-off-956x440.png' });
  const offCost = await costs(page);

  const skyShift = dist(bandMean(onShot, 0, 0.28), bandMean(offShot, 0, 0.28));
  const groundShift = dist(bandMean(onShot, 0.55, 0.95), bandMean(offShot, 0.55, 0.95));
  const onSkyShare = lumaShare(onShot, 0, 0.32, 40, 250);
  const offSkyShare = lumaShare(offShot, 0, 0.32, 40, 250);
  console.log('GX-CLIMATE dusk', {
    sky: +skyShift.toFixed(2),
    ground: +groundShift.toFixed(2),
    cloud: +onRead.cloud.toFixed(3),
    haze: +onRead.haze.toFixed(3),
    shadow: +onRead.shadow.toFixed(3),
    on: onCost,
    off: offCost,
    skyShare: { on: +onSkyShare.toFixed(3), off: +offSkyShare.toFixed(3) },
  });
  expect(skyShift, 'dome clouds change the dusk sky').toBeGreaterThan(1.5);
  expect(Math.abs(onCost.calls - offCost.calls), 'no extra draw calls').toBeLessThanOrEqual(2);
  expect(Math.abs(onCost.tris - offCost.tris) / Math.max(1, offCost.tris), 'no extra triangles').toBeLessThan(0.02);
  expect(Math.abs(onCost.census - offCost.census)).toBeLessThanOrEqual(2);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});

test('phone climate: night haze and clouds, draws stay put', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  await settle(page, 0.02);
  const onRead = await page.evaluate(() => {
    const g = (window as any).__tfPhoneClimate;
    g.freeze();
    return g.read();
  });
  expect(onRead.cloud).toBeGreaterThan(0.15);
  expect(onRead.haze).toBeGreaterThan(0.02);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 180)); });
  const onShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-climate-night-on-956x440.png' });
  const onCost = await costs(page);

  await page.evaluate(() => (window as any).__tfPhoneClimate.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 80)); });
  const offShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-climate-night-off-956x440.png' });
  const offCost = await costs(page);

  const skyShift = dist(bandMean(onShot, 0, 0.28), bandMean(offShot, 0, 0.28));
  const farShift = dist(bandMean(onShot, 0.28, 0.55), bandMean(offShot, 0.28, 0.55));
  const onSkyShare = lumaShare(onShot, 0, 0.35, 10, 180);
  const offSkyShare = lumaShare(offShot, 0, 0.35, 10, 180);
  console.log('GX-CLIMATE night', {
    sky: +skyShift.toFixed(2),
    far: +farShift.toFixed(2),
    cloud: +onRead.cloud.toFixed(3),
    haze: +onRead.haze.toFixed(3),
    on: onCost,
    off: offCost,
    skyShare: { on: +onSkyShare.toFixed(3), off: +offSkyShare.toFixed(3) },
  });
  expect(skyShift + farShift, 'night sky or distance haze moves').toBeGreaterThan(1.0);
  expect(Math.abs(onCost.calls - offCost.calls), 'no extra draw calls').toBeLessThanOrEqual(2);
  expect(Math.abs(onCost.tris - offCost.tris) / Math.max(1, offCost.tris), 'no extra triangles').toBeLessThan(0.02);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
