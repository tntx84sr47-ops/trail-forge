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

type Read = { on: boolean; wanted: boolean; templates: number; logs: number; stumps: number; saplings: number; trees: number; fx: boolean; ferns: number; moss: number; litter: number; sticks: number; bushes: number; blobs: number };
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
    w.__tfPin = setInterval(() => {
      tf.state.timeOfDay = tod;
      tf.state.weather = w.__tfRainHold ? 'rain' : 'clear';
      tf.state.wind = w.__tfWindHold ? 1 : 0.05;
    }, 16);
    tf.state.timeOfDay = tod;
    const deadline = performance.now() + 25000;
    while (performance.now() < deadline) {
      const trees = tf.scene?.getObjectByName?.('trees');
      const ready = trees?.getObjectByName?.('tree-colliders');
      const look = w.__tfForest?.read?.() as Read | undefined;
      const want = new URLSearchParams(location.search).get('forest') === '0';
      const fxOff = new URLSearchParams(location.search).get('forestfx') === '0';
      const floor = !!look && (look.ferns + look.moss + look.litter) > 0;
      const templatesOk = (look?.templates ?? 0) >= 4;
      if (ready && tf.state.quality === 'high' && (want ? look && !look.on : look?.on && templatesOk && (fxOff || floor || (look.blobs ?? 0) > 0))) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    tf.goCamp();
    await new Promise((r) => setTimeout(r, 800));
    const camp = tf.state.camp;
    console.log('GX-FOREST camp', camp.x, camp.z);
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
    (window as any).__tfCamp = { x: camp.x, z: camp.z };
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
  expect(onRead.fx, 'wind, undergrowth and sun-through are on').toBe(true);
  expect(onRead.ferns + onRead.moss + onRead.litter, 'the floor has ferns, moss or leaves').toBeGreaterThan(0);
  expect(onRead.blobs, 'lake and harvest trees get a shared shadow disc').toBeGreaterThan(0);
  expect(onInfo.drawCalls, 'High stays under the draw cap').toBeLessThanOrEqual(180);
  expect(onInfo.triangles, 'undergrowth stays under the old blob-crown cost').toBeLessThan(offInfo.triangles);
  expect(onInfo.drawCalls - offInfo.drawCalls, 'the forest stays inside a few draws of the old crowns').toBeLessThanOrEqual(12);
  const still = await on.page.screenshot();
  await on.page.evaluate(() => { (window as any).__tfWindHold = true; (window as any).__tf.state.wind = 1; });
  await on.page.waitForTimeout(700);
  const blown = await on.page.screenshot();
  const windInfo = await on.page.evaluate(() => (window as any).__tf.sceneInfo() as Info);
  const windMove = pixelShare(still, blown, 0.2, 0.85);
  console.log('GX-FOREST wind', windMove, windInfo.drawCalls);
  expect(windMove.changed, 'the crown moves between frames').toBeGreaterThan(0.005);
  expect(windInfo.drawCalls, 'wind is the vertex shader').toBe(onInfo.drawCalls);
  await on.browser.close();
});

test('?forestfx=0 keeps the photographed trees and drops the floor, the discs and the extra sway', async () => {
  test.setTimeout(180_000);
  const off = await open('?gpu=1&world=2&forestfx=0');
  const on = await open('?gpu=1&world=2');
  const offRead = await off.page.evaluate(() => (window as any).__tfForest.read() as Read);
  const onRead = await on.page.evaluate(() => (window as any).__tfForest.read() as Read);
  const offInfo = await off.page.evaluate(() => (window as any).__tf.sceneInfo() as Info);
  const onInfo = await on.page.evaluate(() => (window as any).__tf.sceneInfo() as Info);
  const before = await off.page.screenshot({ path: 'docs/shots/forest-fx-off-956x440.png' });
  const after = await on.page.screenshot({ path: 'docs/shots/forest-fx-on-956x440.png' });
  const share = pixelShare(before, after, 0.25, 0.95);
  const camps = {
    off: await off.page.evaluate(() => (window as any).__tfCamp),
    on: await on.page.evaluate(() => (window as any).__tfCamp),
  };
  console.log('GX-FOREST-FX', { share, draws: [offInfo.drawCalls, onInfo.drawCalls], tris: [offInfo.triangles, onInfo.triangles], onRead, camps });
  expect(offRead.on).toBe(true);
  expect(offRead.fx).toBe(false);
  expect(offRead.blobs).toBe(0);
  expect(onRead.fx).toBe(true);
  expect(onRead.blobs).toBeGreaterThan(0);
  expect(share.changed).toBeGreaterThan(0.03);
  expect(onInfo.drawCalls).toBeLessThanOrEqual(180);
  expect(onInfo.drawCalls - offInfo.drawCalls).toBeLessThanOrEqual(3);
  expect(onRead.bushes, 'a grove gets a bush').toBeGreaterThan(0);
  const framed = await on.page.evaluate(() => {
    const tf = (window as any).__tf;
    const camp = tf.state.camp;
    let birch: { x: number; z: number; d: number } | null = null;
    tf.scene.traverse((o: any) => {
      if (!o.isInstancedMesh || o.geometry?.userData?.lookKind !== 'birch') return;
      const e = o.instanceMatrix.array as number[];
      for (let i = 0; i < o.count; i++) {
        const x = e[i * 16 + 12];
        const z = e[i * 16 + 14];
        const d = Math.hypot(x - camp.x, z - camp.z);
        if (d < 8 || d > 36) continue;
        if (!birch || d < birch.d) birch = { x, z, d };
      }
    });
    const dress = tf.scene.getObjectByName('forest-dress');
    const pos = dress?.geometry?.attributes?.position?.array as number[] | undefined;
    const col = dress?.geometry?.attributes?.color?.array as number[] | undefined;
    let leaf: { x: number; y: number; z: number; d: number } | null = null;
    let greens = 0;
    if (pos && col) {
      for (let i = 0; i < pos.length; i += 9) {
        const r = col[i] ?? 0;
        const g = col[i + 1] ?? 0;
        if (g < r + 0.02) continue;
        greens++;
        const x = pos[i] ?? 0;
        const y = pos[i + 1] ?? 0;
        const z = pos[i + 2] ?? 0;
        const d = Math.hypot(x - camp.x, z - camp.z);
        const ground = tf.heightAt(x, z);
        if (d < 6 || d > 40 || y > ground + 2.4 || y < ground - 0.2) continue;
        if (!leaf || d < leaf.d) leaf = { x, y, z, d };
      }
    }
    (window as any).__tfFloor = { greens, verts: pos ? pos.length / 3 : 0, leaf };
    if (birch) {
      const y = tf.heightAt(birch.x, birch.z);
      const angle = (0.32 - 0.25) * Math.PI * 2;
      const sx = Math.cos(angle);
      const sz = Math.sin(angle * 0.35) * 0.25;
      const len = Math.hypot(sx, sz) || 1;
      tf.camAt([birch.x - (sx / len) * 4.4, y + 1.55, birch.z - (sz / len) * 4.4], [birch.x, y + 3.8, birch.z]);
    }
    return { birch: !!birch, leaf };
  });
  const floorInfo = await on.page.evaluate(() => (window as any).__tfFloor);
  console.log('GX-FOREST floor', floorInfo, 'birch', framed.birch);
  await on.page.waitForTimeout(700);
  if (framed.birch) await on.page.screenshot({ path: 'docs/shots/forest-fx-close-956x440.png' });
  await off.browser.close();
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
