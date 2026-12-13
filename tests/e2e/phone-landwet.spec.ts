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
 * GX-WET2: wet land / puddles / lake surf / rapid mist.
 * 956x440 ?gpu=1&world=2. CSS overlays hidden.
 */
test('phone landwet: shore darkens, puddles reflect, surf and mist move', async () => {
  test.setTimeout(200_000);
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
    tf.state.weather = 'rain';
    tf.state.wind = 0.85;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.goLake();
    const lake = tf.state.lake;
    const p = tf.state.player.position;
    // Shore lip: stand on the bank looking along the waterline.
    tf.camAt([lake.x + 22, p.y + 1.8, lake.z + 18], [lake.x + 6, (lake.y ?? p.y) + 0.1, lake.z + 4]);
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
      tf.state.wind = 0.85;
      hide();
    }, 16);
    tf.state.timeOfDay = 0.48;
    await new Promise((r) => setTimeout(r, 2600));
    const g = (window as any).__tfPhoneLandwet;
    const flow = (window as any).__tfPhoneFlow;
    const wet = (window as any).__tfPhoneWet;
    flow?.forceMirror?.();
    await new Promise((r) => setTimeout(r, 140));
    // Freeze sync first, then pin soaked/wind uniforms so WeatherFx cannot overwrite.
    g.freeze();
    wet?.freeze?.();
    flow?.freeze?.();
    wet?.set?.(1, 1);
    g.set(1, 0.9);
  });

  const onRead = await page.evaluate(() => (window as any).__tfPhoneLandwet.read());
  console.log('GX-WET2 patches', onRead);
  expect(onRead.on).toBe(1);
  expect(onRead.rain).toBeGreaterThan(0.5);
  expect(onRead.surf).toBeGreaterThan(0.5);
  expect(errors, errors.join('\n')).toEqual([]);
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 160)); });
  const onShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-lake-on-956x440.png' });
  const onCost = await costs(page);

  await page.evaluate(() => {
    (window as any).__tfPhoneLandwet.force('off');
    (window as any).__tfPhoneWet?.force?.('off');
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
  const offRead = await page.evaluate(() => (window as any).__tfPhoneLandwet.read());
  expect(offRead.on).toBe(0);
  const offShot = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-lake-off-956x440.png' });
  const offCost = await costs(page);

  const shoreShift = dist(bandMean(onShot, 0.4, 0.95), bandMean(offShot, 0.4, 0.95));
  const extra = onCost.calls - offCost.calls;
  console.log('GX-WET2 lake', {
    shore: +shoreShift.toFixed(2),
    on: onCost,
    off: offCost,
    extra,
    mist: onRead.mist,
    extraDraws: onRead.extraDraws,
  });
  expect(shoreShift, 'wet shore / surf foam moves').toBeGreaterThan(0.8);
  expect(Math.abs(extra), 'mist billows only (+1), puddles already in WeatherFx').toBeLessThanOrEqual(12);
  expect(Math.abs(onCost.tris - offCost.tris) / Math.max(1, offCost.tris)).toBeLessThan(0.06);

  // Rain puddles at camp
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const g = (window as any).__tfPhoneLandwet;
    const wet = (window as any).__tfPhoneWet;
    g.force('auto');
    wet?.force?.('auto');
    wet?.set?.(1, 1);
    g.set(1, 0.5);
    tf.goCamp?.() ?? tf.command({ type: 'teleportHome' });
    await new Promise((r) => setTimeout(r, 400));
    const p = tf.state.player.position;
    tf.camAt([p.x + 3.5, p.y + 1.6, p.z + 4.2], [p.x, p.y + 0.2, p.z]);
    await new Promise((r) => setTimeout(r, 500));
  });
  const puddleOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-puddle-on-956x440.png' });
  await page.evaluate(() => {
    (window as any).__tfPhoneLandwet.force('off');
    (window as any).__tfPhoneWet?.force?.('off');
  });
  await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); });
  const puddleOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-puddle-off-956x440.png' });
  const puddleShift = dist(bandMean(puddleOn, 0.45, 0.95), bandMean(puddleOff, 0.45, 0.95));
  console.log('GX-WET2 puddle', { shift: +puddleShift.toFixed(2) });
  expect(puddleShift, 'path puddles / drip rings move').toBeGreaterThan(0.5);

  // Rapid mist if FLOW rapids exist
  const rapid = await page.evaluate(() => (window as any).__tfPhoneFlow?.read?.());
  if (rapid?.rapidLook) {
    await page.evaluate(async (look: { from: number[]; at: number[] }) => {
      const tf = (window as any).__tf;
      const g = (window as any).__tfPhoneLandwet;
      g.force('auto');
      g.set(0.4, 0.2);
      tf.camAt(look.from, look.at);
      await new Promise((r) => setTimeout(r, 280));
    }, rapid.rapidLook);
    const rapidOn = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-rapid-on-956x440.png' });
    await page.evaluate(() => (window as any).__tfPhoneLandwet.force('off'));
    await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 120)); });
    const rapidOff = await page.locator('canvas').first().screenshot({ path: 'docs/shots/phone-landwet-rapid-off-956x440.png' });
    const rapidShift = dist(bandMean(rapidOn, 0.2, 0.9), bandMean(rapidOff, 0.2, 0.9));
    console.log('GX-WET2 rapid', { shift: +rapidShift.toFixed(2), mist: onRead.mist });
    expect(rapidShift, 'mist / foam at the drop moves').toBeGreaterThan(0.4);
  }

  expect(errors, errors.join('\n')).toEqual([]);
  await browser.close();
});
