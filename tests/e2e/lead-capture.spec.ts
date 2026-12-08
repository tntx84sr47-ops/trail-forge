/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD perf (owner 2026-12-07 "graphics lag"): the canvas no longer keeps frames (preserveDrawingBuffer: false), so a
 *  report screenshot renders a fresh frame first. The copy must show the world, not a black rectangle. Emulation. */
test('report screenshot is not black with preserveDrawingBuffer off @956x440', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(1500);
  const lum = await page.evaluate(() => {
    const cv = document.querySelector('#game-canvas') as HTMLCanvasElement;
    (window as any).__tfRenderForCapture();
    const off = document.createElement('canvas'); off.width = 160; off.height = 74;
    const ctx = off.getContext('2d')!; ctx.drawImage(cv, 0, 0, 160, 74);
    const d = ctx.getImageData(0, 0, 160, 74).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i]! + d[i + 1]! + d[i + 2]!;
    return { lum: s / (d.length / 4) / 3, aa: (cv.getContext('webgl2') || cv.getContext('webgl'))?.getContextAttributes() };
  });
  expect(lum.lum).toBeGreaterThan(20);
  expect(lum.aa?.preserveDrawingBuffer).toBe(false);
  await browser.close();
});
