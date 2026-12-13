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

/** Share of pixels in a band whose RGB moved by more than `min`. */
function changedFrac(a: Buffer, b: Buffer, y0: number, y1: number, min: number): number {
  const A = pngRgb(a);
  const B = pngRgb(b);
  const yA = Math.max(0, Math.floor(A.h * y0));
  const yB = Math.min(A.h, Math.floor(A.h * y1));
  let n = 0, hit = 0;
  for (let y = yA; y < yB; y += 2) for (let x = 0; x < A.w; x += 2) {
    const i = (y * A.w + x) * 3;
    const d = Math.hypot(A.rgb[i]! - B.rgb[i]!, A.rgb[i + 1]! - B.rgb[i + 1]!, A.rgb[i + 2]! - B.rgb[i + 2]!);
    n++;
    if (d > min) hit++;
  }
  return hit / Math.max(1, n);
}

type LeafRead = { gain: number; compiles: number; foliage: number; trees: boolean; bushes: boolean; grass: boolean };
type SceneInfo = { triangles: number; drawCalls: number; groundCover: { litterInstances?: number } | null };

/**
 * GX-LEAF on the phone path (?gpu=1, so SwiftShader is not the lite software tier).
 * Camera looks toward a low sun through the camp trees. The backlight term changes
 * the crowns and the grass; draw calls, triangles, and the litter batch do not.
 */
test('sun through leaves on grass and trees, litter stays off', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => { if (/Shader Error|program not valid|emissivemap hook missing/.test(m.text())) errors.push(m.text().slice(0, 300)); });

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
    tf.weatherSnap?.();
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    const tod = 0.305;
    const w = window as any;
    if (w.__tfPin) clearInterval(w.__tfPin);
    w.__tfPin = setInterval(() => { tf.state.timeOfDay = tod; tf.state.weather = 'clear'; }, 16);
    tf.state.timeOfDay = tod;
    const angle = (tod - 0.25) * Math.PI * 2;
    const sx = Math.cos(angle);
    const sz = Math.sin(angle * 0.35) * (40 / 180);
    const len = Math.hypot(sx, sz) || 1;
    const dx = sx / len;
    const dz = sz / len;
    const camp = tf.state.camp;
    const ex = camp.x - dx * 26;
    const ez = camp.z - dz * 26;
    const ax = camp.x + dx * 8;
    const az = camp.z + dz * 8;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [ax, tf.heightAt(ax, az) + 3.6, az]);
    const deadline = performance.now() + 20000;
    while (performance.now() < deadline) {
      const leaf = w.__tfLeaf?.read?.() as LeafRead | undefined;
      if (leaf?.trees && leaf.grass) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    await new Promise((r) => setTimeout(r, 800));
  });

  const live = await page.evaluate(() => (window as any).__tfLeaf.read() as LeafRead);
  expect(live.compiles, 'foliage materials compiled the transmission term').toBeGreaterThan(0);
  expect(live.grass, 'default grass material hooked').toBe(true);
  expect(live.trees, 'default tree crown material hooked').toBe(true);
  expect(live.gain, 'low sun is already full transmission').toBeGreaterThan(0.4);
  expect(errors, errors.join('\n')).toEqual([]);

  const budget = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const leaf = (window as any).__tfLeaf;
    leaf.force('off');
    const off = tf.sceneInfo() as SceneInfo;
    leaf.force('auto');
    const on = tf.sceneInfo() as SceneInfo;
    return { off, on };
  });
  expect(budget.off.groundCover, 'no gfx=1 ground cover, so no litter batch').toBeNull();
  expect(budget.on.groundCover).toBeNull();
  expect(budget.on.drawCalls, 'no extra draw from the term or from litter').toBe(budget.off.drawCalls);
  expect(Math.abs(budget.on.triangles - budget.off.triangles), 'no extra triangles').toBeLessThan(64);

  await page.evaluate(() => (window as any).__tfLeaf.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 200)); });
  const before = await page.screenshot({ path: 'docs/shots/leaf-xmit-off-956x440.png' });
  await page.evaluate(() => (window as any).__tfLeaf.force('auto'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 200)); });
  const after = await page.screenshot({ path: 'docs/shots/leaf-xmit-on-956x440.png' });
  const on = await page.evaluate(() => (window as any).__tfLeaf.read() as LeafRead);

  const foliageShift = dist(bandMean(before, 0.32, 0.9), bandMean(after, 0.32, 0.9));
  const skyShift = dist(bandMean(before, 0.0, 0.12), bandMean(after, 0.0, 0.12));
  const lit = changedFrac(before, after, 0.32, 0.9, 18);
  console.log('GX-LEAF', {
    gain: +on.gain.toFixed(3),
    foliage: +foliageShift.toFixed(2),
    lit: +lit.toFixed(3),
    sky: +skyShift.toFixed(2),
    draws: [budget.off.drawCalls, budget.on.drawCalls],
    tris: [budget.off.triangles, budget.on.triangles],
  });

  expect(on.gain).toBeGreaterThan(0.4);
  expect(foliageShift, 'grass and crowns pick up the sun through the leaves').toBeGreaterThan(2.5);
  expect(lit, 'the rim covers a real share of the meadow, not a one-pixel glint').toBeGreaterThan(0.04);
  expect(skyShift, 'the sky shader is not retinted').toBeLessThan(0.5);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});

test('?leaf=0 leaves the transmission gain at 0', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&leaf=0');
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.5;
    await new Promise((r) => setTimeout(r, 600));
  });
  const leaf = await page.evaluate(() => (window as any).__tfLeaf.read() as LeafRead);
  expect(leaf.gain).toBe(0);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
