/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, chromium } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';
import fs from 'node:fs';

/** LEAD perf (owner iPhone bench 2026-12-07): the toddler Adam was 47k triangles (capsule 21x42 for a 0.44 m torso), more
 *  than three heroes. Segment counts now fit a ~150 px figure at DPR 3: ~18k, same look (smooth shading). Emulation. */
test('Adam stays under 22k triangles and is drawn at 956x440 @DPR3', async () => {
  test.setTimeout(150_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?jac=0&gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate'); if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('tutSkip')?.click();
    (window as any).__tf.command({ type: 'setQuality', q: 'high' });
    (window as any).__tf.goCamp();
  });
  await page.waitForTimeout(4000);
  const tris = await page.evaluate(() => {
    const row = (window as any).__tfTris().top.find((r: string) => r.startsWith('char-adam'));
    return row ? Number(/: (\d+)k/.exec(row)![1]) : -1;
  });
  expect(tris).toBeGreaterThan(0);
  expect(tris).toBeLessThanOrEqual(22);
  // close-up of Adam alone (everything else hidden) for the report
  const s = await page.evaluate(() => {
    const tf = (window as any).__tf; let p: number[] | null = null;
    tf.scene.traverse((o: any) => { if (o.name === 'char-adam' && !p) p = o.getWorldPosition(new (o.position.constructor)()).toArray(); });
    for (const c of tf.scene.children) if (!c.isLight && c.type !== 'Object3D' && !c.getObjectByName('char-adam') && c.name !== 'sky') c.visible = false;
    return p ? tf.screenOf(p[0], p[1] + 0.55, p[2]) : null;
  });
  expect(s).not.toBeNull();
  await page.waitForTimeout(600);
  const data = await page.evaluate((c) => {
    (window as any).__tfRenderForCapture();
    const cv = document.querySelector('#game-canvas') as HTMLCanvasElement; const k = cv.width / window.innerWidth;
    const off = document.createElement('canvas'); off.width = c.width * k; off.height = c.height * k;
    off.getContext('2d')!.drawImage(cv, c.x * k, c.y * k, c.width * k, c.height * k, 0, 0, off.width, off.height);
    return off.toDataURL('image/png');
  }, { x: Math.max(0, s!.left - 70), y: Math.max(0, s!.top - 80), width: 140, height: 160 });
  fs.mkdirSync('docs/shots', { recursive: true });
  fs.writeFileSync('docs/shots/lead-adam-poly-956x440.png', Buffer.from(data.split(',')[1]!, 'base64'));
  await browser.close();
});
