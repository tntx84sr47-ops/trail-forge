/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { launch, tap, centerOf } from './helpers/touch';
import { LEGACY_MAP_FILL, regionFill } from '../../client/src/render/region-colour.ts';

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

function parseHex(h: string): [number, number, number] {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Share of pixels within `tol` of `hex`, and the share that moved between two shots. */
function nearShare(png: Buffer, hex: string, tol: number): number {
  const { w, h, rgb } = pngRgb(png);
  const [R, G, B] = parseHex(hex);
  let n = 0;
  let hit = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 3;
    n++;
    if (Math.hypot(rgb[i]! - R, rgb[i + 1]! - G, rgb[i + 2]! - B) < tol) hit++;
  }
  return hit / Math.max(1, n);
}

function changedShare(a: Buffer, b: Buffer, min: number): number {
  const A = pngRgb(a);
  const B = pngRgb(b);
  let n = 0;
  let hit = 0;
  for (let y = 0; y < A.h; y += 2) for (let x = 0; x < A.w; x += 2) {
    const i = (y * A.w + x) * 3;
    n++;
    if (Math.hypot(A.rgb[i]! - B.rgb[i]!, A.rgb[i + 1]! - B.rgb[i + 1]!, A.rgb[i + 2]! - B.rgb[i + 2]!) > min) hit++;
  }
  return hit / Math.max(1, n);
}

async function shootMap(query: string, file: string, hex: string): Promise<{ shot: Buffer; canvas: number }> {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, query);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
  });
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForFunction(() => {
    const el = document.getElementById('mapV2') as HTMLElement | null;
    return !!el && !el.hidden;
  }, null, { timeout: 20000 });
  await page.waitForTimeout(600);
  const canvas = await page.evaluate((h) => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement | null;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return 0;
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const R = parseInt(h.slice(1, 3), 16);
    const G = parseInt(h.slice(3, 5), 16);
    const B = parseInt(h.slice(5, 7), 16);
    let n = 0;
    let hit = 0;
    for (let i = 0; i < img.data.length; i += 16) {
      n++;
      if (Math.hypot(img.data[i]! - R, img.data[i + 1]! - G, img.data[i + 2]! - B) < 30) hit++;
    }
    return hit / Math.max(1, n);
  }, hex);
  const shot = await page.screenshot({ path: file });
  await browser.close();
  return { shot, canvas };
}

test('the world map uses the ground palette', async () => {
  test.setTimeout(180_000);
  const forest = regionFill('forest');
  const oldForest = LEGACY_MAP_FILL.forest!;
  const legacy = await shootMap('?gpu=1&world=2&mapcolour=0', 'docs/shots/region-colour-map-off-956x440.png', oldForest);
  const shared = await shootMap('?gpu=1&world=2', 'docs/shots/region-colour-map-on-956x440.png', forest);
  const share = changedShare(legacy.shot, shared.shot, 12);
  console.log('REGION-COLOUR', {
    forest,
    oldForest,
    canvasNew: +shared.canvas.toFixed(3),
    canvasOld: +legacy.canvas.toFixed(3),
    frameNew: +nearShare(shared.shot, forest, 28).toFixed(3),
    share: +share.toFixed(3),
  });
  expect(shared.canvas, 'the map canvas is painted with the ground-derived forest colour').toBeGreaterThan(0.04);
  expect(legacy.canvas, 'the off switch keeps the old map paint').toBeGreaterThan(0.04);
  expect(share, 'the two palettes are not the same picture').toBeGreaterThan(0.05);
});
