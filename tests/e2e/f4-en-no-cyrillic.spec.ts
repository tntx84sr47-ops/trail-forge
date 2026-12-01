import { test, expect, chromium } from '@playwright/test';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
const CYR = /[\u0400-\u04FF]/;

test('F4 EN mode has no Cyrillic on HUD screens', async () => {
  test.setTimeout(150_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, {
    timeout: 90_000,
  });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    localStorage.setItem('tf-locale', 'en');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, {
    timeout: 90_000,
  });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (document.getElementById('langBtn') as HTMLButtonElement | null)?.click();
    // force EN if toggle flipped wrong
    const lang = document.getElementById('langBtn');
    if (lang && lang.textContent !== 'EN') (lang as HTMLButtonElement).click();
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
  await page.waitForTimeout(800);

  const screens = ['play', 'pause', 'craft', 'craftmap'] as const;
  for (const s of screens) {
    if (s === 'pause') {
      await page.evaluate(() =>
        (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({
          type: 'openPanel',
          panel: 'pause',
        }),
      );
    } else if (s === 'craft' || s === 'craftmap') {
      await page.evaluate(
        (panel) =>
          (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({
            type: 'openPanel',
            panel,
          }),
        s,
      );
    } else {
      await page.evaluate(() =>
        (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({
          type: 'openPanel',
          panel: null,
        }),
      );
    }
    await page.waitForTimeout(200);
    const text = await page.evaluate(() => document.getElementById('hud')?.innerText || '');
    expect(text, `cyrillic on ${s}`).not.toMatch(CYR);
  }
  await browser.close();
});
