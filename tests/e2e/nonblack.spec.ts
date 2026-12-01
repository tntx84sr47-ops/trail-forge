import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

const SCENES: { id: string; run: (page: Page) => Promise<void> }[] = [
  {
    id: 'camp',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'medium' });
        window.__tf.goCamp();
      });
    },
  },
  {
    id: 'trees',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'medium' });
        window.__tf.lookTrees();
      });
    },
  },
  {
    id: 'lake',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'medium' });
        window.__tf.goLake?.();
      });
    },
  },
  {
    id: 'village',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'medium' });
        window.__tf.goVillage?.();
      });
    },
  },
  {
    id: 'walk',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'medium' });
        window.__tf.goCamp();
        window.__tf.command({ type: 'look', yaw: 0.4, pitch: -0.15 });
        window.__tf.command({ type: 'move', x: 0, z: 1 });
      });
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__tf.command({ type: 'move', x: 0, z: 0 }));
    },
  },
  {
    id: 'lowq',
    run: async (page) => {
      await page.evaluate(() => {
        window.__tf.command({ type: 'setQuality', q: 'low' });
        window.__tf.goCamp();
        window.__tf.lookTrees();
      });
    },
  },
];

async function boot(page: Page) {
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(2500);
}

/** Mean luminance of a PNG screenshot buffer (center crop). */
async function pngMean(file: string): Promise<number> {
  // Decode via Chromium to avoid native deps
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

test.describe('R1 non-black SwiftShader frames', () => {
  test('six scenes stay non-black (land + port shots)', async () => {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const outDir = path.resolve('docs/shots');
    fs.mkdirSync(outDir, { recursive: true });

    for (const orient of [
      { tag: 'land', size: { width: 844, height: 390 } },
      { tag: 'port', size: { width: 390, height: 844 } },
    ]) {
      const page = await browser.newPage({ viewport: orient.size });
      await boot(page);
      for (const scene of SCENES) {
        await scene.run(page);
        await page.waitForTimeout(900);
        const shot = path.join(outDir, `R1-${scene.id}-${orient.tag}.png`);
        await page.screenshot({ path: shot, type: 'png' });
        const mean = await pngMean(shot);
        expect(mean, `${scene.id}/${orient.tag} mean luminance`).toBeGreaterThan(28);
        expect(fs.statSync(shot).size).toBeGreaterThan(8_000);
      }
      await page.close();
    }
    await browser.close();
  });
});
