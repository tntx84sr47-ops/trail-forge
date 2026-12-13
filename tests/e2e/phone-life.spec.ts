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
 * GX-LIFE: flocks, insects, distant fauna, fish jump.
 * 956x440 ?gpu=1&world=2.
 */
test('phone life: flocks insects fauna and fish read on/off', async () => {
  test.setTimeout(220_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });

  // Day birds + insects + fauna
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
    tf.camAt([c.x + 3, p.y + 2.2, c.z + 4], [c.x + 16, p.y + 10, c.z - 8]);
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
      tf.state.weather = 'clear';
      hide();
    }, 16);
    tf.state.timeOfDay = 0.48;
    tf.state.weather = 'clear';
    await new Promise((r) => setTimeout(r, 2400));
    const life = (window as any).__tfPhoneLife;
    life.freeze();
    life.set(1, 1, 1);
    life.flush();
  });

  const dayRead = await page.evaluate(() => (window as any).__tfPhoneLife.read());
  console.log('GX-LIFE day', dayRead);
  expect(dayRead.birds).toBe(1);
  expect(dayRead.insects).toBe(1);
  expect(dayRead.fauna).toBe(1);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 200)); });
  const dayOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-day-on-956x440.png' });
  const dayOnCost = await costs(page);

  await page.evaluate(() => (window as any).__tfPhoneLife.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const dayOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-day-off-956x440.png' });
  const dayOffCost = await costs(page);
  const dayShift = dist(bandMean(dayOn, 0.1, 0.85), bandMean(dayOff, 0.1, 0.85));
  const dayExtra = dayOnCost.calls - dayOffCost.calls;
  console.log('GX-LIFE day costs', { shift: +dayShift.toFixed(2), on: dayOnCost, off: dayOffCost, extra: dayExtra });
  expect(dayShift, 'flocks / insects / fauna move').toBeGreaterThan(0.8);
  expect(Math.abs(dayExtra), '≤3 ambient draws').toBeLessThanOrEqual(10);

  // Lake fish jump
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const life = (window as any).__tfPhoneLife;
    life.force('auto');
    tf.goLake();
    const lake = tf.state.lake;
    const p = tf.state.player.position;
    tf.camAt([lake.x + 16, p.y + 2.0, lake.z + 12], [lake.x, (lake.y ?? p.y) + 0.1, lake.z]);
    tf.state.timeOfDay = 0.48;
    tf.state.weather = 'clear';
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.48;
      tf.state.weather = 'clear';
    }, 16);
    await new Promise((r) => setTimeout(r, 1600));
    life.freeze();
    life.set(0, 0.3, 0);
    life.jump({ x: lake.x + 4, y: lake.y ?? 0, z: lake.z + 2 }, lake.y ?? p.y - 1);
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const fishOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-fish-on-956x440.png' });
  const fishOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneLife.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); });
  const fishOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-fish-off-956x440.png' });
  const fishOffCost = await costs(page);
  const fishShift = dist(bandMean(fishOn, 0.35, 0.95), bandMean(fishOff, 0.35, 0.95));
  console.log('GX-LIFE fish', { shift: +fishShift.toFixed(2), on: fishOnCost, off: fishOffCost });
  expect(fishShift, 'fish jump ring moves').toBeGreaterThan(0.4);

  // Night bats
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const life = (window as any).__tfPhoneLife;
    life.force('auto');
    tf.state.timeOfDay = 0.05;
    tf.state.weather = 'clear';
    if ((window as any).__tfPin) clearInterval((window as any).__tfPin);
    (window as any).__tfPin = setInterval(() => {
      tf.state.timeOfDay = 0.05;
      tf.state.weather = 'clear';
    }, 16);
    await new Promise((r) => setTimeout(r, 900));
    life.freeze();
    life.set(1, 0, 0.2);
  });
  const nightOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-night-on-956x440.png' });
  const nightOnCost = await costs(page);
  await page.evaluate(() => (window as any).__tfPhoneLife.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); });
  const nightOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-life-night-off-956x440.png' });
  const nightOffCost = await costs(page);
  const nightShift = dist(bandMean(nightOn, 0.05, 0.6), bandMean(nightOff, 0.05, 0.6));
  console.log('GX-LIFE night bats', { shift: +nightShift.toFixed(2), on: nightOnCost, off: nightOffCost });
  expect(nightShift, 'night bats move').toBeGreaterThan(0.35);

  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
