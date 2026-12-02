import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

async function boot(page: Page) {
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(2800);
}

async function pngMean(file: string): Promise<number> {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const b64 = fs.readFileSync(file).toString('base64');
  await page.setContent(`<img id="i" src="data:image/png;base64,${b64}"/>`);
  await page.waitForFunction(() => (document.getElementById('i') as HTMLImageElement)?.complete);
  const mean = await page.evaluate(() => {
    const img = document.getElementById('i') as HTMLImageElement;
    const c = document.createElement('canvas');
    const w = Math.min(160, img.naturalWidth);
    const h = Math.min(90, img.naturalHeight);
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const sx = Math.floor((img.naturalWidth - w) / 2);
    const sy = Math.floor((img.naturalHeight - h) / 2);
    ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
    }
    return sum / (w * h);
  });
  await browser.close();
  return mean;
}

/** Green dominance — avoid grey/brown acceptance. */
async function greenBias(file: string): Promise<number> {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const b64 = fs.readFileSync(file).toString('base64');
  await page.setContent(`<img id="i" src="data:image/png;base64,${b64}"/>`);
  await page.waitForFunction(() => (document.getElementById('i') as HTMLImageElement)?.complete);
  const bias = await page.evaluate(() => {
    const img = document.getElementById('i') as HTMLImageElement;
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 70;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let g = 0;
    let rb = 0;
    for (let i = 0; i < data.length; i += 4) {
      g += data[i + 1]!;
      rb += (data[i]! + data[i + 2]!) * 0.5;
    }
    return g / Math.max(1, rb);
  });
  await browser.close();
  return bias;
}

const SCENES: { id: string; run: (page: Page) => Promise<void> }[] = [
  {
    id: 'camp',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        const s = window.__tf.state as { timeOfDay: number; weather: string };
        s.timeOfDay = 0.42;
        s.weather = 'clear';
        window.__tf.goCamp();
        window.__tf.lookTrees();
        window.__tf.command({ type: 'look', yaw: 0.35, pitch: -0.02 });
      });
    },
  },
  {
    id: 'forest',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        const s = window.__tf.state as { timeOfDay: number; weather: string };
        s.timeOfDay = 0.42;
        s.weather = 'clear';
        window.__tf.lookTrees();
        window.__tf.command({ type: 'look', yaw: 1.05, pitch: 0.02 });
      });
    },
  },
  {
    id: 'lake',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        const s = window.__tf.state as {
          timeOfDay: number;
          weather: string;
          lake: { x: number; z: number };
          player: { position: { x: number; y: number; z: number }; yaw: number; pitch: number };
        };
        s.timeOfDay = 0.42;
        s.weather = 'clear';
        s.player.position.x = s.lake.x - 22;
        s.player.position.z = s.lake.z - 14;
        s.player.yaw = Math.atan2(22, 14);
        s.player.pitch = -0.05;
      });
    },
  },
  {
    id: 'village',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        const s = window.__tf.state as { timeOfDay: number; weather: string };
        s.timeOfDay = 0.42;
        s.weather = 'clear';
        window.__tf.goVillage?.();
        window.__tf.command({ type: 'look', yaw: 0.2, pitch: -0.04 });
      });
    },
  },
  {
    id: 'sunset',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        window.__tf.goCamp();
        const s = window.__tf.state as { timeOfDay: number; weather: string };
        s.timeOfDay = 0.78;
        s.weather = 'clear';
        window.__tf.command({ type: 'look', yaw: -0.6, pitch: 0.02 });
      });
    },
  },
  {
    id: 'florida',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' });
        window.__tf.command({ type: 'setQuality', q: 'high' });
      });
      await page.waitForTimeout(3500);
      await page.evaluate(() => {
        const s = window.__tf.state as { timeOfDay: number; weather: string };
        s.timeOfDay = 0.42;
        s.weather = 'clear';
        window.__tf.goCamp();
        window.__tf.lookTrees();
        window.__tf.command({ type: 'look', yaw: 0.4, pitch: 0.0 });
        for (let i = 0; i < 20; i++) window.__tf.tick(0.05);
      });
      await page.waitForTimeout(1200);
    },
  },
];

test.describe('G graphics land shots', () => {
  test('six high-quality scenes + draw-call budget', async () => {
    test.setTimeout(180_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const outDir = path.resolve('docs/shots');
    fs.mkdirSync(outDir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    await boot(page);

    let maxCalls = 0;
    for (const scene of SCENES) {
      await scene.run(page);
      await page.waitForTimeout(1100);
      const measure = () =>
        page.evaluate(() => (window as unknown as { __tf: { sceneInfo: () => { drawCalls: number } } }).__tf.sceneInfo());
      let info = await measure();
      // The in-game governor (fauna thinning above 150 calls) needs a few frames; at ~3 FPS software rendering allow it up to 6 s.
      for (let i = 0; i < 4 && info.drawCalls > 150; i++) {
        await page.waitForTimeout(1500);
        info = await measure();
      }
      maxCalls = Math.max(maxCalls, info.drawCalls);
      console.log('DRAWS', scene.id, info.drawCalls);
      const shot = path.join(outDir, `G-${scene.id}-land.png`);
      await page.screenshot({ path: shot, type: 'png' });
      const mean = await pngMean(shot);
      expect(mean, `${scene.id} luminance`).toBeGreaterThan(28);
      expect(fs.statSync(shot).size).toBeGreaterThan(8_000);
      // Camp/forest should read greener than grey
      if (scene.id === 'camp' || scene.id === 'forest') {
        const bias = await greenBias(shot);
        expect(bias, `${scene.id} green bias`).toBeGreaterThan(0.95);
      }
    }

    expect(maxCalls, 'draw call budget').toBeLessThanOrEqual(150);
    expect(fs.existsSync(path.join(outDir, 'G-style-ref-land.png'))).toBe(true);
    await browser.close();
  });
});
