import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

test('R3/R4 thought bubbles + presence triangles; R5 activeSlot', async () => {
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
      const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
      tf.command({ type: 'setQuality', q: 'medium' });
      tf.goCamp();
    });
    await page.waitForTimeout(1500);

    // Force a few renders worth of thought ticks
    await page.waitForTimeout(500);
    const probe = await page.evaluate(() => {
      const bubbles = [...document.querySelectorAll('.thought-bubble')].map((el) => ({
        who: el.getAttribute('data-who'),
        text: (el.textContent || '').trim(),
      }));
      const tris = [...document.querySelectorAll('.presence-tri')].map((el) => el.getAttribute('data-who'));
      const st = (window as unknown as { __tf: { state: { activeSlot: number; hotbarIndex: number } } }).__tf.state;
      return { bubbles, tris, activeSlot: st.activeSlot, hotbarIndex: st.hotbarIndex };
    });

    expect(probe.bubbles.length, 'thought bubbles').toBeGreaterThan(0);
    expect(probe.bubbles.every((b) => b.text.length > 0)).toBe(true);
    expect(probe.tris.length, 'presence triangles').toBeGreaterThan(0);
    expect(probe.activeSlot).toBe(probe.hotbarIndex);

    await page.evaluate(() => {
      (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'hotbar', slot: 3 });
    });
    await page.waitForTimeout(200);
    const slot = await page.evaluate(
      () => (window as unknown as { __tf: { state: { activeSlot: number } } }).__tf.state.activeSlot,
    );
    expect(slot).toBe(3);

    // Tap hotbar slot index 4 via pointerdown (HUD listens on pointerdown)
    await page.locator('.hotbar [data-h="4"]').dispatchEvent('pointerdown');
    await page.waitForTimeout(250);
    const afterTap = await page.evaluate(
      () => (window as unknown as { __tf: { state: { activeSlot: number } } }).__tf.state.activeSlot,
    );
    expect(afterTap).toBe(4);

    await page.screenshot({ path: path.join(out, `R3-thoughts-${tag}.png`), type: 'png' });
    await page.screenshot({ path: path.join(out, `R4-presence-${tag}.png`), type: 'png' });
    await page.screenshot({ path: path.join(out, `R5-hotbar-${tag}.png`), type: 'png' });
    await page.close();
  }
  await browser.close();
});
