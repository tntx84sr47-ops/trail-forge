import { test, expect, chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

test.describe('Z page zoom lock', () => {
  test('viewport meta + double-tap/gesture handlers keep scale at 1', async () => {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as unknown as { __tfZoom?: unknown }).__tfZoom, null, {
      timeout: 90_000,
    });

    const meta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(meta || '').toMatch(/maximum-scale=1/);
    expect(meta || '').toMatch(/user-scalable=no/);

    // Simulate Safari gesture + dblclick + rapid double tap outside inputs
    const scaleAfter = await page.evaluate(async () => {
      const fire = (type: string) => {
        const ev = new Event(type, { bubbles: true, cancelable: true });
        document.dispatchEvent(ev);
      };
      fire('gesturestart');
      fire('gesturechange');
      fire('gestureend');
      document.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));

      const canvas = document.getElementById('game-canvas')!;
      const mkTouch = () =>
        new TouchEvent('touchend', {
          bubbles: true,
          cancelable: true,
          touches: [],
          changedTouches: [],
        });
      canvas.dispatchEvent(mkTouch());
      await new Promise((r) => setTimeout(r, 80));
      canvas.dispatchEvent(mkTouch());

      (window as unknown as { __tfZoom: { check: () => void } }).__tfZoom.check();
      return (window as unknown as { __tfZoom: { scale: () => number } }).__tfZoom.scale();
    });

    expect(scaleAfter).toBeCloseTo(1, 2);

    // touch-action CSS contract
    const actions = await page.evaluate(() => {
      const cs = (sel: string) => getComputedStyle(document.querySelector(sel)!).touchAction;
      return {
        html: cs('html'),
        body: cs('body'),
        canvas: cs('#game-canvas'),
      };
    });
    expect(actions.html).toMatch(/manipulation/);
    expect(actions.body).toMatch(/manipulation/);
    expect(actions.canvas).toBe('none');

    const out = path.resolve('docs/shots');
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, 'Z-zoom-lock-land.png'), type: 'png' });
    await browser.close();
  });
});
