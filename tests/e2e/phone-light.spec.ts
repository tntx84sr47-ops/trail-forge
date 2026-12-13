/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { launch } from './helpers/touch';

/** 8-bit RGB/RGBA PNG → tightly packed RGB, row filters undone. */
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

/** Mean RGB of a horizontal band (y0..y1 as fractions of the height). */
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

/**
 * GX-LIGHT on the phone path (?gpu=1, so SwiftShader is not treated as the lite software tier).
 * Same camera, light on then forced off: the frame must change (rim + ground bounce on standard
 * materials) without a shader error and without a second pass. 956x440 touch.
 */
test('phone light: rim and ground bounce change the camp, and ?light=0 is off', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  const settle = async (tod: number) => {
    await page.evaluate(async (t) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      const gate = document.getElementById('rotateGate');
      if (gate) (gate as HTMLElement).hidden = true;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.weather = 'clear';
      tf.state.batterySaver = false;
      tf.command({ type: 'setQuality', q: 'high' });
      tf.command({ type: 'look', yaw: 0.4, pitch: -0.22 });
      const hud = document.getElementById('ui-root');
      if (hud) (hud as HTMLElement).style.visibility = 'hidden';
      const w = window as any;
      if (w.__tfPin) clearInterval(w.__tfPin);
      w.__tfPin = setInterval(() => { tf.state.timeOfDay = t; tf.state.weather = 'clear'; }, 16);
      tf.state.timeOfDay = t;
      await new Promise((r) => setTimeout(r, 2500));
    }, tod);
  };

  await settle(0.28);
  const on = await page.evaluate(() => (window as any).__tfPhoneLight.read() as { wrap: number; rim: number; warm: number; compiles: number });
  expect(on.compiles, 'standard materials compiled the light chunk').toBeGreaterThan(0);
  expect(on.rim).toBeGreaterThan(0.4);
  expect(on.warm).toBeGreaterThan(0.5);
  expect(errors, errors.join('\n')).toEqual([]);
  const golden = await page.screenshot({ path: 'docs/shots/phone-light-golden-956x440.png' });

  await page.evaluate(() => (window as any).__tfPhoneLight.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 700)); });
  const off = await page.evaluate(() => (window as any).__tfPhoneLight.read() as { wrap: number; rim: number });
  expect(off.rim).toBe(0);
  expect(off.wrap).toBe(0);
  const plain = await page.screenshot({ path: 'docs/shots/phone-light-golden-off-956x440.png' });
  const skyShift = dist(bandMean(golden, 0, 0.12), bandMean(plain, 0, 0.12));
  const groundShift = dist(bandMean(golden, 0.45, 0.92), bandMean(plain, 0.45, 0.92));
  console.log('GX-LIGHT mean shift', { sky: +skyShift.toFixed(2), ground: +groundShift.toFixed(2), rim: +on.rim.toFixed(3) });
  expect(groundShift, 'grass, trees and the cast pick up the rim and the ground bounce').toBeGreaterThan(2.5);
  expect(skyShift, 'the sky shader is not retinted').toBeLessThan(groundShift);

  await page.evaluate(() => (window as any).__tfPhoneLight.force('auto'));
  await settle(0.45);
  const day = await page.evaluate(() => (window as any).__tfPhoneLight.read() as { rim: number; warm: number });
  expect(day.rim).toBeGreaterThan(0.2);
  expect(day.warm).toBeLessThan(0.15);
  await page.screenshot({ path: 'docs/shots/phone-light-day-956x440.png' });
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
