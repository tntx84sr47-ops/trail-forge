import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

test('A1 craft thought cloud + speech bubble dual viewport', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const out = path.resolve('docs/shots');
  fs.mkdirSync(out, { recursive: true });

  for (const [tag, size] of [
    ['land', { width: 844, height: 390 }],
    ['port', { width: 390, height: 844 }],
  ] as const) {
    const page = await browser.newPage({ viewport: size });
    await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
      timeout: 90_000,
    });
    await page.waitForTimeout(2800);
    await page.evaluate(() => {
      // Evidence shots need HUD visible even in 390×844; dismiss landscape gate for capture.
      const gate = document.getElementById('rotateGate');
      if (gate) (gate as HTMLElement).hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
      tf.command({ type: 'setQuality', q: 'medium' });
      tf.goCamp();
      tf.command({ type: 'setCraftGoal', goalId: 'tent' });
    });
    await page.waitForTimeout(1200);

    const probe = await page.evaluate(() => {
      const cloud = document.querySelector('.thought-cloud[data-a1="craft"]');
      const text = cloud?.textContent || '';
      return {
        hasCloud: !!cloud,
        hasGoal: text.includes('Цель') || text.includes('Палатка') || text.includes('🛖'),
        hasNow: text.includes('Можно'),
        lines: cloud?.querySelectorAll('.hint-line').length ?? 0,
      };
    });
    expect(probe.hasCloud).toBe(true);
    expect(probe.hasNow).toBe(true);
    expect(probe.hasGoal).toBe(true);
    expect(probe.lines).toBeGreaterThanOrEqual(2);
    expect(probe.lines).toBeLessThanOrEqual(3);

    await page.evaluate(() => {
      (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({
        type: 'chatSend',
        text: 'Hi!',
      });
    });
    await page.waitForTimeout(200);
    expect(await page.locator('.speech-bubble').count()).toBeGreaterThan(0);

    await page.screenshot({ path: path.join(out, `A1-craft-hints-${tag}.png`), type: 'png' });
    expect(fs.statSync(path.join(out, `A1-craft-hints-${tag}.png`)).size).toBeGreaterThan(8_000);
    await page.close();
  }
  await browser.close();
});
