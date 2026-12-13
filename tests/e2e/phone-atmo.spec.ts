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
 * GX-ATMO: rain slant/drops, morning mist, storm glow.
 * 956x440 ?gpu=1&world=2. CSS grade hidden; lens drops are part of the effect.
 */
test('phone atmo: rain, dawn mist and storm read on/off', async () => {
  test.setTimeout(220_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  // --- Rain + wind ---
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
    tf.camAt([c.x + 4, p.y + 1.5, c.z + 5], [c.x, p.y + 0.6, c.z]);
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
      tf.state.wind = 0.9;
      hide();
    }, 16);
    tf.state.timeOfDay = 0.48;
    tf.state.weather = 'rain';
    tf.state.wind = 0.9;
    await new Promise((r) => setTimeout(r, 2400));
    const a = (window as any).__tfPhoneAtmo;
    const wet = (window as any).__tfPhoneWet;
    a.freeze();
    wet?.freeze?.();
    wet?.set?.(1, 1);
    a.set(0.15, 0.85, 0.7, 0.9);
  });

  const rainRead = await page.evaluate(() => (window as any).__tfPhoneAtmo.read());
  console.log('GX-ATMO rain', rainRead);
  expect(rainRead.on).toBe(1);
  expect(rainRead.drops).toBeGreaterThan(0.5);
  expect(rainRead.splash).toBeGreaterThan(0.4);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 160)); });
  const rainOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-rain-on-956x440.png' });
  const rainOnCost = await costs(page);

  await page.evaluate(() => {
    (window as any).__tfPhoneAtmo.force('off');
    (window as any).__tfPhoneWet?.force?.('off');
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const rainOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-rain-off-956x440.png' });
  const rainOffCost = await costs(page);
  const rainShift = dist(bandMean(rainOn, 0.15, 0.95), bandMean(rainOff, 0.15, 0.95));
  const rainExtra = rainOnCost.calls - rainOffCost.calls;
  console.log('GX-ATMO rain costs', { shift: +rainShift.toFixed(2), on: rainOnCost, off: rainOffCost, extra: rainExtra });
  expect(rainShift, 'slanted rain / drops / splash move').toBeGreaterThan(1.0);
  expect(Math.abs(rainExtra)).toBeLessThanOrEqual(14);

  // --- Dawn mist over lake ---
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const a = (window as any).__tfPhoneAtmo;
    a.force('auto');
    tf.goLake();
    const lake = tf.state.lake;
    const p = tf.state.player.position;
    tf.camAt([lake.x + 20, p.y + 2.0, lake.z + 16], [lake.x, (lake.y ?? p.y) + 0.2, lake.z]);
    tf.state.timeOfDay = 0.28;
    tf.state.weather = 'fog';
    tf.state.wind = 0.2;
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.28;
      tf.state.weather = 'fog';
    }, 16);
    await new Promise((r) => setTimeout(r, 1800));
    a.freeze();
    a.set(0.9, 0.05, 0.0, 0.1);
  });
  const mistOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-mist-on-956x440.png' });
  const mistOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneAtmo.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const mistOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-mist-off-956x440.png' });
  const mistOffCost = await costs(page);
  const mistShift = dist(bandMean(mistOn, 0.25, 0.85), bandMean(mistOff, 0.25, 0.85));
  console.log('GX-ATMO mist', {
    shift: +mistShift.toFixed(2),
    on: mistOnCost,
    off: mistOffCost,
    extra: mistOnCost.calls - mistOffCost.calls,
  });
  expect(mistShift, 'dawn valley mist moves').toBeGreaterThan(0.6);

  // --- Storm flash / cloud underlight ---
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const a = (window as any).__tfPhoneAtmo;
    a.force('auto');
    tf.state.weather = 'storm';
    tf.state.timeOfDay = 0.45;
    tf.state.wind = 1;
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.45;
      tf.state.weather = 'storm';
    }, 16);
    await new Promise((r) => setTimeout(r, 900));
    (window as any).__tf.strike();
    a.freeze();
    a.set(0.2, 0.5, 0.4, 1.0);
  });
  const stormOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-storm-on-956x440.png' });
  const stormOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneAtmo.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const stormOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-atmo-storm-off-956x440.png' });
  const stormOffCost = await costs(page);
  const stormShift = dist(bandMean(stormOn, 0.05, 0.55), bandMean(stormOff, 0.05, 0.55));
  console.log('GX-ATMO storm', {
    shift: +stormShift.toFixed(2),
    on: stormOnCost,
    off: stormOffCost,
    extra: stormOnCost.calls - stormOffCost.calls,
  });
  expect(stormShift, 'storm rain / sky moves').toBeGreaterThan(0.8);
  expect(Math.abs(stormOnCost.tris - stormOffCost.tris) / Math.max(1, stormOffCost.tris)).toBeLessThan(0.08);

  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
