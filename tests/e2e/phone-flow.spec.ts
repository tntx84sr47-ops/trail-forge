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
 * GX-FLOW: lake depth / pano glint / bank foam, plus v2 rivers if present.
 * 956x440 ?gpu=1. CSS overlays hidden.
 */
test('phone flow: lake and river water change, costs stay honest', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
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
    tf.goLake();
    const lake = tf.state.lake;
    const p = tf.state.player.position;
    tf.camAt([lake.x + 18, p.y + 2.2, lake.z + 22], [lake.x + 4, lake.y ?? p.y - 0.4, lake.z + 6]);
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
    await new Promise((r) => setTimeout(r, 2400));
    const g = (window as any).__tfPhoneFlow;
    g.forceMirror();
    await new Promise((r) => setTimeout(r, 120));
    g.freeze();
  });

  const onRead = await page.evaluate(() => (window as any).__tfPhoneFlow.read());
  console.log('GX-FLOW3 patches', onRead);
  expect(onRead.on).toBe(1);
  expect(onRead.patches).toBeGreaterThan(0);
  expect(onRead.names, 'v2 river ribbon patched').toContain('world2-rivers');
  expect(onRead.riverLook).toBeTruthy();
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 180)); });
  expect(onRead.reflectOn).toBe(1);
  expect(onRead.reflectPasses, 'mirror only (bed is a blit)').toBeLessThanOrEqual(1);
  expect(onRead.reflectTris, '≥3× cheaper than FLOW2 aux 468104').toBeLessThan(156_000);
  expect(onRead.reflectDraws, 'layer is terrain + impostors').toBeLessThanOrEqual(12);
  const onShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-lake-on-956x440.png' });
  const onCost = await costs(page);

  await page.evaluate(() => (window as any).__tfPhoneFlow.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); });
  const offRead = await page.evaluate(() => (window as any).__tfPhoneFlow.read());
  expect(offRead.on).toBe(0);
  expect(offRead.reflectOn).toBe(0);
  const offShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-lake-off-956x440.png' });
  const offCost = await costs(page);

  const waterShift = dist(bandMean(onShot, 0.35, 0.92), bandMean(offShot, 0.35, 0.92));
  const extra = onCost.calls - offCost.calls;
  const before = { draws: 72, tris: 468104, passes: 2, phoneMs: 2.8 };
  const afterPhoneMs = (onRead.reflectTris / before.tris) * before.phoneMs;
  console.log('GX-FLOW3 lake', {
    water: +waterShift.toFixed(2),
    patches: onRead.patches,
    rapids: onRead.rapids,
    auxBefore: before,
    auxAfter: {
      draws: onRead.reflectDraws,
      tris: onRead.reflectTris,
      passes: onRead.reflectPasses,
      bedBlit: onRead.bedBlit,
      phoneMs: +afterPhoneMs.toFixed(3),
    },
    on: onCost,
    off: offCost,
    extra,
  });
  expect(waterShift, 'lake colour / foam / glint moves').toBeGreaterThan(1.2);
  expect(Math.abs(extra), 'sheet + spray + splash, plus census noise').toBeLessThanOrEqual(16);
  expect(Math.abs(onCost.tris - offCost.tris) / Math.max(1, offCost.tris)).toBeLessThan(0.08);

  if (onRead.riverLook) {
    await page.evaluate((look: { from: number[]; at: number[] }) => {
      const tf = (window as any).__tf;
      const g = (window as any).__tfPhoneFlow;
      g.force('auto');
      tf.camAt(look.from, look.at);
    }, onRead.riverLook);
    await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 220)); });
    const riverOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-river-on-956x440.png' });
    await page.evaluate(() => (window as any).__tfPhoneFlow.force('off'));
    await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); });
    const riverOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-river-off-956x440.png' });
    const riverShift = dist(bandMean(riverOn, 0.28, 0.9), bandMean(riverOff, 0.28, 0.9));
    console.log('GX-FLOW3 river', { shift: +riverShift.toFixed(2) });
    expect(riverShift, 'river depth / pano / foam moves').toBeGreaterThan(0.8);
  }
  if (onRead.rapidLook) {
    await page.evaluate((look: { from: number[]; at: number[] }) => {
      const tf = (window as any).__tf;
      const g = (window as any).__tfPhoneFlow;
      g.force('auto');
      tf.camAt(look.from, look.at);
    }, onRead.rapidLook);
    await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 280)); });
    const rapidOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-rapid-on-956x440.png' });
    await page.evaluate(() => (window as any).__tfPhoneFlow.force('off'));
    await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
    const rapidOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-flow3-rapid-off-956x440.png' });
    const rapidShift = dist(bandMean(rapidOn, 0.25, 0.92), bandMean(rapidOff, 0.25, 0.92));
    console.log('GX-FLOW3 rapid', { shift: +rapidShift.toFixed(2), n: onRead.rapids });
    expect(rapidShift, 'falling sheet / spray / splash moves').toBeGreaterThan(0.6);
  }
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
