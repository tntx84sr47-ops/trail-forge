/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { launch } from './helpers/touch';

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
  const b = Math.min(h, Math.round(h * y1));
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
 * GX-FIRE on the phone path: MeshStandard surfaces around the campfire pick up a warm fill at night.
 * 956x440 touch, ?gpu=1. CSS fire-glow is hidden so the shader is what we measure.
 */
test('phone fire: night fill warms the hearth, sky shader stays put', async () => {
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
    tf.state.weather = 'clear';
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.goCamp();
    const p = tf.state.player.position;
    const c = tf.state.camp;
    tf.camAt([c.x + 2.6, p.y + 1.55, c.z + 2.55], [c.x + 2.6, p.y + 0.28, c.z - 1.4]);
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    const hide = () => {
      const glow = document.getElementById('sun-glow');
      if (glow) (glow as HTMLElement).style.display = 'none';
      const fire = document.getElementById('fire-glow');
      if (fire) (fire as HTMLElement).style.display = 'none';
      const grade = document.getElementById('tf-grade');
      if (grade) (grade as HTMLElement).style.display = 'none';
    };
    hide();
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.02;
      tf.state.weather = 'clear';
      hide();
    }, 16);
    tf.state.timeOfDay = 0.02;
    await new Promise((r) => setTimeout(r, 2500));
  });

  const on = await page.evaluate(() => {
    const g = (window as any).__tfPhoneFire;
    g.freeze();
    return g.read() as { fire: number };
  });
  expect(on.fire).toBeGreaterThan(0.7);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 200)); });
  const glowing = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-fire-on-956x440.png' });

  await page.evaluate(() => (window as any).__tfPhoneFire.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 80)); });
  const off = await page.evaluate(() => (window as any).__tfPhoneFire.read() as { fire: number });
  expect(off.fire).toBe(0);
  const plain = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-fire-off-956x440.png' });
  const skyShift = dist(bandMean(glowing, 0, 0.12), bandMean(plain, 0, 0.12));
  const hearthShift = dist(bandMean(glowing, 0.42, 0.92), bandMean(plain, 0.42, 0.92));
  const onHearth = bandMean(glowing, 0.42, 0.92);
  const offHearth = bandMean(plain, 0.42, 0.92);
  console.log('GX-FIRE mean shift', { sky: +skyShift.toFixed(2), hearth: +hearthShift.toFixed(2), fire: +on.fire.toFixed(3), dR: +(onHearth[0] - offHearth[0]).toFixed(2) });
  expect(hearthShift, 'hearth and ground pick up a warm fill').toBeGreaterThan(1.5);
  expect(skyShift, 'the sky shader is not retinted').toBeLessThan(hearthShift);
  expect(onHearth[0] - offHearth[0], 'the fill is warmer (more red)').toBeGreaterThan(0.4);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
