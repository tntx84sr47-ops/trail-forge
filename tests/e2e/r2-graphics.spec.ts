import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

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

async function boot(page: Page) {
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(2800);
}

test.describe.configure({ mode: 'serial' });

test('R2 tent + crowns + terrain dual viewport non-black', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const out = path.resolve('docs/shots');
  fs.mkdirSync(out, { recursive: true });

  const scenes: { id: string; run: (page: Page) => Promise<void> }[] = [
    {
      id: 'tent',
      run: async (page) => {
        await page.evaluate(() => {
          const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
          tf.command({ type: 'setQuality', q: 'medium' });
          tf.goCamp();
          tf.command({ type: 'look', yaw: 0.15, pitch: -0.08 });
        });
      },
    },
    {
      id: 'crowns',
      run: async (page) => {
        await page.evaluate(() => {
          const tf = (window as unknown as { __tf: { command: (c: unknown) => void; lookTrees: () => void } }).__tf;
          tf.command({ type: 'setQuality', q: 'medium' });
          tf.lookTrees();
        });
      },
    },
    {
      id: 'terrain',
      run: async (page) => {
        await page.evaluate(() => {
          const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
          tf.command({ type: 'setQuality', q: 'medium' });
          tf.goCamp();
          tf.command({ type: 'look', yaw: -0.6, pitch: -0.42 });
        });
      },
    },
  ];

  for (const [tag, size] of [
    ['land', { width: 844, height: 390 }],
    ['port', { width: 390, height: 844 }],
  ] as const) {
    for (const scene of scenes) {
      const page = await browser.newPage({ viewport: size });
      await boot(page);
      await scene.run(page);
      await page.waitForTimeout(1600);

      if (scene.id === 'tent') {
        const tentOk = await page.evaluate(() => {
          const sceneObj = (window as unknown as { __tf: { scene: { getObjectByName: (n: string) => unknown } } }).__tf
            .scene;
          const tent = sceneObj.getObjectByName('camp-tent') as { children?: unknown[] } | null;
          return !!(tent && Array.isArray(tent.children) && tent.children.length >= 5);
        });
        expect(tentOk, 'A-frame tent group with walls/floor').toBe(true);
      }

      const file = path.join(out, `R2-${scene.id}-${tag}.png`);
      await page.screenshot({ path: file, type: 'png' });
      const mean = await pngMean(file);
      expect(mean, `${scene.id}-${tag} mean luminance`).toBeGreaterThan(28);
      expect(fs.statSync(file).size).toBeGreaterThan(8_000);
      await page.close();
    }
  }

  await browser.close();
});
