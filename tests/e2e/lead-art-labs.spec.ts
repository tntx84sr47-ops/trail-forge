import { test, expect } from '@playwright/test';
import { SWIFT, APP } from './helpers/touch';

/** ChatGPT art labs stay openable: each opt-in lab loads one canvas with no page or console error. */
const LABS = ['horsetacklab', 'horselifelab', 'regionalartlab', 'surfaceartlab', 'biomeartlab', 'interiorartlab', 'actorcinemalab', 'forestartlab', 'equipmentcraftlab'];
test('every art lab opens without an error', async () => {
  test.setTimeout(300_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  for (const lab of LABS) {
    const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await page.goto(`${APP}?${lab}=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas', { timeout: 30_000 });
    await page.waitForTimeout(2500);
    expect(errs, lab).toEqual([]);
    await page.close();
  }
  await browser.close();
});
