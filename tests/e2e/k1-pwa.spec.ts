import { test, expect, chromium } from '@playwright/test';
import { SWIFT } from './helpers/touch';

const PROD = process.env.PWA_URL;

test.describe('K1 PWA (production build)', () => {
  test.skip(!PROD, 'set PWA_URL to a served production build (npm run build && npx vite preview)');

  test('installable manifest, service worker caches the game and it starts offline, hint shows RU/EN', async () => {
    test.setTimeout(150_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(PROD!, { waitUntil: 'load' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });

    const manifest = await page.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json());
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((i: any) => i.sizes === '512x512')).toBe(true);
    expect(await page.locator('link[rel=apple-touch-icon]').count()).toBe(1);

    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, null, { timeout: 30_000 });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const cached = await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length);
    expect(cached).toBeGreaterThan(5);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).__tf.game.state.mapId.length > 0)).toBe(true);
    await context.setOffline(false);

    // install hint in both languages
    for (const [loc, word] of [['en', 'Home Screen'], ['ru', 'Домой']] as const) {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), loc);
      await page.goto(PROD! + '?pwahint=1', { waitUntil: 'load' });
      // the hint waits while the tutorial or a panel is open
      await page.waitForSelector('#tutSkip', { state: 'attached' });
      await page.evaluate(() => (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click());
      await page.waitForSelector('#pwaHint', { timeout: 20_000 });
      expect(await page.locator('#pwaHint').innerText()).toContain(word);
      if (loc === 'ru') await page.screenshot({ path: 'docs/shots/K1-install-hint-land.png' });
    }
    await browser.close();
  });
});
