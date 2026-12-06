/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { launch } from './helpers/touch';

/** Share of the lower 45 % of a PNG frame that is not the pale background (sky clear colour): 8-bit RGB/RGBA PNGs. */
function groundShare(png: Buffer): number {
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
  let n = 0, bg = 0;
  for (let y = Math.floor(h * 0.55); y < h; y += 3) for (let x = 0; x < w; x += 3) {
    const o = y * stride + x * ch, r = out[o]!, g = out[o + 1]!, b = out[o + 2]!;
    n++;
    if (r > 185 && g > 195 && b > 195 && Math.max(r, g, b) - Math.min(r, g, b) < 40) bg++; // pale grey-blue sky colour
  }
  return 1 - bg / n;
}

/**
 * WORLD W-A2 in the real game (owner IMG_1317 "blue world" at Lakeside): world v2, high quality (ground normal maps on).
 * Before: the terrain fragment shader failed to compile (perturbNormal2Arb), the ground was not drawn, only the
 * background and floating grass. After: no shader error, the ground is drawn; and if the terrain shader is broken on
 * purpose, the ground falls back to a plain lit material instead of vanishing. SHOT env = before / after.
 * 956x440 emulated touch (not an iPhone).
 */
const SHOT = process.env.SHOT ?? 'after';
const NAME = process.env.SHOTNAME ?? 'world-wa2-ground';

test('v2 Lakeside: the ground is drawn, a broken terrain shader falls back to plain ground', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const errors: string[] = [];
  page.on('console', (m) => { if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
    await new Promise((r) => setTimeout(r, 6000));
    document.getElementById('ui-root')!.style.visibility = 'hidden';
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.35 });
    await new Promise((r) => setTimeout(r, 1500));
  });
  // ground share: pixels in the lower half that are not the background colour (0xc8daf0) nor near-white
  const ground = async () => {
    const buf = await page.screenshot({ path: `docs/shots/${NAME}-${SHOT}-956x440.png` });
    return groundShare(buf);
  };
  const share = await ground();
  const state = await page.evaluate(() => {
    const tf = (window as any).__tf;
    let fb = false;
    tf.scene.traverse((o: any) => { if (o.name === 'terrain') fb = !!o.material?.userData?.tfFallback; });
    return { fallback: fb };
  });
  console.log('W-A2', SHOT, JSON.stringify({ share: +share.toFixed(3), errors: errors.length, ...state }));
  if (SHOT === 'after') {
    expect(errors).toEqual([]);
    expect(state.fallback).toBe(false);
    expect(share, 'lower half of the frame is ground, not background').toBeGreaterThan(0.8);
    // now break the terrain shader on purpose: the ground must fall back, not vanish
    await page.evaluate(async () => {
      const tf = (window as any).__tf;
      tf.scene.traverse((o: any) => {
        if (o.name !== 'terrain') return;
        const prev = o.material.onBeforeCompile;
        o.material.onBeforeCompile = (sh: any, r: any) => { prev?.(sh, r); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() { tfNoSuchFn(1.0);'); };
        o.material.customProgramCacheKey = () => 'tf-broken-on-purpose';
        o.material.needsUpdate = true;
      });
      await new Promise((r) => setTimeout(r, 2500));
    });
    const fb = await page.evaluate(() => {
      const tf = (window as any).__tf;
      let f = false;
      tf.scene.traverse((o: any) => { if (o.name === 'terrain') f = !!o.material?.userData?.tfFallback; });
      return f;
    });
    expect(fb, 'broken terrain shader → plain ground fallback').toBe(true);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/shots/${NAME}-fallback-956x440.png` });
  }
  await browser.close();
});
