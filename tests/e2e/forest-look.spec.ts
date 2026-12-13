/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, chromium } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { SWIFT, APP } from './helpers/touch';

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

/** Share of pixels that moved, and which way the luminance went. */
function pixelShare(a: Buffer, b: Buffer, y0: number, y1: number): { changed: number; brighter: number; darker: number } {
  const A = pngRgb(a);
  const B = pngRgb(b);
  const yA = Math.max(0, Math.floor(A.h * y0));
  const yB = Math.min(A.h, Math.floor(A.h * y1));
  let n = 0, changed = 0, brighter = 0, darker = 0;
  for (let y = yA; y < yB; y += 2) for (let x = 0; x < A.w; x += 2) {
    const i = (y * A.w + x) * 3;
    const dr = A.rgb[i]! - B.rgb[i]!;
    const dg = A.rgb[i + 1]! - B.rgb[i + 1]!;
    const db = A.rgb[i + 2]! - B.rgb[i + 2]!;
    const d = Math.hypot(dr, dg, db);
    const la = 0.3 * A.rgb[i]! + 0.59 * A.rgb[i + 1]! + 0.11 * A.rgb[i + 2]!;
    const lb = 0.3 * B.rgb[i]! + 0.59 * B.rgb[i + 1]! + 0.11 * B.rgb[i + 2]!;
    n++;
    if (d > 18) changed++;
    if (lb > la + 12) brighter++;
    if (lb < la - 12) darker++;
  }
  return { changed: changed / Math.max(1, n), brighter: brighter / Math.max(1, n), darker: darker / Math.max(1, n) };
}

function patchMean(png: Buffer, x0: number, x1: number, y0: number, y1: number): [number, number, number] {
  const { w, h, rgb } = pngRgb(png);
  const xa = Math.max(0, Math.floor(w * x0));
  const xb = Math.min(w, Math.floor(w * x1));
  const ya = Math.max(0, Math.floor(h * y0));
  const yb = Math.min(h, Math.floor(h * y1));
  let n = 0, r = 0, g = 0, bl = 0;
  for (let y = ya; y < yb; y += 2) for (let x = xa; x < xb; x += 2) {
    const i = (y * w + x) * 3;
    r += rgb[i]!; g += rgb[i + 1]!; bl += rgb[i + 2]!; n++;
  }
  return [r / Math.max(1, n), g / Math.max(1, n), bl / Math.max(1, n)];
}

type Read = { on: boolean; wanted: boolean; templates: number; logs: number; stumps: number; saplings: number; trees: number };
type Info = { drawCalls: number; triangles: number };

/** Boot stays on High. The shared launch() helper forces Low, which would rebuild the forest as the old blobs. */
async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (/Shader Error|program not valid|forest look/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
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
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    const tod = 0.32;
    const w = window as any;
    if (w.__tfPin) clearInterval(w.__tfPin);
    w.__tfPin = setInterval(() => { tf.state.timeOfDay = tod; tf.state.weather = 'clear'; }, 16);
    tf.state.timeOfDay = tod;
    const deadline = performance.now() + 25000;
    while (performance.now() < deadline) {
      const trees = tf.scene?.getObjectByName?.('trees');
      const ready = trees?.getObjectByName?.('tree-colliders');
      const look = w.__tfForest?.read?.() as Read | undefined;
      const want = new URLSearchParams(location.search).get('forest') === '0';
      if (ready && tf.state.quality === 'high' && (want ? look && !look.on : look?.on && look.templates >= 2)) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const camp = tf.state.camp;
    const angle = (tod - 0.25) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle * 0.35) * 0.25;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const ex = camp.x - ux * 10;
    const ez = camp.z - uz * 10;
    const ax = camp.x + ux * 22;
    const az = camp.z + uz * 22;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.65, ez], [ax, tf.heightAt(ax, az) + 5.2, az]);
    await new Promise((r) => setTimeout(r, 900));
  });
  return { browser, page, errors };
}

test('species trees replace the blob crowns on the phone path', async () => {
  test.setTimeout(180_000);
  const off = await open('?gpu=1&world=2&forest=0');
  const offRead = await off.page.evaluate(() => (window as any).__tfForest.read() as Read);
  const offInfo = await off.page.evaluate(() => (window as any).__tf.sceneInfo() as Info);
  const before = await off.page.screenshot({ path: 'docs/shots/forest-look-off-956x440.png' });
  expect(off.errors, off.errors.join('\n')).toEqual([]);
  expect(offRead.on, 'off switch keeps the old crowns').toBe(false);
  await off.browser.close();

  const on = await open('?gpu=1&world=2');
  const onRead = await on.page.evaluate(() => (window as any).__tfForest.read() as Read);
  const onInfo = await on.page.evaluate(() => (window as any).__tf.sceneInfo() as Info);
  const after = await on.page.screenshot({ path: 'docs/shots/forest-look-on-956x440.png' });
  expect(on.errors, on.errors.join('\n')).toEqual([]);
  expect(onRead.on).toBe(true);
  expect(onRead.templates).toBeGreaterThanOrEqual(2);
  expect(onRead.logs + onRead.stumps + onRead.saplings, 'fallen wood and edge saplings').toBeGreaterThan(0);

  const share = pixelShare(before, after, 0.18, 0.92);
  const skyA = patchMean(before, 0.78, 0.98, 0.02, 0.1);
  const skyB = patchMean(after, 0.78, 0.98, 0.02, 0.1);
  const sky = Math.hypot(skyA[0] - skyB[0], skyA[1] - skyB[1], skyA[2] - skyB[2]);
  console.log('GX-FOREST', {
    share,
    sky: +sky.toFixed(2),
    draws: [offInfo.drawCalls, onInfo.drawCalls],
    tris: [offInfo.triangles, onInfo.triangles],
    dress: { logs: onRead.logs, stumps: onRead.stumps, saplings: onRead.saplings, trees: onRead.trees },
  });
  expect(share.changed, 'the grove actually changes').toBeGreaterThan(0.08);
  expect(share.brighter, 'some pixels lighten (leaves, birch)').toBeGreaterThan(0.02);
  expect(share.darker, 'some pixels darken (bark, shade)').toBeGreaterThan(0.02);
  expect(sky, 'the sky shader is not retinted').toBeLessThan(8);
  expect(onInfo.drawCalls, 'High stays under the draw cap').toBeLessThanOrEqual(180);
  expect(onInfo.triangles, 'the photo leaves do not add triangles over the old crowns').toBeLessThan(offInfo.triangles);
  expect(onInfo.drawCalls - offInfo.drawCalls, 'alder is one extra draw, not a draw per tree').toBeLessThanOrEqual(6);
  await on.browser.close();
});

test('?forest=0 and Low stay off', async () => {
  test.setTimeout(120_000);
  const low = await open('?gpu=1&world=2');
  await low.page.evaluate(() => (window as any).__tf.command({ type: 'setQuality', q: 'low' }));
  await low.page.waitForFunction(() => {
    const tf = (window as any).__tf;
    const look = (window as any).__tfForest?.read?.();
    return tf.state.quality === 'low' && look && look.on === false && tf.scene?.getObjectByName?.('trees')?.getObjectByName?.('tree-colliders');
  }, null, { timeout: 30_000 });
  const read = await low.page.evaluate(() => (window as any).__tfForest.read() as Read);
  expect(read.wanted).toBe(false);
  expect(read.on).toBe(false);
  await low.browser.close();
});
