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

type BbRead = { active: boolean; instances: number; triangles: number; calls: number; replaced: number; kept: number; gain: number; atlas: number; opaque: number };
type SceneInfo = { triangles: number; drawCalls: number };

/**
 * Phone path (?gpu=1) at 956×440, high, in the forest.
 * The far ring is one instanced batch: +1 draw, +2 triangles per card.
 * The meshes the budget trimmed stay gone; the cards put the greenery back.
 */
test('far habitat cards return the 8–18 m greenery in one batch', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => {
    if (/Shader Error|program not valid|ERROR:/.test(m.text())) errors.push(m.text().slice(0, 400));
  });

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
    const x = -380, z = -340;
    const y = tf.heightAt(x, z);
    tf.state.player.position.x = x;
    tf.state.player.position.z = z;
    tf.state.player.position.y = y + 1;
    const w = window as any;
    if (w.__tfPin) clearInterval(w.__tfPin);
    w.__tfPin = setInterval(() => { tf.state.timeOfDay = 0.42; tf.state.weather = 'clear'; }, 16);
    tf.state.timeOfDay = 0.42;
    // Above the near undergrowth, looking across the 8–18 m ring so the tail is the picture.
    tf.camAt([x - 1.5, y + 2.6, z + 6.5], [x + 8, y + 0.35, z - 3]);
    const deadline = performance.now() + 20000;
    while (performance.now() < deadline) {
      const bb = w.__tfBb?.read?.() as BbRead | undefined;
      if (bb && bb.instances > 40 && bb.calls === 1) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 500));
  });

  const live = await page.evaluate(() => (window as any).__tfBb.read() as BbRead);
  expect(live.active, 'ring is on at high on the phone path').toBe(true);
  expect(live.atlas, 'cards are photographs of the real plants').toBe(1);
  expect(live.opaque, 'the atlas is not blank').toBeGreaterThan(500);
  expect(live.instances, 'forest tail has cards').toBeGreaterThan(40);
  expect(live.calls, 'one instanced batch').toBe(1);
  expect(live.triangles).toBe(live.instances * 2);
  expect(live.replaced, 'cards stand in for far more mesh triangles than they add').toBeGreaterThan(live.triangles * 10);
  expect(errors, errors.join('\n')).toEqual([]);

  const budget = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const bb = (window as any).__tfBb;
    bb.force('off');
    const off = tf.sceneInfo() as SceneInfo;
    bb.force('auto');
    const on = tf.sceneInfo() as SceneInfo;
    const read = bb.read() as BbRead;
    return { off, on, read };
  });
  expect(budget.read.instances).toBe(live.instances);
  expect(budget.on.drawCalls - budget.off.drawCalls, 'exactly one extra draw').toBe(1);
  expect(budget.on.triangles - budget.off.triangles, 'exactly two triangles per card, no shadow pass').toBe(budget.read.instances * 2);

  await page.evaluate(() => (window as any).__tfBb.force('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 250)); });
  const before = await page.screenshot({ path: 'docs/shots/habitat-bb-off-956x440.png' });
  await page.evaluate(() => (window as any).__tfBb.force('auto'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 350)); });
  const after = await page.screenshot({ path: 'docs/shots/habitat-bb-on-956x440.png' });
  const ground = dist(bandMean(before, 0.38, 0.92), bandMean(after, 0.38, 0.92));
  const sky = dist(bandMean(before, 0.0, 0.12), bandMean(after, 0.0, 0.12));
  console.log('GX-BB', {
    cards: budget.read.instances,
    replaced: budget.read.replaced,
    draws: [budget.off.drawCalls, budget.on.drawCalls],
    tris: [budget.off.triangles, budget.on.triangles],
    ground: +ground.toFixed(2),
    sky: +sky.toFixed(2),
  });
  expect(ground, 'the far ground grows greenery').toBeGreaterThan(1.2);
  expect(sky, 'the sky is not retinted').toBeLessThan(1);

  await page.evaluate(() => (window as any).__tf.command({ type: 'setQuality', q: 'low' }));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 400)); });
  const low = await page.evaluate(() => (window as any).__tfBb.read() as BbRead);
  expect(low.active).toBe(false);
  expect(low.instances).toBe(0);
  const lowInfo = await page.evaluate(() => {
    const tf = (window as any).__tf;
    return tf.sceneInfo() as SceneInfo;
  });
  expect(lowInfo.drawCalls).toBeLessThan(budget.on.drawCalls);

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.batterySaver = true;
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 400)); });
  const saver = await page.evaluate(() => (window as any).__tfBb.read() as BbRead);
  expect(saver.active).toBe(false);
  expect(saver.instances).toBe(0);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});

test('baked plant cards replace the hand-drawn ones without a new draw', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1');
  page.on('console', (m) => {
    if (/Shader Error|program not valid|ERROR:/.test(m.text())) errors.push(m.text().slice(0, 400));
  });
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.weather = 'clear';
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    const x = -380, z = -340;
    const y = tf.heightAt(x, z);
    tf.state.player.position.x = x;
    tf.state.player.position.z = z;
    tf.state.player.position.y = y + 1;
    tf.state.timeOfDay = 0.42;
    tf.camAt([x - 1.5, y + 2.6, z + 6.5], [x + 8, y + 0.35, z - 3]);
    const deadline = performance.now() + 20000;
    while (performance.now() < deadline) {
      const bb = (window as any).__tfBb?.read?.() as BbRead | undefined;
      if (bb && bb.atlas === 1 && bb.instances > 40) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 400));
  });
  const budget = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const bb = (window as any).__tfBb;
    bb.atlas('off');
    const drawn = tf.sceneInfo() as SceneInfo;
    const readOff = bb.read() as BbRead;
    bb.atlas('auto');
    const baked = tf.sceneInfo() as SceneInfo;
    const readOn = bb.read() as BbRead;
    return { drawn, baked, readOff, readOn };
  });
  expect(budget.readOn.atlas).toBe(1);
  expect(budget.readOff.atlas).toBe(0);
  expect(budget.readOn.instances).toBe(budget.readOff.instances);
  expect(budget.baked.drawCalls, 'still one batch').toBe(budget.drawn.drawCalls);
  expect(budget.baked.triangles, 'still two triangles per card').toBe(budget.drawn.triangles);

  await page.evaluate(() => (window as any).__tfBb.atlas('off'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 250)); });
  const before = await page.screenshot({ path: 'docs/shots/habitat-atlas-off-956x440.png' });
  await page.evaluate(() => (window as any).__tfBb.atlas('auto'));
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 350)); });
  const after = await page.screenshot({ path: 'docs/shots/habitat-atlas-on-956x440.png' });
  const share = changedShare(before, after, 18);
  const sky = dist(bandMean(before, 0, 0.12), bandMean(after, 0, 0.12));
  console.log('GX-ATLAS', {
    cards: budget.readOn.instances,
    opaque: budget.readOn.opaque,
    draws: [budget.drawn.drawCalls, budget.baked.drawCalls],
    tris: [budget.drawn.triangles, budget.baked.triangles],
    share: +share.toFixed(3),
    sky: +sky.toFixed(2),
  });
  expect(share, 'the baked silhouettes change the ring').toBeGreaterThan(0.04);
  expect(sky, 'the sky is not retinted').toBeLessThan(1);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});

test('?bb=0 leaves the far ring off on the phone path', async () => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&bb=0');
  page.on('console', (m) => {
    if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240));
  });
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    const x = -380, z = -340;
    tf.state.player.position.x = x;
    tf.state.player.position.z = z;
    tf.state.player.position.y = tf.heightAt(x, z) + 1;
    await new Promise((r) => setTimeout(r, 800));
  });
  const bb = await page.evaluate(() => (window as any).__tfBb.read() as BbRead);
  expect(bb.active).toBe(false);
  expect(bb.instances).toBe(0);
  expect(bb.triangles).toBe(0);
  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});

test('software rendering does not add the far ring', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.player.position.x = -380;
    tf.state.player.position.z = -340;
    await new Promise((r) => setTimeout(r, 800));
  });
  const bb = await page.evaluate(() => (window as any).__tfBb.read() as BbRead);
  expect(bb.active).toBe(false);
  expect(bb.instances).toBe(0);
  await browser.close();
});
