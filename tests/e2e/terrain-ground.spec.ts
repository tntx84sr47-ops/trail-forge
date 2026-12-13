import { test, expect, chromium, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-GROUND at 956×440 on the phone path (iPhone UA + ?gpu=1, world v2).
 * Four cameras, with the detail and without (?ground=0). SwiftShader draws the picture; it is not a phone FPS claim.
 * Low / software GL must not patch the terrain shader.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const require = createRequire(path.resolve('client/package.json'));
const sharp = require('sharp') as typeof import('sharp');

type View = { name: string; eye: number[]; at: number[] };
type Ground = {
  on: boolean;
  patched: boolean;
  fallback: boolean;
  software: boolean;
  boulders: number;
  pebbles: number;
  reeds: number;
  rocks: number;
  views: View[];
  refresh(): void;
};
type TF = {
  state: { timeOfDay: number; weather: string; quality: string };
  command(c: unknown): void;
  camAt(eye: number[] | null, at?: number[]): void;
  goCamp(): void;
  sceneInfo(): { drawCalls: number; triangles: number; shadows: boolean };
};

async function boot(query: string, ua = IPHONE_UA) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: ua });
  const page = await context.newPage();
  const logs: string[] = [];
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || /terrain|tf-ground|shader/i.test(t)) {
      logs.push(t);
      console.log(`[page ${m.type()}] ${t}`);
    }
  });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF; __tfGround?: Ground }).__tf?.goCamp && !!(window as unknown as { __tfGround?: Ground }).__tfGround, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const hud = document.getElementById('hud');
    if (hud) hud.style.visibility = 'hidden';
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.goCamp();
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.46;
    tf.state.weather = 'clear';
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
  });
  return { browser, page, logs };
}

async function chromeOff(page: Page) {
  await page.evaluate(() => {
    for (const sel of ['#hud', '#qaBtn', '#qaOverlay', '#pwaHint', '.pwa-hint', '#tf-region-card', '.tf-region-card', '.toast', '.toast-stack', '.toast-item', '#minimapWrap', '#tf-lead-chips']) {
      document.querySelectorAll(sel).forEach((e) => e.remove());
    }
  });
  await page.waitForTimeout(120);
}

async function settle(page: Page, view: View) {
  const place = () =>
    page.evaluate((v) => {
      const w = window as unknown as { __tf: TF; __tfGround: Ground };
      w.__tf.state.timeOfDay = 0.46;
      w.__tf.state.weather = 'clear';
      w.__tf.camAt(v.eye, v.at);
      w.__tfGround.refresh();
      for (const sel of ['#hud', '#qaBtn', '#qaOverlay', '#pwaHint', '#tf-region-card', '.tf-region-card', '.toast', '.toast-stack', '.toast-item']) {
        document.querySelectorAll(sel).forEach((e) => ((e as HTMLElement).style.display = 'none'));
      }
    }, view);
  await place();
  await page.waitForTimeout(900);
  await place();
  await page.waitForTimeout(700);
}

async function changedShare(a: string, b: string): Promise<number> {
  const [ia, ib] = await Promise.all([
    sharp(a).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);
  const A = ia.data;
  const B = ib.data;
  const ch = ia.info.channels;
  const n = Math.min(A.length, B.length);
  let diff = 0;
  let pix = 0;
  for (let i = 0; i < n; i += ch) {
    pix++;
    const d = Math.abs(A[i]! - B[i]!) + Math.abs(A[i + 1]! - B[i + 1]!) + Math.abs(A[i + 2]! - B[i + 2]!);
    if (d > 28) diff++;
  }
  return diff / Math.max(1, pix);
}

test('GFX-GROUND: phone path before/after at four viewpoints, draws and pixel share', async () => {
  test.setTimeout(420_000);
  const on = await boot('?gpu=1&world=2');
  const views = await on.page.evaluate(() => (window as unknown as { __tfGround: Ground }).__tfGround.views);
  expect(views.map((v) => v.name)).toEqual(['meadow', 'road', 'shore', 'cliff']);
  await on.page.waitForFunction(() => {
    const g = (window as unknown as { __tfGround?: Ground }).__tfGround;
    return !!g?.on && !!g?.patched && !g.fallback && g.rocks >= 6;
  }, null, { timeout: 40_000 });
  await on.page.waitForTimeout(1600);
  const campPlay = await on.page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.sceneInfo();
    return { drawCalls: s.drawCalls, triangles: s.triangles, shadows: s.shadows };
  });
  console.log('[GFX-GROUND camp]', JSON.stringify(campPlay));
  expect(campPlay.shadows, 'sun shadows from the third-person camp').toBe(true);
  expect(campPlay.drawCalls, 'third-person camp draws').toBeLessThan(146);

  const onStats: Record<string, { drawCalls: number; triangles: number; boulders: number; pebbles: number; reeds: number }> = {};
  for (const v of views) {
    await settle(on.page, v);
    const info = await on.page.evaluate(() => {
      const w = window as unknown as { __tf: TF; __tfGround: Ground };
      const s = w.__tf.sceneInfo();
      const g = w.__tfGround;
      const keep = (window as unknown as { __tfShadowKeep?: { held: boolean; frameMs: number; level: number } }).__tfShadowKeep;
      return { drawCalls: s.drawCalls, triangles: s.triangles, shadows: s.shadows, boulders: g.boulders, pebbles: g.pebbles, reeds: g.reeds, rocks: g.rocks, fallback: g.fallback, on: g.on, keep };
    });
    expect(info.fallback).toBe(false);
    expect(info.on).toBe(true);
    onStats[v.name] = info;
    await chromeOff(on.page);
    await on.page.screenshot({ path: `docs/shots/terrain-ground-${v.name}-on-956x440.png` });
  }
  const low = await on.page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfGround: Ground };
    w.__tf.command({ type: 'setQuality', q: 'low' });
    return new Promise<{ on: boolean; patched: boolean }>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve({ on: w.__tfGround.on, patched: w.__tfGround.patched })));
    });
  });
  expect(low.on).toBe(false);
  await on.browser.close();

  const off = await boot('?gpu=1&world=2&ground=0');
  const offGround = await off.page.evaluate(() => {
    const g = (window as unknown as { __tfGround: Ground }).__tfGround;
    return { on: g.on, patched: g.patched, software: g.software };
  });
  expect(offGround.on).toBe(false);
  expect(offGround.patched).toBe(false);
  expect(offGround.software).toBe(false);
  const offStats: Record<string, { drawCalls: number; triangles: number }> = {};
  const share: Record<string, number> = {};
  for (const v of views) {
    await settle(off.page, v);
    offStats[v.name] = await off.page.evaluate(() => {
      const s = (window as unknown as { __tf: TF }).__tf.sceneInfo();
      return { drawCalls: s.drawCalls, triangles: s.triangles, shadows: s.shadows };
    });
    const file = `docs/shots/terrain-ground-${v.name}-off-956x440.png`;
    await chromeOff(off.page);
    await off.page.screenshot({ path: file });
    share[v.name] = await changedShare(`docs/shots/terrain-ground-${v.name}-on-956x440.png`, file);
  }
  await off.browser.close();

  const report = { onStats, offStats, share, low, shaderWarn: on.logs.filter((l) => /terrain shader failed|terrain-ground/.test(l)) };
  console.log('[GFX-GROUND]', JSON.stringify(report));
  expect(report.shaderWarn).toEqual([]);
  for (const name of ['meadow', 'road', 'shore', 'cliff']) {
    expect(share[name]!, `${name} pixel share`).toBeGreaterThan(name === 'cliff' ? 0.04 : 0.08);
    const draws = onStats[name]!.drawCalls - offStats[name]!.drawCalls;
    // Props are 1–2 instanced draws. A negative delta is the existing draw governor dropping shadows on a heavy SwiftShader frame, not extra geometry.
    expect(draws, `${name} added draws`).toBeLessThanOrEqual(4);
  }
  expect(onStats.cliff!.boulders).toBeGreaterThan(0);
  expect(onStats.shore!.reeds).toBeGreaterThan(0);
  expect(onStats.meadow!.shadows, 'sun shadows at camp').toBe(true);
  expect(onStats.meadow!.rocks).toBeGreaterThanOrEqual(3);
});

test('GFX-GROUND: software GL does not patch the terrain', async () => {
  test.setTimeout(150_000);
  const page = await boot('?world=2', 'Mozilla/5.0 HeadlessChrome');
  const g = await page.page.evaluate(() => {
    const w = window as unknown as { __tfGround: Ground };
    return { on: w.__tfGround.on, patched: w.__tfGround.patched, software: w.__tfGround.software };
  });
  expect(g.software).toBe(true);
  expect(g.on).toBe(false);
  expect(g.patched).toBe(false);
  await page.browser.close();
});
