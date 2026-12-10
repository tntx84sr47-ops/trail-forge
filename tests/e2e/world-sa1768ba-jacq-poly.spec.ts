/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, chromium } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';
import fs from 'node:fs';

/** WORLD S-a1768ba stage 1: the AI companion Jacqueline (createHeroStylized) was 85k triangles for the whole figure — more than all
 *  the trees in the camp view, and drawn twice with shadows. Segment counts now fit the screen: ~28k, same look (smooth shading).
 *  The close-up shot is for a by-eye check. Chromium + SwiftShader emulation at 956x440 @DPR3, not a physical iPhone. */
test('Jacqueline companion stays under 32k triangles and is drawn whole at 956x440 @DPR3', async () => {
  test.setTimeout(150_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1&world=2', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate'); if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('tutSkip')?.click();
    (window as any).__tf.command({ type: 'setQuality', q: 'high' });
    (window as any).__tf.goCamp();
  });
  await page.waitForTimeout(5000);
  // the whole figure (every part, wherever the camera looks); rig-batch copies are the same parts merged, so they are left out
  const fig = await page.evaluate(() => {
    const tf = (window as any).__tf; let g: any = null;
    tf.scene.traverse((o: any) => { if (o.name === 'char-jacqueline-ai' && !g) g = o; });
    let tris = 0, meshes = 0;
    g?.traverse((o: any) => { if (!o.isMesh || /rig-batch/.test(o.name)) return; const geo = o.geometry; tris += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3; meshes++; });
    return { tris: Math.round(tris), meshes };
  });
  expect(fig.meshes).toBeGreaterThan(10);
  expect(fig.tris).toBeGreaterThan(10_000);
  expect(fig.tris).toBeLessThanOrEqual(32_000);
  // close-up of Jacqueline alone (everything else hidden) for the report
  const s = await page.evaluate(() => {
    const tf = (window as any).__tf; let p: number[] | null = null;
    tf.scene.traverse((o: any) => { if (o.name === 'char-jacqueline-ai' && !p) p = o.getWorldPosition(new (o.position.constructor)()).toArray(); });
    for (const c of tf.scene.children) if (!c.isLight && c.type !== 'Object3D' && !c.getObjectByName('char-jacqueline-ai') && c.name !== 'sky') c.visible = false;
    return p ? tf.screenOf(p[0], p[1] + 0.9, p[2]) : null;
  });
  expect(s).not.toBeNull();
  await page.waitForTimeout(600);
  const data = await page.evaluate((c) => {
    (window as any).__tfRenderForCapture();
    const cv = document.querySelector('#game-canvas') as HTMLCanvasElement; const k = cv.width / window.innerWidth;
    const off = document.createElement('canvas'); off.width = c.width * k; off.height = c.height * k;
    off.getContext('2d')!.drawImage(cv, c.x * k, c.y * k, c.width * k, c.height * k, 0, 0, off.width, off.height);
    return off.toDataURL('image/png');
  }, { x: Math.max(0, s!.left - 80), y: Math.max(0, s!.top - 110), width: 160, height: 220 });
  fs.mkdirSync('docs/shots', { recursive: true });
  fs.writeFileSync(process.env.JACQ_SHOT ?? 'docs/shots/world-sa1768ba-jacq-poly-956x440.png', Buffer.from(data.split(',')[1]!, 'base64'));
  await browser.close();
});
