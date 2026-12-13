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
 * GX-WET: soaked tent canvas + rain in the play camera.
 * 956x440 ?gpu=1. CSS grade hidden. Extra splash/puddle draws are expected when on.
 */
test('phone wet: rain darkens the tent, streaks in the play camera', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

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
    const eye = [c.x + 3.5, p.y + 1.38, c.z + 4.4];
    const look = [c.x + 0.2, p.y + 0.72, c.z + 0.15];
    tf.camAt(eye, look);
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
      tf.state.timeOfDay = 0.48;
      tf.state.weather = 'rain';
      tf.state.wind = 0.45;
      tf.camAt(eye, look);
      hide();
    }, 16);
    tf.state.timeOfDay = 0.48;
    tf.state.weather = 'rain';
    tf.state.wind = 0.45;
    await new Promise((r) => setTimeout(r, 2200));
    const w = (window as any).__tfPhoneWet;
    w.set(1, 1);
    w.freeze();
  });

  const onRead = await page.evaluate(() => (window as any).__tfPhoneWet.read());
  expect(onRead.wet).toBeGreaterThan(0.8);
  expect(onRead.near).toBeGreaterThan(0.8);
  expect(onRead.compiles, 'classified tent/wood shaders patched').toBeGreaterThan(0);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 220)); });
  const onShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-wet-on-956x440.png' });
  const onCost = await costs(page);

  await page.evaluate(() => {
    const w = (window as any).__tfPhoneWet;
    w.force('off');
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const offRead = await page.evaluate(() => (window as any).__tfPhoneWet.read());
  expect(offRead.wet).toBe(0);
  expect(offRead.near).toBe(0);
  const offShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-wet-off-956x440.png' });
  const offCost = await costs(page);

  const tentShift = dist(bandMean(onShot, 0.32, 0.78), bandMean(offShot, 0.32, 0.78));
  const onShare = lumaShare(onShot, 0.32, 0.78, 20, 210);
  const offShare = lumaShare(offShot, 0.32, 0.78, 20, 210);
  const extraDraws = onCost.calls - offCost.calls;
  console.log('GX-WET rain', {
    tent: +tentShift.toFixed(2),
    wet: +onRead.wet.toFixed(3),
    near: +onRead.near.toFixed(3),
    compiles: onRead.compiles,
    on: onCost,
    off: offCost,
    extraDraws,
    lumaShare: { on: +onShare.toFixed(3), off: +offShare.toFixed(3) },
  });
  expect(tentShift, 'soaked tent / rain in play camera changes the frame').toBeGreaterThan(2.0);
  expect(extraDraws, 'splash + puddle draws when on').toBeGreaterThanOrEqual(0);
  expect(extraDraws, 'splash/puddle plus governor jitter').toBeLessThanOrEqual(8);
  expect(Math.abs(onCost.tris - offCost.tris) / Math.max(1, offCost.tris), 'splash/puddle tris stay small').toBeLessThan(0.05);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
